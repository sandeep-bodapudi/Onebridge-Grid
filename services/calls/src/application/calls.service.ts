import { ulid } from 'ulid';
import {
  CallRequest,
  CallRequestPage,
  CallRequestStatus,
  CallTopic,
  ActorRef,
  ActorSummary,
} from '@onebridge/api-contracts';
import { EventBus, ProblemException } from '@onebridge/shared';
import {
  CallRequestDoc,
  TimeSlot,
  validateSlots,
  encryptCallPhone,
  decryptCallPhone,
  computeCallBlindIndex,
} from '../domain/call-request.js';
import { MongoCallRequestRepository } from '../infrastructure/mongo-call-request.repository.js';
import { EnquiryRoutingClient } from '../infrastructure/cards-routing.client.js';

export interface CreateCallRequestInput {
  to: ActorRef;
  viaCardSeatId?: string;
  branchId?: string;
  topic: CallTopic;
  slots: TimeSlot[];
  language: 'en' | 'hi';
  note?: string;
  phone: string;
  consent: boolean;
}

export class CallsService {
  constructor(
    private readonly repository: MongoCallRequestRepository,
    private readonly routingClient: EnquiryRoutingClient,
    private readonly eventBus: EventBus,
    private readonly encryptionKey: Buffer,
    private readonly now: () => Date = () => new Date()
  ) {}

  async createCallRequest(
    requesterPersonId: string,
    input: CreateCallRequestInput
  ): Promise<CallRequest> {
    if (!input.consent) {
      throw new ProblemException(400, 'Bad Request', 'Consent must be granted to share phone number with receiver');
    }

    validateSlots(input.slots);

    // 1. Enforce 1 open request rule
    const existing = await this.repository.findOpenByRequesterAndReceiver(
      requesterPersonId,
      input.to.id
    );
    if (existing) {
      throw new ProblemException(
        409,
        'Conflict',
        'An open call request to this receiver already exists'
      );
    }

    // 2. Check monthly limits
    const now = this.now();
    const monthIso = now.toISOString().substring(0, 7); // 'YYYY-MM'

    const sentThisMonth = await this.repository.countSentInCurrentMonth(requesterPersonId, monthIso);
    if (sentThisMonth >= 5) {
      throw new ProblemException(429, 'Too Many Requests', 'Monthly call request limit reached');
    }

    let tenantId: string | undefined;
    let routedSeatId = input.viaCardSeatId;

    if (input.to.type === 'company') {
      tenantId = input.to.id;
      const receivedThisMonth = await this.repository.countReceivedInCurrentMonth(input.to.id, monthIso);
      if (receivedThisMonth >= 5) {
        throw new ProblemException(429, 'Too Many Requests', 'Receiver has reached monthly free call request limit');
      }

      if (!routedSeatId) {
        const route = await this.routingClient.getRoute(input.to.id);
        if (route?.seatId) {
          routedSeatId = route.seatId;
        }
      }
    }

    const id = ulid();
    const encryptedPhone = encryptCallPhone({
      phone: input.phone,
      key: this.encryptionKey,
      kid: 'k1',
      callRequestId: id,
    });

    const phoneBlindIndex = computeCallBlindIndex({
      indexKey: this.encryptionKey,
      receiverId: input.to.id,
      phone: input.phone,
    });

    const createdAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString();

    const doc: CallRequestDoc = {
      id,
      requesterPersonId,
      receiverType: input.to.type,
      receiverId: input.to.id,
      tenantId,
      routedSeatId,
      viaCardSeatId: input.viaCardSeatId,
      branchId: input.branchId,
      topic: input.topic,
      slots: input.slots,
      language: input.language,
      note: input.note?.substring(0, 500),
      encryptedPhone,
      phoneBlindIndex,
      consent: true,
      consentAt: createdAt,
      status: 'requested',
      createdAt,
      updatedAt: createdAt,
      expiresAt,
    };

    await this.repository.insert(doc);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'call_request.created',
      version: '1.0.0',
      tenantId: tenantId || 'global',
      occurredAt: createdAt,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        callRequestId: id,
        receiverType: input.to.type,
        receiverId: input.to.id,
        routedSeatId,
      },
    });

    return this.toView(doc, requesterPersonId);
  }

  async getCallRequest(
    callerPersonId: string,
    id: string,
    activeTenantId?: string,
    callerRole?: string
  ): Promise<CallRequest> {
    const doc = await this.repository.findById(id);
    if (!doc) {
      throw new ProblemException(404, 'Not Found', 'Call request not found');
    }

    this.assertCanView(doc, callerPersonId, activeTenantId, callerRole);
    return this.toView(doc, callerPersonId, activeTenantId, callerRole);
  }

  async listMyCallRequests(
    personId: string,
    role: 'requester' | 'receiver',
    status?: CallRequestStatus,
    cursor?: string,
    limit = 20
  ): Promise<CallRequestPage> {
    const result =
      role === 'requester'
        ? await this.repository.findByRequester(personId, status, limit, cursor)
        : await this.repository.findByReceiver(personId, status, limit, cursor);

    return {
      items: result.items.map((doc) => this.toView(doc, personId)),
      nextCursor: result.nextCursor,
    };
  }

  async listOrgCallRequests(
    tenantId: string,
    callerPersonId: string,
    callerRole: string,
    status?: CallRequestStatus,
    cursor?: string,
    limit = 20
  ): Promise<CallRequestPage> {
    if (!['owner', 'admin', 'branch_manager', 'employee'].includes(callerRole)) {
      throw new ProblemException(403, 'Forbidden', 'Not authorized to view company call requests');
    }

    const result = await this.repository.findByOrg(tenantId, status, limit, cursor);
    return {
      items: result.items.map((doc) => this.toView(doc, callerPersonId, tenantId, callerRole)),
      nextCursor: result.nextCursor,
    };
  }

  async acceptCallRequest(
    callerPersonId: string,
    id: string,
    scheduledAt: string,
    activeTenantId?: string,
    callerRole?: string
  ): Promise<CallRequest> {
    const doc = await this.repository.findById(id);
    if (!doc) throw new ProblemException(404, 'Not Found', 'Call request not found');

    this.assertCanManage(doc, callerPersonId, activeTenantId, callerRole);

    if (doc.status !== 'requested' && doc.status !== 'rescheduling') {
      throw new ProblemException(400, 'Bad Request', `Cannot accept call request in status '${doc.status}'`);
    }

    const now = this.now();
    doc.status = 'scheduled';
    doc.scheduledAt = scheduledAt;
    doc.updatedAt = now.toISOString();

    await this.repository.update(doc);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'call_request.status_changed',
      version: '1.0.0',
      tenantId: doc.tenantId || 'global',
      occurredAt: doc.updatedAt,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        callRequestId: doc.id,
        status: doc.status,
        scheduledAt: doc.scheduledAt,
      },
    });

    return this.toView(doc, callerPersonId, activeTenantId, callerRole);
  }

  async proposeNewTime(
    callerPersonId: string,
    id: string,
    proposedAt: string,
    note?: string,
    activeTenantId?: string,
    callerRole?: string
  ): Promise<CallRequest> {
    const doc = await this.repository.findById(id);
    if (!doc) throw new ProblemException(404, 'Not Found', 'Call request not found');

    this.assertCanManage(doc, callerPersonId, activeTenantId, callerRole);

    if (doc.status !== 'requested') {
      throw new ProblemException(400, 'Bad Request', `Cannot propose time for request in status '${doc.status}'`);
    }

    const now = this.now();
    doc.status = 'rescheduling';
    doc.proposedAt = proposedAt;
    doc.proposeNote = note;
    doc.updatedAt = now.toISOString();

    await this.repository.update(doc);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'call_request.status_changed',
      version: '1.0.0',
      tenantId: doc.tenantId || 'global',
      occurredAt: doc.updatedAt,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        callRequestId: doc.id,
        status: doc.status,
        proposedAt: doc.proposedAt,
      },
    });

    return this.toView(doc, callerPersonId, activeTenantId, callerRole);
  }

  async respondProposal(
    callerPersonId: string,
    id: string,
    accept: boolean
  ): Promise<CallRequest> {
    const doc = await this.repository.findById(id);
    if (!doc) throw new ProblemException(404, 'Not Found', 'Call request not found');

    if (doc.requesterPersonId !== callerPersonId) {
      throw new ProblemException(403, 'Forbidden', 'Only the requester can respond to a proposed time');
    }

    if (doc.status !== 'rescheduling' || !doc.proposedAt) {
      throw new ProblemException(400, 'Bad Request', 'No pending proposed time to respond to');
    }

    const now = this.now();
    doc.status = accept ? 'scheduled' : 'declined';
    if (accept) {
      doc.scheduledAt = doc.proposedAt;
    } else {
      doc.declineReason = 'requester_declined_proposal';
    }
    doc.updatedAt = now.toISOString();

    await this.repository.update(doc);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'call_request.status_changed',
      version: '1.0.0',
      tenantId: doc.tenantId || 'global',
      occurredAt: doc.updatedAt,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        callRequestId: doc.id,
        status: doc.status,
        scheduledAt: doc.scheduledAt,
      },
    });

    return this.toView(doc, callerPersonId);
  }

  async declineCallRequest(
    callerPersonId: string,
    id: string,
    reason: string,
    activeTenantId?: string,
    callerRole?: string
  ): Promise<CallRequest> {
    const doc = await this.repository.findById(id);
    if (!doc) throw new ProblemException(404, 'Not Found', 'Call request not found');

    this.assertCanManage(doc, callerPersonId, activeTenantId, callerRole);

    if (doc.status === 'completed' || doc.status === 'cancelled') {
      throw new ProblemException(400, 'Bad Request', `Cannot decline call request in status '${doc.status}'`);
    }

    const now = this.now();
    doc.status = 'declined';
    doc.declineReason = reason;
    doc.updatedAt = now.toISOString();

    await this.repository.update(doc);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'call_request.status_changed',
      version: '1.0.0',
      tenantId: doc.tenantId || 'global',
      occurredAt: doc.updatedAt,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        callRequestId: doc.id,
        status: doc.status,
      },
    });

    return this.toView(doc, callerPersonId, activeTenantId, callerRole);
  }

  async cancelCallRequest(callerPersonId: string, id: string): Promise<CallRequest> {
    const doc = await this.repository.findById(id);
    if (!doc) throw new ProblemException(404, 'Not Found', 'Call request not found');

    if (doc.requesterPersonId !== callerPersonId) {
      throw new ProblemException(403, 'Forbidden', 'Only the requester can cancel the request');
    }

    if (doc.status === 'completed' || doc.status === 'declined') {
      throw new ProblemException(400, 'Bad Request', `Cannot cancel call request in status '${doc.status}'`);
    }

    const now = this.now();
    doc.status = 'cancelled';
    doc.updatedAt = now.toISOString();

    await this.repository.update(doc);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'call_request.status_changed',
      version: '1.0.0',
      tenantId: doc.tenantId || 'global',
      occurredAt: doc.updatedAt,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        callRequestId: doc.id,
        status: doc.status,
      },
    });

    return this.toView(doc, callerPersonId);
  }

  async recordOutcome(
    callerPersonId: string,
    id: string,
    outcome: 'completed' | 'missed',
    activeTenantId?: string,
    callerRole?: string
  ): Promise<CallRequest> {
    const doc = await this.repository.findById(id);
    if (!doc) throw new ProblemException(404, 'Not Found', 'Call request not found');

    this.assertCanManage(doc, callerPersonId, activeTenantId, callerRole);

    if (doc.status !== 'scheduled') {
      throw new ProblemException(400, 'Bad Request', 'Can only record outcome for scheduled calls');
    }

    const now = this.now();
    doc.status = outcome;
    doc.outcome = outcome;
    doc.updatedAt = now.toISOString();

    await this.repository.update(doc);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'call_request.status_changed',
      version: '1.0.0',
      tenantId: doc.tenantId || 'global',
      occurredAt: doc.updatedAt,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        callRequestId: doc.id,
        status: doc.status,
      },
    });

    return this.toView(doc, callerPersonId, activeTenantId, callerRole);
  }

  async expireStaleRequests(): Promise<number> {
    const now = this.now().toISOString();
    const staleDocs = await this.repository.findExpiredRequests(now);

    for (const doc of staleDocs) {
      doc.status = 'expired';
      doc.updatedAt = now;
      await this.repository.update(doc);

      await this.eventBus.publish({
        eventId: ulid(),
        type: 'call_request.status_changed',
        version: '1.0.0',
        tenantId: doc.tenantId || 'global',
        occurredAt: now,
        correlationId: ulid(),
        aggregateVersion: 1,
        payload: {
          callRequestId: doc.id,
          status: 'expired',
        },
      });
    }

    return staleDocs.length;
  }

  /**
   * Internal endpoint for Cards service to fetch decrypted lead data on call_request.created
   */
  async getLeadInfo(callRequestId: string): Promise<{
    requesterPersonId: string;
    phone: string;
    topic: string;
    note?: string;
    tenantId?: string;
    routedSeatId?: string;
    createdAt: string;
  }> {
    const doc = await this.repository.findById(callRequestId);
    if (!doc) throw new ProblemException(404, 'Not Found', 'Call request not found');

    const phone = decryptCallPhone({
      encrypted: doc.encryptedPhone,
      key: this.encryptionKey,
      callRequestId: doc.id,
    });

    return {
      requesterPersonId: doc.requesterPersonId,
      phone,
      topic: doc.topic,
      note: doc.note,
      tenantId: doc.tenantId,
      routedSeatId: doc.routedSeatId,
      createdAt: doc.createdAt,
    };
  }

  private assertCanView(
    doc: CallRequestDoc,
    callerPersonId: string,
    activeTenantId?: string,
    callerRole?: string
  ): void {
    if (doc.requesterPersonId === callerPersonId) return;
    if (doc.receiverType === 'member' && doc.receiverId === callerPersonId) return;
    if (
      doc.receiverType === 'company' &&
      doc.receiverId === activeTenantId &&
      callerRole &&
      ['owner', 'admin', 'branch_manager', 'employee'].includes(callerRole)
    ) {
      return;
    }
    throw new ProblemException(403, 'Forbidden', 'Not authorized to view this call request');
  }

  private assertCanManage(
    doc: CallRequestDoc,
    callerPersonId: string,
    activeTenantId?: string,
    callerRole?: string
  ): void {
    if (doc.receiverType === 'member' && doc.receiverId === callerPersonId) return;
    if (
      doc.receiverType === 'company' &&
      doc.receiverId === activeTenantId &&
      callerRole &&
      ['owner', 'admin', 'branch_manager', 'employee'].includes(callerRole)
    ) {
      return;
    }
    throw new ProblemException(403, 'Forbidden', 'Not authorized to manage this call request');
  }

  private toView(
    doc: CallRequestDoc,
    callerPersonId: string,
    activeTenantId?: string,
    callerRole?: string
  ): CallRequest {
    const requester: ActorSummary = {
      type: 'member',
      id: doc.requesterPersonId,
      name: 'OneBridge Member',
      verified: false,
    };

    const receiver: ActorSummary = {
      type: doc.receiverType,
      id: doc.receiverId,
      name: doc.receiverType === 'company' ? 'OneBridge Company' : 'OneBridge Member',
      verified: false,
    };

    // D-CONTACT Privacy Rule: requesterPhone is returned ONLY to the receiver after acceptance
    let requesterPhone: string | undefined;
    const isReceiver =
      (doc.receiverType === 'member' && doc.receiverId === callerPersonId) ||
      (doc.receiverType === 'company' &&
        doc.receiverId === activeTenantId &&
        callerRole &&
        ['owner', 'admin', 'branch_manager', 'employee'].includes(callerRole));

    const isAcceptedState = ['scheduled', 'rescheduling', 'completed', 'missed'].includes(doc.status);

    if (isReceiver && isAcceptedState) {
      try {
        requesterPhone = decryptCallPhone({
          encrypted: doc.encryptedPhone,
          key: this.encryptionKey,
          callRequestId: doc.id,
        });
      } catch {
        requesterPhone = undefined;
      }
    }

    return {
      id: doc.id,
      status: doc.status,
      requester,
      receiver,
      routedSeatId: doc.routedSeatId,
      topic: doc.topic,
      slots: doc.slots,
      language: doc.language,
      note: doc.note,
      requesterPhone,
      scheduledAt: doc.scheduledAt,
      proposedAt: doc.proposedAt,
      declineReason: doc.declineReason,
      createdAt: doc.createdAt,
      expiresAt: doc.expiresAt,
    };
  }
}
