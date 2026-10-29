import { ProfileVisibility } from './member-profile.js';

export interface PrivacySettingsDoc {
  personId: string;
  profileVisibility: ProfileVisibility;
  indexable: boolean;
  appearInSearch: boolean;
  whoCanMessage: 'everyone' | 'followed_and_verified' | 'nobody';
  whoCanRequestCall: 'nobody' | 'followed' | 'verified_companies';
  readReceipts: boolean;
  showOnline: boolean;
  showFollowLists: boolean;
  updatedAt: string;
}

export const DEFAULT_PRIVACY_SETTINGS: Omit<PrivacySettingsDoc, 'personId' | 'updatedAt'> = {
  profileVisibility: 'members',
  indexable: false,
  appearInSearch: true,
  whoCanMessage: 'everyone',
  whoCanRequestCall: 'nobody',
  readReceipts: true,
  showOnline: true,
  showFollowLists: true,
};

export interface DataExportDoc {
  id: string;
  personId: string;
  status: 'queued' | 'ready' | 'expired' | 'failed';
  requestedAt: string;
  readyAt?: string;
  downloadUrl?: string;
  expiresAt?: string;
  archiveData?: string;
  summary?: {
    profile: boolean;
    workHistoryCount: number;
    hasPrivacySettings: boolean;
  };
  createdAt: string;
}

export interface DeletionRequestDoc {
  id: string;
  personId: string;
  status: 'scheduled' | 'cancelled' | 'completed';
  scheduledFor: string;
  createdAt: string;
  cancelledAt?: string;
  completedAt?: string;
}

export type GrievanceCategory = 'privacy' | 'data_correction' | 'content' | 'account' | 'other';

export interface GrievanceDoc {
  id: string;
  personId?: string;
  category: GrievanceCategory;
  text: string;
  status: 'received' | 'in_review' | 'resolved';
  acknowledgedBy: string;
  createdAt: string;
}

export class PrivacyValidationError extends Error {
  constructor(message: string, public readonly code: string = 'invalid_privacy_input') {
    super(message);
    this.name = 'PrivacyValidationError';
  }
}
