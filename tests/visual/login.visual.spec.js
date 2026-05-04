// tests/visual/login.visual.spec.js
// ---------------------------------------------------------------------------
// Visual regression tests for the Login and Secure Area pages.
//
// First run  — baselines don't exist yet, tests FAIL and Playwright writes
//              the PNG files under snapshots/.  That is expected behaviour.
// Accept run — npm run test:visual:update  (rewrites baselines, commit them)
// Normal run — npm run test:visual         (compares against committed baselines)
// ---------------------------------------------------------------------------

import { test, expect } from '../../fixtures/index.js';

const VALID = { username: 'tomsmith', password: 'SuperSecretPassword!' };

test.describe('Visual regression — Login page', () => {

  // ── 1. Blank state ────────────────────────────────────────────────────────
  // The simplest visual test: capture the page before any interaction.
  // `fullPage: true` scrolls and stitches the entire document, not just the
  // visible viewport — useful for pages taller than the browser window.

  test('blank login page matches baseline', async ({ loginPage }) => {
    await loginPage.open();

    await loginPage.assertMatchesSnapshot('login-blank.png', {
      fullPage: true,
    });
  });

  // ── 2. Element-level snapshot ─────────────────────────────────────────────
  // Scope the comparison to a single element (<form>).  Any layout change
  // outside the form — ads, footer text, banners — won't fail this test.
  // This is more resilient than a full-page diff for isolated components.

  test('login form element matches baseline', async ({ loginPage, page }) => {
    await loginPage.open();

    await expect(page.locator('form#login')).toHaveScreenshot('login-form.png', {
      animations: 'disabled',
    });
  });

  // ── 3. Error state ────────────────────────────────────────────────────────
  // After submitting wrong credentials the page shows a red flash banner.
  // We capture that error state as its own baseline so any unintended change
  // to the error UI (colour, wording, layout) is caught automatically.

  test('login error state matches baseline', async ({ loginPage, page }) => {
    await loginPage.open();
    await loginPage.login('wronguser', 'wrongpassword');

    // Ensure the flash banner has fully appeared before capturing
    await page.locator('#flash').waitFor({ state: 'visible' });

    await loginPage.assertMatchesSnapshot('login-error.png', {
      fullPage: true,
    });
  });

  // ── 4. Mask example ───────────────────────────────────────────────────────
  // If a region contains dynamic content (timestamps, ads, personalised text)
  // that legitimately changes between runs, mask it with a grey rectangle so
  // it's ignored during the pixel diff.
  //
  // Here the flash message text is stable, but this demonstrates the API for
  // cases where you need it.

  test('login error state — flash message masked', async ({ loginPage, page }) => {
    await loginPage.open();
    await loginPage.login('wronguser', 'wrongpassword');
    await page.locator('#flash').waitFor({ state: 'visible' });

    await loginPage.assertMatchesSnapshot('login-error-masked.png', {
      fullPage: true,
      // The flash div is greyed out in the diff — change in its content won't fail the test
      mask: [page.locator('#flash')],
    });
  });

  // ── 5. Authenticated state (Secure Area) ──────────────────────────────────
  // Run a full login flow and capture the post-login page.
  // Uses securePage POM — demonstrating that assertMatchesSnapshot works on
  // any class that extends BasePage.

  test('secure area matches baseline after login', async ({ loginPage, securePage }) => {
    await loginPage.open();
    await loginPage.login(VALID.username, VALID.password);
    await securePage.isLoaded();

    await securePage.assertMatchesSnapshot('secure-area.png', {
      fullPage: true,
    });
  });
});
