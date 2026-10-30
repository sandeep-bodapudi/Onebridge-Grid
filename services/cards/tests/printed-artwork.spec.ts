import { describe, it, expect, beforeEach } from 'vitest';
import {
  TRIM_WIDTH_MM,
  TRIM_HEIGHT_MM,
  BLEED_MM,
  CANVAS_WIDTH_MM,
  CANVAS_HEIGHT_MM,
  CORNER_RADIUS_MM,
  SAFE_MARGIN_MM,
  MIN_QR_SIZE_MM,
  SMALL_BUSINESS_BACK_QR_SIZE_MM,
  MIN_FONT_SIZE_PT,
  MIN_LINE_STROKE_PT,
  mmToPt,
  ptToMm,
  validatePrintArtworkDimensions,
} from '../src/domain/print/card-dimensions.js';
import {
  generateCardProof,
} from '../src/domain/print/proof-generator.js';
import { generatePrintPdfBuffer } from '../src/domain/print/print-pdf-generator.js';
import { InMemoryEventBus, connectMongo, MongoConnectionHandle } from '@onebridge/shared';
import { ProofService } from '../src/application/proof.service.js';
import { MongoNfcProofRepository } from '../src/infrastructure/mongo-nfc-proof.repository.js';
import { MongoMemoryServer } from 'mongodb-memory-server';

describe('F20 Printed Card Artwork & Proof Engine', () => {
  describe('Card Dimensions & Standards', () => {
    it('enforces trim, bleed, and safe margin dimensions', () => {
      expect(TRIM_WIDTH_MM).toBe(90);
      expect(TRIM_HEIGHT_MM).toBe(54);
      expect(BLEED_MM).toBe(3);
      expect(CANVAS_WIDTH_MM).toBe(96); // 90 + 2*3
      expect(CANVAS_HEIGHT_MM).toBe(60); // 54 + 2*3
      expect(CORNER_RADIUS_MM).toBe(3);
      expect(SAFE_MARGIN_MM).toBe(4);
      expect(MIN_QR_SIZE_MM).toBe(20);
      expect(SMALL_BUSINESS_BACK_QR_SIZE_MM).toBe(25);
      expect(MIN_FONT_SIZE_PT).toBe(6);
      expect(MIN_LINE_STROKE_PT).toBe(0.25);
    });

    it('converts mm to points accurately (72 pt / 25.4 mm)', () => {
      const pt = mmToPt(25.4);
      expect(Math.round(pt)).toBe(72);
      expect(ptToMm(72)).toBeCloseTo(25.4, 2);
    });

    it('validates minimum print criteria', () => {
      expect(() =>
        validatePrintArtworkDimensions({ qrSizeMm: 15, fontSizePt: 8, lineStrokePt: 0.5 })
      ).toThrowError(/QR code size 15mm is below minimum 20mm/);

      expect(() =>
        validatePrintArtworkDimensions({ qrSizeMm: 20, fontSizePt: 5, lineStrokePt: 0.5 })
      ).toThrowError(/Font size 5pt is below minimum 6pt/);

      expect(() =>
        validatePrintArtworkDimensions({ qrSizeMm: 20, fontSizePt: 8, lineStrokePt: 0.1 })
      ).toThrowError(/Line stroke 0.1pt is below minimum 0.25pt/);

      expect(
        validatePrintArtworkDimensions({ qrSizeMm: 20, fontSizePt: 6, lineStrokePt: 0.25 })
      ).toBe(true);
    });
  });

  describe('Design Families & Materials Proof Generation', () => {
    const mockCard = {
      tenantId: 'tenant-123',
      seatId: 'seat-456',
      cardId: 'card-789',
      fullName: 'Aarav Sharma',
      title: 'Managing Director',
      companyName: 'Apex Innovations Pvt Ltd',
      phone: '+919876543210',
      email: 'aarav@apexinnovations.in',
      qrUrl: 'https://obg.in/x8Fk2LpQ',
      brandColours: {
        primary: '#1B2A4A',
        accent: '#F68713',
      },
    };

    it('generates small_business family proof with prominent 25mm QR code on back', () => {
      const proof = generateCardProof({
        ...mockCard,
        family: 'small_business',
        material: 'pvc',
      });

      expect(proof.family).toBe('small_business');
      expect(proof.material).toBe('pvc');
      expect(proof.frontSvg).toContain('Aarav Sharma');
      expect(proof.frontSvg).toContain('Apex Innovations Pvt Ltd');
      expect(proof.backSvg).toContain('Scan to save contact');
      expect(proof.backSvg).toContain('width="25mm"');
      expect(proof.proofHash).toBeDefined();
      expect(proof.proofHash.length).toBe(64); // SHA-256
    });

    it('generates medium_employee family with brand kit recolouring and contrast check', () => {
      const proof = generateCardProof({
        ...mockCard,
        family: 'medium_employee',
        material: 'pvc',
        brandKitOverride: {
          primaryColor: '#F37021', // Bridge orange fill
          accentColor: '#131213',
        },
      });

      expect(proof.family).toBe('medium_employee');
      // Bridge orange must never have white text (fails contrast); text must be dark
      expect(proof.frontSvg).not.toContain('fill="#FFFFFF"');
      expect(proof.frontSvg).toContain('#131213'); // charcoal text on orange
      expect(proof.proofHash).toBeDefined();
    });

    it('generates owner_leadership family with minimalist luxury charcoal styling', () => {
      const proof = generateCardProof({
        ...mockCard,
        family: 'owner_leadership',
        material: 'pvc',
      });

      expect(proof.family).toBe('owner_leadership');
      // Premium dark palette
      expect(proof.frontSvg).toContain('#131213');
      expect(proof.backSvg).toContain('#131213');
    });

    it('handles wood and metal materials with 1-colour engraving and metal QR-only notice', () => {
      const woodProof = generateCardProof({
        ...mockCard,
        family: 'small_business',
        material: 'wood',
      });
      expect(woodProof.material).toBe('wood');
      expect(woodProof.frontSvg).toContain('wood-grain');

      const metalProof = generateCardProof({
        ...mockCard,
        family: 'owner_leadership',
        material: 'metal',
      });
      expect(metalProof.material).toBe('metal');
      expect(metalProof.requiresQrOnlyNotice).toBe(true);
      expect(metalProof.frontSvg).toContain('laser-engraved');
      expect(metalProof.backSvg).toContain('QR-only');
    });

    it('computes deterministic SHA-256 proof hash that changes if card data changes', () => {
      const proof1 = generateCardProof({
        ...mockCard,
        family: 'small_business',
        material: 'pvc',
      });
      const proof2 = generateCardProof({
        ...mockCard,
        family: 'small_business',
        material: 'pvc',
      });
      const proof3 = generateCardProof({
        ...mockCard,
        fullName: 'Vikram Mehta',
        family: 'small_business',
        material: 'pvc',
      });

      expect(proof1.proofHash).toBe(proof2.proofHash);
      expect(proof1.proofHash).not.toBe(proof3.proofHash);
    });
  });

  describe('Print PDF Generator Engine (pdfkit with bleed & crop marks)', () => {
    it('generates 300 DPI vector PDF buffer matching proof hash with crop marks', async () => {
      const proof = generateCardProof({
        tenantId: 'tenant-123',
        seatId: 'seat-456',
        cardId: 'card-789',
        fullName: 'Aarav Sharma',
        title: 'Managing Director',
        companyName: 'Apex Innovations Pvt Ltd',
        phone: '+919876543210',
        email: 'aarav@apexinnovations.in',
        qrUrl: 'https://obg.in/x8Fk2LpQ',
        family: 'owner_leadership',
        material: 'pvc',
        brandColours: { primary: '#131213', accent: '#F68713' },
      });

      const pdfBuffer = await generatePrintPdfBuffer({
        proof,
        expectedProofHash: proof.proofHash,
      });

      expect(Buffer.isBuffer(pdfBuffer)).toBe(true);
      expect(pdfBuffer.length).toBeGreaterThan(500);
      // Valid PDF magic header
      expect(pdfBuffer.subarray(0, 5).toString()).toBe('%PDF-');
    });

    it('rejects PDF generation if expected proof hash does not match proof', async () => {
      const proof = generateCardProof({
        tenantId: 'tenant-123',
        seatId: 'seat-456',
        cardId: 'card-789',
        fullName: 'Aarav Sharma',
        title: 'Managing Director',
        companyName: 'Apex Innovations Pvt Ltd',
        phone: '+919876543210',
        email: 'aarav@apexinnovations.in',
        qrUrl: 'https://obg.in/x8Fk2LpQ',
        family: 'small_business',
        material: 'pvc',
        brandColours: { primary: '#1B2A4A', accent: '#F68713' },
      });

      await expect(
        generatePrintPdfBuffer({
          proof,
          expectedProofHash: 'tampered-hash-00000000000000000000000000000000000000000000000000',
        })
      ).rejects.toThrowError(/Proof hash mismatch/);
    });
  });

  describe('Proof Service & Repository Integration', () => {
    let mongod: MongoMemoryServer;
    let handle: MongoConnectionHandle;
    let proofRepo: MongoNfcProofRepository;
    let eventBus: InMemoryEventBus;
    let proofService: ProofService;

    beforeEach(async () => {
      mongod = await MongoMemoryServer.create();
      handle = await connectMongo(mongod.getUri(), 'test_cards');

      proofRepo = new MongoNfcProofRepository(handle);
      eventBus = new InMemoryEventBus();
      proofService = new ProofService(proofRepo, eventBus);
    });

    it('generates, approves, and retrieves print-ready proof with domain event emission', async () => {
      const publishedEvents: { type: string; payload: Record<string, unknown> }[] = [];
      eventBus.subscribe('nfc.proof_approved', async (e) => {
        publishedEvents.push(e as { type: string; payload: Record<string, unknown> });
      });

      const proof = await proofService.generateProof('tenant-123', {
        seatId: 'seat-456',
        cardId: 'card-789',
        fullName: 'Aarav Sharma',
        title: 'Managing Director',
        companyName: 'Apex Innovations Pvt Ltd',
        phone: '+919876543210',
        email: 'aarav@apexinnovations.in',
        qrUrl: 'https://obg.in/x8Fk2LpQ',
        family: 'small_business',
        material: 'pvc',
      });

      expect(proof.id).toBeDefined();
      expect(proof.approvedAt).toBeUndefined();

      // Approve proof
      const approved = await proofService.approveProof('tenant-123', proof.id, 'user-admin');
      expect(approved.approvedAt).toBeDefined();
      expect(approved.approvedBy).toBe('user-admin');

      // Verify domain event emitted
      expect(publishedEvents.length).toBe(1);
      expect(publishedEvents[0].type).toBe('nfc.proof_approved');
      expect(publishedEvents[0].payload.proofHash).toBe(proof.proofHash);

      // Fetch print PDF
      const pdf = await proofService.getPrintPdf('tenant-123', proof.id);
      expect(Buffer.isBuffer(pdf)).toBe(true);
      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');

      await handle.close();
      await mongod.stop();
    });
  });
});
