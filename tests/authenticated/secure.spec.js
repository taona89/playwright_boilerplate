// tests/authenticated/secure.spec.js
// ---------------------------------------------------------------------------
// Tests for the authenticated secure area.
//
// Strategy: attempt to reuse the auth state saved by global-setup.js
// (playwright/.auth/user.json). If the server-side session has expired
// (common on Heroku's ephemeral dynos), the beforeEach falls back to a
// fresh login so tests never fail purely due to session expiry.
//
// Run this project:  npm run test:auth
// ---------------------------------------------------------------------------

import { test, expect } from '../../fixtures/index.js';
import { users } from '../../utils/testData.js';

test.describe('Secure Area — authenticated session', () => {

  test.beforeEach(async ({ page, loginPage }) => {
    await page.goto('/secure');
    // If the server rejected the stored session, we land on /login — log in fresh.
    if (page.url().includes('/login')) {
      await loginPage.login(users.valid.username, users.valid.password);
    }
  });

  // ── 1. Direct navigation ────────────────────────────────────────────────────

  test('navigates directly to the secure area without logging in', { tag: ['@smoke'] }, async ({ securePage }) => {
    await test.step('verify the authenticated page loaded', async () => {
      await securePage.isLoaded();
      expect(await securePage.getHeading()).toContain('Secure Area');
    });
  });

  // ── 2. Content verification ─────────────────────────────────────────────────

  test('displays the expected secure-area sub-heading', { tag: ['@regression'] }, async ({ securePage }) => {
    await test.step('verify sub-heading is present and non-empty', async () => {
      await securePage.isLoaded();
      const sub = await securePage.getSubHeading();
      expect(sub.length).toBeGreaterThan(0);
    });
  });

  // ── 3. Logout flow ──────────────────────────────────────────────────────────

  test('can log out from the authenticated session', { tag: ['@regression'] }, async ({ securePage, loginPage }) => {
    await test.step('verify on the secure area', async () => {
      await securePage.isLoaded();
    });

    await test.step('click logout', async () => {
      await securePage.logout();
    });

    await test.step('arrive back at the login form', async () => {
      await loginPage.isLoaded();
    });
  });
});
