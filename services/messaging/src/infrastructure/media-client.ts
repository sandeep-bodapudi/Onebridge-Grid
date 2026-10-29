export interface MediaClient {
  grant(mediaId: string, granteePersonId: string): Promise<void>;
}

export class HttpMediaClient implements MediaClient {
  constructor(
    private readonly baseUrl: string,
    private readonly serviceKey: string
  ) {}

  async grant(mediaId: string, granteePersonId: string): Promise<void> {
    try {
      await fetch(`${this.baseUrl.replace(/\/+$/, '')}/internal/media/${encodeURIComponent(mediaId)}/grant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-service-key': this.serviceKey,
        },
        body: JSON.stringify({ granteePersonId }),
      });
    } catch (err) {
      // Non-fatal if media service is unavailable
      console.warn(`[HttpMediaClient] Failed to grant access for media ${mediaId} to ${granteePersonId}:`, err);
    }
  }
}

export class FakeMediaClient implements MediaClient {
  readonly granted: Array<{ mediaId: string; granteePersonId: string }> = [];
  async grant(mediaId: string, granteePersonId: string): Promise<void> {
    this.granted.push({ mediaId, granteePersonId });
  }
}
