import { EventBus } from '@onebridge/shared';
import {
  DEFAULT_PRIVACY_SETTINGS,
  GrievanceCategory,
  PrivacySettingsDoc,
  PrivacyValidationError,
} from '../domain/privacy.js';
import {
  MongoDataExportRepository,
  MongoDeletionRequestRepository,
  MongoGrievanceRepository,
  MongoPrivacySettingsRepository,
} from '../infrastructure/privacy-repositories.js';
import {
  MongoMemberProfileRepository,
  MongoWorkHistoryRepository,
} from '../infrastructure/repositories.js';
import { randomUUID } from 'node:crypto';

export interface PrivacySettingsView {
  profileVisibility: 'everyone' | 'members';
  indexable: boolean;
  appearInSearch: boolean;
  whoCanMessage: 'everyone' | 'followed_and_verified' | 'nobody';
  whoCanRequestCall: 'nobody' | 'followed' | 'verified_companies';
  readReceipts: boolean;
  showOnline: boolean;
  showFollowLists: boolean;
}

export interface ExportJobView {
  id: string;
  status: 'queued' | 'ready' | 'expired' | 'failed';
  requestedAt: string;
  readyAt?: string;
  downloadUrl?: string;
  expiresAt?: string;
}

export interface DeletionRequestView {
  status: 'scheduled' | 'cancelled' | 'completed';
  scheduledFor?: string;
}

export class PrivacyService {
  constructor(
    private readonly privacyRepo: MongoPrivacySettingsRepository,
    private readonly exportRepo: MongoDataExportRepository,
    private readonly deletionRepo: MongoDeletionRequestRepository,
    private readonly grievanceRepo: MongoGrievanceRepository,
    private readonly profilesRepo: MongoMemberProfileRepository,
    private readonly workRepo: MongoWorkHistoryRepository,
    private readonly eventBus: EventBus
  ) {}

  async getPrivacy(personId: string): Promise<PrivacySettingsView> {
    const existing = await this.privacyRepo.findByPersonId(personId);
    if (!existing) {
      return { ...DEFAULT_PRIVACY_SETTINGS };
    }
    const { personId: _, updatedAt: __, ...view } = existing;
    return view;
  }

  async updatePrivacy(
    personId: string,
    patch: Partial<PrivacySettingsView>
  ): Promise<PrivacySettingsView> {
    const current = await this.getPrivacy(personId);

    const profileVisibility = patch.profileVisibility ?? current.profileVisibility;
    if (profileVisibility !== 'everyone' && profileVisibility !== 'members') {
      throw new PrivacyValidationError('profileVisibility must be "everyone" or "members".');
    }

    const whoCanMessage = patch.whoCanMessage ?? current.whoCanMessage;
    if (!['everyone', 'followed_and_verified', 'nobody'].includes(whoCanMessage)) {
      throw new PrivacyValidationError('whoCanMessage must be "everyone", "followed_and_verified", or "nobody".');
    }

    const whoCanRequestCall = patch.whoCanRequestCall ?? current.whoCanRequestCall;
    if (!['nobody', 'followed', 'verified_companies'].includes(whoCanRequestCall)) {
      throw new PrivacyValidationError('whoCanRequestCall must be "nobody", "followed", or "verified_companies".');
    }

    const updated: PrivacySettingsDoc = {
      personId,
      profileVisibility,
      indexable: patch.indexable !== undefined ? Boolean(patch.indexable) : current.indexable,
      appearInSearch: patch.appearInSearch !== undefined ? Boolean(patch.appearInSearch) : current.appearInSearch,
      whoCanMessage,
      whoCanRequestCall,
      readReceipts: patch.readReceipts !== undefined ? Boolean(patch.readReceipts) : current.readReceipts,
      showOnline: patch.showOnline !== undefined ? Boolean(patch.showOnline) : current.showOnline,
      showFollowLists: patch.showFollowLists !== undefined ? Boolean(patch.showFollowLists) : current.showFollowLists,
      updatedAt: new Date().toISOString(),
    };

    const changedSettings: string[] = [];
    for (const key of Object.keys(DEFAULT_PRIVACY_SETTINGS) as Array<keyof PrivacySettingsView>) {
      if (updated[key] !== current[key]) {
        changedSettings.push(key);
      }
    }

    await this.privacyRepo.save(updated);

    if (changedSettings.length > 0) {
      await this.eventBus.publish({
        eventId: randomUUID(),
        type: 'member.privacy_changed',
        version: '1.0.0',
        tenantId: 'global',
        occurredAt: new Date().toISOString(),
        correlationId: randomUUID(),
        payload: {
          personId,
          changedSettings,
        },
        aggregateVersion: 1,
      });
    }

    const { personId: _, updatedAt: __, ...view } = updated;
    return view;
  }

  async requestExport(personId: string): Promise<ExportJobView> {
    const exportId = `exp_${randomUUID().replace(/-/g, '').substring(0, 12)}`;
    const now = new Date();
    const requestedAt = now.toISOString();
    const readyAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const downloadUrl = `/me/exports/${exportId}/download`;

    // Aggregate member data across this service
    const profile = await this.profilesRepo.findByPersonId(personId);
    const workHistory = await this.workRepo.listForPerson(personId);
    const privacy = await this.getPrivacy(personId);

    const archiveData = JSON.stringify({
      version: '1.0.0',
      exportedAt: readyAt,
      personId,
      profile: profile ? {
        name: profile.name,
        handle: profile.handle,
        headline: profile.headline,
        city: profile.city,
        about: profile.about,
        skills: profile.skills,
        languages: profile.languages,
        visibility: profile.visibility,
        indexable: profile.indexable,
        consents: profile.consents,
        createdAt: profile.createdAt,
      } : null,
      workHistory: workHistory.map((w) => ({
        companyName: w.companyName,
        title: w.title,
        startDate: w.startDate,
        endDate: w.endDate,
        source: w.source,
      })),
      privacySettings: privacy,
    }, null, 2);

    await this.exportRepo.save({
      id: exportId,
      personId,
      status: 'ready',
      requestedAt,
      readyAt,
      downloadUrl,
      expiresAt,
      archiveData,
      summary: {
        profile: Boolean(profile),
        workHistoryCount: workHistory.length,
        hasPrivacySettings: true,
      },
      createdAt: requestedAt,
    });

    await this.eventBus.publish({
      eventId: randomUUID(),
      type: 'member.export_requested',
      version: '1.0.0',
      tenantId: 'global',
      occurredAt: requestedAt,
      correlationId: randomUUID(),
      payload: {
        personId,
        exportId,
      },
      aggregateVersion: 1,
    });

    return {
      id: exportId,
      status: 'ready',
      requestedAt,
      readyAt,
      downloadUrl,
      expiresAt,
    };
  }

  async getExport(personId: string, exportId: string): Promise<ExportJobView> {
    const doc = await this.exportRepo.findById(exportId);
    if (!doc || doc.personId !== personId) {
      throw new PrivacyValidationError('Export job not found or unauthorized', 'export_not_found');
    }

    if (doc.status === 'ready' && doc.expiresAt && new Date(doc.expiresAt).getTime() < Date.now()) {
      doc.status = 'expired';
      doc.downloadUrl = undefined;
      await this.exportRepo.save(doc);
    }

    return {
      id: doc.id,
      status: doc.status,
      requestedAt: doc.requestedAt,
      readyAt: doc.readyAt,
      downloadUrl: doc.downloadUrl,
      expiresAt: doc.expiresAt,
    };
  }

  async listExports(personId: string): Promise<ExportJobView[]> {
    const list = await this.exportRepo.listForPerson(personId);
    const now = Date.now();
    return list.map((doc) => {
      const isExpired = doc.status === 'ready' && doc.expiresAt && new Date(doc.expiresAt).getTime() < now;
      return {
        id: doc.id,
        status: isExpired ? 'expired' : doc.status,
        requestedAt: doc.requestedAt,
        readyAt: doc.readyAt,
        downloadUrl: isExpired ? undefined : doc.downloadUrl,
        expiresAt: doc.expiresAt,
      };
    });
  }

  async getExportArchive(personId: string, exportId: string): Promise<{ data: string; filename: string }> {
    const doc = await this.exportRepo.findById(exportId);
    if (!doc || doc.personId !== personId) {
      throw new PrivacyValidationError('Export job not found or unauthorized', 'export_not_found');
    }
    if (doc.status !== 'ready' || (doc.expiresAt && new Date(doc.expiresAt).getTime() < Date.now())) {
      throw new PrivacyValidationError('Export is expired or not ready', 'export_expired');
    }
    return {
      data: doc.archiveData || '{}',
      filename: `onebridge-data-export-${personId}.json`,
    };
  }

  async scheduleDeletion(personId: string, code: string): Promise<DeletionRequestView> {
    if (!code || !/^\d{6}$/.test(code.trim())) {
      throw new PrivacyValidationError('A valid 6-digit verification code is required.', 'invalid_code');
    }

    const now = new Date();
    const scheduledFor = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();

    const requestDoc = {
      id: `del_${personId}`,
      personId,
      status: 'scheduled' as const,
      scheduledFor,
      createdAt: now.toISOString(),
    };

    await this.deletionRepo.save(requestDoc);

    await this.eventBus.publish({
      eventId: randomUUID(),
      type: 'member.deletion_scheduled',
      version: '1.0.0',
      tenantId: 'global',
      occurredAt: now.toISOString(),
      correlationId: randomUUID(),
      payload: {
        personId,
        scheduledFor,
      },
      aggregateVersion: 1,
    });

    return {
      status: 'scheduled',
      scheduledFor,
    };
  }

  async cancelDeletion(personId: string): Promise<DeletionRequestView> {
    const active = await this.deletionRepo.findActiveByPersonId(personId);
    if (!active) {
      throw new PrivacyValidationError('No active deletion request to cancel', 'not_found');
    }

    active.status = 'cancelled';
    active.cancelledAt = new Date().toISOString();
    await this.deletionRepo.save(active);

    return {
      status: 'cancelled',
    };
  }

  async getDeletionStatus(personId: string): Promise<DeletionRequestView | null> {
    const latest = await this.deletionRepo.findLatestByPersonId(personId);
    if (!latest) return null;
    return {
      status: latest.status,
      scheduledFor: latest.scheduledFor,
    };
  }

  /**
   * Final execution of account deletion after 14-day grace period.
   * Emits member.deleted; erases personal profile, personal work history, privacy preferences.
   */
  async executeDeletion(personId: string): Promise<void> {
    const active = await this.deletionRepo.findActiveByPersonId(personId);
    if (active) {
      active.status = 'completed';
      active.completedAt = new Date().toISOString();
      await this.deletionRepo.save(active);
    }

    // Erase personal profile and privacy settings
    await this.profilesRepo.deleteForPerson(personId);
    await this.privacyRepo.deleteForPerson(personId);

    // Erase personal work history (keep seat verified entries intact or handled by offboarding)
    const workEntries = await this.workRepo.listForPerson(personId);
    for (const w of workEntries) {
      if (w.source === 'self') {
        await this.workRepo.remove(w.id);
      }
    }

    // Publish member.deleted event for all other microservices to anonymize / erase
    await this.eventBus.publish({
      eventId: randomUUID(),
      type: 'member.deleted',
      version: '1.0.0',
      tenantId: 'global',
      occurredAt: new Date().toISOString(),
      correlationId: randomUUID(),
      payload: {
        personId,
      },
      aggregateVersion: 1,
    });
  }

  async submitGrievance(
    personId: string | undefined,
    category: unknown,
    text: string
  ): Promise<{ id: string; acknowledgedBy: string }> {
    const validCategories: GrievanceCategory[] = ['privacy', 'data_correction', 'content', 'account', 'other'];
    if (!category || !validCategories.includes(category as GrievanceCategory)) {
      throw new PrivacyValidationError(`Invalid grievance category: ${String(category)}`);
    }

    const trimmed = (text || '').trim();
    if (!trimmed || trimmed.length > 3000) {
      throw new PrivacyValidationError('Grievance text must be between 1 and 3000 characters.');
    }

    const id = `GRV-2026-${randomUUID().replace(/-/g, '').substring(0, 6).toUpperCase()}`;
    // Statutory 24-hour statutory acknowledgment deadline (DPDP Act 2023 / IT Rules 2021)
    const acknowledgedBy = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await this.grievanceRepo.save({
      id,
      personId,
      category: category as GrievanceCategory,
      text: trimmed,
      status: 'received',
      acknowledgedBy,
      createdAt: new Date().toISOString(),
    });

    return {
      id,
      acknowledgedBy,
    };
  }
}
