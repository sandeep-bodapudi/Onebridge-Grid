# Milestone 8 (Network Growth) Implementation Plan: Posts & Feed (N05), Verified Business Relationships (N06), and Buyer Requirements (N07)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement Milestone 8 (Network Growth) covering **N05 (Posts & Feed)**, **N06 (Verified Business Relationships & Endorsements)**, and **N07 (Buyer Requirements & RFQ Matching)**: company and member authoring with strict `D-CONTACT` evasion defense, cursor-paginated feed with max-2 consecutive author capping, mutual bilateral relationship confirmation with KYB verification badging and anti-gaming same-owner protection, and buyer RFQ matching against the directory with budget protection, response allowance quotas, and direct N08 chat opening.

**Architecture:**
1. **API Contracts & Domain Events (`packages/api-contracts`):** OpenAPI 3.1 definitions for Posts (`/posts`, `/feed`, `/comments`, `/reactions`, `/me/post-drafts`), Relationships (`/orgs/{id}/relationships`, `/companies/{slug}/relationships`, `/orgs/{id}/endorsements`), and Requirements (`/requirements`, `/orgs/{id}/matched-requirements`, `/requirements/{id}/responses`, `/board/{city}/{industry}`). Domain events in `events.yaml`.
2. **Centralized Contact Detection (`packages/shared/src/contact-detector.ts`):** High-precision regex engine detecting standard and obfuscated Indian phone numbers (10 digits, +91, 0 prefix, spaces, dashes) and email patterns (including "name at domain dot com"), blocking submission with `contact_info_detected`.
3. **Posts & Feed Engine (`services/social`, port 4005):** Multi-type post creation (`update`, `product`, `project`, `hiring`, `event`, `certificate`), media and YouTube/Vimeo embed integration, SSRF-safe link previews, activity draft generation (`GET /me/post-drafts`), 24h edit window, 1-level comments, and cursor-paginated feed joining follows with author capping.
4. **Verified Business Graph Service (`services/graph`, port 4014):** Mutual proposal and confirmation lifecycle for business relationships (`supplier_of`, `client_of`, `distributor_of`, `partner`, `contractor_for`), automatic reverse typing, KYB verified vs confirmed badging, same-owner anti-gaming detection ("Related company"), private count-only visibility, and receiver-approved endorsements without star ratings.
5. **Buyer Requirements & RFQ Matching Service (`services/requirements`, port 4015):** Buyer RFQ composer with taxonomy and delivery city, buyer anonymity ("A verified buyer in <city>"), hidden budget protection, supplier matching via `services/search` HTTP API, plan response allowance decrementing, automated N08 chat conversation opening, and public requirements board.
6. **Frontend Feature Modules (`apps/web-app`, `apps/web-public`):** Feed dashboard (`/feed`) with composer and activity drafts tray, Relationships hub (`/network/relationships`) with proposal inbox and partner directory, Requirements dashboard (`/network/requirements`) with side-by-side quote comparison modal, and public SEO board (`/board/[city]/[industry]`).

**Tech Stack:** TypeScript strict mode, NestJS, MongoDB (`GlobalRepository` and `TenantScopedRepository`), Next.js 14 (App Router & Pages), Tailwind CSS with `ui-kit` Span design tokens, Vitest, Supertest.

**Spec:**
- `docs/onebridge-spec-pack/docs/features/N05-posts-feed.md`
- `docs/onebridge-spec-pack/docs/features/N06-relationships-endorsements.md`
- `docs/onebridge-spec-pack/docs/features/N07-requirements-matching.md`
- `docs/plans/features-implementation-handoff.md` Section 8
- `docs/plans/remaining-implementation-guide.md` Steps 16–18
- `.agent/AGENTS.md` Sections 2, 3, & 4

---

## Global Constraints & Non-Negotiable Rules

1. **`D-CONTACT` Invariant:** Direct contact details (phone numbers, email addresses, external chat handles) are strictly barred from post bodies, comment texts, requirement descriptions, and attachment filenames. The centralized `contact-detector.ts` validator must reject any violation with HTTP 400 Problem (`"Use chat or request a call instead"`).
2. **Act-As-Company Multi-Tenancy:** Posts, relationships, endorsements, and requirements can be authored by an individual member or by an authorized company representative. Company authoring carries `tenantId` and is authorized only for `owner` and `admin` roles via `X-Act-As-Company`. Cross-tenant authoring throws 403 Forbidden.
3. **No Unconfirmed Exposure:** Business relationship proposals are private between the two companies. Only mutually confirmed relationships are displayed on public profiles.
4. **Anti-Gaming Same-Owner Check:** Two companies sharing the same Owner (`personId`) cannot confirm each other as verified suppliers or clients. They are strictly badged as "Related company".
5. **Quote Chat Linkage & Phase 1 Leads:** Submitting an RFQ quote opens an N08 chat conversation (`context: { kind: 'requirement', id: requirementId }`) without exposing phone or email. Every quote and buyer reply creates a `Lead` with source `requirement` in cards.
6. **Hidden Budget Invariant:** When a buyer selects `hideFromSuppliers: true`, the budget range must be completely omitted from supplier-facing API responses and notifications.
7. **Span Design System:** Dark canvas (`#131213`), Bridge Orange (`#F37021`) as button fill with Charcoal (`#1B2A4A`) text, Deep Orange (`#A04E08`) on light surfaces, minimum 44px touch targets. Orange text on light backgrounds or white text on orange buttons is strictly forbidden.

---

## Review Focus (Edge Cases & Failure Modes)

1. **D-CONTACT Evasion via Obfuscated Formatting:** An author attempts to bypass phone number detection using spaces, dashes, country code variants, or spelled-out digits (e.g. `+91 98490 12345`, `9 8 4 9 0 1 2 3 4 5`, `contact me at user at domain dot com`). `contact-detector.ts` must identify both clean and obfuscated formats and reject the payload before persisting.
2. **Same-Owner Relationship Exploitation:** An owner of two registered entities attempts to inflate their network reputation by proposing and confirming a "supplier of" relationship between their own companies. The graph service must detect matching `ownerPersonId` and prevent confirmation with code `same_owner_relationship_prohibited`, forcing the "Related company" badge.
3. **RFQ Hidden Budget Leakage:** A buyer specifies a budget of ₹50,000–₹1,00,000 with `hideFromSuppliers: true`. A matched supplier querying `GET /orgs/:id/matched-requirements` or inspecting web socket / webhook payloads must never receive `budgetRange` or any numeric hints.
4. **Feed Starvation & Consecutive Author Clumping:** A single company publishes 8 updates in succession. The feed query engine must interleave posts such that no more than 2 consecutive posts from the same author appear in any reader's feed view.
5. **Concurrent RFQ Quote Response Race Condition:** A supplier on Starter plan with 1 remaining monthly response credit submits two quotes concurrently in parallel tabs. The requirements service must execute an atomic `$inc` check on monthly usage to ensure exactly one succeeds and the other receives 403 Problem (`response_allowance_exceeded`).

---

## Task Decomposition

### Task 1: API Contracts, Domain Events & Shared Contact Detector

**Files:**
- Modify: `packages/api-contracts/network.yaml`
- Modify: `packages/api-contracts/events.yaml`
- Modify: `packages/shared/src/mongo/collection-registry.ts`
- Modify: `packages/shared/tests/collection-classification.spec.ts`
- Create: `packages/shared/src/contact-detector.ts`
- Create: `packages/shared/tests/contact-detector.spec.ts`

**Interfaces:**
- Consumes: None (base contract and foundational utilities).
- Produces:
  - `detectContactInfo(text: string): { hasContactInfo: boolean; matches: string[] }`
  - `assertNoContactInfo(text: string, context?: string): void`
  - OpenAPI schemas for Posts, Relationships, Endorsements, and Requirements.
  - Events: `post.published`, `post.updated`, `post.deleted`, `comment.created`, `reaction.created`, `relationship.proposed`, `relationship.confirmed`, `relationship.ended`, `endorsement.published`, `requirement.posted`, `requirement.matched`, `requirement.responded`, `requirement.closed`.

- [ ] **Step 1: Write failing unit test for `contact-detector.ts`**

```typescript
// packages/shared/tests/contact-detector.spec.ts
import { describe, it, expect } from 'vitest';
import { detectContactInfo, assertNoContactInfo } from '../src/contact-detector.js';

describe('Contact Detector (D-CONTACT)', () => {
  it('should detect 10-digit Indian phone numbers with various prefixes and separators', () => {
    const samples = [
      'Call me on 9849012345 for details',
      'Phone: +91 98490 12345',
      'Mobile: +91-98490-12345',
      'Reach us at 098490 12345',
      'WhatsApp: 9 8 4 9 0 1 2 3 4 5',
    ];
    for (const text of samples) {
      const res = detectContactInfo(text);
      expect(res.hasContactInfo, `Failed for: ${text}`).toBe(true);
      expect(() => assertNoContactInfo(text)).toThrowError(/Use chat or request a call instead/);
    }
  });

  it('should detect email addresses including obfuscated patterns', () => {
    const samples = [
      'Email us at sales@example.com',
      'Contact: john.doe+business@sub.example.co.in',
      'Write to sales at example dot com',
    ];
    for (const text of samples) {
      const res = detectContactInfo(text);
      expect(res.hasContactInfo, `Failed for: ${text}`).toBe(true);
      expect(() => assertNoContactInfo(text)).toThrowError(/Use chat or request a call instead/);
    }
  });

  it('should allow legitimate business copy with quantities, dates, and prices without contact info', () => {
    const samples = [
      'Looking for 500 MT of TMT steel bars for delivery in Hyderabad by Nov 2026.',
      'Special expo offer: ₹45,000 per unit for orders above 100 units.',
      'Join us at stall 42 at the Mumbai ChemTech Expo on 15-11-2026.',
    ];
    for (const text of samples) {
      expect(detectContactInfo(text).hasContactInfo).toBe(false);
      expect(() => assertNoContactInfo(text)).not.toThrow();
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @onebridge/shared test packages/shared/tests/contact-detector.spec.ts`
Expected: FAIL with "Cannot find module '../src/contact-detector.js'"

- [ ] **Step 3: Implement `contact-detector.ts` in `packages/shared/src/contact-detector.ts`**

Implement `detectContactInfo` and `assertNoContactInfo`:
- Indian phone regex matching `(?:(?:\+91|0)[ -]?)?[6-9]\d{9}` and segmented digits `[6-9](?:[ -]?\d){9}`.
- Email regex matching `[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}` and obfuscated `\b[a-zA-Z0-9._%+-]+\s+(?:at|@)\s+[a-zA-Z0-9.-]+\s+(?:dot|\.)\s+[a-zA-Z]{2,}\b`.
- Export from `packages/shared/src/index.ts`.

- [ ] **Step 4: Register M8 Collections in `packages/shared/src/mongo/collection-registry.ts` and update classification test**

Register collections in `KNOWN_COLLECTIONS`:
- `posts` (global)
- `post_comments` (global)
- `post_reactions` (global)
- `post_drafts` (global)
- `relationships` (global)
- `endorsements` (global)
- `requirements` (global)
- `requirement_matches` (global)
- `requirement_responses` (global)

Update `packages/shared/tests/collection-classification.spec.ts` with these 9 allowlisted global collections.

- [ ] **Step 5: Define OpenAPI routes in `packages/api-contracts/network.yaml` and events in `events.yaml`**

Add complete path and schema definitions for:
- N05: `/posts`, `/posts/{id}`, `/feed`, `/companies/{id}/posts`, `/members/{handle}/posts`, `/posts/{id}/reactions`, `/posts/{id}/comments`, `/comments/{id}`, `/posts/{id}/reshares`, `/me/post-drafts`.
- N06: `/orgs/{id}/relationships`, `/orgs/{id}/relationships/{relId}:confirm`, `/orgs/{id}/relationships/{relId}:decline`, `/orgs/{id}/relationships/{relId}`, `/companies/{slug}/relationships`, `/orgs/{id}/endorsements`, `/orgs/{id}/endorsements/{endId}:approve`, `/orgs/{id}/endorsements/{endId}`.
- N07: `/requirements`, `/requirements/{id}`, `/requirements/{id}:close`, `/me/requirements`, `/orgs/{id}/matched-requirements`, `/requirements/{id}/responses`, `/requirements/{id}/responses/{respId}:shortlist`, `/requirements/{id}/responses/{respId}:decline`, `/board/{city}/{industry}`.
- Events in `events.yaml`: `post.published`, `post.updated`, `post.deleted`, `comment.created`, `reaction.created`, `relationship.proposed`, `relationship.confirmed`, `relationship.ended`, `endorsement.published`, `requirement.posted`, `requirement.matched`, `requirement.responded`, `requirement.closed`.

- [ ] **Step 6: Run verification tests and regenerate contracts**

Run:
1. `pnpm --filter @onebridge/shared test`
2. `pnpm contracts:gen`
3. `pnpm --filter @onebridge/api-contracts test`
4. `pnpm --filter @onebridge/shared build`
5. `pnpm --filter @onebridge/api-contracts build`
Expected: All tests PASS, TypeScript generated types updated.

- [ ] **Step 7: Commit**

```bash
git add packages/shared packages/api-contracts
git commit -m "feat(contracts): define M8 network growth schemas, events, and contact detector"
```

---

### Task 2: N05 Posts & Feed Engine in `services/social`

**Files:**
- Create: `services/social/src/domain/post.ts`
- Create: `services/social/src/domain/comment.ts`
- Create: `services/social/src/domain/reaction.ts`
- Create: `services/social/src/domain/post-draft.ts`
- Create: `services/social/src/infrastructure/post-repository.ts`
- Create: `services/social/src/infrastructure/comment-repository.ts`
- Create: `services/social/src/infrastructure/reaction-repository.ts`
- Create: `services/social/src/infrastructure/post-draft-repository.ts`
- Create: `services/social/src/application/post.service.ts`
- Create: `services/social/src/application/feed.service.ts`
- Create: `services/social/src/presentation/post.controller.ts`
- Create: `services/social/src/presentation/feed.controller.ts`
- Modify: `services/social/src/social.module.ts`
- Test: `services/social/tests/post.service.spec.ts`
- Test: `services/social/tests/feed.service.spec.ts`
- Test: `services/social/tests/posts.e2e.spec.ts`

**Interfaces:**
- Consumes:
  - `assertNoContactInfo` from `@onebridge/shared`
  - `extractLinkPreview` from `@onebridge/shared`
  - `MongoFollowRepository` from `services/social/src/infrastructure/repositories.ts`
  - `PLAN_CONFIGS` from `@onebridge/shared`
- Produces:
  - `PostService.createPost(actor: Actor, input: CreatePostInput): Promise<Post>`
  - `PostService.editPost(actor: Actor, postId: string, input: EditPostInput): Promise<Post>`
  - `PostService.deletePost(actor: Actor, postId: string): Promise<void>`
  - `PostService.addReaction(actor: Actor, postId: string, kind: ReactionKind): Promise<void>`
  - `PostService.addComment(actor: Actor, postId: string, text: string): Promise<Comment>`
  - `FeedService.getFeed(actor: Actor, cursor?: string, limit?: number): Promise<FeedPage>`
  - `PostService.listDrafts(actor: Actor): Promise<PostDraft[]>`

- [ ] **Step 1: Write failing unit test for `post.service.spec.ts`**

```typescript
// services/social/tests/post.service.spec.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { PostService } from '../src/application/post.service.js';
import { InMemoryEventBus } from '@onebridge/shared';

describe('PostService (N05)', () => {
  it('should block post creation if text contains contact details (D-CONTACT)', async () => {
    // service instantiated with mock repos and event bus
    const postPayload = {
      type: 'update' as const,
      text: 'Looking for distributor partners. Contact me at 9849012345 directly.',
      visibility: 'public' as const,
    };
    await expect(
      postService.createPost({ type: 'company', id: 'org_123' }, postPayload)
    ).rejects.toThrowError(/Use chat or request a call instead/);
  });

  it('should enforce monthly post limits for Free plan companies', async () => {
    // mock org on free plan with 2 posts already published this month
    const postPayload = { type: 'update' as const, text: 'Clean business update without contacts.', visibility: 'public' as const };
    await expect(
      postService.createPost({ type: 'company', id: 'org_free_capped' }, postPayload)
    ).rejects.toThrowError(/Monthly post limit reached/);
  });

  it('should enforce 24-hour edit window on published posts', async () => {
    // post created 25 hours ago
    await expect(
      postService.editPost({ type: 'member', id: 'person_1' }, 'post_old_id', { text: 'New text' })
    ).rejects.toThrowError(/Posts can only be edited within 24 hours of publishing/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @onebridge/social test services/social/tests/post.service.spec.ts`
Expected: FAIL with "Cannot find module '../src/application/post.service.js'"

- [ ] **Step 3: Implement Post domain models, repositories, and `PostService`**

Implement:
- `Post` entity with structured types (`update`, `product`, `project`, `hiring`, `event`, `certificate`).
- `MongoPostRepository` using `GlobalRepository<PostProps>` with indices `(authorType, authorId, createdAt: -1)`, `(status, createdAt: -1)`.
- `MongoCommentRepository` and `MongoReactionRepository`.
- `MongoPostDraftRepository` supporting draft generation from org events (`catalogue_item.added`, `portfolio_project.added`, `seat.claimed`, `kyb.status_changed`).
- `PostService`: enforces contact detection, 24-hour edit window, deletion within 60s, plan limits via `PLAN_CONFIGS[plan].limits.posts_per_month`, and publishes `post.published`, `post.deleted`, `comment.created`, `reaction.created`.

- [ ] **Step 4: Implement `FeedService` with 2-consecutive author capping**

```typescript
// services/social/src/application/feed.service.ts
export class FeedService {
  constructor(
    private readonly postRepo: MongoPostRepository,
    private readonly followRepo: MongoFollowRepository
  ) {}

  async getFeed(actor: Actor, cursor?: string, limit = 20): Promise<FeedPage> {
    // 1. Fetch followed IDs from followRepo
    // 2. Query posts from followed authors (newest first, indexed by authorId, createdAt: -1)
    // 3. Apply ranking boosts (verified author + engagement score)
    // 4. Enforce cap: at most 2 consecutive posts from the same author
    // 5. If under limit, inject relevant suggested posts tagged 'Suggested'
    // 6. Return items and next cursor
  }
}
```

- [ ] **Step 5: Write unit test for `feed.service.spec.ts` and verify author capping**

```typescript
// services/social/tests/feed.service.spec.ts
it('should enforce at most 2 consecutive posts from the same author', async () => {
  // Feed containing 5 posts from author A and 2 from author B
  const feed = await feedService.getFeed({ type: 'member', id: 'mem_1' });
  for (let i = 2; i < feed.items.length; i++) {
    const prev2 = [feed.items[i - 2].authorId, feed.items[i - 1].authorId, feed.items[i].authorId];
    expect(prev2[0] === prev2[1] && prev2[1] === prev2[2]).toBe(false);
  }
});
```

- [ ] **Step 6: Implement Controllers & Wire Module**

- Create `PostController` (`POST /posts`, `PATCH /posts/:id`, `DELETE /posts/:id`, `POST /posts/:id/reactions`, `POST /posts/:id/comments`, `GET /me/post-drafts`).
- Create `FeedController` (`GET /feed`).
- Wire in `services/social/src/social.module.ts`.

- [ ] **Step 7: Run all social service tests**

Run: `pnpm --filter @onebridge/social test`
Expected: All tests PASS.

- [ ] **Step 8: Commit**

```bash
git add services/social
git commit -m "feat(social): implement N05 posts, drafts, comments, reactions, and feed ranking"
```

---

### Task 3: N06 Verified Business Relationships & Endorsements in `services/graph`

**Files:**
- Create: `services/graph/package.json`
- Create: `services/graph/tsconfig.json`
- Create: `services/graph/vitest.config.ts`
- Create: `services/graph/src/config/env.ts`
- Create: `services/graph/src/domain/relationship.ts`
- Create: `services/graph/src/domain/endorsement.ts`
- Create: `services/graph/src/infrastructure/relationship.repository.ts`
- Create: `services/graph/src/infrastructure/endorsement.repository.ts`
- Create: `services/graph/src/infrastructure/identity-client.ts`
- Create: `services/graph/src/application/relationship.service.ts`
- Create: `services/graph/src/application/endorsement.service.ts`
- Create: `services/graph/src/presentation/graph.controller.ts`
- Create: `services/graph/src/graph.module.ts`
- Create: `services/graph/src/app.ts`
- Create: `services/graph/src/main.ts`
- Test: `services/graph/tests/relationship.service.spec.ts`
- Test: `services/graph/tests/endorsement.service.spec.ts`
- Test: `services/graph/tests/graph.e2e.spec.ts`

**Interfaces:**
- Consumes:
  - `GlobalRepository` from `@onebridge/shared`
  - `createRequestAuthenticator` from `@onebridge/shared`
  - `PLAN_CONFIGS` from `@onebridge/shared`
- Produces:
  - `RelationshipService.proposeRelationship(actorTenantId: string, input: ProposeRelationshipInput): Promise<Relationship>`
  - `RelationshipService.confirmRelationship(actorTenantId: string, relId: string, edits?: RelationshipEdits): Promise<Relationship>`
  - `RelationshipService.declineRelationship(actorTenantId: string, relId: string): Promise<void>`
  - `RelationshipService.endRelationship(actorTenantId: string, relId: string): Promise<void>`
  - `RelationshipService.listConfirmed(orgIdOrSlug: string): Promise<PublicRelationshipsSummary>`
  - `EndorsementService.createEndorsement(actorTenantId: string, relId: string, text: string): Promise<Endorsement>`
  - `EndorsementService.approveEndorsement(actorTenantId: string, endId: string): Promise<Endorsement>`
  - `EndorsementService.hideEndorsement(actorTenantId: string, endId: string, hidden: boolean): Promise<Endorsement>`

- [ ] **Step 1: Write failing unit test for `relationship.service.spec.ts`**

```typescript
// services/graph/tests/relationship.service.spec.ts
import { describe, it, expect } from 'vitest';

describe('RelationshipService (N06)', () => {
  it('should prevent confirmation between two companies sharing the same owner (anti-gaming)', async () => {
    // Company A and Company B both owned by person_xyz
    await expect(
      relationshipService.confirmRelationship('tenant_b', 'rel_ab_id')
    ).rejects.toThrowError(/same_owner_relationship_prohibited/);
  });

  it('should auto-compute reverse relationship type on display', async () => {
    // If A proposes 'supplier_of' B and B confirms:
    // A's profile shows B as 'client_of' (or A supplies B)
    // B's profile shows A as 'supplier_of'
    const aView = await relationshipService.listConfirmed('company-a-slug');
    const bView = await relationshipService.listConfirmed('company-b-slug');
    expect(aView.clients[0].companyId).toBe('tenant_b');
    expect(bView.suppliers[0].companyId).toBe('tenant_a');
  });

  it('should mark badge as Verified relationship if both KYB verified, else Confirmed relationship', async () => {
    const verifiedRel = await relationshipService.getRelationshipBadge('rel_verified_id');
    expect(verifiedRel.badge).toBe('Verified relationship');

    const confirmedRel = await relationshipService.getRelationshipBadge('rel_unverified_id');
    expect(confirmedRel.badge).toBe('Confirmed relationship');
  });

  it('should count private relationships without revealing partner identity', async () => {
    const summary = await relationshipService.listConfirmed('company-private-slug');
    expect(summary.privateClientsCount).toBe(3);
    expect(summary.clients.some((c) => c.companyName === 'Secret Client')).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @onebridge/graph test services/graph/tests/relationship.service.spec.ts`
Expected: FAIL with package not found or test failure.

- [ ] **Step 3: Scaffold `services/graph` and implement domain repositories**

1. Create `services/graph/package.json` with dependencies on `@onebridge/shared`, `@onebridge/api-contracts`, `@nestjs/common`, `@nestjs/core`, `mongodb`.
2. Implement `MongoRelationshipRepository` and `MongoEndorsementRepository`.
3. Enforce reverse relationship mapping:
   - `supplier_of` $\leftrightarrow$ `client_of`
   - `distributor_of` $\leftrightarrow$ `distributor_for`
   - `partner` $\leftrightarrow$ `partner`
   - `contractor_for` $\leftrightarrow$ `contractor_client`

- [ ] **Step 4: Implement `RelationshipService` and `EndorsementService`**

Implement:
- Same-owner check: Query identity internal service `GET /internal/orgs/:id/owner` to compare `ownerPersonId`. If identical, flag as `isRelatedCompany: true` and block confirmation as verified partner.
- Endorsement approvals: Max 500 characters, no star ratings, displayed only after receiver approves.
- Plan limits: Check `PLAN_CONFIGS[plan].limits.relationships` (Free: 0 / cannot propose; Starter: 10; Business: unlimited).
- Emit events: `relationship.proposed`, `relationship.confirmed`, `relationship.ended`, `endorsement.published`.

- [ ] **Step 5: Implement `GraphController` and wire `GraphModule`**

Expose:
- `POST /orgs/:id/relationships`
- `POST /orgs/:id/relationships/:relId/confirm`
- `POST /orgs/:id/relationships/:relId/decline`
- `DELETE /orgs/:id/relationships/:relId`
- `PATCH /orgs/:id/relationships/:relId`
- `GET /companies/:slug/relationships`
- `POST /orgs/:id/endorsements`
- `POST /orgs/:id/endorsements/:endId/approve`
- `PATCH /orgs/:id/endorsements/:endId`

- [ ] **Step 6: Run tests for `services/graph`**

Run: `pnpm --filter @onebridge/graph test`
Expected: All tests PASS.

- [ ] **Step 7: Commit**

```bash
git add services/graph
git commit -m "feat(graph): implement N06 verified business relationships and endorsements"
```

---

### Task 4: N07 Buyer Requirements & RFQ Matching in `services/requirements`

**Files:**
- Create: `services/requirements/package.json`
- Create: `services/requirements/tsconfig.json`
- Create: `services/requirements/vitest.config.ts`
- Create: `services/requirements/src/config/env.ts`
- Create: `services/requirements/src/domain/requirement.ts`
- Create: `services/requirements/src/domain/quote-response.ts`
- Create: `services/requirements/src/infrastructure/requirement.repository.ts`
- Create: `services/requirements/src/infrastructure/quote-response.repository.ts`
- Create: `services/requirements/src/infrastructure/search-client.ts`
- Create: `services/requirements/src/infrastructure/messaging-client.ts`
- Create: `services/requirements/src/application/requirements.service.ts`
- Create: `services/requirements/src/application/matching.service.ts`
- Create: `services/requirements/src/presentation/requirements.controller.ts`
- Create: `services/requirements/src/requirements.module.ts`
- Create: `services/requirements/src/app.ts`
- Create: `services/requirements/src/main.ts`
- Test: `services/requirements/tests/requirements.service.spec.ts`
- Test: `services/requirements/tests/matching.service.spec.ts`
- Test: `services/requirements/tests/requirements.e2e.spec.ts`

**Interfaces:**
- Consumes:
  - `assertNoContactInfo` from `@onebridge/shared`
  - `PLAN_CONFIGS` from `@onebridge/shared`
  - `services/search` HTTP API for taxonomy and city supplier matches
  - `services/messaging` `POST /conversations` with context `{ kind: 'requirement', id }`
- Produces:
  - `RequirementsService.createRequirement(actor: Actor, input: CreateRequirementInput): Promise<Requirement>`
  - `RequirementsService.closeRequirement(actor: Actor, reqId: string, reason: string): Promise<void>`
  - `MatchingService.matchRequirement(requirement: Requirement): Promise<string[]>`
  - `RequirementsService.submitQuote(supplierTenantId: string, reqId: string, input: SubmitQuoteInput): Promise<QuoteResponse>`
  - `RequirementsService.listQuotesForBuyer(buyerActor: Actor, reqId: string): Promise<BuyerQuoteComparisonView>`
  - `RequirementsService.shortlistQuote(buyerActor: Actor, quoteId: string): Promise<void>`
  - `RequirementsService.declineQuote(buyerActor: Actor, quoteId: string): Promise<void>`

- [ ] **Step 1: Write failing unit test for `requirements.service.spec.ts`**

```typescript
// services/requirements/tests/requirements.service.spec.ts
import { describe, it, expect } from 'vitest';

describe('RequirementsService (N07)', () => {
  it('should enforce D-CONTACT on requirement description and attachments', async () => {
    const input = {
      title: 'Packaging boxes needed',
      industry: 'Packaging',
      deliveryCity: 'Surat',
      neededBy: '2026-12-01',
      description: 'Need 10,000 corrugated boxes. Call me on 9849012345 to discuss specs.',
    };
    await expect(
      requirementsService.createRequirement({ type: 'company', id: 'buyer_org' }, input)
    ).rejects.toThrowError(/Use chat or request a call instead/);
  });

  it('should hide budget from matched suppliers if hideFromSuppliers is true', async () => {
    const hiddenReq = await requirementsService.getSupplierRequirementView('supplier_tenant', 'req_with_hidden_budget');
    expect(hiddenReq.budgetRange).toBeUndefined();
  });

  it('should decrement response allowance and reject when exhausted', async () => {
    // Supplier with 0 responses left for the month
    await expect(
      requirementsService.submitQuote('supplier_exhausted_tenant', 'req_123', {
        pricePaise: 500000,
        availability: 'Immediate',
        leadTimeDays: 3,
        note: 'Ready stock available in Surat warehouse',
      })
    ).rejects.toThrowError(/response_allowance_exceeded/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @onebridge/requirements test services/requirements/tests/requirements.service.spec.ts`
Expected: FAIL with package not found or test failure.

- [ ] **Step 3: Scaffold `services/requirements` and implement repositories**

1. Create `services/requirements/package.json` (port 4015).
2. Implement `MongoRequirementRepository`, `MongoRequirementMatchRepository`, and `MongoRequirementResponseRepository`.
3. Auto-close logic: 30 days after `neededBy` date or 30 days after creation.

- [ ] **Step 4: Implement `MatchingService` and `RequirementsService`**

Implement:
- `MatchingService`: calls `services/search` to find suppliers matching `industry`, `subCategory`, `city`, prioritizing KYB-verified suppliers. Emits `requirement.matched`.
- `submitQuote`: atomically decrements `requirement_responses_per_month` (Free: 3/mo, Starter: 20/mo, Business: 100/mo), opens an N08 chat conversation via `messagingClient.createConversation({ context: { kind: 'requirement', id: reqId } })`, and emits `requirement.responded`.
- Buyer actions: `shortlistQuote`, `declineQuote`, `closeRequirement`.

- [ ] **Step 5: Implement `RequirementsController` and wire `RequirementsModule`**

Expose:
- `POST /requirements`
- `PATCH /requirements/:id`
- `POST /requirements/:id/close`
- `GET /requirements/:id`
- `GET /me/requirements`
- `GET /orgs/:id/matched-requirements`
- `POST /requirements/:id/responses`
- `POST /requirements/:id/responses/:respId/shortlist`
- `POST /requirements/:id/responses/:respId/decline`
- `GET /board/:city/:industry`

- [ ] **Step 6: Run tests for `services/requirements`**

Run: `pnpm --filter @onebridge/requirements test`
Expected: All tests PASS.

- [ ] **Step 7: Commit**

```bash
git add services/requirements
git commit -m "feat(requirements): implement N07 buyer RFQ posting, matching, and quote responses"
```

---

### Task 5: Frontend Feature Modules (`apps/web-app` & `apps/web-public`)

**Files:**
- Create: `apps/web-app/src/features/feed/FeedPage.tsx`
- Create: `apps/web-app/src/features/feed/PostComposer.tsx`
- Create: `apps/web-app/src/features/feed/DraftsTray.tsx`
- Create: `apps/web-app/src/features/feed/PostCard.tsx`
- Create: `apps/web-app/src/features/feed/CommentsDrawer.tsx`
- Create: `apps/web-app/src/features/relationships/RelationshipsPage.tsx`
- Create: `apps/web-app/src/features/relationships/ProposeRelationshipModal.tsx`
- Create: `apps/web-app/src/features/relationships/ProposalsInbox.tsx`
- Create: `apps/web-app/src/features/relationships/ConfirmedPartnersTable.tsx`
- Create: `apps/web-app/src/features/relationships/EndorsementsManager.tsx`
- Create: `apps/web-app/src/features/requirements/RequirementsDashboardPage.tsx`
- Create: `apps/web-app/src/features/requirements/PostRequirementModal.tsx`
- Create: `apps/web-app/src/features/requirements/CompareQuotesModal.tsx`
- Create: `apps/web-app/src/features/requirements/SupplierMatchedRfqs.tsx`
- Create: `apps/web-public/app/board/[city]/[industry]/page.tsx`
- Test: `apps/web-app/src/features/feed/feed.spec.tsx`
- Test: `apps/web-app/src/features/relationships/relationships.spec.tsx`
- Test: `apps/web-app/src/features/requirements/requirements.spec.tsx`

**Interfaces:**
- Consumes:
  - `packages/ui-kit` components (`Button`, `Card`, `Badge`, `Modal`, `Input`, `Select`)
  - Contracts from `@onebridge/api-contracts`
  - Contact detection from `@onebridge/shared`
- Produces:
  - User-facing UI routes `/feed`, `/network/relationships`, `/network/requirements`, and `/board/:city/:industry`.

- [ ] **Step 1: Write failing UI component tests**

Write tests asserting:
- `PostComposer.tsx`: displays contact info warning when phone or email entered, disabling publish button.
- `CompareQuotesModal.tsx`: renders side-by-side quotes with verified supplier badges and confirmed relationship counts.
- `ConfirmedPartnersTable.tsx`: properly displays "Verified relationship", "Confirmed relationship", and "Related company" badges.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @onebridge/web-app test src/features/feed/feed.spec.tsx`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement Feed components in `apps/web-app/src/features/feed`**

Implement:
- `PostComposer.tsx`: Type selector (`update`, `product`, `project`, `hiring`, `event`, `certificate`), YouTube preview, client-side contact detection check.
- `DraftsTray.tsx`: Fetches `/me/post-drafts`, displays banner with "Review & Publish".
- `PostCard.tsx`: Author avatar, verified badge, media grid, reaction buttons (like, insightful, celebrate), comment count.
- `CommentsDrawer.tsx`: 1-level comments, delete button for author.

- [ ] **Step 4: Implement Relationships components in `apps/web-app/src/features/relationships`**

Implement:
- `ProposeRelationshipModal.tsx`: Select partner, relationship type, optional details.
- `ProposalsInbox.tsx`: Confirm, Edit & Confirm, Decline actions.
- `ConfirmedPartnersTable.tsx`: Table with badges, privacy toggle.
- `EndorsementsManager.tsx`: Approve, Hide, Write endorsement.

- [ ] **Step 5: Implement Requirements components in `apps/web-app/src/features/requirements`**

Implement:
- `PostRequirementModal.tsx`: Wizard with taxonomy, delivery city, needed by date, budget toggle.
- `CompareQuotesModal.tsx`: Side-by-side quote comparison with Shortlist, Reply in Chat, and Decline buttons.
- `SupplierMatchedRfqs.tsx`: Matched RFQs list with remaining response allowance counter and quote responder drawer.

- [ ] **Step 6: Implement Public Board in `apps/web-public/app/board/[city]/[industry]/page.tsx`**

Implement SEO-friendly board with server rendering, noindex on empty state, and CTA to sign up.

- [ ] **Step 7: Run frontend tests and verify accessibility**

Run: `pnpm --filter @onebridge/web-app test`
Expected: All tests PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/web-app apps/web-public
git commit -m "feat(ui): build web-app screens for feed, relationships, requirements, and public board"
```

---

### Task 6: Monorepo Wiring, Multi-Process Runners & Quality Gates

**Files:**
- Modify: `scripts/dev.mjs`
- Modify: `scripts/prod-api.mjs`
- Modify: `scripts/single-server.mjs`
- Modify: `docs/decisions.md`
- Create: `docs/reviews/m8-report.md`

**Interfaces:**
- Consumes: All services (`identity`, `organization`, `cards`, `profiles`, `social`, `search`, `messaging`, `analytics`, `graph`, `requirements`).
- Produces: Integrated local and production orchestration, verified quality gates, and documentation.

- [ ] **Step 1: Write integration runner test or verification check**

Verify ports:
- `graph`: 4014
- `requirements`: 4015

- [ ] **Step 2: Update `scripts/dev.mjs` and `scripts/prod-api.mjs`**

Add `@onebridge/graph` (port 4014) and `@onebridge/requirements` (port 4015) to build targets, dependencies, and process supervisors.

- [ ] **Step 3: Run full monorepo typecheck**

Run: `pnpm typecheck`
Expected: 0 errors across all packages.

- [ ] **Step 4: Run full monorepo lint**

Run: `pnpm lint`
Expected: 0 errors and 0 warnings.

- [ ] **Step 5: Run full test suite**

Run: `pnpm test`
Expected: All unit and integration test suites green.

- [ ] **Step 6: Record Decision `D-M8-NETWORK-GROWTH` in `docs/decisions.md`**

Record:
- Date: 2026-11-01
- Choice: Centralized `contact-detector.ts` enforcing `D-CONTACT` across posts, comments, and RFQs.
- Choice: Mutual bilateral relationships in `services/graph` (4014) with same-owner anti-gaming detection and KYB badging.
- Choice: Requirements RFQ matching in `services/requirements` (4015) with hidden budget protection, monthly response allowance, and direct N08 chat opening.

- [ ] **Step 7: Author Milestone 8 Report in `docs/reviews/m8-report.md`**

Document:
- Completed features (N05, N06, N07)
- Test matrix and verification results
- Ports, collections, and events catalogue

- [ ] **Step 8: Commit**

```bash
git add scripts docs/decisions.md docs/reviews/m8-report.md
git commit -m "chore(release): complete M8 network growth wiring, tests, and documentation"
```
