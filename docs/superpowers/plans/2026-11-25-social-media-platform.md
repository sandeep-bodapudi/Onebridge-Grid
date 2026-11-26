# Social Media Platform Transformation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform OneBridge Grid's business network feed into a full-fledged, engaging B2B social media platform with Reposts & Quote-posts, Interactive Polls, PDF Document Carousels, Actionable Post CTAs, Multi-segment Feeds, and a modern 3-column social media interface.

**Architecture:** Contract-first expansion of `packages/api-contracts` and `services/social` backend with MongoDB persistence, followed by specialized frontend subagents to craft a native social media UI/UX (3-column layout, left profile rail, trending right rail, rich interactive post cards, and mobile bottom navigation).

**Tech Stack:** TypeScript strict mode, NestJS, MongoDB, OpenAPI 3.1, Next.js 14 App Router, React 18, Tailwind CSS, Lucide icons, Vitest.

**Spec:** `docs/features/social-network.md` and `docs/decisions.md`

## Global Constraints

- Backend changes strictly follow contract-first workflow (`packages/api-contracts/openapi.yaml` & `packages/api-contracts/src/index.ts`).
- Multi-tenancy and security: Every query respects actor context, and `detectContactInfo` rejects raw phone numbers or emails in poll options, post text, and quote commentary.
- Design tokens: Orange `#F37021` is fill only, never text on light backgrounds (use Deep Orange `#A04E08` or charcoal `#1B2A4A` on orange buttons).
- Touch targets must be 44px or greater; respect `prefers-reduced-motion`.
- Division of Labor: Backend implementation runs directly in this session; Frontend UI/UX is built via specialized subagents.

## Review Focus

- Quote-posts containing phone numbers or email addresses must be rejected with 400 Bad Request (`detectContactInfo`).
- Poll voting must prevent double-voting by the same member and disallow voting after `closesAt`.
- Reposting a post must increment `repostCount` on the original post atomically.
- Feed tab filtering (`for_you`, `following`, `opportunities`) must not break cursor-based pagination.
- Actionable CTAs (`request_quote`, `book_call`, `view_catalogue`, `enquire`) must validate allowed types and sanitize target URLs.

---

### Task 1: API Contracts Expansion (Reposts, Polls, CTAs, Feed Tabs)

**Files:**
- Modify: `packages/api-contracts/openapi.yaml`
- Modify: `packages/api-contracts/src/index.ts`
- Test: `tests/contracts-social.spec.ts`

**Interfaces:**
- Produces: Updated `Post`, `PostInput`, `Poll`, `PollVoteInput`, `ActionCta`, `FeedTab` schemas in `@onebridge/api-contracts`.

- [x] **Step 1: Write the failing contract test**
Verify that `Post` contains `repostOfPostId`, `repostCount`, `poll`, and `actionCta`, and that `FeedQuery` accepts `tab`.
- [x] **Step 2: Run test to verify it fails**
Run: `pnpm vitest run tests/contracts-social.spec.ts`
Expected: FAIL
- [x] **Step 3: Update `packages/api-contracts/openapi.yaml` and `src/index.ts`**
Add schemas for:
  - `repostOfPostId?: string`, `repostType?: 'instant' | 'quote'`, `repostComment?: string`, `repostCount: number`
  - `poll?: { question: string; options: Array<{ id: string; text: string; votes: number }>; closesAt?: string; totalVotes: number; userVotedOptionId?: string }`
  - `actionCta?: { type: 'enquire' | 'request_quote' | 'book_call' | 'view_catalogue'; label: string; targetUrl?: string }`
  - Endpoint `POST /posts/{id}/poll/vote`
  - Endpoint `POST /posts/{id}/repost`
- [x] **Step 4: Run test to verify it passes**
Run: `pnpm vitest run tests/contracts-social.spec.ts`
Expected: PASS
- [x] **Step 5: Commit**
`git commit -m "feat(api-contracts): add reposts, polls, ctas, and feed tabs schemas"`

---

### Task 2: Backend Domain & Repository Layer (Services/Social)

**Files:**
- Modify: `services/social/src/domain/post.ts`
- Modify: `services/social/src/infrastructure/post-repositories.ts`
- Test: `services/social/tests/post-repository.spec.ts`

**Interfaces:**
- Consumes: `@onebridge/api-contracts`
- Produces: `MongoPostRepository.incrementRepostCount`, `MongoPostRepository.votePollOption`, `MongoPostRepository.listByTab`

- [x] **Step 1: Write failing repository unit tests**
Test atomic poll voting, double-vote prevention, repost counter increments, and tabbed queries.
- [x] **Step 2: Run test to verify it fails**
Run: `pnpm vitest run services/social/tests/post-repository.spec.ts`
Expected: FAIL
- [x] **Step 3: Implement domain models and Mongo update queries**
  - Update `PostProps` in `services/social/src/domain/post.ts`.
  - Add `votePoll(postId: string, memberId: string, optionId: string)` in `MongoPostRepository`.
  - Add `incrementRepostCount(postId: string, delta: number)` in `MongoPostRepository`.
  - Add `listPostsByTab(tab: string, actorId: string, limit: number, cursor?: string)` in `MongoPostRepository`.
- [x] **Step 4: Run test to verify it passes**
Run: `pnpm vitest run services/social/tests/post-repository.spec.ts`
Expected: PASS
- [x] **Step 5: Commit**
`git commit -m "feat(social): add poll voting, repost counts, and tab filtering to post repository"`

---

### Task 3: Backend Application & Controller Layer (Services/Social)

**Files:**
- Modify: `services/social/src/application/post.service.ts`
- Modify: `services/social/src/application/feed.service.ts`
- Modify: `services/social/src/presentation/post.controller.ts`
- Test: `services/social/tests/post-service.spec.ts`

**Interfaces:**
- Consumes: `MongoPostRepository`, `MongoFollowRepository`
- Produces:
  - `POST /posts/:id/repost` (instant repost or quote post with PII validation)
  - `POST /posts/:id/poll/vote` (record vote and return updated percentages)
  - `GET /feed?tab=for_you|following|opportunities|hubs`

- [x] **Step 1: Write failing service tests**
Test quote-post PII rejection, poll voting deadlines, and segmented feed retrieval.
- [x] **Step 2: Run test to verify it fails**
Run: `pnpm vitest run services/social/tests/post-service.spec.ts`
Expected: FAIL
- [x] **Step 3: Implement Service logic and Controller routes**
  - In `PostService.repostPost(actor, postId, comment)`: validate original exists, check `assertNoContactInfo(comment)`, link `repostOfPostId`, and increment original `repostCount`.
  - In `PostService.votePoll(actor, postId, optionId)`: validate open poll, record vote atomically.
  - In `FeedService.getFeed(actor, cursor, limit, tab)`: implement tab filters (`for_you` uses existing ranking; `following` uses only followed targets; `opportunities` filters for `hiring` and `product` types).
  - In `PostController`: expose `@Post('posts/:id/repost')` and `@Post('posts/:id/poll/vote')`.
- [x] **Step 4: Run test to verify it passes**
Run: `pnpm vitest run services/social/tests/post-service.spec.ts`
Expected: PASS
- [x] **Step 5: Commit**
`git commit -m "feat(social): implement reposts, poll voting, and feed tab endpoints"`

---

### Task 4: API Client & Web App Integration (Backend-to-Frontend Bridge)

**Files:**
- Modify: `apps/web-app/src/api-client.ts`
- Test: `apps/web-app/src/api-client.spec.ts`

**Interfaces:**
- Consumes: `@onebridge/api-contracts`
- Produces: `apiClient.repostPost`, `apiClient.votePoll`, `apiClient.getFeedWithTab`

- [x] **Step 1: Write failing test in `api-client.spec.ts`**
- [x] **Step 2: Implement new API client methods in `apps/web-app/src/api-client.ts`**
- [x] **Step 3: Verify tests pass**
Run: `pnpm vitest run apps/web-app/src/api-client.spec.ts`
- [x] **Step 4: Commit**
`git commit -m "feat(web-app): expose repost, poll vote, and tabbed feed in apiClient"`

---

### Task 5: Frontend Social Media UI/UX Transformation (Subagent Task)

**Files:**
- Modify: `apps/web-app/src/features/feed/FeedPage.tsx`
- Modify: `apps/web-app/src/features/feed/PostCard.tsx`
- Modify: `apps/web-app/src/features/feed/PostComposer.tsx`
- Create: `apps/web-app/src/features/feed/LeftProfileRail.tsx`
- Create: `apps/web-app/src/features/feed/RightTrendingRail.tsx`
- Create: `apps/web-app/src/features/feed/PollCard.tsx`
- Create: `apps/web-app/src/features/feed/RepostModal.tsx`
- Create: `apps/web-app/src/features/feed/DocumentCarousel.tsx`
- Test: `apps/web-app/src/features/feed/feed.spec.tsx`

**Scope & Subagent Delegation:**
- Dispatch subagent with `frontend-design` instructions to restructure the feed into a **3-column social network layout**:
  - **Left Rail (`LeftProfileRail.tsx`):** Sticky mini-profile card, banner, avatar, headline, verified badge, quick navigation (`My Posts`, `Saved Items`, `Network Graph`, `Analytics`).
  - **Center Feed:**
    - Interactive **Story / Milestone Highlights bar** (e.g., KYB Verified milestone, New Catalogue, New Team Member).
    - Modern **Post Composer** with tabbed post types, Poll creator toggle, PDF document uploader, and action CTA selector.
    - **Feed Navigation Tabs:** `For You`, `Following`, `Opportunities & RFQs`, `Local Hub`.
    - **Post Cards:**
      - Repost attribution header (`Rahul reposted this`) and embedded Quote Post preview.
      - Interactive Poll component with live vote percentages and progress bars.
      - PDF slide carousel with previous/next controls and page counter.
      - Actionable CTA button (`Request Quote`, `Book Meeting`, `View Catalogue`).
      - Micro-interaction reaction bar with floating animated emojis (`Like`, `Insightful`, `Celebrate`, `Support`).
      - Repost & Quote Modal (`RepostModal.tsx`).
  - **Right Rail (`RightTrendingRail.tsx`):**
    - "Who to Follow" featuring verified KYB businesses with one-click follow.
    - "Trending Topics" with clickable business hashtags (`#MakeInIndia`, `#B2BLogistics`).
    - "Live RFQs & Requirements" teaser card jumping to the procurement board.
- Responsive design: Bottom mobile tab bar on mobile screens; collapsible side rails on tablets.

- [x] **Step 1: Write failing feed UI test for 3-column layout, polls, and reposts**
- [x] **Step 2: Build components and update `FeedPage.tsx`, `PostCard.tsx`, and `PostComposer.tsx`**
- [x] **Step 3: Verify with Playwright/Vitest component tests**
Run: `pnpm vitest run apps/web-app/src/features/feed/feed.spec.tsx`
Expected: PASS
- [x] **Step 4: Commit**
`git commit -m "feat(feed-ui): transform feed into modern 3-column social media interface"`

---

### Task 6: Full Integration Build, Lint & Verification

**Files:**
- All modified and new files across workspace.

- [x] **Step 1: Run full workspace typecheck**
Run: `pnpm typecheck`
Expected: 0 errors.
- [x] **Step 2: Run linter**
Run: `pnpm lint`
Expected: 0 errors.
- [x] **Step 3: Run comprehensive Vitest test suite**
Run: `pnpm vitest run`
Expected: 100% tests passing.
- [x] **Step 4: Build web-app production bundle**
Run: `pnpm --filter @onebridge/web-app build`
Expected: Build successful with 0 errors.
- [x] **Step 5: Commit & finalize**
`git commit -m "chore: verify social media platform transformation build and tests"`

