import { DynamicModule, Module } from '@nestjs/common';
import {
  EventBus,
  InMemoryEventBus,
  MongoConnectionHandle,
  RequestAuthenticator,
  createRequestAuthenticator,
} from '@onebridge/shared';
import { CallsEnvConfig, loadAndValidateEnv } from './config/env.js';
import { CallsService } from './application/calls.service.js';
import { MongoCallRequestRepository } from './infrastructure/mongo-call-request.repository.js';
import {
  EnquiryRoutingClient,
  HttpEnquiryRoutingClient,
} from './infrastructure/cards-routing.client.js';
import {
  CallsController,
  REQUEST_AUTHENTICATOR,
} from './presentation/calls.controller.js';
import {
  InternalCallsController,
  CALLS_INTERNAL_KEY,
} from './presentation/internal-calls.controller.js';

export interface CallsModuleOptions {
  envConfig?: CallsEnvConfig;
  connectionHandle?: MongoConnectionHandle;
  eventBus?: EventBus;
  requestAuthenticator?: RequestAuthenticator;
  routingClient?: EnquiryRoutingClient;
  encryptionKey?: Buffer;
}

@Module({})
export class CallsModule {
  static register(options: CallsModuleOptions = {}): DynamicModule {
    const env = options.envConfig || loadAndValidateEnv();

    if (!options.connectionHandle) {
      throw new Error('MongoConnectionHandle is required for CallsModule');
    }
    const connectionHandle = options.connectionHandle;

    const eventBus = options.eventBus || new InMemoryEventBus();

    const routingClient =
      options.routingClient ||
      new HttpEnquiryRoutingClient(env.cardsApiUrl, env.internalServiceKey);

    const requestAuthenticator =
      options.requestAuthenticator ||
      createRequestAuthenticator({
        identityApiUrl: env.identityApiUrl,
        internalServiceKey: env.internalServiceKey,
        jwtSecret: env.jwtSecret || '',
        nodeEnv: env.nodeEnv,
      });

    const encryptionKey =
      options.encryptionKey || Buffer.from(env.encryptionKey, 'hex');

    const callRepository = new MongoCallRequestRepository(connectionHandle);

    const callsService = new CallsService(
      callRepository,
      routingClient,
      eventBus,
      encryptionKey
    );

    return {
      module: CallsModule,
      controllers: [CallsController, InternalCallsController],
      providers: [
        {
          provide: MongoCallRequestRepository,
          useValue: callRepository,
        },
        {
          provide: CallsService,
          useValue: callsService,
        },
        {
          provide: REQUEST_AUTHENTICATOR,
          useValue: requestAuthenticator,
        },
        {
          provide: CALLS_INTERNAL_KEY,
          useValue: env.internalServiceKey,
        },
      ],
      exports: [CallsService, MongoCallRequestRepository],
    };
  }
}
