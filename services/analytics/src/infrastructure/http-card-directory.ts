import { CardDirectory, CardDirectoryEntry } from '../application/analytics-query.service.js';

export class HttpCardDirectory implements CardDirectory {
  constructor(
    private readonly cardsApiUrl: string,
    private readonly internalServiceKey: string
  ) {}

  async listCards(tenantId: string): Promise<CardDirectoryEntry[]> {
    const url = `${this.cardsApiUrl.replace(/\/+$/, '')}/internal/cards/directory?tenantId=${encodeURIComponent(tenantId)}`;
    const res = await fetch(url, {
      headers: { 'x-service-key': this.internalServiceKey },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Card directory answered ${res.status}`);
    return ((await res.json()) as { cards: CardDirectoryEntry[] }).cards;
  }
}
