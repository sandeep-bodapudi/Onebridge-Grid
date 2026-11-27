import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, disconnectMongo, MongoConnectionHandle, TenantContext, InMemoryEventBus, DomainEvent } from '@onebridge/shared';
import { MongoImportJobRepository } from '../src/infrastructure/mongo-import-job.repository';
import { MongoSeatRepository } from '../src/infrastructure/mongo-seat.repository';
import { MongoOrganizationRepository } from '../src/infrastructure/mongo-organization.repository';
import { MongoBranchRepository } from '../src/infrastructure/mongo-branch.repository';
import { MongoDepartmentRepository } from '../src/infrastructure/mongo-department.repository';
import { MongoCustomFieldRepository } from '../src/infrastructure/mongo-custom-field.repository';
import { MongoCounterRepository } from '../src/infrastructure/mongo-counter.repository';
import { MongoAuditRepository } from '../src/infrastructure/mongo-audit.repository';
import { CounterService } from '../src/application/counter.service';
import { ImportService } from '../src/application/import.service';

const TENANT_ID = 'TENANT-IMPORT-EXEC-TEST';

describe('F15 Import Confirmation, Batch Execution & Benchmark', () => {
  let mongod: MongoMemoryServer;
  let connectionHandle: MongoConnectionHandle;

  let importJobRepo: MongoImportJobRepository;
  let seatRepo: MongoSeatRepository;
  let orgRepo: MongoOrganizationRepository;
  let branchRepo: MongoBranchRepository;
  let departmentRepo: MongoDepartmentRepository;
  let customFieldRepo: MongoCustomFieldRepository;
  let counterRepo: MongoCounterRepository;
  let counterService: CounterService;
  let auditRepo: MongoAuditRepository;
  let eventBus: InMemoryEventBus;
  let importService: ImportService;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connectionHandle = await connectMongo(mongod.getUri(), 'onebridge_import_exec_test');
  });

  afterAll(async () => {
    await disconnectMongo();
    await mongod.stop();
  });

  beforeEach(async () => {
    const db = connectionHandle._getInternalDb();
    await db.collection('import_jobs').deleteMany({});
    await db.collection('seats').deleteMany({});
    await db.collection('organizations').deleteMany({});
    await db.collection('branches').deleteMany({});
    await db.collection('departments').deleteMany({});
    await db.collection('custom_field_definitions').deleteMany({});
    await db.collection('counters').deleteMany({});
    await db.collection('audit_logs').deleteMany({});

    importJobRepo = new MongoImportJobRepository(db);
    seatRepo = new MongoSeatRepository(db);
    orgRepo = new MongoOrganizationRepository(db);
    branchRepo = new MongoBranchRepository(db);
    departmentRepo = new MongoDepartmentRepository(db);
    customFieldRepo = new MongoCustomFieldRepository(db);
    counterRepo = new MongoCounterRepository(db);
    counterService = new CounterService(counterRepo, orgRepo);
    auditRepo = new MongoAuditRepository(db);
    eventBus = new InMemoryEventBus();

    importService = new ImportService(
      importJobRepo,
      seatRepo,
      orgRepo,
      branchRepo,
      departmentRepo,
      customFieldRepo,
      eventBus,
      counterService,
      auditRepo
    );

    // Seed organization with business plan (up to 1,000 seats)
    await TenantContext.run(TENANT_ID, async () => {
      await orgRepo.save({
        id: TENANT_ID,
        businessId: 'OB-EXEC-001',
        name: 'Bulk Scale Corp',
        slug: 'bulk-scale',
        plan: 'business',
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });
  });

  it('confirms preview and creates seats synchronously or via batch execution', async () => {
    const csvData = [
      'name,designation,mobile,email',
      'Priya Sharma,Senior Designer,9876543210,priya@example.com',
      'Rajesh Patel,VP Engineering,9876543211,rajesh@example.com',
    ].join('\n');

    const preview = await importService.previewImport({
      tenantId: TENANT_ID,
      fileBase64: Buffer.from(csvData, 'utf-8').toString('base64'),
      filename: 'two_staff.csv',
      userRole: 'Admin',
    });

    const publishedEvents: DomainEvent[] = [];
    eventBus.subscribe('import.completed', async (ev) => {
      publishedEvents.push(ev);
    });

    const confirmRes = await importService.confirmImport(
      TENANT_ID,
      preview.jobId,
      { sendInvites: true },
      'Admin'
    );

    expect(confirmRes.status).toBe('pending');
    expect(confirmRes.totalRows).toBe(2);

    // Directly invoke executeImportBatch to verify deterministic batch completion
    await importService.executeImportBatch(TENANT_ID, preview.jobId);

    const status = await importService.getImportJob(TENANT_ID, preview.jobId);
    expect(status.status).toBe('completed');
    expect(status.successfulRows).toBe(2);
    expect(status.failedRows).toBe(0);

    // Verify seats were created in database with canonical derived IDs and 'invited' status
    const seats = await TenantContext.run(TENANT_ID, () => seatRepo.listSeats());
    expect(seats.length).toBe(2);
    expect(seats[0].id).toBe('OB-EXEC-001-E0001');
    expect(seats[0].status).toBe('invited');
    expect(seats[0].title).toBe('Senior Designer');
    expect(seats[1].id).toBe('OB-EXEC-001-E0002');
    expect(seats[1].status).toBe('invited');
    expect(seats[1].title).toBe('VP Engineering');

    // Verify import.completed event was published
    expect(publishedEvents.length).toBe(1);
    expect(publishedEvents[0].payload.successfulRows).toBe(2);
  });

  it('rejects confirming an already confirmed or completed import job', async () => {
    const csvData = ['name,designation,mobile', 'Employee One,Staff,9111111111'].join('\n');

    const preview = await importService.previewImport({
      tenantId: TENANT_ID,
      fileBase64: Buffer.from(csvData, 'utf-8').toString('base64'),
      filename: 'staff.csv',
      userRole: 'Admin',
    });

    await importService.confirmImport(TENANT_ID, preview.jobId, { sendInvites: false });

    await expect(
      importService.confirmImport(TENANT_ID, preview.jobId, { sendInvites: false })
    ).rejects.toThrow(/already in status "pending"/i);

    // Complete the batch so it doesn't leak into subsequent tests
    await importService.executeImportBatch(TENANT_ID, preview.jobId);
  });

  it('benchmark: parses, previews, and imports 1,000 employee seats in <= 60 seconds', async () => {
    // Ensure clean state for the 1,000 seat capacity check
    await connectionHandle._getInternalDb().collection('seats').deleteMany({});

    const rows = ['name,designation,department,branch,mobile,email'];
    for (let i = 1; i <= 1000; i++) {
      const mobileNum = `98${String(i).padStart(8, '0')}`;
      rows.push(`Employee ${i},Software Engineer,Engineering,Mumbai,${mobileNum},emp${i}@example.com`);
    }
    const csvData = rows.join('\n');

    const startTime = Date.now();

    const preview = await importService.previewImport({
      tenantId: TENANT_ID,
      fileBase64: Buffer.from(csvData, 'utf-8').toString('base64'),
      filename: '1000_employees.csv',
      userRole: 'Admin',
    });

    expect(preview.totalRows).toBe(1000);
    expect(preview.validRows).toBe(1000);

    await importService.confirmImport(TENANT_ID, preview.jobId, { sendInvites: false });
    await importService.executeImportBatch(TENANT_ID, preview.jobId);

    const elapsedMs = Date.now() - startTime;
    const elapsedSeconds = elapsedMs / 1000;

    const job = await importService.getImportJob(TENANT_ID, preview.jobId);
    expect(job.status).toBe('completed');
    expect(job.successfulRows).toBe(1000);

    // Requirement: 1,000 rows imported in <= 60 seconds
    expect(elapsedSeconds).toBeLessThan(60);
  }, 70000);

  it('enforces idempotency: confirming the same file hash twice does not create duplicate seats', async () => {
    const csvData = [
      'name,designation,mobile,email',
      'Idempotent User,Analyst,9777777777,idem@example.com',
    ].join('\n');

    const preview1 = await importService.previewImport({
      tenantId: TENANT_ID,
      fileBase64: Buffer.from(csvData, 'utf-8').toString('base64'),
      filename: 'idem.csv',
      userRole: 'Admin',
    });

    await importService.confirmImport(TENANT_ID, preview1.jobId, { sendInvites: false });
    await importService.executeImportBatch(TENANT_ID, preview1.jobId);

    const initialSeats = await TenantContext.run(TENANT_ID, () => seatRepo.listSeats());
    const countBefore = initialSeats.length;

    // Second upload of identical file
    const preview2 = await importService.previewImport({
      tenantId: TENANT_ID,
      fileBase64: Buffer.from(csvData, 'utf-8').toString('base64'),
      filename: 'idem_again.csv',
      userRole: 'Admin',
    });

    const confirm2 = await importService.confirmImport(TENANT_ID, preview2.jobId, { sendInvites: false });
    expect(confirm2.status).toBe('completed');

    const seatsAfter = await TenantContext.run(TENANT_ID, () => seatRepo.listSeats());
    expect(seatsAfter.length).toBe(countBefore);
  });

  it('generates downloadable result report CSV with itemized created, skipped, and failed statuses', async () => {
    const csvData = [
      'name,designation,mobile,email',
      '=cmd|123,Architect,9666666661,valid1@example.com',
      'Invalid Row,Engineer,not-a-phone,valid2@example.com',
    ].join('\n');

    const preview = await importService.previewImport({
      tenantId: TENANT_ID,
      fileBase64: Buffer.from(csvData, 'utf-8').toString('base64'),
      filename: 'report_test.csv',
      userRole: 'Admin',
    });

    await importService.confirmImport(TENANT_ID, preview.jobId, { sendInvites: false });
    await importService.executeImportBatch(TENANT_ID, preview.jobId);

    const reportCsv = await importService.getImportResultReportCsv(TENANT_ID, preview.jobId);
    expect(reportCsv).toContain('Row Number,Name,Designation,Branch,Department,Mobile,Email,Status,Reason');
    // First row was sanitized with single quote for formula injection
    expect(reportCsv).toContain("'=cmd|123");
    expect(reportCsv).toContain('created');
    // Second row was skipped
    expect(reportCsv).toContain('skipped');
    expect(reportCsv).toContain('Invalid Indian mobile');
  });

  it('claims pending job atomically and coalesces concurrent executeImportBatch calls', async () => {
    const csvData = [
      'name,designation,mobile,email',
      'Concurrent One,Manager,9555555551,conc1@example.com',
      'Concurrent Two,Analyst,9555555552,conc2@example.com',
    ].join('\n');

    const seatCreatedEvents: DomainEvent[] = [];
    eventBus.subscribe('seat.created', async (ev) => {
      seatCreatedEvents.push(ev);
    });

    const preview = await importService.previewImport({
      tenantId: TENANT_ID,
      fileBase64: Buffer.from(csvData, 'utf-8').toString('base64'),
      filename: 'concurrent_exec.csv',
      userRole: 'Admin',
    });

    await importService.confirmImport(TENANT_ID, preview.jobId, { sendInvites: false });

    await Promise.all([
      importService.executeImportBatch(TENANT_ID, preview.jobId),
      importService.executeImportBatch(TENANT_ID, preview.jobId),
    ]);

    const job = await importService.getImportJob(TENANT_ID, preview.jobId);
    expect(job.status).toBe('completed');
    expect(job.successfulRows).toBe(2);

    const seats = await TenantContext.run(TENANT_ID, () => seatRepo.listSeats());
    expect(seats).toHaveLength(2);
    expect(seatCreatedEvents).toHaveLength(2);
    const createdSeatIds = new Set(seatCreatedEvents.map((ev) => String(ev.payload.seatId)));
    expect(createdSeatIds.size).toBe(2);
  });
});
