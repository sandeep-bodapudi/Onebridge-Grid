import { describe, it, expect, beforeEach } from 'vitest';
import {
  FakeTelemetryDispatcher,
  HttpTelemetryDispatcher,
} from '../src/application/telemetry-dispatcher.js';
import { PublicCardsController } from '../src/presentation/public-cards.controller.js';
import { ShortLinkController } from '../src/presentation/short-link.controller.js';

describe('Public Visitor Telemetry Dispatch (F23 / F24)', () => {
  let dispatcher: FakeTelemetryDispatcher;

  beforeEach(() => {
    dispatcher = new FakeTelemetryDispatcher();
  });

  describe('HttpTelemetryDispatcher Resiliency', () => {
    it('swallows network failure gracefully without throwing', () => {
      // Point to an invalid unreachable port
      const httpDispatcher = new HttpTelemetryDispatcher('http://127.0.0.1:9999');

      expect(() => {
        httpDispatcher.dispatch({
          eventType: 'card_viewed',
          cardId: 'card-1',
          tenantId: 'tenant-1',
        });
      }).not.toThrow();
    });
  });

  describe('PublicCardsController Telemetry', () => {
    it('dispatches card_viewed on public card view', async () => {
      const mockCardsService: any = {
        getPublicCardView: async () => ({
          cardId: 'card-view-123',
          company: { id: 'tenant-abc' },
        }),
      };

      const controller = new PublicCardsController(mockCardsService, undefined, dispatcher);
      await controller.getCardSingle('acme/alice', {
        headers: { 'user-agent': 'Mozilla/5.0' },
        query: { sourceTag: 'qr' },
      });

      expect(dispatcher.dispatched).toHaveLength(1);
      expect(dispatcher.dispatched[0]).toMatchObject({
        eventType: 'card_viewed',
        cardId: 'card-view-123',
        tenantId: 'tenant-abc',
        sourceTag: 'qr',
      });
    });

    it('dispatches contact_saved on vcard download', async () => {
      const mockCardsService: any = {
        getPublicCardVCard: async () => ({
          vcard: 'BEGIN:VCARD\nEND:VCARD',
          filename: 'alice.vcf',
        }),
        getPublicCardView: async () => ({
          cardId: 'card-view-123',
          company: { id: 'tenant-abc' },
        }),
      };

      const res: any = {
        setHeader: () => res,
        status: () => res,
        send: () => res,
      };

      const controller = new PublicCardsController(mockCardsService, undefined, dispatcher);
      await controller.getVCardSingle('acme/alice', { headers: {} }, res);

      expect(dispatcher.dispatched).toHaveLength(1);
      expect(dispatcher.dispatched[0]).toMatchObject({
        eventType: 'contact_saved',
        cardId: 'card-view-123',
        tenantId: 'tenant-abc',
        sourceTag: 'vcard',
      });
    });
  });

  describe('ShortLinkController Telemetry', () => {
    it('dispatches qr_scanned or nfc_tapped on shortlink redirect', async () => {
      const mockShortLinkService: any = {
        resolveShortLinkByCode: async (code: string) => {
          if (code === 'qr123') {
            return {
              status: 'active',
              targetId: 'card-qr-target',
              tenantId: 'tenant-short',
              destinationUrl: 'https://grid.onebridge.in/c/acme/alice',
              source: 'qr',
            };
          }
          if (code === 'nfc123') {
            return {
              status: 'active',
              targetId: 'card-nfc-target',
              tenantId: 'tenant-short',
              destinationUrl: 'https://grid.onebridge.in/c/acme/bob',
              source: 'nfc',
            };
          }
          return null;
        },
      };

      const res: any = {
        redirect: () => {},
        status: () => res,
        setHeader: () => res,
        send: () => res,
      };

      const controller = new ShortLinkController(mockShortLinkService, dispatcher);

      // QR shortlink
      await controller.resolveRedirect('qr123', { headers: {} }, res);
      expect(dispatcher.dispatched).toHaveLength(1);
      expect(dispatcher.dispatched[0]).toMatchObject({
        eventType: 'qr_scanned',
        cardId: 'card-qr-target',
        tenantId: 'tenant-short',
        sourceTag: 'qr',
      });

      // NFC shortlink
      await controller.resolveRedirect('nfc123', { headers: {} }, res);
      expect(dispatcher.dispatched).toHaveLength(2);
      expect(dispatcher.dispatched[1]).toMatchObject({
        eventType: 'nfc_tapped',
        cardId: 'card-nfc-target',
        tenantId: 'tenant-short',
        sourceTag: 'nfc',
      });
    });
  });
});
