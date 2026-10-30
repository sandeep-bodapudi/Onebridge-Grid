import { ulid } from 'ulid';
import type { EventBus } from '@onebridge/shared';
import { MongoNfcChipRepository } from '../infrastructure/mongo-nfc-chip.repository.js';
import type { NfcChipDoc, ChipDestinationResolution } from '../domain/nfc-chip.js';
import type { EdgeShortLinkNotifier } from '../infrastructure/edge-kv-sync.js';

export interface ProvisionChipInput {
  uid: string;
  seatId: string;
  cardId: string;
  targetUrl?: string;
}

export interface ReassignChipInput {
  oldUid: string;
  newUid: string;
  reassignedBy: string;
  targetUrl: string;
}

export class NfcChipService {
  constructor(
    private readonly chipRepo: MongoNfcChipRepository,
    private readonly eventBus: EventBus,
    private readonly edgeNotifier?: EdgeShortLinkNotifier
  ) {}

  async provisionChip(tenantId: string, input: ProvisionChipInput): Promise<NfcChipDoc> {
    const now = new Date().toISOString();
    const doc: NfcChipDoc = {
      uid: input.uid,
      tenantId,
      seatId: input.seatId,
      cardId: input.cardId,
      status: 'unactivated',
      targetUrl: input.targetUrl,
      createdAt: now,
      updatedAt: now,
    };

    return this.chipRepo.create(doc);
  }

  async resolveChipDestination(uid: string): Promise<ChipDestinationResolution> {
    const chip = await this.chipRepo.findByUidGlobal(uid);

    if (!chip || chip.status === 'unactivated') {
      return {
        status: 'unactivated',
        redirectUrl: `/activate/${uid}`,
      };
    }

    if (chip.status === 'disabled') {
      return {
        status: 'disabled',
        redirectUrl: '/inactive',
      };
    }

    return {
      status: 'active',
      redirectUrl: chip.targetUrl || `/c/${chip.cardId}`,
    };
  }

  async activateChip(
    tenantId: string,
    uid: string,
    activatedBy: string,
    targetUrl: string
  ): Promise<NfcChipDoc> {
    const existing = await this.chipRepo.findByUid(tenantId, uid);
    if (!existing) {
      throw new Error(`Chip with UID "${uid}" not found`);
    }

    const now = new Date().toISOString();
    const updated = await this.chipRepo.update(tenantId, uid, {
      status: 'active',
      activatedAt: now,
      targetUrl,
    });

    if (!updated) {
      throw new Error(`Failed to activate chip "${uid}"`);
    }

    // Sync to edge KV cache immediately (<= 60s propagation invariant)
    if (this.edgeNotifier) {
      await this.edgeNotifier.syncShortLink({
        id: uid,
        tenantId,
        code: uid,
        shortUrl: `https://obg.in/${uid}`,
        targetType: 'card',
        targetId: updated.cardId,
        destinationUrl: targetUrl,
        source: 'nfc',
        status: 'active',
        isExternal: false,
        aggregateVersion: 1,
        createdAt: now,
        updatedAt: now,
      });
    }

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'nfc.chip_activated',
      version: 1,
      tenantId,
      occurredAt: now,
      correlationId: ulid(),
      payload: {
        uid,
        seatId: updated.seatId,
        cardId: updated.cardId,
        activatedBy,
        activatedAt: now,
      },
      aggregateVersion: 1,
    });

    return updated;
  }

  async disableChip(
    tenantId: string,
    uid: string,
    reason: string = 'lost',
    disabledBy: string = 'admin'
  ): Promise<NfcChipDoc> {
    const existing = await this.chipRepo.findByUid(tenantId, uid);
    if (!existing) {
      throw new Error(`Chip with UID "${uid}" not found`);
    }

    const now = new Date().toISOString();
    const updated = await this.chipRepo.update(tenantId, uid, {
      status: 'disabled',
      disabledAt: now,
      disabledReason: reason,
    });

    if (!updated) {
      throw new Error(`Failed to disable chip "${uid}"`);
    }

    // Sync to edge KV to route immediately to neutral inactive page
    if (this.edgeNotifier) {
      await this.edgeNotifier.syncShortLink({
        id: uid,
        tenantId,
        code: uid,
        shortUrl: `https://obg.in/${uid}`,
        targetType: 'card',
        targetId: updated.cardId,
        destinationUrl: '/inactive',
        source: 'nfc',
        status: 'disabled',
        statusReason: reason,
        isExternal: false,
        aggregateVersion: 1,
        createdAt: now,
        updatedAt: now,
      });
    }

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'nfc.chip_disabled',
      version: 1,
      tenantId,
      occurredAt: now,
      correlationId: ulid(),
      payload: {
        uid,
        seatId: updated.seatId,
        cardId: updated.cardId,
        reason,
        disabledBy,
        disabledAt: now,
      },
      aggregateVersion: 1,
    });

    return updated;
  }

  async reassignChip(
    tenantId: string,
    input: ReassignChipInput
  ): Promise<{ oldChip: NfcChipDoc; newChip: NfcChipDoc }> {
    const oldChip = await this.disableChip(
      tenantId,
      input.oldUid,
      'replaced',
      input.reassignedBy
    );
    const newChip = await this.activateChip(
      tenantId,
      input.newUid,
      input.reassignedBy,
      input.targetUrl
    );

    return {
      oldChip,
      newChip,
    };
  }

  async getChipStatus(tenantId: string, uid: string): Promise<NfcChipDoc> {
    const chip = await this.chipRepo.findByUid(tenantId, uid);
    if (!chip) {
      throw new Error(`Chip "${uid}" not found`);
    }
    return chip;
  }
}
