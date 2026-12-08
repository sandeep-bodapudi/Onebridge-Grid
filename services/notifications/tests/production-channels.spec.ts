import { describe, it, expect, vi, afterEach } from 'vitest';
import type { FactoryProvider } from '@nestjs/common';
import { NotificationsModule } from '../src/notifications.module.js';
import { NotificationsService } from '../src/application/notifications.service.js';

const envConfig = {
  nodeEnv: 'production',
  port: 0,
  appUrl: 'https://example.com',
  mongoUri: 'mongodb://unused',
  identityApiUrl: 'http://127.0.0.1:1',
  internalServiceKey: 'k'.repeat(40),
  jwtSecret: 'j'.repeat(48),
  emailEnv: { EMAIL_PROVIDER: 'smtp', SMTP_HOST: 'smtp.example.com', EMAIL_FROM: 'no-reply@example.com' },
};

function service(): NotificationsService {
  const { providers = [] } = NotificationsModule.register({ envConfig });
  const provider = providers.find((p) => (p as FactoryProvider).provide === NotificationsService) as FactoryProvider;
  return provider.useFactory(undefined, undefined, undefined) as NotificationsService;
}

describe('message channels in production', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('refuses to start without WhatsApp, naming the settings', () => {
    vi.stubEnv('WHATSAPP_AUTH_KEY', '');
    vi.stubEnv('WHATSAPP_INTEGRATED_NUMBER', '');
    expect(() => NotificationsModule.register({ envConfig })).toThrow('WHATSAPP_AUTH_KEY, WHATSAPP_INTEGRATED_NUMBER');
  });

  it('switches SMS and push off, not to a fake, when their keys are missing', () => {
    vi.stubEnv('WHATSAPP_AUTH_KEY', 'test-only');
    vi.stubEnv('WHATSAPP_INTEGRATED_NUMBER', '910000000000');
    vi.stubEnv('MSG91_AUTH_KEY', '');
    vi.stubEnv('VAPID_PUBLIC_KEY', '');
    expect(service().getOffChannels()).toEqual(['sms', 'push']);
  });
});
