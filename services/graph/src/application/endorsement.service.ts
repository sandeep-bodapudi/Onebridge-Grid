import { ulid } from 'ulid';
import { assertNoContactInfo, EventBus } from '@onebridge/shared';
import { EndorsementProps } from '../domain/endorsement.js';
import { MongoEndorsementRepository } from '../infrastructure/endorsement.repository.js';
import { MongoRelationshipRepository } from '../infrastructure/relationship.repository.js';
import { IdentityClient } from '../infrastructure/identity-client.js';
import { ActorInfo } from './relationship.service.js';

export interface CreateEndorsementInput {
  relationshipId: string;
  text: string;
}

export class EndorsementService {
  constructor(
    private readonly endRepo: MongoEndorsementRepository,
    private readonly relRepo: MongoRelationshipRepository,
    private readonly identityClient: IdentityClient,
    private readonly eventBus: EventBus,
    private readonly now: () => Date = () => new Date()
  ) {}

  async createEndorsement(
    actor: ActorInfo,
    actorTenantId: string,
    input: CreateEndorsementInput
  ): Promise<EndorsementProps> {
    if (actor.role !== 'owner' && actor.role !== 'admin') {
      throw new Error('Only Organization Owner or Admin can write partner endorsements');
    }

    if (!input.text || input.text.trim().length === 0) {
      throw new Error('Endorsement text cannot be empty');
    }

    if (input.text.length > 500) {
      throw new Error('Endorsement text cannot exceed 500 characters');
    }

    assertNoContactInfo(input.text, 'Endorsement');

    const rel = await this.relRepo.findById(input.relationshipId);
    if (!rel || rel.status !== 'confirmed') {
      throw new Error('Confirmed relationship required to endorse a partner');
    }

    if (rel.fromTenantId !== actorTenantId && rel.toTenantId !== actorTenantId) {
      throw new Error('Unauthorized: only confirmed partners can write endorsements');
    }

    const subjectTenantId = rel.fromTenantId === actorTenantId ? rel.toTenantId : rel.fromTenantId;
    const authorOrg = await this.identityClient.getOrgInfo(actorTenantId);

    const currentTime = this.now().toISOString();
    const endorsement: EndorsementProps = {
      id: ulid(),
      relationshipId: input.relationshipId,
      authorTenantId: actorTenantId,
      subjectTenantId,
      authorCompanyName: authorOrg?.companyName || 'Partner Company',
      authorLogoUrl: authorOrg?.logoUrl,
      authorOwnerName: undefined,
      text: input.text.trim(),
      status: 'pending',
      visibility: 'public',
      createdAt: currentTime,
      updatedAt: currentTime,
    };

    return this.endRepo.add(endorsement);
  }

  async approveEndorsement(
    actor: ActorInfo,
    actorTenantId: string,
    endId: string
  ): Promise<EndorsementProps> {
    if (actor.role !== 'owner' && actor.role !== 'admin') {
      throw new Error('Only Organization Owner or Admin can approve partner endorsements');
    }

    const end = await this.endRepo.findById(endId);
    if (!end) throw new Error('Endorsement not found');

    if (end.subjectTenantId !== actorTenantId) {
      throw new Error('Only the subject receiving company can approve an endorsement');
    }

    const currentTime = this.now().toISOString();
    const updated = await this.endRepo.updateEndorsement(endId, {
      status: 'approved',
      updatedAt: currentTime,
    });
    if (!updated) throw new Error('Failed to update endorsement');

    await this.eventBus.publish({
      type: 'endorsement.published',
      tenantId: actorTenantId,
      occurredAt: currentTime,
      payload: {
        endorsementId: updated.id,
        relationshipId: updated.relationshipId,
        authorTenantId: updated.authorTenantId,
        subjectTenantId: updated.subjectTenantId,
      },
    });

    return updated;
  }

  async hideEndorsement(
    actor: ActorInfo,
    actorTenantId: string,
    endId: string,
    visibility: 'public' | 'hidden'
  ): Promise<EndorsementProps> {
    if (actor.role !== 'owner' && actor.role !== 'admin') {
      throw new Error('Only Organization Owner or Admin can update endorsement visibility');
    }

    const end = await this.endRepo.findById(endId);
    if (!end) throw new Error('Endorsement not found');

    if (end.subjectTenantId !== actorTenantId && end.authorTenantId !== actorTenantId) {
      throw new Error('Unauthorized to modify this endorsement');
    }

    const updated = await this.endRepo.updateEndorsement(endId, {
      visibility,
      updatedAt: this.now().toISOString(),
    });
    if (!updated) throw new Error('Failed to update endorsement');
    return updated;
  }

  async listPublicEndorsements(subjectTenantId: string): Promise<EndorsementProps[]> {
    return this.endRepo.listPublicForSubject(subjectTenantId);
  }

  async listAllForSubject(subjectTenantId: string): Promise<EndorsementProps[]> {
    return this.endRepo.listForSubject(subjectTenantId);
  }
}
