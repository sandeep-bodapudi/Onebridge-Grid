import {
  Body,
  Controller,
  Get,
  Patch,
  Headers,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { RbacService, MeResult } from '../application/rbac.service.js';
import { TokenService } from '../application/token.service.js';

@Controller('me')
export class NestMeController {
  constructor(
    private readonly rbacService: RbacService,
    private readonly tokenService: TokenService
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  async getMe(
    @Headers('authorization') authHeader?: string,
    @Headers('x-tenant-id') activeTenantHeader?: string,
    @Headers('x-correlation-id') correlationId = 'unknown'
  ): Promise<MeResult> {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unauthorized',
        status: 401,
        detail: 'Missing or invalid Authorization header',
        correlationId,
      });
    }

    const token = authHeader.substring(7);
    let decoded;
    try {
      decoded = this.tokenService.verifyAccessToken(token);
    } catch {
      throw new UnauthorizedException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unauthorized',
        status: 401,
        detail: 'Expired or invalid access token',
        correlationId,
      });
    }

    const userId = (decoded.sub || decoded.userId) as string;
    return this.rbacService.getMe(userId, activeTenantHeader, correlationId);
  }

  /** The look chosen in Settings (light, dark or follow the device), saved with the account. */
  @Patch('preferences')
  @HttpCode(HttpStatus.OK)
  async setPreferences(
    @Body() body: { theme?: string },
    @Headers('authorization') authHeader?: string,
    @Headers('x-correlation-id') correlationId = 'unknown'
  ): Promise<{ theme: 'light' | 'dark' | 'device' }> {
    const userId = this.userId(authHeader, correlationId);
    const theme = body?.theme;
    if (theme !== 'light' && theme !== 'dark' && theme !== 'device') {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'Choose light, dark or device.',
        correlationId,
      });
    }
    await this.rbacService.setTheme(userId, theme);
    return { theme };
  }

  private userId(authHeader: string | undefined, correlationId: string): string {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unauthorized',
        status: 401,
        detail: 'Missing or invalid Authorization header',
        correlationId,
      });
    }
    try {
      const decoded = this.tokenService.verifyAccessToken(authHeader.substring(7));
      return (decoded.sub || decoded.userId) as string;
    } catch {
      throw new UnauthorizedException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unauthorized',
        status: 401,
        detail: 'Expired or invalid access token',
        correlationId,
      });
    }
  }
}
