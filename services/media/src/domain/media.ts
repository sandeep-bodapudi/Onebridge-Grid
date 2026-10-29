import { BadRequestException } from '@nestjs/common';

export type MediaPurpose =
  | 'chat'
  | 'chat_attachment'
  | 'post'
  | 'requirement'
  | 'proof'
  | 'brand'
  | 'student_id'
  | 'export'
  | 'logo'
  | 'document'
  | 'avatar';

export type MediaStatus = 'clean' | 'blocked' | 'scanning';

export interface MediaFileDoc {
  id: string;
  tenantId: string;
  uploaderPersonId: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  purpose: MediaPurpose;
  status: MediaStatus;
  storageKey: string;
  grants: string[];
  createdAt: string;
}

export const MAX_MEDIA_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

export const EXTENSION_FOR_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

/**
 * Sniffs magic bytes from the buffer to determine true MIME type.
 */
export function detectMagicMimeType(buffer: Buffer): string | null {
  if (!buffer || buffer.length < 4) return null;

  // JPEG: FF D8 FF
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: 'RIFF' .... 'WEBP'
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('latin1') === 'RIFF' &&
    buffer.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'image/webp';
  }

  // PDF: %PDF
  if (buffer.subarray(0, 4).toString('latin1') === '%PDF') {
    return 'application/pdf';
  }

  return null;
}

export interface UploadFileCandidate {
  originalname: string;
  mimetype?: string;
  buffer: Buffer;
  size: number;
}

/**
 * Validates file candidate against format, magic bytes, and size.
 */
export function validateMediaFile(candidate: UploadFileCandidate): {
  detectedMime: string;
  safeFilename: string;
} {
  if (!candidate || !candidate.buffer || candidate.buffer.length === 0) {
    throw new BadRequestException('The file is missing or empty. Please select a valid file.');
  }

  if (candidate.buffer.length > MAX_MEDIA_FILE_SIZE || candidate.size > MAX_MEDIA_FILE_SIZE) {
    throw new BadRequestException(
      `File size exceeds the 25MB maximum limit (provided: ${(candidate.buffer.length / (1024 * 1024)).toFixed(1)}MB).`
    );
  }

  const detectedMime = detectMagicMimeType(candidate.buffer);
  if (!detectedMime || !ALLOWED_MIME_TYPES.includes(detectedMime)) {
    throw new BadRequestException(
      'Unsupported file format or invalid magic bytes. Allowed formats: JPEG, PNG, WebP, PDF.'
    );
  }

  const safeFilename = (candidate.originalname || 'file')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 128);

  return { detectedMime, safeFilename };
}

/**
 * Strips EXIF and textual metadata from JPEG, PNG, and WebP buffers.
 * Leaves PDF intact.
 */
export function stripExifAndMetadata(buffer: Buffer, mimeType: string): Buffer {
  if (mimeType === 'image/jpeg') {
    return stripJpegExif(buffer);
  }
  if (mimeType === 'image/png') {
    return stripPngMetadata(buffer);
  }
  if (mimeType === 'image/webp') {
    return stripWebpMetadata(buffer);
  }
  return buffer;
}

function stripJpegExif(buffer: Buffer): Buffer {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    return buffer;
  }

  const pieces: Buffer[] = [buffer.subarray(0, 2)]; // Keep SOI
  let offset = 2;

  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) {
      // Entropy scan or unaligned byte, copy remainder
      pieces.push(buffer.subarray(offset));
      break;
    }

    // Skip redundant 0xFF fill bytes
    while (offset < buffer.length && buffer[offset] === 0xff) {
      offset++;
    }

    if (offset >= buffer.length) break;

    const marker = buffer[offset];
    offset++;

    // Standalone markers: EOI, RST0-RST7
    if (marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      pieces.push(Buffer.from([0xff, marker]));
      if (marker === 0xd9) break; // End of image
      continue;
    }

    if (offset + 2 > buffer.length) break;
    const length = buffer.readUInt16BE(offset);
    if (offset + length > buffer.length) {
      pieces.push(buffer.subarray(offset - 2));
      break;
    }

    // Strip APP1 (0xE1: EXIF/XMP) and APP13 (0xED: Photoshop/IPTC)
    const isExifOrMetadata = marker === 0xe1 || marker === 0xed;

    if (!isExifOrMetadata) {
      pieces.push(Buffer.from([0xff, marker]));
      pieces.push(buffer.subarray(offset, offset + length));
    }

    offset += length;

    // If marker is Start of Scan (SOS: 0xDA), entropy data follows immediately to EOI
    if (marker === 0xda) {
      pieces.push(buffer.subarray(offset));
      break;
    }
  }

  return Buffer.concat(pieces);
}

function stripPngMetadata(buffer: Buffer): Buffer {
  const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_HEADER)) {
    return buffer;
  }

  const pieces: Buffer[] = [PNG_HEADER];
  let offset = 8;
  const STRIP_CHUNKS = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt']);

  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const chunkType = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const totalChunkLength = 12 + length; // 4 len + 4 type + data + 4 crc

    if (offset + totalChunkLength > buffer.length) {
      pieces.push(buffer.subarray(offset));
      break;
    }

    if (!STRIP_CHUNKS.has(chunkType)) {
      pieces.push(buffer.subarray(offset, offset + totalChunkLength));
    }

    offset += totalChunkLength;
    if (chunkType === 'IEND') break;
  }

  return Buffer.concat(pieces);
}

function stripWebpMetadata(buffer: Buffer): Buffer {
  if (
    buffer.length < 12 ||
    buffer.subarray(0, 4).toString('latin1') !== 'RIFF' ||
    buffer.subarray(8, 12).toString('latin1') !== 'WEBP'
  ) {
    return buffer;
  }

  const chunks: Buffer[] = [];
  let offset = 12;
  const STRIP_CHUNKS = new Set(['EXIF', 'XMP ']);

  while (offset + 8 <= buffer.length) {
    const fourCC = buffer.subarray(offset, offset + 4).toString('latin1');
    const chunkLength = buffer.readUInt32LE(offset + 4);
    const paddedLength = chunkLength + (chunkLength % 2);
    const totalChunkLength = 8 + paddedLength;

    if (offset + totalChunkLength > buffer.length) {
      chunks.push(buffer.subarray(offset));
      break;
    }

    if (!STRIP_CHUNKS.has(fourCC)) {
      chunks.push(buffer.subarray(offset, offset + totalChunkLength));
    }

    offset += totalChunkLength;
  }

  const chunksPayload = Buffer.concat(chunks);
  const riffHeader = Buffer.alloc(12);
  riffHeader.write('RIFF', 0, 4, 'latin1');
  riffHeader.writeUInt32LE(4 + chunksPayload.length, 4);
  riffHeader.write('WEBP', 8, 4, 'latin1');

  return Buffer.concat([riffHeader, chunksPayload]);
}
