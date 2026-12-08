import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { GlobalExceptionFilter, correlationIdMiddleware, supportViewMiddleware, featureGate, resolveServiceJwtSecret } from '@onebridge/shared';
import { CallsModule, CallsModuleOptions } from './calls.module.js';
import { loadAndValidateEnv } from './config/env.js';

export async function createApp(options: CallsModuleOptions = {}): Promise<INestApplication> {
  const config = options.envConfig || loadAndValidateEnv();

  const app = await NestFactory.create(
    CallsModule.register({
      envConfig: config,
      ...options,
    })
  );

  app.use(correlationIdMiddleware);
  app.use(cookieParser());

  app.enableCors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:3002', 'http://127.0.0.1:3002'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Tenant-Id',
      'X-Act-As-Company',
      'X-User-Id',
      'X-User-Role',
      'X-CSRF-Token',
      'Idempotency-Key',
      'X-Correlation-Id',
      'x-service-key',
    ],
  });

  app.use(supportViewMiddleware());
  app.use(
    featureGate({
      service: 'calls',
      jwtSecret: config.jwtSecret || resolveServiceJwtSecret(config.nodeEnv, undefined),
      internalServiceKey: config.internalServiceKey,
      identityApiUrl: config.identityApiUrl,
    })
  );
  app.useGlobalFilters(new GlobalExceptionFilter());

  return app;
}
