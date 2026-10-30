import { ulid } from 'ulid';
import { EventBus, TenantContext } from '@onebridge/shared';
import { MongoKybVerificationRepository } from '../infrastructure/mongo-kyb-verification.repository.js';
import { MongoOrganizationRepository } from '../infrastructure/mongo-organization.repository.js';
import type { GstVerifier } from '../domain/gst-verifier.interface.js';
import { validateGstin } from '../domain/gstin-validator.js';
import type {
  KybVerificationDoc,
  SubmitKybInput,
  DecideKybInput,
  KybStatus,
} from '../domain/kyb-verification.js';

export class KybError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly title: string,
    message: string
  ) {
    super(message);
    this.name = 'KybError';
  }
}

export class KybService {
  constructor(
    private readonly kybRepo: MongoKybVerificationRepository,
    private readonly orgRepo: MongoOrganizationRepository,
    private readonly gstVerifier: GstVerifier,
    private readonly eventBus: EventBus
  ) {}

  async submitKyb(tenantId: string, input: SubmitKybInput): Promise<KybVerificationDoc> {
    const cleanGstin = input.gstin.trim().toUpperCase();
    const gstinCheck = validateGstin(cleanGstin);
    if (!gstinCheck.isValid) {
      throw new KybError(400, 'Invalid GSTIN', gstinCheck.reason || 'Invalid GSTIN format');
    }

    const cleanPan = input.pan.trim().toUpperCase();
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanPan)) {
      throw new KybError(400, 'Invalid PAN', 'PAN must be a 10-character alphanumeric string (e.g. ABCDE1234F)');
    }

    const existing = await this.kybRepo.findByTenantId(tenantId);
    if (existing && existing.status === 'verified') {
      throw new KybError(409, 'Already Verified', 'This organisation is already verified');
    }

    const now = new Date().toISOString();
    const doc: KybVerificationDoc = {
      id: existing ? existing.id : ulid(),
      tenantId,
      legalBusinessName: input.legalBusinessName.trim(),
      tradeName: input.tradeName ? input.tradeName.trim() : undefined,
      pan: cleanPan,
      gstin: cleanGstin,
      registeredAddress: {
        line1: input.registeredAddress.line1.trim(),
        line2: input.registeredAddress.line2?.trim(),
        city: input.registeredAddress.city.trim(),
        state: input.registeredAddress.state.trim(),
        pincode: input.registeredAddress.pincode.trim(),
      },
      status: 'pending',
      submittedAt: now,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };

    if (existing) {
      const updated = await this.kybRepo.update(tenantId, existing.id, doc);
      return updated!;
    }

    return this.kybRepo.create(doc);
  }

  async getTenantKyb(tenantId: string): Promise<KybVerificationDoc | null> {
    return this.kybRepo.findByTenantId(tenantId);
  }

  async listQueue(
    status?: KybStatus,
    limit: number = 50,
    offset: number = 0
  ): Promise<{ items: KybVerificationDoc[]; total: number }> {
    return this.kybRepo.listQueue(status, limit, offset);
  }

  async getKybDetail(id: string): Promise<KybVerificationDoc | null> {
    return this.kybRepo.findGlobalById(id);
  }

  async decideKyb(id: string, input: DecideKybInput): Promise<KybVerificationDoc> {
    const doc = await this.kybRepo.findGlobalById(id);
    if (!doc) {
      throw new KybError(404, 'Not Found', `KYB verification record "${id}" not found`);
    }

    if (doc.status !== 'pending') {
      throw new KybError(409, 'Conflict', `KYB verification has already been decided with status "${doc.status}"`);
    }

    const now = new Date().toISOString();

    if (input.decision === 'verified') {
      const gstResult = await this.gstVerifier.verifyGstin(doc.gstin, doc.legalBusinessName);
      if (!gstResult.isValid || !gstResult.data) {
        throw new KybError(422, 'GSTIN Verification Failed', gstResult.error || 'Could not verify GSTIN with tax portal');
      }

      const updated = await this.kybRepo.update(doc.tenantId, id, {
        status: 'verified',
        decidedAt: now,
        decidedBy: input.decidedBy,
        verifiedData: gstResult.data,
      });

      // Update organization badge
      await TenantContext.run(doc.tenantId, async () => {
        const org = await this.orgRepo.findById(doc.tenantId);
        if (org) {
          await this.orgRepo.save({
            ...org,
            verifiedBadge: true,
            gstin: doc.gstin,
            updatedAt: now,
          });
        }
      });

      // Emit domain event
      await this.eventBus.publish({
        eventId: ulid(),
        type: 'kyb.status_changed',
        version: 1,
        tenantId: doc.tenantId,
        occurredAt: now,
        correlationId: ulid(),
        payload: {
          kybId: id,
          status: 'verified',
          legalBusinessName: doc.legalBusinessName,
          gstin: doc.gstin,
          verifiedAt: now,
        },
        aggregateVersion: 1,
      });

      return updated!;
    } else {
      if (!input.rejectionReason) {
        throw new KybError(400, 'Rejection Reason Required', 'A reason must be provided when rejecting a KYB verification');
      }

      const updated = await this.kybRepo.update(doc.tenantId, id, {
        status: 'rejected',
        decidedAt: now,
        decidedBy: input.decidedBy,
        rejectionReason: input.rejectionReason,
      });

      // Emit domain event
      await this.eventBus.publish({
        eventId: ulid(),
        type: 'kyb.status_changed',
        version: 1,
        tenantId: doc.tenantId,
        occurredAt: now,
        correlationId: ulid(),
        payload: {
          kybId: id,
          status: 'rejected',
          legalBusinessName: doc.legalBusinessName,
          gstin: doc.gstin,
          rejectionReason: input.rejectionReason,
        },
        aggregateVersion: 1,
      });

      return updated!;
    }
  }
}
