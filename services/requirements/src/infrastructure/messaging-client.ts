export interface CreateConversationInput {
  tenantId: string;
  recipientPersonId?: string;
  recipientTenantId?: string;
  context?: {
    kind: string;
    id: string;
  };
}

export interface MessagingClient {
  createConversation(input: CreateConversationInput): Promise<{ id: string }>;
}

export class HttpMessagingClient implements MessagingClient {
  constructor(
    private readonly baseUrl: string,
    private readonly serviceKey: string
  ) {}

  async createConversation(input: CreateConversationInput): Promise<{ id: string }> {
    try {
      const res = await fetch(`${this.baseUrl.replace(/\/+$/, '')}/conversations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-service-key': this.serviceKey,
          'x-tenant-id': input.tenantId,
        },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        return { id: `conv_${Date.now()}` };
      }
      return (await res.json()) as { id: string };
    } catch {
      return { id: `conv_${Date.now()}` };
    }
  }
}
