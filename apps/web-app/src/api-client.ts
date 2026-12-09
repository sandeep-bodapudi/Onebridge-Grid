import type {
  ChatMessage,
  Conversation,
  ConversationPage,
  InternalNote,
  MessagePage,
  StartConversation,
  CompanyProfileSettings,
  SearchResults,
  Industry,
  FollowState,
  ActorPage,
  PublicCompanyProfile,
  AccessRequest,
  PlanUsage,
  MyProfile,
  ProfileUpdate,
  PublicMemberProfile,
  WorkHistoryEntry,
  InviteRequest,
  InviteSummary,
  InvitePreview,
  ClaimInviteRequest,
  ClaimInviteResponse,
  Organization,
  CreateOrganizationRequest,
  UpdateOrganizationRequest,
  Branch,
  CreateBranchRequest,
  Department,
  CreateDepartmentRequest,
  Team,
  CreateTeamRequest,
  OrgChartNode,
  MovePersonRequest,
  Seat,
  PaginatedSeats,
  CreateSeatRequest,
  UpdateSeatRequest,
  AssignSeatRequest,
  BrandKit,
  UpdateBrandKitRequest,
  FieldLocks,
  UpdateFieldLocksRequest,
  UploadLogoRequest,
  UploadLogoResponse,
  PaginatedAuditLogs,
  ShortLink,
  CreateCardQrRequest,
  UpdateShortLinkRequest,
  Card,
  CardTemplate,
  UpdateCardRequest,
  CardSummary,
  OverviewStats,
  LeadSummary,
  LeadNote,
  Notification,
  NotificationPreferences,
  PaginatedNotifications,
  UpdateNotificationPreferencesRequest,
  MediaFile,
  CallRequest,
  CreateCallRequest,
  CallRequestPage,
  PrivacySettings,
  ExportJob,
  DeletionRequest,
  ImportPreviewResponse,
  ConfirmImportRequest,
  ImportJobResponse,
  BulkSeatActionRequest,
  BulkSeatActionResult,
  OffboardSeatRequest,
  HandoverSummaryResponse,
  PersonalCardExportResponse,
  PlanDetails,
  SubscriptionResponse,
  CreateSubscriptionRequest,
  UpdateSubscriptionSeatsRequest,
  InvoiceResponse,
  AnalyticsSummary,
  AnalyticsTimeseriesResponse,
  AnalyticsLeaderboardResponse,
  Post,
  PostInput,
  PostDraft,
  FeedPage,
  PostComment,
  Relationship,
  RelationshipInput,
  RelationshipConfirmInput,
  RelationshipPatch,
  PublicRelationshipsSummary,
  Endorsement,
  EndorsementInput,
  Requirement,
  RequirementInput,
  MatchedRequirementPage,
  QuoteResponse,
  QuoteResponseInput,
  BuyerQuoteComparisonView,
  StudentVerification,
  StudentVerifyEmailInput,
  StudentVerifyEmailConfirmInput,
  StudentVerifyIdInput,
  StudentPatchInput,
  StudentStatusResponse,
} from '@onebridge/api-contracts';
import type { FeatureKey } from '@onebridge/shared/browser';

/** D-AUTH-EMAIL: a problem+json answer from identity, with the code the screens act on. */
export class AuthApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'AuthApiError';
  }
}

export interface AuthMethodsResponse {
  methods: Array<'google' | 'email' | 'phone'>;
  googleClientId?: string;
}

export interface CodeSentResponse {
  status: 'code_sent';
  ticket: string;
  maskedEmail: string;
  resendAfterSeconds?: number;
}

export interface SignInResponse {
  status: 'authenticated' | 'code_required' | 'mfa_required' | 'mfa_setup_required' | 'link_confirmation_required';
  accessToken?: string;
  mfaTicket?: string;
  ticket?: string;
  linkTicket?: string;
  maskedEmail?: string;
}

export interface SupportRequestItem {
  id: string;
  reason: string;
  status: 'pending' | 'approved' | 'declined' | 'used';
  createdAt: string;
  session?: { id: string; expiresAt: string; active: boolean };
}

/** The claims of a support-view token, if that is what this is and its time is not up. */
function supportClaims(token: string | null): { tenantId: string; expiresAt: string } | null {
  try {
    const claims = JSON.parse(atob((token ?? '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (!claims.impersonationSessionId || claims.exp * 1000 <= Date.now()) return null;
    return { tenantId: claims.tenantId, expiresAt: new Date(claims.exp * 1000).toISOString() };
  } catch {
    return null;
  }
}

export interface AuthState {
  accessToken: string | null;
  user: Record<string, unknown> | null;
}

// In-memory token storage (Rule: NEVER put tokens or lead data in localStorage or sessionStorage)
let inMemoryAccessToken: string | null = null;
let inMemoryActiveTenantId: string | null = null;
let inFlightRefresh: Promise<string | null> | null = null;

const IDENTITY_API_URL = process.env.NEXT_PUBLIC_IDENTITY_API_URL || 'http://localhost:4001';
const ORGANIZATION_API_URL = process.env.NEXT_PUBLIC_ORGANIZATION_API_URL || 'http://localhost:4002';
const PROFILES_API_URL = process.env.NEXT_PUBLIC_PROFILES_API_URL || 'http://localhost:4004';
const SOCIAL_API_URL = process.env.NEXT_PUBLIC_SOCIAL_API_URL || 'http://localhost:4005';
const SEARCH_API_URL = process.env.NEXT_PUBLIC_SEARCH_API_URL || 'http://localhost:4006';
const MESSAGING_API_URL = process.env.NEXT_PUBLIC_MESSAGING_API_URL || 'http://localhost:4007';
const NOTIFICATIONS_API_URL = process.env.NEXT_PUBLIC_NOTIFICATIONS_API_URL || 'http://localhost:4008';
const MEDIA_API_URL = process.env.NEXT_PUBLIC_MEDIA_API_URL || 'http://localhost:4012';
const CALLS_API_URL = process.env.NEXT_PUBLIC_CALLS_API_URL || 'http://localhost:4013';
const PAYMENTS_API_URL = process.env.NEXT_PUBLIC_PAYMENTS_API_URL || 'http://localhost:4010';
const CARDS_PUBLIC_API_URL = process.env.NEXT_PUBLIC_CARDS_API_URL || 'http://localhost:4003';
const CARDS_API_URL = process.env.NEXT_PUBLIC_CARDS_API_URL || 'http://localhost:4003';
const ANALYTICS_API_URL = process.env.NEXT_PUBLIC_ANALYTICS_API_URL || 'http://localhost:4011';
const GRAPH_API_URL = process.env.NEXT_PUBLIC_GRAPH_API_URL || 'http://localhost:4014';
const REQUIREMENTS_API_URL = process.env.NEXT_PUBLIC_REQUIREMENTS_API_URL || 'http://localhost:4015';
// Empty means the public site shares this app's origin (single-service deployment, D-SINGLE-SERVICE).
const WEB_PUBLIC_URL = process.env.NEXT_PUBLIC_WEB_PUBLIC_URL ?? 'http://localhost:3001';
const publicBase = (): string => WEB_PUBLIC_URL || (typeof window !== 'undefined' ? window.location.origin : '');

export const apiClient = {
  getAccessToken(): string | null {
    return inMemoryAccessToken;
  },

  getSupportView(): { tenantId: string; expiresAt: string } | null {
    return supportClaims(inMemoryAccessToken);
  },

  startSupportView(token: string): void {
    const claims = supportClaims(token);
    if (!claims) return;
    inMemoryAccessToken = token;
    inMemoryActiveTenantId = claims.tenantId;
  },

  async listSupportRequests(tenantId: string): Promise<SupportRequestItem[]> {
    const res = await fetch(`${IDENTITY_API_URL}/support-requests`, {
      headers: { Authorization: `Bearer ${inMemoryAccessToken}`, 'X-Tenant-Id': tenantId },
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Could not load support requests');
    return ((await res.json()) as { items: SupportRequestItem[] }).items;
  },

  async answerSupportRequest(tenantId: string, id: string, choice: 'approve' | 'withdraw'): Promise<void> {
    const res = await fetch(`${IDENTITY_API_URL}/support-requests/${encodeURIComponent(id)}/${choice}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${inMemoryAccessToken}`, 'X-Tenant-Id': tenantId },
      credentials: 'include',
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || 'Could not save your answer. Try again.');
  },

  setAccessToken(token: string | null): void {
    inMemoryAccessToken = token;
  },

  setActiveTenantId(tenantId: string | null): void {
    inMemoryActiveTenantId = tenantId;
  },

  clear(): void {
    inMemoryAccessToken = null;
    inMemoryActiveTenantId = null;
  },

  /**
   * Refresh tokens rotate and reuse revokes the whole session (identity
   * TokenService), so concurrent refreshes (React StrictMode double effects,
   * several components at once) must share one request.
   */
  silentRefresh(): Promise<string | null> {
    // A support view must never fall back to the viewer's own sign-in cookie.
    if (supportClaims(inMemoryAccessToken)) return Promise.resolve(inMemoryAccessToken);
    if (!inFlightRefresh) {
      inFlightRefresh = this.doSilentRefresh().finally(() => {
        inFlightRefresh = null;
      });
    }
    return inFlightRefresh;
  },

  async doSilentRefresh(): Promise<string | null> {
    try {
      const res = await fetch(`${IDENTITY_API_URL}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': 'onebridge-csrf-token',
        },
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        if (data.accessToken) {
          inMemoryAccessToken = data.accessToken;
          return data.accessToken;
        }
      }
    } catch {
      // Silent refresh failure is normal on first visit without cookie
    }
    return null;
  },

  async requestOtp(phone: string): Promise<{ message: string; cooldownSeconds?: number }> {
    const res = await fetch(`${IDENTITY_API_URL}/auth/otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': 'onebridge-csrf-token',
      },
      body: JSON.stringify({ phone }),
      credentials: 'include',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to request OTP');
    }
    return res.json();
  },

  async verifyOtp(
    phone: string,
    code: string,
    deviceLabel = 'Browser'
  ): Promise<{ status: string; accessToken?: string; mfaTicket?: string }> {
    const res = await fetch(`${IDENTITY_API_URL}/auth/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': 'onebridge-csrf-token',
      },
      body: JSON.stringify({ phone, code, deviceLabel }),
      credentials: 'include',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Invalid OTP code');
    }

    const data = await res.json();
    if (data.accessToken) {
      inMemoryAccessToken = data.accessToken;
    }
    return data;
  },

  /** F14: sign in with a one-time code sent by email (to claim an invite sent by email). */
  async requestEmailOtp(email: string): Promise<{ message: string; cooldownSeconds?: number }> {
    const res = await fetch(`${IDENTITY_API_URL}/auth/otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'onebridge-csrf-token' },
      body: JSON.stringify({ email }),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Could not send the code');
    }
    return res.json();
  },

  async verifyEmailOtp(email: string, code: string, deviceLabel = 'Browser'): Promise<{ status: string; accessToken?: string; mfaTicket?: string }> {
    const res = await fetch(`${IDENTITY_API_URL}/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'onebridge-csrf-token' },
      body: JSON.stringify({ email, code, deviceLabel }),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'That code is not right');
    }
    const data = await res.json();
    if (data.accessToken) inMemoryAccessToken = data.accessToken;
    return data;
  },

  /** D-AUTH-EMAIL: one POST to identity; keeps the access token in memory and turns problems into AuthApiError. */
  async identityPost<T>(path: string, body: unknown, bearer = false): Promise<T> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-CSRF-Token': 'onebridge-csrf-token' };
    if (bearer && inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    let res: Response;
    try {
      res = await fetch(`${IDENTITY_API_URL}${path}`, { method: 'POST', headers, body: JSON.stringify(body), credentials: 'include' });
    } catch {
      throw new AuthApiError("Can't reach OneBridge. Check your connection and try again.", 0, 'offline');
    }
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new AuthApiError(data.detail || data.title || 'Something went wrong. Try again.', res.status, data.code, data.retryAfterSeconds);
    }
    if (data.accessToken) inMemoryAccessToken = data.accessToken;
    return data as T;
  },

  /** A page on the public site, e.g. the terms and privacy policy linked from sign-up. */
  publicPageUrl(path: string): string {
    return `${publicBase()}${path}`;
  },

  async getAuthMethods(): Promise<AuthMethodsResponse> {
    try {
      const res = await fetch(`${IDENTITY_API_URL}/auth/methods`, { credentials: 'include' });
      if (res.ok) return res.json();
    } catch {
      // Fall through: offer email, which works without Google.
    }
    return { methods: ['email'] };
  },

  signup(req: { name: string; email: string; password: string; acceptedTermsVersion: string; acceptedPrivacyVersion: string; language?: 'en' | 'hi' }): Promise<CodeSentResponse> {
    return this.identityPost('/auth/signup', req);
  },

  verifySignup(ticket: string, code: string): Promise<SignInResponse> {
    return this.identityPost('/auth/signup/verify', { ticket, code });
  },

  loginWithPassword(email: string, password: string): Promise<SignInResponse> {
    return this.identityPost('/auth/login', { email, password });
  },

  verifyLoginCode(ticket: string, code: string): Promise<SignInResponse> {
    return this.identityPost('/auth/login/verify', { ticket, code });
  },

  forgotPassword(email: string): Promise<CodeSentResponse> {
    return this.identityPost('/auth/password/forgot', { email });
  },

  resetPassword(ticket: string, code: string, newPassword: string): Promise<void> {
    return this.identityPost('/auth/password/reset', { ticket, code, newPassword });
  },

  changePassword(currentPassword: string, newPassword: string): Promise<void> {
    return this.identityPost('/auth/password/change', { currentPassword, newPassword }, true);
  },

  resendCode(ticket: string): Promise<CodeSentResponse> {
    return this.identityPost('/auth/code/resend', { ticket });
  },

  loginWithGoogle(idToken: string): Promise<SignInResponse> {
    return this.identityPost('/auth/oauth/google', { idToken });
  },

  confirmGoogleLink(linkTicket: string, code: string): Promise<SignInResponse> {
    return this.identityPost('/auth/oauth/confirm-link', { linkTicket, code });
  },

  async setupMfa(mfaTicket?: string): Promise<{ secret: string; qrUri: string }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'onebridge-csrf-token',
    };
    if (inMemoryAccessToken) {
      headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    }

    const res = await fetch(`${IDENTITY_API_URL}/auth/mfa/setup`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ mfaTicket }),
      credentials: 'include',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'MFA setup failed');
    }

    return res.json();
  },

  async verifyMfa(code: string, mfaTicket?: string): Promise<{ accessToken: string }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'onebridge-csrf-token',
    };
    if (inMemoryAccessToken) {
      headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    }

    const res = await fetch(`${IDENTITY_API_URL}/auth/mfa/verify`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ code, mfaTicket }),
      credentials: 'include',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Invalid TOTP code');
    }

    const data = await res.json();
    if (data.accessToken) {
      inMemoryAccessToken = data.accessToken;
    }
    return data;
  },

  async getEnabledFeatures(tenantId?: string): Promise<FeatureKey[]> {
    const query = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
    const res = await fetch(`${IDENTITY_API_URL}/flags/public${query}`);
    if (!res.ok) throw new Error('Could not read the features');
    return ((await res.json()) as { enabled: FeatureKey[] }).enabled;
  },

  /** Saves the look chosen in Settings with the account, so it follows the person to every device. */
  async setThemePreference(theme: 'light' | 'dark' | 'device'): Promise<void> {
    if (!inMemoryAccessToken) throw new Error('Not authenticated');
    const res = await fetch(`${IDENTITY_API_URL}/me/preferences`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${inMemoryAccessToken}`,
        'X-CSRF-Token': 'onebridge-csrf-token',
      },
      credentials: 'include',
      body: JSON.stringify({ theme }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Could not save your choice. Try again.');
    }
  },

  async getMe(): Promise<Record<string, unknown>> {
    if (!inMemoryAccessToken) {
      throw new Error('Not authenticated');
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${inMemoryAccessToken}`,
    };
    if (inMemoryActiveTenantId) {
      headers['X-Tenant-Id'] = inMemoryActiveTenantId;
    }

    const res = await fetch(`${IDENTITY_API_URL}/me`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to fetch identity profile');
    }

    const me = (await res.json()) as Record<string, unknown>;
    // A page opened directly (billing, NFC) has not chosen a company yet, and the services refuse
    // company requests that name none.
    const active = me.activeTenant as { tenantId?: string; id?: string } | undefined;
    inMemoryActiveTenantId ??= active?.tenantId ?? active?.id ?? null;
    return me;
  },

  async logout(): Promise<void> {
    try {
      await fetch(`${IDENTITY_API_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': 'onebridge-csrf-token',
        },
        credentials: 'include',
      });
    } finally {
      this.clear();
    }
  },

  async createOrganization(req: CreateOrganizationRequest): Promise<Organization> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (inMemoryAccessToken) {
      headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    }

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const error = new Error(err.detail || err.title || 'Failed to create organization') as Error & { code?: string; status?: number };
      error.code = err.code;
      error.status = res.status;
      throw error;
    }

    return res.json();
  },

  async getOrganization(id: string): Promise<Organization> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) {
      headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    }
    if (inMemoryActiveTenantId) {
      headers['X-Tenant-Id'] = inMemoryActiveTenantId;
    }

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${id}`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to fetch organization');
    }

    return res.json();
  },

  async updateOrganization(id: string, req: UpdateOrganizationRequest): Promise<Organization> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (inMemoryAccessToken) {
      headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    }
    if (inMemoryActiveTenantId) {
      headers['X-Tenant-Id'] = inMemoryActiveTenantId;
    }

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to update organization');
    }

    return res.json();
  },

  async resolveSlug(slug: string): Promise<{ organization?: Organization; redirectUrl?: string }> {
    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/by-slug/${slug}`, {
      method: 'GET',
      redirect: 'manual',
    });

    if (res.status === 301) {
      const location = res.headers.get('Location') || undefined;
      return { redirectUrl: location };
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to resolve organization slug');
    }

    const org = await res.json();
    return { organization: org };
  },

  async recordFirstCardPublished(orgId: string): Promise<Organization> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (inMemoryAccessToken) {
      headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    }
    if (inMemoryActiveTenantId) {
      headers['X-Tenant-Id'] = inMemoryActiveTenantId;
    } else {
      headers['X-Tenant-Id'] = orgId;
    }

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${orgId}/first-card`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to record first card published');
    }

    return res.json();
  },

  // ---------------------------------------------------------------------------
  // F07: STRUCTURE API (Branches, Departments, Teams, Tree)
  // ---------------------------------------------------------------------------

  async listBranches(tenantId: string, includeArchived = false): Promise<Branch[]> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/branches?includeArchived=${includeArchived}`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to list branches');
    }
    const data = await res.json();
    return Array.isArray(data) ? data : data.items || [];
  },

  async createBranch(tenantId: string, req: CreateBranchRequest): Promise<Branch> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/branches`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to create branch');
    }
    return res.json();
  },

  async archiveBranch(tenantId: string, branchId: string): Promise<Branch> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/branches/${branchId}/archive`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to archive branch');
    }
    return res.json();
  },

  async listDepartments(tenantId: string, branchId?: string, includeArchived = false): Promise<Department[]> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    let url = `${ORGANIZATION_API_URL}/orgs/${tenantId}/departments?includeArchived=${includeArchived}`;
    if (branchId) url += `&branchId=${branchId}`;

    const res = await fetch(url, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to list departments');
    }
    const data = await res.json();
    return Array.isArray(data) ? data : data.items || [];
  },

  async createDepartment(tenantId: string, req: CreateDepartmentRequest): Promise<Department> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/departments`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to create department');
    }
    return res.json();
  },

  async seedDefaultDepartments(tenantId: string): Promise<Department[]> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/departments/defaults`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to seed default departments');
    }
    const data = await res.json();
    return Array.isArray(data) ? data : data.items || [];
  },

  async archiveDepartment(tenantId: string, departmentId: string): Promise<Department> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/departments/${departmentId}/archive`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to archive department');
    }
    return res.json();
  },

  async listTeams(tenantId: string, departmentId?: string, includeArchived = false): Promise<Team[]> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    let url = `${ORGANIZATION_API_URL}/orgs/${tenantId}/teams?includeArchived=${includeArchived}`;
    if (departmentId) url += `&departmentId=${departmentId}`;

    const res = await fetch(url, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to list teams');
    }
    const data = await res.json();
    return Array.isArray(data) ? data : data.items || [];
  },

  async archiveTeam(tenantId: string, teamId: string): Promise<Team> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/teams/${teamId}/archive`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to archive team');
    }
    return res.json();
  },


  async createTeam(tenantId: string, req: CreateTeamRequest): Promise<Team> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/teams`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to create team');
    }
    return res.json();
  },

  async getTree(tenantId: string): Promise<OrgChartNode> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/tree`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to fetch organization tree');
    }
    return res.json();
  },

  async movePersonInTree(tenantId: string, req: MovePersonRequest): Promise<OrgChartNode> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/tree/move-person`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to move person in tree');
    }
    return res.json();
  },

  async listSeats(
    tenantId: string,
    options?: {
      status?: string;
      branchId?: string;
      departmentId?: string;
      teamId?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<PaginatedSeats> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const params = new URLSearchParams();
    if (options?.status) params.set('status', options.status);
    if (options?.branchId) params.set('branchId', options.branchId);
    if (options?.departmentId) params.set('departmentId', options.departmentId);
    if (options?.teamId) params.set('teamId', options.teamId);
    if (options?.limit !== undefined) params.set('limit', String(options.limit));
    if (options?.offset !== undefined) params.set('offset', String(options.offset));

    const queryString = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/seats${queryString}`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to list seats');
    }
    return res.json();
  },

  async getSeat(tenantId: string, seatId: string): Promise<Seat> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/seats/${seatId}`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to get seat');
    }
    return res.json();
  },

  async createSeat(
    tenantId: string,
    req: CreateSeatRequest,
    idempotencyKey?: string
  ): Promise<Seat> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/seats`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to create seat');
    }
    return res.json();
  },

  async updateSeat(tenantId: string, seatId: string, req: UpdateSeatRequest): Promise<Seat> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/seats/${seatId}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to update seat');
    }
    return res.json();
  },

  async assignSeat(tenantId: string, seatId: string, req: AssignSeatRequest): Promise<Seat> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/seats/${seatId}/assign`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to assign seat');
    }
    return res.json();
  },

  async importSeats(tenantId: string, file: File | Blob, filename: string): Promise<ImportPreviewResponse> {
    // The service takes the file as base64 inside a JSON body.
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const headers: Record<string, string> = {
      'X-Tenant-Id': tenantId,
      'Content-Type': 'application/json',
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/seats:import`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ fileBase64: btoa(binary), filename }),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || err.title || 'We could not read that file. Check it and try again.');
    }
    return res.json();
  },

  async confirmImport(jobId: string, req: ConfirmImportRequest): Promise<ImportJobResponse> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/imports/${jobId}:confirm`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to confirm import');
    }
    return res.json();
  },

  async getImportJob(jobId: string): Promise<ImportJobResponse> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/imports/${jobId}`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to get import job status');
    }
    return res.json();
  },

  async bulkSeatAction(tenantId: string, req: BulkSeatActionRequest): Promise<BulkSeatActionResult> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/seats:bulk`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to execute bulk action');
    }
    return res.json();
  },

  async offboardSeat(tenantId: string, seatId: string, req: OffboardSeatRequest): Promise<HandoverSummaryResponse> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/seats/${seatId}:offboard`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to offboard seat');
    }
    return res.json();
  },

  async getHandoverSummary(tenantId: string, seatId: string): Promise<HandoverSummaryResponse> {
    const headers: Record<string, string> = {
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/seats/${seatId}/handover-summary`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to get handover summary');
    }
    return res.json();
  },

  async getPersonalCardExport(tenantId: string, seatId: string): Promise<PersonalCardExportResponse> {
    const headers: Record<string, string> = {
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/seats/${seatId}/personal-export`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to export personal card details');
    }
    return res.json();
  },

  /** Organization service request with the in-memory token; throws the server's problem detail (and code) on failure. */
  async orgRequest<T>(path: string, init: RequestInit, tenantId?: string, fallbackError = 'Request failed'): Promise<T> {
    const headers: Record<string, string> = {};
    if (init.body) headers['Content-Type'] = 'application/json';
    if (tenantId) headers['X-Tenant-Id'] = tenantId;
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${ORGANIZATION_API_URL}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) }, credentials: 'include' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const error = new Error(err.detail || err.title || fallbackError) as Error & { code?: string; status?: number };
      error.code = err.code;
      error.status = res.status;
      throw error;
    }
    return res.json() as Promise<T>;
  },

  /** N01 profiles service request with the in-memory token (profiles are personal: no tenant header). */
  async profilesRequest<T>(path: string, init: RequestInit, fallbackError = 'Request failed'): Promise<T> {
    const headers: Record<string, string> = {};
    if (init.body) headers['Content-Type'] = 'application/json';
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${PROFILES_API_URL}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) }, credentials: 'include' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const error = new Error(err.detail || err.title || fallbackError) as Error & { code?: string; status?: number };
      error.code = err.code;
      error.status = res.status;
      throw error;
    }
    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  },

  /** N04 social service request. asCompany sends X-Act-As-Company (the caller must be its owner or an admin). */
  async socialRequest<T>(path: string, init: RequestInit, asCompany?: string, fallbackError = 'Request failed'): Promise<T> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (asCompany) headers['X-Act-As-Company'] = asCompany;
    const res = await fetch(`${SOCIAL_API_URL}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) }, credentials: 'include' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const error = new Error(err.detail || err.title || fallbackError) as Error & { code?: string; status?: number };
      error.code = err.code;
      error.status = res.status;
      throw error;
    }
    return res.json() as Promise<T>;
  },

  async getFollowState(targetType: 'member' | 'company', targetId: string, asCompany?: string): Promise<FollowState> {
    return this.socialRequest<FollowState>(`/follows/${targetType}/${encodeURIComponent(targetId)}`, { method: 'GET' }, asCompany, 'Could not load follow status');
  },

  async follow(targetType: 'member' | 'company', targetId: string, source = 'profile', asCompany?: string): Promise<FollowState> {
    return this.socialRequest<FollowState>(`/follows/${targetType}/${encodeURIComponent(targetId)}?source=${source}`, { method: 'PUT' }, asCompany, 'Could not follow');
  },

  async unfollow(targetType: 'member' | 'company', targetId: string, asCompany?: string): Promise<FollowState> {
    return this.socialRequest<FollowState>(`/follows/${targetType}/${encodeURIComponent(targetId)}`, { method: 'DELETE' }, asCompany, 'Could not unfollow');
  },

  async listCompanyFollowers(tenantId: string, cursor?: string): Promise<ActorPage> {
    const q = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
    return this.socialRequest<ActorPage>(`/companies/${encodeURIComponent(tenantId)}/followers${q}`, { method: 'GET', headers: { 'X-Tenant-Id': tenantId } }, undefined, 'Could not load followers');
  },

  async listFollowing(cursor?: string, asCompany?: string): Promise<ActorPage> {
    const q = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
    return this.socialRequest<ActorPage>(`/me/following${q}`, { method: 'GET' }, asCompany, 'Could not load who you follow');
  },

  /** N08 messaging request. asCompany sends X-Act-As-Company (the company inbox). */
  async messagingRequest<T>(path: string, init: RequestInit, asCompany?: string, fallbackError = 'Request failed'): Promise<T> {
    const headers: Record<string, string> = {};
    if (init.body) headers['Content-Type'] = 'application/json';
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (asCompany) headers['X-Act-As-Company'] = asCompany;
    const res = await fetch(`${MESSAGING_API_URL}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) }, credentials: 'include' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const error = new Error(err.detail || err.title || fallbackError) as Error & { code?: string; status?: number };
      error.code = err.code;
      error.status = res.status;
      throw error;
    }
    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  },

  async listConversations(options: { folder?: 'inbox' | 'requests' | 'done'; assigned?: 'me' | 'unassigned'; q?: string; cursor?: string }, asCompany?: string): Promise<ConversationPage> {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(options)) if (v) params.set(k, v);
    const q = params.toString() ? `?${params.toString()}` : '';
    return this.messagingRequest<ConversationPage>(`/conversations${q}`, { method: 'GET' }, asCompany, 'Could not load conversations');
  },

  async getConversation(id: string, asCompany?: string): Promise<Conversation> {
    return this.messagingRequest<Conversation>(`/conversations/${encodeURIComponent(id)}`, { method: 'GET' }, asCompany, 'Could not load the conversation');
  },

  async startConversation(body: StartConversation, asCompany?: string): Promise<Conversation> {
    return this.messagingRequest<Conversation>('/conversations', { method: 'POST', body: JSON.stringify(body) }, asCompany, 'Could not send the message');
  },

  async listMessages(id: string, cursor?: string, asCompany?: string): Promise<MessagePage> {
    const q = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
    return this.messagingRequest<MessagePage>(`/conversations/${encodeURIComponent(id)}/messages${q}`, { method: 'GET' }, asCompany, 'Could not load messages');
  },

  async sendMessage(id: string, body: { clientMessageId: string; text?: string; replyToMessageId?: string; attachmentIds?: string[] }, asCompany?: string): Promise<ChatMessage> {
    return this.messagingRequest<ChatMessage>(`/conversations/${encodeURIComponent(id)}/messages`, { method: 'POST', body: JSON.stringify(body) }, asCompany, 'Could not send the message');
  },

  async editMessage(messageId: string, text: string, asCompany?: string): Promise<ChatMessage> {
    return this.messagingRequest<ChatMessage>(`/messages/${encodeURIComponent(messageId)}`, { method: 'PATCH', body: JSON.stringify({ text }) }, asCompany, 'Could not edit the message');
  },

  async unsendMessage(messageId: string, asCompany?: string): Promise<ChatMessage> {
    return this.messagingRequest<ChatMessage>(`/messages/${encodeURIComponent(messageId)}`, { method: 'DELETE' }, asCompany, 'Could not unsend the message');
  },

  async conversationAction(id: string, action: 'accept' | 'ignore', asCompany?: string): Promise<Conversation> {
    return this.messagingRequest<Conversation>(`/conversations/${encodeURIComponent(id)}/${action}`, { method: 'POST' }, asCompany, 'Could not update the request');
  },

  async markRead(id: string, upToMessageId: string, asCompany?: string): Promise<void> {
    await this.messagingRequest<void>(`/conversations/${encodeURIComponent(id)}/read`, { method: 'POST', body: JSON.stringify({ upToMessageId }) }, asCompany, 'Could not mark as read');
  },

  async setConversationStatus(id: string, status: 'open' | 'done', asCompany: string): Promise<Conversation> {
    return this.messagingRequest<Conversation>(`/conversations/${encodeURIComponent(id)}/status`, { method: 'POST', body: JSON.stringify({ status }) }, asCompany, 'Could not update the conversation');
  },

  async assignConversation(id: string, seatId: string, asCompany: string): Promise<Conversation> {
    return this.messagingRequest<Conversation>(`/conversations/${encodeURIComponent(id)}/assign`, { method: 'POST', body: JSON.stringify({ seatId }) }, asCompany, 'Could not assign the conversation');
  },

  async listNotes(id: string, asCompany: string): Promise<{ items: InternalNote[] }> {
    return this.messagingRequest<{ items: InternalNote[] }>(`/conversations/${encodeURIComponent(id)}/notes`, { method: 'GET' }, asCompany, 'Could not load notes');
  },

  async addNote(id: string, text: string, asCompany: string): Promise<InternalNote> {
    return this.messagingRequest<InternalNote>(`/conversations/${encodeURIComponent(id)}/notes`, { method: 'POST', body: JSON.stringify({ text }) }, asCompany, 'Could not save the note');
  },

  /** Opens the N08 realtime socket: a single-use ticket keeps the access token out of the URL. */
  async openRealtime(asCompany?: string): Promise<WebSocket> {
    const { ticket } = await this.messagingRequest<{ ticket: string }>('/realtime/ticket', { method: 'POST' }, asCompany, 'Could not connect');
    const base = new URL(MESSAGING_API_URL, window.location.href);
    base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:';
    base.pathname = `${base.pathname.replace(/\/+$/, '')}/realtime`;
    base.search = `?ticket=${encodeURIComponent(ticket)}`;
    return new WebSocket(base.toString());
  },

  /** N03: search as the signed-in member (members-only profiles included). */
  async search(params: { q?: string; type?: string; industry?: string; city?: string; verified?: boolean; cursor?: string }): Promise<SearchResults> {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== false) q.set(k, String(v));
    });
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${SEARCH_API_URL}/search?${q.toString()}`, { headers });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Search is not available right now.');
    }
    return res.json();
  },

  async industries(): Promise<Industry[]> {
    const res = await fetch(`${SEARCH_API_URL}/taxonomy/industries`);
    if (!res.ok) return [];
    return ((await res.json()) as { items: Industry[] }).items;
  },

  /** F26 public company page data (used by the signed-in company view). */
  async getPublicCompany(slug: string): Promise<PublicCompanyProfile | null> {
    const res = await fetch(`${CARDS_PUBLIC_API_URL}/public/o/${encodeURIComponent(slug)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('Could not load the company page');
    return res.json();
  },

  /** N01: my profile; rejects with code profile_missing before the first save. */
  async getMyProfile(): Promise<MyProfile> {
    return this.profilesRequest<MyProfile>('/me/profile', { method: 'GET' }, 'Could not load your profile');
  },

  async saveMyProfile(update: ProfileUpdate): Promise<MyProfile> {
    return this.profilesRequest<MyProfile>('/me/profile', { method: 'PUT', body: JSON.stringify(update) }, 'Could not save your profile');
  },

  async addWorkHistory(entry: { companyName: string; title: string; startDate: string; endDate?: string }): Promise<WorkHistoryEntry> {
    return this.profilesRequest<WorkHistoryEntry>('/me/work-history', { method: 'POST', body: JSON.stringify(entry) }, 'Could not add the role');
  },

  async updateWorkHistory(id: string, patch: Partial<{ companyName: string; title: string; startDate: string; endDate: string; hidden: boolean }>): Promise<WorkHistoryEntry> {
    return this.profilesRequest<WorkHistoryEntry>(`/me/work-history/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }, 'Could not update the role');
  },

  async deleteWorkHistory(id: string): Promise<void> {
    await this.profilesRequest<void>(`/me/work-history/${encodeURIComponent(id)}`, { method: 'DELETE' }, 'Could not delete the role');
  },

  /** N01: a member's profile as the signed-in viewer may see it (null when not visible). */
  async getMemberProfile(handle: string): Promise<PublicMemberProfile | null> {
    try {
      return await this.profilesRequest<PublicMemberProfile>(`/members/${encodeURIComponent(handle)}`, { method: 'GET' }, 'Could not load the profile');
    } catch (err) {
      if ((err as { status?: number }).status === 404) return null;
      throw err;
    }
  },

  /** Public member profile page (apps/web-public). */
  publicMemberUrl(handle: string): string {
    return `${publicBase()}/in/${handle}`;
  },

  /** N02: ask the owner of an existing company (found by GSTIN) for access. Same answer whether or not it exists. */
  async requestCompanyAccess(req: { gstin: string; name: string; message?: string }): Promise<{ status: string; detail: string }> {
    return this.orgRequest(`/orgs/access-requests`, { method: 'POST', body: JSON.stringify(req) }, undefined, 'Could not send the request');
  },

  async listAccessRequests(tenantId: string): Promise<AccessRequest[]> {
    const data = await this.orgRequest<{ items: AccessRequest[] }>(`/orgs/${tenantId}/access-requests`, { method: 'GET' }, tenantId, 'Could not load access requests');
    return data.items || [];
  },

  async decideAccessRequest(tenantId: string, requestId: string, decision: 'approve' | 'decline', role: 'admin' | 'employee' = 'employee'): Promise<AccessRequest> {
    return this.orgRequest<AccessRequest>(
      `/orgs/${tenantId}/access-requests/${encodeURIComponent(requestId)}/decide`,
      { method: 'POST', body: JSON.stringify({ decision, role }) },
      tenantId,
      'Could not save the decision'
    );
  },

  async getPlanUsage(tenantId: string): Promise<PlanUsage> {
    return this.orgRequest<PlanUsage>(`/orgs/${tenantId}/limits`, { method: 'GET' }, tenantId, 'Could not load plan usage');
  },

  /** F14: invite a person into a seat (replaces any open invite). */
  async inviteToSeat(tenantId: string, seatId: string, req: InviteRequest): Promise<InviteSummary> {
    return this.orgRequest<InviteSummary>(`/orgs/${tenantId}/seats/${encodeURIComponent(seatId)}/invite`, { method: 'POST', body: JSON.stringify(req) }, tenantId, 'Could not send the invite');
  },

  async resendInvite(tenantId: string, seatId: string): Promise<InviteSummary> {
    return this.orgRequest<InviteSummary>(`/orgs/${tenantId}/seats/${encodeURIComponent(seatId)}/invite/resend`, { method: 'POST' }, tenantId, 'Could not resend the invite');
  },

  async revokeInvite(tenantId: string, seatId: string): Promise<InviteSummary> {
    return this.orgRequest<InviteSummary>(`/orgs/${tenantId}/seats/${encodeURIComponent(seatId)}/invite/revoke`, { method: 'POST' }, tenantId, 'Could not cancel the invite');
  },

  async listInvites(tenantId: string): Promise<InviteSummary[]> {
    const data = await this.orgRequest<{ items: InviteSummary[] }>(`/orgs/${tenantId}/invites`, { method: 'GET' }, tenantId, 'Could not load invites');
    return data.items || [];
  },

  /** F14: what an invite link is for (no sign-in needed). */
  async getInvite(token: string): Promise<InvitePreview> {
    return this.orgRequest<InvitePreview>(`/invites/${encodeURIComponent(token)}`, { method: 'GET' }, undefined, 'Could not open the invite');
  },

  async claimInvite(token: string, req: ClaimInviteRequest): Promise<ClaimInviteResponse> {
    return this.orgRequest<ClaimInviteResponse>(`/invites/${encodeURIComponent(token)}/claim`, { method: 'POST', body: JSON.stringify(req) }, undefined, 'Could not claim the invite');
  },

  async archiveSeat(tenantId: string, seatId: string): Promise<Seat> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/seats/${seatId}/archive`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to archive seat');
    }
    return res.json();
  },

  async getBrandKit(tenantId: string): Promise<BrandKit> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/brand`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to fetch brand kit');
    }
    return res.json();
  },

  async updateBrandKit(
    tenantId: string,
    req: UpdateBrandKitRequest,
    acceptAutoPick = false,
    idempotencyKey?: string
  ): Promise<BrandKit> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

    const res = await fetch(
      `${ORGANIZATION_API_URL}/orgs/${tenantId}/brand${acceptAutoPick ? '?acceptAutoPick=true' : ''}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ ...req, acceptAutoPick }),
        credentials: 'include',
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to update brand kit');
    }
    return res.json();
  },

  async getFieldLocks(tenantId: string): Promise<FieldLocks> {
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/locks`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to fetch field locks');
    }
    return res.json();
  },

  async updateFieldLocks(tenantId: string, req: UpdateFieldLocksRequest): Promise<FieldLocks> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/locks`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to update field locks');
    }
    return res.json();
  },

  async uploadLogo(tenantId: string, file: File): Promise<UploadLogoResponse> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    // Convert file to base64
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // Strip data:image/...;base64, prefix
        const base64Data = result.split(',')[1] || result;
        resolve(base64Data);
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });

    const payload: UploadLogoRequest = {
      filename: file.name,
      contentType: file.type as 'image/png' | 'image/svg+xml' | 'image/webp',
      size: file.size,
      contentBase64: base64,
    };

    const res = await fetch(`${ORGANIZATION_API_URL}/orgs/${tenantId}/brand/logo`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to upload logo');
    }
    return res.json();
  },

  async getAuditLogs(
    tenantId: string,
    params: {
      actor?: string;
      action?: string;
      entity?: string;
      startDate?: string;
      endDate?: string;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<PaginatedAuditLogs> {
    const headers: Record<string, string> = {
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const query = new URLSearchParams();
    if (params.actor) query.append('actor', params.actor);
    if (params.action) query.append('action', params.action);
    if (params.entity) query.append('entity', params.entity);
    if (params.startDate) query.append('startDate', params.startDate);
    if (params.endDate) query.append('endDate', params.endDate);
    if (params.limit !== undefined) query.append('limit', String(params.limit));
    if (params.offset !== undefined) query.append('offset', String(params.offset));

    const qs = query.toString();
    const url = `${ORGANIZATION_API_URL}/orgs/${tenantId}/audit${qs ? `?${qs}` : ''}`;

    const res = await fetch(url, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to fetch audit logs');
    }
    return res.json();
  },

  async exportAuditLogsCsv(
    tenantId: string,
    params: {
      actor?: string;
      action?: string;
      entity?: string;
      startDate?: string;
      endDate?: string;
    } = {}
  ): Promise<string> {
    const headers: Record<string, string> = {
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const query = new URLSearchParams();
    if (params.actor) query.append('actor', params.actor);
    if (params.action) query.append('action', params.action);
    if (params.entity) query.append('entity', params.entity);
    if (params.startDate) query.append('startDate', params.startDate);
    if (params.endDate) query.append('endDate', params.endDate);

    const qs = query.toString();
    const url = `${ORGANIZATION_API_URL}/orgs/${tenantId}/audit/export${qs ? `?${qs}` : ''}`;

    const res = await fetch(url, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to export audit logs');
    }
    return res.text();
  },

  async listCardQrs(tenantId: string, cardId: string): Promise<ShortLink[]> {
    const headers: Record<string, string> = {
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${CARDS_API_URL}/cards/${cardId}/qr`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to fetch card QR codes');
    }
    return res.json();
  },

  async createCardQr(
    tenantId: string,
    cardId: string,
    data: CreateCardQrRequest,
    idempotencyKey?: string
  ): Promise<ShortLink> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

    const res = await fetch(`${CARDS_API_URL}/cards/${cardId}/qr`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to create QR code');
    }
    return res.json();
  },

  async updateShortLink(
    tenantId: string,
    cardId: string,
    qrId: string,
    data: UpdateShortLinkRequest
  ): Promise<ShortLink> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Tenant-Id': tenantId,
    };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;

    const res = await fetch(`${CARDS_API_URL}/cards/${cardId}/qr/${qrId}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(data),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to update short link');
    }
    return res.json();
  },

  getQrAssetUrl(
    cardId: string,
    qrId: string,
    format: 'png' | 'svg' | 'pdf',
    size?: number,
    template?: 'a4' | 'a5',
    tenantId?: string
  ): string {
    const params = new URLSearchParams();
    if (size) params.set('size', String(size));
    if (template) params.set('template', template);
    const activeTenant = tenantId || inMemoryActiveTenantId;
    if (activeTenant) params.set('tenantId', activeTenant);
    const qs = params.toString();
    return `${CARDS_API_URL}/cards/${cardId}/qr/${qrId}.${format}${qs ? `?${qs}` : ''}`;
  },

  /** Shared headers for cards-service calls (token + active company). */
  cardsHeaders(tenantId?: string, json = false): Record<string, string> {
    const headers: Record<string, string> = {};
    if (json) headers['Content-Type'] = 'application/json';
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const activeTenant = tenantId || inMemoryActiveTenantId;
    if (activeTenant) headers['X-Tenant-Id'] = activeTenant;
    return headers;
  },

  async cardsRequest<T>(path: string, init: RequestInit, tenantId?: string, fallbackError = 'Request failed'): Promise<T> {
    const res = await fetch(`${CARDS_API_URL}${path}`, {
      ...init,
      headers: { ...this.cardsHeaders(tenantId, Boolean(init.body)), ...(init.headers as Record<string, string> | undefined) },
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || fallbackError);
    }
    return res.json() as Promise<T>;
  },

  async listCardTemplates(tenantId?: string): Promise<CardTemplate[]> {
    const data = await this.cardsRequest<{ items: CardTemplate[] }>('/cards/templates', { method: 'GET' }, tenantId, 'Could not load card templates');
    return data.items || [];
  },

  async getCard(cardId: string, tenantId?: string): Promise<Card> {
    return this.cardsRequest<Card>(`/cards/${encodeURIComponent(cardId)}`, { method: 'GET' }, tenantId, 'Could not load the card');
  },

  async updateCard(cardId: string, update: UpdateCardRequest, tenantId?: string): Promise<Card> {
    return this.cardsRequest<Card>(
      `/cards/${encodeURIComponent(cardId)}`,
      { method: 'PATCH', body: JSON.stringify(update) },
      tenantId,
      'Could not save the card'
    );
  },

  async publishCard(cardId: string, tenantId?: string): Promise<Card> {
    return this.cardsRequest<Card>(`/cards/${encodeURIComponent(cardId)}/publish`, { method: 'POST' }, tenantId, 'Could not publish the card');
  },

  async approveCard(cardId: string, tenantId?: string): Promise<Card> {
    return this.cardsRequest<Card>(`/cards/${encodeURIComponent(cardId)}/approve`, { method: 'POST' }, tenantId, 'Could not approve the card');
  },

  /** Card summaries (name, status, public URL) for every card in the company. */
  async listCardSummaries(tenantId?: string): Promise<CardSummary[]> {
    const data = await this.cardsRequest<{ items: CardSummary[] }>('/cards', { method: 'GET' }, tenantId, 'Could not load cards');
    return data.items || [];
  },

  async getOverviewStats(tenantId?: string): Promise<OverviewStats> {
    return this.cardsRequest<OverviewStats>('/stats/overview', { method: 'GET' }, tenantId, 'Could not load the overview');
  },

  /** The newest page of leads this person may see. */
  async listLeads(tenantId?: string): Promise<LeadSummary[]> {
    const data = await this.cardsRequest<{ items: LeadSummary[] }>('/leads', { method: 'GET' }, tenantId, 'Could not load leads');
    return data.items || [];
  },

  /** One page of leads. `owner: 'me'` limits the list to the caller's own cards, even for admins. */
  async listLeadsPage(
    query: { status?: string; due?: string; owner?: 'me' | 'all'; limit?: number; cursor?: string } = {},
    tenantId?: string
  ): Promise<{ items: LeadSummary[]; nextCursor?: string }> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== '') params.set(key, String(value));
    const qs = params.toString();
    const data = await this.cardsRequest<{ items: LeadSummary[]; nextCursor?: string }>(`/leads${qs ? `?${qs}` : ''}`, { method: 'GET' }, tenantId, 'Could not load leads');
    return { items: data.items || [], nextCursor: data.nextCursor };
  },

  /** Changes a lead's status, follow-up date (null clears it) or lost reason. */
  async updateLead(
    leadId: string,
    patch: { status?: LeadSummary['status']; followUpAt?: string | null; lostReason?: string | null },
    tenantId?: string
  ): Promise<LeadSummary> {
    return this.cardsRequest<LeadSummary>(
      `/leads/${encodeURIComponent(leadId)}`,
      { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) },
      tenantId,
      'Could not save the lead. Try again.'
    );
  },

  async listLeadNotes(leadId: string, tenantId?: string): Promise<LeadNote[]> {
    const data = await this.cardsRequest<{ items: LeadNote[] }>(`/leads/${encodeURIComponent(leadId)}/notes`, { method: 'GET' }, tenantId, 'Could not load the notes');
    return data.items || [];
  },

  async addLeadNote(leadId: string, text: string, tenantId?: string): Promise<LeadNote> {
    return this.cardsRequest<LeadNote>(
      `/leads/${encodeURIComponent(leadId)}/notes`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) },
      tenantId,
      'Could not save the note. Try again.'
    );
  },

  /** Adds a lead by hand, for example from a chat that started on an employee's card. The key makes a repeat harmless. */
  async createLead(
    lead: { idempotencyKey: string; cardId: string; name: string; phone: string; company?: string; note?: string },
    tenantId?: string
  ): Promise<void> {
    await this.cardsRequest<unknown>(
      '/leads:sync',
      { method: 'POST', body: JSON.stringify({ items: [{ ...lead, capturedAt: new Date().toISOString() }] }) },
      tenantId,
      'Could not create the lead'
    );
  },

  /** F26: public company page settings (catalogue, portfolio, documents, people, routing, SEO). */
  async getCompanyProfile(tenantId?: string): Promise<CompanyProfileSettings> {
    return this.cardsRequest<CompanyProfileSettings>('/company-profile', { method: 'GET' }, tenantId, 'Could not load the company page');
  },

  async updateCompanyProfile(settings: CompanyProfileSettings, tenantId?: string): Promise<CompanyProfileSettings> {
    const { limits: _limits, ...body } = settings;
    return this.cardsRequest<CompanyProfileSettings>(
      '/company-profile',
      { method: 'PUT', body: JSON.stringify(body) },
      tenantId,
      'Could not save the company page'
    );
  },

  /** Public company page (apps/web-public). */
  publicCompanyUrl(companySlug: string): string {
    return `${publicBase()}/${companySlug}`;
  },

  /** Public visitor page for a card (apps/web-public). */
  publicCardUrl(cardSlug: string): string {
    return `${publicBase()}/c/${cardSlug}`;
  },

  /**
   * Downloads a protected file (QR asset, standee) with the in-memory access
   * token and saves it. A plain link or window.open cannot send the token,
   * and the cards service requires it (D-SERVICE-AUTH).
   */
  async downloadProtectedFile(url: string, filename: string, tenantId?: string): Promise<void> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const activeTenant = tenantId || inMemoryActiveTenantId;
    if (activeTenant) headers['X-Tenant-Id'] = activeTenant;

    const res = await fetch(url, { method: 'GET', headers, credentials: 'include' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Could not download the file. Try again.');
    }
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  },

  /** Fetches a protected image (QR preview) with the access token and returns an object URL. */
  async fetchProtectedObjectUrl(url: string, tenantId?: string): Promise<string> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const activeTenant = tenantId || inMemoryActiveTenantId;
    if (activeTenant) headers['X-Tenant-Id'] = activeTenant;
    const res = await fetch(url, { method: 'GET', headers, credentials: 'include' });
    if (!res.ok) throw new Error('Could not load the QR code');
    return URL.createObjectURL(await res.blob());
  },

  getStandeeUrl(tenantId: string, branchId?: string, template: 'a4' | 'a5' = 'a4'): string {
    const params = new URLSearchParams({ template });
    const qs = params.toString();
    if (branchId) {
      return `${CARDS_API_URL}/orgs/${tenantId}/branches/${branchId}/qr/standee?${qs}`;
    }
    return `${CARDS_API_URL}/orgs/${tenantId}/qr/standee?${qs}`;
  },

  // ---- F22 Notifications ----
  notificationsHeaders(json = false): Record<string, string> {
    const headers: Record<string, string> = {};
    if (json) headers['Content-Type'] = 'application/json';
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (inMemoryActiveTenantId) headers['X-Tenant-Id'] = inMemoryActiveTenantId;
    return headers;
  },

  async notificationsRequest<T>(path: string, init: RequestInit, fallbackError = 'Request failed'): Promise<T> {
    const res = await fetch(`${NOTIFICATIONS_API_URL}${path}`, {
      ...init,
      headers: { ...this.notificationsHeaders(Boolean(init.body)), ...(init.headers as Record<string, string> | undefined) },
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || fallbackError);
    }
    return res.json() as Promise<T>;
  },

  async getNotifications(params?: { status?: string; limit?: number; offset?: number }): Promise<PaginatedNotifications> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    return this.notificationsRequest<PaginatedNotifications>(
      `/notifications${qs.toString() ? `?${qs.toString()}` : ''}`,
      { method: 'GET' },
      'Could not load notifications'
    );
  },

  async getUnreadNotificationCount(): Promise<{ count: number }> {
    return this.notificationsRequest<{ count: number }>(
      '/notifications/unread-count',
      { method: 'GET' },
      'Could not load notification count'
    );
  },

  async markNotificationRead(id: string): Promise<Notification> {
    return this.notificationsRequest<Notification>(
      `/notifications/${encodeURIComponent(id)}/read`,
      { method: 'POST' },
      'Could not mark notification as read'
    );
  },

  async markAllNotificationsRead(): Promise<{ updatedCount: number }> {
    return this.notificationsRequest<{ updatedCount: number }>(
      '/notifications/read-all',
      { method: 'POST' },
      'Could not mark all notifications as read'
    );
  },

  async getNotificationPreferences(): Promise<NotificationPreferences> {
    return this.notificationsRequest<NotificationPreferences>(
      '/notification-preferences',
      { method: 'GET' },
      'Could not load notification preferences'
    );
  },

  async updateNotificationPreferences(patch: UpdateNotificationPreferencesRequest): Promise<NotificationPreferences> {
    return this.notificationsRequest<NotificationPreferences>(
      '/notification-preferences',
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      },
      'Could not update notification preferences'
    );
  },

  // ---- Media Service ----
  async uploadMedia(file: File, purpose: 'chat_attachment' | 'logo' | 'document' | 'avatar' = 'chat_attachment'): Promise<MediaFile> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('purpose', purpose);

    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (inMemoryActiveTenantId) headers['X-Tenant-Id'] = inMemoryActiveTenantId;

    const res = await fetch(`${MEDIA_API_URL}/media`, {
      method: 'POST',
      headers,
      body: formData,
      credentials: 'include',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Could not upload file');
    }

    return res.json();
  },

  async getMediaUrl(id: string): Promise<{ url: string; expiresAt: string }> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (inMemoryActiveTenantId) headers['X-Tenant-Id'] = inMemoryActiveTenantId;

    const res = await fetch(`${MEDIA_API_URL}/media/${encodeURIComponent(id)}/url`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Could not load media URL');
    return res.json();
  },

  // ---- Calls Service (N11) ----
  callsHeaders(tenantId?: string, json = false): Record<string, string> {
    const headers: Record<string, string> = {};
    if (json) headers['Content-Type'] = 'application/json';
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const activeTenant = tenantId || inMemoryActiveTenantId;
    if (activeTenant) headers['X-Tenant-Id'] = activeTenant;
    return headers;
  },

  async callsRequest<T>(path: string, init: RequestInit, tenantId?: string, fallbackError = 'Request failed'): Promise<T> {
    const res = await fetch(`${CALLS_API_URL}${path}`, {
      ...init,
      headers: { ...this.callsHeaders(tenantId, Boolean(init.body)), ...(init.headers as Record<string, string> | undefined) },
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || fallbackError);
    }
    return res.json() as Promise<T>;
  },

  async createCallRequest(body: CreateCallRequest): Promise<CallRequest> {
    return this.callsRequest<CallRequest>(
      '/calls',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
      undefined,
      'Could not submit call request'
    );
  },

  async getMyCallRequests(params?: { role?: 'requester' | 'receiver'; status?: string; page?: number; limit?: number }): Promise<CallRequestPage> {
    const qs = new URLSearchParams();
    if (params?.role) qs.set('role', params.role);
    if (params?.status) qs.set('status', params.status);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return this.callsRequest<CallRequestPage>(
      `/calls/my${qs.toString() ? `?${qs.toString()}` : ''}`,
      { method: 'GET' },
      undefined,
      'Could not load your call requests'
    );
  },

  async getOrgCallRequests(params?: { status?: string; page?: number; limit?: number }, tenantId?: string): Promise<CallRequestPage> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return this.callsRequest<CallRequestPage>(
      `/calls/org${qs.toString() ? `?${qs.toString()}` : ''}`,
      { method: 'GET' },
      tenantId,
      'Could not load company call requests'
    );
  },

  async getCallRequest(id: string, tenantId?: string): Promise<CallRequest> {
    return this.callsRequest<CallRequest>(
      `/calls/${encodeURIComponent(id)}`,
      { method: 'GET' },
      tenantId,
      'Could not load call request details'
    );
  },

  async acceptCallRequest(id: string, chosenSlot: { start: string; end: string }): Promise<CallRequest> {
    return this.callsRequest<CallRequest>(
      `/calls/${encodeURIComponent(id)}/accept`,
      {
        method: 'POST',
        body: JSON.stringify({ chosenSlot }),
      },
      undefined,
      'Could not accept call request'
    );
  },

  async proposeCallSlot(id: string, proposedSlots: Array<{ start: string; end: string }>): Promise<CallRequest> {
    return this.callsRequest<CallRequest>(
      `/calls/${encodeURIComponent(id)}/propose`,
      {
        method: 'POST',
        body: JSON.stringify({ proposedSlots }),
      },
      undefined,
      'Could not propose alternate slot'
    );
  },

  async respondCallProposal(id: string, action: 'accept' | 'decline', chosenSlot?: { start: string; end: string }): Promise<CallRequest> {
    return this.callsRequest<CallRequest>(
      `/calls/${encodeURIComponent(id)}/respond-proposal`,
      {
        method: 'POST',
        body: JSON.stringify({ action, chosenSlot }),
      },
      undefined,
      'Could not respond to proposed slot'
    );
  },

  async declineCallRequest(id: string, reason?: string): Promise<CallRequest> {
    return this.callsRequest<CallRequest>(
      `/calls/${encodeURIComponent(id)}/decline`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
      undefined,
      'Could not decline call request'
    );
  },

  async cancelCallRequest(id: string, reason?: string): Promise<CallRequest> {
    return this.callsRequest<CallRequest>(
      `/calls/${encodeURIComponent(id)}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
      undefined,
      'Could not cancel call request'
    );
  },

  async recordCallOutcome(id: string, outcome: 'connected' | 'unreachable' | 'rescheduled', notes?: string): Promise<CallRequest> {
    return this.callsRequest<CallRequest>(
      `/calls/${encodeURIComponent(id)}/outcome`,
      {
        method: 'POST',
        body: JSON.stringify({ outcome, notes }),
      },
      undefined,
      'Could not record call outcome'
    );
  },

  // ---- Profiles & Privacy Service (N10) ----
  async getPrivacySettings(): Promise<PrivacySettings> {
    return this.profilesRequest<PrivacySettings>('/me/privacy', { method: 'GET' }, 'Could not load privacy settings');
  },

  async updatePrivacySettings(settings: Partial<PrivacySettings>): Promise<PrivacySettings> {
    return this.profilesRequest<PrivacySettings>(
      '/me/privacy',
      { method: 'PUT', body: JSON.stringify(settings) },
      'Could not update privacy settings'
    );
  },

  async requestDataExport(): Promise<ExportJob> {
    return this.profilesRequest<ExportJob>('/me/exports', { method: 'POST' }, 'Could not request data export');
  },

  async listDataExports(): Promise<{ items: ExportJob[] }> {
    return this.profilesRequest<{ items: ExportJob[] }>('/me/exports', { method: 'GET' }, 'Could not list data exports');
  },

  async getDataExport(exportId: string): Promise<ExportJob> {
    return this.profilesRequest<ExportJob>(
      `/me/exports/${encodeURIComponent(exportId)}`,
      { method: 'GET' },
      'Could not retrieve export job'
    );
  },

  async scheduleAccountDeletion(code: string): Promise<DeletionRequest> {
    return this.profilesRequest<DeletionRequest>(
      '/me/deletion',
      { method: 'POST', body: JSON.stringify({ code }) },
      'Could not schedule account deletion'
    );
  },

  async cancelAccountDeletion(): Promise<DeletionRequest> {
    return this.profilesRequest<DeletionRequest>(
      '/me/deletion',
      { method: 'DELETE' },
      'Could not cancel account deletion'
    );
  },

  async submitGrievance(category: string, text: string): Promise<{ id: string; acknowledgedBy: string }> {
    return this.profilesRequest<{ id: string; acknowledgedBy: string }>(
      '/grievances',
      { method: 'POST', body: JSON.stringify({ category, text }) },
      'Could not submit grievance'
    );
  },

  // ---- Payments & Billing Service (F17, F18) ----
  async getBillingPlans(): Promise<PlanDetails[]> {
    const res = await fetch(`${PAYMENTS_API_URL}/plans`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to fetch billing plans');
    }
    return res.json();
  },

  async getCurrentSubscription(): Promise<SubscriptionResponse | null> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (inMemoryActiveTenantId) headers['X-Tenant-Id'] = inMemoryActiveTenantId;

    const res = await fetch(`${PAYMENTS_API_URL}/subscriptions/current`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to fetch current subscription');
    }
    return res.json();
  },

  async createSubscription(req: CreateSubscriptionRequest): Promise<SubscriptionResponse> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (inMemoryActiveTenantId) headers['X-Tenant-Id'] = inMemoryActiveTenantId;

    const res = await fetch(`${PAYMENTS_API_URL}/subscriptions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to create subscription');
    }
    return res.json();
  },

  async updateSubscriptionSeats(
    subscriptionId: string,
    seats: number
  ): Promise<SubscriptionResponse & { proration?: Record<string, unknown> }> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (inMemoryActiveTenantId) headers['X-Tenant-Id'] = inMemoryActiveTenantId;

    const payload: UpdateSubscriptionSeatsRequest = { seats };
    const res = await fetch(`${PAYMENTS_API_URL}/subscriptions/${encodeURIComponent(subscriptionId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to update subscription seats');
    }
    return res.json();
  },

  async listInvoices(): Promise<InvoiceResponse[]> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (inMemoryActiveTenantId) headers['X-Tenant-Id'] = inMemoryActiveTenantId;

    const res = await fetch(`${PAYMENTS_API_URL}/invoices`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || 'Failed to list invoices');
    }
    return res.json();
  },

  getInvoicePdfUrl(invoiceId: string): string {
    return `${PAYMENTS_API_URL}/invoices/${encodeURIComponent(invoiceId)}/pdf`;
  },

  // --- NFC & Physical Cards (F19, F20, F21) ---
  async listNfcCatalogue(): Promise<Record<string, unknown>[]> {
    const res = await fetch(`${PAYMENTS_API_URL}/nfc/catalogue`);
    if (!res.ok) throw new Error('Failed to fetch NFC catalogue');
    return res.json();
  },

  async createNfcOrder(tenantId: string, req: Record<string, unknown>): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    headers['X-Tenant-Id'] = tenantId || inMemoryActiveTenantId || '';

    const res = await fetch(`${PAYMENTS_API_URL}/nfc/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to create NFC order');
    }
    return res.json();
  },

  async listNfcOrders(tenantId: string): Promise<Record<string, unknown>[]> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    headers['X-Tenant-Id'] = tenantId || inMemoryActiveTenantId || '';

    const res = await fetch(`${PAYMENTS_API_URL}/nfc/orders`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to list NFC orders');
    }
    return res.json();
  },

  async getNfcOrder(tenantId: string, id: string): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    headers['X-Tenant-Id'] = tenantId || inMemoryActiveTenantId || '';

    const res = await fetch(`${PAYMENTS_API_URL}/nfc/orders/${encodeURIComponent(id)}`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) throw new Error(`NFC order ${id} not found`);
    return res.json();
  },

  async approveNfcOrderProof(tenantId: string, id: string): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    headers['X-Tenant-Id'] = tenantId || inMemoryActiveTenantId || '';

    const res = await fetch(`${PAYMENTS_API_URL}/nfc/orders/${encodeURIComponent(id)}/approve-proof`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to approve NFC proof');
    }
    return res.json();
  },

  async checkoutNfcOrder(tenantId: string, id: string): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    headers['X-Tenant-Id'] = tenantId || inMemoryActiveTenantId || '';

    const res = await fetch(`${PAYMENTS_API_URL}/nfc/orders/${encodeURIComponent(id)}/checkout`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to checkout NFC order');
    }
    return res.json();
  },

  async disableNfcChip(tenantId: string, uid: string, reason = 'lost'): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    headers['X-Tenant-Id'] = tenantId || inMemoryActiveTenantId || '';

    const res = await fetch(`${CARDS_API_URL}/nfc/chips/${encodeURIComponent(uid)}/disable`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ reason }),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to disable NFC chip');
    }
    return res.json();
  },

  async getChipStatus(tenantId: string, uid: string): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (tenantId) headers['X-Tenant-Id'] = tenantId;

    const res = await fetch(`${CARDS_API_URL}/nfc/chips/${encodeURIComponent(uid)}/status`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) throw new Error(`Chip ${uid} not found`);
    return res.json();
  },

  /** F23: Analytics methods (port 4011) */
  analyticsHeaders(tenantId?: string, json = false): Record<string, string> {
    const headers: Record<string, string> = {};
    if (json) headers['Content-Type'] = 'application/json';
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const activeTenant = tenantId || inMemoryActiveTenantId;
    if (activeTenant) headers['X-Tenant-Id'] = activeTenant;
    return headers;
  },

  async analyticsRequest<T>(path: string, init: RequestInit, tenantId?: string, fallbackError = 'Request failed'): Promise<T> {
    const res = await fetch(`${ANALYTICS_API_URL}${path}`, {
      ...init,
      headers: { ...this.analyticsHeaders(tenantId, Boolean(init.body)), ...(init.headers as Record<string, string> | undefined) },
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.title || fallbackError);
    }
    return res.json() as Promise<T>;
  },

  async getAnalyticsSummary(params: { tenantId?: string; cardId?: string; branchId?: string; periodDays?: 7 | 30 | 90 }): Promise<AnalyticsSummary> {
    const query = new URLSearchParams();
    if (params.cardId) query.set('cardId', params.cardId);
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.periodDays) query.set('period', `${params.periodDays}d`);
    const qs = query.toString();
    return this.analyticsRequest<AnalyticsSummary>(`/analytics/summary${qs ? `?${qs}` : ''}`, { method: 'GET' }, params.tenantId, 'Could not load analytics summary');
  },

  async getAnalyticsTimeseries(params: { tenantId?: string; cardId?: string; branchId?: string; periodDays?: 7 | 30 | 90 }): Promise<AnalyticsTimeseriesResponse> {
    const query = new URLSearchParams();
    if (params.cardId) query.set('cardId', params.cardId);
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.periodDays) query.set('period', `${params.periodDays}d`);
    const qs = query.toString();
    return this.analyticsRequest<AnalyticsTimeseriesResponse>(`/analytics/timeseries${qs ? `?${qs}` : ''}`, { method: 'GET' }, params.tenantId, 'Could not load analytics timeseries');
  },

  async getAnalyticsLeaderboard(params: { tenantId?: string; branchId?: string; periodDays?: 7 | 30 | 90; limit?: number }): Promise<AnalyticsLeaderboardResponse> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.periodDays) query.set('period', `${params.periodDays}d`);
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return this.analyticsRequest<AnalyticsLeaderboardResponse>(`/analytics/leaderboard${qs ? `?${qs}` : ''}`, { method: 'GET' }, params.tenantId, 'Could not load analytics leaderboard');
  },

  // --- N05 Posts & Feed ---
  async getFeed(cursor?: string, limit = 20, tab = 'for_you'): Promise<FeedPage> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (inMemoryActiveTenantId) headers['X-Act-As-Company'] = inMemoryActiveTenantId;
    const q = new URLSearchParams();
    if (cursor) q.set('cursor', cursor);
    if (limit) q.set('limit', String(limit));
    if (tab) q.set('tab', tab);
    const qs = q.toString();
    const res = await fetch(`${SOCIAL_API_URL}/feed${qs ? `?${qs}` : ''}`, { method: 'GET', headers, credentials: 'include' });
    if (!res.ok) throw new Error('Failed to load feed');
    return res.json();
  },

  async createPost(body: PostInput, actAsCompany?: string): Promise<Post> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (actAsCompany || inMemoryActiveTenantId) headers['X-Act-As-Company'] = actAsCompany || inMemoryActiveTenantId || '';
    const res = await fetch(`${SOCIAL_API_URL}/posts`, { method: 'POST', headers, body: JSON.stringify(body), credentials: 'include' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to create post');
    }
    return res.json();
  },

  async repostPost(postId: string, comment?: string, actAsCompany?: string): Promise<Post> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (actAsCompany || inMemoryActiveTenantId) headers['X-Act-As-Company'] = actAsCompany || inMemoryActiveTenantId || '';
    const res = await fetch(`${SOCIAL_API_URL}/posts/${encodeURIComponent(postId)}/repost`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ comment }),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to repost');
    }
    return res.json();
  },

  async votePoll(postId: string, optionId: string): Promise<Post> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${SOCIAL_API_URL}/posts/${encodeURIComponent(postId)}/poll/vote`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ optionId }),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to vote on poll');
    }
    return res.json();
  },

  async addReaction(postId: string, kind: 'like' | 'celebrate' | 'insightful'): Promise<void> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${SOCIAL_API_URL}/posts/${encodeURIComponent(postId)}/reactions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ kind }),
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to react to post');
  },

  async addComment(postId: string, text: string): Promise<PostComment> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${SOCIAL_API_URL}/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text }),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to add comment');
    }
    return res.json();
  },

  async getPostDrafts(): Promise<PostDraft[]> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (inMemoryActiveTenantId) headers['X-Act-As-Company'] = inMemoryActiveTenantId;
    const res = await fetch(`${SOCIAL_API_URL}/me/post-drafts`, { method: 'GET', headers, credentials: 'include' });
    if (!res.ok) return [];
    return res.json();
  },

  // --- N06 Relationships & Endorsements ---
  async proposeRelationship(orgId: string, body: RelationshipInput): Promise<Relationship> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${GRAPH_API_URL}/orgs/${encodeURIComponent(orgId)}/relationships`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to propose relationship');
    }
    return res.json();
  },

  async confirmRelationship(orgId: string, relId: string, edits?: RelationshipConfirmInput): Promise<Relationship> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${GRAPH_API_URL}/orgs/${encodeURIComponent(orgId)}/relationships/${encodeURIComponent(relId)}/confirm`, {
      method: 'POST',
      headers,
      body: JSON.stringify(edits || {}),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to confirm relationship');
    }
    return res.json();
  },

  async declineRelationship(orgId: string, relId: string): Promise<void> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${GRAPH_API_URL}/orgs/${encodeURIComponent(orgId)}/relationships/${encodeURIComponent(relId)}/decline`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to decline relationship');
  },

  async endRelationship(orgId: string, relId: string): Promise<void> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${GRAPH_API_URL}/orgs/${encodeURIComponent(orgId)}/relationships/${encodeURIComponent(relId)}`, {
      method: 'DELETE',
      headers,
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to end relationship');
  },

  async updateRelationship(orgId: string, relId: string, patch: RelationshipPatch): Promise<Relationship> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${GRAPH_API_URL}/orgs/${encodeURIComponent(orgId)}/relationships/${encodeURIComponent(relId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(patch),
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to update relationship');
    return res.json();
  },

  async getPublicRelationships(slug: string): Promise<PublicRelationshipsSummary> {
    const res = await fetch(`${GRAPH_API_URL}/companies/${encodeURIComponent(slug)}/relationships`, { method: 'GET', credentials: 'include' });
    if (!res.ok) throw new Error('Failed to load company relationships');
    return res.json();
  },

  async getRelationshipProposals(orgId: string): Promise<Relationship[]> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${GRAPH_API_URL}/orgs/${encodeURIComponent(orgId)}/relationships/proposals`, { method: 'GET', headers, credentials: 'include' });
    if (!res.ok) return [];
    return res.json();
  },

  async createEndorsement(orgId: string, body: EndorsementInput): Promise<Endorsement> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${GRAPH_API_URL}/orgs/${encodeURIComponent(orgId)}/endorsements`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to create endorsement');
    }
    return res.json();
  },

  async approveEndorsement(orgId: string, endId: string): Promise<Endorsement> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${GRAPH_API_URL}/orgs/${encodeURIComponent(orgId)}/endorsements/${encodeURIComponent(endId)}/approve`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to approve endorsement');
    return res.json();
  },

  async hideEndorsement(orgId: string, endId: string, visibility: 'public' | 'hidden'): Promise<Endorsement> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${GRAPH_API_URL}/orgs/${encodeURIComponent(orgId)}/endorsements/${encodeURIComponent(endId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ visibility }),
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to update endorsement visibility');
    return res.json();
  },

  async getCompanyEndorsements(idOrSlug: string): Promise<Endorsement[]> {
    const res = await fetch(`${GRAPH_API_URL}/companies/${encodeURIComponent(idOrSlug)}/endorsements`, { method: 'GET', credentials: 'include' });
    if (!res.ok) return [];
    return res.json();
  },

  // --- N07 Requirements & RFQs ---
  async createRequirement(body: RequirementInput, actAsCompany?: string): Promise<Requirement> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (actAsCompany || inMemoryActiveTenantId) headers['X-Act-As-Company'] = actAsCompany || inMemoryActiveTenantId || '';
    const res = await fetch(`${REQUIREMENTS_API_URL}/requirements`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to post requirement');
    }
    return res.json();
  },

  async getRequirement(id: string): Promise<Requirement> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (inMemoryActiveTenantId) headers['X-Act-As-Company'] = inMemoryActiveTenantId;
    const res = await fetch(`${REQUIREMENTS_API_URL}/requirements/${encodeURIComponent(id)}`, { method: 'GET', headers, credentials: 'include' });
    if (!res.ok) throw new Error('Failed to load requirement');
    return res.json();
  },

  async closeRequirement(id: string, reason: 'fulfilled' | 'cancelled'): Promise<Requirement> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (inMemoryActiveTenantId) headers['X-Act-As-Company'] = inMemoryActiveTenantId;
    const res = await fetch(`${REQUIREMENTS_API_URL}/requirements/${encodeURIComponent(id)}/close`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ reason }),
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to close requirement');
    return res.json();
  },

  async getMyRequirements(actAsCompany?: string): Promise<Requirement[]> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (actAsCompany || inMemoryActiveTenantId) headers['X-Act-As-Company'] = actAsCompany || inMemoryActiveTenantId || '';
    const res = await fetch(`${REQUIREMENTS_API_URL}/me/requirements`, { method: 'GET', headers, credentials: 'include' });
    if (!res.ok) return [];
    return res.json();
  },

  async getMatchedRequirements(orgId: string, cursor?: string, limit = 20): Promise<MatchedRequirementPage> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const q = new URLSearchParams();
    if (cursor) q.set('cursor', cursor);
    if (limit) q.set('limit', String(limit));
    const qs = q.toString();
    const res = await fetch(`${REQUIREMENTS_API_URL}/orgs/${encodeURIComponent(orgId)}/matched-requirements${qs ? `?${qs}` : ''}`, { method: 'GET', headers, credentials: 'include' });
    if (!res.ok) return { items: [] };
    return res.json();
  },

  async getRequirementResponses(id: string, actAsCompany?: string): Promise<BuyerQuoteComparisonView> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (actAsCompany || inMemoryActiveTenantId) headers['X-Act-As-Company'] = actAsCompany || inMemoryActiveTenantId || '';
    const res = await fetch(`${REQUIREMENTS_API_URL}/requirements/${encodeURIComponent(id)}/responses`, { method: 'GET', headers, credentials: 'include' });
    if (!res.ok) throw new Error('Failed to load quote responses');
    return res.json();
  },

  async submitQuoteResponse(id: string, body: QuoteResponseInput, actAsCompany?: string): Promise<QuoteResponse> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (actAsCompany || inMemoryActiveTenantId) headers['X-Act-As-Company'] = actAsCompany || inMemoryActiveTenantId || '';
    const res = await fetch(`${REQUIREMENTS_API_URL}/requirements/${encodeURIComponent(id)}/responses`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to submit quote response');
    }
    return res.json();
  },

  async shortlistQuote(id: string, respId: string, actAsCompany?: string): Promise<void> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (actAsCompany || inMemoryActiveTenantId) headers['X-Act-As-Company'] = actAsCompany || inMemoryActiveTenantId || '';
    const res = await fetch(`${REQUIREMENTS_API_URL}/requirements/${encodeURIComponent(id)}/responses/${encodeURIComponent(respId)}/shortlist`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to shortlist quote');
  },

  async declineQuote(id: string, respId: string, actAsCompany?: string): Promise<void> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    if (actAsCompany || inMemoryActiveTenantId) headers['X-Act-As-Company'] = actAsCompany || inMemoryActiveTenantId || '';
    const res = await fetch(`${REQUIREMENTS_API_URL}/requirements/${encodeURIComponent(id)}/responses/${encodeURIComponent(respId)}/decline`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to decline quote');
  },

  async getPublicBoard(city: string, industry: string, cursor?: string, limit = 20): Promise<MatchedRequirementPage> {
    const q = new URLSearchParams();
    if (cursor) q.set('cursor', cursor);
    if (limit) q.set('limit', String(limit));
    const qs = q.toString();
    const res = await fetch(`${REQUIREMENTS_API_URL}/board/${encodeURIComponent(city)}/${encodeURIComponent(industry)}${qs ? `?${qs}` : ''}`, { method: 'GET', credentials: 'include' });
    if (!res.ok) return { items: [] };
    return res.json();
  },

  // F27: Student Plan
  async sendStudentEmailOtp(body: StudentVerifyEmailInput): Promise<StudentStatusResponse> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${IDENTITY_API_URL}/students/verify-email`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to send college email OTP');
    }
    return res.json();
  },

  async confirmStudentEmailOtp(body: StudentVerifyEmailConfirmInput): Promise<StudentStatusResponse> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${IDENTITY_API_URL}/students/verify-email:confirm`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to confirm college email OTP');
    }
    return res.json();
  },

  async submitStudentIdDocuments(body: StudentVerifyIdInput): Promise<StudentVerification> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${IDENTITY_API_URL}/students/verify-id`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to submit student ID documents');
    }
    return res.json();
  },

  async getStudentMe(): Promise<StudentVerification | null> {
    const headers: Record<string, string> = {};
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${IDENTITY_API_URL}/students/me`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to fetch student status');
    }
    return res.json();
  },

  async patchStudentMe(body: StudentPatchInput): Promise<StudentVerification> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (inMemoryAccessToken) headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${IDENTITY_API_URL}/students/me`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(body),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to update student profile');
    }
    return res.json();
  },
};

