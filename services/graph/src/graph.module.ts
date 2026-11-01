import { DynamicModule, Global, Inject, Module, OnModuleInit, Optional } from '@nestjs/common';
import {
  createRequestAuthenticator,
  EventBus,
  InMemoryEventBus,
  MongoConnectionHandle,
  RequestAuthenticator,
} from '@onebridge/shared';
import { loadAndValidateEnv, GraphEnvConfig } from './config/env.js';
import { RelationshipService } from './application/relationship.service.js';
import { EndorsementService } from './application/endorsement.service.js';
import { MongoRelationshipRepository } from './infrastructure/relationship.repository.js';
import { MongoEndorsementRepository } from './infrastructure/endorsement.repository.js';
import { HttpIdentityClient, IdentityClient } from './infrastructure/identity-client.js';
import { GraphController, REQUEST_AUTHENTICATOR } from './presentation/graph.controller.js';

export interface GraphModuleOptions {
  envConfig?: GraphEnvConfig;
  connectionHandle?: MongoConnectionHandle;
  eventBus?: EventBus;
  requestAuthenticator?: RequestAuthenticator;
  identityClient?: IdentityClient;
}

@Global()
@Module({})
export class GraphModule implements OnModuleInit {
  constructor(
    @Optional() private readonly relRepo?: MongoRelationshipRepository,
    @Optional() private readonly endRepo?: MongoEndorsementRepository,
    @Optional() private readonly relService?: RelationshipService,
    @Optional() private readonly endService?: EndorsementService,
    @Optional() @Inject('EVENT_BUS') private readonly eventBus?: EventBus
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await Promise.all([
        this.relRepo?.createIndexes(),
        this.endRepo?.createIndexes(),
      ]);
    } catch (err) {
      console.error('[GraphModule] Failed to ensure indexes:', err);
    }
  }

  static register(options: GraphModuleOptions = {}): DynamicModule {
    const config = options.envConfig || loadAndValidateEnv();
    const handle = () => {
      if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for graph service');
      return options.connectionHandle;
    };
    return {
      module: GraphModule,
      controllers: [GraphController],
      providers: [
        { provide: 'GRAPH_ENV_CONFIG', useValue: config },
        { provide: 'EVENT_BUS', useValue: options.eventBus || new InMemoryEventBus() },
        { provide: MongoRelationshipRepository, useFactory: () => new MongoRelationshipRepository(handle()) },
        { provide: MongoEndorsementRepository, useFactory: () => new MongoEndorsementRepository(handle()) },
        {
          provide: 'IDENTITY_CLIENT',
          useValue:
            options.identityClient ||
            new HttpIdentityClient(config.identityApiUrl, config.organizationApiUrl, config.internalServiceKey),
        },
        {
          provide: RelationshipService,
          useFactory: (
            relRepo: MongoRelationshipRepository,
            identityClient: IdentityClient,
            bus: EventBus
          ) => new RelationshipService(relRepo, identityClient, bus),
          inject: [MongoRelationshipRepository, 'IDENTITY_CLIENT', 'EVENT_BUS'],
        },
        {
          provide: EndorsementService,
          useFactory: (
            endRepo: MongoEndorsementRepository,
            relRepo: MongoRelationshipRepository,
            identityClient: IdentityClient,
            bus: EventBus
          ) => new EndorsementService(endRepo, relRepo, identityClient, bus),
          inject: [MongoEndorsementRepository, MongoRelationshipRepository, 'IDENTITY_CLIENT', 'EVENT_BUS'],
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
      exports: [RelationshipService, EndorsementService],
    };
  }
}
