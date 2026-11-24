export interface MatchedSupplier {
  tenantId: string;
  isVerified: boolean;
  score: number;
}

export interface SearchClient {
  findMatchingSuppliers(industry: string, city: string, subCategory?: string): Promise<MatchedSupplier[]>;
}

export class HttpSearchClient implements SearchClient {
  constructor(
    private readonly baseUrl: string,
    private readonly serviceKey: string
  ) {}

  async findMatchingSuppliers(industry: string, city: string, _subCategory?: string): Promise<MatchedSupplier[]> {
    try {
      const url = new URL(`${this.baseUrl.replace(/\/+$/, '')}/search`);
      url.searchParams.set('type', 'company');
      url.searchParams.set('industry', industry);
      url.searchParams.set('city', city);
      const res = await fetch(url.toString(), {
        headers: { 'x-service-key': this.serviceKey },
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { items?: Array<{ id: string; verified?: boolean }> };
      return (data.items || []).map((item) => ({
        tenantId: item.id,
        isVerified: Boolean(item.verified),
        score: item.verified ? 10 : 5,
      }));
    } catch {
      return [];
    }
  }
}
