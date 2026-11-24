export * from './api-types';
import type { components } from './api-types';

// Sign-in: Google and email + password (D-AUTH-EMAIL)
export type AuthMethods = components['schemas']['AuthMethods'];
export type SignupRequest = components['schemas']['SignupRequest'];
export type PasswordLoginRequest = components['schemas']['PasswordLoginRequest'];
export type CodeVerifyRequest = components['schemas']['CodeVerifyRequest'];
export type ForgotPasswordRequest = components['schemas']['ForgotPasswordRequest'];
export type ResetPasswordRequest = components['schemas']['ResetPasswordRequest'];
export type ChangePasswordRequest = components['schemas']['ChangePasswordRequest'];
export type ResendCodeRequest = components['schemas']['ResendCodeRequest'];
export type CodeTicket = components['schemas']['CodeTicket'];
export type AuthResult = components['schemas']['AuthResult'];

export type Organization = components['schemas']['Organization'];
export type CreateOrganizationRequest = components['schemas']['CreateOrganizationRequest'];
export type UpdateOrganizationRequest = components['schemas']['UpdateOrganizationRequest'];
export type BrandColours = components['schemas']['BrandColours'];
export type Address = components['schemas']['Address'];
export type SocialLinks = components['schemas']['SocialLinks'];
export type MapPin = components['schemas']['MapPin'];
export type BranchContact = components['schemas']['BranchContact'];
export type Branch = components['schemas']['Branch'];
export type CreateBranchRequest = components['schemas']['CreateBranchRequest'];
export type UpdateBranchRequest = components['schemas']['UpdateBranchRequest'];
export type Department = components['schemas']['Department'];
export type CreateDepartmentRequest = components['schemas']['CreateDepartmentRequest'];
export type UpdateDepartmentRequest = components['schemas']['UpdateDepartmentRequest'];
export type Team = components['schemas']['Team'];
export type CreateTeamRequest = components['schemas']['CreateTeamRequest'];
export type UpdateTeamRequest = components['schemas']['UpdateTeamRequest'];
export type OrgChartNode = components['schemas']['OrgChartNode'];
export type MovePersonRequest = components['schemas']['MovePersonRequest'];
export type AuditLogEntry = components['schemas']['AuditLogEntry'];
export type PaginatedAuditLogs = components['schemas']['PaginatedAuditLogs'];
export type PaginatedBranches = components['schemas']['PaginatedBranches'];
export type PaginatedDepartments = components['schemas']['PaginatedDepartments'];
export type PaginatedTeams = components['schemas']['PaginatedTeams'];
export type Seat = components['schemas']['Seat'];
export type CreateSeatRequest = components['schemas']['CreateSeatRequest'];
export type UpdateSeatRequest = components['schemas']['UpdateSeatRequest'];
export type AssignSeatRequest = components['schemas']['AssignSeatRequest'];
export type SeatCardBinding = components['schemas']['SeatCardBinding'];
export type PaginatedSeats = components['schemas']['PaginatedSeats'];
export type BrandColoursKit = components['schemas']['BrandColoursKit'];
export type BrandKit = components['schemas']['BrandKit'];
export type UpdateBrandKitRequest = components['schemas']['UpdateBrandKitRequest'];
export type FieldLocks = components['schemas']['FieldLocks'];
export type UpdateFieldLocksRequest = components['schemas']['UpdateFieldLocksRequest'];
export type UploadLogoRequest = components['schemas']['UploadLogoRequest'];
export type UploadLogoResponse = components['schemas']['UploadLogoResponse'];
export type ShortLink = components['schemas']['ShortLink'];
export type ShortLinkResolution = components['schemas']['ShortLinkResolution'];
export type CreateCardQrRequest = components['schemas']['CreateCardQrRequest'];
export type UpdateShortLinkRequest = components['schemas']['UpdateShortLinkRequest'];
export type AnalyticsEvent = components['schemas']['AnalyticsEvent'];
export type PublicCardResponse = components['schemas']['PublicCardResponse'];
export type SharebackRequest = components['schemas']['SharebackRequest'];
export type SharebackResponse = components['schemas']['SharebackResponse'];

export type Card = components['schemas']['Card'];
export type CardSummary = components['schemas']['CardSummary'];
export type OverviewStats = components['schemas']['OverviewStats'];
export type CardStats = components['schemas']['CardStats'];
export type DailyCount = components['schemas']['DailyCount'];
export type LeadSummary = components['schemas']['LeadSummary'];
export type CatalogueItem = components['schemas']['CatalogueItem'];
export type InviteChannel = components['schemas']['InviteChannel'];
export type InviteRequest = components['schemas']['InviteRequest'];
export type InviteSummary = components['schemas']['InviteSummary'];
export type InvitePreview = components['schemas']['InvitePreview'];
export type ClaimInviteRequest = components['schemas']['ClaimInviteRequest'];
export type ClaimInviteResponse = components['schemas']['ClaimInviteResponse'];
export type CompanyServiceItem = components['schemas']['CompanyServiceItem'];
export type PortfolioItem = components['schemas']['PortfolioItem'];
export type ClientLogo = components['schemas']['ClientLogo'];
export type CompanyDocument = components['schemas']['CompanyDocument'];
export type CompanyProfileSettings = components['schemas']['CompanyProfileSettings'];
export type PublicCompanyProfile = components['schemas']['PublicCompanyProfile'];
export type CompanyEnquiryRequest = components['schemas']['CompanyEnquiryRequest'];
export type CardSection = components['schemas']['CardSection'];
export type CardSectionType = components['schemas']['CardSectionType'];
export type CardTemplate = components['schemas']['CardTemplate'];
export type CardTemplateId = components['schemas']['CardTemplateId'];
export type UpdateCardRequest = components['schemas']['UpdateCardRequest'];

// Track B: business identity network, phase N-1 (network.yaml).
export type { paths as NetworkPaths, components as NetworkComponents } from './network-types';
import type { components as NC } from './network-types';
type N = NC['schemas'];
export type ActorRef = N['ActorRef'];
export type ActorSummary = N['ActorSummary'];
export type MyProfile = N['MyProfile'];
export type ProfileUpdate = N['ProfileUpdate'];
export type PublicMemberProfile = N['PublicMemberProfile'];
export type WorkHistoryEntry = N['WorkHistoryEntry'];
export type PlanUsage = N['PlanUsage'];
export type AccessRequest = N['AccessRequest'];
export type SearchResults = N['SearchResults'];
export type SearchHit = N['SearchHit'];
export type Industry = N['Industry'];
export type DirectoryPage = N['DirectoryPage'];
export type SearchSuggestion = N['SearchSuggestion'];
export type FollowState = N['FollowState'];
export type ActorPage = N['ActorPage'];
export type Conversation = N['Conversation'];
export type ChatMessage = N['Message'];
export type SendMessage = N['SendMessage'];
export type StartConversation = N['StartConversation'];
export type RealtimeEvent = N['RealtimeEvent'];
export type ConversationKind = N['ConversationKind'];
export type ConversationPage = N['ConversationPage'];
export type MessagePage = N['MessagePage'];
export type Attachment = N['Attachment'];
export type InternalNote = N['InternalNote'];
export type CallRequest = N['CallRequest'];
export type CreateCallRequest = N['CreateCallRequest'];
export type CallTopic = N['CallTopic'];
export type CallRequestStatus = N['CallRequestStatus'];
export type CallRequestPage = N['CallRequestPage'];
export type ReportTarget = N['ReportTarget'];
export type CreateReport = N['CreateReport'];
export type Block = N['Block'];
export type ModerationActionType = N['ModerationActionType'];
export type CreateModerationAction = N['CreateModerationAction'];
export type ModerationAction = N['ModerationAction'];
export type ModerationQueueItem = N['ModerationQueueItem'];
export type ModerationQueuePage = N['ModerationQueuePage'];
export type Appeal = N['Appeal'];
export type PrivacySettings = N['PrivacySettings'];
export type ExportJob = N['ExportJob'];
export type DeletionRequest = N['DeletionRequest'];


export type NotificationChannel = components['schemas']['NotificationChannel'];
export type NotificationCategory = components['schemas']['NotificationCategory'];
export type NotificationStatus = components['schemas']['NotificationStatus'];
export type NotificationDeliveryStatus = components['schemas']['NotificationDeliveryStatus'];
export type NotificationDeliveryLog = components['schemas']['NotificationDeliveryLog'];
export type PaginatedDeliveryLogs = components['schemas']['PaginatedDeliveryLogs'];
export type Notification = components['schemas']['Notification'];
export type PaginatedNotifications = components['schemas']['PaginatedNotifications'];
export type ChannelPreferences = components['schemas']['ChannelPreferences'];
export type QuietHoursConfig = components['schemas']['QuietHoursConfig'];
export type NotificationPreferences = components['schemas']['NotificationPreferences'];
export type UpdateNotificationPreferencesRequest = components['schemas']['UpdateNotificationPreferencesRequest'];
export type InternalNotifyRequest = components['schemas']['InternalNotifyRequest'];
export type MediaFile = components['schemas']['MediaFile'];

// Milestone 3: Employees (F15 CSV Import & Bulk Actions, F16 Offboarding & Handover)
export type ImportRowError = components['schemas']['ImportRowError'];
export type ImportRowWarning = components['schemas']['ImportRowWarning'];
export type ImportPreviewRow = components['schemas']['ImportPreviewRow'];
export type ImportPlanCapacity = components['schemas']['ImportPlanCapacity'];
export type ImportPreviewResponse = components['schemas']['ImportPreviewResponse'];
export type ConfirmImportRequest = components['schemas']['ConfirmImportRequest'];
export type ImportJobStatus = components['schemas']['ImportJobStatus'];
export type ImportJobResponse = components['schemas']['ImportJobResponse'];
export type BulkSeatActionType = components['schemas']['BulkSeatActionType'];
export type BulkSeatActionRequest = components['schemas']['BulkSeatActionRequest'];
export type BulkSeatActionResultItem = components['schemas']['BulkSeatActionResultItem'];
export type BulkSeatActionResult = components['schemas']['BulkSeatActionResult'];
export type CustomFieldType = components['schemas']['CustomFieldType'];
export type CustomFieldDefinition = components['schemas']['CustomFieldDefinition'];
export type OffboardVisitorAction = components['schemas']['OffboardVisitorAction'];
export type OffboardSeatRequest = components['schemas']['OffboardSeatRequest'];
export type HandoverAnalyticsSummary = components['schemas']['HandoverAnalyticsSummary'];
export type HandoverSummaryResponse = components['schemas']['HandoverSummaryResponse'];
export type PersonalPublicCardDetails = components['schemas']['PersonalPublicCardDetails'];
export type PersonalCardExportResponse = components['schemas']['PersonalCardExportResponse'];

// Milestone 4: Billing (F17 Plans & Subscriptions with Razorpay, F18 GST Invoices & Plan Lapse)
export type PlanTier = components['schemas']['PlanTier'];
export type BillingInterval = components['schemas']['BillingInterval'];
export type PlanLimitsSchema = components['schemas']['PlanLimitsSchema'];
export type PlanDetails = components['schemas']['PlanDetails'];
export type SubscriptionStatus = components['schemas']['SubscriptionStatus'];
export type SubscriptionResponse = components['schemas']['SubscriptionResponse'];
export type CreateSubscriptionRequest = components['schemas']['CreateSubscriptionRequest'];
export type UpdateSubscriptionSeatsRequest = components['schemas']['UpdateSubscriptionSeatsRequest'];
export type InvoiceStatus = components['schemas']['InvoiceStatus'];
export type InvoiceTaxType = components['schemas']['InvoiceTaxType'];
export type InvoiceItem = components['schemas']['InvoiceItem'];
export type InvoiceResponse = components['schemas']['InvoiceResponse'];

// Milestone 5: NFC & Print (F20 Printed Card Artwork, F19 NFC Orders, F21 Chip Lifecycle, F25 Ops Console)
export type NfcMaterial = components['schemas']['NfcMaterial'];
export type NfcDesignFamily = components['schemas']['NfcDesignFamily'];
export type NfcOrderStatus = components['schemas']['NfcOrderStatus'];
export type NfcChipStatus = components['schemas']['NfcChipStatus'];
export type KybStatus = components['schemas']['KybStatus'];
export type NfcCatalogueItem = components['schemas']['NfcCatalogueItem'];
export type NfcProofResponse = components['schemas']['NfcProofResponse'];
export type CreateNfcProofRequest = components['schemas']['CreateNfcProofRequest'];
export type NfcOrderItem = components['schemas']['NfcOrderItem'];
export type NfcOrderResponse = components['schemas']['NfcOrderResponse'];
export type CreateNfcOrderRequest = components['schemas']['CreateNfcOrderRequest'];
export type NfcChipResponse = components['schemas']['NfcChipResponse'];
export type KybQueueItem = components['schemas']['KybQueueItem'];
export type KybDecisionRequest = components['schemas']['KybDecisionRequest'];

// Milestone 7: Insight & Mobile (F23 Analytics & F24 My Card PWA)
export type AnalyticsEventType = components['schemas']['AnalyticsEventType'];
export type AnalyticsEventItem = components['schemas']['AnalyticsEventItem'];
export type IngestAnalyticsEventsRequest = components['schemas']['IngestAnalyticsEventsRequest'];
export type IngestAnalyticsEventsResponse = components['schemas']['IngestAnalyticsEventsResponse'];
export type AnalyticsSummary = components['schemas']['AnalyticsSummary'];
export type AnalyticsTimeseriesPoint = components['schemas']['AnalyticsTimeseriesPoint'];
export type AnalyticsTimeseriesResponse = components['schemas']['AnalyticsTimeseriesResponse'];
export type AnalyticsLeaderboardEntry = components['schemas']['AnalyticsLeaderboardEntry'];
export type AnalyticsLeaderboardResponse = components['schemas']['AnalyticsLeaderboardResponse'];
export type BatchSyncLeadItem = components['schemas']['BatchSyncLeadItem'];
export type BatchSyncLeadsRequest = components['schemas']['BatchSyncLeadsRequest'];
export type BatchSyncLeadsResponse = components['schemas']['BatchSyncLeadsResponse'];
export type PushSubscriptionKeys = components['schemas']['PushSubscriptionKeys'];
export type PushSubscriptionRequest = components['schemas']['PushSubscriptionRequest'];
export type PushSubscriptionResponse = components['schemas']['PushSubscriptionResponse'];

// Milestone 8: Network Growth (N05 Posts & Feed, N06 Relationships, N07 Requirements)
export type Post = N['Post'];
export type PostInput = N['PostInput'];
export type PostPatch = N['PostPatch'];
export type PostPage = N['PostPage'];
export type PostComment = N['Comment'];
export type CommentInput = N['CommentInput'];
export type CommentPage = N['CommentPage'];
export type ReactionInput = N['ReactionInput'];
export type PostDraft = N['PostDraft'];
export type FeedPage = N['FeedPage'];

export type Relationship = N['Relationship'];
export type RelationshipInput = N['RelationshipInput'];
export type RelationshipConfirmInput = N['RelationshipConfirmInput'];
export type RelationshipPatch = N['RelationshipPatch'];
export type PublicRelationshipsSummary = N['PublicRelationshipsSummary'];
export type Endorsement = N['Endorsement'];
export type EndorsementInput = N['EndorsementInput'];

export type Requirement = N['Requirement'];
export type RequirementInput = N['RequirementInput'];
export type RequirementPatch = N['RequirementPatch'];
export type MatchedRequirementPage = N['MatchedRequirementPage'];
export type QuoteResponse = N['QuoteResponse'];
export type QuoteResponseInput = N['QuoteResponseInput'];
export type BuyerQuoteComparisonView = N['BuyerQuoteComparisonView'];

// F27: Student Plan
export type StudentVerification = components['schemas']['StudentVerification'];
export type StudentVerifyEmailInput = components['schemas']['StudentVerifyEmailInput'];
export type StudentVerifyEmailConfirmInput = components['schemas']['StudentVerifyEmailConfirmInput'];
export type StudentVerifyIdInput = components['schemas']['StudentVerifyIdInput'];
export type StudentPatchInput = components['schemas']['StudentPatchInput'];
export type StudentOpsDecisionInput = components['schemas']['StudentOpsDecisionInput'];
export type StudentStatusResponse = components['schemas']['StudentStatusResponse'];



