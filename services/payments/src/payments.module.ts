import { Module, DynamicModule, Global, OnModuleInit, Optional } from '@nestjs/common';
import {
  MongoConnectionHandle,
  PublishableEventBus,
  InMemoryEventBus,
  assertNotFakeInProduction, RequestAuthenticator, createRequestAuthenticator, resolveInternalServiceKey, resolveServiceJwtSecret } from '@onebridge/shared';
import { PaymentsConfig, loadAndValidateEnv } from './config/env.js';
import type { PaymentGateway } from './domain/payment-gateway.interface.js';
import { FakePaymentGateway } from './infrastructure/fake-payment-gateway.js';
import { RazorpayPaymentGateway } from './infrastructure/razorpay-payment-gateway.js';
import { MongoSubscriptionRepository } from './infrastructure/mongo-subscription.repository.js';
import { MongoTransactionRepository } from './infrastructure/mongo-transaction.repository.js';
import { MongoInvoiceRepository } from './infrastructure/mongo-invoice.repository.js';
import { MongoInvoiceCounterRepository } from './infrastructure/mongo-invoice-counter.repository.js';
import { SubscriptionService } from './application/subscription.service.js';
import { WebhookService } from './application/webhook.service.js';
import { InvoiceService } from './application/invoice.service.js';
import { LapseService } from './application/lapse.service.js';
import { SubscriptionController } from './presentation/subscription.controller.js';
import { WebhookController } from './presentation/webhook.controller.js';
import { InvoiceController } from './presentation/invoice.controller.js';
import { MongoNfcOrderRepository } from './infrastructure/mongo-nfc-order.repository.js';
import { NfcOrderService } from './application/nfc-order.service.js';
import { NfcOrderController } from './presentation/nfc-order.controller.js';

export interface PaymentsModuleOptions {
  envConfig?: PaymentsConfig;
  connectionHandle?: MongoConnectionHandle;
  eventBus?: PublishableEventBus;
  paymentGateway?: PaymentGateway;
  requestAuthenticator?: RequestAuthenticator;
}

@Global()
@Module({})
export class PaymentsModule implements OnModuleInit {
  constructor(
    @Optional() private readonly subscriptionRepo?: MongoSubscriptionRepository,
    @Optional() private readonly transactionRepo?: MongoTransactionRepository,
    @Optional() private readonly invoiceRepo?: MongoInvoiceRepository,
    @Optional() private readonly counterRepo?: MongoInvoiceCounterRepository
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      if (this.subscriptionRepo) await this.subscriptionRepo.createIndexes();
      if (this.transactionRepo) await this.transactionRepo.createIndexes();
      if (this.invoiceRepo) await this.invoiceRepo.createIndexes();
      if (this.counterRepo) await this.counterRepo.createIndexes();
    } catch (err: unknown) {
      console.error('[PaymentsModule] Failed to ensure database indexes:', err);
    }
  }

  static register(options: PaymentsModuleOptions = {}): DynamicModule {
    return this.forRoot(options);
  }

  static forRoot(options: PaymentsModuleOptions = {}): DynamicModule {
    const config = options.envConfig || loadAndValidateEnv();

    const envProvider = {
      provide: 'PAYMENTS_ENV_CONFIG',
      useValue: config,
    };

    const eventBusProvider = {
      provide: 'EVENT_BUS',
      useValue: options.eventBus || new InMemoryEventBus(),
    };

    const gatewayProvider = {
      provide: 'PAYMENT_GATEWAY',
      useFactory: () => {
        if (options.paymentGateway) return options.paymentGateway;
        if (config.useFakeGateway) {
          const fake = new FakePaymentGateway();
          assertNotFakeInProduction('PaymentGateway', fake, config.nodeEnv);
          return fake;
        }
        return new RazorpayPaymentGateway({
          keyId: config.razorpayKeyId || '',
          keySecret: config.razorpayKeySecret || '',
          webhookSecret: config.razorpayWebhookSecret || '',
        });
      },
    };

    const requestAuthenticatorProvider = {
      provide: RequestAuthenticator,
      useFactory: () =>
        options.requestAuthenticator ||
        createRequestAuthenticator({
          nodeEnv: config.nodeEnv,
          jwtSecret: resolveServiceJwtSecret(config.nodeEnv, config.jwtSecret),
          identityApiUrl: config.identityApiUrl || 'http://localhost:4001',
          internalServiceKey: resolveInternalServiceKey(config.internalServiceKey, config.nodeEnv),
        }),
    };

    const subscriptionRepoProvider = {
      provide: MongoSubscriptionRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoSubscriptionRepository');
        return new MongoSubscriptionRepository(options.connectionHandle);
      },
    };

    const transactionRepoProvider = {
      provide: MongoTransactionRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoTransactionRepository');
        return new MongoTransactionRepository(options.connectionHandle);
      },
    };

    const invoiceRepoProvider = {
      provide: MongoInvoiceRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoInvoiceRepository');
        return new MongoInvoiceRepository(options.connectionHandle);
      },
    };

    const counterRepoProvider = {
      provide: MongoInvoiceCounterRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoInvoiceCounterRepository');
        return new MongoInvoiceCounterRepository(options.connectionHandle);
      },
    };

    const subscriptionServiceProvider = {
      provide: SubscriptionService,
      useFactory: (
        subRepo: MongoSubscriptionRepository,
        gateway: PaymentGateway,
        eventBus: PublishableEventBus
      ) => new SubscriptionService(subRepo, gateway, eventBus),
      inject: [MongoSubscriptionRepository, 'PAYMENT_GATEWAY', 'EVENT_BUS'],
    };

    const invoiceServiceProvider = {
      provide: InvoiceService,
      useFactory: (
        invRepo: MongoInvoiceRepository,
        counterRepo: MongoInvoiceCounterRepository,
        eventBus: PublishableEventBus
      ) => new InvoiceService(invRepo, counterRepo, eventBus),
      inject: [MongoInvoiceRepository, MongoInvoiceCounterRepository, 'EVENT_BUS'],
    };

    const nfcOrderRepoProvider = {
      provide: MongoNfcOrderRepository,
      useFactory: () => {
        if (!options.connectionHandle) throw new Error('MongoConnectionHandle is required for MongoNfcOrderRepository');
        return new MongoNfcOrderRepository(options.connectionHandle);
      },
    };

    const nfcOrderServiceProvider = {
      provide: NfcOrderService,
      useFactory: (
        orderRepo: MongoNfcOrderRepository,
        counterRepo: MongoInvoiceCounterRepository,
        eventBus: PublishableEventBus,
        gateway: PaymentGateway
      ) => new NfcOrderService(orderRepo, counterRepo, eventBus, undefined, gateway),
      inject: [MongoNfcOrderRepository, MongoInvoiceCounterRepository, 'EVENT_BUS', 'PAYMENT_GATEWAY'],
    };

    const webhookServiceProvider = {
      provide: WebhookService,
      useFactory: (
        subRepo: MongoSubscriptionRepository,
        txRepo: MongoTransactionRepository,
        gateway: PaymentGateway,
        eventBus: PublishableEventBus,
        nfcOrderService?: NfcOrderService,
        invoiceService?: InvoiceService
      ) => new WebhookService(
        subRepo,
        txRepo,
        gateway,
        eventBus,
        config.razorpayWebhookSecret || 'whsec_test',
        nfcOrderService,
        invoiceService
      ),
      inject: [
        MongoSubscriptionRepository,
        MongoTransactionRepository,
        'PAYMENT_GATEWAY',
        'EVENT_BUS',
        NfcOrderService,
        InvoiceService,
      ],
    };

    const lapseServiceProvider = {
      provide: LapseService,
      useFactory: (subRepo: MongoSubscriptionRepository, eventBus: PublishableEventBus) =>
        new LapseService(subRepo, eventBus),
      inject: [MongoSubscriptionRepository, 'EVENT_BUS'],
    };

    return {
      module: PaymentsModule,
      controllers: [
        SubscriptionController,
        WebhookController,
        InvoiceController,
        NfcOrderController,
      ],
      providers: [
        envProvider,
        eventBusProvider,
        gatewayProvider,
        requestAuthenticatorProvider,
        subscriptionRepoProvider,
        transactionRepoProvider,
        invoiceRepoProvider,
        counterRepoProvider,
        subscriptionServiceProvider,
        invoiceServiceProvider,
        webhookServiceProvider,
        lapseServiceProvider,
        nfcOrderRepoProvider,
        nfcOrderServiceProvider,
      ],
      exports: [
        SubscriptionService,
        WebhookService,
        InvoiceService,
        LapseService,
        NfcOrderService,
        MongoSubscriptionRepository,
        MongoTransactionRepository,
        MongoInvoiceRepository,
        MongoInvoiceCounterRepository,
        MongoNfcOrderRepository,
        'PAYMENT_GATEWAY',
        'EVENT_BUS',
      ],
    };
  }
}
