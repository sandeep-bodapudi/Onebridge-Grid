export interface OrgInfo {
  tenantId: string;
  companyName: string;
  slug?: string;
  logoUrl?: string;
  ownerPersonId: string;
  isKybVerified: boolean;
}

export interface IdentityClient {
  getOrgInfo(tenantId: string): Promise<OrgInfo | null>;
  getOrgBySlug(slug: string): Promise<OrgInfo | null>;
}

export class HttpIdentityClient implements IdentityClient {
  constructor(
    private readonly identityBaseUrl: string,
    private readonly organizationBaseUrl: string,
    private readonly serviceKey: string
  ) {}

  async getOrgInfo(tenantId: string): Promise<OrgInfo | null> {
    try {
      const res = await fetch(`${this.organizationBaseUrl.replace(/\/+$/, '')}/internal/orgs/${encodeURIComponent(tenantId)}`, {
        headers: { 'x-service-key': this.serviceKey },
      });
      if (!res.ok) {
        if (res.status === 404) return null;
        throw new Error(`Organization service returned HTTP ${res.status}`);
      }
      return (await res.json()) as OrgInfo;
    } catch {
      return null;
    }
  }

  async getOrgBySlug(slug: string): Promise<OrgInfo | null> {
    try {
      const res = await fetch(`${this.organizationBaseUrl.replace(/\/+$/, '')}/internal/orgs/by-slug/${encodeURIComponent(slug)}`, {
        headers: { 'x-service-key': this.serviceKey },
      });
      if (!res.ok) {
        if (res.status === 404) return null;
        throw new Error(`Organization service returned HTTP ${res.status}`);
      }
      return (await res.json()) as OrgInfo;
    } catch {
      return null;
    }
  }
}
