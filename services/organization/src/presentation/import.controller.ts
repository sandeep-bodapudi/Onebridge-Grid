import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  Headers,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  ForbiddenException,
  UseGuards,
} from '@nestjs/common';
export interface TemplateHttpResponse {
  setHeader(name: string, value: string): void;
  send(body: unknown): void;
}
import { Role } from '@onebridge/shared';
import {
  ImportPreviewResponse,
  ConfirmImportRequest,
  ImportJobResponse,
} from '@onebridge/api-contracts';
import { ImportService } from '../application/import.service.js';
import { generateEmployeeTemplate } from '../domain/template-generator.js';
import { MongoCustomFieldRepository } from '../infrastructure/mongo-custom-field.repository.js';
import { TenantAuthGuard } from './guards/tenant-auth.guard.js';

interface RequestLike {
  user?: {
    personId?: string;
    role?: Role;
    tenantId?: string;
  };
  headers?: Record<string, string | string[] | undefined>;
}

@Controller()
@UseGuards(TenantAuthGuard)
export class ImportController {
  constructor(
    private readonly importService: ImportService,
    private readonly customFieldRepo: MongoCustomFieldRepository
  ) {}

  private checkScope(
    paramTenantId: string,
    req?: RequestLike,
    headerTenantId?: string,
    headerRole?: string
  ): { tenantId: string; userRole?: Role } {
    const effectiveTenantId =
      req?.user?.tenantId ||
      headerTenantId ||
      (typeof req?.headers?.['x-tenant-id'] === 'string' ? req.headers['x-tenant-id'] : undefined);

    if (effectiveTenantId && effectiveTenantId !== paramTenantId) {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Cross-Tenant Access Forbidden',
        status: 403,
        detail: 'Cannot perform operations across tenant boundaries',
      });
    }

    const userRole = (req?.user?.role || headerRole) as Role | undefined;
    return { tenantId: paramTenantId, userRole };
  }

  @Post(['orgs/:tenantId/seats\\:import', 'orgs/:tenantId/seats/import'])
  @HttpCode(HttpStatus.OK)
  async previewImport(
    @Param('tenantId') tenantId: string,
    @Body() body: { fileBase64: string; filename: string; branchId?: string },
    @Headers('x-tenant-id') headerTenantId?: string,
    @Headers('x-user-role') headerRole?: string,
    @Req() req?: RequestLike
  ): Promise<ImportPreviewResponse> {
    const { userRole } = this.checkScope(tenantId, req, headerTenantId, headerRole);

    return this.importService.previewImport({
      tenantId,
      fileBase64: body.fileBase64,
      filename: body.filename,
      branchId: body.branchId,
      userRole,
    });
  }

  @Get('orgs/:tenantId/seats/template')
  async downloadTemplate(
    @Param('tenantId') tenantId: string,
    @Query('format') formatQuery?: string,
    @Headers('x-tenant-id') headerTenantId?: string,
    @Headers('x-user-role') headerRole?: string,
    @Req() req?: RequestLike,
    @Res() res?: TemplateHttpResponse
  ): Promise<void> {
    this.checkScope(tenantId, req, headerTenantId, headerRole);
    const format = formatQuery === 'xlsx' ? 'xlsx' : 'csv';

    const customFields = await this.customFieldRepo.listFields();
    const content = await generateEmployeeTemplate(format, customFields);

    if (res) {
      if (format === 'csv') {
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="employee_template.csv"');
        res.send(content);
      } else {
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader('Content-Disposition', 'attachment; filename="employee_template.xlsx"');
        res.send(content);
      }
    }
  }

  @Post(['imports/:id\\:confirm', 'imports/:id/confirm'])
  @HttpCode(HttpStatus.ACCEPTED)
  async confirmImport(
    @Param('id') id: string,
    @Body() body: ConfirmImportRequest,
    @Headers('x-tenant-id') headerTenantId?: string,
    @Headers('x-user-role') headerRole?: string,
    @Req() req?: RequestLike
  ): Promise<ImportJobResponse> {
    const tenantId =
      req?.user?.tenantId ||
      headerTenantId ||
      (typeof req?.headers?.['x-tenant-id'] === 'string' ? req.headers['x-tenant-id'] : undefined);

    if (!tenantId) {
      throw new ForbiddenException('Tenant identification is required to confirm import job');
    }

    const userRole = (req?.user?.role || headerRole) as Role | undefined;
    return this.importService.confirmImport(tenantId, id, body, userRole);
  }

  @Get('imports/:id')
  async getImportStatus(
    @Param('id') id: string,
    @Headers('x-tenant-id') headerTenantId?: string,
    @Req() req?: RequestLike
  ): Promise<ImportJobResponse> {
    const tenantId =
      req?.user?.tenantId ||
      headerTenantId ||
      (typeof req?.headers?.['x-tenant-id'] === 'string' ? req.headers['x-tenant-id'] : undefined);

    if (!tenantId) {
      throw new ForbiddenException('Tenant identification is required to get import job');
    }

    return this.importService.getImportJob(tenantId, id);
  }

  @Get(['imports/:id/report', 'imports/:id\\:report'])
  async downloadReport(
    @Param('id') id: string,
    @Headers('x-tenant-id') headerTenantId?: string,
    @Req() req?: RequestLike,
    @Res() res?: TemplateHttpResponse
  ): Promise<void> {
    const tenantId =
      req?.user?.tenantId ||
      headerTenantId ||
      (typeof req?.headers?.['x-tenant-id'] === 'string' ? req.headers['x-tenant-id'] : undefined);

    if (!tenantId) {
      throw new ForbiddenException('Tenant identification is required to download import report');
    }

    const csvContent = await this.importService.getImportResultReportCsv(tenantId, id);

    if (res) {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="import_report_${id}.csv"`);
      res.send(csvContent);
    }
  }
}
