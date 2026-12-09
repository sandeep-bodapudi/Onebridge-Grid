import crypto from 'node:crypto';
import {
  TenantContext,
  KeyVaultProvider,
  PublishableEventBus,
  Role,
  decryptLeadPayload,
  encryptLeadPayload,
} from '@onebridge/shared';
import type { LeadNote, LeadSummary } from '@onebridge/api-contracts';
import { LEAD_STATUSES, LeadProps, LeadStatus } from '../domain/lead.js';
import { MongoLeadRepository } from '../infrastructure/mongo-lead.repository.js';
import { MongoLeadNoteRepository } from '../infrastructure/mongo-lead-note.repository.js';
import { MongoCardRepository } from '../infrastructure/mongo-card.repository.js';
import { MongoSeatReadModelRepository } from '../infrastructure/mongo-read-model.repositories.js';
import { ProblemError } from './cards.service.js';

export interface LeadCaller {
  personId: string;
  role: Role;
}

export interface LeadListQuery {
  status?: string;
  due?: string;
  owner?: string;
  limit?: number;
  cursor?: string;
}

export interface LeadPatch {
  status?: string;
  followUpAt?: string | null;
  lostReason?: string | null;
}

const ALL_ROLES: Role[] = ['super_admin', 'owner', 'admin'];
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MAX_NOTE = 2000;

/** The start of today in India, as a UTC time. */
function startOfIndianDay(now: Date): number {
  const shifted = now.getTime() + IST_OFFSET_MS;
  return Math.floor(shifted / 86_400_000) * 86_400_000 - IST_OFFSET_MS;
}

const asIso = (d: Date | string | undefined): string | undefined => (d ? new Date(d).toISOString() : undefined);

/**
 * Lead status, notes and follow-up dates. Who sees what: owners and admins see every lead; a branch manager sees
 * the leads of their branch; an employee sees the leads of their own card (or cards handed to them).
 */
export class LeadManagementService {
  constructor(
    private readonly leadRepo: MongoLeadRepository,
    private readonly noteRepo: MongoLeadNoteRepository,
    private readonly cardRepo: MongoCardRepository,
    private readonly seatRepo: MongoSeatReadModelRepository,
    private readonly keyVault: KeyVaultProvider,
    private readonly eventBus: PublishableEventBus,
    private readonly clock: () => Date = () => new Date()
  ) {}

  /** The card ids (seat ids) this person may see, or 'all'. */
  private async visibleSeats(caller: LeadCaller, own = false): Promise<Set<string> | 'all'> {
    if (!own && ALL_ROLES.includes(caller.role)) return 'all';
    if (caller.role === 'viewer') throw new ProblemError(403, 'Forbidden', 'Your role cannot see leads');
    const seats = await this.seatRepo.listByTenant();
    const mine = seats.filter((s) => s.personId && s.personId === caller.personId);
    if (!own && caller.role === 'branch_manager') {
      const branches = new Set(mine.map((s) => s.branchId).filter(Boolean));
      return new Set(seats.filter((s) => s.branchId && branches.has(s.branchId)).map((s) => s.seatId));
    }
    return new Set(mine.map((s) => s.seatId));
  }

  private isVisible(lead: LeadProps, seats: Set<string> | 'all'): boolean {
    return seats === 'all' || seats.has(lead.transferredToSeatId ?? lead.ownerSeatId) || seats.has(lead.ownerSeatId);
  }

  private async toSummary(tenantId: string, lead: LeadProps, ownerNames: Map<string, string>): Promise<LeadSummary> {
    const key = await this.keyVault.getKeyByKid(lead.encryptedPayload.kid);
    const data = decryptLeadPayload({ encrypted: lead.encryptedPayload, key, tenantId, leadId: lead.id });
    return {
      id: lead.id,
      cardId: lead.cardId,
      ownerName: ownerNames.get(lead.cardId) || undefined,
      source: lead.source,
      sourceTag: lead.sourceTag,
      name: data.name,
      phone: data.phone || '',
      email: data.email,
      company: data.company,
      note: data.note,
      status: lead.status ?? 'new',
      followUpAt: asIso(lead.followUpAt),
      lostReason: lead.lostReason,
      lastActivityAt: asIso(lead.lastActivityAt ?? lead.createdAt) as string,
      createdAt: new Date(lead.createdAt).toISOString(),
    };
  }

  private async ownerNames(): Promise<Map<string, string>> {
    const cards = await this.cardRepo.listByTenant();
    return new Map(
      cards.map((c) => {
        const about = c.sections.find((s) => s.type === 'about');
        const name = (about?.content as { name?: string } | undefined)?.name ?? '';
        return [c.id, name] as [string, string];
      })
    );
  }

  async list(tenantId: string, caller: LeadCaller, query: LeadListQuery = {}): Promise<{ items: LeadSummary[]; nextCursor?: string }> {
    if (query.status && !(LEAD_STATUSES as readonly string[]).includes(query.status)) {
      throw new ProblemError(400, 'Bad Request', 'status must be new, contacted, won or lost');
    }
    if (query.due && !['today', 'overdue', 'upcoming'].includes(query.due)) {
      throw new ProblemError(400, 'Bad Request', 'due must be today, overdue or upcoming');
    }
    const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 100);
    const offset = query.cursor ? Math.max(Number(Buffer.from(query.cursor, 'base64url').toString('utf8')) || 0, 0) : 0;

    return TenantContext.run(tenantId, async () => {
      const seats = await this.visibleSeats(caller, query.owner === 'me');
      const todayStart = startOfIndianDay(this.clock());
      const todayEnd = todayStart + 86_400_000;
      let leads = (await this.leadRepo.listByTenant()).filter((l) => this.isVisible(l, seats));
      if (query.status) leads = leads.filter((l) => (l.status ?? 'new') === query.status);
      if (query.due) {
        const open = (l: LeadProps) => (l.status ?? 'new') === 'new' || l.status === 'contacted';
        leads = leads.filter((l) => {
          if (!l.followUpAt || !open(l)) return false;
          const t = new Date(l.followUpAt).getTime();
          if (query.due === 'today') return t >= todayStart && t < todayEnd;
          if (query.due === 'overdue') return t < todayStart;
          return t >= todayEnd;
        });
        leads.sort((a, b) => new Date(a.followUpAt as Date).getTime() - new Date(b.followUpAt as Date).getTime());
      } else {
        leads.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }
      const page = leads.slice(offset, offset + limit);
      const names = await this.ownerNames();
      const items = await Promise.all(page.map((l) => this.toSummary(tenantId, l, names)));
      const next = offset + limit < leads.length ? Buffer.from(String(offset + limit)).toString('base64url') : undefined;
      return { items, nextCursor: next };
    });
  }

  /**
   * For the notifications service only (called with the internal service key): who should hear about a new lead,
   * and what the person receiving it is allowed to see. Never goes out in an event.
   */
  async deliveryInfo(
    tenantId: string,
    leadId: string
  ): Promise<{ leadId: string; cardId: string; ownerPersonId?: string; name: string; company?: string; note?: string } | null> {
    return TenantContext.run(tenantId, async () => {
      const lead = await this.leadRepo.findById(leadId);
      if (!lead) return null;
      const seat = await this.seatRepo.findBySeatId(lead.transferredToSeatId ?? lead.ownerSeatId);
      const key = await this.keyVault.getKeyByKid(lead.encryptedPayload.kid);
      const data = decryptLeadPayload({ encrypted: lead.encryptedPayload, key, tenantId, leadId: lead.id });
      return {
        leadId: lead.id,
        cardId: lead.cardId,
        ownerPersonId: seat?.personId,
        name: data.name,
        company: data.company,
        note: data.note ? data.note.slice(0, 120) : undefined,
      };
    });
  }

  private async loadVisible(leadId: string, caller: LeadCaller): Promise<LeadProps> {
    const lead = await this.leadRepo.findById(leadId);
    if (!lead) throw new ProblemError(404, 'Not Found', 'We could not find this lead');
    const seats = await this.visibleSeats(caller);
    if (!this.isVisible(lead, seats)) throw new ProblemError(403, 'Forbidden', 'This lead belongs to someone else’s card');
    return lead;
  }

  private publish(tenantId: string, type: string, data: Record<string, unknown>): void {
    void this.eventBus
      .publish({
        id: crypto.randomUUID(),
        type,
        timestamp: this.clock().toISOString(),
        tenantId,
        correlationId: crypto.randomUUID(),
        source: 'cards-service',
        schemaVersion: '1.0.0',
        data: { ...data, tenantId },
      })
      .catch(() => undefined);
  }

  async update(tenantId: string, leadId: string, patch: LeadPatch, caller: LeadCaller): Promise<LeadSummary> {
    if (patch.status !== undefined && !(LEAD_STATUSES as readonly string[]).includes(patch.status)) {
      throw new ProblemError(400, 'Bad Request', 'status must be new, contacted, won or lost');
    }
    let followUp: Date | null | undefined;
    if (patch.followUpAt === null) followUp = null;
    else if (patch.followUpAt !== undefined) {
      followUp = new Date(patch.followUpAt);
      if (Number.isNaN(followUp.getTime())) throw new ProblemError(400, 'Bad Request', 'followUpAt must be a date and time');
    }
    const reason = typeof patch.lostReason === 'string' ? patch.lostReason.trim() : patch.lostReason;
    if (typeof reason === 'string' && reason.length > 200) {
      throw new ProblemError(400, 'Bad Request', 'The reason can be up to 200 characters');
    }

    return TenantContext.run(tenantId, async () => {
      const lead = await this.loadVisible(leadId, caller);
      const before = lead.status ?? 'new';
      const status = (patch.status as LeadStatus | undefined) ?? before;
      const now = this.clock();
      const next: LeadProps = { ...lead, status, lastActivityAt: now, updatedAt: now };
      if (followUp === null) delete next.followUpAt;
      else if (followUp) next.followUpAt = followUp;
      if (status === 'lost') {
        if (typeof reason === 'string') next.lostReason = reason || undefined;
      } else {
        delete next.lostReason;
      }
      await this.leadRepo.save(next);

      if (status !== before) this.publish(tenantId, 'lead.status_changed', { leadId, cardId: lead.cardId, from: before, to: status });
      if (followUp !== undefined) {
        this.publish(tenantId, 'lead.follow_up_set', { leadId, cardId: lead.cardId, followUpAt: followUp ? followUp.toISOString() : null });
      }
      return this.toSummary(tenantId, next, await this.ownerNames());
    });
  }

  async addNote(tenantId: string, leadId: string, text: unknown, caller: LeadCaller): Promise<LeadNote> {
    const clean = typeof text === 'string' ? text.trim() : '';
    if (!clean) throw new ProblemError(400, 'Bad Request', 'Write something in the note');
    if (clean.length > MAX_NOTE) throw new ProblemError(400, 'Bad Request', `A note can be up to ${MAX_NOTE} characters`);

    return TenantContext.run(tenantId, async () => {
      const lead = await this.loadVisible(leadId, caller);
      const { kid, key } = await this.keyVault.getTenantKey(tenantId);
      const id = crypto.randomUUID();
      const now = this.clock();
      const encryptedText = encryptLeadPayload({ payload: { name: '', note: clean }, key, kid, tenantId, leadId: `note:${id}` });
      await this.noteRepo.add({ id, tenantId, leadId, authorPersonId: caller.personId, encryptedText, createdAt: now });
      await this.leadRepo.save({ ...lead, lastActivityAt: now, updatedAt: now });
      return { id, leadId, authorPersonId: caller.personId, text: clean, createdAt: now.toISOString() };
    });
  }

  async listNotes(tenantId: string, leadId: string, caller: LeadCaller): Promise<LeadNote[]> {
    return TenantContext.run(tenantId, async () => {
      await this.loadVisible(leadId, caller);
      const notes = await this.noteRepo.listForLead(leadId);
      return Promise.all(
        notes.map(async (n) => {
          const key = await this.keyVault.getKeyByKid(n.encryptedText.kid);
          const data = decryptLeadPayload({ encrypted: n.encryptedText, key, tenantId, leadId: `note:${n.id}` });
          return { id: n.id, leadId, authorPersonId: n.authorPersonId, text: data.note ?? '', createdAt: new Date(n.createdAt).toISOString() };
        })
      );
    });
  }
}
