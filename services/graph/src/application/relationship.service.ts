import { ulid } from 'ulid';
import { assertNoContactInfo, EventBus, PLAN_CONFIGS, Plan } from '@onebridge/shared';
import {
  RelationshipProps,
  RelationshipType,
  computeReverseType,
} from '../domain/relationship.js';
import { MongoRelationshipRepository } from '../infrastructure/relationship.repository.js';
import { IdentityClient } from '../infrastructure/identity-client.js';

export interface ActorInfo {
  id: string;
  role: string;
}

export interface ProposeRelationshipInput {
  toTenantId: string;
  type: RelationshipType;
  sinceYear?: number;
  productsOrServices?: string;
  city?: string;
}

export interface RelationshipConfirmInput {
  sinceYear?: number;
  productsOrServices?: string;
  city?: string;
}

export interface RelationshipPatch {
  visibility?: 'public' | 'private';
  sinceYear?: number;
  productsOrServices?: string;
  city?: string;
}

export interface PublicRelationshipsSummary {
  suppliers: RelationshipProps[];
  clients: RelationshipProps[];
  distributors: RelationshipProps[];
  partners: RelationshipProps[];
  contractors: RelationshipProps[];
  privateClientsCount: number;
  privateSuppliersCount: number;
  totalCount: number;
}

export class RelationshipService {
  constructor(
    private readonly relRepo: MongoRelationshipRepository,
    private readonly identityClient: IdentityClient,
    private readonly eventBus: EventBus,
    private readonly now: () => Date = () => new Date()
  ) {}

  async proposeRelationship(
    actor: ActorInfo,
    actorTenantId: string,
    input: ProposeRelationshipInput,
    plan: Plan = 'starter'
  ): Promise<RelationshipProps> {
    if (actor.role !== 'owner' && actor.role !== 'admin') {
      throw new Error('Only Organization Owner or Admin can propose business relationships');
    }

    if (plan === 'free') {
      throw new Error('Cannot propose relationships on Free plan. Upgrade to propose verified partners.');
    }

    const limit = PLAN_CONFIGS[plan]?.limits.relationships;
    if (limit !== null && limit !== undefined) {
      const currentCount = await this.relRepo.countConfirmedByTenant(actorTenantId);
      if (currentCount >= limit) {
        throw new Error('Relationship limit reached for current plan. Upgrade to add more.');
      }
    }

    if (input.productsOrServices) {
      assertNoContactInfo(input.productsOrServices, 'Relationship details');
    }

    const fromOrg = await this.identityClient.getOrgInfo(actorTenantId);
    const toOrg = await this.identityClient.getOrgInfo(input.toTenantId);
    if (!fromOrg || !toOrg) {
      throw new Error('Company not found');
    }

    const reverseType = computeReverseType(input.type);

    // Duplicate check
    const existing = await this.relRepo.findActiveBetween(actorTenantId, input.toTenantId, input.type, reverseType);
    if (existing) {
      throw new Error('An active or pending relationship of this type already exists between these companies');
    }

    const isSameOwner = fromOrg.ownerPersonId === toOrg.ownerPersonId;
    const currentTime = this.now().toISOString();

    const rel: RelationshipProps = {
      id: ulid(),
      fromTenantId: actorTenantId,
      toTenantId: input.toTenantId,
      fromCompanyName: fromOrg.companyName,
      toCompanyName: toOrg.companyName,
      fromSlug: fromOrg.slug,
      toSlug: toOrg.slug,
      fromLogoUrl: fromOrg.logoUrl,
      toLogoUrl: toOrg.logoUrl,
      type: input.type,
      reverseType,
      sinceYear: input.sinceYear,
      productsOrServices: input.productsOrServices,
      city: input.city,
      status: 'proposed',
      visibility: 'public',
      isVerified: false,
      isRelatedCompany: isSameOwner,
      proposedBy: actor.id,
      createdAt: currentTime,
      updatedAt: currentTime,
    };

    const saved = await this.relRepo.add(rel);

    await this.eventBus.publish({
      type: 'relationship.proposed',
      tenantId: actorTenantId,
      occurredAt: currentTime,
      payload: {
        relationshipId: saved.id,
        fromTenantId: saved.fromTenantId,
        toTenantId: saved.toTenantId,
        type: saved.type,
        proposedBy: saved.proposedBy,
      },
    });

    return saved;
  }

  async confirmRelationship(
    actor: ActorInfo,
    actorTenantId: string,
    relId: string,
    edits?: RelationshipConfirmInput
  ): Promise<RelationshipProps> {
    if (actor.role !== 'owner' && actor.role !== 'admin') {
      throw new Error('Only Organization Owner or Admin can confirm business relationships');
    }

    const rel = await this.relRepo.findById(relId);
    if (!rel) {
      throw new Error('Relationship not found');
    }

    if (rel.toTenantId !== actorTenantId) {
      throw new Error('Only the receiving company can confirm this relationship');
    }

    if (rel.status !== 'proposed') {
      throw new Error(`Cannot confirm relationship in ${rel.status} state`);
    }

    const fromOrg = await this.identityClient.getOrgInfo(rel.fromTenantId);
    const toOrg = await this.identityClient.getOrgInfo(rel.toTenantId);
    const isSameOwner = Boolean(
      rel.isRelatedCompany || (fromOrg && toOrg && fromOrg.ownerPersonId === toOrg.ownerPersonId)
    );

    if (isSameOwner) {
      throw new Error('same_owner_relationship_prohibited: Companies sharing an owner cannot confirm each other as business partners');
    }

    if (edits?.productsOrServices) {
      assertNoContactInfo(edits.productsOrServices, 'Relationship details');
    }

    const isVerified = Boolean(fromOrg?.isKybVerified && toOrg?.isKybVerified);
    const currentTime = this.now().toISOString();

    const update: Partial<RelationshipProps> = {
      status: 'confirmed',
      isVerified,
      confirmedBy: actor.id,
      confirmedAt: currentTime,
      updatedAt: currentTime,
    };

    if (edits) {
      if (edits.sinceYear !== undefined) update.sinceYear = edits.sinceYear;
      if (edits.productsOrServices !== undefined) update.productsOrServices = edits.productsOrServices;
      if (edits.city !== undefined) update.city = edits.city;
    }

    const updated = await this.relRepo.updateRelationship(relId, update);
    if (!updated) {
      throw new Error('Failed to update relationship');
    }

    await this.eventBus.publish({
      type: 'relationship.confirmed',
      tenantId: actorTenantId,
      occurredAt: currentTime,
      payload: {
        relationshipId: updated.id,
        fromTenantId: updated.fromTenantId,
        toTenantId: updated.toTenantId,
        isVerified: updated.isVerified,
      },
    });

    return updated;
  }

  async declineRelationship(actor: ActorInfo, actorTenantId: string, relId: string): Promise<void> {
    if (actor.role !== 'owner' && actor.role !== 'admin') {
      throw new Error('Only Organization Owner or Admin can decline business relationships');
    }

    const rel = await this.relRepo.findById(relId);
    if (!rel) throw new Error('Relationship not found');

    if (rel.toTenantId !== actorTenantId) {
      throw new Error('Only the receiving company can decline this relationship');
    }

    await this.relRepo.updateRelationship(relId, {
      status: 'declined',
      updatedAt: this.now().toISOString(),
    });
  }

  async endRelationship(actor: ActorInfo, actorTenantId: string, relId: string): Promise<void> {
    if (actor.role !== 'owner' && actor.role !== 'admin') {
      throw new Error('Only Organization Owner or Admin can end business relationships');
    }

    const rel = await this.relRepo.findById(relId);
    if (!rel) throw new Error('Relationship not found');

    if (rel.fromTenantId !== actorTenantId && rel.toTenantId !== actorTenantId) {
      throw new Error('Unauthorized to end this relationship');
    }

    const currentTime = this.now().toISOString();
    await this.relRepo.updateRelationship(relId, {
      status: 'ended',
      endedAt: currentTime,
      updatedAt: currentTime,
    });

    await this.eventBus.publish({
      type: 'relationship.ended',
      tenantId: actorTenantId,
      occurredAt: currentTime,
      payload: {
        relationshipId: rel.id,
        fromTenantId: rel.fromTenantId,
        toTenantId: rel.toTenantId,
        endedBy: actor.id,
      },
    });
  }

  async updateRelationship(
    actor: ActorInfo,
    actorTenantId: string,
    relId: string,
    patch: RelationshipPatch
  ): Promise<RelationshipProps> {
    const rel = await this.relRepo.findById(relId);
    if (!rel) throw new Error('Relationship not found');

    if (rel.fromTenantId !== actorTenantId && rel.toTenantId !== actorTenantId) {
      throw new Error('Unauthorized to modify this relationship');
    }

    if (patch.productsOrServices) {
      assertNoContactInfo(patch.productsOrServices, 'Relationship details');
    }

    const updated = await this.relRepo.updateRelationship(relId, {
      ...patch,
      updatedAt: this.now().toISOString(),
    });

    if (!updated) throw new Error('Failed to update relationship');
    return updated;
  }

  async listConfirmed(orgIdOrSlug: string): Promise<PublicRelationshipsSummary> {
    let relationships = await this.relRepo.listConfirmedBySlug(orgIdOrSlug);
    if (!relationships.length) {
      relationships = await this.relRepo.listConfirmedForOrg(orgIdOrSlug);
    }

    const suppliers: RelationshipProps[] = [];
    const clients: RelationshipProps[] = [];
    const distributors: RelationshipProps[] = [];
    const partners: RelationshipProps[] = [];
    const contractors: RelationshipProps[] = [];

    let privateClientsCount = 0;
    let privateSuppliersCount = 0;

    for (const rel of relationships) {
      const isFrom = rel.fromSlug === orgIdOrSlug || rel.fromTenantId === orgIdOrSlug;

      let category: 'suppliers' | 'clients' | 'distributors' | 'partners' | 'contractors';

      if (isFrom) {
        if (rel.type === 'supplier_of') category = 'clients';
        else if (rel.type === 'client_of') category = 'suppliers';
        else if (rel.type === 'distributor_of') category = 'suppliers';
        else if (rel.type === 'contractor_for') category = 'clients';
        else category = 'partners';
      } else {
        if (rel.type === 'supplier_of') category = 'suppliers';
        else if (rel.type === 'client_of') category = 'clients';
        else if (rel.type === 'distributor_of') category = 'distributors';
        else if (rel.type === 'contractor_for') category = 'contractors';
        else category = 'partners';
      }

      if (rel.visibility === 'private') {
        if (category === 'clients') privateClientsCount++;
        else if (category === 'suppliers') privateSuppliersCount++;
      } else {
        if (category === 'suppliers') suppliers.push(rel);
        else if (category === 'clients') clients.push(rel);
        else if (category === 'distributors') distributors.push(rel);
        else if (category === 'partners') partners.push(rel);
        else if (category === 'contractors') contractors.push(rel);
      }
    }

    return {
      suppliers,
      clients,
      distributors,
      partners,
      contractors,
      privateClientsCount,
      privateSuppliersCount,
      totalCount:
        suppliers.length +
        clients.length +
        distributors.length +
        partners.length +
        contractors.length +
        privateClientsCount +
        privateSuppliersCount,
    };
  }

  async getRelationshipBadge(relId: string): Promise<{ badge: 'Verified relationship' | 'Confirmed relationship' }> {
    const rel = await this.relRepo.findById(relId);
    if (!rel) throw new Error('Relationship not found');
    return {
      badge: rel.isVerified ? 'Verified relationship' : 'Confirmed relationship',
    };
  }

  async listProposals(tenantId: string): Promise<RelationshipProps[]> {
    return this.relRepo.listProposals(tenantId);
  }
}
