export interface ContactLookup {
  getContacts(personId: string): Promise<{ phone?: string; email?: string } | null>;
}

export class HttpContactLookup implements ContactLookup {
  constructor(
    private readonly identityBaseUrl: string,
    private readonly internalServiceKey: string
  ) {}

  async getContacts(personId: string): Promise<{ phone?: string; email?: string } | null> {
    try {
      const url = `${this.identityBaseUrl.replace(/\/+$/, '')}/internal/persons/${encodeURIComponent(personId)}/contacts`;
      const res = await fetch(url, {
        headers: {
          'x-service-key': this.internalServiceKey,
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) return null;
      return (await res.json()) as { phone?: string; email?: string };
    } catch (err) {
      console.warn(JSON.stringify({
        level: 'warn',
        source: 'notifications',
        message: 'Failed to lookup contacts from identity',
        personId,
        error: err instanceof Error ? err.message : 'unknown',
      }));
      return null;
    }
  }
}

export class FakeContactLookup implements ContactLookup {
  private contacts = new Map<string, { phone?: string; email?: string }>();

  setContacts(personId: string, info: { phone?: string; email?: string }) {
    this.contacts.set(personId, info);
  }

  async getContacts(personId: string): Promise<{ phone?: string; email?: string } | null> {
    return this.contacts.get(personId) || { email: `${personId}@example.com`, phone: '+919999999999' };
  }
}
