import { test, expect } from '@playwright/test';

test.describe('E2E Student Plan Lifecycle & Ops Verification Queue (F27 / M9)', () => {
  test('rejects freemail domains via API, handles senior review queue, approves applicant, and mints OB-S student ID', async ({
    page,
    request,
  }) => {
    // 1. API Verification: Ensure freemail domains are rejected per F27 spec
    const freemailRes = await request.post('http://localhost:4001/students/verify-email', {
      data: {
        collegeEmail: 'student.applicant@gmail.com',
      },
    });
    // Identity service returns 400 Bad Request with explanatory message
    expect(freemailRes.status()).toBe(400);
    const freemailError = await freemailRes.json();
    expect(freemailError.message || freemailError.detail).toMatch(/Personal freemail domains are not eligible/i);

    // 2. Navigate to Ops Console Student Queue
    await page.goto('http://localhost:3004/students');

    // 3. Verify Ops Review Queue Page
    await expect(page.getByRole('heading', { name: 'Student Verification Review Queue' })).toBeVisible();
    await expect(page.getByText('Indian Institute of Technology Bombay')).toBeVisible();
    await expect(page.getByText('Shri Shivaji Rural Polytechnic')).toBeVisible();

    // 4. Test Senior Review Filter Toggle
    const seniorReviewCheckbox = page.getByRole('checkbox', { name: /Needs Senior Review Only/i });
    await seniorReviewCheckbox.check();

    // After filtering for senior review only, IIT Bombay should be hidden and Polytechnic visible
    await expect(page.getByText('Indian Institute of Technology Bombay')).not.toBeVisible();
    await expect(page.getByText('Shri Shivaji Rural Polytechnic')).toBeVisible();

    // Uncheck to show all pending
    await seniorReviewCheckbox.uncheck();
    await expect(page.getByText('Indian Institute of Technology Bombay')).toBeVisible();

    // 5. Select and Approve IIT Bombay Student Application
    const approveButton = page.locator('button', { hasText: 'Approve & Mint ID' }).first();
    await expect(approveButton).toBeVisible();
    await approveButton.click();

    // 6. Assert Minted Student ID and Approved Status
    await expect(page.getByText('Application approved successfully')).toBeVisible();
    // Verify an approved badge and minted OB-S... format identifier exists
    await expect(page.locator('span', { hasText: /^OB-S[A-Z0-9]+$/ }).first()).toBeVisible();

    // 7. Test Rejection Modal on another application
    const rejectButton = page.locator('button', { hasText: 'Reject' }).first();
    await rejectButton.click();

    // Verify rejection modal dialog
    await expect(page.getByRole('heading', { name: 'Reject Student Application' })).toBeVisible();
    const reasonTextarea = page.locator('textarea');
    await reasonTextarea.fill('ID card expired; please upload current semester bonafide certificate.');

    const confirmRejectBtn = page.locator('button', { hasText: 'Confirm Rejection' });
    await confirmRejectBtn.click();

    // Assert status updated to rejected
    await expect(page.getByText('Application rejected')).toBeVisible();
  });
});

