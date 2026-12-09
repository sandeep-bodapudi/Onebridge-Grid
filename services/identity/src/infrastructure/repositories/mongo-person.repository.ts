import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import { AuthProvider, Person } from '../../domain/person.js';
import { KeyService } from '../../application/key.service.js';
import { IPersonRepository } from '../../application/auth.service.js';

interface MongoPersonDoc {
  userId: string;
  phone?: string;
  email?: string;
  name?: string;
  authProviders?: string[];
  mfa?: {
    enabled: boolean;
    secret?: string; // Encrypted at rest via KeyService
  };
  roles?: { tenantId: string; role: 'Owner' | 'Admin' | 'Member'; plan: string }[];
  /** OneBridge staff only. */
  platformRoles?: Person['platformRoles'];
  emailVerifiedAt?: string;
  passwordHash?: string;
  passwordUpdatedAt?: string;
  googleSub?: string;
  language?: 'en' | 'hi';
  theme?: 'light' | 'dark' | 'device';
  createdAt: string;
  updatedAt: string;
}

/** D-AUTH-EMAIL: emails are stored lowercased and trimmed, so lookups are exact. */
export function normaliseStoredEmail(email?: string): string | undefined {
  const v = email?.trim().toLowerCase();
  return v || undefined;
}

export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class MongoPersonRepository implements IPersonRepository {
  private repo: GlobalRepository<MongoPersonDoc>;

  constructor(
    dbOrHandle: MongoConnectionHandle | unknown,
    private keyService: KeyService
  ) {
    this.repo = new GlobalRepository<MongoPersonDoc>(dbOrHandle as MongoConnectionHandle, 'persons');
  }

  async ensureIndexes(): Promise<void> {
    await this.repo.createIndex({ phone: 1 }, { unique: true, sparse: true });
    await this.repo.createIndex({ email: 1 }, { unique: true, sparse: true });
    await this.repo.createIndex({ googleSub: 1 }, { unique: true, sparse: true });
  }

  private toDomain(doc: MongoPersonDoc): Person {
    const person: Person = {
      userId: doc.userId,
      phone: doc.phone,
      email: doc.email,
      name: doc.name,
      authProviders: (doc.authProviders as AuthProvider[]) || [],
      mfa: {
        enabled: doc.mfa?.enabled || false,
        secret: doc.mfa?.secret ? this.keyService.decrypt(doc.mfa.secret) : undefined,
      },
      roles: doc.roles || [],
      platformRoles: doc.platformRoles,
      emailVerifiedAt: doc.emailVerifiedAt,
      passwordHash: doc.passwordHash,
      passwordUpdatedAt: doc.passwordUpdatedAt,
      googleSub: doc.googleSub,
      language: doc.language,
      theme: doc.theme,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
    return person;
  }

  private toDoc(person: Person): MongoPersonDoc {
    const doc: MongoPersonDoc = {
      userId: person.userId,
      phone: person.phone,
      email: normaliseStoredEmail(person.email),
      name: person.name,
      authProviders: person.authProviders,
      mfa: {
        enabled: person.mfa?.enabled || false,
        secret: person.mfa?.secret ? this.keyService.encrypt(person.mfa.secret) : undefined,
      },
      roles: person.roles,
      platformRoles: person.platformRoles,
      emailVerifiedAt: person.emailVerifiedAt,
      passwordHash: person.passwordHash,
      passwordUpdatedAt: person.passwordUpdatedAt,
      googleSub: person.googleSub,
      language: person.language,
      theme: person.theme,
      createdAt: person.createdAt,
      updatedAt: person.updatedAt,
    };
    // The driver stores undefined as null, and null counts for the sparse
    // unique indexes: a second phone-only person would collide on email: null.
    for (const key of ['phone', 'email', 'name', 'emailVerifiedAt', 'passwordHash', 'passwordUpdatedAt', 'googleSub', 'language', 'theme', 'platformRoles'] as const) {
      if (doc[key] === undefined || doc[key] === null) delete doc[key];
    }
    return doc;
  }

  async create(person: Omit<Person, 'createdAt' | 'updatedAt'>): Promise<Person> {
    const now = new Date().toISOString();
    const fullPerson: Person = {
      ...person,
      createdAt: now,
      updatedAt: now,
    };
    const doc = this.toDoc(fullPerson);
    await this.repo.insertOne(doc);
    return fullPerson;
  }

  async createPerson(personData: Omit<Person, 'userId' | 'createdAt' | 'updatedAt'>, idGenerator?: () => string): Promise<Person> {
    const userId = idGenerator ? idGenerator() : `usr_${Math.random().toString(36).substring(2, 9)}`;
    return this.create({ ...personData, userId });
  }

  async findById(userId: string): Promise<Person | undefined> {
    const doc = await this.repo.findOne({ userId });
    return doc ? this.toDomain(doc) : undefined;
  }

  async findByPhone(phone: string): Promise<Person | undefined> {
    const doc = await this.repo.findOne({ phone });
    return doc ? this.toDomain(doc) : undefined;
  }

  async findByEmail(email: string): Promise<Person | undefined> {
    const escaped = escapeRegExp(email);
    const doc = await this.repo.findOne({ email: new RegExp(`^${escaped}$`, 'i') });
    return doc ? this.toDomain(doc) : undefined;
  }

  async findByGoogleSub(googleSub: string): Promise<Person | undefined> {
    const doc = await this.repo.findOne({ googleSub });
    return doc ? this.toDomain(doc) : undefined;
  }

  async update(person: Person): Promise<void> {
    person.updatedAt = new Date().toISOString();
    const doc = this.toDoc(person);
    await this.repo.replaceOne({ userId: person.userId }, doc, { upsert: true });
  }
}
