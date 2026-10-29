import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  Headers,
  Inject,
  HttpException,
} from '@nestjs/common';
export interface HttpRequest {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string | undefined>;
  [key: string]: unknown;
}

export interface HttpResponse {
  cookie(name: string, value: string, options?: Record<string, unknown>): this;
  clearCookie(name: string, options?: Record<string, unknown>): this;
  [key: string]: unknown;
}
import { ProblemException, Logger } from '@onebridge/shared';
import { AuthService } from '../application/auth.service.js';
import { MfaService } from '../application/mfa.service.js';
import { getRefreshTokenCookieOptions } from '../config/cookie.config.js';
import { IdentityEnvConfig, defaultAuthMethods, AuthMethod } from '../config/env.js';
import { GoogleSignInService } from '../application/google-sign-in.service.js';

function getClientUserAgent(req?: HttpRequest): string {
  const ua = req?.headers?.['user-agent'];
  if (typeof ua === 'string') return ua;
  if (Array.isArray(ua)) return ua[0] || 'Unknown';
  return 'Unknown';
}

/**
 * The visitor's address. Behind the one-port router every request comes from 127.0.0.1, so
 * req.ip alone would put all visitors in one rate-limit bucket. The edge proxy (Caddy) replaces
 * X-Forwarded-For with the real address, so its first entry is used (as cards and search do).
 */
export function getClientIp(req?: HttpRequest): string {
  const fwd = req?.headers?.['x-forwarded-for'];
  const raw = (typeof fwd === 'string' ? fwd : Array.isArray(fwd) ? fwd[0] : undefined) || req?.ip || '127.0.0.1';
  return raw.split(',')[0].trim();
}

function extractBearer(header?: string): string {
  if (!header) return '';
  return header.startsWith('Bearer ') ? header.substring(7) : header;
}

@Controller('auth')
export class NestAuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly mfaService: MfaService,
    @Inject('IDENTITY_ENV_CONFIG') private readonly envConfig: IdentityEnvConfig,
    private readonly google: GoogleSignInService
  ) {}

  /**
   * D-AUTH-EMAIL D3/D11: /auth/otp and /auth/verify are code-only sign-in (a phone code, or an
   * email code for old F14 invites). They create accounts without a password or recorded consent,
   * so they run only while AUTH_METHODS includes phone (development); production invitees sign in
   * or sign up with Google or a password instead.
   */
  private requireMethod(method: AuthMethod): void {
    const methods = this.envConfig.authMethods ?? defaultAuthMethods(this.envConfig.nodeEnv);
    if (!methods.includes(method)) {
      throw new HttpException({ title: 'Forbidden', detail: 'Sign-in with a one-time code alone is turned off. Sign in with Google or your email and password.', code: 'method_disabled' }, 403);
    }
  }

  private idempotencyCache = new Map<
    string,
    { value: { requestBody: unknown; response: unknown }; expiresAt: number }
  >();

  private async handleIdempotency<T>(
    idempotencyKey: string | undefined,
    requestBody: unknown,
    correlationId: string,
    execute: () => Promise<T>
  ): Promise<T> {
    if (!idempotencyKey) {
      return execute();
    }
    const now = Date.now();
    const cached = this.idempotencyCache.get(idempotencyKey);
    if (cached && cached.expiresAt > now) {
      if (JSON.stringify(cached.value.requestBody) !== JSON.stringify(requestBody)) {
        throw new ProblemException(
          422,
          'Unprocessable Entity',
          'Mismatching body for idempotency key',
          correlationId
        );
      }
      return cached.value.response as T;
    }

    const response = await execute();
    // Entries live a day; drop finished ones so the cache cannot grow without end.
    if (this.idempotencyCache.size >= 10_000) {
      for (const [key, entry] of this.idempotencyCache) if (entry.expiresAt <= now) this.idempotencyCache.delete(key);
    }
    this.idempotencyCache.set(idempotencyKey, {
      value: { requestBody, response },
      expiresAt: now + 86400 * 1000,
    });
    return response;
  }

  @Post('otp')
  @HttpCode(HttpStatus.OK)
  async requestOtp(
    @Body() body: { phone?: string; email?: string },
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId = 'unknown',
    @Req() req?: HttpRequest
  ) {
    const ip = getClientIp(req);
    this.requireMethod('phone');
    return this.handleIdempotency(idempotencyKey, body, correlationId, async () => {
      // F14: an email code verifies the email an invite was sent to.
      const result = body.email && !body.phone
        ? await this.authService.requestEmailOtp(body.email, ip)
        : await this.authService.requestOtp(body.phone as string, ip);
      return {
        message: result.message,
        cooldownSeconds: result.cooldownSeconds,
      };
    });
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(
    @Body() body: { phone?: string; email?: string; code: string; deviceLabel?: string },
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId = 'unknown',
    @Res({ passthrough: true }) res?: HttpResponse,
    @Req() req?: HttpRequest
  ) {
    const ip = getClientIp(req);
    const userAgent = getClientUserAgent(req);
    this.requireMethod('phone');
    return this.handleIdempotency(idempotencyKey, body, correlationId, async () => {
      const result = body.email && !body.phone
        ? await this.authService.verifyEmailOtp(body.email, body.code, body.deviceLabel || userAgent, ip, correlationId)
        : await this.authService.verifyOtp(body.phone as string, body.code, body.deviceLabel || userAgent, ip);

      if (result.refreshToken && res) {
        const cookieOpts = getRefreshTokenCookieOptions(
          this.envConfig.cookieSecure,
          this.envConfig.cookieDomain
        );
        res.cookie('refreshToken', result.refreshToken, cookieOpts);
      }

      return {
        status: result.status,
        accessToken: result.accessToken,
        mfaTicket: result.mfaTicket,
      };
    });
  }

  @Post('oauth/:provider')
  @HttpCode(HttpStatus.OK)
  async oauthLogin(
    @Param('provider') provider: 'google' | 'microsoft',
    @Body() body: { idToken: string; deviceLabel?: string },
    @Res({ passthrough: true }) res: HttpResponse,
    @Req() req?: HttpRequest
  ) {
    const ip = getClientIp(req);
    const userAgent = getClientUserAgent(req);
    if (provider !== 'google') {
      throw new HttpException({ title: 'Bad Request', detail: 'Only Google sign-in is available.', code: 'method_disabled' }, 400);
    }
    const result = await this.google.signIn(body?.idToken, { deviceId: '', deviceLabel: body?.deviceLabel || userAgent, ip, correlationId: 'unknown' });

    if (result.status === 'link_confirmation_required') {
      return {
        status: result.status,
        linkTicket: result.linkTicket,
        maskedEmail: result.maskedEmail,
        message: 'This email already has a OneBridge account. Enter the code we emailed to connect Google to it.',
      };
    }

    if (result.refreshToken) {
      const cookieOpts = getRefreshTokenCookieOptions(
        this.envConfig.cookieSecure,
        this.envConfig.cookieDomain
      );
      res.cookie('refreshToken', result.refreshToken, cookieOpts);
    }

    return {
      status: result.status,
      accessToken: result.accessToken,
      mfaTicket: result.mfaTicket,
    };
  }

  @Post('oauth/confirm-link')
  @HttpCode(HttpStatus.OK)
  async confirmOAuthLink(
    @Body() body: { linkTicket: string; code: string; deviceLabel?: string },
    @Res({ passthrough: true }) res: HttpResponse,
    @Req() req?: HttpRequest
  ) {
    const ip = getClientIp(req);
    const userAgent = getClientUserAgent(req);
    const result = await this.google.confirmLink(body?.linkTicket, body?.code, { deviceId: '', deviceLabel: body?.deviceLabel || userAgent, ip, correlationId: 'unknown' });

    if (result.refreshToken) {
      const cookieOpts = getRefreshTokenCookieOptions(
        this.envConfig.cookieSecure,
        this.envConfig.cookieDomain
      );
      res.cookie('refreshToken', result.refreshToken, cookieOpts);
    }

    return {
      status: result.status,
      accessToken: result.accessToken,
      mfaTicket: result.mfaTicket,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: HttpRequest,
    @Res({ passthrough: true }) res: HttpResponse
  ) {
    const oldRefreshToken = req.cookies?.refreshToken;
    const correlationId = (req.headers['x-correlation-id'] as string) || 'unknown';
    if (!oldRefreshToken || typeof oldRefreshToken !== 'string') {
      throw new ProblemException(401, 'Unauthorized', 'Missing or invalid refresh token in cookie', correlationId);
    }
    const ip = getClientIp(req);
    const userAgent = getClientUserAgent(req);

    const cookieOpts = getRefreshTokenCookieOptions(
      this.envConfig.cookieSecure,
      this.envConfig.cookieDomain
    );

    let result: Awaited<ReturnType<AuthService['rotateTokens']>>;
    try {
      result = await this.authService.rotateTokens(oldRefreshToken, userAgent, ip);
    } catch (err) {
      // Expired, revoked, reused or unknown refresh token: the session is over.
      // 401 (sign in again) and clear the cookie, instead of an unhandled 500.
      Logger.warn('Refresh token rejected', {
        correlationId,
        reason: err instanceof Error ? err.message : 'unknown',
      });
      res.clearCookie('refreshToken', cookieOpts);
      throw new ProblemException(401, 'Unauthorized', 'Your session has ended. Sign in again.', correlationId);
    }

    res.cookie('refreshToken', result.refreshToken, cookieOpts);

    return {
      accessToken: result.accessToken,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() req: HttpRequest,
    @Res({ passthrough: true }) res: HttpResponse
  ) {
    const refreshToken = req.cookies?.refreshToken;
    if (refreshToken) {
      await this.authService.logout(refreshToken);
    }
    const cookieOpts = getRefreshTokenCookieOptions(
      this.envConfig.cookieSecure,
      this.envConfig.cookieDomain
    );
    res.clearCookie('refreshToken', cookieOpts);
  }

  @Get('sessions')
  @HttpCode(HttpStatus.OK)
  async listSessions(
    @Headers('authorization') authHeader?: string,
    @Headers('x-correlation-id') correlationId = 'unknown',
    @Query('limit') limit = '20',
    @Query('offset') offset = '0'
  ) {
    if (!authHeader) {
      throw new ProblemException(401, 'Unauthorized', 'Missing authorization header', correlationId);
    }
    const token = extractBearer(authHeader);
    let user;
    try {
      user = this.authService.verifyAccessToken(token);
    } catch {
      throw new ProblemException(401, 'Unauthorized', 'Invalid or expired access token', correlationId);
    }

    const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const parsedOffset = Math.max(0, parseInt(offset, 10) || 0);

    const result = await this.authService.listUserSessions(
      user.sub,
      parsedLimit,
      parsedOffset
    );
    return {
      items: result.items,
      total: result.total,
      limit: parsedLimit,
      offset: parsedOffset,
    };
  }

  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeSession(
    @Param('id') sessionId: string,
    @Headers('authorization') authHeader?: string,
    @Headers('x-correlation-id') correlationId = 'unknown'
  ) {
    if (!authHeader) {
      throw new ProblemException(401, 'Unauthorized', 'Missing authorization header', correlationId);
    }
    const token = extractBearer(authHeader);
    let user;
    try {
      user = this.authService.verifyAccessToken(token);
    } catch {
      throw new ProblemException(401, 'Unauthorized', 'Invalid or expired access token', correlationId);
    }
    await this.authService.revokeSession(user.sub, sessionId);
  }

  @Post('mfa/setup')
  @HttpCode(HttpStatus.OK)
  async setupMfa(
    @Headers('authorization') authHeader?: string,
    @Body() body?: { mfaTicket?: string }
  ) {
    let userId: string;
    if (authHeader) {
      try {
        const user = this.authService.verifyAccessToken(extractBearer(authHeader));
        userId = user.sub;
      } catch {
        throw new HttpException(
          { title: 'Unauthorized', detail: 'Invalid or expired access token', code: 'invalid_token' },
          HttpStatus.UNAUTHORIZED
        );
      }
    } else if (body?.mfaTicket) {
      try {
        userId = this.authService.tokenService.verifyMfaTicket(body.mfaTicket);
      } catch {
        throw new HttpException(
          { title: 'Unauthorized', detail: 'Invalid or expired MFA ticket', code: 'invalid_ticket' },
          HttpStatus.UNAUTHORIZED
        );
      }
    } else {
      throw new HttpException(
        { title: 'Unauthorized', detail: 'Either Authorization header or mfaTicket is required', code: 'invalid_ticket' },
        HttpStatus.UNAUTHORIZED
      );
    }

    return this.authService.setupMfaForUser(userId);
  }

  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  async verifyMfa(
    @Body() body: { code: string; mfaTicket?: string },
    @Headers('authorization') authHeader?: string,
    @Res({ passthrough: true }) res?: HttpResponse
  ) {
    if (body.mfaTicket) {
      try {
        const result = await this.authService.verifyMfaChallenge(
          body.mfaTicket,
          body.code,
          'Browser',
          '127.0.0.1'
        );
        if (res) {
          const cookieOpts = getRefreshTokenCookieOptions(
            this.envConfig.cookieSecure,
            this.envConfig.cookieDomain
          );
          res.cookie('refreshToken', result.refreshToken, cookieOpts);
        }
        return {
          accessToken: result.accessToken,
        };
      } catch (err: unknown) {
        if (err instanceof HttpException) throw err;
        const msg = err instanceof Error ? err.message : 'MFA verification failed';
        if (msg.includes('ticket') || msg.includes('JWT')) {
          throw new HttpException({ title: 'Unauthorized', detail: msg, code: 'invalid_ticket' }, HttpStatus.UNAUTHORIZED);
        }
        throw new HttpException({ title: 'Bad Request', detail: msg, code: 'invalid_code' }, HttpStatus.BAD_REQUEST);
      }
    } else if (authHeader) {
      try {
        const user = this.authService.verifyAccessToken(extractBearer(authHeader));
        await this.authService.confirmMfaSetup(user.sub, body.code);
        return {
          success: true,
        };
      } catch (err: unknown) {
        if (err instanceof HttpException) throw err;
        const msg = err instanceof Error ? err.message : 'MFA confirmation failed';
        throw new HttpException({ title: 'Bad Request', detail: msg, code: 'invalid_code' }, HttpStatus.BAD_REQUEST);
      }
    } else {
      throw new HttpException(
        { title: 'Bad Request', detail: 'Either mfaTicket or Authorization header is required', code: 'invalid_request' },
        HttpStatus.BAD_REQUEST
      );
    }
  }
}
