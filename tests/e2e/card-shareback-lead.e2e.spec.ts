import { test, expect } from '@playwright/test';

test.describe('E2E Visitor Journey: Card Scan -> Shareback -> Lead Pipeline', () => {
  test('visitor scans/opens public card, verifies contact details & vCard link, submits shareback details, and employee verifies leads', async ({
    page,
  }) => {
    // 1. Setup route mock for card fetch in web-public
    const mockCard = {
      cardId: 'card-acme-rohan-01',
      slug: 'acme/rohan-verma',
      status: 'published',
      templateId: 'bridge-orange',
      verifiedBadge: true,
      person: {
        id: '01M4NHCCYR0CNCVTNBN03EKBHX',
        name: 'Rohan Verma',
        designation: 'Senior Software Engineer',
        bio: 'Building the OneBridge digital business identity network.',
      },
      company: {
        id: '01M4NHCCY9NMYMSKFVK51DN4F9',
        name: 'Acme Technologies Pvt Ltd',
        businessId: 'IN-DL-2024-ACME-01',
      },
      actions: {
        saveContactUrl: '/c/acme/rohan-verma/vcard',
        whatsappUrl: 'https://wa.me/919876500003',
      },
      sections: [],
    };

    let sharebackPayloadReceived: Record<string, unknown> | null = null;

    // Intercept cards service public API
    await page.route('**/public/c/acme/rohan-verma', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockCard),
      });
    });

    // Intercept web-public shareback submission API
    await page.route('**/api/shareback', async (route) => {
      const postData = route.request().postDataJSON();
      sharebackPayloadReceived = postData;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, leadId: 'lead-visitor-999' }),
      });
    });

    // Intercept analytics endpoint
    await page.route('**/api/analytics', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    });

    // 2. Visitor visits public card page (running on web-public or direct URL)
    await page.goto('http://localhost:3001/c/acme/rohan-verma');

    // 3. Verify public card UI elements
    await expect(page.getByTestId('card-frame')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Rohan Verma' })).toBeVisible();
    await expect(page.getByText('Senior Software Engineer')).toBeVisible();
    await expect(page.getByText('Acme Technologies Pvt Ltd').first()).toBeVisible();
    await expect(page.getByTestId('verified-tag')).toBeVisible();

    // Verify vCard save contact action bar
    const saveContactBtn = page.getByTestId('visitor-action-bar').locator('a', { hasText: 'Save contact' });
    await expect(saveContactBtn).toBeVisible();
    await expect(saveContactBtn).toHaveAttribute('href', '/c/acme/rohan-verma/vcard');

    // 4. Open Shareback Panel
    const sharebackTrigger = page.getByTestId('shareback-panel').locator('button');
    await expect(sharebackTrigger).toBeVisible();
    await sharebackTrigger.click();

    // Verify dialog opened
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Share your details' })).toBeVisible();

    // 5. Fill out Shareback form with visitor details
    const nameInput = page.locator('#shareback-name');
    await nameInput.fill('Aditya Birla');

    const phoneInput = page.locator('#shareback-phone');
    await phoneInput.fill('+919876543210');

    const emailInput = page.locator('#shareback-email');
    await emailInput.fill('aditya@birla.example.com');

    const companyInput = page.locator('#shareback-company');
    await companyInput.fill('Birla Enterprises');

    const noteInput = page.locator('#shareback-note');
    await noteInput.fill('Interested in equipping our enterprise team with OneBridge NFC cards.');

    const consentBox = page.locator('#shareback-consent');
    await consentBox.check();

    // 6. Submit Shareback form
    const submitBtn = dialog.locator('button[type="submit"]');
    await expect(submitBtn).toBeEnabled();
    await submitBtn.click();

    // 7. Assert success view
    await expect(page.getByTestId('shareback-success')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Details shared' })).toBeVisible();
    await expect(page.getByText('Your details have been shared with Rohan Verma.')).toBeVisible();

    // Verify backend received the correct payload
    expect(sharebackPayloadReceived).toBeDefined();
    expect(sharebackPayloadReceived).toMatchObject({
      slug: 'acme/rohan-verma',
      name: 'Aditya Birla',
      phone: '+919876543210',
      email: 'aditya@birla.example.com',
      company: 'Birla Enterprises',
      note: 'Interested in equipping our enterprise team with OneBridge NFC cards.',
      consent: true,
    });

    // 8. Sign in as employee (Rohan Verma) to verify dashboard
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in to OneBridge' })).toBeVisible();

    await page.locator('#phone').fill('+919876500003');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Send Verification Code' }).click();

    await expect(page.getByRole('heading', { name: 'Enter 6-Digit Code' })).toBeVisible();
    await page.getByLabel('Digit 1').fill('123456');

    await page.waitForURL('**/dashboard');
    await expect(page.getByTestId('dashboard-container')).toBeVisible();

    // Verify navigation to leads section
    await page.goto('/dashboard#leads');
    await expect(page.getByRole('heading', { name: 'Leads' })).toBeVisible();
  });
});

