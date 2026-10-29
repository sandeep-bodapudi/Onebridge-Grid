export interface EnquiryRoutingResult {
  seatId: string;
  personId?: string | null;
}

export interface EnquiryRoutingClient {
  getRoute(tenantId: string): Promise<EnquiryRoutingResult | null>;
}

export class HttpEnquiryRoutingClient implements EnquiryRoutingClient {
  constructor(
    private readonly baseUrl: string,
    private readonly serviceKey: string
  ) {}

  async getRoute(tenantId: string): Promise<EnquiryRoutingResult | null> {
    try {
      const res = await fetch(
        `${this.baseUrl.replace(/\/+$/, '')}/internal/orgs/${encodeURIComponent(tenantId)}/enquiry-route`,
        {
          headers: {
            'x-service-key': this.serviceKey,
          },
        }
      );
      if (!res.ok) return null;
      return (await res.json()) as EnquiryRoutingResult;
    } catch {
      return null;
    }
  }
}

export class FakeEnquiryRoutingClient implements EnquiryRoutingClient {
  readonly routes = new Map<string, EnquiryRoutingResult>();

  async getRoute(tenantId: string): Promise<EnquiryRoutingResult | null> {
    return this.routes.get(tenantId) ?? null;
  }
}
