---
trigger: always_on
---

# Design rules: "Clear and calm"

These apply to every screen in `apps/web-app`, `apps/web-public`, `apps/admin-console` and `packages/ui-kit`. The approved reference mockups are in `docs/roadmap/design/` (one file per screen). Match them.

Until phase 4 task 02 is done, the tokens below do not exist in code yet. Do not restyle screens before then, unless a task says so.

## Themes

Light is the default. Dark is an option: it follows the device setting, and the person can change it in Settings. Every screen must work in both.

| Token (role) | Light | Dark |
|---|---|---|
| `page` (background) | `#FAF7F2` | `#131213` |
| `surface` (panels, cards) | `#FFFFFF` | `#1B191A` |
| `line` (borders) | `#E9E1D3` | `#322E31` |
| `line-strong` (input and secondary button borders) | `#D9CFBF` | `#4A4446` |
| `text` | `#2B2728` | `#FAF7F2` |
| `text-muted` | `#5E5758` | `#B9B1AC` |
| `selected` (selected nav item, selected row) | `#F1ECE3` | `#2A2628` |
| `action` (main button fill) | `#F68713` | `#F68713` |
| `on-action` (text on the main button) | `#241A10` | `#241A10` |
| `link`, `verified` | `#3B6AA0` | `#8DB4E2` |
| status `new` | bg `#FDEBD7`, text `#7A3E07` | from ui-kit, contrast checked |
| status `contacted` | bg `#EFEAE1`, text `#4A4344` | from ui-kit, contrast checked |
| status `won` | bg `#E2F1E8`, text `#1F5C3B` | from ui-kit, contrast checked |
| status `lost` | bg `#F6E3E1`, text `#8A2B22` | from ui-kit, contrast checked |

Never hard-code a colour in an app. Use the ui-kit token or component. A colour value outside `packages/ui-kit/src/styles/tokens.css` is a bug (company brand colours chosen by customers are the only exception).

## Type

Manrope (already shipped locally). Page title 32 to 36 px, weight 800, letter-spacing -0.03em. Section heading 18 to 22 px, 700. Body 15 px. Helper text 13 px in `text-muted`. Sentence case everywhere. No all-caps labels.

## Layout of the admin app

- Five main areas in the side menu: **Home, People and cards, Leads, Company website, Messages**. Below a divider: **Settings, Help**, then the signed-in person.
- On phones the five areas become a bottom bar.
- Every page starts with the title, then one sentence that says what the page does for the person, in plain words.
- One main action per page (the only orange button), top right on desktop, bottom on phones.

## Screen rules

1. Real data only. When loading fails: a short message, what to do, and a "Try again" button. No placeholder numbers or names.
2. Empty screens teach: what this is, why it helps, and one button to start.
3. Errors say what happened and how to fix it. No error codes, no blame.
4. Status always has a word (and optionally an icon). Never colour alone.
5. Touch targets at least 44 px. Visible keyboard focus. Works at 375 px wide without sideways scrolling.
6. No emojis anywhere in the product UI.
7. English and Hindi for every customer-facing text, through the i18n layer. No hard-coded strings in components.

## Plain words

| Never show | Show instead |
|---|---|
| Seat | Card, or "person's card" |
| Tenant | Company |
| Share-back | Shared their details |
| KYB | Business verification |
| Offboard | Someone left |
| Standee | Counter QR stand |
| Lead source codes (`qr_standee`, `nfc`) | "From Meera Iyer's card, Pune counter QR" |
