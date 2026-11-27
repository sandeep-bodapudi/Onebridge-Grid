# Phase 5, task 05: Admin app shell and Home

**Why:** today the dashboard has 11 menu items with internal words. The new structure has five main areas, and Home answers "what do I do next, and what did it get me?".

**What the user gets:** an owner opens OneBridge and knows at once what needs attention.

## Read first
- `docs/roadmap/design/Home.reference.html`
- `apps/web-app/app/dashboard/page.tsx` (today: sections under `#hash` links), `apps/web-app/src/features/overview/`
- `packages/ui-kit/src/components/AppShell.tsx` (rebuilt in phase 4)

## Files to change
- `apps/web-app/app/` routes for the five areas, `apps/web-app/src/features/overview/`, the dashboard page, their tests

## Steps
1. Real routes instead of hash sections: `/home`, `/people`, `/leads`, `/website`, `/messages`, `/settings/*`, `/help`. Redirect old `/dashboard#...` links to the new routes.
2. The side menu shows the five areas with counts (new leads, unread messages), then Settings and Help, then the person. Phones get a bottom bar.
3. Home: the setup checklist until setup is complete; then "This week" in plain words (for example "124 people opened your cards", "6 shared their details"), "Follow-ups due today" (from phase 6; until then, newest leads), and newest messages.
4. Settings holds: company and brand, branches and teams, plan and billing, who can manage (roles), business verification, history of changes (the audit log), theme (light, dark, device).
5. Employees (not admins) see a smaller menu: Home (their own results), My leads, Messages, My card.
6. Every number comes from the server; failures show the error state.

## Done when
- The menu, Home and Settings match the reference in both themes at 375 px and 1280 px.
- Old dashboard links redirect correctly (test).
- `/verify` passes.

## Proof to paste
- Screenshots: owner Home (new company and active company), employee Home, Settings, phone view.
