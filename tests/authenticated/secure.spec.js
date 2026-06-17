// tests/authenticated/secure.spec.js
// ---------------------------------------------------------------------------
// Tests that run against a PRE-AUTHENTICATED browser context.
//
// Instead of logging in inside every test, these tests reuse the auth state
// saved by global-setup.js (playwright/.auth/user.json).
//
// The "authenticated" project in playwright.config.js applies that state file
// to every browser context before the test starts — so hitting /secure never
// redirects you to /login.
//
// BENEFIT: Tests that exercise post-login functionality don't waste time on
// the login flow. As suites grow, this saves minutes per run.
//
// Run this project:  npm run test:auth
// ---------------------------------------------------------------------------

import { test, expect } from '../../fixtures/index.js';

test.describe('Secure Area — pre-authenticated session', () => {

  // ── 1. Direct navigation ───────────────────────────────────────────────────
  // The big payoff: jump straight to a protected page without a login step.

  test('navigates directly to the secure area without logging in', { tag: ['@smoke'] }, async ({ securePage }) => {
    await test.step('navigate directly to /secure', async () => {
      await securePage.goto('/secure');
    });

    await test.step('verify the authenticated page loaded', async () => {
      await securePage.isLoaded();
      expect(await securePage.getHeading()).toContain('Secure Area');
    });
  });

  // ── 2. Content verification ─────────────────────────────────────────────────

  test('displays the expected secure-area sub-heading', { tag: ['@regression'] }, async ({ securePage }) => {
    await test.step('navigate to the secure area', async () => {
      await securePage.goto('/secure');
      await securePage.isLoaded();
    });

    await test.step('verify sub-heading is present and non-empty', async () => {
      const sub = await securePage.getSubHeading();
      expect(sub.length).toBeGreaterThan(0);
    });
  });

  // ── 3. Logout flow ─────────────────────────────────────────────────────────
  // Even in pre-authenticated sessions, the logout flow should still work.

  test('can log out from the pre-authenticated session', { tag: ['@regression'] }, async ({ securePage, loginPage }) => {
    await test.step('start on the secure area', async () => {
      await securePage.goto('/secure');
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
