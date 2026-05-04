// tests/login.spec.js
// ---------------------------------------------------------------------------
// Standard Playwright spec — no BDD, uses POM via custom fixtures.
//
// Run:  npm test
// ---------------------------------------------------------------------------

import { test, expect } from '../fixtures/index.js';

// ── Shared test data ────────────────────────────────────────────────────────
const VALID_USER     = { username: 'tomsmith', password: 'SuperSecretPassword!' };
const INVALID_USER   = { username: 'wronguser', password: 'wrongpass' };
const EMPTY_USER     = { username: '', password: '' };

// ── Test suite ──────────────────────────────────────────────────────────────
test.describe('Login Page', () => {

  // Navigate to login before every test in this describe block
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.open();
  });

  // ── Happy path ─────────────────────────────────────────────────────────────

  test('should log in successfully with valid credentials', async ({ loginPage, securePage }) => {
    await loginPage.login(VALID_USER.username, VALID_USER.password);

    // Assert we reached the secure area
    await securePage.isLoaded();
    expect(await securePage.getHeading()).toContain('Secure Area');
  });

  test('should show success flash message after login', async ({ loginPage }) => {
    await loginPage.login(VALID_USER.username, VALID_USER.password);

    const flash = await loginPage.getFlashMessage();
    expect(flash).toContain('You logged into a secure area!');
  });

  test('should be able to log out after logging in', async ({ loginPage, securePage }) => {
    await loginPage.login(VALID_USER.username, VALID_USER.password);
    await securePage.isLoaded();
    await securePage.logout();

    // After logout the login form should be back
    await loginPage.isLoaded();
    expect(await loginPage.isVisible('#username')).toBe(true);
  });

  // ── Sad paths ──────────────────────────────────────────────────────────────

  test('should show error message with invalid credentials', async ({ loginPage }) => {
    await loginPage.login(INVALID_USER.username, INVALID_USER.password);

    expect(await loginPage.isLoginFailed()).toBe(true);
    const flash = await loginPage.getFlashMessage();
    expect(flash).toContain('Your username is invalid!');
  });

  test('should show error message with empty credentials', async ({ loginPage }) => {
    await loginPage.login(EMPTY_USER.username, EMPTY_USER.password);

    expect(await loginPage.isLoginFailed()).toBe(true);
  });

  test('should not navigate to secure area on failed login', async ({ loginPage }) => {
    await loginPage.login(INVALID_USER.username, INVALID_USER.password);

    expect(loginPage.page.url()).not.toContain('/secure');
    expect(await loginPage.isLoggedIn()).toBe(false);
  });

  // ── UI state ───────────────────────────────────────────────────────────────

  test('should display username and password fields on load', async ({ loginPage }) => {
    expect(await loginPage.isVisible('#username')).toBe(true);
    expect(await loginPage.isVisible('#password')).toBe(true);
  });
});
