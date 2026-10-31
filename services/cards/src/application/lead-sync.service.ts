import crypto from 'node:crypto';
import {
  TenantContext,
  PublishableEventBus,
  KeyVaultProvider,
  normalizePhoneToE164,
  computePhoneBlindIndex,
  encryptLeadPayload,
} from '@onebridge/shared';
import { MongoCardRepository } from '../infrastructure/mongo-card.repository.js';
import { MongoLeadRepository } from '../infrastructure/mongo-lead.repository.js';
import { Lead } from '../domain/lead.js';
import { TelemetryDispatcher } from './telemetry-dispatcher.js';

export interface BatchSyncLeadItemInput {
  idempotencyKey: string;
  cardId: string;
  name: string;
  phone: string;
  email?: string;
  company?: string;
  note?: string;
  capturedAt: string;
}

export interface BatchSyncLeadsOutput {
  synced: number;
  duplicates: number;
  failed: number;
  leadIds: string[];
}

export class LeadSyncService {
  constructor(
    private readonly cardRepo: MongoCardRepository,
    private readonly leadRepo: MongoLeadRepository,
    private readonly keyVault: KeyVaultProvider,
    private readonly eventBus: PublishableEventBus,
    private readonly telemetryDispatcher?: TelemetryDispatcher
  ) {}

  async syncBatch(
    tenantId: string,
    items: BatchSyncLeadItemInput[]
  ): Promise<BatchSyncLeadsOutput> {
    if (!Array.isArray(items) || items.length === 0) {
      return { synced: 0, duplicates: 0, failed: 0, leadIds: [] };
    }

    const cappedItems = items.slice(0, 50);
    let synced = 0;
    let duplicates = 0;
    let failed = 0;
    const leadIds: string[] = [];

    return await TenantContext.run(tenantId, async () => {
      const indexKey = await this.keyVault.getIndexKey();
      const { kid, key } = await this.keyVault.getTenantKey(tenantId);

      for (const item of cappedItems) {
        if (
          !item.idempotencyKey ||
          !item.cardId ||
          !item.name ||
          !item.phone ||
          !item.capturedAt
        ) {
          failed++;
          continue;
        }

        let normalizedPhone: string;
        try {
          normalizedPhone = normalizePhoneToE164(item.phone);
        } catch {
          failed++;
          continue;
        }

        const card = await this.cardRepo.findById(item.cardId);
        if (!card || card.tenantId !== tenantId) {
          failed++;
          continue;
        }

        // Check if already synced by client idempotencyKey
        const existingById = await this.leadRepo.findById(item.idempotencyKey);
        if (existingById) {
          duplicates++;
          leadIds.push(existingById.id);
          continue;
        }

        // Check duplicate within 24h by phone blind index
        const phoneBlindIndex = computePhoneBlindIndex({
          indexKey,
          tenantId,
          phone: normalizedPhone,
        });

        const capturedDate = new Date(item.capturedAt);
        const windowStart = new Date(
          (isNaN(capturedDate.getTime()) ? Date.now() : capturedDate.getTime()) -
            24 * 60 * 60 * 1000
        );

        const duplicateByPhone = await this.leadRepo.findRecentByBlindIndex(
          card.id,
          phoneBlindIndex,
          windowStart
        );
        if (duplicateByPhone) {
          duplicates++;
          leadIds.push(duplicateByPhone.id);
          continue;
        }

        const encryptedPayload = encryptLeadPayload({
          payload: {
            name: item.name.trim(),
            phone: normalizedPhone,
            email: item.email?.trim(),
            company: item.company?.trim(),
            note: item.note?.trim(),
          },
          key,
          kid,
          tenantId,
          leadId: item.idempotencyKey,
        });

        const lead = Lead.create({
          id: item.idempotencyKey,
          tenantId,
          cardId: card.id,
          ownerSeatId: card.ownerId || card.id,
          encryptedPayload,
          phoneBlindIndex,
          indexVersion: 1,
          source: 'shareback',
          sourceTag: 'pwa_offline',
          consent: {
            granted: true,
            timestamp: item.capturedAt,
            noticeVersion: 'v1.0',
            cardId: card.id,
          },
          createdAt: isNaN(capturedDate.getTime()) ? new Date() : capturedDate,
          updatedAt: new Date(),
        });

        await this.leadRepo.save(lead.toProps());
        synced++;
        leadIds.push(lead.id);

        try {
          await this.eventBus.publish({
            id: crypto.randomUUID(),
            type: 'lead.synced',
            timestamp: new Date().toISOString(),
            tenantId,
            correlationId: crypto.randomUUID(),
            source: 'cards-service',
            schemaVersion: '1.0.0',
            data: {
              leadId: lead.id,
              cardId: card.id,
              tenantId,
              capturedAt: item.capturedAt,
            },
          });
        } catch {
          // Non-blocking event bus publish
        }

        if (this.telemetryDispatcher) {
          this.telemetryDispatcher.dispatch({
            eventType: 'shareback_submitted',
            cardId: card.id,
            tenantId,
            sourceTag: 'pwa_offline',
            occurredAt: item.capturedAt,
          });
        }
      }

      return { synced, duplicates, failed, leadIds };
    });
  }
}
