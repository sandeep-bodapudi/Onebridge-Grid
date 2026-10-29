import crypto from 'node:crypto';
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ulid } from 'ulid';
import { EventBus } from '@onebridge/shared';
import {
  MediaFileDoc,
  MediaPurpose,
  EXTENSION_FOR_MIME,
  validateMediaFile,
  stripExifAndMetadata,
  UploadFileCandidate,
} from '../domain/media.js';
import { MalwareScanner } from '../domain/malware-scanner.js';
import { MediaStore } from '../domain/media-store.js';
import { MongoMediaRepository } from '../infrastructure/mongo-media.repository.js';

export interface UploadMediaParams {
  file: UploadFileCandidate;
  purpose: MediaPurpose;
  tenantId: string;
  uploaderPersonId: string;
  correlationId?: string;
}

export interface RequesterContext {
  personId: string;
  tenantId?: string;
}

@Injectable()
export class MediaService {
  constructor(
    private readonly mediaRepository: MongoMediaRepository,
    private readonly mediaStore: MediaStore,
    private readonly malwareScanner: MalwareScanner,
    private readonly eventBus: EventBus,
    private readonly encryptionKey: Buffer,
    private readonly publicMediaBase: string
  ) {}

  async uploadMedia(params: UploadMediaParams): Promise<MediaFileDoc> {
    const { detectedMime, safeFilename } = validateMediaFile(params.file);

    // 1. Scan for malware
    const scanResult = await this.malwareScanner.scan(params.file.buffer, params.file.originalname);
    const mediaId = ulid();

    if (!scanResult.clean) {
      await this.eventBus.publish({
        eventId: ulid(),
        type: 'media.scanned',
        version: '1.0.0',
        tenantId: params.tenantId,
        occurredAt: new Date().toISOString(),
        correlationId: params.correlationId || ulid(),
        payload: {
          mediaId,
          status: 'blocked',
        },
        aggregateVersion: 1,
      });

      throw new UnprocessableEntityException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unprocessable Entity',
        status: 422,
        detail: 'Malware signature detected. File rejected by automated virus scanner.',
        correlationId: params.correlationId,
      });
    }

    // 2. Strip EXIF and metadata for images
    const cleanBuffer = stripExifAndMetadata(params.file.buffer, detectedMime);

    // 3. Determine storage key
    const ext = EXTENSION_FOR_MIME[detectedMime] || '.bin';
    let storageKey = `media/${mediaId}${ext}`;
    if (params.purpose === 'student_id') {
      storageKey = `student_ids/${mediaId}${ext}`;
    } else if (params.purpose === 'export') {
      storageKey = `exports/${mediaId}${ext}`;
    }

    // 4. Save to disk storage
    await this.mediaStore.save(storageKey, cleanBuffer);

    // 5. Create media file record
    const doc: MediaFileDoc = {
      id: mediaId,
      tenantId: params.tenantId,
      uploaderPersonId: params.uploaderPersonId,
      filename: safeFilename,
      contentType: detectedMime,
      sizeBytes: cleanBuffer.length,
      purpose: params.purpose,
      status: 'clean',
      storageKey,
      grants: [],
      createdAt: new Date().toISOString(),
    };

    await this.mediaRepository.insert(doc);

    // 6. Publish media.scanned clean event
    await this.eventBus.publish({
      eventId: ulid(),
      type: 'media.scanned',
      version: '1.0.0',
      tenantId: params.tenantId,
      occurredAt: doc.createdAt,
      correlationId: params.correlationId || ulid(),
      payload: {
        mediaId,
        status: 'clean',
      },
      aggregateVersion: 1,
    });

    return doc;
  }

  async getSignedUrl(mediaId: string, requester: RequesterContext): Promise<{ url: string; expiresAt: string }> {
    const doc = await this.mediaRepository.findById(mediaId);
    if (!doc) {
      throw new NotFoundException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not Found',
        status: 404,
        detail: 'Media file not found.',
      });
    }

    if (doc.status === 'blocked') {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Media file has been blocked due to security scan.',
      });
    }

    // Check authorization: uploader or tenant match or granted
    const isUploader = doc.uploaderPersonId === requester.personId;
    const isTenantMatch = Boolean(requester.tenantId && doc.tenantId === requester.tenantId);
    const isGrantee = doc.grants.includes(requester.personId) || Boolean(requester.tenantId && doc.grants.includes(requester.tenantId));

    if (!isUploader && !isTenantMatch && !isGrantee) {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'You do not have permission to access this media file.',
      });
    }

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    const signature = crypto
      .createHmac('sha256', this.encryptionKey)
      .update(`${mediaId}:${expiresAt}`)
      .digest('hex');

    const publicBase = this.publicMediaBase.replace(/\/+$/, '');
    const url = `${publicBase}/file/${mediaId}?signature=${signature}&expiresAt=${encodeURIComponent(expiresAt)}`;

    return { url, expiresAt };
  }

  async verifyAndGetFile(
    mediaId: string,
    signature: string,
    expiresAt: string
  ): Promise<{ buffer: Buffer; contentType: string; filename: string; sizeBytes: number }> {
    if (!signature || !expiresAt) {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Missing signature or expiry.',
      });
    }

    const expiryTime = new Date(expiresAt).getTime();
    if (isNaN(expiryTime) || expiryTime < Date.now()) {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Signed URL has expired.',
      });
    }

    const expectedSignature = crypto
      .createHmac('sha256', this.encryptionKey)
      .update(`${mediaId}:${expiresAt}`)
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'hex');
    const expectedBuf = Buffer.from(expectedSignature, 'hex');

    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Invalid signature.',
      });
    }

    const doc = await this.mediaRepository.findById(mediaId);
    if (!doc) {
      throw new NotFoundException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not Found',
        status: 404,
        detail: 'Media file not found.',
      });
    }

    if (doc.status === 'blocked') {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Blocked media file cannot be downloaded.',
      });
    }

    const buffer = await this.mediaStore.read(doc.storageKey);
    return {
      buffer,
      contentType: doc.contentType,
      filename: doc.filename,
      sizeBytes: doc.sizeBytes,
    };
  }

  async grantAccess(mediaId: string, granteePersonId: string): Promise<void> {
    const doc = await this.mediaRepository.findById(mediaId);
    if (!doc) {
      throw new NotFoundException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not Found',
        status: 404,
        detail: 'Media file not found.',
      });
    }

    await this.mediaRepository.addGrant(mediaId, granteePersonId);
  }

  async cleanupExpiredMedia(olderThanMs: number = 24 * 60 * 60 * 1000): Promise<number> {
    const threshold = new Date(Date.now() - olderThanMs).toISOString();
    const expired = await this.mediaRepository.findExpiredOrBlocked(threshold);
    let count = 0;
    for (const item of expired) {
      if (item.storageKey) {
        await this.mediaStore.delete(item.storageKey);
      }
      await this.mediaRepository.deleteById(item.id);
      count++;
    }
    return count;
  }
}
