import { ulid } from 'ulid';
import { EventBus } from '@onebridge/shared';
import { RequirementProps, RequirementMatchProps } from '../domain/requirement.js';
import { MongoRequirementMatchRepository } from '../infrastructure/requirement.repository.js';
import { SearchClient } from '../infrastructure/search-client.js';

export class MatchingService {
  constructor(
    private readonly matchRepo: MongoRequirementMatchRepository,
    private readonly searchClient: SearchClient,
    private readonly eventBus: EventBus,
    private readonly now: () => Date = () => new Date()
  ) {}

  async matchRequirement(requirement: RequirementProps): Promise<string[]> {
    const suppliers = await this.searchClient.findMatchingSuppliers(
      requirement.industry,
      requirement.deliveryCity,
      requirement.subCategory
    );

    // Filter out self-matching if buyer is a company
    const eligibleSuppliers = suppliers.filter(
      (s) => s.tenantId !== requirement.tenantId && s.tenantId !== requirement.buyerId
    );

    // Sort: verified suppliers first, then by score descending
    eligibleSuppliers.sort((a, b) => {
      if (a.isVerified !== b.isVerified) return a.isVerified ? -1 : 1;
      return b.score - a.score;
    });

    const currentTime = this.now().toISOString();
    const matches: RequirementMatchProps[] = eligibleSuppliers.map((s) => ({
      id: ulid(),
      requirementId: requirement.id,
      tenantId: s.tenantId,
      score: s.score,
      notifiedAt: currentTime,
      createdAt: currentTime,
    }));

    await this.matchRepo.addMatches(matches);

    for (const match of matches) {
      await this.eventBus.publish({
        type: 'requirement.matched',
        tenantId: match.tenantId,
        occurredAt: currentTime,
        payload: {
          requirementId: requirement.id,
          supplierTenantId: match.tenantId,
          industry: requirement.industry,
          deliveryCity: requirement.deliveryCity,
          hasBudget: Boolean(requirement.budgetRange && !requirement.budgetRange.hideFromSuppliers),
        },
      });
    }

    return matches.map((m) => m.tenantId);
  }
}
