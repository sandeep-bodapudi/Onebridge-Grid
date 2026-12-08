import { expect } from '@playwright/test';
import { test } from './helpers';

test.describe('E2E Login Flow - Seeded Employee', () => {
  test('logs in seeded employee, enforces HttpOnly SameSite=Lax cookie, zero tokens in storage, and accesses dashboard', async ({
    page,
    context,
  }) => {
    // 1. Navigate to login page
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in to OneBridge' })).toBeVisible();

    // 2. Enter seeded employee mobile number and consent
    // Email and Google come first; the phone flow (development only) sits behind this button.
    await page.getByTestId('use-phone').click();
    const phoneInput = page.locator('#phone');
    await phoneInput.fill('9876500003'); // the field already shows +91

    const consentCheckbox = page.getByRole('checkbox');
    await consentCheckbox.check();

    // 3. Request OTP
    const sendOtpButton = page.getByRole('button', { name: 'Send Verification Code' });
    await sendOtpButton.click();

    // 4. Verify OTP step is presented
    await expect(page.getByRole('heading', { name: 'Enter 6-Digit Code' })).toBeVisible();

    // 5. Enter the dev fake OTP ('123456'). Filling the first box spreads the code across all six
    //    (the same path SMS autofill takes), and a complete code submits on its own.
    await page.getByLabel('Digit 1').fill('123456');

    // 6. Assert dashboard transition
    await page.waitForURL('**/dashboard');
    await expect(page.getByTestId('dashboard-container')).toBeVisible();
    await expect(page.getByTestId('welcome-header')).toContainText('Rohan Verma');
    await expect(page.getByTestId('active-role')).toContainText('employee', { ignoreCase: true });

    // 7. Security Assertions:
    // a. No tokens in localStorage
    const localStorageData = await page.evaluate(() => {
      return {
        token: window.localStorage.getItem('token'),
        accessToken: window.localStorage.getItem('accessToken'),
        refreshToken: window.localStorage.getItem('refreshToken'),
        length: window.localStorage.length,
      };
    });
    expect(localStorageData.token).toBeNull();
    expect(localStorageData.accessToken).toBeNull();
    expect(localStorageData.refreshToken).toBeNull();

    // b. No tokens in sessionStorage
    const sessionStorageData = await page.evaluate(() => {
      return {
        token: window.sessionStorage.getItem('token'),
        accessToken: window.sessionStorage.getItem('accessToken'),
        refreshToken: window.sessionStorage.getItem('refreshToken'),
        length: window.sessionStorage.length,
      };
    });
    expect(sessionStorageData.token).toBeNull();
    expect(sessionStorageData.accessToken).toBeNull();
    expect(sessionStorageData.refreshToken).toBeNull();

    // c. Refresh token exists in HttpOnly, SameSite=Lax cookie with path=/auth
    const cookies = await context.cookies();
    const refreshCookie = cookies.find((c) => c.name === 'refreshToken');
    expect(refreshCookie).toBeDefined();
    expect(refreshCookie?.httpOnly).toBe(true);
    expect(refreshCookie?.sameSite).toBe('Lax');
    expect(refreshCookie?.path).toMatch(/^\/auth/);

    // d. document.cookie cannot read refreshToken (HttpOnly proof)
    const documentCookie = await page.evaluate(() => document.cookie);
    expect(documentCookie.includes('refreshToken')).toBe(false);

    // e. No tokens in IndexedDB
    const indexedDbDatabases = await page.evaluate(async () => {
      if (window.indexedDB && 'databases' in window.indexedDB) {
        // @ts-expect-error databases method exists in modern browsers
        const dbs = await window.indexedDB.databases();
        return (dbs as Array<{ name?: string }>).map((d) => d.name || '');
      }
      return [];
    });
    expect(indexedDbDatabases.some((name) => name.toLowerCase().includes('token'))).toBe(false);

    // 8. Test sign out
    // Sign out lives in the user menu (desktop and mobile).
    // The menu button is in the side rail on desktop and in the top bar on phones.
    await page.locator('[data-testid^="user-menu-button"]:visible').click();
    const signOutButton = page.locator('[data-testid="logout-button"]:visible');
    await signOutButton.click();
    await page.waitForURL('**/login');
  });

  test('rejects cross-origin request with forged Origin header with 403 Forbidden', async ({
    request,
  }) => {
    const response = await request.post('http://127.0.0.1:4001/auth/otp', {
      headers: {
        Origin: 'http://evil-attacker.com',
      },
      data: {
        phone: '+919876500003',
      },
    });

    expect(response.status()).toBe(403);
    const body = await response.json();
    expect(body.title).toBe('Forbidden');
    expect(body.detail).toContain('Cross-origin request rejected from Origin: "http://evil-attacker.com"');
  });
});
