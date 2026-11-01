import { DynamicModule, Global, Inject, Module, OnModuleInit, Optional } from '@nestjs/common';
import {
  createRequestAuthenticator,
  EventBus,
  InMemoryEventBus,
  MongoConnectionHandle,
  RequestAuthenticator,
} from '@onebridge/shared';
import { loadAndValidateEnv, RequirementsEnvConfig } from './config/env.js';
import { RequirementsService } from './application/requirements.service.js';
import { MatchingService } from './application/matching.service.js';
import {
  MongoRequirementRepository,
  MongoRequirementMatchRepository,
} from './infrastructure/requirement.repository.js';
import { MongoRequirementResponseRepository } from './infrastructure/quote-response.repository.js';
import { HttpSearchClient, SearchClient } from './infrastructure/search-client.js';
import { HttpMessagingClient, MessagingClient } from './infrastructure/messaging-client.js';
import { RequirementsController, REQUEST_AUTHENTICATOR } from './presentation/requirements.controller.js';

export interface RequirementsModuleOptions {
  envConfig?: RequirementsEnvConfig;
  connectionHandle?: MongoConnectionHandle;
  eventBus?: EventBus;
  requestAuthenticator?: RequestAuthenticator;
  searchClient?: SearchClient;
  messagingClient?: MessagingClient;
}

@Global()
@Module({})
export class RequirementsModule implements OnModuleInit {
  constructor(
    @Optional() private readonly reqRepo?: MongoRequirementRepository,
    @Optional() private readonly matchRepo?: MongoRequirementMatchRepository,
    @Optional() private readonly respRepo?: MongoRequirementResponseRepository,
    @Optional() private readonly reqService?: RequirementsService,
    @Optional() private readonly matchingService?: MatchingService,
    @Optional() @Inject('EVENT_BUS') private readonly eventBus?: EventBus
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await Promise.all([
        this.reqRepo?.createIndexes(),
        this.matchRepo?.createIndexes(),
        this.respRepo?.createIndexes(),
      ]);
    } catch (err) {
      console.error('[RequirementsModule] Failed to ensure indexes:', err);
    }
  }

  static register(options: RequirementsModuleOptions = {}): DynamicModule {
    const config = options.envConfig || loadAndValidateEnv();
    const handle = () => {
      if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for requirements service');
      return options.connectionHandle;
    };
    return {
      module: RequirementsModule,
      controllers: [RequirementsController],
      providers: [
        { provide: 'REQUIREMENTS_ENV_CONFIG', useValue: config },
        { provide: 'EVENT_BUS', useValue: options.eventBus || new InMemoryEventBus() },
        { provide: MongoRequirementRepository, useFactory: () => new MongoRequirementRepository(handle()) },
        { provide: MongoRequirementMatchRepository, useFactory: () => new MongoRequirementMatchRepository(handle()) },
        { provide: MongoRequirementResponseRepository, useFactory: () => new MongoRequirementResponseRepository(handle()) },
        {
          provide: 'SEARCH_CLIENT',
          useValue: options.searchClient || new HttpSearchClient(config.searchApiUrl, config.internalServiceKey),
        },
        {
          provide: 'MESSAGING_CLIENT',
          useValue: options.messagingClient || new HttpMessagingClient(config.messagingApiUrl, config.internalServiceKey),
        },
        {
          provide: MatchingService,
          useFactory: (
            matchRepo: MongoRequirementMatchRepository,
            searchClient: SearchClient,
            bus: EventBus
          ) => new MatchingService(matchRepo, searchClient, bus),
          inject: [MongoRequirementMatchRepository, 'SEARCH_CLIENT', 'EVENT_BUS'],
        },
        {
          provide: RequirementsService,
          useFactory: (
            reqRepo: MongoRequirementRepository,
            matchRepo: MongoRequirementMatchRepository,
            respRepo: MongoRequirementResponseRepository,
            matchingService: MatchingService,
            messagingClient: MessagingClient,
            bus: EventBus
          ) => new RequirementsService(reqRepo, matchRepo, respRepo, matchingService, messagingClient, bus),
          inject: [
            MongoRequirementRepository,
            MongoRequirementMatchRepository,
            MongoRequirementResponseRepository,
            MatchingService,
            'MESSAGING_CLIENT',
            'EVENT_BUS',
          ],
        },
        {
          provide: REQUEST_AUTHENTICATOR,
          useValue:
            options.requestAuthenticator ||
            createRequestAuthenticator({
              nodeEnv: config.nodeEnv,
              jwtSecret: config.jwtSecret,
              identityApiUrl: config.identityApiUrl,
              internalServiceKey: config.internalServiceKey,
            }),
        },
      ],
      exports: [RequirementsService, MatchingService],
    };
  }
}
