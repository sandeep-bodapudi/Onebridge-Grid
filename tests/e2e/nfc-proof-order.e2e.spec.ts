import { test, expect } from '@playwright/test';

test.describe('E2E NFC Card Ordering, Proof Approval Handshake & Ops Fulfilment (F20 / M9)', () => {
  test('configures material, verifies metal QR advisory, inspects 3mm bleed proof, approves proof, and checks ops fulfilment queue', async ({
    page,
  }) => {
    // 1. Log in as Seeded Employee (Rohan Verma)
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in to OneBridge' })).toBeVisible();

    await page.locator('#phone').fill('+919876500003');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Send Verification Code' }).click();

    await expect(page.getByRole('heading', { name: 'Enter 6-Digit Code' })).toBeVisible();
    await page.getByLabel('Digit 1').fill('123456');

    await page.waitForURL('**/dashboard');
    await expect(page.getByTestId('dashboard-container')).toBeVisible();

    // 2. Navigate to NFC Dashboard Studio
    await page.goto('/dashboard/nfc');
    await expect(page.getByRole('heading', { name: 'Order Physical NFC Cards' })).toBeVisible();

    // 3. Step 1: Select Material & Verify Invariants
    // Click 'Metal' card to test metal QR advisory (D-METAL-QR / Section 2)
    const metalButton = page.locator('button', { hasText: 'Metal' });
    await metalButton.click();
    await expect(page.getByTestId('metal-qr-advisory')).toBeVisible();
    await expect(page.getByText('Notice: Metal Cards Feature High-Density QR Codes Only')).toBeVisible();

    // Switch back to Matte PVC
    const pvcButton = page.locator('button', { hasText: 'Matte PVC' });
    await pvcButton.click();
    await expect(page.getByTestId('metal-qr-advisory')).not.toBeVisible();

    // Proceed to Step 2
    const step1Next = page.locator('button', { hasText: 'Continue to Cardholders →' });
    await step1Next.click();

    // 4. Step 2: Cardholder Selection & Pricing
    await expect(page.getByRole('heading', { name: /Select Seats & Cards to Produce/i })).toBeVisible();
    await expect(page.getByTestId('pricing-summary-panel')).toBeVisible();
    await expect(page.getByText('Goods & Services Tax (18% GST SAC 852352)')).toBeVisible();

    // Proceed to Step 3
    const step2Next = page.locator('button', { hasText: 'Continue to Shipping →' });
    await step2Next.click();

    // 5. Step 3: Shipping Address
    await expect(page.getByRole('heading', { name: 'Enter Courier Dispatch Address' })).toBeVisible();

    await page.locator('input[placeholder*="Ramesh Kumar"]').fill('Rohan Verma (Admin Desk)');
    await page.locator('input[placeholder*="+91 98765 43210"]').fill('+919876500003');
    await page.locator('input[placeholder*="Plot 104"]').fill('Acme Towers, Block B, BKC');
    await page.locator('input[placeholder*="Mumbai"]').fill('Mumbai');
    await page.locator('input[placeholder*="400001"]').fill('400051');

    // Proceed to Step 4
    const step3Next = page.locator('button', { hasText: 'Review Proofs & Checkout →' });
    await expect(step3Next).toBeEnabled();
    await step3Next.click();

    // 6. Step 4: Proof Approval Invariant Handshake
    await expect(page.getByRole('heading', { name: 'Mandatory Proof Approval' })).toBeVisible();

    // Non-negotiable invariant: Pay button is strictly disabled before proof approval
    const payNowButton = page.getByTestId('pay-now-button');
    await expect(payNowButton).toBeDisabled();

    // Open Proof Inspection Modal
    const inspectProofBtn = page.getByTestId('open-proof-modal-button');
    await inspectProofBtn.click();

    // 7. Inspect Proof in Modal
    const proofDialog = page.getByRole('dialog');
    await expect(proofDialog).toBeVisible();
    await expect(proofDialog.getByRole('heading', { name: 'Physical Print Proof Inspection' })).toBeVisible();

    // Verify 3mm Bleed and 90x54mm Trim stage
    await expect(page.getByTestId('proof-preview-stage')).toBeVisible();
    await expect(page.getByText('3mm Bleed Zone')).toBeVisible();
    await expect(page.getByText('90 × 54 mm Trim')).toBeVisible();

    // Inspect Back Side
    const backSideTab = page.locator('button', { hasText: 'Back Side' });
    await backSideTab.click();
    await expect(page.getByTestId('proof-qr-box')).toBeVisible();

    // Check Proof Approval Mandate
    const proofCheckbox = page.getByTestId('proof-approval-checkbox');
    await proofCheckbox.check();

    // Click Approve Proof
    const approveProofBtn = page.getByTestId('approve-proof-button');
    await expect(approveProofBtn).toBeEnabled();
    await approveProofBtn.click();

    // 8. Verify Proof is Approved and Locked; Pay Now button is now enabled
    await expect(page.getByText('✓ Proof Approved')).toBeVisible();
    await expect(payNowButton).toBeEnabled();

    // 9. Verify Ops Fulfilment Queue in Admin Console
    await page.goto('http://localhost:3004/nfc');
    await expect(page.getByRole('heading', { name: 'NFC Card Fulfilment Queue' })).toBeVisible();
    await expect(page.getByText('OB-NFC-2627-00018')).toBeVisible();
    await expect(page.getByText('PrintHub India')).toBeVisible();
  });
});

