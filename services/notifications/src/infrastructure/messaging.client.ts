export interface MessagingClient {
  isOnline(actorType: string, actorId: string): Promise<boolean>;
  isConversationUnread(conversationId: string, personId: string): Promise<{ unread: boolean; unreadCount: number }>;
}

export class HttpMessagingClient implements MessagingClient {
  constructor(
    private readonly messagingBaseUrl: string,
    private readonly internalServiceKey: string
  ) {}

  async isOnline(actorType: string, actorId: string): Promise<boolean> {
    try {
      const url = `${this.messagingBaseUrl.replace(/\/+$/, '')}/internal/presence?actorType=${encodeURIComponent(actorType)}&actorId=${encodeURIComponent(actorId)}`;
      const res = await fetch(url, {
        headers: {
          'x-service-key': this.internalServiceKey,
        },
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { online?: boolean };
      return Boolean(data.online);
    } catch {
      return false;
    }
  }

  async isConversationUnread(conversationId: string, personId: string): Promise<{ unread: boolean; unreadCount: number }> {
    try {
      const url = `${this.messagingBaseUrl.replace(/\/+$/, '')}/internal/conversations/${encodeURIComponent(conversationId)}/unread?personId=${encodeURIComponent(personId)}`;
      const res = await fetch(url, {
        headers: {
          'x-service-key': this.internalServiceKey,
        },
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return { unread: false, unreadCount: 0 };
      return (await res.json()) as { unread: boolean; unreadCount: number };
    } catch {
      return { unread: false, unreadCount: 0 };
    }
  }
}

export class FakeMessagingClient implements MessagingClient {
  private onlineMap = new Map<string, boolean>();
  private unreadMap = new Map<string, { unread: boolean; unreadCount: number }>();

  setOnline(actorType: string, actorId: string, online: boolean): void {
    this.onlineMap.set(`${actorType}:${actorId}`, online);
  }

  setUnread(conversationId: string, personId: string, unread: boolean, unreadCount = 1): void {
    this.unreadMap.set(`${conversationId}:${personId}`, { unread, unreadCount });
  }

  async isOnline(actorType: string, actorId: string): Promise<boolean> {
    return this.onlineMap.get(`${actorType}:${actorId}`) ?? false;
  }

  async isConversationUnread(conversationId: string, personId: string): Promise<{ unread: boolean; unreadCount: number }> {
    return this.unreadMap.get(`${conversationId}:${personId}`) ?? { unread: true, unreadCount: 1 };
  }
}
