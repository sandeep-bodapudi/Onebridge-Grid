import { describe, it, expect } from 'vitest';
import {
  detectMagicMimeType,
  validateMediaFile,
  stripExifAndMetadata,
} from '../src/domain/media.js';
import {
  FakeMalwareScanner,
  EICAR_STANDARD_SIGNATURE,
} from '../src/domain/malware-scanner.js';

describe('Media Domain & Security Rules', () => {
  it('detects magic bytes correctly across supported formats', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const webp = Buffer.concat([
      Buffer.from('RIFF', 'latin1'),
      Buffer.alloc(4),
      Buffer.from('WEBP', 'latin1'),
    ]);
    const pdf = Buffer.from('%PDF-1.4\n');

    expect(detectMagicMimeType(jpeg)).toBe('image/jpeg');
    expect(detectMagicMimeType(png)).toBe('image/png');
    expect(detectMagicMimeType(webp)).toBe('image/webp');
    expect(detectMagicMimeType(pdf)).toBe('application/pdf');
  });

  it('rejects disguised executables and non-matching formats', () => {
    // Windows PE executable header: MZ (0x4D, 0x5A)
    const fakePng = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    expect(detectMagicMimeType(fakePng)).toBeNull();

    expect(() =>
      validateMediaFile({
        originalname: 'photo.png',
        buffer: fakePng,
        size: fakePng.length,
      })
    ).toThrowError(/Unsupported file format or invalid magic bytes/);
  });

  it('rejects files exceeding 25MB limit', () => {
    const largeSize = 26 * 1024 * 1024;
    const fakeBuffer = Buffer.from('%PDF-1.4');
    expect(() =>
      validateMediaFile({
        originalname: 'large.pdf',
        buffer: fakeBuffer,
        size: largeSize,
      })
    ).toThrowError(/File size exceeds the 25MB maximum limit/);
  });

  it('strips APP1 EXIF segment from JPEG buffer', () => {
    // Construct JPEG with SOI (FF D8), APP1 EXIF (FF E1 00 0A 'EXIF\0\0'), SOF0 (FF C0 00 04 00 00), EOI (FF D9)
    const soi = Buffer.from([0xff, 0xd8]);
    const exifData = Buffer.from('Exif\0\0data', 'latin1');
    const app1Header = Buffer.alloc(4);
    app1Header[0] = 0xff;
    app1Header[1] = 0xe1;
    app1Header.writeUInt16BE(2 + exifData.length, 2);
    const app1 = Buffer.concat([app1Header, exifData]);
    const eoi = Buffer.from([0xff, 0xd9]);

    const jpegWithExif = Buffer.concat([soi, app1, eoi]);
    expect(jpegWithExif.includes(Buffer.from([0xff, 0xe1]))).toBe(true);

    const stripped = stripExifAndMetadata(jpegWithExif, 'image/jpeg');
    expect(stripped.includes(Buffer.from([0xff, 0xe1]))).toBe(false);
    expect(stripped[0]).toBe(0xff);
    expect(stripped[1]).toBe(0xd8);
    expect(stripped[stripped.length - 2]).toBe(0xff);
    expect(stripped[stripped.length - 1]).toBe(0xd9);
  });

  it('strips metadata chunks from PNG buffer', () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    // Create dummy tEXt chunk
    const textData = Buffer.from('Author\0OneBridge', 'ascii');
    const chunkHeader = Buffer.alloc(8);
    chunkHeader.writeUInt32BE(textData.length, 0);
    chunkHeader.write('tEXt', 4, 4, 'ascii');
    const textChunk = Buffer.concat([chunkHeader, textData, Buffer.alloc(4)]); // 4 dummy CRC bytes

    // Create IEND chunk
    const iend = Buffer.alloc(12);
    iend.writeUInt32BE(0, 0);
    iend.write('IEND', 4, 4, 'ascii');

    const pngWithMetadata = Buffer.concat([pngHeader, textChunk, iend]);
    expect(pngWithMetadata.includes(Buffer.from('tEXt', 'ascii'))).toBe(true);

    const stripped = stripExifAndMetadata(pngWithMetadata, 'image/png');
    expect(stripped.includes(Buffer.from('tEXt', 'ascii'))).toBe(false);
    expect(stripped.subarray(0, 8)).toEqual(pngHeader);
    expect(stripped.includes(Buffer.from('IEND', 'ascii'))).toBe(true);
  });

  it('detects malware signatures via FakeMalwareScanner', async () => {
    const scanner = new FakeMalwareScanner();
    const cleanResult = await scanner.scan(Buffer.from('Hello world'), 'clean.jpg');
    expect(cleanResult.clean).toBe(true);

    const eicarResult = await scanner.scan(Buffer.from(EICAR_STANDARD_SIGNATURE), 'clean.jpg');
    expect(eicarResult.clean).toBe(false);
    expect(eicarResult.threat).toContain('EICAR');

    const infectedNameResult = await scanner.scan(Buffer.from('data'), 'eicar-test.pdf');
    expect(infectedNameResult.clean).toBe(false);
  });
});
