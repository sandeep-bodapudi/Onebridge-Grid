export type CollectionClassification = 'tenant-scoped' | 'global';

export interface CollectionMetadata {
  name: string;
  classification: CollectionClassification;
  description: string;
}

export const KNOWN_COLLECTIONS: Record<string, CollectionMetadata> = {
  // Global collections (strictly allowlisted platform entities)
  persons: {
    name: 'persons',
    classification: 'global',
    description: 'Human identity records spanning across multiple organizations',
  },
  sessions: {
    name: 'sessions',
    classification: 'global',
    description: 'User login sessions and refresh token families',
  },
  otp_challenges: {
    name: 'otp_challenges',
    classification: 'global',
    description: 'Transient OTP validation challenges with TTL',
  },
  issued_id_registries: {
    name: 'issued_id_registries',
    classification: 'global',
    description: 'Central registry of globally unique issued IDs and Business IDs',
  },
  rate_limits: {
    name: 'rate_limits',
    classification: 'global',
    description: 'Global rate-limiting counters with TTL index',
  },
  outbox_events: {
    name: 'outbox_events',
    classification: 'global',
    description: 'Transactional outbox for reliable at-least-once domain event dispatch (M9)',
  },

  // Tenant-scoped collections (business data strictly isolated by tenantId)
  organizations: {
    name: 'organizations',
    classification: 'tenant-scoped',
    description: 'Tenants / Companies owning identity, seats, and cards',
  },
  memberships: {
    name: 'memberships',
    classification: 'tenant-scoped',
    description: 'Association between person and tenant including roles and scopes',
  },
  branches: {
    name: 'branches',
    classification: 'tenant-scoped',
    description: 'Company branch locations',
  },
  departments: {
    name: 'departments',
    classification: 'tenant-scoped',
    description: 'Company departments',
  },
  teams: {
    name: 'teams',
    classification: 'tenant-scoped',
    description: 'Company teams',
  },
  seats: {
    name: 'seats',
    classification: 'tenant-scoped',
    description: 'Company seat allocations and entitlements',
  },
  cards: {
    name: 'cards',
    classification: 'tenant-scoped',
    description: 'Digital business identity cards',
  },
  leads: {
    name: 'leads',
    classification: 'tenant-scoped',
    description: 'Visitor contacts captured via card share-back',
  },
  lead_notes: {
    name: 'lead_notes',
    classification: 'tenant-scoped',
    description: 'Notes on leads. The text is encrypted like the lead itself.',
  },
  lead_summary_runs: {
    name: 'lead_summary_runs',
    classification: 'tenant-scoped',
    description: 'One record per company per day, so the morning leads summary is sent once. Counts only.',
  },
  audit_logs: {
    name: 'audit_logs',
    classification: 'tenant-scoped',
    description: 'Immutable tenant-scoped audit trails',
  },
  counters: {
    name: 'counters',
    classification: 'tenant-scoped',
    description: 'Tenant-scoped monotonic sequence counters for derived IDs (branches, departments, seats)',
  },
  org_read_models: {
    name: 'org_read_models',
    classification: 'tenant-scoped',
    description: 'Cards service denormalised copy of organization data (ADR-0003), never read from organizations directly',
  },
  seat_read_models: {
    name: 'seat_read_models',
    classification: 'tenant-scoped',
    description: 'Cards service denormalised copy of seat data (ADR-0003)',
  },
  branch_read_models: {
    name: 'branch_read_models',
    classification: 'tenant-scoped',
    description: 'Cards service denormalised copy of branch data (ADR-0003), used for the branch-map card section',
  },
  short_links: {
    name: 'short_links',
    classification: 'tenant-scoped',
    description: 'Immutable short link codes and QR targets (obg.in/<8 char>) per F11',
  },
  analytics_events: {
    name: 'analytics_events',
    classification: 'tenant-scoped',
    description: 'Buffered visitor telemetry and scan events awaiting Step 8 analytics ingestion pipeline',
  },
  company_profiles: {
    name: 'company_profiles',
    classification: 'tenant-scoped',
    description: 'Public company page settings (F26): catalogue, services, portfolio, documents, directory, enquiry routing, SEO',
  },
  invites: {
    name: 'invites',
    classification: 'tenant-scoped',
    description: 'Seat invites (F14): hashed single-use token, encrypted contact, channel, expiry, status',
  },
  member_profiles: {
    name: 'member_profiles',
    classification: 'global',
    description: 'N01 member profiles. Owned by the person, not a company; no contact details (D-CONTACT)',
  },
  work_history: {
    name: 'work_history',
    classification: 'global',
    description: 'N01 work history: verified entries from claimed seats, and self-added entries',
  },
  profile_org_refs: {
    name: 'profile_org_refs',
    classification: 'global',
    description: 'Profiles read model: company name and slug from org.* events (ADR-0003)',
  },
  profile_seat_refs: {
    name: 'profile_seat_refs',
    classification: 'global',
    description: 'Profiles read model: seat title and holder from seat.* events (ADR-0003)',
  },
  access_requests: {
    name: 'access_requests',
    classification: 'tenant-scoped',
    description: 'N02 requests to join an existing company (found by GSTIN); the requester chooses the name shown',
  },
  follows: {
    name: 'follows',
    classification: 'global',
    description: 'N04 follow edges between members and companies (IDs only)',
  },
  social_company_refs: {
    name: 'social_company_refs',
    classification: 'global',
    description: 'Social read model: public company name, slug, logo and verification from org events (ADR-0003)',
  },
  search_documents: {
    name: 'search_documents',
    classification: 'global',
    description: 'N03 search index: public company and member profile text only; never contact details',
  },
  conversations: {
    name: 'conversations',
    classification: 'global',
    description: 'N08 conversations between members and companies (participants are IDs; no message text)',
  },
  messages: {
    name: 'messages',
    classification: 'global',
    description: 'N08 chat messages; text encrypted at rest (company conversations with the tenant key, others per conversation)',
  },
  messaging_company_refs: {
    name: 'messaging_company_refs',
    classification: 'global',
    description: 'Messaging read model: public company name, slug, logo, plan and verification from org events (ADR-0003)',
  },
  messaging_seat_refs: {
    name: 'messaging_seat_refs',
    classification: 'global',
    description: 'Messaging read model: seat holder and status from seat events, for inbox assignment (IDs only)',
  },
  messaging_follow_refs: {
    name: 'messaging_follow_refs',
    classification: 'global',
    description: 'Messaging read model: follow edges from follow events, for the message request rule (IDs only)',
  },
  email_codes: {
    name: 'email_codes',
    classification: 'global',
    description: 'D-AUTH-EMAIL: hashed 6-digit email codes for sign-up, sign-in, reset and Google link, with TTL',
  },
  known_devices: {
    name: 'known_devices',
    classification: 'global',
    description: 'D-AUTH-EMAIL: hashed device ids a person has confirmed with an email code (new-device check)',
  },
  conversation_notes: {
    name: 'conversation_notes',
    classification: 'tenant-scoped',
    description: 'N08 internal notes on company conversations; never shown to the other side; text encrypted',
  },
  notice_acceptances: {
    name: 'notice_acceptances',
    classification: 'tenant-scoped',
    description: 'Seat-claim privacy notice acceptances (F14 AC-2): person, seat, notice version, timestamp',
  },
  notifications: {
    name: 'notifications',
    classification: 'tenant-scoped',
    description: 'F22 in-app notifications for users, zero personal data',
  },
  notification_preferences: {
    name: 'notification_preferences',
    classification: 'tenant-scoped',
    description: 'F22 user notification channel preferences and quiet hours',
  },
  notification_delivery_logs: {
    name: 'notification_delivery_logs',
    classification: 'tenant-scoped',
    description: 'F22 notification delivery attempts and audit logs across channels',
  },
  import_jobs: {
    name: 'import_jobs',
    classification: 'tenant-scoped',
    description: 'F15 CSV/XLSX bulk employee import jobs with preview, validation, and execution progress',
  },
  bulk_jobs: {
    name: 'bulk_jobs',
    classification: 'tenant-scoped',
    description: 'F15 bulk seat operations (change template, move branch/dept, deactivate, resend invites)',
  },
  custom_field_definitions: {
    name: 'custom_field_definitions',
    classification: 'tenant-scoped',
    description: 'F15 tenant-scoped custom profile field definitions for seat imports and employee records',
  },
  handover_summaries: {
    name: 'handover_summaries',
    classification: 'tenant-scoped',
    description: 'F16 offboarding handover summaries containing lead continuity and visitor disposition records',
  },
  media_files: {
    name: 'media_files',
    classification: 'global',
    description: 'D-MEDIA: media service uploaded file metadata, malware scan status, grants across parties',
  },
  call_requests: {
    name: 'call_requests',
    classification: 'global',
    description: 'N11: Call requests between members and companies with encrypted requester numbers and slot scheduling',
  },
  reports: {
    name: 'reports',
    classification: 'global',
    description: 'N09: Abuse and safety reports across network entities for ops review',
  },
  blocks: {
    name: 'blocks',
    classification: 'global',
    description: 'N09: Bilateral block relationships between network actors',
  },
  moderation_actions: {
    name: 'moderation_actions',
    classification: 'global',
    description: 'N09: Audited ops moderation enforcement actions (warn, restrict, suspend, ban)',
  },
  appeals: {
    name: 'appeals',
    classification: 'global',
    description: 'N09: User appeals against moderation actions',
  },
  messaging_block_refs: {
    name: 'messaging_block_refs',
    classification: 'global',
    description: 'N09: Messaging read model for fast block edge checks during chat dispatch',
  },
  privacy_settings: {
    name: 'privacy_settings',
    classification: 'global',
    description: 'N10: Member privacy preferences controlling search, messaging, calls, online presence, and read receipts',
  },
  data_exports: {
    name: 'data_exports',
    classification: 'global',
    description: 'N10: Member DPDP data export job states and signed download references',
  },
  deletion_requests: {
    name: 'deletion_requests',
    classification: 'global',
    description: 'N10: Member statutory 14-day grace account deletion requests',
  },
  grievances: {
    name: 'grievances',
    classification: 'global',
    description: 'N10: Statutory DPDP Act 2023 / IT Rules 2021 grievances logged for grievance officer review',
  },
  subscriptions: {
    name: 'subscriptions',
    classification: 'tenant-scoped',
    description: 'F17: Tenant subscription states, plan tiers, seats, billing intervals, and renewal lifecycle',
  },
  invoices: {
    name: 'invoices',
    classification: 'tenant-scoped',
    description: 'F18: GST-compliant tax invoices and credit notes with sequential FY numbering',
  },
  invoice_counters: {
    name: 'invoice_counters',
    classification: 'global',
    description: 'F18: Consecutive gap-free tax invoice number counters per Indian financial year',
  },
  payment_transactions: {
    name: 'payment_transactions',
    classification: 'tenant-scoped',
    description: 'F17: Razorpay payment gateway transaction records, webhook audit log and deduplication',
  },
  nfc_proofs: {
    name: 'nfc_proofs',
    classification: 'tenant-scoped',
    description: 'F20: Printed card artwork and proofs with front/back SVG, specs, and approval signature',
  },
  nfc_orders: {
    name: 'nfc_orders',
    classification: 'tenant-scoped',
    description: 'F19: NFC card orders, items, shipping address, Razorpay payment reference, and tracking',
  },
  nfc_chips: {
    name: 'nfc_chips',
    classification: 'tenant-scoped',
    description: 'F21: Physical NFC chip UIDs, assigned seat/card mapping, and activation/revocation states',
  },
  kyb_verifications: {
    name: 'kyb_verifications',
    classification: 'tenant-scoped',
    description: 'F25: Ops KYB company verification queue records with GSTIN and SLA timers',
  },
  support_requests: {
    name: 'support_requests',
    classification: 'global',
    description: 'Support access requests that a company owner or admin approves or declines',
  },
  impersonation_sessions: {
    name: 'impersonation_sessions',
    classification: 'global',
    description: 'F25: Consented ops admin impersonation sessions with strict 30-minute timebox',
  },
  feature_flags: {
    name: 'feature_flags',
    classification: 'global',
    description: 'F25: Global runtime feature flags and canary rollout configurations',
  },
  analytics_daily_rollups: {
    name: 'analytics_daily_rollups',
    classification: 'tenant-scoped',
    description: 'F23: Aggregated daily counts per card, event type, and source tag',
  },
  push_subscriptions: {
    name: 'push_subscriptions',
    classification: 'global',
    description: 'F24: Web Push notification VAPID subscriptions per device/browser',
  },
  posts: {
    name: 'posts',
    classification: 'global',
    description: 'N05: Network posts by members and companies with structured types and media',
  },
  post_comments: {
    name: 'post_comments',
    classification: 'global',
    description: 'N05: One-level comments on posts, max 1,250 chars with D-CONTACT validation',
  },
  post_reactions: {
    name: 'post_reactions',
    classification: 'global',
    description: 'N05: Post reactions (like, insightful, celebrate) one per member per post',
  },
  post_drafts: {
    name: 'post_drafts',
    classification: 'global',
    description: 'N05: Automated activity post drafts generated on catalogue/seat/kyb events',
  },
  relationships: {
    name: 'relationships',
    classification: 'global',
    description: 'N06: Bilateral confirmed business relationships with badging and reverse types',
  },
  endorsements: {
    name: 'endorsements',
    classification: 'global',
    description: 'N06: Partner endorsements approved by receiving company, max 500 chars',
  },
  requirements: {
    name: 'requirements',
    classification: 'global',
    description: 'N07: Buyer RFQ requirements with taxonomy, delivery city, and hidden budget',
  },
  requirement_matches: {
    name: 'requirement_matches',
    classification: 'global',
    description: 'N07: Supplier directory matches against buyer RFQs with scoring',
  },
  requirement_responses: {
    name: 'requirement_responses',
    classification: 'global',
    description: 'N07: Supplier quote submissions opening N08 chat with plan credit decrement',
  },
  // F27: Student Plan (verified student personal accounts with OB-S ID & 30-day purged proofs)
  students: {
    name: 'students',
    classification: 'global',
    description: 'F27: Verified student accounts with OB-S identity, institution, and 30-day purged ID records',
  },
  institution_allowlist: {
    name: 'institution_allowlist',
    classification: 'global',
    description: 'F27: Approved higher education institutional email domains (.ac.in, .edu)',
  },
};

export const ALLOWLISTED_GLOBAL_COLLECTIONS = Object.values(KNOWN_COLLECTIONS)
  .filter((c) => c.classification === 'global')
  .map((c) => c.name);

export function getCollectionClassification(collectionName: string): CollectionClassification {
  const metadata = KNOWN_COLLECTIONS[collectionName];
  if (!metadata) {
    throw new Error(
      `Unclassified collection: "${collectionName}". Every collection must be explicitly registered in collection-registry.ts`
    );
  }
  return metadata.classification;
}
