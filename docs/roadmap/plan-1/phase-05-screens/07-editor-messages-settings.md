# Phase 5, task 07: Company website editor, Messages and Settings screens

**Why:** these three areas complete the five-area structure.

**What the user gets:** owners edit their public website with a live preview, chat with customers in one inbox, and find every setting in one place.

## Read first
- `apps/web-app/src/features/company-page/` (the editor), `apps/web-app/src/features/messages/` and `apps/web-app/app/messages/page.tsx`, `apps/web-app/src/features/brand-kit/`, `billing/`, `rbac/`, `audit-log/`, `notifications/`, `privacy/`
- `.agent/rules/design-system.md` (Messages has no mockup; build it from the rules: three panes on desktop, list then chat on a phone)

## Files to change
- the feature files above and their tests

## Steps
1. **Company website:** sections (About, Products and services, Work and clients, Team, Branches, Documents) on the left, live preview on the right (phone and desktop switch), "View public page" and **Save changes**. A checklist shows which sections are empty.
2. **Messages:** conversation list (Company inbox and Personal), the chat, and the customer's details with "Create lead" when the chat came from a card. Quick replies. Works on a phone as list then chat.
3. **Settings:** one page per item listed in task 05, each with the page header rule. The theme choice lives in Settings, then Appearance.
4. Remove emojis and hard-coded colours from these features.

## Done when
- All three areas work in both themes at 375 px and 1280 px, and the lint baseline from phase 4 task 04 shrinks accordingly.
- `/verify` passes.

## Proof to paste
- Screenshots of each area.
