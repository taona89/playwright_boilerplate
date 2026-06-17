// tests/visual/login.visual.spec.js
// ---------------------------------------------------------------------------
// Visual regression tests for the Login and Secure Area pages.
//
// First run  — baselines don't exist yet, tests FAIL and Playwright writes
//              the PNG files under snapshots/.  That is expected behaviour.
// Accept run — npm run test:visual:update  (rewrites baselines, commit them)
// Normal run — npm run test:visual         (compares against committed baselines)
// ---------------------------------------------------------------------------

import { test, expect }  from '../../fixtures/index.js';
import { users }          from '../../utils/testData.js';

test.describe('Visual regression — Login page', () => {

  // ── 1. Blank state ────────────────────────────────────────────────────────

  test('blank login page matches baseline', async ({ loginPage }) => {
    await loginPage.open();

    await loginPage.assertMatchesSnapshot('login-blank.png', {
      fullPage: true,
    });
  });

  // ── 2. Element-level snapshot ─────────────────────────────────────────────

  test('login form element matches baseline', async ({ loginPage, page }) => {
    await loginPage.open();

    await expect(page.locator('form#login')).toHaveScreenshot('login-form.png', {
      animations: 'disabled',
    });
  });

  // ── 3. Error state ────────────────────────────────────────────────────────

  test('login error state matches baseline', async ({ loginPage, page }) => {
    await loginPage.open();
    await loginPage.login('wronguser', 'wrongpassword');

    await page.locator('#flash').waitFor({ state: 'visible' });

    await loginPage.assertMatchesSnapshot('login-error.png', {
      fullPage: true,
    });
  });

  // ── 4. Mask example ───────────────────────────────────────────────────────
  // Mask dynamic regions (e.g. timestamps, ads) with a grey rectangle so
  // content changes inside them don't fail the pixel diff.

  test('login error state — flash message masked', async ({ loginPage, page }) => {
    await loginPage.open();
    await loginPage.login('wronguser', 'wrongpassword');
    await page.locator('#flash').waitFor({ state: 'visible' });

    await loginPage.assertMatchesSnapshot('login-error-masked.png', {
      fullPage: true,
      mask: [page.locator('#flash')],
    });
  });

  // ── 5. Authenticated state (Secure Area) ──────────────────────────────────

  test('secure area matches baseline after login', async ({ loginPage, securePage }) => {
    await loginPage.open();
    await loginPage.login(users.valid.username, users.valid.password);
    await securePage.isLoaded();

    await securePage.assertMatchesSnapshot('secure-area.png', {
      fullPage: true,
    });
  });
});
