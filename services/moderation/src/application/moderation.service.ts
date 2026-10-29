import { ulid } from 'ulid';
import { PublishableEventBus, ProblemException } from '@onebridge/shared';
import type {
  CreateReport,
  Block,
  ModerationAction,
  ModerationActionType,
  ModerationQueuePage,
  Appeal,
  ReportTarget,
} from '@onebridge/api-contracts';
import { MongoReportRepository } from '../infrastructure/mongo-report.repository.js';
import { MongoBlockRepository } from '../infrastructure/mongo-block.repository.js';
import { MongoModerationActionRepository } from '../infrastructure/mongo-moderation-action.repository.js';
import { MongoAppealRepository } from '../infrastructure/mongo-appeal.repository.js';
import { ReportDoc, determinePriority, getPriorityScore, ReportReason, ReportStatus, ReportPriority } from '../domain/report.js';
import { BlockDoc } from '../domain/block.js';
import { ModerationActionDoc } from '../domain/moderation-action.js';
import { AppealDoc } from '../domain/appeal.js';

export class ModerationService {
  constructor(
    private readonly reportRepo: MongoReportRepository,
    private readonly blockRepo: MongoBlockRepository,
    private readonly actionRepo: MongoModerationActionRepository,
    private readonly appealRepo: MongoAppealRepository,
    private readonly eventBus: PublishableEventBus
  ) {}

  // 1. Submit Report
  async submitReport(
    input: CreateReport,
    reporterPersonId?: string,
    reporterIp?: string
  ): Promise<{ id: string; status: string; priority: string }> {
    if (!input.targetType || !input.targetId || !input.reason) {
      throw new ProblemException(400, 'Bad Request', 'targetType, targetId and reason are required');
    }

    const priority = determinePriority(input.reason as ReportReason);
    const priorityScore = getPriorityScore(priority);
    const now = new Date().toISOString();
    const id = ulid();

    const rawInput = input as CreateReport & { tenantId?: string; text?: string; details?: string };
    const doc: ReportDoc = {
      id,
      reporterPersonId,
      reporterIp,
      targetType: input.targetType,
      targetId: input.targetId,
      tenantId: rawInput.tenantId,
      reason: input.reason as ReportReason,
      details: rawInput.text?.slice(0, 1000) || rawInput.details?.slice(0, 1000),
      priority,
      priorityScore,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };

    await this.reportRepo.insert(doc);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'moderation.reported',
      version: '1.0.0',
      tenantId: doc.tenantId || 'global',
      occurredAt: now,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        reportId: id,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
        priority,
      },
    });

    return {
      id: doc.id,
      status: 'open',
      priority: doc.priority,
    };
  }

  // 2. Block member
  async blockMember(blockerPersonId: string, blockedPersonId: string, reason?: string): Promise<Block & { blockerPersonId: string; blockedPersonId: string }> {
    if (blockerPersonId === blockedPersonId) {
      throw new ProblemException(400, 'Bad Request', 'Cannot block yourself');
    }

    const existing = await this.blockRepo.findActiveByBlockerAndBlocked(blockerPersonId, blockedPersonId);
    if (existing) {
      return {
        id: existing.id,
        blockerPersonId: existing.blockerPersonId,
        blockedPersonId: existing.blockedPersonId,
        blocked: {
          type: 'member',
          id: existing.blockedPersonId,
          name: 'Blocked User',
          verified: false,
        },
        createdAt: existing.createdAt,
      };
    }

    const now = new Date().toISOString();
    const id = ulid();

    const doc: BlockDoc = {
      id,
      blockerPersonId,
      blockedPersonId,
      reason,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };

    await this.blockRepo.insert(doc);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'member.blocked',
      version: '1.0.0',
      tenantId: 'global',
      occurredAt: now,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        blockId: id,
        blockerId: blockerPersonId,
        blockedId: blockedPersonId,
      },
    });

    return {
      id: doc.id,
      blockerPersonId: doc.blockerPersonId,
      blockedPersonId: doc.blockedPersonId,
      blocked: {
        type: 'member',
        id: doc.blockedPersonId,
        name: 'Blocked User',
        verified: false,
      },
      createdAt: doc.createdAt,
    };
  }

  // 3. Unblock member
  async unblockMember(blockerPersonId: string, blockId: string): Promise<void> {
    const block = await this.blockRepo.findById(blockId);
    if (!block) {
      throw new ProblemException(404, 'Not Found', 'Block not found');
    }

    if (block.blockerPersonId !== blockerPersonId) {
      throw new ProblemException(403, 'Forbidden', 'Not your block');
    }

    if (block.status === 'removed') {
      return;
    }

    const now = new Date().toISOString();
    block.status = 'removed';
    block.updatedAt = now;
    await this.blockRepo.update(block);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'member.unblocked',
      version: '1.0.0',
      tenantId: 'global',
      occurredAt: now,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        blockId: block.id,
        blockerId: block.blockerPersonId,
        blockedId: block.blockedPersonId,
      },
    });
  }

  // 4. List my blocks
  async listMyBlocks(blockerPersonId: string): Promise<Array<Block & { blockerPersonId: string; blockedPersonId: string }>> {
    const docs = await this.blockRepo.listActiveByBlocker(blockerPersonId);
    return docs.map((d) => ({
      id: d.id,
      blockerPersonId: d.blockerPersonId,
      blockedPersonId: d.blockedPersonId,
      blocked: {
        type: 'member',
        id: d.blockedPersonId,
        name: 'Blocked User',
        verified: false,
      },
      createdAt: d.createdAt,
    }));
  }

  // 5. Check bilateral block
  async isBilateralBlocked(personA: string, personB: string): Promise<boolean> {
    const block = await this.blockRepo.findActiveBilateralBlock(personA, personB);
    return Boolean(block);
  }

  // 6. Get all blocked or blocker IDs for a person
  async getBilateralBlockedIds(personId: string): Promise<string[]> {
    return this.blockRepo.findBlockedOrBlockerIds(personId);
  }

  // 7. Get ops moderation queue
  async getModerationQueue(params: {
    status?: string;
    priority?: string;
    page?: number;
    limit?: number;
  }): Promise<ModerationQueuePage & { total: number; page: number; limit: number }> {
    const res = await this.reportRepo.findQueue({
      status: (params.status === 'open' || params.status === 'under_review' || params.status === 'actioned' || params.status === 'dismissed')
        ? (params.status as ReportStatus)
        : undefined,
      priority: (params.priority === 'high' || params.priority === 'normal')
        ? (params.priority as ReportPriority)
        : undefined,
      page: params.page,
      limit: params.limit,
    });

    const page = params.page || 1;
    const limit = params.limit || 20;

    return {
      items: res.items.map((r) => ({
        id: r.id,
        targetType: r.targetType as ReportTarget,
        targetId: r.targetId,
        reportCount: 1,
        reasons: [r.reason],
        priority: r.priority as 'high' | 'normal',
        firstReportedAt: r.createdAt,
      })),
      total: res.total,
      page,
      limit,
      nextCursor: page * limit < res.total ? String(page + 1) : undefined,
    };
  }

  // 8. Record moderation action
  async recordModerationAction(
    reviewerPersonId: string,
    input: {
      targetType: ReportTarget;
      targetId: string;
      action?: ModerationActionType | string;
      actionType?: ModerationActionType | string;
      reason: string;
      rule?: string;
      notes?: string;
      until?: string;
      expiresAt?: string;
      durationHours?: number;
      reportId?: string;
    }
  ): Promise<ModerationAction & { actionType: string; reviewerPersonId: string }> {
    const action = (input.action || input.actionType) as ModerationActionType;
    if (!input.targetType || !input.targetId || !action || !input.reason) {
      throw new ProblemException(400, 'Bad Request', 'targetType, targetId, action and reason are required');
    }

    const now = new Date().toISOString();
    const id = ulid();

    const doc: ModerationActionDoc = {
      id,
      reviewerPersonId,
      reportId: input.reportId,
      targetType: input.targetType,
      targetId: input.targetId,
      actionType: action,
      reason: input.reason,
      notes: input.notes,
      expiresAt: input.until || input.expiresAt,
      createdAt: now,
    };

    await this.actionRepo.insert(doc);

    // If linked to a report, mark the report actioned or dismissed
    if (input.reportId) {
      const report = await this.reportRepo.findById(input.reportId);
      if (report) {
        report.status = action === 'dismiss' ? 'dismissed' : 'actioned';
        report.assignedReviewerId = reviewerPersonId;
        report.updatedAt = now;
        await this.reportRepo.update(report);
      }
    }

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'moderation.action_taken',
      version: '1.0.0',
      tenantId: 'global',
      occurredAt: now,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        actionId: id,
        targetType: input.targetType,
        targetId: input.targetId,
        actionType: action,
        reason: input.reason,
        reviewerId: reviewerPersonId,
      },
    });

    return {
      id: doc.id,
      reviewerId: doc.reviewerPersonId,
      reviewerPersonId: doc.reviewerPersonId,
      targetType: doc.targetType,
      targetId: doc.targetId,
      action: doc.actionType as ModerationAction['action'],
      actionType: doc.actionType,
      reason: doc.reason,
      rule: input.rule,
      until: doc.expiresAt,
      createdAt: doc.createdAt,
    };
  }

  // 9. Submit appeal
  async submitAppeal(appellantPersonId: string, moderationActionId: string, reason: string): Promise<Appeal & { moderationActionId: string }> {
    const action = await this.actionRepo.findById(moderationActionId);
    if (!action) {
      throw new ProblemException(404, 'Not Found', 'Moderation action not found');
    }

    const existing = await this.appealRepo.findByActionId(moderationActionId);
    if (existing) {
      throw new ProblemException(409, 'Conflict', 'An appeal has already been submitted for this action');
    }

    const now = new Date().toISOString();
    const id = ulid();

    const doc: AppealDoc = {
      id,
      moderationActionId,
      appellantPersonId,
      reason,
      status: 'submitted',
      originalReviewerPersonId: action.reviewerPersonId,
      createdAt: now,
    };

    await this.appealRepo.insert(doc);

    return {
      id: doc.id,
      actionId: doc.moderationActionId,
      moderationActionId: doc.moderationActionId,
      status: 'pending',
      text: doc.reason,
      createdAt: doc.createdAt,
    };
  }

  // 10. Decide appeal (Different reviewer rule)
  async decideAppeal(
    deciderReviewerPersonId: string,
    appealId: string,
    decision: 'uphold' | 'reverse' | 'approved' | 'rejected',
    notes?: string
  ): Promise<Appeal & { decisionNotes?: string }> {
    const appeal = await this.appealRepo.findById(appealId);
    if (!appeal) {
      throw new ProblemException(404, 'Not Found', 'Appeal not found');
    }

    if (appeal.status !== 'submitted') {
      throw new ProblemException(400, 'Bad Request', 'Appeal is already decided');
    }

    // STRICT SAFETY RULE: An appeal must be decided by a DIFFERENT reviewer!
    if (deciderReviewerPersonId === appeal.originalReviewerPersonId) {
      throw new ProblemException(
        403,
        'Forbidden',
        'Independence violation: An appeal must be reviewed by a different reviewer than the original decision maker.'
      );
    }

    const now = new Date().toISOString();
    const internalDecision = decision === 'uphold' || decision === 'rejected' ? 'rejected' : 'approved';
    appeal.status = internalDecision;
    appeal.decidedByPersonId = deciderReviewerPersonId;
    appeal.decisionNotes = notes;
    appeal.decidedAt = now;

    await this.appealRepo.update(appeal);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'appeal.decided',
      version: '1.0.0',
      tenantId: 'global',
      occurredAt: now,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        appealId: appeal.id,
        moderationActionId: appeal.moderationActionId,
        decision: internalDecision,
        decidedBy: deciderReviewerPersonId,
      },
    });

    return {
      id: appeal.id,
      actionId: appeal.moderationActionId,
      status: (decision === 'uphold' ? 'upheld' : decision === 'reverse' ? 'reversed' : decision) as Appeal['status'],
      text: appeal.reason,
      decisionNotes: appeal.decisionNotes,
      decidedAt: appeal.decidedAt,
      createdAt: appeal.createdAt,
    };
  }
}
