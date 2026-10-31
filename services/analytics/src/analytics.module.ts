import {
  Module,
  DynamicModule,
  Global,
  OnModuleInit,
  Inject,
  Optional,
} from '@nestjs/common';
import {
  MongoConnectionHandle,
  PublishableEventBus,
  InMemoryEventBus,
  RequestAuthenticator,
  createRequestAuthenticator,
  resolveServiceJwtSecret,
} from '@onebridge/shared';
import { AnalyticsEnvConfig, loadAndValidateEnv } from './config/env.js';
import { AnalyticsStore } from './domain/analytics-store.interface.js';
import { MongoAnalyticsStore } from './infrastructure/mongo-analytics-store.js';
import { AnalyticsIngestionService } from './application/analytics-ingestion.service.js';
import { AnalyticsIngestionController } from './presentation/analytics-ingestion.controller.js';
import {
  TenantAuthGuard,
  REQUEST_AUTHENTICATOR,
} from './presentation/guards/tenant-auth.guard.js';

export const ANALYTICS_STORE = 'ANALYTICS_STORE';

export interface AnalyticsModuleOptions {
  envConfig?: AnalyticsEnvConfig;
  connectionHandle?: MongoConnectionHandle;
  analyticsStore?: AnalyticsStore;
  eventBus?: PublishableEventBus;
  requestAuthenticator?: RequestAuthenticator;
}

@Global()
@Module({})
export class AnalyticsModule implements OnModuleInit {
  constructor(
    @Optional()
    @Inject(ANALYTICS_STORE)
    private readonly store?: AnalyticsStore
  ) {}

  async onModuleInit(): Promise<void> {
    if (this.store instanceof MongoAnalyticsStore) {
      try {
        await this.store.createIndexes();
      } catch (err) {
        console.error('[AnalyticsModule] Failed to ensure indexes:', err);
      }
    }
  }

  static register(options: AnalyticsModuleOptions = {}): DynamicModule {
    return this.forRoot(options);
  }

  static forRoot(options: AnalyticsModuleOptions = {}): DynamicModule {
    const config = options.envConfig || loadAndValidateEnv();

    const envProvider = {
      provide: 'ANALYTICS_ENV_CONFIG',
      useValue: config,
    };

    const eventBusProvider = {
      provide: 'EVENT_BUS',
      useValue: options.eventBus || new InMemoryEventBus(),
    };

    const storeProvider = {
      provide: ANALYTICS_STORE,
      useFactory: () => {
        if (options.analyticsStore) return options.analyticsStore;
        if (!options.connectionHandle) {
          throw new Error('MongoConnectionHandle is required for MongoAnalyticsStore');
        }
        return new MongoAnalyticsStore(options.connectionHandle);
      },
    };

    const ingestionServiceProvider = {
      provide: AnalyticsIngestionService,
      useFactory: (store: AnalyticsStore, bus: PublishableEventBus) => {
        return new AnalyticsIngestionService(store, config.analyticsSalt, bus);
      },
      inject: [ANALYTICS_STORE, 'EVENT_BUS'],
    };

    const requestAuthenticatorProvider = {
      provide: REQUEST_AUTHENTICATOR,
      useValue:
        options.requestAuthenticator ||
        createRequestAuthenticator({
          nodeEnv: config.nodeEnv,
          jwtSecret:
            config.jwtSecret || resolveServiceJwtSecret(config.nodeEnv, undefined),
          identityApiUrl: config.identityApiUrl,
          internalServiceKey: config.internalServiceKey,
        }),
    };

    return {
      module: AnalyticsModule,
      controllers: [AnalyticsIngestionController],
      providers: [
        envProvider,
        eventBusProvider,
        storeProvider,
        ingestionServiceProvider,
        requestAuthenticatorProvider,
        TenantAuthGuard,
      ],
      exports: [
        ANALYTICS_STORE,
        AnalyticsIngestionService,
        TenantAuthGuard,
        REQUEST_AUTHENTICATOR,
        'EVENT_BUS',
      ],
    };
  }
}
