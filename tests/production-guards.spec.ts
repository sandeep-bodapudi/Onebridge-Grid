import { describe, it, expect } from 'vitest';
import {
  assertNotFakeInProduction,
  FakeNotifier,
  FakeOtpSender,
  FakePaymentGateway,
  FakeGstVerifier,
  FakeCourier,
  FakeUrlSafetyChecker,
  FakeBotChallenge,
  FakeKeyService,
  FakeEventBus,
  FakePlanLimits,
} from '../packages/shared/src/index.js';
import { ConsoleEmailSender } from '../packages/shared/src/email/console-email-sender.js';
import { SmtpEmailSender } from '../packages/shared/src/email/smtp-email-sender.js';
import { createEmailSender } from '../packages/shared/src/email/create-email-sender.js';
import { loadAndValidateEnv } from '../services/identity/src/config/env.js';
import { seedDevDatabase } from '../services/identity/src/infrastructure/seed.js';

describe('Milestone 9 - Track 2: Production Guard & Fake Adapter Refusal Audit', () => {
  describe('1. assertNotFakeInProduction Guard', () => {
    const fakes: Array<{ name: string; instance: unknown }> = [
      { name: 'Notifier', instance: new FakeNotifier() },
      { name: 'OTP sender', instance: new FakeOtpSender() },
      { name: 'Payment gateway', instance: new FakePaymentGateway() },
      { name: 'GST verifier', instance: new FakeGstVerifier() },
      { name: 'Courier dispatch', instance: new FakeCourier() },
      { name: 'URL safety checker', instance: new FakeUrlSafetyChecker() },
      { name: 'Bot challenge', instance: new FakeBotChallenge() },
      { name: 'Key service', instance: new FakeKeyService() },
      { name: 'Event bus', instance: new FakeEventBus() },
      { name: 'Plan limits', instance: new FakePlanLimits() },
      { name: 'Email sender', instance: new ConsoleEmailSender('development') },
    ];

    it.each(fakes)('strictly refuses $name ($instance.constructor.name) in production', ({ name, instance }) => {
      expect(() => assertNotFakeInProduction(name, instance, 'production')).toThrow(
        /development stand-in that is not allowed in production/
      );
    });

    it.each(fakes)('permits $name in development and test environments', ({ name, instance }) => {
      expect(() => assertNotFakeInProduction(name, instance, 'development')).not.toThrow();
      expect(() => assertNotFakeInProduction(name, instance, 'test')).not.toThrow();
    });

    it('permits production-grade adapters in production environment', () => {
      const realSmtp = new SmtpEmailSender({
        host: 'smtp.mail.onebridge.com',
        port: 587,
        secure: false,
        from: 'no-reply@onebridge.com',
      });
      expect(() => assertNotFakeInProduction('Email sender', realSmtp, 'production')).not.toThrow();

      class ProductionRazorpayGateway {}
      expect(() =>
        assertNotFakeInProduction('Payment gateway', new ProductionRazorpayGateway(), 'production')
      ).not.toThrow();
    });
  });

  describe('2. Email Provider Configuration Guard', () => {
    it('throws when EMAIL_PROVIDER=console under NODE_ENV=production', () => {
      expect(() => createEmailSender({ EMAIL_PROVIDER: 'console' }, 'production')).toThrow(
        /EMAIL_PROVIDER=console is not allowed in production/
      );
    });

    it('requires SMTP_HOST and EMAIL_FROM when EMAIL_PROVIDER=smtp in production', () => {
      expect(() => createEmailSender({ EMAIL_PROVIDER: 'smtp', SMTP_HOST: '' }, 'production')).toThrow(
        /SMTP_HOST is required/
      );

      expect(() =>
        createEmailSender({ EMAIL_PROVIDER: 'smtp', SMTP_HOST: 'smtp.sendgrid.net', EMAIL_FROM: '' }, 'production')
      ).toThrow(/EMAIL_FROM is required/);
    });

    it('successfully instantiates SmtpEmailSender in production with valid config', () => {
      const sender = createEmailSender(
        {
          EMAIL_PROVIDER: 'smtp',
          SMTP_HOST: 'smtp.sendgrid.net',
          EMAIL_FROM: 'accounts@onebridge.com',
          SMTP_PORT: '587',
        },
        'production'
      );
      expect(sender).toBeInstanceOf(SmtpEmailSender);
    });
  });

  describe('3. Service Environment Configuration Invariants (Identity)', () => {
    it('refuses to start in production if ENABLE_FAKE_OTP is true', () => {
      expect(() =>
        loadAndValidateEnv({
          NODE_ENV: 'production',
          MONGODB_URI: 'mongodb+srv://prod.mongodb.net/prod',
          JWT_SECRET: 'x'.repeat(40),
          INTERNAL_SERVICE_KEY: 'y'.repeat(40),
          ENCRYPTION_KEY: 'z'.repeat(64),
          ENABLE_FAKE_OTP: 'true',
        })
      ).toThrow(/ENABLE_FAKE_OTP is strictly prohibited in production/);
    });

    it('refuses to start in production if ENABLE_FAKE_OAUTH is true', () => {
      expect(() =>
        loadAndValidateEnv({
          NODE_ENV: 'production',
          MONGODB_URI: 'mongodb+srv://prod.mongodb.net/prod',
          JWT_SECRET: 'x'.repeat(40),
          INTERNAL_SERVICE_KEY: 'y'.repeat(40),
          ENCRYPTION_KEY: 'z'.repeat(64),
          ENABLE_FAKE_OAUTH: 'true',
        })
      ).toThrow(/ENABLE_FAKE_OAUTH is strictly prohibited in production/);
    });

    it('treats unset NODE_ENV strictly as production and rejects fake adapters', () => {
      expect(() =>
        loadAndValidateEnv({
          NODE_ENV: undefined,
          MONGODB_URI: 'mongodb+srv://prod.mongodb.net/prod',
          JWT_SECRET: 'x'.repeat(40),
          INTERNAL_SERVICE_KEY: 'y'.repeat(40),
          ENCRYPTION_KEY: 'z'.repeat(64),
          ENABLE_FAKE_OTP: 'true',
        })
      ).toThrow(/ENABLE_FAKE_OTP is strictly prohibited in production/);
    });

    it('refuses placeholder or short JWT_SECRET in production', () => {
      expect(() =>
        loadAndValidateEnv({
          NODE_ENV: 'production',
          MONGODB_URI: 'mongodb+srv://prod.mongodb.net/prod',
          JWT_SECRET: 'development_jwt_secret_change_in_production_min_32_bytes',
          INTERNAL_SERVICE_KEY: 'y'.repeat(40),
          ENCRYPTION_KEY: 'z'.repeat(64),
        })
      ).toThrow(/JWT_SECRET cannot use known development/);

      expect(() =>
        loadAndValidateEnv({
          NODE_ENV: 'production',
          MONGODB_URI: 'mongodb+srv://prod.mongodb.net/prod',
          JWT_SECRET: 'short_key',
          INTERNAL_SERVICE_KEY: 'y'.repeat(40),
          ENCRYPTION_KEY: 'z'.repeat(64),
        })
      ).toThrow(/at least 32 characters in production/);
    });
  });

  describe('4. Database Seeding Production Refusal (AGENTS.md Section 4)', () => {
    it('seedDevDatabase strictly aborts execution when NODE_ENV is production', async () => {
      process.env.NODE_ENV = 'production';
      process.env.MONGODB_URI = 'mongodb+srv://prod.mongodb.net/prod';
      process.env.JWT_SECRET = 'x'.repeat(40);
      process.env.INTERNAL_SERVICE_KEY = 'y'.repeat(40);
      process.env.ENCRYPTION_KEY = 'a'.repeat(64);
      process.env.GOOGLE_CLIENT_ID = 'google-client-id-sample-prod';
      try {
        await expect(seedDevDatabase()).rejects.toThrow(
          /Database seeding is strictly forbidden in production/
        );
      } finally {
        process.env.NODE_ENV = 'test';
        delete process.env.MONGODB_URI;
        delete process.env.GOOGLE_CLIENT_ID;
      }
    });
  });
});
