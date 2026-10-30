import { ulid } from 'ulid';
import type { EventBus } from '@onebridge/shared';
import type { NfcDesignFamily, NfcMaterial } from '@onebridge/api-contracts';
import { MongoNfcProofRepository } from '../infrastructure/mongo-nfc-proof.repository.js';
import type { NfcProofDoc } from '../domain/nfc-proof.js';
import { generateCardProof } from '../domain/print/proof-generator.js';
import { generatePrintPdfBuffer } from '../domain/print/print-pdf-generator.js';

export interface CreateProofInput {
  seatId: string;
  cardId?: string;
  fullName?: string;
  title?: string;
  companyName?: string;
  phone?: string;
  email?: string;
  qrUrl?: string;
  family: NfcDesignFamily;
  material: NfcMaterial;
  brandColours?: { primary?: string; accent?: string };
  brandKitOverride?: { primaryColor?: string; accentColor?: string; fontFamily?: string };
  logoUrl?: string;
}

export class ProofService {
  constructor(
    private readonly proofRepo: MongoNfcProofRepository,
    private readonly eventBus: EventBus
  ) {}

  async generateProof(tenantId: string, input: CreateProofInput): Promise<NfcProofDoc> {
    const cardId = input.cardId || ulid();
    const fullName = input.fullName || 'Employee Name';
    const companyName = input.companyName || 'Company Name';
    const qrUrl = input.qrUrl || `https://obg.in/${cardId.substring(0, 8)}`;

    const proof = generateCardProof({
      tenantId,
      seatId: input.seatId,
      cardId,
      fullName,
      title: input.title,
      companyName,
      phone: input.phone,
      email: input.email,
      qrUrl,
      family: input.family,
      material: input.material,
      brandColours: input.brandColours,
      brandKitOverride: input.brandKitOverride,
      logoUrl: input.logoUrl,
    });

    const now = new Date().toISOString();
    const doc: NfcProofDoc = {
      id: ulid(),
      tenantId,
      seatId: input.seatId,
      cardId,
      family: input.family,
      material: input.material,
      frontSvg: proof.frontSvg,
      backSvg: proof.backSvg,
      proofHash: proof.proofHash,
      createdAt: now,
      updatedAt: now,
    };

    return this.proofRepo.create(doc);
  }

  async getProofById(tenantId: string, id: string): Promise<NfcProofDoc> {
    const proof = await this.proofRepo.findById(tenantId, id);
    if (!proof) {
      throw new Error(`Proof not found: ${id}`);
    }
    return proof;
  }

  async approveProof(tenantId: string, id: string, approvedBy: string): Promise<NfcProofDoc> {
    const existing = await this.getProofById(tenantId, id);
    const approvedAt = new Date().toISOString();

    const updated = await this.proofRepo.update(tenantId, id, {
      approvedAt,
      approvedBy,
    });

    if (!updated) {
      throw new Error(`Failed to update proof: ${id}`);
    }

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'nfc.proof_approved',
      version: 1,
      tenantId,
      occurredAt: approvedAt,
      correlationId: ulid(),
      payload: {
        proofId: updated.id,
        proofHash: updated.proofHash,
        approvedBy,
        approvedAt,
      },
      aggregateVersion: 1,
    });

    return updated;
  }

  async getPrintPdf(tenantId: string, id: string): Promise<Buffer> {
    const proofDoc = await this.getProofById(tenantId, id);

    const generatedProof = {
      frontSvg: proofDoc.frontSvg,
      backSvg: proofDoc.backSvg,
      proofHash: proofDoc.proofHash,
      family: proofDoc.family,
      material: proofDoc.material,
      requiresQrOnlyNotice: proofDoc.material === 'metal',
      dimensions: {
        trimWidthMm: 90,
        trimHeightMm: 54,
        bleedMm: 3,
        canvasWidthMm: 96,
        canvasHeightMm: 60,
      },
    };

    return generatePrintPdfBuffer({
      proof: generatedProof,
      expectedProofHash: proofDoc.proofHash,
    });
  }
}
