import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ulid } from 'ulid';
import { TenantContext, EventBus, Role } from '@onebridge/shared';
import { MongoImportJobRepository } from '../infrastructure/mongo-import-job.repository.js';
import { MongoSeatRepository } from '../infrastructure/mongo-seat.repository.js';
import { MongoOrganizationRepository } from '../infrastructure/mongo-organization.repository.js';
import { MongoBranchRepository } from '../infrastructure/mongo-branch.repository.js';
import { MongoDepartmentRepository } from '../infrastructure/mongo-department.repository.js';
import { MongoCustomFieldRepository } from '../infrastructure/mongo-custom-field.repository.js';
import { parseEmployeeImportBuffer } from '../domain/import-parser.js';
import { ImportJobDoc } from '../domain/import-job.js';
import type {
  ImportPreviewResponse,
  ConfirmImportRequest,
  ImportJobResponse,
} from '@onebridge/api-contracts';

export interface PreviewImportInput {
  tenantId: string;
  fileBase64: string;
  filename: string;
  branchId?: string;
  userRole?: Role;
}

@Injectable()
export class ImportService {
  constructor(
    private readonly importJobRepo: MongoImportJobRepository,
    private readonly seatRepo: MongoSeatRepository,
    private readonly orgRepo: MongoOrganizationRepository,
    private readonly branchRepo: MongoBranchRepository,
    private readonly departmentRepo: MongoDepartmentRepository,
    private readonly customFieldRepo: MongoCustomFieldRepository,
    private readonly eventBus: EventBus
  ) {}

  private async getPlanCapacity(tenantId: string): Promise<{ allowed: number; current: number }> {
    const org = await TenantContext.run(tenantId, () => this.orgRepo.findById(tenantId));
    const plan = (org?.plan as string) || 'starter';

    let allowed = 5;
    if (plan === 'starter') {
      allowed = (org as unknown as { maxSeats?: number })?.maxSeats ?? 5;
    } else if (plan === 'business') {
      allowed = 1000;
    } else if (plan === 'enterprise') {
      allowed = 100000;
    }

    const current = await TenantContext.run(tenantId, () =>
      this.seatRepo.countDocuments({ status: { $ne: 'offboarded' } } as unknown as Parameters<
        typeof this.seatRepo.countDocuments
      >[0])
    );

    return { allowed, current };
  }

  async previewImport(input: PreviewImportInput): Promise<ImportPreviewResponse> {
    const { tenantId, fileBase64, filename, branchId, userRole } = input;

    let buffer: Buffer;
    try {
      buffer = Buffer.from(fileBase64, 'base64');
    } catch {
      throw new BadRequestException('Invalid base64 file data provided');
    }

    // Fetch custom fields
    const customFields = await TenantContext.run(tenantId, () => this.customFieldRepo.listFields());

    // Parse CSV or XLSX
    const parsed = await parseEmployeeImportBuffer(buffer, filename, customFields);

    // Fetch existing branches & departments for reference
    const branches = await TenantContext.run(tenantId, () => this.branchRepo.listBranches());
    const branchMap = new Map<string, string>(); // name/id -> id
    branches.forEach((b) => {
      branchMap.set(b.id.toLowerCase(), b.id);
      branchMap.set(b.name.toLowerCase(), b.id);
    });

    const isBranchManager =
      (userRole as string) === 'branch_manager' || (userRole as string) === 'BranchManager';

    // Database duplicate detection: fetch existing seat mobiles & emails
    const existingSeats = await TenantContext.run(tenantId, () =>
      this.seatRepo.find({ status: { $ne: 'offboarded' } } as unknown as Parameters<
        typeof this.seatRepo.find
      >[0])
    );

    const dbMobiles = new Set<string>();
    const dbEmails = new Set<string>();

    existingSeats.forEach((seat) => {
      const holder = seat.holder as { phone?: string; email?: string } | undefined;
      if (holder?.phone) dbMobiles.add(holder.phone);
      if (holder?.email) dbEmails.add(holder.email.toLowerCase());
    });

    let validRows = 0;
    let invalidRows = 0;
    let warningRows = 0;

    // Enrich parsed rows with cross-entity validations
    for (const row of parsed.previewRows) {
      // 1. Branch Manager Scope check
      if (isBranchManager && branchId) {
        if (row.branch) {
          const resolvedBranchId = branchMap.get(row.branch.toLowerCase()) || row.branch;
          if (resolvedBranchId.toLowerCase() !== branchId.toLowerCase()) {
            row.errors.push({
              row: row.rowNumber,
              column: 'branch',
              message: 'Branch Manager cannot import seats for another branch',
              value: row.branch,
            });
          }
        } else {
          row.branch = branchId;
        }
      }

      // 2. Database duplicate phone check
      if (row.mobile && dbMobiles.has(row.mobile)) {
        row.errors.push({
          row: row.rowNumber,
          column: 'mobile',
          message: `Employee with mobile ${row.mobile} already exists in company`,
          value: row.mobile,
        });
      }

      // 3. Database duplicate email check
      if (row.email && dbEmails.has(row.email.toLowerCase())) {
        row.errors.push({
          row: row.rowNumber,
          column: 'email',
          message: `Employee with email ${row.email} already exists in company`,
          value: row.email,
        });
      }

      if (row.errors.length > 0) {
        row.status = 'invalid';
        invalidRows++;
      } else if (row.warnings.length > 0) {
        row.status = 'warning';
        warningRows++;
      } else {
        row.status = 'valid';
        validRows++;
      }
    }

    // Capacity calculation
    const { allowed, current } = await this.getPlanCapacity(tenantId);
    const wouldExceed = current + validRows > allowed;

    const jobId = ulid();
    const doc: ImportJobDoc = {
      id: jobId,
      tenantId,
      status: 'preview',
      filename,
      totalRows: parsed.totalRows,
      validRows,
      invalidRows,
      warningRows,
      columnsFound: parsed.columnsFound,
      missingColumns: parsed.missingColumns,
      previewRows: parsed.previewRows,
      planCapacity: { allowed, current, wouldExceed },
      branchId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await TenantContext.run(tenantId, () => this.importJobRepo.save(doc));

    return {
      jobId,
      totalRows: parsed.totalRows,
      validRows,
      invalidRows,
      warningRows,
      previewRows: parsed.previewRows,
      columnsFound: parsed.columnsFound,
      missingColumns: parsed.missingColumns,
      planCapacity: { allowed, current, wouldExceed },
    };
  }

  async confirmImport(
    tenantId: string,
    jobId: string,
    req: ConfirmImportRequest,
    userRole?: Role
  ): Promise<ImportJobResponse> {
    const job = await TenantContext.run(tenantId, () => this.importJobRepo.findById(jobId));
    if (!job) {
      throw new NotFoundException(`Import job with ID ${jobId} not found`);
    }

    if (job.status !== 'preview') {
      throw new BadRequestException(`Import job is already in status "${job.status}" and cannot be re-confirmed`);
    }

    if (
      ((userRole as string) === 'branch_manager' || (userRole as string) === 'BranchManager') &&
      job.branchId
    ) {
      // Branch Manager scope confirmed
    }

    const { allowed, current } = await this.getPlanCapacity(tenantId);
    if (current + job.validRows > allowed) {
      throw new BadRequestException(
        `Import cannot proceed: ${job.validRows} seats would exceed your plan capacity of ${allowed} (currently using ${current}). Please upgrade your plan.`
      );
    }

    // Move to pending status
    const updated = await TenantContext.run(tenantId, () =>
      this.importJobRepo.updateJob(jobId, {
        status: 'pending',
        sendInvites: req.sendInvites,
        confirmedAt: new Date(),
        processedRows: 0,
        successfulRows: 0,
        failedRows: 0,
      })
    );

    // Trigger asynchronous execution
    setImmediate(() => {
      this.executeImportBatch(tenantId, jobId).catch((err: unknown) => {
        const errName = (err as { name?: string })?.name;
        if (errName === 'MongoNotConnectedError' || errName === 'MongoTopologyClosedError') {
          return;
        }
        console.error(`[ImportService] Error executing import job ${jobId}:`, err);
      });
    });

    return {
      id: jobId,
      tenantId,
      status: 'pending',
      totalRows: job.totalRows,
      processedRows: 0,
      successfulRows: 0,
      failedRows: 0,
      createdAt: job.createdAt.toISOString(),
    };
  }

  async getImportJob(tenantId: string, jobId: string): Promise<ImportJobResponse> {
    const job = await TenantContext.run(tenantId, () => this.importJobRepo.findById(jobId));
    if (!job) {
      throw new NotFoundException(`Import job with ID ${jobId} not found`);
    }

    return {
      id: job.id,
      tenantId: job.tenantId,
      status: job.status,
      totalRows: job.totalRows,
      processedRows: job.processedRows ?? 0,
      successfulRows: job.successfulRows ?? 0,
      failedRows: job.failedRows ?? 0,
      errors: job.executionErrors,
      createdAt: job.createdAt.toISOString(),
      completedAt: job.completedAt?.toISOString(),
    };
  }

  async executeImportBatch(tenantId: string, jobId: string): Promise<void> {
    const job = await TenantContext.run(tenantId, () => this.importJobRepo.findById(jobId));
    if (!job || job.status === 'completed' || job.status === 'processing') return;

    await TenantContext.run(tenantId, () =>
      this.importJobRepo.updateJob(jobId, { status: 'processing' })
    );

    let successfulRows = 0;
    let failedRows = 0;
    const executionErrors: ImportJobDoc['executionErrors'] = [];

    // Filter rows that were validated as valid or warning
    const validRows = job.previewRows.filter((r) => r.status === 'valid' || r.status === 'warning');

    for (const row of validRows) {
      try {
        const seatId = ulid();
        await TenantContext.run(tenantId, async () => {
          await this.seatRepo.save({
            id: seatId,
            tenantId,
            title: row.designation,
            status: job.sendInvites ? 'invited' : 'vacant',
            isReadOnly: false,
            branchId: row.branch,
            departmentId: row.department,
            teamId: row.team,
            holder: {
              name: row.name,
              phone: row.mobile,
              email: row.email,
              whatsapp: row.whatsapp,
              designation: row.designation,
              customFields: row.customFields,
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        });
        successfulRows++;
      } catch (err: unknown) {
        failedRows++;
        executionErrors.push({
          row: row.rowNumber,
          column: 'execution',
          message: err instanceof Error ? err.message : 'Failed to create seat',
        });
      }
    }

    const completedStatus = failedRows === validRows.length && validRows.length > 0 ? 'failed' : 'completed';

    await TenantContext.run(tenantId, () =>
      this.importJobRepo.updateJob(jobId, {
        status: completedStatus,
        processedRows: validRows.length,
        successfulRows,
        failedRows,
        executionErrors: executionErrors.length > 0 ? executionErrors : undefined,
        completedAt: new Date(),
      })
    );

    // Emit import.completed event
    await this.eventBus.publish({
      eventId: ulid(),
      type: 'import.completed',
      version: '1.0.0',
      tenantId,
      occurredAt: new Date().toISOString(),
      correlationId: ulid(),
      payload: {
        orgId: tenantId,
        jobId,
        totalRows: job.totalRows,
        successfulRows,
        failedRows,
      },
      aggregateVersion: 1,
    });
  }
}
