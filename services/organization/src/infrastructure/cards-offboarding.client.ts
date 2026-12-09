export interface RepointCardRequest {
  tenantId: string;
  cardId: string;
  visitorAction: 'deactivated_message' | 'redirect_successor' | 'redirect_company';
  redirectUrl?: string;
  customMessage?: string;
}

export interface HandoverLeadsRequest {
  tenantId: string;
  cardId: string;
  transferToSeatId?: string;
}

export interface HandoverStats {
  leadCount: number;
  openFollowUpCount?: number;
  viewsCount: number;
  savesCount: number;
  sharesCount: number;
}

export interface CardsOffboardingClient {
  repointCard(req: RepointCardRequest): Promise<{ cardId: string; newDestinationUrl?: string }>;
  handoverLeads(req: HandoverLeadsRequest): Promise<HandoverStats>;
}

export class HttpCardsOffboardingClient implements CardsOffboardingClient {
  constructor(
    private readonly cardsBaseUrl: string,
    private readonly serviceKey: string
  ) {}

  async repointCard(req: RepointCardRequest): Promise<{ cardId: string; newDestinationUrl?: string }> {
    const url = `${this.cardsBaseUrl.replace(/\/$/, '')}/internal/cards/repoint`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-service-key': this.serviceKey,
      },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Cards service repoint failed with status ${res.status}: ${err}`);
    }
    return (await res.json()) as { cardId: string; newDestinationUrl?: string };
  }

  async handoverLeads(req: HandoverLeadsRequest): Promise<HandoverStats> {
    const url = `${this.cardsBaseUrl.replace(/\/$/, '')}/internal/cards/handover-leads`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-service-key': this.serviceKey,
      },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Cards service handover-leads failed with status ${res.status}: ${err}`);
    }
    return (await res.json()) as HandoverStats;
  }
}

export class FakeCardsOffboardingClient implements CardsOffboardingClient {
  public repointed: RepointCardRequest[] = [];
  public handedOver: HandoverLeadsRequest[] = [];
  public stats: HandoverStats = { leadCount: 0, viewsCount: 0, savesCount: 0, sharesCount: 0 };

  async repointCard(req: RepointCardRequest): Promise<{ cardId: string; newDestinationUrl?: string }> {
    this.repointed.push(req);
    return { cardId: req.cardId, newDestinationUrl: req.redirectUrl };
  }

  async handoverLeads(req: HandoverLeadsRequest): Promise<HandoverStats> {
    this.handedOver.push(req);
    return this.stats;
  }
}
