import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { connectMongo, disconnectMongo, MongoConnectionHandle, TenantContext, InMemoryEventBus } from '@onebridge/shared';
import { MongoSeatRepository } from '../src/infrastructure/mongo-seat.repository.js';
import { MongoOrganizationRepository } from '../src/infrastructure/mongo-organization.repository.js';
import { MongoAuditRepository } from '../src/infrastructure/mongo-audit.repository.js';
import { MongoBulkJobRepository } from '../src/infrastructure/mongo-bulk-job.repository.js';
import { MongoCustomFieldRepository } from '../src/infrastructure/mongo-custom-field.repository.js';
import { CounterService } from '../src/application/counter.service.js';
import { SeatsService } from '../src/application/seats.service.js';
import { SeatProps } from '../src/domain/seat.js';

const TENANT_A = 'TENANT-BULK-A';
const TENANT_B = 'TENANT-BULK-B';

describe('F15 Bulk Actions & Custom Fields (SeatsService)', () => {
  let mongod: MongoMemoryServer;
  let connectionHandle: MongoConnectionHandle;

  let seatRepo: MongoSeatRepository;
  let orgRepo: MongoOrganizationRepository;
  let auditRepo: MongoAuditRepository;
  let bulkJobRepo: MongoBulkJobRepository;
  let customFieldRepo: MongoCustomFieldRepository;
  let counterService: CounterService;
  let eventBus: InMemoryEventBus;
  let seatsService: SeatsService;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connectionHandle = await connectMongo(mongod.getUri(), 'onebridge_bulk_test');
  });

  afterAll(async () => {
    await disconnectMongo();
    await mongod.stop();
  });

  beforeEach(async () => {
    const db = connectionHandle._getInternalDb();
    await db.collection('seats').deleteMany({});
    await db.collection('organizations').deleteMany({});
    await db.collection('audit_logs').deleteMany({});
    await db.collection('bulk_jobs').deleteMany({});
    await db.collection('custom_field_definitions').deleteMany({});

    seatRepo = new MongoSeatRepository(db);
    orgRepo = new MongoOrganizationRepository(db);
    auditRepo = new MongoAuditRepository(db);
    bulkJobRepo = new MongoBulkJobRepository(db);
    customFieldRepo = new MongoCustomFieldRepository(db);
    counterService = new CounterService(db);
    eventBus = new InMemoryEventBus();

    seatsService = new SeatsService(
      seatRepo,
      orgRepo,
      counterService,
      auditRepo,
      eventBus,
      bulkJobRepo,
      customFieldRepo
    );

    await TenantContext.run(TENANT_A, async () => {
      await orgRepo.save({
        id: TENANT_A,
        businessId: 'OB-BULK-001',
        name: 'Bulk Org',
        slug: 'bulk-org',
        plan: 'business',
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });
  });

  // =========================================================================
  // Bulk Actions
  // =========================================================================
  describe('Bulk Actions Execution', () => {
    beforeEach(async () => {
      await TenantContext.run(TENANT_A, async () => {
        const seats: SeatProps[] = [
          {
            id: 'SEAT-1',
            tenantId: TENANT_A,
            title: 'Staff 1',
            branchId: 'BR-NORTH',
            departmentId: 'DEPT-ENG',
            status: 'active',
            isReadOnly: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          {
            id: 'SEAT-2',
            tenantId: TENANT_A,
            title: 'Staff 2',
            branchId: 'BR-NORTH',
            departmentId: 'DEPT-ENG',
            status: 'invited',
            isReadOnly: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          {
            id: 'SEAT-3',
            tenantId: TENANT_A,
            title: 'Staff 3',
            branchId: 'BR-SOUTH',
            departmentId: 'DEPT-MKTG',
            status: 'active',
            isReadOnly: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ];
        for (const s of seats) {
          await seatRepo.save(s);
        }
      });
    });

    it('Admin can bulk update card template on seats', async () => {
      const result = await seatsService.executeBulkAction(
        TENANT_A,
        { personId: 'ADMIN-1', role: 'admin' },
        {
          seatIds: ['SEAT-1', 'SEAT-2'],
          action: 'change_template',
          payload: { templateId: 'editorial' },
        }
      );

      expect(result.totalRequested).toBe(2);
      expect(result.succeededCount).toBe(2);
      expect(result.failedCount).toBe(0);

      const seat1 = await TenantContext.run(TENANT_A, () => seatRepo.findById('SEAT-1'));
      expect(seat1?.cardBinding?.templateId).toBe('editorial');

      // Verify bulk job record saved in DB
      const job = await TenantContext.run(TENANT_A, () => bulkJobRepo.findById(result.jobId || ''));
      expect(job?.action).toBe('change_template');

      // Verify event published
      const bulkEvent = eventBus.published.find((e) => e.type === 'seat.bulk_action_completed');
      expect(bulkEvent).toBeDefined();
      expect(bulkEvent?.payload).toMatchObject({
        orgId: TENANT_A,
        action: 'change_template',
        totalRequested: 2,
        succeededCount: 2,
      });
    });

    it('Admin can bulk move seats to another branch and department', async () => {
      const result = await seatsService.executeBulkAction(
        TENANT_A,
        { personId: 'ADMIN-1', role: 'admin' },
        {
          seatIds: ['SEAT-1', 'SEAT-3'],
          action: 'move_branch',
          payload: { branchId: 'BR-WEST' },
        }
      );

      expect(result.succeededCount).toBe(2);
      const seat1 = await TenantContext.run(TENANT_A, () => seatRepo.findById('SEAT-1'));
      const seat3 = await TenantContext.run(TENANT_A, () => seatRepo.findById('SEAT-3'));
      expect(seat1?.branchId).toBe('BR-WEST');
      expect(seat3?.branchId).toBe('BR-WEST');
    });

    it('Admin can bulk deactivate seats', async () => {
      const result = await seatsService.executeBulkAction(
        TENANT_A,
        { personId: 'ADMIN-1', role: 'admin' },
        {
          seatIds: ['SEAT-1', 'SEAT-3'],
          action: 'deactivate',
        }
      );

      expect(result.succeededCount).toBe(2);
      const seat1 = await TenantContext.run(TENANT_A, () => seatRepo.findById('SEAT-1'));
      expect(seat1?.status).toBe('inactive');
    });

    it('Branch Manager can execute bulk action only on seats within their branch', async () => {
      // Both SEAT-1 and SEAT-2 are in BR-NORTH
      const result = await seatsService.executeBulkAction(
        TENANT_A,
        { personId: 'BM-1', role: 'branch_manager', branchId: 'BR-NORTH' },
        {
          seatIds: ['SEAT-1', 'SEAT-2'],
          action: 'move_department',
          payload: { departmentId: 'DEPT-DEV' },
        }
      );

      expect(result.succeededCount).toBe(2);
      const seat1 = await TenantContext.run(TENANT_A, () => seatRepo.findById('SEAT-1'));
      expect(seat1?.departmentId).toBe('DEPT-DEV');
    });

    it('Branch Manager is forbidden (403) from bulk actions if any seat is outside their branch', async () => {
      // SEAT-3 is in BR-SOUTH, but manager is for BR-NORTH
      await expect(
        seatsService.executeBulkAction(
          TENANT_A,
          { personId: 'BM-1', role: 'branch_manager', branchId: 'BR-NORTH' },
          {
            seatIds: ['SEAT-1', 'SEAT-3'],
            action: 'deactivate',
          }
        )
      ).rejects.toThrow(ForbiddenException);

      // Verify SEAT-1 was NOT modified (atomic failure)
      const seat1 = await TenantContext.run(TENANT_A, () => seatRepo.findById('SEAT-1'));
      expect(seat1?.status).toBe('active');
    });

    it('Non-admin / regular employee is forbidden (403) from executing bulk actions', async () => {
      await expect(
        seatsService.executeBulkAction(
          TENANT_A,
          { personId: 'EMP-1', role: 'employee' },
          {
            seatIds: ['SEAT-1'],
            action: 'deactivate',
          }
        )
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // =========================================================================
  // Custom Fields CRUD
  // =========================================================================
  describe('Custom Profile Fields CRUD', () => {
    it('creates, lists, and deletes custom employee field definitions', async () => {
      const field = await seatsService.createCustomField(
        TENANT_A,
        {
          key: 'certifications',
          label: 'Certifications',
          type: 'text',
          required: false,
          description: 'Professional licenses and certifications',
        },
        'ADMIN-1'
      );

      expect(field.key).toBe('certifications');
      expect(field.type).toBe('text');

      const all = await seatsService.listCustomFields(TENANT_A);
      expect(all.length).toBe(1);
      expect(all[0].key).toBe('certifications');

      // Duplicate key rejection
      await expect(
        seatsService.createCustomField(
          TENANT_A,
          {
            key: 'certifications',
            label: 'Certifications 2',
            type: 'text',
            required: false,
          },
          'ADMIN-1'
        )
      ).rejects.toThrow(BadRequestException);

      // Delete custom field
      const deleted = await seatsService.deleteCustomField(TENANT_A, 'certifications', 'ADMIN-1');
      expect(deleted).toBe(true);

      const afterDelete = await seatsService.listCustomFields(TENANT_A);
      expect(afterDelete.length).toBe(0);
    });

    it('enforces tenant isolation for custom fields', async () => {
      await seatsService.createCustomField(
        TENANT_A,
        {
          key: 'badge_id',
          label: 'Badge ID',
          type: 'text',
          required: true,
        },
        'ADMIN-1'
      );

      const tenantAFields = await seatsService.listCustomFields(TENANT_A);
      expect(tenantAFields.length).toBe(1);

      const tenantBFields = await seatsService.listCustomFields(TENANT_B);
      expect(tenantBFields.length).toBe(0);
    });
  });
});
