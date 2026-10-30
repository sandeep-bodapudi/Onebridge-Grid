import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, disconnectMongo, MongoConnectionHandle, TenantContext, InMemoryEventBus } from '@onebridge/shared';
import { MongoImportJobRepository } from '../src/infrastructure/mongo-import-job.repository';
import { MongoSeatRepository } from '../src/infrastructure/mongo-seat.repository';
import { MongoOrganizationRepository } from '../src/infrastructure/mongo-organization.repository';
import { MongoBranchRepository } from '../src/infrastructure/mongo-branch.repository';
import { MongoDepartmentRepository } from '../src/infrastructure/mongo-department.repository';
import { MongoCustomFieldRepository } from '../src/infrastructure/mongo-custom-field.repository';
import { ImportService } from '../src/application/import.service';

const TENANT_ID = 'TENANT-IMPORT-TEST';

describe('F15 ImportService: previewImport & validations', () => {
  let mongod: MongoMemoryServer;
  let connectionHandle: MongoConnectionHandle;

  let importJobRepo: MongoImportJobRepository;
  let seatRepo: MongoSeatRepository;
  let orgRepo: MongoOrganizationRepository;
  let branchRepo: MongoBranchRepository;
  let departmentRepo: MongoDepartmentRepository;
  let customFieldRepo: MongoCustomFieldRepository;
  let eventBus: InMemoryEventBus;
  let importService: ImportService;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connectionHandle = await connectMongo(mongod.getUri(), 'onebridge_import_preview_test');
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

    // Seed organization with starter plan (max 5 seats)
    await TenantContext.run(TENANT_ID, async () => {
      await orgRepo.save({
        id: TENANT_ID,
        businessId: 'OB-TEST-001',
        name: 'Test Imports Inc',
        slug: 'test-imports',
        plan: 'starter',
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Seed an existing branch
      await branchRepo.save({
        id: 'BR-MUMBAI',
        tenantId: TENANT_ID,
        name: 'Mumbai HQ',
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });
  });

  it('generates dry-run preview and detects database duplicate mobiles', async () => {
    // Seed an existing seat in company
    await TenantContext.run(TENANT_ID, async () => {
      await seatRepo.save({
        id: 'SEAT-EXISTING',
        tenantId: TENANT_ID,
        title: 'Existing Staff',
        status: 'active',
        personId: 'P-100',
        businessId: 'OB-TEST-001-S001',
        holder: {
          name: 'Existing Member',
          phone: '+919876543210',
          email: 'existing@example.com',
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    const csvData = [
      'name,designation,mobile,email',
      'New Employee,Engineer,9123456780,new@example.com',
      'Clashing Employee,Manager,9876543210,another@example.com',
    ].join('\n');

    const result = await importService.previewImport({
      tenantId: TENANT_ID,
      fileBase64: Buffer.from(csvData, 'utf-8').toString('base64'),
      filename: 'staff.csv',
      userRole: 'Admin',
    });

    expect(result.totalRows).toBe(2);
    expect(result.validRows).toBe(1);
    expect(result.invalidRows).toBe(1);

    const clashingRow = result.previewRows[1];
    expect(clashingRow.status).toBe('invalid');
    expect(
      clashingRow.errors.some((e) => e.column === 'mobile' && e.message.includes('already exists in company'))
    ).toBe(true);
    expect(result.jobId).toBeDefined();

    // Verify saved preview in DB
    const savedJob = await TenantContext.run(TENANT_ID, () => importJobRepo.findById(result.jobId));
    expect(savedJob?.status).toBe('preview');
  });

  it('enforces Branch Manager scope restrictions', async () => {
    const csvData = [
      'name,designation,branch,mobile',
      'Mumbai Staff,Engineer,Mumbai HQ,9123456781',
      'Delhi Staff,Analyst,Delhi Office,9123456782',
    ].join('\n');

    const result = await importService.previewImport({
      tenantId: TENANT_ID,
      fileBase64: Buffer.from(csvData, 'utf-8').toString('base64'),
      filename: 'branch_staff.csv',
      branchId: 'BR-MUMBAI',
      userRole: 'BranchManager',
    });

    expect(result.totalRows).toBe(2);
    expect(result.validRows).toBe(1);
    expect(result.invalidRows).toBe(1);

    const unauthorizedRow = result.previewRows[1];
    expect(unauthorizedRow.status).toBe('invalid');
    expect(
      unauthorizedRow.errors.some((e) => e.column === 'branch' && e.message.includes('Branch Manager'))
    ).toBe(true);
  });

  it('computes planCapacity and flags wouldExceed when seats limit is reached', async () => {
    // Seed 4 active seats (out of 5 allowed on starter plan)
    await TenantContext.run(TENANT_ID, async () => {
      for (let i = 1; i <= 4; i++) {
        await seatRepo.save({
          id: `SEAT-${i}`,
          tenantId: TENANT_ID,
          title: `Staff ${i}`,
          status: 'active',
          personId: `P-${i}`,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    });

    const csvData = [
      'name,designation,mobile',
      'Staff A,Engineer,9111111111',
      'Staff B,Designer,9222222222',
    ].join('\n');

    const result = await importService.previewImport({
      tenantId: TENANT_ID,
      fileBase64: Buffer.from(csvData, 'utf-8').toString('base64'),
      filename: 'capacity.csv',
      userRole: 'Admin',
    });

    expect(result.planCapacity).toEqual({
      allowed: 5,
      current: 4,
      wouldExceed: true,
    });
  });
});
