import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { GlobalExceptionFilter, correlationIdMiddleware, supportViewMiddleware, opsOrigins, featureGate, resolveServiceJwtSecret } from '@onebridge/shared';
import { PaymentsModule, PaymentsModuleOptions } from './payments.module.js';
import { loadAndValidateEnv } from './config/env.js';

export async function createApp(options: PaymentsModuleOptions = {}): Promise<INestApplication> {
  const config = options.envConfig || loadAndValidateEnv();

  const app = await NestFactory.create(
    PaymentsModule.register({
      envConfig: config,
      connectionHandle: options.connectionHandle,
      eventBus: options.eventBus,
      paymentGateway: options.paymentGateway,
    }),
    { rawBody: true }
  );

  app.use(correlationIdMiddleware);
  app.use(cookieParser());

  app.enableCors({
    origin: [config.appUrl, 'http://localhost:3000', 'http://127.0.0.1:3000', ...opsOrigins()],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Tenant-Id',
      'X-User-Id',
      'X-User-Role',
      'X-CSRF-Token',
      'x-razorpay-signature',
      'Idempotency-Key',
      'X-Correlation-Id',
    ],
  });

  app.use(supportViewMiddleware());
  app.use(
    featureGate({
      service: 'payments',
      jwtSecret: config.jwtSecret || resolveServiceJwtSecret(config.nodeEnv, undefined),
      internalServiceKey: config.internalServiceKey ?? '',
      identityApiUrl: config.identityApiUrl || 'http://localhost:4001',
    })
  );
  app.useGlobalFilters(new GlobalExceptionFilter());

  return app;
}
