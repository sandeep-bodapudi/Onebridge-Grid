import '../../../tests/setup-mongo.ts';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, TenantContext, LocalKeyVaultProvider, InMemoryEventBus, encryptLeadPayload } from '@onebridge/shared';
import {
  createDraftCard,
  LeadManagementService,
  MongoCardRepository,
  MongoLeadRepository,
  MongoLeadNoteRepository,
  MongoSeatReadModelRepository,
} from '../src/index.js';

const A = '01JACTENANTA00000000000000';
const B = '01JACTENANTB00000000000000';
const NOW = new Date('2026-10-24T10:00:00.000Z'); // 15:30 in India
const SEAT_PRIYA = 'OB-AAAAAA-E0001';
const SEAT_ROHAN = 'OB-AAAAAA-E0002';
const SEAT_MEERA = 'OB-AAAAAA-E0003';

describe('LeadManagementService (status, notes, follow-up dates)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let leadRepo: MongoLeadRepository;
  let noteRepo: MongoLeadNoteRepository;
  let seatRepo: MongoSeatReadModelRepository;
  let keyVault: LocalKeyVaultProvider;
  let bus: InMemoryEventBus;
  let svc: LeadManagementService;

  const owner = { personId: 'p-owner', role: 'owner' as const };
  const priya = { personId: 'p-priya', role: 'employee' as const };
  const rohan = { personId: 'p-rohan', role: 'employee' as const };
  const manager = { personId: 'p-meera', role: 'branch_manager' as const };

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
  }, 120000);
  afterAll(async () => {
    await handle?.close();
    await mongod?.stop();
  });

  async function addLead(tenantId: string, id: string, seatId: string, patch: Record<string, unknown> = {}) {
    const { kid, key } = await keyVault.getTenantKey(tenantId);
    await TenantContext.run(tenantId, () =>
      leadRepo.save({
        id,
        tenantId,
        cardId: seatId,
        ownerSeatId: seatId,
        source: 'shareback',
        encryptedPayload: encryptLeadPayload({ payload: { name: `Visitor ${id}`, phone: '+919822099999' }, key, kid, tenantId, leadId: id }),
        phoneBlindIndex: `blind-${id}`,
        indexVersion: 1,
        consent: { granted: true, timestamp: NOW.toISOString(), noticeVersion: 'v1.0', cardId: seatId },
        createdAt: new Date(NOW.getTime() - 3600_000),
        updatedAt: new Date(NOW.getTime() - 3600_000),
        ...patch,
      } as Parameters<MongoLeadRepository['save']>[0])
    );
  }

  beforeEach(async () => {
    const db = handle._getInternalDb();
    await Promise.all(['cards', 'leads', 'lead_notes', 'seat_read_models'].map((c) => db.collection(c).deleteMany({})));
    leadRepo = new MongoLeadRepository(handle);
    noteRepo = new MongoLeadNoteRepository(handle);
    seatRepo = new MongoSeatReadModelRepository(handle);
    const cardRepo = new MongoCardRepository(handle);
    keyVault = new LocalKeyVaultProvider();
    bus = new InMemoryEventBus();
    svc = new LeadManagementService(leadRepo, noteRepo, cardRepo, seatRepo, keyVault, bus, () => NOW);

    await TenantContext.run(A, async () => {
      for (const [seatId, personId, branchId] of [
        [SEAT_PRIYA, 'p-priya', 'pune'],
        [SEAT_ROHAN, 'p-rohan', 'mumbai'],
        [SEAT_MEERA, 'p-meera', 'pune'],
      ]) {
        await seatRepo.upsertIfNewer({ seatId, tenantId: A, title: 'Sales', branchId, personId, status: 'active', aggregateVersion: 1, updatedAt: NOW.toISOString() });
        await cardRepo.save(createDraftCard({ tenantId: A, seatId, slug: `acme/${seatId.toLowerCase()}`, verifiedBadge: false }, NOW.toISOString()));
      }
    });
    await addLead(A, 'L1', SEAT_PRIYA);
    await addLead(A, 'L2', SEAT_ROHAN);
    await addLead(B, 'LB', 'OB-BBBBBB-E0001');
  });

  it('shows leads as new, and lets owners see every lead of their company only', async () => {
    const { items } = await svc.list(A, owner);
    expect(items.map((l) => l.id).sort()).toEqual(['L1', 'L2']);
    expect(items.every((l) => l.status === 'new')).toBe(true);
    expect(items[0].name).toMatch(/^Visitor/);
  });

  it('shows an employee only the leads of their own card, and a branch manager their branch', async () => {
    expect((await svc.list(A, priya)).items.map((l) => l.id)).toEqual(['L1']);
    expect((await svc.list(A, rohan)).items.map((l) => l.id)).toEqual(['L2']);
    expect((await svc.list(A, manager)).items.map((l) => l.id)).toEqual(['L1']);
    expect((await svc.list(A, owner, { owner: 'me' })).items).toHaveLength(0);
    await expect(svc.list(A, { personId: 'p-v', role: 'viewer' })).rejects.toMatchObject({ status: 403 });
  });

  it('changes status, clears the lost reason when the lead is not lost, and sends events without personal data', async () => {
    const seen: Array<{ type: string; data: Record<string, unknown> }> = [];
    bus.subscribe('lead.status_changed', async (e) => void seen.push({ type: e.type, data: e.data as Record<string, unknown> }));
    bus.subscribe('lead.follow_up_set', async (e) => void seen.push({ type: e.type, data: e.data as Record<string, unknown> }));

    const lost = await svc.update(A, 'L1', { status: 'lost', lostReason: 'Price too high' }, priya);
    expect(lost).toMatchObject({ status: 'lost', lostReason: 'Price too high' });
    const back = await svc.update(A, 'L1', { status: 'contacted', followUpAt: '2026-10-25T04:30:00.000Z' }, owner);
    expect(back).toMatchObject({ status: 'contacted', followUpAt: '2026-10-25T04:30:00.000Z' });
    expect(back.lostReason).toBeUndefined();
    await new Promise((r) => setTimeout(r, 20));
    expect(seen.map((s) => s.type)).toEqual(['lead.status_changed', 'lead.status_changed', 'lead.follow_up_set']);
    expect(JSON.stringify(seen)).not.toMatch(/Visitor|9822099999/);
  });

  it('refuses changes to someone else’s lead, to another company’s lead, and to bad values', async () => {
    await expect(svc.update(A, 'L2', { status: 'won' }, priya)).rejects.toMatchObject({ status: 403 });
    await expect(svc.update(A, 'LB', { status: 'won' }, owner)).rejects.toMatchObject({ status: 404 });
    await expect(svc.update(A, 'L1', { status: 'maybe' }, owner)).rejects.toMatchObject({ status: 400 });
    await expect(svc.update(A, 'L1', { followUpAt: 'tomorrow-ish' }, owner)).rejects.toMatchObject({ status: 400 });
  });

  it('filters by follow-up: today, overdue and upcoming (India time), ignoring closed leads', async () => {
    await addLead(A, 'T', SEAT_PRIYA, { followUpAt: new Date('2026-10-24T12:00:00.000Z') });
    await addLead(A, 'O', SEAT_PRIYA, { followUpAt: new Date('2026-10-22T12:00:00.000Z') });
    await addLead(A, 'U', SEAT_PRIYA, { followUpAt: new Date('2026-10-30T12:00:00.000Z') });
    await addLead(A, 'W', SEAT_PRIYA, { followUpAt: new Date('2026-10-22T12:00:00.000Z'), status: 'won' });
    const ids = async (due: string) => (await svc.list(A, owner, { due })).items.map((l) => l.id);
    expect(await ids('today')).toEqual(['T']);
    expect(await ids('overdue')).toEqual(['O']);
    expect(await ids('upcoming')).toEqual(['U']);
    expect((await svc.list(A, owner, { status: 'won' })).items.map((l) => l.id)).toEqual(['W']);
  });

  it('pages the list with a cursor', async () => {
    const first = await svc.list(A, owner, { limit: 1 });
    expect(first.items).toHaveLength(1);
    expect(first.nextCursor).toBeTruthy();
    const second = await svc.list(A, owner, { limit: 1, cursor: first.nextCursor });
    expect(second.items).toHaveLength(1);
    expect(second.nextCursor).toBeUndefined();
    expect(second.items[0].id).not.toBe(first.items[0].id);
  });

  it('keeps notes encrypted at rest and returns them to people who can see the lead', async () => {
    const note = await svc.addNote(A, 'L1', '  Call after the site visit. Wife is Anita.  ', priya);
    expect(note.text).toBe('Call after the site visit. Wife is Anita.');
    const stored = await handle._getInternalDb().collection('lead_notes').findOne({ id: note.id });
    expect(JSON.stringify(stored)).not.toMatch(/Anita|site visit/);
    expect((await svc.listNotes(A, 'L1', owner)).map((n) => n.text)).toEqual(['Call after the site visit. Wife is Anita.']);
    await expect(svc.listNotes(A, 'L1', rohan)).rejects.toMatchObject({ status: 403 });
    await expect(svc.addNote(A, 'L1', '   ', priya)).rejects.toMatchObject({ status: 400 });
    await expect(svc.addNote(A, 'L1', 'x'.repeat(2001), priya)).rejects.toMatchObject({ status: 400 });
    await expect(svc.addNote(A, 'LB', 'hi', owner)).rejects.toMatchObject({ status: 404 });
  });

  it('tells notifications who a lead is for and what that person may see (and nothing for another company)', async () => {
    const info = await svc.deliveryInfo(A, 'L1');
    expect(info).toMatchObject({ leadId: 'L1', ownerPersonId: 'p-priya', name: 'Visitor L1' });
    expect(await svc.deliveryInfo(A, 'LB')).toBeNull();
  });
});
