import { SmsNotifier } from '../domain/channels.js';
import { formatDltMessage, DltTemplateKey, DLT_REGISTRY } from './dlt-templates.js';

export interface Msg91SmsNotifierOptions {
  authKey?: string;
  senderHeader?: string;
  apiUrl?: string;
  httpPost?: (url: string, body: Record<string, unknown>, headers?: Record<string, string>) => Promise<unknown>;
}

export class Msg91SmsNotifier implements SmsNotifier {
  private readonly authKey: string;
  private readonly senderHeader: string;
  private readonly apiUrl: string;
  private readonly httpPost?: (url: string, body: Record<string, unknown>, headers?: Record<string, string>) => Promise<unknown>;

  constructor(options: Msg91SmsNotifierOptions = {}) {
    this.authKey = options.authKey || process.env.MSG91_AUTH_KEY || '';
    this.senderHeader = options.senderHeader || 'ONEBRD';
    this.apiUrl = options.apiUrl || 'https://control.msg91.com/api/v5/flow/';
    this.httpPost = options.httpPost;
  }

  async send(phone: string, text: string): Promise<boolean> {
    const cleanPhone = phone.replace(/\D/g, '');
    const mobile = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    if (this.httpPost) {
      await this.httpPost(this.apiUrl, {
        sender: this.senderHeader,
        mobiles: mobile,
        message: text,
      });
      return true;
    }

    if (!this.authKey) {
      // In development / local without auth key, gracefully simulate send
      return true;
    }

    const res = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        authkey: this.authKey,
      },
      body: JSON.stringify({
        sender: this.senderHeader,
        mobiles: mobile,
        message: text,
      }),
    });

    return res.ok;
  }

  async sendDlt(phone: string, key: DltTemplateKey, variables: string[]): Promise<boolean> {
    const formatted = formatDltMessage(key, variables);
    const cleanPhone = phone.replace(/\D/g, '');
    const mobile = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    const payload = {
      template_id: formatted.dltTemplateId,
      sender: formatted.senderHeader,
      short_url: '0',
      recipients: [
        {
          mobiles: mobile,
          text: formatted.text,
        },
      ],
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
}
