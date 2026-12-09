import '../../../tests/setup-mongo.ts';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, TenantContext, InMemoryEventBus, DomainEvent } from '@onebridge/shared';
import { LeadJobsService, MongoLeadRepository, MongoLeadSummaryRunRepository, isNight } from '../src/index.js';
import type { LeadProps } from '../src/index.js';

const A = '01JACTENANTA00000000000000';
const B = '01JACTENANTB00000000000000';
// 11:30 in India (daytime) and 23:30 in India (night)
const DAY = new Date('2026-10-24T06:00:00.000Z');
const NIGHT = new Date('2026-10-24T18:00:00.000Z');

describe('Phase 6 task 04: follow-up reminders and the morning summary', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let leadRepo: MongoLeadRepository;
  let runs: MongoLeadSummaryRunRepository;
  let bus: InMemoryEventBus;
  let events: DomainEvent[];
  let now: Date;
  let jobs: LeadJobsService;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
  }, 120000);
  afterAll(async () => {
    await handle?.close();
    await mongod?.stop();
  });

  async function addLead(tenantId: string, id: string, patch: Partial<LeadProps> = {}) {
    await TenantContext.run(tenantId, () =>
      leadRepo.save({
        id,
        tenantId,
        cardId: 'C1',
        ownerSeatId: 'S1',
        source: 'shareback',
        encryptedPayload: { kid: 'k', iv: 'i', ciphertext: 'c', tag: 't' } as unknown as LeadProps['encryptedPayload'],
        phoneBlindIndex: `b-${id}`,
        indexVersion: 1,
        consent: { granted: true, timestamp: DAY.toISOString(), noticeVersion: 'v1', cardId: 'C1' },
        createdAt: new Date('2026-10-23T08:00:00.000Z'), // yesterday in India
        updatedAt: new Date('2026-10-23T08:00:00.000Z'),
        ...patch,
      })
    );
  }

  beforeEach(async () => {
    const db = handle._getInternalDb();
    await Promise.all(['leads', 'lead_summary_runs'].map((c) => db.collection(c).deleteMany({})));
    leadRepo = new MongoLeadRepository(handle);
    runs = new MongoLeadSummaryRunRepository(handle);
    await runs.ensureIndexes();
    bus = new InMemoryEventBus();
    events = [];
    bus.subscribe('lead.follow_up_due', async (e) => void events.push(e));
    bus.subscribe('lead.daily_summary', async (e) => void events.push(e));
    now = DAY;
    jobs = new LeadJobsService(leadRepo, runs, bus, () => now);
  });

  it('reminds once for a follow-up that has arrived, even when the job runs twice', async () => {
    await addLead(A, 'L1', { status: 'contacted', followUpAt: new Date('2026-10-24T05:00:00.000Z') });
    await addLead(A, 'L2', { status: 'new', followUpAt: new Date('2026-10-25T05:00:00.000Z') }); // tomorrow
    expect(await jobs.runDueReminders()).toBe(1);
    expect(await jobs.runDueReminders()).toBe(0);
    expect(events.map((e) => e.type)).toEqual(['lead.follow_up_due']);
    expect(events[0].payload).toMatchObject({ leadId: 'L1', cardId: 'C1', ownerSeatId: 'S1' });
    expect(JSON.stringify(events)).not.toMatch(/name|phone|ciphertext/i);
  });

  it('never double-sends when two runs overlap', async () => {
    for (let i = 0; i < 5; i++) await addLead(A, `L${i}`, { followUpAt: new Date('2026-10-24T05:00:00.000Z') });
    const counts = await Promise.all([jobs.runDueReminders(), jobs.runDueReminders(), jobs.runDueReminders()]);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(5);
    expect(events).toHaveLength(5);
  });

  it('skips won and lost leads, and reminds again when the date is changed', async () => {
    await addLead(A, 'W', { status: 'won', followUpAt: new Date('2026-10-24T05:00:00.000Z') });
    await addLead(B, 'X', { status: 'new', followUpAt: new Date('2026-10-24T04:00:00.000Z') });
    expect(await jobs.runDueReminders()).toBe(1); // only the open one, in any company
    await TenantContext.run(B, async () => {
      const lead = (await leadRepo.findById('X')) as LeadProps;
      await leadRepo.save({ ...lead, followUpAt: new Date('2026-10-24T05:30:00.000Z') });
    });
    expect(await jobs.runDueReminders()).toBe(1);
    expect(events.map((e) => (e.payload as { leadId: string }).leadId)).toEqual(['X', 'X']);
    expect(events[0].tenantId).toBe(B);
  });

  it('waits for 9 am when the follow-up arrives at night (India time)', async () => {
    await addLead(A, 'N', { followUpAt: new Date('2026-10-24T17:00:00.000Z') }); // 10:30 pm
    now = NIGHT;
    expect(isNight(now)).toBe(true);
    expect(await jobs.runDueReminders()).toBe(0);
    now = new Date('2026-10-25T03:45:00.000Z'); // 9:15 am the next day
    expect(await jobs.runDueReminders()).toBe(1);
  });

  it('sends the morning summary once a day with counts, and nothing when there is nothing to say', async () => {
    await addLead(A, 'Y1'); // created yesterday
    await addLead(A, 'Y2');
    await addLead(A, 'T1', { status: 'contacted', followUpAt: new Date('2026-10-24T09:00:00.000Z'), createdAt: new Date('2026-10-20T08:00:00.000Z') });
    await addLead(B, 'OLD', { createdAt: new Date('2026-10-01T08:00:00.000Z') }); // nothing new, nothing due
    now = new Date('2026-10-24T03:35:00.000Z'); // 9:05 am
    expect(await jobs.runDailySummaries()).toBe(1);
    expect(await jobs.runDailySummaries()).toBe(0);
    expect(events).toHaveLength(1);
    expect(events[0].tenantId).toBe(A);
    expect(events[0].payload).toMatchObject({ date: '2026-10-24', newYesterday: 2, dueToday: 1 });
  });

  it('does not send the summary before 9 am or in the afternoon', async () => {
    await addLead(A, 'Y1');
    now = new Date('2026-10-24T02:00:00.000Z'); // 7:30 am
    expect(await jobs.runDailySummaries()).toBe(0);
    now = new Date('2026-10-24T09:30:00.000Z'); // 3 pm
    expect(await jobs.runDailySummaries()).toBe(0);
  });
});
