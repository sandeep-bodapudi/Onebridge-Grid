import {
  DynamicModule,
  Global,
  Inject,
  Module,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import {
  EmailSender,
  EventBus,
  InMemoryEventBus,
  MongoConnectionHandle,
  RequestAuthenticator,
  SubscribableEventBus,
  createEmailSender,
  createRequestAuthenticator,
} from '@onebridge/shared';
import { NotificationsEnvConfig, loadAndValidateEnv } from './config/env.js';
import { NotificationsService } from './application/notifications.service.js';
import { NotificationEventSubscriber } from './application/notification-event-subscriber.js';
import {
  MongoDeliveryLogRepository,
  MongoNotificationPreferencesRepository,
  MongoNotificationRepository,
} from './infrastructure/mongo-notification.repository.js';
import {
  ContactLookup,
  FakeContactLookup,
  HttpContactLookup,
} from './infrastructure/identity-contact.client.js';
import {
  MessagingClient,
  FakeMessagingClient,
  HttpMessagingClient,
} from './infrastructure/messaging.client.js';
import {
  FakePushNotifier,
  FakeSmsNotifier,
  FakeWhatsAppNotifier,
  PushNotifier,
  SmsNotifier,
  WhatsAppNotifier,
} from './domain/channels.js';
import { Msg91SmsNotifier } from './infrastructure/msg91-sms.notifier.js';
import { HttpLeadLookup, FakeLeadLookup, LeadLookup, HttpAdminLookup, FakeAdminLookup, AdminLookup } from './infrastructure/cards-lead.client.js';
import { WhatsAppBusinessNotifier } from './infrastructure/whatsapp-business.notifier.js';
import { WebPushNotifier } from './infrastructure/web-push.notifier.js';
import {
  NotificationsController,
  REQUEST_AUTHENTICATOR,
} from './presentation/notifications.controller.js';
import { PreferencesController } from './presentation/preferences.controller.js';
import { InternalNotificationsController } from './presentation/internal-notifications.controller.js';
import { OpsNotificationsController } from './presentation/ops-notifications.controller.js';
import { ServiceKeyGuard } from './presentation/guards/service-key.guard.js';

export interface NotificationsModuleOptions {
  envConfig?: NotificationsEnvConfig;
  connectionHandle?: MongoConnectionHandle;
  eventBus?: EventBus;
  requestAuthenticator?: RequestAuthenticator;
  contactLookup?: ContactLookup;
  emailSender?: EmailSender;
  smsNotifier?: SmsNotifier;
  whatsAppNotifier?: WhatsAppNotifier;
  leadLookup?: LeadLookup;
  adminLookup?: AdminLookup;
  pushNotifier?: PushNotifier;
  messagingClient?: MessagingClient;
}

const REPOS = [
  MongoNotificationRepository,
  MongoNotificationPreferencesRepository,
  MongoDeliveryLogRepository,
];

@Global()
@Module({})
export class NotificationsModule implements OnModuleInit {
  constructor(
    @Optional() private readonly subscriber?: NotificationEventSubscriber,
    @Optional() @Inject('EVENT_BUS') private readonly eventBus?: EventBus,
    @Optional() @Inject('REPOS') private readonly repos?: Array<{ createIndexes(): Promise<void> }>
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      for (const repo of this.repos ?? []) await repo.createIndexes();
    } catch (err) {
      console.error('[NotificationsModule] Failed to ensure indexes:', err);
    }

    const bus = this.eventBus as unknown as SubscribableEventBus | undefined;
    if (this.subscriber && bus && typeof bus.subscribe === 'function') {
      this.subscriber.register(bus);
    }
  }

  static register(options: NotificationsModuleOptions = {}): DynamicModule {
    const config = options.envConfig || loadAndValidateEnv();
    const handle = () => {
      if (!options.connectionHandle) throw new Error('connectionHandle is required for NotificationsModule');
      return options.connectionHandle;
    };

    const emailSender =
      options.emailSender || createEmailSender(config.emailEnv ?? {}, config.nodeEnv);
    const production = config.nodeEnv === 'production';
    // A new lead reaches its person on WhatsApp, so the live site does not start without it.
    if (production && !options.whatsAppNotifier) {
      const missing = ['WHATSAPP_AUTH_KEY', 'WHATSAPP_INTEGRATED_NUMBER'].filter((key) => !process.env[key]?.trim());
      if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
    }
    // SMS and push are optional. Without their keys the channel is off and reported as off, never faked.
    const offChannels: Array<'sms' | 'push'> = [];
    if (production && !options.smsNotifier && !process.env.MSG91_AUTH_KEY) offChannels.push('sms');
    if (production && !options.pushNotifier && !(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)) offChannels.push('push');

    const smsNotifier = options.smsNotifier || (production ? new Msg91SmsNotifier() : new FakeSmsNotifier());
    const whatsAppNotifier = options.whatsAppNotifier || (production ? new WhatsAppBusinessNotifier() : new FakeWhatsAppNotifier());
    const pushNotifier = options.pushNotifier || (production ? new WebPushNotifier() : new FakePushNotifier());
    const contactLookup =
      options.contactLookup ||
      (config.nodeEnv === 'test'
        ? new FakeContactLookup()
        : new HttpContactLookup(config.identityApiUrl, config.internalServiceKey));
    const messagingClient =
      options.messagingClient ||
      (config.nodeEnv === 'test'
        ? new FakeMessagingClient()
        : new HttpMessagingClient(config.messagingApiUrl || 'http://localhost:4007', config.internalServiceKey));

    const leadLookup =
      options.leadLookup ||
      (config.nodeEnv === 'test'
        ? new FakeLeadLookup()
        : new HttpLeadLookup(config.cardsApiUrl || 'http://localhost:4003', config.internalServiceKey));

    const adminLookup =
      options.adminLookup ||
      (config.nodeEnv === 'test' ? new FakeAdminLookup() : new HttpAdminLookup(config.identityApiUrl, config.internalServiceKey));

    return {
      module: NotificationsModule,
      controllers: [
        NotificationsController,
        PreferencesController,
        InternalNotificationsController,
        OpsNotificationsController,
      ],
      providers: [
        { provide: 'NOTIFICATIONS_ENV_CONFIG', useValue: config },
        { provide: 'INTERNAL_SERVICE_KEY', useValue: config.internalServiceKey },
        { provide: 'EVENT_BUS', useValue: options.eventBus || new InMemoryEventBus() },
        ...REPOS.map((Repo) => ({ provide: Repo, useFactory: () => new Repo(handle()) })),
        {
          provide: 'REPOS',
          useFactory: (...repos: Array<{ createIndexes(): Promise<void> }>) => repos,
          inject: REPOS,
        },
        { provide: 'CONTACT_LOOKUP', useValue: contactLookup },
        { provide: 'MESSAGING_CLIENT', useValue: messagingClient },
        { provide: 'EMAIL_SENDER', useValue: emailSender },
        { provide: 'SMS_NOTIFIER', useValue: smsNotifier },
        { provide: 'WHATSAPP_NOTIFIER', useValue: whatsAppNotifier },
        { provide: 'PUSH_NOTIFIER', useValue: pushNotifier },
        {
          provide: NotificationsService,
          useFactory: (
            notifRepo: MongoNotificationRepository,
            prefsRepo: MongoNotificationPreferencesRepository,
            logsRepo: MongoDeliveryLogRepository
          ) =>
            new NotificationsService(
              notifRepo,
              prefsRepo,
              logsRepo,
              contactLookup,
              emailSender,
              smsNotifier,
              whatsAppNotifier,
              pushNotifier,
              config.appUrl,
              new Set(offChannels)
            ),
          inject: [
            MongoNotificationRepository,
            MongoNotificationPreferencesRepository,
            MongoDeliveryLogRepository,
          ],
        },
        {
          provide: NotificationEventSubscriber,
          useFactory: (service: NotificationsService) =>
            new NotificationEventSubscriber(service, undefined, messagingClient, undefined, leadLookup, adminLookup),
          inject: [NotificationsService],
        },
        {
          provide: REQUEST_AUTHENTICATOR,
          useValue:
            options.requestAuthenticator ||
            createRequestAuthenticator({
              nodeEnv: config.nodeEnv,
              jwtSecret: config.jwtSecret || '',
              identityApiUrl: config.identityApiUrl,
              internalServiceKey: config.internalServiceKey,
            }),
        },
        ServiceKeyGuard,
      ],
      exports: [NotificationsService, NotificationEventSubscriber],
    };
  }
}
