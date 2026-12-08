import { loadAndValidateEnv } from '../config/env.js';
import { DEV_PASSWORD, SEED_DATA, SEED_STAFF } from './seed.data.js';
import { hashPassword } from '../domain/password.js';
import { KeyService } from '../application/key.service.js';
import { connectMongo, MongoConnectionHandle, redactMongoUri, isLocalMongoUri } from '@onebridge/shared';

export async function seedDevDatabase(customHandle?: MongoConnectionHandle): Promise<{ seeded: boolean; message: string }> {
  const env = loadAndValidateEnv();

  // Refuse to run in production
  if (env.nodeEnv === 'production') {
    throw new Error('Database seeding is strictly forbidden in production!');
  }

  // Refuse non-local MONGODB_URI unless ALLOW_REMOTE_SEED=true
  if (!isLocalMongoUri(env.mongoUri) && !env.allowRemoteSeed) {
    throw new Error(
      `Refusing to seed non-local database "${redactMongoUri(env.mongoUri)}" without ALLOW_REMOTE_SEED=true`
    );
  }

  const handle = customHandle ?? (await connectMongo(env.mongoUri));
  const shouldClose = !customHandle;

  const db = handle._getInternalDb();

  try {
    const keyService = new KeyService(env.encryptionKey);

    // The staff account is added on its own, so a database seeded earlier gets it too.
    const now = new Date().toISOString();
    await db.collection('persons').updateOne(
      { userId: SEED_STAFF.id },
      {
        $setOnInsert: {
          userId: SEED_STAFF.id,
          phone: SEED_STAFF.phone,
          email: SEED_STAFF.email,
          name: SEED_STAFF.name,
          authProviders: ['password'],
          emailVerifiedAt: now,
          passwordHash: await hashPassword(DEV_PASSWORD),
          passwordUpdatedAt: now,
          mfa: { enabled: true, secret: keyService.encrypt(SEED_STAFF.totpSecret) },
          platformRoles: [...SEED_STAFF.platformRoles],
          roles: [],
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );

    // 1. Idempotency Check: check if already seeded
    const seededPersons = await db.collection('persons').countDocuments({
      userId: SEED_DATA.persons.acmeOwner.id,
    });
    if (seededPersons > 0) {
      return {
        seeded: false,
        message: 'Dev database already seeded. Skipping seed execution.',
      };
    }

    console.log('[OneBridge Seed] Seeding fresh dev database with fixed ULID entities...');

    // 2. Tenants: identity no longer writes the organizations collection (it
    // belongs to the organization service, AGENTS.md section 3). The
    // organization service's seedDevOrganizations() creates well-formed
    // records for SEED_DATA.tenants (see scripts/dev.mjs).
    const orgs = Object.values(SEED_DATA.tenants);

    // 3. Seed Persons (with encrypted TOTP secrets for Owner & Admin)
    // One scrypt hash of the development password, shared by every seeded person.
    const devPasswordHash = await hashPassword(DEV_PASSWORD);
    const personDocs = Object.values(SEED_DATA.persons).map((p) => {
      const now = new Date().toISOString();
      return {
        userId: p.id,
        phone: p.phone,
        email: p.email.toLowerCase(),
        name: p.name,
        authProviders: ['otp', 'password'],
        emailVerifiedAt: now,
        passwordHash: devPasswordHash,
        passwordUpdatedAt: now,
        mfa: {
          enabled: p.mfaEnrolled,
          secret: p.totpSecret ? keyService.encrypt(p.totpSecret) : undefined,
        },
        roles: [],
        createdAt: now,
        updatedAt: now,
      };
    });
    await db.collection('persons').insertMany(personDocs);

    // 4. Seed Memberships
    const membershipDocs = Object.values(SEED_DATA.memberships).map((m) => ({
      id: m.id,
      personId: m.personId,
      orgId: m.tenantId,
      tenantId: m.tenantId,
      role: m.role,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
    await db.collection('memberships').insertMany(membershipDocs);

    console.log(
      `[OneBridge Seed] Successfully seeded ${orgs.length} tenants, ${personDocs.length} persons, and ${membershipDocs.length} memberships.`
    );

    return {
      seeded: true,
      message: `Successfully seeded ${orgs.length} tenants, ${personDocs.length} persons, ${membershipDocs.length} memberships`,
    };
  } finally {
    if (shouldClose && handle) {
      await handle.close();
    }
  }
}

if (process.argv[1]?.includes('seed.ts') || process.argv[1]?.includes('seed.js')) {
  seedDevDatabase()
    .then((res) => {
      console.log(res.message);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[OneBridge Seed] Seed failure:', err.message);
      process.exit(1);
    });
}
