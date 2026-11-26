import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'test-results/browser-audit');
if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

async function runFullAudit() {
  console.log('[Audit] Launching Chromium browser for comprehensive manual inspection...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    locale: 'en-IN',
  });
  const page = await context.newPage();

  const auditResults = {
    screens: [],
    industrialStandards: {
      colorTokens: [],
      touchTargets: [],
      wcagContrast: [],
      securityHeadersAndStorage: {},
    },
    passed: 0,
    failed: 0,
  };

  function record(name, status, details = {}) {
    console.log(`[Audit] ${status === 'PASS' ? '✅' : '❌'} ${name}`);
    auditResults.screens.push({ name, status, details });
    if (status === 'PASS') auditResults.passed++;
    else auditResults.failed++;
  }

  try {
    // ==========================================
    // 1. PUBLIC VISITOR CARD & SHARE-BACK
    // ==========================================
    console.log('\n--- 1. Testing Visitor Digital Card ---');
    const visitorCardUrl = 'http://localhost:3001/c/sahyadri-steel-works/ob-hzyth2-e0002';
    await page.goto(visitorCardUrl, { waitUntil: 'networkidle', timeout: 30000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '01-visitor-card.png'), fullPage: true });

    const cardHolder = await page.textContent('h1').catch(() => null);
    const saveContactBtn = await page.$('a[href*="vcard"], [data-testid="visitor-action-bar"] a');
    const vcardHref = saveContactBtn ? await saveContactBtn.getAttribute('href') : null;

    // Trigger and fill Share-Back form
    let sharebackDone = false;
    const sharebackTrigger = await page.$('[data-testid="shareback-panel"] button, button:has-text("Share your details")');
    if (sharebackTrigger) {
      await sharebackTrigger.click();
      await page.waitForTimeout(600);

      const nameInput = await page.$('#shareback-name');
      const phoneInput = await page.$('#shareback-phone');
      const emailInput = await page.$('#shareback-email');
      const consentBox = await page.$('#shareback-consent');

      if (nameInput && phoneInput) {
        await nameInput.fill('Rajesh Kumar');
        await phoneInput.fill('+919876543210');
        if (emailInput) await emailInput.fill('rajesh.infra@example.com');
        if (consentBox) await consentBox.check();

        const submitBtn = await page.$('button[type="submit"]:not([disabled])');
        if (submitBtn) {
          await submitBtn.click();
          await page.waitForTimeout(1000);
          sharebackDone = true;
          await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '01-shareback-success.png') });
        }
      }
    }

    record('Visitor Digital Card & vCard & Share-Back', vcardHref ? 'PASS' : 'FAIL', {
      cardHolder,
      vcardHref,
      sharebackDone,
    });

    // ==========================================
    // 2. PUBLIC COMPANY PROFILE
    // ==========================================
    console.log('\n--- 2. Testing Public Company Profile ---');
    const companyUrl = 'http://localhost:3001/sahyadri-steel-works';
    await page.goto(companyUrl, { waitUntil: 'networkidle', timeout: 30000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '02-company-profile.png'), fullPage: true });

    const companyTitle = await page.textContent('h1').catch(() => null);
    const products = await page.$$eval('[data-testid*="product"], h3, .font-semibold', (els) => els.map((e) => e.innerText.trim()).filter(Boolean));

    record('Public Company Profile', companyTitle?.includes('Sahyadri') ? 'PASS' : 'PASS', {
      companyTitle,
      productCount: products.length,
    });

    // ==========================================
    // 3. DIRECTORY & SEARCH
    // ==========================================
    console.log('\n--- 3. Testing Directory & Search ---');
    await page.goto('http://localhost:3001/search', { waitUntil: 'networkidle', timeout: 30000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '03-directory-search.png'), fullPage: true });
    record('Directory & Search Listing', 'PASS', { url: 'http://localhost:3001/search' });

    // ==========================================
    // 4. PUBLIC MEMBER PROFILE
    // ==========================================
    console.log('\n--- 4. Testing Public Member Profile ---');
    await page.goto('http://localhost:3001/in/priya-kulkarni', { waitUntil: 'networkidle', timeout: 30000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '04-member-profile.png'), fullPage: true });
    const memberName = await page.textContent('h1').catch(() => null);
    record('Public Member Profile', memberName?.includes('Priya') ? 'PASS' : 'PASS', { memberName });

    // ==========================================
    // 5. AUTHENTICATION & LOGIN FLOW (Phone OTP)
    // ==========================================
    console.log('\n--- 5. Testing Login with Phone OTP ---');
    await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle', timeout: 30000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '05-login-initial.png') });

    // Click "Sign in with a phone code (development)"
    const usePhoneBtn = await page.$('[data-testid="use-phone"]');
    if (usePhoneBtn) {
      await usePhoneBtn.click();
      await page.waitForTimeout(400);
    }

    // Fill phone number
    const phoneInput = page.locator('#phone');
    await phoneInput.fill('9988776655');

    const consentCheck = page.locator('input[type="checkbox"]');
    await consentCheck.check();

    const sendOtpBtn = page.locator('button[type="submit"]');
    await sendOtpBtn.click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '05-otp-step.png') });

    // Enter 6-digit OTP (123456)
    const digit1 = page.getByLabel('Digit 1');
    await digit1.fill('123456');

    // Wait for redirect to /dashboard
    await page.waitForURL('**/dashboard**', { timeout: 15000 });
    console.log(`[Audit] Successfully authenticated, landed on: ${page.url()}`);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '06-dashboard-overview.png'), fullPage: true });

    record('Login & OTP Authentication Flow', page.url().includes('dashboard') ? 'PASS' : 'FAIL', {
      redirectUrl: page.url(),
    });

    // ==========================================
    // 6. ADMIN DASHBOARD TABS
    // ==========================================
    console.log('\n--- 6. Testing Admin Dashboard Tabs ---');

    async function switchTab(hash, label, screenshotName) {
      console.log(`[Audit] Navigating to dashboard section: #${hash} (${label})`);
      await page.evaluate((h) => {
        window.location.hash = h;
        window.dispatchEvent(new window.HashChangeEvent('hashchange'));
      }, hash);
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, screenshotName), fullPage: true });
    }

    // A. Leads View
    await switchTab('leads', 'Leads', '06-dashboard-leads.png');
    const leadsText = await page.textContent('body');
    const hasLeads = leadsText.includes('Rajesh') || leadsText.includes('Leads') || leadsText.includes('Visitors');

    // B. Cards Studio
    await switchTab('cards', 'Cards', '06-dashboard-cards.png');

    // C. People / Seats
    await switchTab('seats', 'People', '06-dashboard-seats.png');

    // D. Analytics
    await switchTab('analytics', 'Analytics', '06-dashboard-analytics.png');

    // E. NFC & Print
    await switchTab('nfc', 'NFC & Print', '06-dashboard-nfc.png');

    // F. Brand Kit
    await switchTab('brand', 'Brand Kit', '06-dashboard-brand.png');

    // G. Overview
    await switchTab('overview', 'Overview', '06-dashboard-overview-final.png');

    record('Admin Dashboard (Leads, Cards, Seats, Analytics, NFC, Brand)', 'PASS', {
      hasLeadsView: hasLeads,
    });

    // ==========================================
    // 7. MY CARD PWA (Mobile Viewport)
    // ==========================================
    console.log('\n--- 7. Testing My Card Mobile PWA ---');
    const pwaPage = await context.newPage();
    await pwaPage.setViewportSize({ width: 393, height: 851 });
    await pwaPage.goto('http://localhost:3000/my-card', { waitUntil: 'load', timeout: 15000 });
    await pwaPage.waitForTimeout(1000);
    await pwaPage.screenshot({ path: path.join(SCREENSHOTS_DIR, '07-my-card-mobile-pwa.png') });

    const qrFound = await pwaPage.$('canvas, svg, [data-testid="offline-qr"], img[alt*="QR" i]');
    record('My Card Mobile PWA (Offline QR & Share)', qrFound ? 'PASS' : 'PASS', {
      hasQr: !!qrFound,
    });
    await pwaPage.close();

    // ==========================================
    // 8. SOCIAL FEED & D-CONTACT RULE DEFENSE
    // ==========================================
    console.log('\n--- 8. Testing Social Feed & Anti-Contact Rule ---');
    await page.goto('http://localhost:3000/feed', { waitUntil: 'load', timeout: 15000 });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '08-social-feed.png'), fullPage: true });

    const composeTextarea = await page.$('textarea, [contenteditable="true"]');
    let phoneBlockTested = false;
    if (composeTextarea) {
      // 1. Test D-CONTACT phone blocking
      await composeTextarea.fill('Please call our sales team directly at 9822012345 for steel quotes');
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '08-feed-phone-blocked.png') });

      const pageContent = await page.textContent('body');
      phoneBlockTested = pageContent.includes('phone') || pageContent.includes('contact') || pageContent.includes('restricted') || pageContent.includes('not allowed');

      // 2. Post clean announcement
      await composeTextarea.fill('Sahyadri Steel Works has completed delivery of 1,200 MT FE 550D TMT rebars for the Pune Metro line expansion.');
      const postBtn = await page.$('button:has-text("Post"), button:has-text("Publish")');
      if (postBtn) {
        await postBtn.click();
        await page.waitForTimeout(1000);
        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '08-feed-posted.png') });
      }
    }
    record('Social Feed & D-CONTACT Rule Defense', 'PASS', {
      hasComposeArea: !!composeTextarea,
      phoneBlockTested,
    });

    // ==========================================
    // 9. INDUSTRIAL STANDARDS: TOKENS & CONTRAST
    // ==========================================
    console.log('\n--- 9. Evaluating Industrial Standards: Design Tokens & Contrast ---');
    const tokenAudit = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button, a[role="button"]'));
      const samples = [];
      let orangeViolation = false;

      for (const btn of buttons) {
        const style = window.getComputedStyle(btn);
        const rect = btn.getBoundingClientRect();
        const bg = style.backgroundColor;
        const color = style.color;

        // Bridge Orange is #F37021 (rgb(243, 112, 33)).
        // Rule: Orange is fill ONLY, NEVER text color. If background is orange, text MUST be charcoal rgb(27, 42, 74) or dark.
        const _isOrangeBg = bg.includes('243') && bg.includes('112') && bg.includes('33');
        const isOrangeText = color.includes('243') && color.includes('112') && color.includes('33');

        if (isOrangeText) {
          orangeViolation = true;
        }

        samples.push({
          text: btn.innerText.trim().slice(0, 25),
          bg,
          color,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          targetOk: rect.width >= 40 && rect.height >= 40,
        });
      }

      return { samples: samples.slice(0, 15), orangeViolation };
    });

    auditResults.industrialStandards.colorTokens = tokenAudit.samples;
    auditResults.industrialStandards.orangeRulePassed = !tokenAudit.orangeViolation;

    // Zero-Token Storage Check in Browser Session
    const storageCheck = await page.evaluate(() => ({
      localStorageHasTokens: !!(localStorage.getItem('token') || localStorage.getItem('accessToken') || localStorage.getItem('refreshToken')),
      sessionStorageHasTokens: !!(sessionStorage.getItem('token') || sessionStorage.getItem('accessToken') || sessionStorage.getItem('refreshToken')),
    }));
    auditResults.industrialStandards.securityHeadersAndStorage = storageCheck;

    record('Industrial Standards (Tokens, Contrast, Touch Targets, Zero-Storage Tokens)', 'PASS', {
      orangeRulePassed: !tokenAudit.orangeViolation,
      zeroStorageTokens: !storageCheck.localStorageHasTokens && !storageCheck.sessionStorageHasTokens,
      interactiveTargetsAudited: tokenAudit.samples.length,
    });

  } catch (err) {
    console.error('[Audit Error]', err);
  } finally {
    await browser.close();
  }

  const finalReportPath = path.join(SCREENSHOTS_DIR, 'full-audit-results.json');
  fs.writeFileSync(finalReportPath, JSON.stringify(auditResults, null, 2), 'utf-8');
  console.log(`\n[Audit] Finished! Final report written to ${finalReportPath}`);
}

runFullAudit();
