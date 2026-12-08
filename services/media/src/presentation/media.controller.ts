import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  Req,
  Res,
  Inject,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthenticationError, RequestAuthenticator, fetchLinkPreview, assertCompanyMember } from '@onebridge/shared';
import { MediaService } from '../application/media.service.js';
import { MediaPurpose } from '../domain/media.js';
import { ServiceKeyGuard } from './guards.js';

export const REQUEST_AUTHENTICATOR = 'REQUEST_AUTHENTICATOR';

interface ResponseLike {
  setHeader(key: string, value: string | number): void;
  end(chunk?: unknown): void;
}

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
}

interface UploadedFilePayload {
  originalname: string;
  mimetype?: string;
  buffer: Buffer;
  size: number;
}

@Controller('media')
export class MediaController {
  constructor(
    private readonly mediaService: MediaService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  private async auth(req: RequestLike): Promise<{ personId: string; tenantId: string }> {
    try {
      const named = (name: string) => [req.headers[name]].flat()[0];
      const company = named('x-act-as-company') || named('x-tenant-id');
      // A company is only trusted when the caller belongs to it.
      const caller = await this.authenticator.authenticate({ ...req.headers, 'x-tenant-id': company });
      assertCompanyMember(caller);
      if (!caller.personId || caller.personId === 'system') {
        throw new AuthenticationError('Sign in required');
      }
      const tenantId = company || caller.tenantId || 'global';
      return { personId: caller.personId, tenantId };
    } catch (err) {
      if (err instanceof AuthenticationError) {
        throw new UnauthorizedException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Unauthorized',
          status: 401,
          detail: 'Sign in to continue.',
        });
      }
      throw err;
    }
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @Req() req: RequestLike,
    @UploadedFile() file: UploadedFilePayload,
    @Body('purpose') purpose?: MediaPurpose
  ) {
    const caller = await this.auth(req);
    const correlationId = (Array.isArray(req.headers['x-correlation-id'])
      ? req.headers['x-correlation-id'][0]
      : req.headers['x-correlation-id']) || undefined;

    const doc = await this.mediaService.uploadMedia({
      file,
      purpose: purpose || 'chat_attachment',
      tenantId: caller.tenantId,
      uploaderPersonId: caller.personId,
      correlationId,
    });

    return {
      id: doc.id,
      tenantId: doc.tenantId,
      uploaderPersonId: doc.uploaderPersonId,
      filename: doc.filename,
      contentType: doc.contentType,
      sizeBytes: doc.sizeBytes,
      purpose: doc.purpose,
      status: doc.status,
      createdAt: doc.createdAt,
    };
  }

  @Get(':id/url')
  async getSignedUrl(@Req() req: RequestLike, @Param('id') id: string) {
    const caller = await this.auth(req);
    return this.mediaService.getSignedUrl(id, {
      personId: caller.personId,
      tenantId: caller.tenantId,
    });
  }

  @Get('file/:id')
  async getFile(
    @Param('id') id: string,
    @Query('signature') signature: string,
    @Query('expiresAt') expiresAt: string,
    @Res() res: ResponseLike
  ) {
    const file = await this.mediaService.verifyAndGetFile(id, signature, expiresAt);

    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Length', file.sizeBytes);
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('Content-Disposition', `inline; filename="${file.filename}"`);
    res.end(file.buffer);
  }

  @Get('link-preview')
  async getLinkPreview(@Req() req: RequestLike, @Query('url') rawUrl?: string) {
    await this.auth(req);
    if (!rawUrl) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'url query parameter is required',
      });
    }
    try {
      return await fetchLinkPreview(rawUrl);
    } catch (err) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: err instanceof Error ? err.message : 'Failed to fetch link preview',
      });
    }
  }
}

@Controller('internal/media')
export class InternalMediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post(':id/grant')
  @UseGuards(ServiceKeyGuard)
  @HttpCode(HttpStatus.OK)
  async grantAccess(
    @Param('id') id: string,
    @Body() body: { granteePersonId: string }
  ) {
    await this.mediaService.grantAccess(id, body.granteePersonId);
    return { granted: true, id, granteePersonId: body.granteePersonId };
  }

  @Post('cleanup')
  @UseGuards(ServiceKeyGuard)
  @HttpCode(HttpStatus.OK)
  async cleanupExpired() {
    const cleaned = await this.mediaService.cleanupExpiredMedia();
    return { cleaned };
  }
}
