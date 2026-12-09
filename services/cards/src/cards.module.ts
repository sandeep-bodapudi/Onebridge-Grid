import { Module, DynamicModule, Global, OnModuleInit, OnModuleDestroy, Inject, Optional } from '@nestjs/common';
import {
  MongoConnectionHandle,
  PublishableEventBus,
  SubscribableEventBus,
  InMemoryEventBus,
  LocalKeyVaultProvider,
  InMemoryRateLimiter,
  KeyVaultProvider,
  RateLimiter,
  assertNotFakeInProduction,
  createEmailSender,
} from '@onebridge/shared';
import { CardsEnvConfig, loadAndValidateEnv } from './config/env.js';
import { MongoCardRepository } from './infrastructure/mongo-card.repository.js';
import { MongoShortLinkRepository } from './infrastructure/mongo-short-link.repository.js';
import { MongoLeadRepository } from './infrastructure/mongo-lead.repository.js';
import { MongoAnalyticsEventRepository } from './infrastructure/mongo-analytics-event.repository.js';
import {
  MongoOrgReadModelRepository,
  MongoSeatReadModelRepository,
  MongoBranchReadModelRepository,
} from './infrastructure/mongo-read-model.repositories.js';
import {
  RevalidationNotifier,
  FakeRevalidationNotifier,
  HttpRevalidationNotifier,
} from './infrastructure/revalidation-notifier.js';
import {
  EdgeShortLinkNotifier,
  FakeEdgeShortLinkNotifier,
  NoopEdgeShortLinkNotifier,
} from './infrastructure/edge-kv-sync.js';
import { TurnstileValidator, selectTurnstileValidator } from './application/turnstile-validator.js';
import { LeadNotifier, FakeLeadNotifier } from './domain/notifier.js';
import { EmailLeadNotifier, HttpOwnerEmailLookup } from './infrastructure/email-lead-notifier.js';
import { CardsService } from './application/cards.service.js';
import { ShortLinkService } from './application/short-link.service.js';
import { SharebackService } from './application/shareback.service.js';
import { ReadModelSyncService } from './application/read-model-sync.service.js';
import { DashboardService } from './application/dashboard.service.js';
import { CompanyProfileService } from './application/company-profile.service.js';
import { MongoCompanyProfileRepository } from './infrastructure/mongo-company-profile.repository.js';
import { CompanyProfileController, PublicCompaniesController, InternalOrgEnquiryController } from './presentation/company-profile.controller.js';
import { CardsController } from './presentation/cards.controller.js';
import { ShortLinkController } from './presentation/short-link.controller.js';
import { AnalyticsStubController } from './presentation/analytics-stub.controller.js';
import { PublicCardsController } from './presentation/public-cards.controller.js';
import { DashboardController } from './presentation/dashboard.controller.js';
import { InternalCardsController } from './presentation/internal-cards.controller.js';
import { MongoNfcProofRepository } from './infrastructure/mongo-nfc-proof.repository.js';
import { ProofService } from './application/proof.service.js';
import { ProofController } from './presentation/proof.controller.js';
import { MongoNfcChipRepository } from './infrastructure/mongo-nfc-chip.repository.js';
import { NfcChipService } from './application/nfc-chip.service.js';
import { NfcChipController } from './presentation/nfc-chip.controller.js';
import { LeadController } from './presentation/lead.controller.js';
import { LeadSyncService } from './application/lead-sync.service.js';
import { LeadManagementService } from './application/lead-management.service.js';
import { LeadJobsService } from './application/lead-jobs.service.js';
import { MongoLeadSummaryRunRepository } from './infrastructure/mongo-lead-summary-run.repository.js';
import { MongoLeadNoteRepository } from './infrastructure/mongo-lead-note.repository.js';
import {
  TelemetryDispatcher,
  HttpTelemetryDispatcher,
} from './application/telemetry-dispatcher.js';
import { TenantAuthGuard, REQUEST_AUTHENTICATOR } from './presentation/guards/tenant-auth.guard.js';
import { createRequestAuthenticator, resolveServiceJwtSecret, RequestAuthenticator } from '@onebridge/shared';

export interface CardsModuleOptions {
  envConfig?: CardsEnvConfig;
  connectionHandle?: MongoConnectionHandle;
  eventBus?: PublishableEventBus;
  revalidationNotifier?: RevalidationNotifier;
  edgeNotifier?: EdgeShortLinkNotifier;
  keyVault?: KeyVaultProvider;
  rateLimiter?: RateLimiter;
  turnstileValidator?: TurnstileValidator;
  /** How often the follow-up reminder and morning summary jobs run. 0 switches them off (tests). Default 5 minutes. */
  leadJobsIntervalMs?: number;
  leadNotifier?: LeadNotifier;
  telemetryDispatcher?: TelemetryDispatcher;
  /** Overrides the token-verifying authenticator (tests). */
  requestAuthenticator?: RequestAuthenticator;
}

@Global()
@Module({})
export class CardsModule implements OnModuleInit, OnModuleDestroy {
  private leadJobsTimer?: ReturnType<typeof setInterval>;

  constructor(
    @Optional() private readonly cardRepo?: MongoCardRepository,
    @Optional() private readonly shortLinkRepo?: MongoShortLinkRepository,
    @Optional() private readonly leadRepo?: MongoLeadRepository,
    @Optional() private readonly leadNoteRepo?: MongoLeadNoteRepository,
    @Optional() private readonly leadSummaryRunRepo?: MongoLeadSummaryRunRepository,
    @Optional() private readonly leadJobs?: LeadJobsService,
    @Optional() @Inject('LEAD_JOBS_INTERVAL_MS') private readonly leadJobsIntervalMs?: number,
    @Optional() private readonly orgReadModelRepo?: MongoOrgReadModelRepository,
    @Optional() private readonly seatReadModelRepo?: MongoSeatReadModelRepository,
    @Optional() private readonly branchReadModelRepo?: MongoBranchReadModelRepository,
    @Optional() private readonly analyticsEventRepo?: MongoAnalyticsEventRepository,
    @Optional() private readonly readModelSync?: ReadModelSyncService,
    @Optional() private readonly companyProfileRepo?: MongoCompanyProfileRepository,
    @Optional() @Inject('EVENT_BUS') private readonly eventBus?: PublishableEventBus
  ) {}

  onModuleDestroy(): void {
    if (this.leadJobsTimer) clearInterval(this.leadJobsTimer);
  }

  async onModuleInit(): Promise<void> {
    try {
      if (this.cardRepo) await this.cardRepo.createIndexes();
      if (this.shortLinkRepo) await this.shortLinkRepo.createIndexes();
      if (this.leadRepo) await this.leadRepo.ensureIndexes();
      if (this.leadNoteRepo) await this.leadNoteRepo.ensureIndexes();
      if (this.leadSummaryRunRepo) await this.leadSummaryRunRepo.ensureIndexes();
      if (this.orgReadModelRepo) await this.orgReadModelRepo.createIndexes();
      if (this.seatReadModelRepo) await this.seatReadModelRepo.createIndexes();
      if (this.branchReadModelRepo) await this.branchReadModelRepo.createIndexes();
      if (this.analyticsEventRepo) await this.analyticsEventRepo.createIndexes();
      if (this.companyProfileRepo) await this.companyProfileRepo.createIndexes();
    } catch (err: unknown) {
      console.error('[CardsModule] Failed to ensure database indexes:', err);
    }

    // Follow-up reminders and the morning summary run on a timer (every 5 minutes by default).
    if (this.leadJobs && this.leadJobsIntervalMs && this.leadJobsIntervalMs > 0) {
      const jobs = this.leadJobs;
      const tick = () => {
        jobs.runDueReminders().catch((err: unknown) => console.error('[LeadJobs] reminders failed:', err instanceof Error ? err.message : 'unknown'));
        jobs.runDailySummaries().catch((err: unknown) => console.error('[LeadJobs] summary failed:', err instanceof Error ? err.message : 'unknown'));
      };
      this.leadJobsTimer = setInterval(tick, this.leadJobsIntervalMs);
      this.leadJobsTimer.unref?.();
    }

    if (this.readModelSync && this.eventBus) {
      this.readModelSync.registerSubscriptions(this.eventBus as unknown as SubscribableEventBus);
    }
  }

  static register(options: CardsModuleOptions = {}): DynamicModule {
    return this.forRoot(options);
  }

  static forRoot(options: CardsModuleOptions = {}): DynamicModule {
    const config = options.envConfig || loadAndValidateEnv();

    const envProvider = {
      provide: 'CARDS_ENV_CONFIG',
      useValue: config,
    };

    const eventBusProvider = {
      provide: 'EVENT_BUS',
      useValue: options.eventBus || new InMemoryEventBus(),
    };

    const revalidationNotifierProvider = {
      provide: 'REVALIDATION_NOTIFIER',
      useValue:
        options.revalidationNotifier ||
        (config.nodeEnv === 'production' || config.revalidateWebPublic
          ? new HttpRevalidationNotifier(config.webPublicInternalUrl || config.webPublicUrl, config.revalidationSigningSecret)
          : new FakeRevalidationNotifier()),
    };

    const edgeNotifierProvider = {
      provide: 'EDGE_SHORTLINK_NOTIFIER',
      useValue: options.edgeNotifier || (config.nodeEnv === 'production' ? new NoopEdgeShortLinkNotifier() : new FakeEdgeShortLinkNotifier()),
    };

    const keyVaultProvider = {
      provide: 'KEY_VAULT_PROVIDER',
      // Leads are encrypted with keys derived from ENCRYPTION_KEY (required in production).
      useValue: options.keyVault || new LocalKeyVaultProvider(config.encryptionKey),
    };

    const rateLimiterProvider = {
      provide: 'RATE_LIMITER',
      useValue: options.rateLimiter || new InMemoryRateLimiter(),
    };

    const turnstileValidatorProvider = {
      provide: 'TURNSTILE_VALIDATOR',
      useValue: options.turnstileValidator || selectTurnstileValidator(config.nodeEnv, config.turnstileSecret),
    };

    // D-VPS-DEPLOY B1: real lead emails in production or when EMAIL_PROVIDER is set.
    const leadNotifierProvider = {
      provide: 'LEAD_NOTIFIER',
      useFactory: (seats: MongoSeatReadModelRepository) => {
        if (options.leadNotifier) return options.leadNotifier;
        const realEmail = config.nodeEnv === 'production' || Boolean(config.emailEnv?.EMAIL_PROVIDER);
        const notifier = realEmail
          ? new EmailLeadNotifier(
              seats,
              new HttpOwnerEmailLookup(config.identityApiUrl || 'http://localhost:4001', config.internalServiceKey || ''),
              createEmailSender(config.emailEnv ?? {}, config.nodeEnv),
              `${config.appUrl.replace(/\/+$/, '')}/dashboard`
            )
          : new FakeLeadNotifier();
        assertNotFakeInProduction('Lead notifier', notifier, config.nodeEnv);
        return notifier;
      },
      inject: [MongoSeatReadModelRepository],
    };

    const cardRepoProvider = {
      provide: MongoCardRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoCardRepository');
        return new MongoCardRepository(options.connectionHandle);
      },
    };

    const shortLinkRepoProvider = {
      provide: MongoShortLinkRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoShortLinkRepository');
        return new MongoShortLinkRepository(options.connectionHandle);
      },
    };

    const leadRepoProvider = {
      provide: MongoLeadRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoLeadRepository');
        return new MongoLeadRepository(options.connectionHandle);
      },
    };

    const orgReadModelRepoProvider = {
      provide: MongoOrgReadModelRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoOrgReadModelRepository');
        return new MongoOrgReadModelRepository(options.connectionHandle);
      },
    };

    const seatReadModelRepoProvider = {
      provide: MongoSeatReadModelRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoSeatReadModelRepository');
        return new MongoSeatReadModelRepository(options.connectionHandle);
      },
    };

    const branchReadModelRepoProvider = {
      provide: MongoBranchReadModelRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoBranchReadModelRepository');
        return new MongoBranchReadModelRepository(options.connectionHandle);
      },
    };

    const analyticsEventRepoProvider = {
      provide: MongoAnalyticsEventRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoAnalyticsEventRepository');
        return new MongoAnalyticsEventRepository(options.connectionHandle);
      },
    };

    const shortLinkServiceProvider = {
      provide: ShortLinkService,
      useFactory: (
        shortLinkRepo: MongoShortLinkRepository,
        cardRepo: MongoCardRepository,
        orgReadModelRepo: MongoOrgReadModelRepository,
        branchReadModelRepo: MongoBranchReadModelRepository,
        eventBus: PublishableEventBus,
        edgeNotifier: EdgeShortLinkNotifier
      ) =>
        new ShortLinkService(
          shortLinkRepo,
          cardRepo,
          orgReadModelRepo,
          branchReadModelRepo,
          eventBus,
          edgeNotifier,
          config.webPublicUrl || 'https://grid.onebridge.in',
          config.shortLinkBaseUrl
        ),
      inject: [
        MongoShortLinkRepository,
        MongoCardRepository,
        MongoOrgReadModelRepository,
        MongoBranchReadModelRepository,
        'EVENT_BUS',
        'EDGE_SHORTLINK_NOTIFIER',
      ],
    };

    const cardsServiceProvider = {
      provide: CardsService,
      useFactory: (
        cardRepo: MongoCardRepository,
        orgReadModelRepo: MongoOrgReadModelRepository,
        seatReadModelRepo: MongoSeatReadModelRepository,
        eventBus: PublishableEventBus,
        revalidationNotifier: RevalidationNotifier,
        shortLinkService: ShortLinkService,
        branchReadModelRepo?: MongoBranchReadModelRepository,
        leadRepo?: MongoLeadRepository,
        analyticsRepo?: MongoAnalyticsEventRepository
      ) =>
        new CardsService(
          cardRepo,
          orgReadModelRepo,
          seatReadModelRepo,
          eventBus,
          revalidationNotifier,
          shortLinkService,
          branchReadModelRepo,
          config.webPublicUrl,
          leadRepo,
          analyticsRepo
        ),
      inject: [
        MongoCardRepository,
        MongoOrgReadModelRepository,
        MongoSeatReadModelRepository,
        'EVENT_BUS',
        'REVALIDATION_NOTIFIER',
        ShortLinkService,
        MongoBranchReadModelRepository,
        MongoLeadRepository,
        MongoAnalyticsEventRepository,
      ],
    };

    const sharebackServiceProvider = {
      provide: SharebackService,
      useFactory: (
        cardRepo: MongoCardRepository,
        leadRepo: MongoLeadRepository,
        keyVault: KeyVaultProvider,
        rateLimiter: RateLimiter,
        turnstileValidator: TurnstileValidator,
        eventBus: PublishableEventBus,
        notifier: LeadNotifier
      ) =>
        new SharebackService(
          cardRepo,
          leadRepo,
          keyVault,
          rateLimiter,
          turnstileValidator,
          eventBus,
          notifier
        ),
      inject: [
        MongoCardRepository,
        MongoLeadRepository,
        'KEY_VAULT_PROVIDER',
        'RATE_LIMITER',
        'TURNSTILE_VALIDATOR',
        'EVENT_BUS',
        'LEAD_NOTIFIER',
      ],
    };

    const readModelSyncProvider = {
      provide: ReadModelSyncService,
      useFactory: (
        orgReadModelRepo: MongoOrgReadModelRepository,
        seatReadModelRepo: MongoSeatReadModelRepository,
        branchReadModelRepo: MongoBranchReadModelRepository,
        cardsService: CardsService,
        revalidationNotifier: RevalidationNotifier,
        sharebackService: SharebackService
      ) =>
        new ReadModelSyncService(
          orgReadModelRepo,
          seatReadModelRepo,
          branchReadModelRepo,
          cardsService,
          revalidationNotifier,
          sharebackService
        ),
      inject: [
        MongoOrgReadModelRepository,
        MongoSeatReadModelRepository,
        MongoBranchReadModelRepository,
        CardsService,
        'REVALIDATION_NOTIFIER',
        SharebackService,
      ],
    };

    const leadNoteRepoProvider = {
      provide: MongoLeadNoteRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoLeadNoteRepository');
        return new MongoLeadNoteRepository(options.connectionHandle);
      },
    };

    const leadManagementServiceProvider = {
      provide: LeadManagementService,
      useFactory: (
        leadRepo: MongoLeadRepository,
        noteRepo: MongoLeadNoteRepository,
        cardRepo: MongoCardRepository,
        seatRepo: MongoSeatReadModelRepository,
        keyVault: KeyVaultProvider,
        eventBus: PublishableEventBus
      ) => new LeadManagementService(leadRepo, noteRepo, cardRepo, seatRepo, keyVault, eventBus),
      inject: [MongoLeadRepository, MongoLeadNoteRepository, MongoCardRepository, MongoSeatReadModelRepository, 'KEY_VAULT_PROVIDER', 'EVENT_BUS'],
    };

    const leadSummaryRunRepoProvider = {
      provide: MongoLeadSummaryRunRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoLeadSummaryRunRepository');
        return new MongoLeadSummaryRunRepository(options.connectionHandle);
      },
    };

    const leadJobsServiceProvider = {
      provide: LeadJobsService,
      useFactory: (leadRepo: MongoLeadRepository, runs: MongoLeadSummaryRunRepository, eventBus: PublishableEventBus) =>
        new LeadJobsService(leadRepo, runs, eventBus),
      inject: [MongoLeadRepository, MongoLeadSummaryRunRepository, 'EVENT_BUS'],
    };

    const leadJobsIntervalProvider = {
      provide: 'LEAD_JOBS_INTERVAL_MS',
      useValue: options.leadJobsIntervalMs ?? (config.nodeEnv === 'test' ? 0 : Number(process.env.LEAD_JOBS_INTERVAL_MS) || 5 * 60 * 1000),
    };

    const dashboardServiceProvider = {
      provide: DashboardService,
      useFactory: (
        cardRepo: MongoCardRepository,
        leadRepo: MongoLeadRepository,
        analyticsRepo: MongoAnalyticsEventRepository,
        keyVault: KeyVaultProvider
      ) =>
        new DashboardService(
          cardRepo,
          leadRepo,
          analyticsRepo,
          keyVault,
          config.webPublicUrl || 'https://grid.onebridge.in'
        ),
      inject: [MongoCardRepository, MongoLeadRepository, MongoAnalyticsEventRepository, 'KEY_VAULT_PROVIDER'],
    };

    const companyProfileRepoProvider = {
      provide: MongoCompanyProfileRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoCompanyProfileRepository');
        return new MongoCompanyProfileRepository(options.connectionHandle);
      },
    };

    const companyProfileServiceProvider = {
      provide: CompanyProfileService,
      useFactory: (
        profileRepo: MongoCompanyProfileRepository,
        cardRepo: MongoCardRepository,
        orgRepo: MongoOrgReadModelRepository,
        seatRepo: MongoSeatReadModelRepository,
        branchRepo: MongoBranchReadModelRepository,
        analyticsRepo: MongoAnalyticsEventRepository,
        sharebackService: SharebackService,
        eventBus: PublishableEventBus
      ) =>
        new CompanyProfileService(
          profileRepo,
          cardRepo,
          orgRepo,
          seatRepo,
          branchRepo,
          analyticsRepo,
          sharebackService,
          config.webPublicUrl || 'https://grid.onebridge.in',
          undefined,
          eventBus,
          async (tenantId: string) => {
            try {
              const res = await fetch(
                `${(config.identityApiUrl || 'http://localhost:4001').replace(/\/+$/, '')}/internal/orgs/${encodeURIComponent(tenantId)}/admins`,
                { headers: { 'x-service-key': config.internalServiceKey || '' }, signal: AbortSignal.timeout(5000) }
              );
              return res.ok ? (((await res.json()) as { personIds?: string[] }).personIds ?? []) : [];
            } catch {
              return [];
            }
          }
        ),
      inject: [
        MongoCompanyProfileRepository,
        MongoCardRepository,
        MongoOrgReadModelRepository,
        MongoSeatReadModelRepository,
        MongoBranchReadModelRepository,
        MongoAnalyticsEventRepository,
        SharebackService,
        'EVENT_BUS',
      ],
    };

    const nfcProofRepoProvider = {
      provide: MongoNfcProofRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoNfcProofRepository');
        return new MongoNfcProofRepository(options.connectionHandle);
      },
    };

    const proofServiceProvider = {
      provide: ProofService,
      useFactory: (proofRepo: MongoNfcProofRepository, eventBus: PublishableEventBus) =>
        new ProofService(proofRepo, eventBus),
      inject: [MongoNfcProofRepository, 'EVENT_BUS'],
    };

    const nfcChipRepoProvider = {
      provide: MongoNfcChipRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoNfcChipRepository');
        return new MongoNfcChipRepository(options.connectionHandle);
      },
    };

    const nfcChipServiceProvider = {
      provide: NfcChipService,
      useFactory: (
        chipRepo: MongoNfcChipRepository,
        eventBus: PublishableEventBus,
        edgeNotifier?: EdgeShortLinkNotifier
      ) => new NfcChipService(chipRepo, eventBus, edgeNotifier),
      inject: [MongoNfcChipRepository, 'EVENT_BUS', 'EDGE_SHORTLINK_NOTIFIER'],
    };

    // The key other services present on /internal routes.
    const internalServiceKeyProvider = {
      provide: 'INTERNAL_SERVICE_KEY',
      useValue: config.internalServiceKey || 'test-internal-service-key-at-least-32-chars-12345',
    };

    // D-SERVICE-AUTH: verifies identity access tokens and resolves the caller's role.
    const requestAuthenticatorProvider = {
      provide: REQUEST_AUTHENTICATOR,
      useValue:
        options.requestAuthenticator ||
        createRequestAuthenticator({
          nodeEnv: config.nodeEnv,
          jwtSecret: config.jwtSecret || resolveServiceJwtSecret(config.nodeEnv, undefined),
          identityApiUrl: config.identityApiUrl || 'http://localhost:4001',
          internalServiceKey: config.internalServiceKey || 'test-internal-service-key-at-least-32-chars-12345',
        }),
    };

    const telemetryDispatcherProvider = {
      provide: 'TELEMETRY_DISPATCHER',
      useValue:
        options.telemetryDispatcher ||
        new HttpTelemetryDispatcher(
          config.analyticsApiUrl || 'http://localhost:4011',
          options.eventBus
        ),
    };

    const leadSyncServiceProvider = {
      provide: LeadSyncService,
      useFactory: (
        cardRepo: MongoCardRepository,
        leadRepo: MongoLeadRepository,
        keyVault: KeyVaultProvider,
        eventBus: PublishableEventBus,
        telemetryDispatcher?: TelemetryDispatcher
      ) =>
        new LeadSyncService(
          cardRepo,
          leadRepo,
          keyVault,
          eventBus,
          telemetryDispatcher
        ),
      inject: [
        MongoCardRepository,
        MongoLeadRepository,
        'KEY_VAULT_PROVIDER',
        'EVENT_BUS',
        { token: 'TELEMETRY_DISPATCHER', optional: true },
      ],
    };

    return {
      module: CardsModule,
      controllers: [
        CardsController,
        DashboardController,
        ShortLinkController,
        AnalyticsStubController,
        PublicCardsController,
        CompanyProfileController,
        PublicCompaniesController,
        InternalOrgEnquiryController,
        InternalCardsController,
        ProofController,
        NfcChipController,
        LeadController,
      ],
      providers: [
        envProvider,
        eventBusProvider,
        revalidationNotifierProvider,
        edgeNotifierProvider,
        keyVaultProvider,
        rateLimiterProvider,
        turnstileValidatorProvider,
        leadNotifierProvider,
        telemetryDispatcherProvider,
        leadSyncServiceProvider,
        cardRepoProvider,
        shortLinkRepoProvider,
        leadRepoProvider,
        orgReadModelRepoProvider,
        seatReadModelRepoProvider,
        branchReadModelRepoProvider,
        analyticsEventRepoProvider,
        shortLinkServiceProvider,
        cardsServiceProvider,
        sharebackServiceProvider,
        readModelSyncProvider,
        dashboardServiceProvider,
        leadNoteRepoProvider,
        leadManagementServiceProvider,
        leadSummaryRunRepoProvider,
        leadJobsServiceProvider,
        leadJobsIntervalProvider,
        companyProfileRepoProvider,
        companyProfileServiceProvider,
        nfcProofRepoProvider,
        proofServiceProvider,
        nfcChipRepoProvider,
        nfcChipServiceProvider,
        requestAuthenticatorProvider,
        internalServiceKeyProvider,
        TenantAuthGuard,
      ],
      exports: [
        CardsService,
        ShortLinkService,
        SharebackService,
        LeadSyncService,
        ReadModelSyncService,
        CompanyProfileService,
        ProofService,
        NfcChipService,
        MongoCardRepository,
        MongoShortLinkRepository,
        MongoLeadRepository,
        MongoOrgReadModelRepository,
        MongoSeatReadModelRepository,
        MongoBranchReadModelRepository,
        MongoAnalyticsEventRepository,
        MongoNfcProofRepository,
        MongoNfcChipRepository,
        'EVENT_BUS',
        'KEY_VAULT_PROVIDER',
        'RATE_LIMITER',
        'TURNSTILE_VALIDATOR',
        'LEAD_NOTIFIER',
        'TELEMETRY_DISPATCHER',
      ],
    };
  }
}
