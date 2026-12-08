import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { GlobalExceptionFilter, correlationIdMiddleware, supportViewMiddleware, opsOrigins } from '@onebridge/shared';
import { NotificationsModule, NotificationsModuleOptions } from './notifications.module.js';
import { loadAndValidateEnv } from './config/env.js';

export async function createApp(options: NotificationsModuleOptions = {}): Promise<INestApplication> {
  const config = options.envConfig || loadAndValidateEnv();

  const app = await NestFactory.create(
    NotificationsModule.register({
      envConfig: config,
      ...options,
    })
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
      'Idempotency-Key',
      'X-Correlation-Id',
      'x-service-key',
    ],
  });

  app.use(supportViewMiddleware());
  app.useGlobalFilters(new GlobalExceptionFilter());

  return app;
}
