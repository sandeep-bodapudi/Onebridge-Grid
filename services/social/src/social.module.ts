import { DynamicModule, Global, Inject, Module, OnModuleInit, Optional } from '@nestjs/common';
import {
  createRequestAuthenticator,
  EventBus,
  InMemoryEventBus,
  MongoConnectionHandle,
  RequestAuthenticator,
  SubscribableEventBus,
} from '@onebridge/shared';
import { loadAndValidateEnv, SocialEnvConfig } from './config/env.js';
import { FollowService } from './application/follow.service.js';
import { PostService } from './application/post.service.js';
import { FeedService } from './application/feed.service.js';
import { MongoCompanyRefRepository, MongoFollowRepository } from './infrastructure/repositories.js';
import {
  MongoPostRepository,
  MongoCommentRepository,
  MongoReactionRepository,
  MongoPostDraftRepository,
} from './infrastructure/post-repositories.js';
import { HttpProfilesClient, ProfilesClient } from './infrastructure/profiles-client.js';
import { FollowController, REQUEST_AUTHENTICATOR } from './presentation/follow.controller.js';
import { PostController } from './presentation/post.controller.js';

export interface SocialModuleOptions {
  envConfig?: SocialEnvConfig;
  connectionHandle?: MongoConnectionHandle;
  eventBus?: EventBus;
  requestAuthenticator?: RequestAuthenticator;
  profilesClient?: ProfilesClient;
}

@Global()
@Module({})
export class SocialModule implements OnModuleInit {
  constructor(
    @Optional() private readonly follows?: MongoFollowRepository,
    @Optional() private readonly companies?: MongoCompanyRefRepository,
    @Optional() private readonly postRepo?: MongoPostRepository,
    @Optional() private readonly commentRepo?: MongoCommentRepository,
    @Optional() private readonly reactionRepo?: MongoReactionRepository,
    @Optional() private readonly draftRepo?: MongoPostDraftRepository,
    @Optional() private readonly followService?: FollowService,
    @Optional() private readonly postService?: PostService,
    @Optional() @Inject('EVENT_BUS') private readonly eventBus?: EventBus
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await Promise.all([
        this.follows?.createIndexes(),
        this.companies?.createIndexes(),
        this.postRepo?.createIndexes(),
        this.commentRepo?.createIndexes(),
        this.reactionRepo?.createIndexes(),
        this.draftRepo?.createIndexes(),
      ]);
    } catch (err) {
      console.error('[SocialModule] Failed to ensure indexes:', err);
    }
    const bus = this.eventBus as unknown as SubscribableEventBus | undefined;
    if (bus && typeof bus.subscribe === 'function') {
      if (this.followService) {
        const s = this.followService;
        type E = Parameters<FollowService['onOrgEvent']>[0];
        for (const type of ['org.created', 'org.updated', 'org.branding_updated', 'kyb.status_changed']) {
          bus.subscribe(type, (e) => s.onOrgEvent(e as unknown as E));
        }
      }
      if (this.postService) {
        const p = this.postService;
        for (const type of ['catalogue_item.added', 'portfolio_project.added', 'seat.claimed', 'kyb.status_changed']) {
          bus.subscribe(type, (e) => p.onBusinessEvent(e as unknown as Parameters<PostService['onBusinessEvent']>[0]));
        }
      }
    }
  }

  static register(options: SocialModuleOptions = {}): DynamicModule {
    const config = options.envConfig || loadAndValidateEnv();
    const handle = () => {
      if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for the social service');
      return options.connectionHandle;
    };
    return {
      module: SocialModule,
      controllers: [FollowController, PostController],
      providers: [
        { provide: 'SOCIAL_ENV_CONFIG', useValue: config },
        { provide: 'EVENT_BUS', useValue: options.eventBus || new InMemoryEventBus() },
        { provide: MongoFollowRepository, useFactory: () => new MongoFollowRepository(handle()) },
        { provide: MongoCompanyRefRepository, useFactory: () => new MongoCompanyRefRepository(handle()) },
        { provide: MongoPostRepository, useFactory: () => new MongoPostRepository(handle()) },
        { provide: MongoCommentRepository, useFactory: () => new MongoCommentRepository(handle()) },
        { provide: MongoReactionRepository, useFactory: () => new MongoReactionRepository(handle()) },
        { provide: MongoPostDraftRepository, useFactory: () => new MongoPostDraftRepository(handle()) },
        { provide: 'PROFILES_CLIENT', useValue: options.profilesClient || new HttpProfilesClient(config.profilesApiUrl, config.internalServiceKey) },
        {
          provide: FollowService,
          useFactory: (follows: MongoFollowRepository, companies: MongoCompanyRefRepository, profiles: ProfilesClient, bus: EventBus) =>
            new FollowService(follows, companies, profiles, bus, config.dailyFollowCap),
          inject: [MongoFollowRepository, MongoCompanyRefRepository, 'PROFILES_CLIENT', 'EVENT_BUS'],
        },
        {
          provide: PostService,
          useFactory: (
            postRepo: MongoPostRepository,
            commentRepo: MongoCommentRepository,
            reactionRepo: MongoReactionRepository,
            draftRepo: MongoPostDraftRepository,
            bus: EventBus
          ) => new PostService(postRepo, commentRepo, reactionRepo, draftRepo, bus),
          inject: [MongoPostRepository, MongoCommentRepository, MongoReactionRepository, MongoPostDraftRepository, 'EVENT_BUS'],
        },
        {
          provide: FeedService,
          useFactory: (
            postRepo: MongoPostRepository,
            followRepo: MongoFollowRepository
          ) => new FeedService(postRepo, followRepo),
          inject: [MongoPostRepository, MongoFollowRepository],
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
      exports: [FollowService, PostService, FeedService],
    };
  }
}
