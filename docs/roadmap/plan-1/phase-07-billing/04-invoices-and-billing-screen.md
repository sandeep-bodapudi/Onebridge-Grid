# Phase 7, task 04: GST invoices and the billing screen

**Why:** Indian businesses need correct GST invoices to claim input tax credit.

**What the user gets:** a correct GST invoice for every payment, downloadable as PDF, and a billing screen that always tells the truth.

## Founder task first
Confirm the legal entity, registered address and GSTIN printed on invoices (see `packages/shared/src/legal-config.ts` and `LEGAL_*` settings).

## Read first
- `services/payments` invoice generation (gap-free numbering, PDF)
- `apps/web-app/src/features/billing/BillingFeature.tsx`, `InvoicesTable.tsx`

## Files to change
- the payments invoice code, the billing feature, tests

## Steps
1. Invoices: gap-free numbers per financial year (April to March), CGST and SGST for the same state, IGST for another state, the customer's GSTIN when given, SAC code for the service, amounts in words. Checked against a sample reviewed by the founder's accountant.
2. Billing screen: current plan, people used and allowed, next renewal date and amount, payment method, invoice list with download. When anything fails to load, the error state (never "Active" by default).
3. Owners can add their company GSTIN and billing address before or after paying; later invoices use them.
4. Tests: numbering with concurrent payments, intra-state and inter-state tax, PDF content.

## Done when
- Sample invoices (intra-state and inter-state) are attached to the hand-over note, and the founder or accountant marked them correct.
- `/verify` passes.

## Proof to paste
- The two sample PDFs, screenshots of the billing screen (normal and error), test output.
