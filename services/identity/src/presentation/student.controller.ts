import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Patch,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { StudentService, StudentError } from '../application/student.service.js';
import { FeatureFlagService } from '../application/feature-flag.service.js';
import { TokenService } from '../application/token.service.js';
import type {
  SendEmailOtpInput,
  ConfirmEmailOtpInput,
  SubmitIdDocumentsInput,
  PatchStudentInput,
} from '../application/student.service.js';

@Controller('students')
export class StudentController {
  constructor(
    private readonly studentService: StudentService,
    private readonly featureFlagService: FeatureFlagService,
    private readonly tokenService: TokenService
  ) {}

  private async assertFeatureFlagEnabled(): Promise<void> {
    const enabled = await this.featureFlagService.evaluate('student_plan');
    if (!enabled) {
      throw new HttpException(
        {
          type: 'https://onebridge.in/problems/feature-disabled',
          title: 'Feature Disabled',
          status: HttpStatus.FORBIDDEN,
          detail: 'Student Plan is currently disabled.',
        },
        HttpStatus.FORBIDDEN
      );
    }
  }

  private authenticate(authHeader?: string): string {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unauthorized',
        status: HttpStatus.UNAUTHORIZED,
        detail: 'Missing or invalid Authorization header',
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

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(
    @Headers('authorization') authHeader: string | undefined,
    @Body() body: SendEmailOtpInput
  ) {
    await this.assertFeatureFlagEnabled();
    const personId = this.authenticate(authHeader);

    try {
      return await this.studentService.sendEmailOtp(personId, body);
    } catch (err) {
      this.handleStudentError(err);
    }
  }

  @Post('verify-email:confirm')
  @HttpCode(HttpStatus.OK)
  async confirmEmail(
    @Headers('authorization') authHeader: string | undefined,
    @Body() body: ConfirmEmailOtpInput
  ) {
    await this.assertFeatureFlagEnabled();
    const personId = this.authenticate(authHeader);

    try {
      return await this.studentService.confirmEmailOtp(personId, body);
    } catch (err) {
      this.handleStudentError(err);
    }
  }

  @Post('verify-id')
  @HttpCode(HttpStatus.OK)
  async verifyId(
    @Headers('authorization') authHeader: string | undefined,
    @Body() body: SubmitIdDocumentsInput
  ) {
    await this.assertFeatureFlagEnabled();
    const personId = this.authenticate(authHeader);

    try {
      return await this.studentService.submitIdDocuments(personId, body);
    } catch (err) {
      this.handleStudentError(err);
    }
  }

  @Get('me')
  @HttpCode(HttpStatus.OK)
  async getMe(@Headers('authorization') authHeader: string | undefined) {
    await this.assertFeatureFlagEnabled();
    const personId = this.authenticate(authHeader);

    try {
      const student = await this.studentService.getStudentMe(personId);
      if (!student) {
        throw new HttpException(
          {
            type: 'https://tools.ietf.org/html/rfc7807',
            title: 'Not Found',
            status: HttpStatus.NOT_FOUND,
            detail: 'Student registration not found.',
          },
          HttpStatus.NOT_FOUND
        );
      }
      return student;
    } catch (err) {
      this.handleStudentError(err);
    }
  }

  @Patch('me')
  @HttpCode(HttpStatus.OK)
  async patchMe(
    @Headers('authorization') authHeader: string | undefined,
    @Body() body: PatchStudentInput
  ) {
    await this.assertFeatureFlagEnabled();
    const personId = this.authenticate(authHeader);

    try {
      return await this.studentService.patchStudentMe(personId, body);
    } catch (err) {
      this.handleStudentError(err);
    }
  }
}

