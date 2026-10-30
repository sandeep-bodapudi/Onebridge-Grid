import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ImpersonationService, ImpersonationError } from '../application/impersonation.service.js';
import type { CreateImpersonationInput } from '../domain/impersonation.js';

@Controller()
export class ImpersonationController {
  constructor(private readonly impersonationService: ImpersonationService) {}

  @Post('ops/impersonate')
  @HttpCode(HttpStatus.CREATED)
  async startSession(@Body() body: CreateImpersonationInput) {
    try {
      return await this.impersonationService.startSession(body);
    } catch (err: unknown) {
      if (err instanceof ImpersonationError) {
        throw new HttpException(
          {
            type: 'https://tools.ietf.org/html/rfc7807',
            title: err.title,
            status: err.statusCode,
            detail: err.message,
          },
          err.statusCode
        );
      }
      throw err;
    }
  }

  @Post('ops/impersonate/:id/terminate')
  @HttpCode(HttpStatus.OK)
  async terminateSession(@Param('id') id: string) {
    try {
      await this.impersonationService.terminateSession(id);
      return { success: true, terminatedAt: new Date().toISOString() };
    } catch (err: unknown) {
      if (err instanceof ImpersonationError) {
        throw new HttpException(
          {
            type: 'https://tools.ietf.org/html/rfc7807',
            title: err.title,
            status: err.statusCode,
            detail: err.message,
          },
          err.statusCode
        );
      }
      throw err;
    }
  }

  @Get('ops/impersonate/:id/validate')
  async validateSession(@Param('id') id: string) {
    try {
      return await this.impersonationService.validateSession(id);
    } catch (err: unknown) {
      if (err instanceof ImpersonationError) {
        throw new HttpException(
          {
            type: 'https://tools.ietf.org/html/rfc7807',
            title: err.title,
            status: err.statusCode,
            detail: err.message,
          },
          err.statusCode
        );
      }
      throw err;
    }
  }
}
