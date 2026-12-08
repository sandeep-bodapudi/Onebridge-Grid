import { expect, type APIRequestContext } from '@playwright/test';
import { SEED_DATA } from '../../services/identity/src/infrastructure/seed.data';
import { API, PUBLIC, WEB, apiSignIn, signInByPhone, test } from './helpers';

const ACME = SEED_DATA.tenants.acme.id;
const EMPLOYEE_ID = '01M4NHCCYR0CNCVTNBN03EKBHX'; // Rohan Verma, +919876500003

/** The company admin gives the employee a seat and publishes its card. */
async function publishCard(request: APIRequestContext, name: string) {
  const token = await apiSignIn(request, '+919876500002', 'JBSWY3DPEHPK3PXP');
  const headers = { authorization: `Bearer ${token}`, 'x-tenant-id': ACME };

  const seat = await request.post(`${API.organization}/orgs/${ACME}/seats`, {
    headers,
    data: { title: 'Senior Software Engineer', personId: EMPLOYEE_ID, status: 'active' },
  });
  expect(seat.status(), await seat.text()).toBe(201);
  const seatId = (await seat.json()).id;

  const cardUrl = `${API.cards}/cards/${seatId}`;
  await expect.poll(async () => (await request.get(cardUrl, { headers })).status()).toBe(200);
  const card = await (await request.get(cardUrl, { headers })).json();

  const sections = card.sections.map((s: { type: string; content: object }) =>
    s.type === 'about' ? { ...s, enabled: true, content: { ...s.content, name, designation: 'Senior Software Engineer' } } : s
  );
  const saved = await request.patch(cardUrl, { headers, data: { sections } });
  expect(saved.status(), await saved.text()).toBe(200);
  const published = await request.post(`${cardUrl}/publish`, { headers });
  expect(published.ok(), await published.text()).toBe(true);
  return (await published.json()).slug as string;
}

test.describe('E2E Visitor Journey: Card Scan -> Shareback -> Lead Pipeline', () => {
  test('visitor opens a published card and shares details, and the lead reaches the company', async ({ page, request }) => {
    const run = Date.now().toString(36);
    const cardName = `Rohan Verma ${run}`;
    const visitor = `Demo Visitor ${run}`;
    const slug = await publishCard(request, cardName);

    // 1. The public card
    await page.goto(`${PUBLIC}/c/${slug}`);
    await expect(page.getByTestId('card-frame')).toBeVisible();
    await expect(page.getByRole('heading', { name: cardName })).toBeVisible();
    await expect(page.getByText('Acme Technologies Pvt Ltd').first()).toBeVisible();
    const saveContact = page.getByTestId('visitor-action-bar').locator('a', { hasText: 'Save contact' });
    await expect(saveContact).toHaveAttribute('href', `/c/${slug}/vcard`);

    // 2. The visitor shares their details
    await page.getByTestId('shareback-panel').locator('button').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Share your details' })).toBeVisible();
    await page.locator('#shareback-name').fill(visitor);
    await page.locator('#shareback-phone').fill('+919876543210');
    await page.locator('#shareback-email').fill('visitor@demo.example.com');
    await page.locator('#shareback-company').fill('Demo Enterprises');
    await page.locator('#shareback-note').fill('Interested in cards for our team.');
    await page.locator('#shareback-consent').check();
    await dialog.locator('button[type="submit"]').click();
    await expect(page.getByTestId('shareback-success')).toBeVisible();
    await expect(page.getByText(`Your details have been shared with ${cardName}.`)).toBeVisible();

    // 3. The owner signs in and the lead is there. An employee has no leads screen yet (Phase 5, task 08).
    await signInByPhone(page, '9876500001', 'JBSWY3DPEHPK3PXP');
    await expect(page.getByTestId('dashboard-container')).toBeVisible();
    await page.goto(`${WEB}/dashboard#leads`);
    await expect(page.getByRole('heading', { name: 'Leads' })).toBeVisible();
    await expect(page.getByText(visitor)).toBeVisible();
  });
});
