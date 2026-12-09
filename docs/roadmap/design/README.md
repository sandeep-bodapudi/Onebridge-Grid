# Design reference: "Clear and calm"

These files are the reference mockups for Plan 1, made on 2026-11-26. The founder views them on the design canvas. Antigravity reads the source here.

They are written in a mockup format (`<x-dc>`, `{{ }}` placeholders, `<sc-for>` loops), not as product code. **Do not copy them into the apps.** Use them to match layout, spacing, sizes, colours and words, rebuilt with the ui-kit components and tokens.

| File | Screen | Notes |
|---|---|---|
| `Main.reference.html` | Design system | Colour roles, type scale, buttons, status labels, plain words |
| `Landing.reference.html` | Public landing page | Three promises, three steps, plans (prices are placeholders the founder sets) |
| `Home.reference.html` | Admin Home | Side menu with five areas, setup checklist, "This week", follow-ups due. The `dark` switch in its script shows the dark theme values |
| `People.reference.html` | People and cards | Filter by card status, table, selected person's card with share, QR and "left the company" |
| `Leads.reference.html` | Leads | Follow-ups due first, status chips, lead detail with Call, WhatsApp, status, note, reminder |
| `Card.reference.html` | Visitor card on a phone | Company band in the company's colour, verified badge, Save contact, four actions, share-your-details form |
| `MyCard.reference.html` | Employee "My card" on a phone | New lead on top, offline QR, share, bottom bar |

The colour tokens and screen rules are in `.agent/rules/design-system.md`. When a mockup and the rules disagree, the rules win; note it in the hand-over.

All names and numbers in the mockups are demo data. They must never appear in the product.

## Approval

2026-12-09: asked "Are the Plan 1 mockups approved as they are? List any changes." The founder answered: "Approved as they are". No changes requested.
