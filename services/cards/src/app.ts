import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { GlobalExceptionFilter, correlationIdMiddleware, supportViewMiddleware, featureGate, resolveServiceJwtSecret } from '@onebridge/shared';
import { CardsModule, CardsModuleOptions } from './cards.module.js';
import { loadAndValidateEnv } from './config/env.js';

export async function createApp(options: CardsModuleOptions = {}): Promise<INestApplication> {
  const config = options.envConfig || loadAndValidateEnv();

  const app = await NestFactory.create(
    CardsModule.register({
      envConfig: config,
      ...options,
    })
  );

  app.use(correlationIdMiddleware);
  app.use(cookieParser());

  app.enableCors({
    origin: [config.appUrl, 'http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Tenant-Id',
      'X-User-Id',
      'X-User-Role',
      'X-CSRF-Token',
      'Idempotency-Key',
      'X-Correlation-Id',
    ],
  });

  app.use(supportViewMiddleware());
  app.use(
    featureGate({
      service: 'cards',
      jwtSecret: config.jwtSecret || resolveServiceJwtSecret(config.nodeEnv, undefined),
      internalServiceKey: config.internalServiceKey ?? '',
      identityApiUrl: config.identityApiUrl || 'http://localhost:4001',
    })
  );
  app.useGlobalFilters(new GlobalExceptionFilter());

  return app;
}
