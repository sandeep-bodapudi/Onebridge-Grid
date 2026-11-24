import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { StudentService, StudentError } from '../application/student.service.js';
import { TokenService } from '../application/token.service.js';
import type { DecideStudentInput } from '../application/student.service.js';

@Controller('ops/students')
export class OpsStudentController {
  constructor(
    private readonly studentService: StudentService,
    private readonly tokenService: TokenService
  ) {}

  private authenticateOps(authHeader?: string): string {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unauthorized',
        status: HttpStatus.UNAUTHORIZED,
        detail: 'Missing or invalid Authorization header for Ops endpoint',
      });
    }

    try {
      const token = authHeader.substring(7);
      const decoded = this.tokenService.verifyAccessToken(token);
      return (decoded.sub || decoded.userId) as string;
    } catch {
      throw new UnauthorizedException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unauthorized',
        status: HttpStatus.UNAUTHORIZED,
        detail: 'Expired or invalid access token',
      });
    }
  }

  private handleStudentError(err: unknown): never {
    if (err instanceof StudentError) {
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

  @Get()
  @HttpCode(HttpStatus.OK)
  async listQueue(
    @Headers('authorization') authHeader: string | undefined,
    @Query('status') status?: string,
    @Query('needsSeniorReview') needsSeniorReview?: string
  ) {
    this.authenticateOps(authHeader);

    try {
      const filter: { status?: string; needsSeniorReview?: boolean } = {};
      if (status) filter.status = status;
      if (needsSeniorReview !== undefined) {
        filter.needsSeniorReview = needsSeniorReview === 'true';
      }
      return await this.studentService.listOpsQueue(filter);
    } catch (err) {
      this.handleStudentError(err);
    }
  }

  @Post(':id/decide')
  @HttpCode(HttpStatus.OK)
  async decide(
    @Param('id') id: string,
    @Headers('authorization') authHeader: string | undefined,
    @Body() body: DecideStudentInput
  ) {
    const reviewerPersonId = this.authenticateOps(authHeader);

    try {
      return await this.studentService.decideApplication(id, reviewerPersonId, body);
    } catch (err) {
      this.handleStudentError(err);
    }
  }

  @Post('purge-expired')
  @HttpCode(HttpStatus.OK)
  async purgeExpired(@Headers('authorization') authHeader: string | undefined) {
    this.authenticateOps(authHeader);

    try {
      const purgedCount = await this.studentService.purgeExpiredDocuments();
      return { purgedCount, purgedAt: new Date().toISOString() };
    } catch (err) {
      this.handleStudentError(err);
    }
  }
}

