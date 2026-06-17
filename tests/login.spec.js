// tests/login.spec.js
// ---------------------------------------------------------------------------
// Standard Playwright spec — no BDD, uses POM via custom fixtures.
//
// Run all:     npm test
// Smoke only:  npm run test:smoke
// ---------------------------------------------------------------------------

import { test, expect } from '../fixtures/index.js';
import { users, messages } from '../utils/testData.js';

test.describe('Login Page', () => {

  test.beforeEach(async ({ loginPage }) => {
    await loginPage.open();
  });

  // ── Happy path ─────────────────────────────────────────────────────────────

  test('logs in successfully with valid credentials', { tag: ['@smoke', '@regression'] }, async ({ loginPage, securePage }) => {
    await test.step('submit valid credentials', async () => {
      await loginPage.login(users.valid.username, users.valid.password);
    });

    await test.step('verify the secure area loaded', async () => {
      await securePage.isLoaded();
      expect(await securePage.getHeading()).toContain('Secure Area');
    });
  });

  test('shows a success flash message after login', { tag: ['@smoke', '@regression'] }, async ({ loginPage }) => {
    await test.step('login with valid credentials', async () => {
      await loginPage.login(users.valid.username, users.valid.password);
    });

    await test.step('verify success message', async () => {
      const flash = await loginPage.getFlashMessage();
      expect(flash).toContain(messages.loginSuccess);
    });
  });

  test('can log out after logging in', { tag: ['@regression'] }, async ({ loginPage, securePage }) => {
    await test.step('login', async () => {
      await loginPage.login(users.valid.username, users.valid.password);
      await securePage.isLoaded();
    });

    await test.step('logout', async () => {
      await securePage.logout();
    });

    await test.step('verify return to login form', async () => {
      await loginPage.isLoaded();
      expect(await loginPage.isVisible('#username')).toBe(true);
    });
  });

  // ── Sad paths ──────────────────────────────────────────────────────────────

  test('shows error message with invalid credentials', { tag: ['@regression'] }, async ({ loginPage }) => {
    await test.step('submit invalid credentials', async () => {
      await loginPage.login(users.invalid.username, users.invalid.password);
    });

    await test.step('verify error state', async () => {
      expect(await loginPage.isLoginFailed()).toBe(true);
      const flash = await loginPage.getFlashMessage();
      expect(flash).toContain(messages.loginFailure);
    });
  });

  test('shows error message with empty credentials', { tag: ['@regression'] }, async ({ loginPage }) => {
    await test.step('submit empty credentials', async () => {
      await loginPage.login(users.empty.username, users.empty.password);
    });

    await test.step('verify error state', async () => {
      expect(await loginPage.isLoginFailed()).toBe(true);
    });
  });

  test('does not navigate to secure area on failed login', { tag: ['@regression'] }, async ({ loginPage }) => {
    await test.step('attempt login with invalid credentials', async () => {
      await loginPage.login(users.invalid.username, users.invalid.password);
    });

    await test.step('verify URL and session state', async () => {
      expect(loginPage.page.url()).not.toContain('/secure');
      expect(await loginPage.isLoggedIn()).toBe(false);
    });
  });

  // ── UI state ───────────────────────────────────────────────────────────────

  test('displays username and password fields on load', { tag: ['@smoke'] }, async ({ loginPage }) => {
    await test.step('verify form fields are visible', async () => {
      expect(await loginPage.isVisible('#username')).toBe(true);
      expect(await loginPage.isVisible('#password')).toBe(true);
    });
  });
});
