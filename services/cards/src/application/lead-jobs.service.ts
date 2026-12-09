import crypto from 'node:crypto';
import { TenantContext, PublishableEventBus } from '@onebridge/shared';
import { LeadProps } from '../domain/lead.js';
import { MongoLeadRepository } from '../infrastructure/mongo-lead.repository.js';
import { MongoLeadSummaryRunRepository } from '../infrastructure/mongo-lead-summary-run.repository.js';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;
/** Reminders and the summary are not sent at night, India time. Night is 9 pm to 9 am. */
export const NIGHT_START_HOUR = 21;
export const MORNING_HOUR = 9;
/** The morning summary is still sent if the server was down at 9, until this hour. */
const SUMMARY_LATEST_HOUR = 13;

export const istHour = (now: Date) => new Date(now.getTime() + IST_OFFSET_MS).getUTCHours();
export const istDate = (now: Date) => new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
const startOfIstDay = (now: Date) => Math.floor((now.getTime() + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
export const isNight = (now: Date) => {
  const h = istHour(now);
  return h >= NIGHT_START_HOUR || h < MORNING_HOUR;
};

/**
 * The two scheduled lead jobs. Both are safe to run twice and safe with several server processes:
 * a follow-up is claimed with one atomic update, and the summary with a unique record per company per day.
 */
export class LeadJobsService {
  constructor(
    private readonly leadRepo: MongoLeadRepository,
    private readonly summaryRuns: MongoLeadSummaryRunRepository,
    private readonly eventBus: PublishableEventBus,
    private readonly clock: () => Date = () => new Date()
  ) {}

  private async publish(tenantId: string, type: string, payload: Record<string, unknown>): Promise<void> {
    await this.eventBus.publish({
      eventId: crypto.randomUUID(),
      type,
      version: '1.0.0',
      tenantId,
      occurredAt: this.clock().toISOString(),
      correlationId: crypto.randomUUID(),
      aggregateVersion: 1,
      payload: { ...payload },
    });
  }

  /** Sends `lead.follow_up_due` for follow-ups that have arrived. Nothing goes out at night: they wait until 9 am. */
  async runDueReminders(): Promise<number> {
    const now = this.clock();
    if (isNight(now)) return 0;
    let count = 0;
    for (let i = 0; i < 500; i++) {
      const lead: LeadProps | null = await this.leadRepo.claimNextDueReminder(now);
      if (!lead) break;
      count++;
      await this.publish(lead.tenantId, 'lead.follow_up_due', {
        leadId: lead.id,
        cardId: lead.cardId,
        ownerSeatId: lead.transferredToSeatId ?? lead.ownerSeatId,
        followUpAt: new Date(lead.followUpAt as Date).toISOString(),
      });
    }
    return count;
  }

  /** At 9 am India time, once per company per day, when there is something to say. Counts only, no personal data. */
  async runDailySummaries(): Promise<number> {
    const now = this.clock();
    const hour = istHour(now);
    if (hour < MORNING_HOUR || hour >= SUMMARY_LATEST_HOUR) return 0;
    const date = istDate(now);
    const todayStart = startOfIstDay(now);
    let sent = 0;
    for (const tenantId of await this.leadRepo.tenantIdsWithLeads()) {
      await TenantContext.run(tenantId, async () => {
        const leads = await this.leadRepo.listByTenant();
        const newYesterday = leads.filter((l) => {
          const t = new Date(l.createdAt).getTime();
          return t >= todayStart - DAY_MS && t < todayStart;
        }).length;
        const dueToday = leads.filter((l) => {
          if (!l.followUpAt || (l.status !== undefined && l.status !== 'new' && l.status !== 'contacted')) return false;
          const t = new Date(l.followUpAt).getTime();
          return t >= todayStart && t < todayStart + DAY_MS;
        }).length;
        if (newYesterday === 0 && dueToday === 0) return;
        if (!(await this.summaryRuns.claim(date))) return;
        await this.publish(tenantId, 'lead.daily_summary', { date, newYesterday, dueToday });
        sent++;
      });
    }
    return sent;
  }
}
