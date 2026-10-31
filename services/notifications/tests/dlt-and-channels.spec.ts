import { describe, it, expect } from 'vitest';
import {
  DLT_REGISTRY,
  formatDltMessage,
  DltTemplateKey,
} from '../src/infrastructure/dlt-templates.js';
import { Msg91SmsNotifier } from '../src/infrastructure/msg91-sms.notifier.js';
import { WhatsAppBusinessNotifier } from '../src/infrastructure/whatsapp-business.notifier.js';
import { WebPushNotifier } from '../src/infrastructure/web-push.notifier.js';
import { FakeSmsNotifier } from '../src/domain/channels.js';

describe('TRAI DLT Registry & Production Channel Adapters', () => {
  describe('TRAI DLT Template Registry', () => {
    it('defines standard registered DLT templates with ONEBRD header and 19-digit template IDs', () => {
      const requiredKeys: DltTemplateKey[] = [
        'lead_created',
        'invite_created',
        'nfc_order_status',
        'invoice_generated',
        'security_alert',
      ];

      for (const key of requiredKeys) {
        const tpl = DLT_REGISTRY[key];
        expect(tpl).toBeDefined();
        expect(tpl.header).toBe('ONEBRD');
        expect(tpl.peId).toMatch(/^[0-9]{19}$/);
        expect(tpl.templateId).toMatch(/^[0-9]{19}$/);
        expect(tpl.templateText).toContain('{#var#}');
        expect(tpl.variableCount).toBeGreaterThan(0);
      }
    });

    it('formats DLT messages with exact variable substitution', () => {
      const msg = formatDltMessage('lead_created', ['Jane Doe', 'https://onebridge.in/leads/123']);
      expect(msg.text).toContain('Jane Doe');
      expect(msg.text).toContain('https://onebridge.in/leads/123');
      expect(msg.dltTemplateId).toBe(DLT_REGISTRY.lead_created.templateId);
      expect(msg.senderHeader).toBe('ONEBRD');
    });

    it('throws error when variable count does not match DLT template definition', () => {
      expect(() => {
        formatDltMessage('lead_created', ['Jane Doe']); // expects 2 variables
      }).toThrow(/DLT variable count mismatch/);
    });
  });

  describe('Msg91SmsNotifier', () => {
    it('uses fake provider in test mode and records masked phone', async () => {
      const fake = new FakeSmsNotifier();
      const ok = await fake.send('+919876543210', 'Your OTP is 123456');
      expect(ok).toBe(true);
      expect(fake.sent[0].phoneMasked).toBe('+91******3210');
      expect(fake.sent[0].text).toContain('123456');
    });

    it('Msg91SmsNotifier formats DLT parameters and integrates with SMS interface', async () => {
      interface Msg91Payload {
        template_id: string;
        recipients: Array<{ mobiles: string }>;
      }
      let dispatchedPayload: Msg91Payload | null = null;
      const fakePoster = async (_url: string, body: Record<string, unknown>) => {
        dispatchedPayload = body as unknown as Msg91Payload;
        return { type: 'success', message: 'SMS submitted' };
      };

      const notifier = new Msg91SmsNotifier({
        authKey: 'test_msg91_key_123',
        senderHeader: 'ONEBRD',
        httpPost: fakePoster,
      });

      const ok = await notifier.sendDlt('+919876543210', 'lead_created', ['Visitor', 'https://onebridge.in/l/1']);
      expect(ok).toBe(true);
      expect(dispatchedPayload).toBeDefined();
      expect(dispatchedPayload?.template_id).toBe(DLT_REGISTRY.lead_created.templateId);
      expect(dispatchedPayload?.recipients[0].mobiles).toBe('919876543210');
    });
  });

  describe('WhatsAppBusinessNotifier', () => {
    it('formats Meta/MSG91 WhatsApp template namespace and parameters', async () => {
      interface WhatsAppPayload {
        template: { name: string };
      }
      let dispatchedPayload: WhatsAppPayload | null = null;
      const fakePoster = async (_url: string, body: Record<string, unknown>) => {
        dispatchedPayload = body as unknown as WhatsAppPayload;
        return { status: 'sent' };
      };

      const notifier = new WhatsAppBusinessNotifier({
        integratedNumber: '918000000000',
        httpPost: fakePoster,
      });

      const ok = await notifier.send('+919876543210', 'lead', {
        title: 'New Lead Received',
        body: 'Visitor shared details',
        actionUrl: 'https://onebridge.in/leads/1',
      });

      expect(ok).toBe(true);
      expect(dispatchedPayload).toBeDefined();
      expect(dispatchedPayload?.template.name).toBe('lead_received_v1');
    });
  });

  describe('WebPushNotifier & Payload Privacy Invariant', () => {
    it('accepts compliant title, body, and actionUrl without PII', async () => {
      const push = new WebPushNotifier({
        vapidPublicKey: 'test_public_key',
        vapidPrivateKey: 'test_private_key',
        subject: 'mailto:ops@onebridge.in',
      });

      const ok = await push.send('person-1', {
        title: 'New lead received',
        body: 'Someone shared contact details with your card.',
        url: '/dashboard?leadId=lead_123',
      });

      expect(ok).toBe(true);
    });

    it('strictly rejects payloads containing customer phone numbers or email addresses (Zero PII Invariant)', async () => {
      const push = new WebPushNotifier({
        vapidPublicKey: 'test_public_key',
        vapidPrivateKey: 'test_private_key',
        subject: 'mailto:ops@onebridge.in',
      });

      // Email in payload
      await expect(
        push.send('person-1', {
          title: 'New lead from visitor@example.com',
          body: 'Check your dashboard',
        })
      ).rejects.toThrow(/PII detected in push payload/);

      // Phone number in payload
      await expect(
        push.send('person-1', {
          title: 'New lead received',
          body: 'Call back at +919876543210',
        })
      ).rejects.toThrow(/PII detected in push payload/);
    });
  });
});
