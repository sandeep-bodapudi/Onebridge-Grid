import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { StudentService, StudentError } from '../application/student.service.js';
import { RequestAuthenticator, logStaffAction, requireStaff } from '@onebridge/shared';
import type { DecideStudentInput } from '../application/student.service.js';

@Controller('ops/students')
export class OpsStudentController {
  constructor(
    private readonly studentService: StudentService,
    @Inject(RequestAuthenticator) private readonly authenticator: RequestAuthenticator
  ) {}

  private staff(authorization: string | undefined): Promise<string> {
    return requireStaff(this.authenticator, { authorization }, ['ops_reviewer']);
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
    await this.staff(authHeader);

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
    const reviewerPersonId = await this.staff(authHeader);
    logStaffAction(reviewerPersonId, 'student.decide', { id });

    try {
      return await this.studentService.decideApplication(id, reviewerPersonId, body);
    } catch (err) {
      this.handleStudentError(err);
    }
  }

  @Post('purge-expired')
  @HttpCode(HttpStatus.OK)
  async purgeExpired(@Headers('authorization') authHeader: string | undefined) {
    const staffId = await this.staff(authHeader);
    logStaffAction(staffId, 'student.purge-expired');

    try {
      const purgedCount = await this.studentService.purgeExpiredDocuments();
      return { purgedCount, purgedAt: new Date().toISOString() };
    } catch (err) {
      this.handleStudentError(err);
    }
  }
}

