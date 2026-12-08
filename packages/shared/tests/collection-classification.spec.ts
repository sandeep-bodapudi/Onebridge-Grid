import { describe, it, expect } from 'vitest';
import {
  KNOWN_COLLECTIONS,
  ALLOWLISTED_GLOBAL_COLLECTIONS,
  getCollectionClassification,
  TenantScopedRepository,
  GlobalRepository,
} from '../src';
import { Db } from 'mongodb';

describe('Collection Classification Registry & Base Class Guard', () => {
  it('should strictly allowlist only approved global collections', () => {
    const expectedGlobals = [
      'persons',
      'sessions',
      'otp_challenges',
      'issued_id_registries',
      'rate_limits',
      // N01 (D-N01): member profiles belong to the person, not a company, so they have no tenant.
      'member_profiles',
      'work_history',
      // Profiles read models of public company names and seat titles (ADR-0003).
      'profile_org_refs',
      'profile_seat_refs',
      // N04 (D-N04): follow edges connect people and companies across tenants; IDs only.
      'follows',
      'social_company_refs',
      // N03 (D-N03): the directory spans companies and members, built from public profile text only.
      'search_documents',
      // N08 (D-N08): conversations cross tenants (member to member, company to company); text encrypted at rest.
      'conversations',
      'messages',
      'messaging_company_refs',
      'messaging_seat_refs',
      'messaging_follow_refs',
      // D-AUTH-EMAIL: sign-in codes and confirmed devices belong to a person, not a company.
      'email_codes',
      'known_devices',
      // D-MEDIA: media files are shared across companies and members (chat attachments, proofs, exports).
      'media_files',
      // D-M2-CONTACT-SAFETY: N11 call requests, N09 moderation & blocks, N10 privacy & data rights.
      'call_requests',
      'reports',
      'blocks',
      'moderation_actions',
      'appeals',
      'messaging_block_refs',
      'privacy_settings',
      'data_exports',
      'deletion_requests',
      'grievances',
      // F18: Consecutive gap-free tax invoice number counter per Indian financial year.
      'invoice_counters',
      // F25: Consented ops admin impersonation sessions and global feature flags
      'impersonation_sessions',
      'support_requests',
      'feature_flags',
      // F24: Web Push notification VAPID subscriptions per device/browser
      'push_subscriptions',
      // M8 (D-M8-NETWORK-GROWTH): N05 posts & feed, N06 relationships & endorsements, N07 buyer requirements
      'posts',
      'post_comments',
      'post_reactions',
      'post_drafts',
      'relationships',
      'endorsements',
      'requirements',
      'requirement_matches',
      'requirement_responses',
      // F27: Student Plan (D-F27-STUDENT-PLAN): student personal accounts and college email domain allowlist.
      'students',
      'institution_allowlist',
      // M9: Transactional outbox collection for reliable at-least-once domain event dispatch.
      'outbox_events',
    ];

    expect(ALLOWLISTED_GLOBAL_COLLECTIONS.sort()).toEqual(expectedGlobals.sort());
    expect(Object.keys(KNOWN_COLLECTIONS).length).toBeGreaterThan(0);
  });

  it('should identify tenant-scoped collections correctly', () => {
    expect(getCollectionClassification('organizations')).toBe('tenant-scoped');
    expect(getCollectionClassification('memberships')).toBe('tenant-scoped');
    expect(getCollectionClassification('cards')).toBe('tenant-scoped');
    expect(getCollectionClassification('leads')).toBe('tenant-scoped');
    expect(getCollectionClassification('import_jobs')).toBe('tenant-scoped');
    expect(getCollectionClassification('bulk_jobs')).toBe('tenant-scoped');
    expect(getCollectionClassification('custom_field_definitions')).toBe('tenant-scoped');
    expect(getCollectionClassification('handover_summaries')).toBe('tenant-scoped');
    expect(getCollectionClassification('subscriptions')).toBe('tenant-scoped');
    expect(getCollectionClassification('invoices')).toBe('tenant-scoped');
    expect(getCollectionClassification('payment_transactions')).toBe('tenant-scoped');
    expect(getCollectionClassification('nfc_proofs')).toBe('tenant-scoped');
    expect(getCollectionClassification('nfc_orders')).toBe('tenant-scoped');
    expect(getCollectionClassification('nfc_chips')).toBe('tenant-scoped');
    expect(getCollectionClassification('kyb_verifications')).toBe('tenant-scoped');
  });

  it('should fail with an error on unclassified collections', () => {
    expect(() => getCollectionClassification('random_untracked_collection')).toThrowError(
      /Unclassified collection: "random_untracked_collection"/
    );
  });

  it('should prevent TenantScopedRepository from wrapping a global collection', () => {
    const fakeDb = { collection: () => ({}) } as unknown as Db;
    expect(() => new TenantScopedRepository(fakeDb, 'persons')).toThrowError(
      /Collection "persons" is classified as "global", not "tenant-scoped"/
    );
  });

  it('should prevent GlobalRepository from wrapping a tenant-scoped collection', () => {
    const fakeDb = { collection: () => ({}) } as unknown as Db;
    expect(() => new GlobalRepository(fakeDb, 'cards')).toThrowError(
      /Collection "cards" is classified as "tenant-scoped". GlobalRepository can only be used for allowlisted global collections/
    );
  });
});
