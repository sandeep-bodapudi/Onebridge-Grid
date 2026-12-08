import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { GlobalExceptionFilter, correlationIdMiddleware, supportViewMiddleware } from '@onebridge/shared';
import { ModerationModule, ModerationModuleOptions } from './moderation.module.js';
import { loadAndValidateEnv } from './config/env.js';

export async function createApp(options: ModerationModuleOptions = {}): Promise<INestApplication> {
  const config = options.envConfig || loadAndValidateEnv();

  const app = await NestFactory.create(
    ModerationModule.register({
      envConfig: config,
      ...options,
    })
  );

  app.use(correlationIdMiddleware);
  app.use(cookieParser());

  app.enableCors({
    origin: [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3001',
      'http://localhost:3004',
      'http://127.0.0.1:3004',
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Tenant-Id',
      'X-Act-As-Company',
      'X-User-Id',
      'X-User-Role',
      'X-Platform-Roles',
      'X-CSRF-Token',
      'Idempotency-Key',
      'X-Correlation-Id',
      'x-service-key',
    ],
  });

  app.use(supportViewMiddleware());
  app.useGlobalFilters(new GlobalExceptionFilter());

  return app;
}
