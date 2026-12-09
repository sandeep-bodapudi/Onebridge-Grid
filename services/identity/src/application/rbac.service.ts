import { 
  EventBus, 
  ProblemException, 
  Role, 
  TenantContext,
  getEffectiveRolePermissions 
} from '@onebridge/shared';
import { MembershipProps } from '../domain/membership.js';

export interface ActiveTenantContext {
  tenantId: string;
  orgName?: string;
  role: Role;
  permissions: string[];
  scope?: {
    branchId?: string;
    departmentId?: string;
    teamId?: string;
  };
}

export interface MeResult {
  person: {
    id: string;
    name?: string;
    phone: string;
    email?: string;
    theme?: 'light' | 'dark' | 'device';
  };
  memberships: MembershipProps[];
  activeTenant?: ActiveTenantContext;
}

export interface IMembershipRepositoryLike {
  findByPersonId(personId: string): Promise<MembershipProps[]>;
  findByPersonAndOrg(personId: string, orgId: string): Promise<MembershipProps | null>;
  deleteByPersonAndOrg?(personId: string, orgId: string): Promise<boolean>;
  listByTenant?(limit?: number, offset?: number): Promise<{ items: MembershipProps[]; total: number }>;
  save(item: MembershipProps): Promise<MembershipProps>;
}

export interface PersonLike {
  userId?: string;
  id?: string;
  name?: string;
  phone?: string;
  email?: string;
  theme?: 'light' | 'dark' | 'device';
}

export interface IPersonRepositoryLike {
  findById(personId: string): Promise<PersonLike | undefined>;
  update?(person: PersonLike): Promise<void>;
}

export interface ISessionRepositoryLike {
  revokeSession(sessionId: string): Promise<void>;
  revokeFamily(familyId: string): Promise<void>;
  findSessionsByUserId(userId: string, limit?: number, offset?: number): Promise<{ items: Array<{ sessionId: string }> }>;
  revokeAllForUser?(userId: string): Promise<number>;
}

export class RbacService {
  constructor(
    private membershipRepo: IMembershipRepositoryLike,
    private personRepo: IPersonRepositoryLike,
    private eventBus: EventBus,
    private sessionRepo?: ISessionRepositoryLike
  ) {}

  async getMe(personId: string, requestedTenantId?: string, correlationId = 'unknown'): Promise<MeResult> {
    const person = await this.personRepo.findById(personId);
    if (!person) {
      throw new ProblemException(401, 'Unauthorized', 'Person profile not found', correlationId);
    }

    const memberships = await this.membershipRepo.findByPersonId(personId);

    let activeMembership: MembershipProps | undefined;

    if (requestedTenantId) {
      activeMembership = memberships.find(m => m.orgId === requestedTenantId || m.tenantId === requestedTenantId);
      if (!activeMembership) {
        // Emit security audit event (No personal data: only IDs and action)
        await this.eventBus.publish({
          eventId: `evt-${Math.random().toString(36).substring(2, 9)}`,
          type: 'audit.recorded',
          version: '1.0.0',
          tenantId: requestedTenantId,
          occurredAt: new Date().toISOString(),
          correlationId,
          payload: {
            action: 'authorization.denied',
            personId,
            targetTenantId: requestedTenantId,
            reason: 'membership_not_found'
          },
          aggregateVersion: 1
        });

        throw new ProblemException(
          403,
          'Forbidden',
          `No membership found for tenant: ${requestedTenantId}`,
          correlationId
        );
      }
    } else {
      activeMembership = memberships[0];
    }

    let activeTenant: ActiveTenantContext | undefined;
    if (activeMembership) {
      const permissions = getEffectiveRolePermissions(activeMembership.role);
      activeTenant = {
        tenantId: activeMembership.orgId,
        role: activeMembership.role,
        permissions,
        scope: activeMembership.scope
      };
    }

    return {
      person: {
        id: person.userId || person.id || '',
        name: person.name,
        phone: person.phone || '',
        email: person.email,
        theme: person.theme
      },
      memberships,
      activeTenant
    };
  }

  /** The look the person chose in Settings, saved with their account. */
  async setTheme(personId: string, theme: 'light' | 'dark' | 'device'): Promise<void> {
    const person = await this.personRepo.findById(personId);
    if (!person || !this.personRepo.update) throw new ProblemException(401, 'Unauthorized', 'Person profile not found', 'unknown');
    await this.personRepo.update({ ...person, theme });
  }

  async getCompanyIds(personId: string): Promise<string[]> {
    return (await this.membershipRepo.findByPersonId(personId)).map((m) => m.orgId);
  }

  /**
   * Role of a person in one company, for other services' request
   * authentication (GET /internal/memberships/role, D-SERVICE-AUTH).
   * Returns null if the person is not a member.
   */
  async getMembershipRole(
    personId: string,
    tenantId: string
  ): Promise<{ role: Role; scope?: MembershipProps['scope'] } | null> {
    const membership = await this.membershipRepo.findByPersonAndOrg(personId, tenantId);
    if (!membership) return null;
    return { role: membership.role, scope: membership.scope };
  }

  /** The people who own or administer a company, for the notifications service (the morning leads summary). */
  async listAdminPersonIds(tenantId: string): Promise<string[]> {
    if (!this.membershipRepo.listByTenant) return [];
    const list = this.membershipRepo.listByTenant.bind(this.membershipRepo);
    return TenantContext.run(tenantId, async () => {
      const ids: string[] = [];
      for (let offset = 0; offset < 1000; offset += 100) {
        const page = await list(100, offset);
        for (const m of page.items) if (m.role === 'owner' || m.role === 'admin') ids.push(m.personId);
        if (offset + 100 >= page.total) break;
      }
      return ids;
    });
  }

  async createMembership(props: {
    personId: string;
    orgId: string;
    role: Role;
    branchId?: string;
    departmentId?: string;
    teamId?: string;
    /** F14 seat claim: keep an existing membership (never lower an owner's or admin's role). */
    onlyIfAbsent?: boolean;
  }): Promise<MembershipProps> {
    const existing = await this.membershipRepo.findByPersonAndOrg(props.personId, props.orgId);
    if (existing && props.onlyIfAbsent) return existing;
    const membership: MembershipProps = {
      id: existing ? existing.id : `mem-${Math.random().toString(36).substring(2, 9)}`,
      personId: props.personId,
      orgId: props.orgId,
      role: props.role,
      scope: {
        branchId: props.branchId,
        departmentId: props.departmentId,
        teamId: props.teamId
      },
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    return this.membershipRepo.save(membership);
  }

  /**
   * Verified contact details of a person (phone verified by OTP at sign-in,
   * email from a verified provider), for the F14 seat-claim check that the
   * invite was sent to this person. Internal (service key) only.
   */
  async getPersonContacts(personId: string): Promise<{ phone?: string; email?: string } | null> {
    const person = await this.personRepo.findById(personId);
    if (!person) return null;
    return { phone: person.phone || undefined, email: person.email ? person.email.toLowerCase() : undefined };
  }

  /**
   * F16: Revoke company access on offboard.
   * Deletes membership and terminates active sessions and token families.
   */
  async revokeCompanyAccess(
    personId: string,
    orgId: string
  ): Promise<{ revoked: boolean; revokedSessionsCount: number }> {
    let deleted = false;
    if (this.membershipRepo.deleteByPersonAndOrg) {
      deleted = await this.membershipRepo.deleteByPersonAndOrg(personId, orgId);
    }

    let revokedSessionsCount = 0;
    if (this.sessionRepo) {
      if (this.sessionRepo.revokeAllForUser) {
        revokedSessionsCount = await this.sessionRepo.revokeAllForUser(personId);
      } else {
        const { items } = await this.sessionRepo.findSessionsByUserId(personId, 100);
        for (const s of items) {
          await this.sessionRepo.revokeSession(s.sessionId);
        }
        revokedSessionsCount = items.length;
      }
    }

    await this.eventBus.publish({
      eventId: `evt-${Math.random().toString(36).substring(2, 9)}`,
      type: 'membership.revoked',
      version: '1.0.0',
      tenantId: orgId,
      occurredAt: new Date().toISOString(),
      correlationId: `corr-${Date.now()}`,
      aggregateVersion: 1,
      payload: {
        personId,
        orgId,
        revokedSessionsCount,
      },
    });

    return { revoked: deleted, revokedSessionsCount };
  }
}

