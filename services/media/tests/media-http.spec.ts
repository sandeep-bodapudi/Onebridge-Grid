import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { INestApplication } from '@nestjs/common';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {
  connectMongo,
  MongoConnectionHandle,
  InMemoryEventBus,
  RequestAuthenticator,
  AuthenticationError,
} from '@onebridge/shared';
import { createApp } from '../src/app.js';
import { LocalDiskMediaStore } from '../src/domain/media-store.js';
import { FakeMalwareScanner, EICAR_STANDARD_SIGNATURE } from '../src/domain/malware-scanner.js';

const TENANT_A = 'tenant-aaa-0001';
const TENANT_B = 'tenant-bbb-0002';
const PERSON_1 = 'person-111';
const PERSON_2 = 'person-222';
const SERVICE_KEY = 'test-internal-service-key-at-least-32-chars-12345';
const ENCRYPTION_KEY = Buffer.from('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', 'hex');

describe('Media Service HTTP, Security & Storage', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let app: INestApplication;
  let eventBus: InMemoryEventBus;
  let tempDir: string;
  let mediaStore: LocalDiskMediaStore;

  const fakeAuthenticator: RequestAuthenticator = {
    authenticate: async (headers: Record<string, string | string[] | undefined>) => {
      const auth = headers['authorization'];
      const str = Array.isArray(auth) ? auth[0] : auth;
      if (!str || !str.startsWith('Bearer ')) {
        throw new AuthenticationError('Missing bearer token');
      }
      const token = str.replace('Bearer ', '').trim();
      if (token === 'user-1') {
        return {
          personId: PERSON_1,
          tenantId: TENANT_A,
          role: 'member',
          scope: 'all',
          sessionId: 's1',
          membershipId: 'm1',
        };
      }
      if (token === 'user-2') {
        return {
          personId: PERSON_2,
          tenantId: TENANT_B,
          role: 'member',
          scope: 'all',
          sessionId: 's2',
          membershipId: 'm2',
        };
      }
      throw new AuthenticationError('Invalid token');
    },
  };

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
    eventBus = new InMemoryEventBus();
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'onebridge-media-test-'));
    mediaStore = new LocalDiskMediaStore(tempDir);

    app = await createApp({
      envConfig: {
        port: 4012,
        mediaDir: tempDir,
        internalServiceKey: SERVICE_KEY,
        encryptionKey: ENCRYPTION_KEY,
        jwtSecret: 'test-jwt-secret-for-media-service-tests-12345',
        mongoUri: mongod.getUri(),
        publicMediaBase: '/media',
      },
      connectionHandle: handle,
      eventBus,
      requestAuthenticator: fakeAuthenticator,
      mediaStore,
      malwareScanner: new FakeMalwareScanner(),
    });

    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignored
    }
  });

  beforeEach(async () => {
    const db = handle._getInternalDb();
    await db.collection('media_files').deleteMany({});
  });

  it('rejects unauthorized requests without a bearer token', async () => {
    const res = await request(app.getHttpServer()).post('/media');
    expect(res.status).toBe(401);
  });

  it('rejects upload when file is missing', async () => {
    const res = await request(app.getHttpServer())
      .post('/media')
      .set('Authorization', 'Bearer user-1');
    expect(res.status).toBe(400);
  });

  it('uploads valid JPEG, strips EXIF and returns 201', async () => {
    // Construct JPEG with SOI, APP1 EXIF, and EOI
    const soi = Buffer.from([0xff, 0xd8]);
    const exifData = Buffer.from('Exif\0\0gps_data_here', 'latin1');
    const app1Header = Buffer.alloc(4);
    app1Header[0] = 0xff;
    app1Header[1] = 0xe1;
    app1Header.writeUInt16BE(2 + exifData.length, 2);
    const app1 = Buffer.concat([app1Header, exifData]);
    const eoi = Buffer.from([0xff, 0xd9]);
    const jpegBuffer = Buffer.concat([soi, app1, eoi]);

    const res = await request(app.getHttpServer())
      .post('/media')
      .set('Authorization', 'Bearer user-1')
      .field('purpose', 'chat_attachment')
      .attach('file', jpegBuffer, 'camera_photo.jpg');

    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.status).toBe('clean');
    expect(res.body.contentType).toBe('image/jpeg');
    expect(res.body.tenantId).toBe(TENANT_A);
    expect(res.body.uploaderPersonId).toBe(PERSON_1);

    // Verify stored file on disk does NOT contain EXIF APP1
    const storedBuffer = await mediaStore.read(`media/${res.body.id}.jpg`);
    expect(storedBuffer.includes(Buffer.from([0xff, 0xe1]))).toBe(false);
  });

  it('uploads valid PDF file successfully', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.4\n%EOF\n');
    const res = await request(app.getHttpServer())
      .post('/media')
      .set('Authorization', 'Bearer user-1')
      .field('purpose', 'document')
      .attach('file', pdfBuffer, 'catalog.pdf');

    expect(res.status).toBe(201);
    expect(res.body.contentType).toBe('application/pdf');
    expect(res.body.status).toBe('clean');
  });

  it('rejects malware signature with 422 Unprocessable Entity', async () => {
    const malwareBuffer = Buffer.concat([
      Buffer.from('%PDF-1.4\n'),
      Buffer.from(EICAR_STANDARD_SIGNATURE),
    ]);
    const res = await request(app.getHttpServer())
      .post('/media')
      .set('Authorization', 'Bearer user-1')
      .attach('file', malwareBuffer, 'eicar_test.pdf');

    expect(res.status).toBe(422);
    expect(res.body.detail).toContain('Malware signature detected');
  });

  it('generates signed HMAC URL and allows file download with security headers', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.4 sample document');
    const uploadRes = await request(app.getHttpServer())
      .post('/media')
      .set('Authorization', 'Bearer user-1')
      .attach('file', pdfBuffer, 'brochure.pdf');

    const mediaId = uploadRes.body.id;

    // Get signed URL
    const urlRes = await request(app.getHttpServer())
      .get(`/media/${mediaId}/url`)
      .set('Authorization', 'Bearer user-1');

    expect(urlRes.status).toBe(200);
    expect(urlRes.body.url).toContain(`/media/file/${mediaId}?signature=`);
    expect(urlRes.body.expiresAt).toBeDefined();

    // Download using signed URL path
    const downloadPath = urlRes.body.url;
    const downloadRes = await request(app.getHttpServer()).get(downloadPath);

    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers['content-type']).toBe('application/pdf');
    expect(downloadRes.headers['content-security-policy']).toBe("default-src 'none'");
    expect(downloadRes.headers['x-content-type-options']).toBe('nosniff');
    expect(downloadRes.body.toString('utf8')).toBe(pdfBuffer.toString('utf8'));
  });

  it('rejects expired or tampered signatures with 403 Forbidden', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.4 sample document');
    const uploadRes = await request(app.getHttpServer())
      .post('/media')
      .set('Authorization', 'Bearer user-1')
      .attach('file', pdfBuffer, 'contract.pdf');

    const mediaId = uploadRes.body.id;

    // Tampered signature
    const tamperedRes = await request(app.getHttpServer()).get(
      `/media/file/${mediaId}?signature=deadbeef1234&expiresAt=${encodeURIComponent(
        new Date(Date.now() + 60000).toISOString()
      )}`
    );
    expect(tamperedRes.status).toBe(403);

    // Expired timestamp
    const expiredRes = await request(app.getHttpServer()).get(
      `/media/file/${mediaId}?signature=any&expiresAt=${encodeURIComponent(
        new Date(Date.now() - 60000).toISOString()
      )}`
    );
    expect(expiredRes.status).toBe(403);
  });

  it('enforces access control across tenants and respects internal grants', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.4 confidential doc');
    const uploadRes = await request(app.getHttpServer())
      .post('/media')
      .set('Authorization', 'Bearer user-1')
      .attach('file', pdfBuffer, 'confidential.pdf');

    const mediaId = uploadRes.body.id;

    // User 2 (different person, different tenant) tries to get URL -> Forbidden
    const forbiddenRes = await request(app.getHttpServer())
      .get(`/media/${mediaId}/url`)
      .set('Authorization', 'Bearer user-2');

    expect(forbiddenRes.status).toBe(403);

    // Grant access via internal service endpoint
    const grantUnauthorized = await request(app.getHttpServer())
      .post(`/internal/media/${mediaId}/grant`)
      .send({ granteePersonId: PERSON_2 });
    expect(grantUnauthorized.status).toBe(401);

    const grantSuccess = await request(app.getHttpServer())
      .post(`/internal/media/${mediaId}/grant`)
      .set('x-service-key', SERVICE_KEY)
      .send({ granteePersonId: PERSON_2 });
    expect(grantSuccess.status).toBe(200);

    const grantedRes = await request(app.getHttpServer())
      .get(`/media/${mediaId}/url`)
      .set('Authorization', 'Bearer user-2');

    expect(grantedRes.status).toBe(200);
    expect(grantedRes.body.url).toBeDefined();
  });

  it('provides safe link preview endpoint with SSRF rejection', async () => {
    // The preview fetches a URL from our server, so strangers may not use it
    const anonymous = await request(app.getHttpServer()).get('/media/link-preview?url=https://example.com');
    expect(anonymous.status).toBe(401);

    // Missing URL query parameter
    const missingRes = await request(app.getHttpServer()).get('/media/link-preview').set('Authorization', 'Bearer user-2');
    expect(missingRes.status).toBe(400);

    // Private IP SSRF attempt
    const ssrfRes = await request(app.getHttpServer())
      .get('/media/link-preview?url=http://127.0.0.1:8080/admin')
      .set('Authorization', 'Bearer user-2');
    expect(ssrfRes.status).toBe(400);
    expect(ssrfRes.body.detail).toMatch(/SSRF/);
  });

  it('triggers cleanup of expired or blocked media via internal endpoint', async () => {
    // Requires service key
    const unauth = await request(app.getHttpServer()).post('/internal/media/cleanup');
    expect(unauth.status).toBe(401);

    const success = await request(app.getHttpServer())
      .post('/internal/media/cleanup')
      .set('x-service-key', SERVICE_KEY);
    expect(success.status).toBe(200);
    expect(success.body.cleaned).toBeDefined();
  });
});
