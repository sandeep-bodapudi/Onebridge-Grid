export interface LeadDeliveryInfo {
  leadId: string;
  cardId: string;
  /** The person who holds the card the lead came in on (or the card it was handed to). */
  ownerPersonId?: string;
  name: string;
  company?: string;
  /** A short piece of the visitor's message. */
  note?: string;
}

/** Asks the cards service who a new lead is for and what they may see. Personal details never travel in events. */
export interface LeadLookup {
  getDeliveryInfo(tenantId: string, leadId: string): Promise<LeadDeliveryInfo | null>;
}

export class HttpLeadLookup implements LeadLookup {
  constructor(
    private readonly cardsBaseUrl: string,
    private readonly internalServiceKey: string
  ) {}

  async getDeliveryInfo(tenantId: string, leadId: string): Promise<LeadDeliveryInfo | null> {
    try {
      const url = `${this.cardsBaseUrl.replace(/\/+$/, '')}/internal/cards/leads/${encodeURIComponent(leadId)}/delivery-info?tenantId=${encodeURIComponent(tenantId)}`;
      const res = await fetch(url, { headers: { 'x-service-key': this.internalServiceKey }, signal: AbortSignal.timeout(5000) });
      if (!res.ok) return null;
      return (await res.json()) as LeadDeliveryInfo;
    } catch (err) {
      // The lead id is not personal data; the visitor's details are never logged.
      console.warn(JSON.stringify({ level: 'warn', source: 'notifications', message: 'Could not look up a new lead', leadId, error: err instanceof Error ? err.message : 'unknown' }));
      return null;
    }
  }
}

export class FakeLeadLookup implements LeadLookup {
  private readonly leads = new Map<string, LeadDeliveryInfo>();
  set(info: LeadDeliveryInfo): void {
    this.leads.set(info.leadId, info);
  }
  async getDeliveryInfo(_tenantId: string, leadId: string): Promise<LeadDeliveryInfo | null> {
    return this.leads.get(leadId) ?? null;
  }
}

/** Who owns or administers a company. Ids only. */
export interface AdminLookup {
  listAdminPersonIds(tenantId: string): Promise<string[]>;
}

export class HttpAdminLookup implements AdminLookup {
  constructor(
    private readonly identityBaseUrl: string,
    private readonly internalServiceKey: string
  ) {}

  async listAdminPersonIds(tenantId: string): Promise<string[]> {
    try {
      const url = `${this.identityBaseUrl.replace(/\/+$/, '')}/internal/orgs/${encodeURIComponent(tenantId)}/admins`;
      const res = await fetch(url, { headers: { 'x-service-key': this.internalServiceKey }, signal: AbortSignal.timeout(5000) });
      if (!res.ok) return [];
      return ((await res.json()) as { personIds?: string[] }).personIds ?? [];
    } catch {
      return [];
    }
  }
}

export class FakeAdminLookup implements AdminLookup {
  private readonly admins = new Map<string, string[]>();
  set(tenantId: string, personIds: string[]): void {
    this.admins.set(tenantId, personIds);
  }
  async listAdminPersonIds(tenantId: string): Promise<string[]> {
    return this.admins.get(tenantId) ?? [];
  }
}
