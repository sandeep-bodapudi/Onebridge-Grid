import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEV_PASSWORD, SEED_STAFF } from '../../services/identity/src/infrastructure/seed.data';
import { generateTotp } from './totp-helper';

const octet = () => Math.floor(Math.random() * 254) + 1;
const visitorAddress = () => ({ 'x-forwarded-for': `10.${octet()}.${octet()}.${octet()}` });

/**
 * Sign-in codes are limited to five an hour per network address. Every test (and every API sign-in)
 * acts as its own visitor, so the real limit stays on; in production Caddy overwrites this header
 * with the true address.
 */
export const test = base.extend({
  context: async ({ context }, use) => {
    const address = visitorAddress();
    await context.route(/\/auth\/(otp|login)$/, (route) => route.continue({ headers: { ...route.request().headers(), ...address } }));
    await use(context);
  },
  // API calls say they come from the web app, as the browser does: identity refuses a request that
  // carries the sign-in cookie and no Origin.
  request: async ({ playwright }, use) => {
    const request = await playwright.request.newContext({ extraHTTPHeaders: { origin: WEB } });
    await use(request);
    await request.dispose();
  },
});

/** Web ports can be moved when another project holds 3000/3001. */
export const WEB = `http://localhost:${process.env.E2E_WEB_PORT || '3000'}`;
export const PUBLIC = `http://localhost:${process.env.E2E_PUBLIC_PORT || '3001'}`;
export const OPS = 'http://localhost:3004/ops';
export const API = {
  identity: 'http://localhost:4001',
  organization: 'http://localhost:4002',
  cards: 'http://localhost:4003',
};

/** The development-only code every fake sender uses. */
export const FAKE_CODE = '123456';

/** Signs a person in through identity and returns the access token, for setting up test data. */
export async function apiSignIn(request: APIRequestContext, phone: string, totpSecret?: string): Promise<string> {
  const asked = await request.post(`${API.identity}/auth/otp`, { headers: visitorAddress(), data: { phone } });
  expect(asked.status(), await asked.text()).toBe(200);
  const verified = await (await request.post(`${API.identity}/auth/verify`, { data: { phone, code: FAKE_CODE } })).json();
  if (verified.accessToken) return verified.accessToken;
  expect(totpSecret, `a second factor is needed for ${phone}`).toBeTruthy();
  const second = await request.post(`${API.identity}/auth/mfa/verify`, {
    data: { mfaTicket: verified.mfaTicket, code: generateTotp(totpSecret as string) },
  });
  const { accessToken } = await second.json();
  expect(accessToken).toBeTruthy();
  return accessToken;
}

/** Signs a seeded person in on the real sign-in screen (the phone flow is development only). */
export async function signInByPhone(page: Page, phone: string, totpSecret?: string): Promise<void> {
  await page.goto(`${WEB}/login`);
  await page.getByTestId('use-phone').click();
  await page.locator('#phone').fill(phone);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Send Verification Code' }).click();
  await page.getByLabel('Digit 1').fill(FAKE_CODE);
  if (totpSecret) {
    const form = page.getByTestId('mfa-challenge-form');
    await form.locator('input').fill(generateTotp(totpSecret));
    await form.locator('button[type="submit"]').click();
  }
  await page.waitForURL('**/dashboard');
}

/** OneBridge staff sign-in: password, then the emailed code, then the authenticator code. */
export async function signInToOps(page: Page): Promise<void> {
  await page.goto(`${OPS}/login`);
  await page.getByLabel('Work email').fill(SEED_STAFF.email);
  await page.getByLabel('Password').fill(DEV_PASSWORD);
  await page.getByRole('button', { name: 'Continue' }).click();

  const authenticator = page.getByLabel('Authenticator code');
  const emailed = page.getByLabel('Email code');
  await expect(authenticator.or(emailed)).toBeVisible();
  if (await emailed.isVisible()) {
    await emailed.fill(FAKE_CODE);
    await page.getByRole('button', { name: 'Sign in' }).click();
  }
  await authenticator.fill(generateTotp(SEED_STAFF.totpSecret));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/ops/tenants');
}
