import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { GlobalExceptionFilter, correlationIdMiddleware, supportViewMiddleware } from '@onebridge/shared';
import { MediaModule, MediaModuleOptions } from './media.module.js';
import { loadEnv } from './config/env.js';

export async function createApp(options: MediaModuleOptions = {}): Promise<INestApplication> {
  const config = options.envConfig || loadEnv();

  const app = await NestFactory.create(
    MediaModule.register({
      envConfig: config,
      ...options,
    })
  );

  app.use(correlationIdMiddleware);
  app.use(cookieParser());

  app.enableCors({
    origin: true,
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
      'X-Act-As-Company',
    ],
  });

  app.use(supportViewMiddleware());
  app.useGlobalFilters(new GlobalExceptionFilter());

  return app;
}
