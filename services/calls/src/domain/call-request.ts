import crypto from 'node:crypto';
import { CallTopic, CallRequestStatus } from '@onebridge/api-contracts';
import { ProblemException, normalizePhoneToE164 } from '@onebridge/shared';

export interface EncryptedPhonePayload {
  kid: string;
  iv: string; // Base64 96-bit (12 bytes)
  authTag: string; // Base64 128-bit (16 bytes)
  ciphertext: string; // Base64
}

export interface TimeSlot {
  start: string;
  end: string;
}

export interface CallRequestDoc {
  id: string;
  requesterPersonId: string;
  receiverType: 'company' | 'member';
  receiverId: string;
  tenantId?: string;
  routedSeatId?: string;
  viaCardSeatId?: string;
  branchId?: string;
  topic: CallTopic;
  slots: TimeSlot[];
  language: 'en' | 'hi';
  note?: string;
  encryptedPhone: EncryptedPhonePayload;
  phoneBlindIndex: string;
  consent: boolean;
  consentAt: string;
  status: CallRequestStatus;
  scheduledAt?: string;
  proposedAt?: string;
  proposeNote?: string;
  declineReason?: string;
  outcome?: 'completed' | 'missed';
  missedRescheduled?: boolean;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export function validateSlots(slots: TimeSlot[]): void {
  if (!slots || !Array.isArray(slots) || slots.length === 0 || slots.length > 3) {
    throw new ProblemException(
      400,
      'Bad Request',
      'Call request must have between 1 and 3 preferred time slots'
    );
  }

  for (const slot of slots) {
    if (!slot.start || !slot.end) {
      throw new ProblemException(
        400,
        'Bad Request',
        'Slot must have valid start and end ISO timestamps'
      );
    }
    const startDate = new Date(slot.start);
    const endDate = new Date(slot.end);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      throw new ProblemException(
        400,
        'Bad Request',
        'Slot start and end must be valid dates'
      );
    }

    if (startDate.getTime() >= endDate.getTime()) {
      throw new ProblemException(
        400,
        'Bad Request',
        'Slot start time must be before end time'
      );
    }
  }
}

export function encryptCallPhone(options: {
  phone: string;
  key: Buffer;
  kid: string;
  callRequestId: string;
}): EncryptedPhonePayload {
  const normalized = normalizePhoneToE164(options.phone);
  const iv = crypto.randomBytes(12);
  const aad = `callreq|${options.callRequestId}`;

  const cipher = crypto.createCipheriv('aes-256-gcm', options.key, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));

  const encrypted = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    kid: options.kid,
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

export function decryptCallPhone(options: {
  encrypted: EncryptedPhonePayload;
  key: Buffer;
  callRequestId: string;
}): string {
  const iv = Buffer.from(options.encrypted.iv, 'base64');
  const authTag = Buffer.from(options.encrypted.authTag, 'base64');
  const ciphertext = Buffer.from(options.encrypted.ciphertext, 'base64');
  const aad = `callreq|${options.callRequestId}`;

  const decipher = crypto.createDecipheriv('aes-256-gcm', options.key, iv);
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

export function computeCallBlindIndex(options: {
  indexKey: string | Buffer;
  receiverId: string;
  phone: string;
}): string {
  const normalized = normalizePhoneToE164(options.phone);
  const data = `${options.receiverId}|${normalized}`;
  return crypto.createHmac('sha256', options.indexKey).update(data, 'utf8').digest('hex');
}
