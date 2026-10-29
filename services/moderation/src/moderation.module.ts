import { DynamicModule, Module } from '@nestjs/common';
import {
  EventBus,
  InMemoryEventBus,
  MongoConnectionHandle,
  RequestAuthenticator,
  createRequestAuthenticator,
} from '@onebridge/shared';
import { ModerationEnvConfig, loadAndValidateEnv } from './config/env.js';
import { ModerationService } from './application/moderation.service.js';
import { MongoReportRepository } from './infrastructure/mongo-report.repository.js';
import { MongoBlockRepository } from './infrastructure/mongo-block.repository.js';
import { MongoModerationActionRepository } from './infrastructure/mongo-moderation-action.repository.js';
import { MongoAppealRepository } from './infrastructure/mongo-appeal.repository.js';
import { ReportsController, REQUEST_AUTHENTICATOR } from './presentation/reports.controller.js';
import { BlocksController } from './presentation/blocks.controller.js';
import { OpsModerationController } from './presentation/ops-moderation.controller.js';
import { InternalBlocksController, MODERATION_INTERNAL_KEY } from './presentation/internal-blocks.controller.js';

export interface ModerationModuleOptions {
  envConfig?: ModerationEnvConfig;
  connectionHandle?: MongoConnectionHandle;
  eventBus?: EventBus;
  requestAuthenticator?: RequestAuthenticator;
}

@Module({})
export class ModerationModule {
  static register(options: ModerationModuleOptions = {}): DynamicModule {
    const env = options.envConfig || loadAndValidateEnv();

    if (!options.connectionHandle) {
      throw new Error('MongoConnectionHandle is required for ModerationModule');
    }
    const connectionHandle = options.connectionHandle;

    const eventBus = options.eventBus || new InMemoryEventBus();

    const requestAuthenticator =
      options.requestAuthenticator ||
      createRequestAuthenticator({
        identityApiUrl: env.identityApiUrl,
        internalServiceKey: env.internalServiceKey,
        jwtSecret: env.jwtSecret || '',
        nodeEnv: env.nodeEnv,
      });

    const reportRepo = new MongoReportRepository(connectionHandle);
    const blockRepo = new MongoBlockRepository(connectionHandle);
    const actionRepo = new MongoModerationActionRepository(connectionHandle);
    const appealRepo = new MongoAppealRepository(connectionHandle);

    const moderationService = new ModerationService(
      reportRepo,
      blockRepo,
      actionRepo,
      appealRepo,
      eventBus
    );

    return {
      module: ModerationModule,
      controllers: [
        ReportsController,
        BlocksController,
        OpsModerationController,
        InternalBlocksController,
      ],
      providers: [
        {
          provide: MongoReportRepository,
          useValue: reportRepo,
        },
        {
          provide: MongoBlockRepository,
          useValue: blockRepo,
        },
        {
          provide: MongoModerationActionRepository,
          useValue: actionRepo,
        },
        {
          provide: MongoAppealRepository,
          useValue: appealRepo,
        },
        {
          provide: ModerationService,
          useValue: moderationService,
        },
        {
          provide: REQUEST_AUTHENTICATOR,
          useValue: requestAuthenticator,
        },
        {
          provide: MODERATION_INTERNAL_KEY,
          useValue: env.internalServiceKey,
        },
      ],
      exports: [
        ModerationService,
        MongoReportRepository,
        MongoBlockRepository,
        MongoModerationActionRepository,
        MongoAppealRepository,
      ],
    };
  }
}
