import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ulid } from 'ulid';
import { TenantContext, EventBus } from '@onebridge/shared';
import { MongoSeatRepository } from '../infrastructure/mongo-seat.repository.js';
import { MongoOrganizationRepository } from '../infrastructure/mongo-organization.repository.js';
import { MongoAuditRepository } from '../infrastructure/mongo-audit.repository.js';
import { CounterService } from './counter.service.js';
import {
  SeatProps,
  SeatStatus,
  CreateSeatDto,
  UpdateSeatDto,
} from '../domain/seat.js';
import { assertFieldsNotLocked } from '../domain/brand-kit.js';
import { Role } from '@onebridge/shared';
import { MongoBulkJobRepository } from '../infrastructure/mongo-bulk-job.repository.js';
import { BulkJobDoc } from '../domain/bulk-job.js';
import { MongoCustomFieldRepository } from '../infrastructure/mongo-custom-field.repository.js';
import { CustomFieldDoc } from '../domain/custom-field.js';
import { IdentityInternalClient } from '../infrastructure/identity-internal.client.js';
import { CardsOffboardingClient, HandoverStats } from '../infrastructure/cards-offboarding.client.js';
import { MongoHandoverSummaryRepository } from '../infrastructure/mongo-handover-summary.repository.js';
import { HandoverSummaryDoc } from '../domain/handover-summary.js';
import type {
  BulkSeatActionType,
  BulkSeatActionRequest,
  BulkSeatActionResult,
  BulkSeatActionResultItem,
  CustomFieldType,
  OffboardSeatRequest,
  HandoverSummaryResponse,
  PersonalCardExportResponse,
} from '@onebridge/api-contracts';

const VALID_STATUSES: SeatStatus[] = ['vacant', 'invited', 'active', 'inactive', 'offboarded'];

@Injectable()
export class SeatsService {
  constructor(
    private readonly seatRepo: MongoSeatRepository,
    private readonly orgRepo: MongoOrganizationRepository,
    private readonly counterService: CounterService,
    private readonly auditRepo: MongoAuditRepository,
    private readonly eventBus: EventBus,
    private readonly bulkJobRepo?: MongoBulkJobRepository,
    private readonly customFieldRepo?: MongoCustomFieldRepository,
    private readonly identityClient?: IdentityInternalClient,
    private readonly cardsOffboardingClient?: CardsOffboardingClient,
    private readonly handoverSummaryRepo?: MongoHandoverSummaryRepository
  ) {}

  private async getPlanSeatLimit(tenantId: string): Promise<number> {
    const org = await TenantContext.run(tenantId, () => this.orgRepo.findById(tenantId));
    const plan = org?.plan || 'starter';

    // Configurable plan limits per F17 & PLAN.md
    if (plan === 'starter') {
      return (org as unknown as { maxSeats?: number })?.maxSeats ?? 5;
    }
    if (plan === 'business') {
      return 1000;
    }
    return 100000; // enterprise
  }

  private async recordAudit(
    tenantId: string,
    entry: {
      action: string;
      entityType: string;
      entityId: string;
      actorPersonId: string;
      before?: unknown;
      after?: unknown;
    }
  ): Promise<void> {
    const now = new Date().toISOString();
    await TenantContext.run(tenantId, () =>
      this.auditRepo.record({
        id: ulid(),
        tenantId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        actorPersonId: entry.actorPersonId,
        before: entry.before as Record<string, unknown> | undefined,
        after: entry.after as Record<string, unknown> | undefined,
        occurredAt: now,
      })
    );

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'audit.recorded',
      version: '1.0.0',
      tenantId,
      occurredAt: now,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        actorPersonId: entry.actorPersonId,
        before: entry.before,
        after: entry.after,
      },
    });
  }

  async createSeat(
    tenantId: string,
    dto: CreateSeatDto,
    actorPersonId = 'system',
    correlationId = 'unknown'
  ): Promise<SeatProps> {
    if (!dto.title || dto.title.trim() === '') {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'Seat title is required',
      });
    }

    if (dto.status && !VALID_STATUSES.includes(dto.status)) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: `Invalid seat status: "${dto.status}". Allowed values: ${VALID_STATUSES.join(', ')}`,
      });
    }

    // N02: a free company profile has no seats (no employee cards). Checked before minting a seat ID.
    const orgForPlan = await TenantContext.run(tenantId, () => this.orgRepo.findById(tenantId));
    if (orgForPlan?.plan === 'free') {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not on your plan',
        status: 403,
        detail: 'Free company profiles do not include employee cards. Upgrade to Starter to add people.',
        code: 'plan_limit',
        limit: 0,
      });
    }

    // AC-5: Derived Seat ID <BusinessID>-E<nnnn>
    const seatId = await this.counterService.generateDerivedId(tenantId, 'seat');

    // AC-4: Plan seat limits. Over-limit seats become read-only, never deleted.
    const seatLimit = await this.getPlanSeatLimit(tenantId);
    const existingCount = await TenantContext.run(tenantId, () => this.seatRepo.countSeats());
    const isReadOnly = existingCount >= seatLimit;

    // AC-6: Vacant status if created without person
    const status: SeatStatus = dto.status || (dto.personId ? 'active' : 'vacant');

    // AC-1, AC-2: Card, QR, and chip bindings
    const cardBinding = dto.cardBinding
      ? { ...dto.cardBinding }
      : {
          cardId: `card_${seatId}`,
          cardUrl: `https://onebridge.in/c/${seatId}`,
          qrCodeUrl: `https://onebridge.in/qr/${seatId}`,
        };

    const now = new Date().toISOString();
    const seat: SeatProps = {
      id: seatId,
      tenantId,
      title: dto.title.trim(),
      branchId: dto.branchId,
      departmentId: dto.departmentId,
      teamId: dto.teamId,
      managerSeatId: dto.managerSeatId,
      personId: dto.personId,
      status,
      isReadOnly,
      cardBinding,
      createdAt: now,
      updatedAt: now,
    };

    const saved = await TenantContext.run(tenantId, () => this.seatRepo.save(seat));

    await this.recordAudit(tenantId, {
      action: 'seat.created',
      entityType: 'seat',
      entityId: seatId,
      actorPersonId,
      after: saved,
    });

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'seat.created',
      version: '1.0.0',
      tenantId,
      occurredAt: now,
      correlationId,
      aggregateVersion: 1,
      payload: {
        orgId: tenantId,
        seatId,
        title: seat.title,
        personId: seat.personId,
        status: seat.status,
        branchId: seat.branchId,
        departmentId: seat.departmentId,
        teamId: seat.teamId,
      },
    });

    return saved;
  }

  async getSeat(tenantId: string, seatId: string): Promise<SeatProps> {
    const seat = await TenantContext.run(tenantId, () => this.seatRepo.findById(seatId));
    if (!seat) {
      throw new NotFoundException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not Found',
        status: 404,
        detail: `Seat "${seatId}" not found`,
      });
    }
    return seat;
  }

  async listSeats(
    tenantId: string,
    options?: {
      status?: string;
      branchId?: string;
      departmentId?: string;
      teamId?: string;
    },
    limit = 50,
    offset = 0
  ): Promise<{ items: SeatProps[]; total: number; limit: number; offset: number }> {
    const all = await TenantContext.run(tenantId, () => this.seatRepo.listSeats(options));
    const items = all.slice(offset, offset + limit);
    return {
      items,
      total: all.length,
      limit,
      offset,
    };
  }

  async updateSeat(
    tenantId: string,
    seatId: string,
    dto: UpdateSeatDto,
    actorPersonId = 'system',
    correlationId = 'unknown',
    callerRole?: Role | string
  ): Promise<SeatProps> {
    const existing = await this.getSeat(tenantId, seatId);

    // AC-4: Over-limit seats become read-only, never deleted.
    if (existing.isReadOnly) {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Seat is read-only because organization exceeds its plan seat limit. Upgrade to edit.',
      });
    }

    // Role and field-level lock validation
    const normalizedRole = callerRole ? (callerRole as string).toLowerCase() : undefined;
    const isOwnerOrAdmin = normalizedRole === 'owner' || normalizedRole === 'admin';
    if (!isOwnerOrAdmin && normalizedRole !== undefined) {
      if (normalizedRole !== 'employee' || existing.personId !== actorPersonId) {
        throw new ForbiddenException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Forbidden',
          status: 403,
          detail: 'Only Organization Owner, Admin, or the assigned employee can edit this seat',
          correlationId,
        });
      }

      // Check field-level locks for employees
      const org = await TenantContext.run(tenantId, () => this.orgRepo.findById(tenantId));
      if (org?.fieldLocks) {
        assertFieldsNotLocked(org.fieldLocks, dto as Record<string, unknown>, normalizedRole, correlationId);
      }
    }

    if (dto.status && !VALID_STATUSES.includes(dto.status)) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: `Invalid seat status: "${dto.status}"`,
      });
    }

    const previousStatus = existing.status;
    const now = new Date().toISOString();
    const updated: SeatProps = {
      ...existing,
      title: dto.title !== undefined ? dto.title.trim() : existing.title,
      branchId: dto.branchId !== undefined ? dto.branchId : existing.branchId,
      departmentId: dto.departmentId !== undefined ? dto.departmentId : existing.departmentId,
      teamId: dto.teamId !== undefined ? dto.teamId : existing.teamId,
      managerSeatId: dto.managerSeatId !== undefined ? dto.managerSeatId : existing.managerSeatId,
      status: dto.status !== undefined ? dto.status : existing.status,
      cardBinding: existing.cardBinding,
      updatedAt: now,
    };

    const saved = await TenantContext.run(tenantId, () => this.seatRepo.save(updated));

    await this.recordAudit(tenantId, {
      action: 'seat.updated',
      entityType: 'seat',
      entityId: seatId,
      actorPersonId,
      before: existing,
      after: saved,
    });

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'seat.updated',
      version: '1.0.0',
      tenantId,
      occurredAt: now,
      correlationId,
      aggregateVersion: 1,
      payload: {
        orgId: tenantId,
        seatId,
        updatedFields: dto,
      },
    });

    if (saved.status !== previousStatus) {
      await this.eventBus.publish({
        eventId: ulid(),
        type: 'seat.status_changed',
        version: '1.0.0',
        tenantId,
        occurredAt: now,
        correlationId,
        aggregateVersion: 1,
        payload: {
          orgId: tenantId,
          seatId,
          previousStatus,
          newStatus: saved.status,
        },
      });
    }

    return saved;
  }

  async assignSeat(
    tenantId: string,
    seatId: string,
    dto: { personId: string },
    actorPersonId = 'system',
    correlationId = 'unknown'
  ): Promise<SeatProps> {
    const existing = await this.getSeat(tenantId, seatId);

    // AC-4: Over-limit seats are read-only
    if (existing.isReadOnly) {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Seat is read-only because organization exceeds its plan seat limit. Upgrade to edit.',
      });
    }

    if (!dto.personId || dto.personId.trim() === '') {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'personId is required for seat assignment',
      });
    }

    const previousPersonId = existing.personId;
    const now = new Date().toISOString();

    // AC-2: Reassigning a seat to another person keeps the card URL, QR, NFC binding, analytics history and leads.
    const updated: SeatProps = {
      ...existing,
      personId: dto.personId.trim(),
      // F14: a claimed invite ("invited") becomes active too.
      status: (existing.status === 'vacant' || existing.status === 'offboarded' || existing.status === 'invited') ? 'active' : existing.status,
      // cardBinding strictly preserved
      cardBinding: existing.cardBinding,
      updatedAt: now,
    };

    const saved = await TenantContext.run(tenantId, () => this.seatRepo.save(updated));

    await this.recordAudit(tenantId, {
      action: 'seat.assigned',
      entityType: 'seat',
      entityId: seatId,
      actorPersonId,
      before: existing,
      after: saved,
    });

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'seat.assigned',
      version: '1.0.0',
      tenantId,
      occurredAt: now,
      correlationId,
      aggregateVersion: 1,
      payload: {
        orgId: tenantId,
        seatId,
        previousPersonId,
        personId: saved.personId,
        bindingsPreserved: true,
      },
    });

    if (saved.status !== existing.status) {
      await this.eventBus.publish({
        eventId: ulid(),
        type: 'seat.status_changed',
        version: '1.0.0',
        tenantId,
        occurredAt: now,
        correlationId,
        aggregateVersion: 1,
        payload: {
          orgId: tenantId,
          seatId,
          previousStatus: existing.status,
          newStatus: saved.status,
        },
      });
    }

    return saved;
  }

  async archiveSeat(
    tenantId: string,
    seatId: string,
    actorPersonId = 'system',
    correlationId = 'unknown'
  ): Promise<SeatProps> {
    const existing = await this.getSeat(tenantId, seatId);
    if (existing.status === 'offboarded') {
      return existing;
    }

    const previousStatus = existing.status;
    const now = new Date().toISOString();
    const updated: SeatProps = {
      ...existing,
      status: 'offboarded',
      updatedAt: now,
    };

    const saved = await TenantContext.run(tenantId, () => this.seatRepo.save(updated));

    await this.recordAudit(tenantId, {
      action: 'seat.archived',
      entityType: 'seat',
      entityId: seatId,
      actorPersonId,
      before: existing,
      after: saved,
    });

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'seat.status_changed',
      version: '1.0.0',
      tenantId,
      occurredAt: now,
      correlationId,
      aggregateVersion: 1,
      payload: {
        orgId: tenantId,
        seatId,
        previousStatus,
        newStatus: 'offboarded',
      },
    });

    return saved;
  }

  // =========================================================================
  // F15 Bulk Actions
  // =========================================================================
  async executeBulkAction(
    tenantId: string,
    actor: { personId: string; role?: Role | string; branchId?: string },
    request: BulkSeatActionRequest
  ): Promise<BulkSeatActionResult & { jobId: string }> {
    const rawRole = actor.role ? String(actor.role).toLowerCase() : '';
    const isOwnerOrAdmin = rawRole === 'owner' || rawRole === 'admin';
    const isBranchManager = rawRole === 'branch_manager' || rawRole === 'branchmanager';

    if (!isOwnerOrAdmin && !isBranchManager) {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Only Owner, Admin, or Branch Manager can execute bulk actions',
      });
    }

    if (!request.seatIds || !Array.isArray(request.seatIds) || request.seatIds.length === 0) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'seatIds array must not be empty',
      });
    }

    const validActions: BulkSeatActionType[] = [
      'change_template',
      'move_branch',
      'move_department',
      'deactivate',
      'resend_invites',
    ];
    if (!validActions.includes(request.action)) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: `Invalid action "${request.action}". Allowed: ${validActions.join(', ')}`,
      });
    }

    // Fetch all target seats
    const seats: SeatProps[] = [];
    for (const seatId of request.seatIds) {
      const seat = await TenantContext.run(tenantId, () => this.seatRepo.findById(seatId));
      if (seat) {
        seats.push(seat);
      }
    }

    // Branch Manager Scope check: all seats MUST belong to actor.branchId
    if (isBranchManager) {
      if (!actor.branchId) {
        throw new ForbiddenException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Forbidden',
          status: 403,
          detail: 'Branch Manager has no assigned branchId',
        });
      }

      const outOfBranchSeat = seats.find((s) => s.branchId !== actor.branchId);
      if (outOfBranchSeat || seats.length !== request.seatIds.length) {
        throw new ForbiddenException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Forbidden',
          status: 403,
          detail: `Branch Manager can only execute bulk actions on seats within branch "${actor.branchId}"`,
        });
      }
    }

    const jobId = ulid();
    const results: BulkSeatActionResultItem[] = [];
    const succeededSeatIds: string[] = [];
    const failedSeatIds: string[] = [];

    for (const seatId of request.seatIds) {
      const seat = seats.find((s) => s.id === seatId);
      if (!seat) {
        results.push({
          seatId,
          status: 'failed',
          message: `Seat "${seatId}" not found`,
        });
        failedSeatIds.push(seatId);
        continue;
      }

      try {
        const now = new Date().toISOString();
        const updated = { ...seat, updatedAt: now };

        switch (request.action) {
          case 'change_template': {
            const templateId = request.payload?.templateId;
            if (!templateId) {
              throw new Error('payload.templateId is required for change_template');
            }
            updated.cardBinding = {
              ...(updated.cardBinding || {}),
              templateId,
            };
            (updated as Record<string, unknown>).templateId = templateId;
            break;
          }
          case 'move_branch': {
            const branchId = request.payload?.branchId;
            if (!branchId) {
              throw new Error('payload.branchId is required for move_branch');
            }
            updated.branchId = branchId;
            break;
          }
          case 'move_department': {
            const departmentId = request.payload?.departmentId;
            if (!departmentId) {
              throw new Error('payload.departmentId is required for move_department');
            }
            updated.departmentId = departmentId;
            break;
          }
          case 'deactivate': {
            updated.status = 'inactive';
            break;
          }
          case 'resend_invites': {
            if (seat.status !== 'invited') {
              results.push({
                seatId,
                status: 'succeeded',
                message: 'Seat is not in invited status (skipped re-sending)',
              });
              succeededSeatIds.push(seatId);
              continue;
            }
            await this.eventBus.publish({
              eventId: ulid(),
              type: 'seat.invite_resent',
              version: '1.0.0',
              tenantId,
              occurredAt: now,
              correlationId: ulid(),
              aggregateVersion: 1,
              payload: {
                orgId: tenantId,
                seatId,
                personId: seat.personId,
              },
            });
            break;
          }
        }

        await TenantContext.run(tenantId, () => this.seatRepo.save(updated));
        results.push({
          seatId,
          status: 'succeeded',
        });
        succeededSeatIds.push(seatId);
      } catch (err: unknown) {
        results.push({
          seatId,
          status: 'failed',
          message: (err as Error).message,
        });
        failedSeatIds.push(seatId);
      }
    }

    const totalRequested = request.seatIds.length;
    const succeededCount = succeededSeatIds.length;
    const failedCount = failedSeatIds.length;

    if (this.bulkJobRepo) {
      const jobDoc: BulkJobDoc = {
        id: jobId,
        tenantId,
        actorPersonId: actor.personId,
        action: request.action,
        payload: request.payload as Record<string, unknown> | undefined,
        totalRequested,
        succeededCount,
        failedCount,
        results,
        createdAt: new Date(),
      };
      await TenantContext.run(tenantId, () => this.bulkJobRepo!.save(jobDoc));
    }

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'seat.bulk_action_completed',
      version: '1.0.0',
      tenantId,
      occurredAt: new Date().toISOString(),
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        orgId: tenantId,
        action: request.action,
        totalRequested,
        succeededCount,
        failedCount,
        succeededSeatIds,
        failedSeatIds,
      },
    });

    return {
      jobId,
      totalRequested,
      succeededCount,
      failedCount,
      results,
    };
  }

  // =========================================================================
  // F15 Custom Fields CRUD
  // =========================================================================
  async listCustomFields(tenantId: string): Promise<CustomFieldDoc[]> {
    if (!this.customFieldRepo) return [];
    return TenantContext.run(tenantId, () => this.customFieldRepo!.listFields());
  }

  async createCustomField(
    tenantId: string,
    def: {
      key: string;
      label: string;
      type: CustomFieldType;
      required?: boolean;
      description?: string;
    },
    _actorPersonId = 'system'
  ): Promise<CustomFieldDoc> {
    if (!this.customFieldRepo) {
      throw new BadRequestException('Custom fields repository not configured');
    }

    if (!def.key || !def.label || !def.type) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'key, label, and type are required',
      });
    }

    const normalizedKey = def.key.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const existing = await TenantContext.run(tenantId, () => this.customFieldRepo!.findByKey(normalizedKey));
    if (existing) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: `Custom field with key "${normalizedKey}" already exists`,
      });
    }

    const validTypes: CustomFieldType[] = ['text', 'number', 'date', 'url'];
    if (!validTypes.includes(def.type)) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: `Invalid custom field type "${def.type}". Allowed: ${validTypes.join(', ')}`,
      });
    }

    const doc: CustomFieldDoc = {
      id: ulid(),
      tenantId,
      key: normalizedKey,
      label: def.label.trim(),
      type: def.type,
      required: Boolean(def.required),
      description: def.description?.trim(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const saved = await TenantContext.run(tenantId, () => this.customFieldRepo!.save(doc));
    return saved;
  }

  async deleteCustomField(
    tenantId: string,
    key: string,
    _actorPersonId = 'system'
  ): Promise<boolean> {
    if (!this.customFieldRepo) return false;
    return TenantContext.run(tenantId, () => this.customFieldRepo!.deleteByKey(key));
  }

  async offboardSeat(
    tenantId: string,
    seatId: string,
    input: OffboardSeatRequest,
    actorPersonId = 'system',
    correlationId = 'unknown'
  ): Promise<HandoverSummaryResponse> {
    const startTime = Date.now();
    const existing = await this.getSeat(tenantId, seatId);

    if (existing.status === 'offboarded') {
      const existingSummary = this.handoverSummaryRepo
        ? await TenantContext.run(tenantId, () => this.handoverSummaryRepo!.findBySeatId(seatId))
        : null;
      if (existingSummary) {
        return {
          seatId: existingSummary.seatId,
          tenantId: existingSummary.tenantId,
          offboardedPersonId: existingSummary.offboardedPersonId,
          offboardedPersonName: existingSummary.offboardedPersonName,
          offboardedAt: existingSummary.offboardedAt,
          visitorAction: existingSummary.visitorAction,
          redirectDestination: existingSummary.redirectDestination,
          leadsRetainedCount: existingSummary.leadsRetainedCount,
          openFollowUpsCount: existingSummary.openFollowUpsCount,
          leadsTransferredToSeatId: existingSummary.leadsTransferredToSeatId,
          analyticsSummary: existingSummary.analyticsSummary,
          activeSessionsRevoked: existingSummary.activeSessionsRevoked,
          generatedInMs: existingSummary.generatedInMs,
        };
      }
    }

    // Validate visitorAction
    const validActions = ['deactivated_message', 'redirect_successor', 'redirect_company'];
    if (!validActions.includes(input.visitorAction)) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: `Invalid visitorAction "${input.visitorAction}". Allowed: ${validActions.join(', ')}`,
      });
    }

    // Validate redirect_successor
    if (input.visitorAction === 'redirect_successor') {
      if (!input.successorSeatId || input.successorSeatId.trim() === '') {
        throw new BadRequestException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Bad Request',
          status: 400,
          detail: 'successorSeatId is required when visitorAction is "redirect_successor"',
        });
      }
      if (input.successorSeatId === seatId) {
        throw new BadRequestException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Bad Request',
          status: 400,
          detail: 'Cannot set successor to the seat being offboarded',
        });
      }
      const successor = await this.getSeat(tenantId, input.successorSeatId);
      if (successor.status === 'offboarded') {
        throw new BadRequestException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Bad Request',
          status: 400,
          detail: 'Successor seat cannot be an offboarded seat',
        });
      }
    }

    // 1. Identity access revocation (< 1 minute SLA)
    let activeSessionsRevoked = 0;
    if (this.identityClient && existing.personId) {
      try {
        const revokeRes = await this.identityClient.revokeMembership(existing.personId, tenantId);
        activeSessionsRevoked = revokeRes.revokedSessionsCount || 0;
      } catch (err: unknown) {
        console.error(`[SeatsService] Identity revocation error for person ${existing.personId}:`, err);
      }
    }

    // 2. Transfer leads to successor / manager if requested
    const targetLeadSeatId = input.transferLeadsToSeatId || input.successorSeatId;
    let handoverStats: HandoverStats = { leadCount: 0, openFollowUpCount: 0, viewsCount: 0, savesCount: 0, sharesCount: 0 };
    if (this.cardsOffboardingClient) {
      try {
        handoverStats = await this.cardsOffboardingClient.handoverLeads({
          tenantId,
          cardId: seatId,
          transferToSeatId: targetLeadSeatId,
        });
      } catch (err: unknown) {
        console.error(`[SeatsService] Cards handover leads error for seat ${seatId}:`, err);
      }
    }

    // 3. Re-point short link destination (< 60 seconds SLA)
    let redirectDestination = input.redirectUrl;
    if (this.cardsOffboardingClient) {
      try {
        const repointRes = await this.cardsOffboardingClient.repointCard({
          tenantId,
          cardId: seatId,
          visitorAction: input.visitorAction,
          redirectUrl: input.redirectUrl,
          customMessage: input.customMessage,
        });
        if (repointRes.newDestinationUrl) {
          redirectDestination = repointRes.newDestinationUrl;
        }
      } catch (err: unknown) {
        console.error(`[SeatsService] Cards repoint error for seat ${seatId}:`, err);
      }
    }

    // 4. Update seat status to offboarded
    const now = new Date().toISOString();
    const previousStatus = existing.status;
    const updated: SeatProps = {
      ...existing,
      status: 'offboarded',
      updatedAt: now,
    };
    await TenantContext.run(tenantId, () => this.seatRepo.save(updated));

    // 5. Generate and persist HandoverSummaryDoc
    const elapsedMs = Date.now() - startTime;
    const summaryDoc: HandoverSummaryDoc = {
      id: ulid(),
      tenantId,
      seatId,
      offboardedPersonId: existing.personId,
      offboardedPersonName: existing.holder?.name || existing.title,
      offboardedAt: now,
      visitorAction: input.visitorAction,
      redirectDestination,
      leadsRetainedCount: handoverStats.leadCount,
      openFollowUpsCount: handoverStats.openFollowUpCount ?? 0,
      leadsTransferredToSeatId: targetLeadSeatId,
      analyticsSummary: {
        totalCardViews: handoverStats.viewsCount,
        totalSaves: handoverStats.savesCount,
        totalShares: handoverStats.sharesCount,
      },
      activeSessionsRevoked,
      generatedInMs: elapsedMs,
      offboardedBy: actorPersonId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (this.handoverSummaryRepo) {
      await TenantContext.run(tenantId, () => this.handoverSummaryRepo!.save(summaryDoc));
    }

    // 6. Record audit log entry
    await this.recordAudit(tenantId, {
      action: 'seat.offboarded',
      entityType: 'seat',
      entityId: seatId,
      actorPersonId,
      before: existing,
      after: updated,
    });

    // 7. Publish domain event
    await this.eventBus.publish({
      eventId: ulid(),
      type: 'seat.offboarded',
      version: '1.0.0',
      tenantId,
      occurredAt: now,
      correlationId,
      aggregateVersion: 1,
      payload: {
        orgId: tenantId,
        seatId,
        personId: existing.personId,
        visitorOption: input.visitorAction,
        successorSeatId: input.successorSeatId,
        occurredAt: now,
      },
    });

    if (previousStatus !== 'offboarded') {
      await this.eventBus.publish({
        eventId: ulid(),
        type: 'seat.status_changed',
        version: '1.0.0',
        tenantId,
        occurredAt: now,
        correlationId,
        aggregateVersion: 1,
        payload: {
          orgId: tenantId,
          seatId,
          previousStatus,
          newStatus: 'offboarded',
        },
      });
    }

    return {
      seatId: summaryDoc.seatId,
      tenantId: summaryDoc.tenantId,
      offboardedPersonId: summaryDoc.offboardedPersonId,
      offboardedPersonName: summaryDoc.offboardedPersonName,
      offboardedAt: summaryDoc.offboardedAt,
      visitorAction: summaryDoc.visitorAction,
      redirectDestination: summaryDoc.redirectDestination,
      leadsRetainedCount: summaryDoc.leadsRetainedCount,
      openFollowUpsCount: summaryDoc.openFollowUpsCount,
      leadsTransferredToSeatId: summaryDoc.leadsTransferredToSeatId,
      analyticsSummary: summaryDoc.analyticsSummary,
      activeSessionsRevoked: summaryDoc.activeSessionsRevoked,
      generatedInMs: summaryDoc.generatedInMs,
    };
  }

  async getHandoverSummary(
    tenantId: string,
    seatId: string,
    requesterPersonId: string,
    requesterRole?: Role | string
  ): Promise<HandoverSummaryResponse> {
    const normalizedRole = requesterRole ? (requesterRole as string).toLowerCase() : undefined;
    const isOwnerOrAdmin = normalizedRole === 'owner' || normalizedRole === 'admin';

    if (!isOwnerOrAdmin && normalizedRole !== undefined) {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Handover summary is accessible only to organization owners and admins',
      });
    }

    if (!this.handoverSummaryRepo) {
      throw new NotFoundException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not Found',
        status: 404,
        detail: `Handover summary for seat "${seatId}" not found`,
      });
    }

    const summary = await TenantContext.run(tenantId, () => this.handoverSummaryRepo!.findBySeatId(seatId));
    if (!summary) {
      throw new NotFoundException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not Found',
        status: 404,
        detail: `Handover summary for seat "${seatId}" not found`,
      });
    }

    // Departing person cannot access company handover summary
    if (summary.offboardedPersonId && summary.offboardedPersonId === requesterPersonId) {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Departing employee is not permitted to access company handover summary',
      });
    }

    return {
      seatId: summary.seatId,
      tenantId: summary.tenantId,
      offboardedPersonId: summary.offboardedPersonId,
      offboardedPersonName: summary.offboardedPersonName,
      offboardedAt: summary.offboardedAt,
      visitorAction: summary.visitorAction,
      redirectDestination: summary.redirectDestination,
      leadsRetainedCount: summary.leadsRetainedCount,
      openFollowUpsCount: summary.openFollowUpsCount,
      leadsTransferredToSeatId: summary.leadsTransferredToSeatId,
      analyticsSummary: summary.analyticsSummary,
      activeSessionsRevoked: summary.activeSessionsRevoked,
      generatedInMs: summary.generatedInMs,
    };
  }

  async getPersonalCardExport(
    tenantId: string,
    seatId: string,
    _requesterPersonId?: string
  ): Promise<PersonalCardExportResponse> {
    const seat = await this.getSeat(tenantId, seatId);
    const org = await TenantContext.run(tenantId, () => this.orgRepo.findById(tenantId));

    let contacts: { phone?: string; email?: string } | null = null;
    if (this.identityClient && seat.personId) {
      try {
        contacts = await this.identityClient.getPersonContacts(seat.personId);
      } catch {
        // Non-blocking
      }
    }

    return {
      exportedAt: new Date().toISOString(),
      personName: seat.title,
      title: seat.title,
      companyName: org?.name || 'OneBridge Company',
      publicCardDetails: {
        bio: '',
        mobile: contacts?.phone,
        email: contacts?.email,
        designation: seat.title,
        businessId: org?.businessId,
      },
      notice: 'Export contains only public digital business card details. Under company policy, customer contacts, leads, and analytics belong strictly to the company and are not included.',
    };
  }
}

