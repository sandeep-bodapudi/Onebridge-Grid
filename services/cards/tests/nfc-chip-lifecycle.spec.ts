import { describe, it, expect, beforeEach } from 'vitest';
import { MongoClient, Db } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { InMemoryEventBus } from '@onebridge/shared';
import { MongoNfcChipRepository } from '../src/infrastructure/mongo-nfc-chip.repository.js';
import { NfcChipService } from '../src/application/nfc-chip.service.js';
import { FakeEdgeShortLinkNotifier } from '../src/infrastructure/edge-kv-sync.js';

describe('F21 NFC Chip Lifecycle, Activation & Lost Card Neutral Pages', () => {
  let mongod: MongoMemoryServer;
  let client: MongoClient;
  let db: Db;
  let chipRepo: MongoNfcChipRepository;
  let eventBus: InMemoryEventBus;
  let edgeNotifier: FakeEdgeShortLinkNotifier;
  let chipService: NfcChipService;

  beforeEach(async () => {
    mongod = await MongoMemoryServer.create();
    client = new MongoClient(mongod.getUri());
    await client.connect();
    db = client.db('test_cards_chip');

    chipRepo = new MongoNfcChipRepository(db);
    eventBus = new InMemoryEventBus();
    edgeNotifier = new FakeEdgeShortLinkNotifier();

    chipService = new NfcChipService(chipRepo, eventBus, edgeNotifier);
  });

  const sampleChipUid = '04A1B2C3D4E5F6';

  it('provisions a chip in unactivated status and resolves to neutral activation page without personal data', async () => {
    const chip = await chipService.provisionChip('tenant-1', {
      uid: sampleChipUid,
      seatId: 'seat-101',
      cardId: 'card-201',
    });

    expect(chip.uid).toBe(sampleChipUid);
    expect(chip.status).toBe('unactivated');
    expect(chip.activatedAt).toBeUndefined();

    // Resolution check
    const resolution = await chipService.resolveChipDestination(sampleChipUid);
    expect(resolution.status).toBe('unactivated');
    expect(resolution.redirectUrl).toBe(`/activate/${sampleChipUid}`);
    // Zero personal data exposed
    expect((resolution as any).card).toBeUndefined();
    expect((resolution as any).fullName).toBeUndefined();
  });

  it('activates chip, emits domain event, and syncs to edge cache', async () => {
    const publishedEvents: any[] = [];
    eventBus.subscribe('nfc.chip_activated', async (e) => publishedEvents.push(e));

    await chipService.provisionChip('tenant-1', {
      uid: sampleChipUid,
      seatId: 'seat-101',
      cardId: 'card-201',
    });

    const activated = await chipService.activateChip('tenant-1', sampleChipUid, 'user-admin', 'https://obg.in/x8Fk2LpQ');
    expect(activated.status).toBe('active');
    expect(activated.activatedAt).toBeDefined();

    // Verify domain event emitted
    expect(publishedEvents.length).toBe(1);
    expect(publishedEvents[0].type).toBe('nfc.chip_activated');
    expect(publishedEvents[0].payload.uid).toBe(sampleChipUid);

    // Verify edge synced immediately
    expect(edgeNotifier.syncedShortLinks.length).toBeGreaterThan(0);

    // Resolution check when active
    const resolution = await chipService.resolveChipDestination(sampleChipUid);
    expect(resolution.status).toBe('active');
    expect(resolution.redirectUrl).toBe('https://obg.in/x8Fk2LpQ');
  });

  it('disables lost or stolen card, emits domain event, and resolves to neutral privacy page', async () => {
    const publishedEvents: any[] = [];
    eventBus.subscribe('nfc.chip_disabled', async (e) => publishedEvents.push(e));

    await chipService.provisionChip('tenant-1', {
      uid: sampleChipUid,
      seatId: 'seat-101',
      cardId: 'card-201',
    });
    await chipService.activateChip('tenant-1', sampleChipUid, 'user-admin', 'https://obg.in/x8Fk2LpQ');

    // Disable chip due to lost card
    const disabled = await chipService.disableChip('tenant-1', sampleChipUid, 'lost', 'user-admin');
    expect(disabled.status).toBe('disabled');
    expect(disabled.disabledAt).toBeDefined();
    expect(disabled.disabledReason).toBe('lost');

    // Verify domain event emitted
    expect(publishedEvents.length).toBe(1);
    expect(publishedEvents[0].type).toBe('nfc.chip_disabled');
    expect(publishedEvents[0].payload.reason).toBe('lost');

    // Resolution check when disabled: strictly neutral page, zero personal data
    const resolution = await chipService.resolveChipDestination(sampleChipUid);
    expect(resolution.status).toBe('disabled');
    expect(resolution.redirectUrl).toBe('/inactive');
    expect((resolution as any).fullName).toBeUndefined();
    expect((resolution as any).phone).toBeUndefined();
    expect((resolution as any).companyName).toBeUndefined();
  });

  it('reassigns replacement card by disabling old chip and activating new chip', async () => {
    const oldUid = '04OLD123456789';
    const newUid = '04NEW987654321';

    await chipService.provisionChip('tenant-1', {
      uid: oldUid,
      seatId: 'seat-101',
      cardId: 'card-201',
    });
    await chipService.activateChip('tenant-1', oldUid, 'user-admin', 'https://obg.in/card1');

    await chipService.provisionChip('tenant-1', {
      uid: newUid,
      seatId: 'seat-101',
      cardId: 'card-201',
    });

    const result = await chipService.reassignChip('tenant-1', {
      oldUid,
      newUid,
      reassignedBy: 'user-admin',
      targetUrl: 'https://obg.in/card1',
    });

    expect(result.oldChip.status).toBe('disabled');
    expect(result.oldChip.disabledReason).toBe('replaced');
    expect(result.newChip.status).toBe('active');
  });
});
