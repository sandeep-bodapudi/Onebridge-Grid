import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { MongoClient, Db } from 'mongodb';
import { TenantContext, InMemoryEventBus } from '@onebridge/shared';
import { MongoImportJobRepository } from '../src/infrastructure/mongo-import-job.repository';
import { MongoSeatRepository } from '../src/infrastructure/mongo-seat.repository';
import { MongoOrganizationRepository } from '../src/infrastructure/mongo-organization.repository';
import { MongoBranchRepository } from '../src/infrastructure/mongo-branch.repository';
import { MongoDepartmentRepository } from '../src/infrastructure/mongo-department.repository';
import { MongoCustomFieldRepository } from '../src/infrastructure/mongo-custom-field.repository';
import { ImportService } from '../src/application/import.service';

const TENANT_ID = 'TENANT-IMPORT-EXEC-TEST';

describe('F15 Import Confirmation, Batch Execution & Benchmark', () => {
  let mongod: MongoMemoryServer;
  let client: MongoClient;
  let db: Db;

  let importJobRepo: MongoImportJobRepository;
  let seatRepo: MongoSeatRepository;
  let orgRepo: MongoOrganizationRepository;
  let branchRepo: MongoBranchRepository;
  let departmentRepo: MongoDepartmentRepository;
  let customFieldRepo: MongoCustomFieldRepository;
  let eventBus: InMemoryEventBus;
  let importService: ImportService;

  beforeEach(async () => {
    mongod = await MongoMemoryServer.create();
    client = new MongoClient(mongod.getUri());
    await client.connect();
    db = client.db('onebridge_test');

    importJobRepo = new MongoImportJobRepository(db);
    seatRepo = new MongoSeatRepository(db);
    orgRepo = new MongoOrganizationRepository(db);
    branchRepo = new MongoBranchRepository(db);
    departmentRepo = new MongoDepartmentRepository(db);
    customFieldRepo = new MongoCustomFieldRepository(db);
    eventBus = new InMemoryEventBus();

    importService = new ImportService(
      importJobRepo,
      seatRepo,
      orgRepo,
      branchRepo,
      departmentRepo,
      customFieldRepo,
      eventBus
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

  afterEach(async () => {
    await client.close();
    await mongod.stop();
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

    const publishedEvents: any[] = [];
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

    // Verify seats were created in database with 'invited' status
    const seats = await TenantContext.run(TENANT_ID, () => seatRepo.listSeats());
    expect(seats.length).toBe(2);
    expect(seats[0].status).toBe('invited');
    expect(seats[0].title).toBe('Senior Designer');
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
  });

  it('benchmark: parses, previews, and imports 1,000 employee seats in <= 60 seconds', async () => {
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
});
