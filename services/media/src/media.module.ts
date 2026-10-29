import { DynamicModule, Global, Module } from '@nestjs/common';
import {
  EventBus,
  InMemoryEventBus,
  MongoConnectionHandle,
  RequestAuthenticator,
  createRequestAuthenticator,
} from '@onebridge/shared';
import { MediaEnv, loadEnv } from './config/env.js';
import { MediaService } from './application/media.service.js';
import { MongoMediaRepository } from './infrastructure/mongo-media.repository.js';
import { MediaStore, LocalDiskMediaStore } from './domain/media-store.js';
import { MalwareScanner, FakeMalwareScanner } from './domain/malware-scanner.js';
import {
  MediaController,
  InternalMediaController,
  REQUEST_AUTHENTICATOR,
} from './presentation/media.controller.js';
import { INTERNAL_SERVICE_KEY, ServiceKeyGuard } from './presentation/guards.js';

export interface MediaModuleOptions {
  envConfig?: MediaEnv;
  connectionHandle?: MongoConnectionHandle;
  eventBus?: EventBus;
  requestAuthenticator?: RequestAuthenticator;
  mediaStore?: MediaStore;
  malwareScanner?: MalwareScanner;
}

@Global()
@Module({})
export class MediaModule {
  static register(options: MediaModuleOptions = {}): DynamicModule {
    const config = options.envConfig || loadEnv();
    const handle = () => {
      if (!options.connectionHandle) {
        throw new Error('connectionHandle is required for MediaModule');
      }
      return options.connectionHandle;
    };

    const eventBus = options.eventBus || new InMemoryEventBus();
    const mediaStore = options.mediaStore || new LocalDiskMediaStore(config.mediaDir);
    const malwareScanner = options.malwareScanner || new FakeMalwareScanner();
    const authenticator =
      options.requestAuthenticator ||
      createRequestAuthenticator({
        jwtSecret: config.jwtSecret,
        nodeEnv: process.env.NODE_ENV || 'development',
        identityApiUrl: 'http://127.0.0.1:4001',
        internalServiceKey: config.internalServiceKey,
      });

    return {
      module: MediaModule,
      controllers: [MediaController, InternalMediaController],
      providers: [
        {
          provide: INTERNAL_SERVICE_KEY,
          useValue: config.internalServiceKey,
        },
        {
          provide: REQUEST_AUTHENTICATOR,
          useValue: authenticator,
        },
        {
          provide: MongoMediaRepository,
          useFactory: () => new MongoMediaRepository(handle()),
        },
        {
          provide: 'MEDIA_STORE',
          useValue: mediaStore,
        },
        {
          provide: 'MALWARE_SCANNER',
          useValue: malwareScanner,
        },
        {
          provide: 'EVENT_BUS',
          useValue: eventBus,
        },
        {
          provide: MediaService,
          useFactory: (repo: MongoMediaRepository) =>
            new MediaService(
              repo,
              mediaStore,
              malwareScanner,
              eventBus,
              config.encryptionKey,
              config.publicMediaBase
            ),
          inject: [MongoMediaRepository],
        },
        ServiceKeyGuard,
      ],
      exports: [MediaService, MongoMediaRepository],
    };
  }
}
