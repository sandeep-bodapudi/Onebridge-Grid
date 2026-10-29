import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, FakeEventBus } from '@onebridge/shared';
import {
  PrivacyService,
  DEFAULT_PRIVACY_SETTINGS,
  MongoPrivacySettingsRepository,
  MongoDataExportRepository,
  MongoDeletionRequestRepository,
  MongoGrievanceRepository,
  MongoMemberProfileRepository,
  MongoWorkHistoryRepository,
  MEMBER_NOTICE_VERSION,
} from '../src/index.js';

describe('N10 Privacy, Export, Deletion and Grievance', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let service: PrivacyService;
  let privacyRepo: MongoPrivacySettingsRepository;
  let exportRepo: MongoDataExportRepository;
  let deletionRepo: MongoDeletionRequestRepository;
  let grievanceRepo: MongoGrievanceRepository;
  let profilesRepo: MongoMemberProfileRepository;
  let workRepo: MongoWorkHistoryRepository;
  let bus: FakeEventBus;

  const published = () =>
    bus.calls.map((c) => (c.args as { event: { type: string; payload: Record<string, unknown> } }).event);

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
    privacyRepo = new MongoPrivacySettingsRepository(handle);
    exportRepo = new MongoDataExportRepository(handle);
    deletionRepo = new MongoDeletionRequestRepository(handle);
    grievanceRepo = new MongoGrievanceRepository(handle);
    profilesRepo = new MongoMemberProfileRepository(handle);
    workRepo = new MongoWorkHistoryRepository(handle);
    bus = new FakeEventBus();
    service = new PrivacyService(
      privacyRepo,
      exportRepo,
      deletionRepo,
      grievanceRepo,
      profilesRepo,
      workRepo,
      bus
    );
  });

  afterAll(async () => {
    await handle.close();
    await mongod.stop();
  });

  beforeEach(async () => {
    bus.calls.length = 0;
    const db = handle._getInternalDb();
    await Promise.all(
      ['privacy_settings', 'data_exports', 'deletion_requests', 'grievances', 'member_profiles', 'work_history'].map((c) =>
        db.collection(c).deleteMany({})
      )
    );
  });

  describe('1. Member Privacy Settings', () => {
    it('returns default settings when none have been set', async () => {
      const settings = await service.getPrivacy('person-1');
      expect(settings).toEqual(DEFAULT_PRIVACY_SETTINGS);
      expect(settings.profileVisibility).toBe('members');
      expect(settings.whoCanMessage).toBe('everyone');
      expect(settings.whoCanRequestCall).toBe('nobody');
      expect(settings.readReceipts).toBe(true);
      expect(settings.showOnline).toBe(true);
    });

    it('updates privacy settings and publishes member.privacy_changed with changed keys', async () => {
      const updated = await service.updatePrivacy('person-1', {
        whoCanMessage: 'followed_and_verified',
        whoCanRequestCall: 'followed',
        showOnline: false,
      });

      expect(updated.whoCanMessage).toBe('followed_and_verified');
      expect(updated.whoCanRequestCall).toBe('followed');
      expect(updated.showOnline).toBe(false);
      expect(updated.readReceipts).toBe(true); // preserved

      const events = published();
      expect(events.length).toBe(1);
      expect(events[0].type).toBe('member.privacy_changed');
      const payload = events[0].payload as Record<string, unknown>;
      expect(payload.personId).toBe('person-1');
      expect(payload.changedSettings).toEqual(
        expect.arrayContaining(['whoCanMessage', 'whoCanRequestCall', 'showOnline'])
      );
    });

    it('rejects invalid privacy options', async () => {
      await expect(
        service.updatePrivacy('person-1', { whoCanMessage: 'aliens' as unknown as 'everyone' })
      ).rejects.toThrow(/whoCanMessage/);

      await expect(
        service.updatePrivacy('person-1', { whoCanRequestCall: 'anybody' as unknown as 'nobody' })
      ).rejects.toThrow(/whoCanRequestCall/);

      await expect(
        service.updatePrivacy('person-1', { profileVisibility: 'hidden' as unknown as 'members' })
      ).rejects.toThrow(/profileVisibility/);
    });
  });

  describe('2. Data Export', () => {
    it('creates an export job containing member profile, work history, and privacy settings', async () => {
      // Seed profile & work
      await profilesRepo.save({
        personId: 'person-exp',
        name: 'Arjun Das',
        handle: 'arjun-das',
        previousHandles: [],
        skills: ['TypeScript', 'Node.js'],
        languages: ['English', 'Hindi'],
        visibility: 'members',
        indexable: false,
        ageConfirmedAt: new Date().toISOString(),
        consents: [{ type: 'member_notice', version: MEMBER_NOTICE_VERSION, acceptedAt: new Date().toISOString() }],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await workRepo.save({
        id: 'work-1',
        personId: 'person-exp',
        source: 'self',
        companyName: 'Acme Corp',
        title: 'Lead Architect',
        startDate: '2022-01-01',
        hidden: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      const job = await service.requestExport('person-exp');
      expect(job.status).toBe('ready');
      expect(job.downloadUrl).toBe(`/me/exports/${job.id}/download`);

      const fetched = await service.getExport('person-exp', job.id);
      expect(fetched.id).toBe(job.id);
      expect(fetched.status).toBe('ready');

      const archive = await service.getExportArchive('person-exp', job.id);
      const parsed = JSON.parse(archive.data);
      expect(parsed.personId).toBe('person-exp');
      expect(parsed.profile.name).toBe('Arjun Das');
      expect(parsed.workHistory[0].companyName).toBe('Acme Corp');
      expect(parsed.privacySettings.profileVisibility).toBe('members');

      const events = published();
      expect(events.some((e) => e.type === 'member.export_requested')).toBe(true);
    });

    it('rejects accessing another member export', async () => {
      const job = await service.requestExport('person-a');
      await expect(service.getExport('person-b', job.id)).rejects.toThrow(/not found/i);
    });
  });

  describe('3. Account Deletion with 14-Day Grace Period', () => {
    it('schedules deletion with 14-day statutory grace period and emits member.deletion_scheduled', async () => {
      const res = await service.scheduleDeletion('person-del', '123456');
      expect(res.status).toBe('scheduled');
      expect(res.scheduledFor).toBeDefined();

      const scheduledDate = new Date(res.scheduledFor!);
      const diffDays = Math.round((scheduledDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      expect(diffDays).toBe(14);

      const events = published();
      expect(events.length).toBe(1);
      expect(events[0].type).toBe('member.deletion_scheduled');
      expect((events[0].payload as Record<string, unknown>).personId).toBe('person-del');
    });

    it('cancels scheduled deletion during grace period', async () => {
      await service.scheduleDeletion('person-del', '654321');
      const cancelRes = await service.cancelDeletion('person-del');
      expect(cancelRes.status).toBe('cancelled');

      const status = await service.getDeletionStatus('person-del');
      expect(status?.status).toBe('cancelled');
    });

    it('executes deletion: erases profile, self work history, and emits member.deleted', async () => {
      await profilesRepo.save({
        personId: 'person-exec',
        name: 'Delete Me',
        handle: 'delete-me',
        previousHandles: [],
        skills: [],
        languages: [],
        visibility: 'members',
        indexable: false,
        ageConfirmedAt: new Date().toISOString(),
        consents: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await workRepo.save({
        id: 'work-self',
        personId: 'person-exec',
        source: 'self',
        companyName: 'Old Shop',
        title: 'Founder',
        startDate: '2020-01-01',
        hidden: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await service.scheduleDeletion('person-exec', '111222');
      bus.calls.length = 0;

      await service.executeDeletion('person-exec');

      const deletedProfile = await profilesRepo.findByPersonId('person-exec');
      expect(deletedProfile).toBeNull();

      const remainingWork = await workRepo.listForPerson('person-exec');
      expect(remainingWork.length).toBe(0);

      const events = published();
      expect(events.some((e) => e.type === 'member.deleted' && (e.payload as Record<string, unknown>).personId === 'person-exec')).toBe(true);
    });
  });

  describe('4. Statutory Grievance Redressal (DPDP Act)', () => {
    it('accepts grievance and issues 24-hour statutory acknowledgment timestamp', async () => {
      const res = await service.submitGrievance(
        'person-user',
        'privacy',
        'I wish to report unauthorized data processing.'
      );

      expect(res.id).toMatch(/^GRV-2026-[A-Z0-9]{6}$/);
      expect(res.acknowledgedBy).toBeDefined();

      const ackDate = new Date(res.acknowledgedBy);
      const diffHours = Math.round((ackDate.getTime() - Date.now()) / (1000 * 60 * 60));
      expect(diffHours).toBe(24);

      const saved = await grievanceRepo.findById(res.id);
      expect(saved).not.toBeNull();
      expect(saved?.category).toBe('privacy');
      expect(saved?.status).toBe('received');
      expect(saved?.personId).toBe('person-user');
    });

    it('rejects invalid grievance category or empty text', async () => {
      await expect(
        service.submitGrievance('person-user', 'invalid_cat' as unknown as 'privacy', 'Hello')
      ).rejects.toThrow(/category/);

      await expect(
        service.submitGrievance('person-user', 'privacy', '')
      ).rejects.toThrow(/text/);
    });
  });
});
