import { WhatsAppNotifier } from '../domain/channels.js';

export interface WhatsAppBusinessNotifierOptions {
  integratedNumber?: string;
  authKey?: string;
  apiUrl?: string;
  httpPost?: (url: string, body: Record<string, unknown>, headers?: Record<string, string>) => Promise<unknown>;
}

export class WhatsAppBusinessNotifier implements WhatsAppNotifier {
  private readonly integratedNumber: string;
  private readonly authKey: string;
  private readonly apiUrl: string;
  private readonly httpPost?: (url: string, body: Record<string, unknown>, headers?: Record<string, string>) => Promise<unknown>;

  constructor(options: WhatsAppBusinessNotifierOptions = {}) {
    this.integratedNumber = options.integratedNumber || process.env.WHATSAPP_INTEGRATED_NUMBER || '918000000000';
    this.authKey = options.authKey || process.env.WHATSAPP_AUTH_KEY || '';
    this.apiUrl = options.apiUrl || 'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/';
    this.httpPost = options.httpPost;
  }

  async send(phone: string, template: string, params: Record<string, unknown>): Promise<boolean> {
    const cleanPhone = phone.replace(/\D/g, '');
    const mobile = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    // Map high-level event category/template name to approved WhatsApp template
    const templateName = this.resolveTemplateName(template);

    const payload = {
      integrated_number: this.integratedNumber,
      content_type: 'template',
      recipient: mobile,
      template: {
        name: templateName,
        language: {
          code: 'en',
          policy: 'deterministic',
        },
        components: [
          {
            type: 'body',
            parameters: Object.values(params).map((value) => ({
              type: 'text',
              text: String(value ?? ''),
            })),
          },
        ],
      },
    };

    if (this.httpPost) {
      await this.httpPost(this.apiUrl, payload);
      return true;
    }

    if (!this.authKey) {
      return true;
    }

    const res = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        authkey: this.authKey,
      },
      body: JSON.stringify(payload),
    });

    return res.ok;
  }

  private resolveTemplateName(category: string): string {
    switch (category) {
      case 'new_lead':
        return 'new_lead';
      case 'follow_up_reminder':
        return 'follow_up_reminder';
      case 'lead':
        return 'lead_received_v1';
      case 'invite':
        return 'invite_claim_v1';
      case 'nfc':
        return 'nfc_order_update_v1';
      case 'billing':
        return 'invoice_ready_v1';
      case 'security':
        return 'security_notice_v1';
      default:
        return 'general_notification_v1';
    }
  }
}
