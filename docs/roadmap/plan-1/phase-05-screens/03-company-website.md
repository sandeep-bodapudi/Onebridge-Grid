# Phase 5, task 03: Public company website

**Why:** promise 1 ("look professional and trusted"). The company page was rebuilt as a company-branded website in October (commit `03e67a6`), on the old dark-redesign tokens. It needs the light design, the plain words, and to drop network parts that are switched off.

**What the user gets:** each company gets a real website: what they sell, their work, their team, branches with directions, documents, and an enquiry form that reaches the right person (journey J7).

## Read first
- `packages/ui-kit/src/components/CompanyProfilePage.tsx` (current layout: site header, brand hero, products, services, work, clients, team, branches, documents, contact band, footer)
- `apps/web-public/app/[company]/page.tsx`, `CompanyPageClient.tsx`, `branches/`, `documents/`
- `packages/ui-kit/tests/company-profile-page.spec.tsx`, `apps/web-public/tests/company-page.spec.ts` (keep every test id and accessible name)

## Files to change
- `CompanyProfilePage.tsx` and its tests, the web-public company route files

## Steps
1. Move the page onto the new tokens (light page, company brand colour only in the hero band and accents chosen for contrast).
2. Remove the Follow button and any link to member profiles while `network_profiles_directory` is off (use the flag helper from phase 3 task 04).
3. Keep: English and Hindi, the enquiry sheet with consent, branch focus when opened from a branch QR, video embeds (YouTube and Vimeo only), document downloads.
4. Empty sections are hidden on the public page; the editor (task 07) tells the owner what is missing.
5. SEO: title, description, Open Graph image, structured data for the organisation and branches (`LocalBusiness`), indexable only when the company allows it.

## Done when
- The page renders at 375 px and 1280 px, all existing tests pass, and an enquiry sent from it appears in Leads (after phase 6 it also reaches WhatsApp).
- `/verify` passes.

## Proof to paste
- Screenshots (desktop and phone), test output.
