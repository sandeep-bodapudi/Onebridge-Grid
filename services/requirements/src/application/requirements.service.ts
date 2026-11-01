import { ulid } from 'ulid';
import { assertNoContactInfo, EventBus, PLAN_CONFIGS, Plan } from '@onebridge/shared';
import {
  RequirementProps,
  RequirementVisibility,
  RequirementStatus,
  BudgetRange,
} from '../domain/requirement.js';
import { QuoteResponseProps } from '../domain/quote-response.js';
import {
  MongoRequirementRepository,
  MongoRequirementMatchRepository,
} from '../infrastructure/requirement.repository.js';
import { MongoRequirementResponseRepository } from '../infrastructure/quote-response.repository.js';
import { MatchingService } from './matching.service.js';
import { MessagingClient } from '../infrastructure/messaging-client.js';

export interface BuyerActor {
  type: 'member' | 'company';
  id: string;
  name?: string;
  tenantId?: string;
  isVerified?: boolean;
  city?: string;
}

export interface CreateRequirementInput {
  title: string;
  industry: string;
  subCategory?: string;
  quantity?: number;
  unit?: string;
  deliveryCity: string;
  neededBy?: string;
  budgetRange?: BudgetRange;
  description: string;
  attachmentUrls?: string[];
  visibility?: RequirementVisibility;
  buyerAnonymous?: boolean;
}

export interface EditRequirementInput {
  description?: string;
  neededBy?: string;
}

export interface SubmitQuoteInput {
  pricePaise: number;
  availability: string;
  leadTimeDays: number;
  note: string;
}

export interface SupplierMeta {
  companyName: string;
  logoUrl?: string;
  isVerified: boolean;
  relationshipsCount?: number;
  plan: Plan;
}

export class RequirementsService {
  constructor(
    private readonly reqRepo: MongoRequirementRepository,
    private readonly matchRepo: MongoRequirementMatchRepository,
    private readonly respRepo: MongoRequirementResponseRepository,
    private readonly matchingService: MatchingService,
    private readonly messagingClient: MessagingClient,
    private readonly eventBus: EventBus,
    private readonly now: () => Date = () => new Date()
  ) {}

  async createRequirement(actor: BuyerActor, input: CreateRequirementInput): Promise<RequirementProps> {
    assertNoContactInfo(input.description, 'Requirement description');

    if (input.attachmentUrls && input.attachmentUrls.length > 0) {
      for (const url of input.attachmentUrls) {
        assertNoContactInfo(url, 'Attachment filename');
      }
    }

    const currentTime = this.now();
    const currentIso = currentTime.toISOString();

    let expiresDate: Date;
    if (input.neededBy) {
      expiresDate = new Date(new Date(input.neededBy).getTime() + 30 * 86400000);
    } else {
      expiresDate = new Date(currentTime.getTime() + 30 * 86400000);
    }

    const requirement: RequirementProps = {
      id: ulid(),
      buyerType: actor.type,
      buyerId: actor.id,
      tenantId: actor.type === 'company' ? actor.id : actor.tenantId,
      buyerName: actor.name || (actor.type === 'company' ? 'Verified Business' : 'Business Member'),
      buyerCity: actor.city || input.deliveryCity,
      isBuyerVerified: Boolean(actor.isVerified),
      buyerAnonymous: Boolean(input.buyerAnonymous),
      title: input.title.trim(),
      industry: input.industry.trim(),
      subCategory: input.subCategory?.trim(),
      quantity: input.quantity,
      unit: input.unit?.trim(),
      deliveryCity: input.deliveryCity.trim(),
      neededBy: input.neededBy,
      budgetRange: input.budgetRange,
      description: input.description.trim(),
      attachmentUrls: input.attachmentUrls,
      visibility: input.visibility || 'matched_only',
      status: 'open',
      quoteCount: 0,
      createdAt: currentIso,
      updatedAt: currentIso,
      expiresAt: expiresDate.toISOString(),
    };

    const saved = await this.reqRepo.add(requirement);

    // Trigger matching asynchronously
    await this.matchingService.matchRequirement(saved);

    await this.eventBus.publish({
      type: 'requirement.posted',
      tenantId: saved.tenantId || saved.buyerId,
      occurredAt: currentIso,
      payload: {
        requirementId: saved.id,
        buyerType: saved.buyerType,
        buyerId: saved.buyerId,
        industry: saved.industry,
        deliveryCity: saved.deliveryCity,
        visibility: saved.visibility,
      },
    });

    return saved;
  }

  async getBuyerRequirementView(actor: BuyerActor, reqId: string): Promise<RequirementProps> {
    const req = await this.reqRepo.findById(reqId);
    if (!req) throw new Error('Requirement not found');

    if (req.buyerId !== actor.id && req.tenantId !== actor.tenantId && req.tenantId !== actor.id) {
      throw new Error('Unauthorized to view requirement details');
    }

    return req;
  }

  async getSupplierRequirementView(supplierTenantId: string, reqId: string): Promise<RequirementProps> {
    const req = await this.reqRepo.findById(reqId);
    if (!req) throw new Error('Requirement not found');

    const isMatched = await this.matchRepo.isMatched(reqId, supplierTenantId);
    if (!isMatched && req.visibility !== 'public') {
      throw new Error('Requirement not available for this supplier');
    }

    return this.sanitizeForSupplier(req);
  }

  async submitQuote(
    supplierTenantId: string,
    reqId: string,
    input: SubmitQuoteInput,
    meta: SupplierMeta
  ): Promise<QuoteResponseProps> {
    const req = await this.reqRepo.findById(reqId);
    if (!req) throw new Error('Requirement not found');
    if (req.status !== 'open') throw new Error(`Requirement is ${req.status}`);

    const isMatched = await this.matchRepo.isMatched(reqId, supplierTenantId);
    if (!isMatched && req.visibility !== 'public') {
      throw new Error('Requirement is not open to this supplier');
    }

    assertNoContactInfo(input.note, 'Quote note');

    const currentTime = this.now();
    const currentIso = currentTime.toISOString();

    // Check response allowance
    const limit = PLAN_CONFIGS[meta.plan]?.limits.requirement_responses_per_month;
    if (limit !== null && limit !== undefined) {
      const monthStart = new Date(Date.UTC(currentTime.getUTCFullYear(), currentTime.getUTCMonth(), 1)).toISOString();
      const currentUsage = await this.respRepo.countMonthlyQuotes(supplierTenantId, monthStart);
      if (currentUsage >= limit) {
        throw new Error('response_allowance_exceeded: Monthly requirement response allowance exceeded. Upgrade your plan.');
      }
    }

    // Create N08 chat conversation
    const conv = await this.messagingClient.createConversation({
      tenantId: supplierTenantId,
      recipientTenantId: req.tenantId,
      recipientPersonId: req.buyerType === 'member' ? req.buyerId : undefined,
      context: {
        kind: 'requirement',
        id: req.id,
      },
    });

    const quote: QuoteResponseProps = {
      id: ulid(),
      requirementId: req.id,
      supplierTenantId,
      supplierCompanyName: meta.companyName,
      supplierLogoUrl: meta.logoUrl,
      isSupplierVerified: meta.isVerified,
      confirmedRelationshipsCount: meta.relationshipsCount || 0,
      conversationId: conv.id,
      pricePaise: input.pricePaise,
      availability: input.availability,
      leadTimeDays: input.leadTimeDays,
      note: input.note.trim(),
      status: 'submitted',
      submittedAt: currentIso,
      updatedAt: currentIso,
    };

    const saved = await this.respRepo.add(quote);
    await this.reqRepo.incrementQuoteCount(req.id);

    await this.eventBus.publish({
      type: 'requirement.responded',
      tenantId: supplierTenantId,
      occurredAt: currentIso,
      payload: {
        quoteId: saved.id,
        requirementId: req.id,
        buyerTenantId: req.tenantId,
        buyerId: req.buyerId,
        supplierTenantId,
        pricePaise: saved.pricePaise,
        conversationId: saved.conversationId,
      },
    });

    return saved;
  }

  async listQuotesForBuyer(actor: BuyerActor, reqId: string): Promise<{ requirement: RequirementProps; quotes: QuoteResponseProps[] }> {
    const requirement = await this.getBuyerRequirementView(actor, reqId);
    const quotes = await this.respRepo.listByRequirement(reqId);
    return { requirement, quotes };
  }

  async shortlistQuote(actor: BuyerActor, reqId: string, quoteId: string): Promise<void> {
    await this.getBuyerRequirementView(actor, reqId);
    const updated = await this.respRepo.updateStatus(quoteId, 'shortlisted');
    if (!updated) throw new Error('Quote not found');
  }

  async declineQuote(actor: BuyerActor, reqId: string, quoteId: string): Promise<void> {
    await this.getBuyerRequirementView(actor, reqId);
    const updated = await this.respRepo.updateStatus(quoteId, 'declined');
    if (!updated) throw new Error('Quote not found');
  }

  async closeRequirement(actor: BuyerActor, reqId: string, reason: 'fulfilled' | 'cancelled'): Promise<RequirementProps> {
    const req = await this.getBuyerRequirementView(actor, reqId);
    const currentIso = this.now().toISOString();

    const updated = await this.reqRepo.updateRequirement(req.id, {
      status: 'closed',
      closeReason: reason,
      updatedAt: currentIso,
    });
    if (!updated) throw new Error('Failed to close requirement');

    await this.eventBus.publish({
      type: 'requirement.closed',
      tenantId: req.tenantId || req.buyerId,
      occurredAt: currentIso,
      payload: {
        requirementId: req.id,
        reason,
      },
    });

    return updated;
  }

  async listByBuyer(actor: BuyerActor): Promise<RequirementProps[]> {
    return this.reqRepo.listByBuyer(actor.type, actor.id);
  }

  async listMatchedForSupplier(supplierTenantId: string, limit = 20, cursor?: string): Promise<{ items: RequirementProps[]; nextCursor?: string }> {
    const ids = await this.matchRepo.listMatchedRequirementIds(supplierTenantId, limit, cursor);
    const items: RequirementProps[] = [];
    for (const id of ids) {
      const req = await this.reqRepo.findById(id);
      if (req && req.status === 'open') {
        items.push(this.sanitizeForSupplier(req));
      }
    }
    const nextCursor = items.length === limit ? items[items.length - 1].createdAt : undefined;
    return { items, nextCursor };
  }

  async listPublicBoard(city: string, industry: string, limit = 20, cursor?: string): Promise<{ items: RequirementProps[]; nextCursor?: string }> {
    const docs = await this.reqRepo.listPublicBoard(city, industry, limit, cursor);
    const items = docs.map((d) => this.sanitizeForSupplier(d));
    const nextCursor = items.length === limit ? items[items.length - 1].createdAt : undefined;
    return { items, nextCursor };
  }

  private sanitizeForSupplier(req: RequirementProps): RequirementProps {
    const sanitized = { ...req };
    if (sanitized.budgetRange?.hideFromSuppliers) {
      delete (sanitized as any).budgetRange;
    }
    if (sanitized.buyerAnonymous) {
      sanitized.buyerName = sanitized.isBuyerVerified
        ? `A verified buyer in ${sanitized.deliveryCity}`
        : `A buyer in ${sanitized.deliveryCity}`;
      delete (sanitized as any).buyerId;
      delete (sanitized as any).tenantId;
    }
    return sanitized;
  }
}
