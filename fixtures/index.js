// fixtures/index.js
// ---------------------------------------------------------------------------
// Custom Playwright fixtures
// ---------------------------------------------------------------------------
// Fixtures are the recommended way to provide Page Objects to tests without
// manually constructing them in every spec file.
//
// Usage in a spec file:
//
//   import { test } from '../fixtures/index.js';
//
//   test('login test', async ({ loginPage }) => {
//     await loginPage.open();
//   });
//
// playwright-bdd reads this file via the `steps` config so BDD step
// definitions get the same fixtures automatically.
// ---------------------------------------------------------------------------

import { test as base } from 'playwright-bdd';
import { LoginPage }      from '../pages/LoginPage.js';
import { SecurePage }     from '../pages/SecurePage.js';
import { CheckboxesPage } from '../pages/CheckboxesPage.js';
import { SelfHealer }     from '../utils/selfHealing.js';

export const test = base.extend({
  // ── Self-healing ─────────────────────────────────────────────────────────
  // Opt-in via SELF_HEALING_ENABLED=true in your .env.
  // When enabled: on any test failure this fixture runs a DOM analysis,
  // writes a report to reports/self-healing/, and attempts to auto-rewrite
  // the broken selector in your POM source files.
  //
  // Default (disabled): the fixture is wired in but does nothing, so there
  // is zero overhead and no risk of accidental source rewrites.
  selfHealer: [async ({ page }, use, testInfo) => {
    const healer = new SelfHealer(page);
    await use(healer);

    const failed = testInfo.status !== testInfo.expectedStatus;
    const enabled = process.env.SELF_HEALING_ENABLED === 'true';

    if (failed && enabled) {
      await healer.heal({ testName: testInfo.title, error: testInfo.error });
    }
  }, { auto: true }],

  // ── Page Object fixtures ──────────────────────────────────────────────────

  /** @type {import('../pages/LoginPage.js').LoginPage} */
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  /** @type {import('../pages/SecurePage.js').SecurePage} */
  securePage: async ({ page }, use) => {
    await use(new SecurePage(page));
  },

  /** @type {import('../pages/CheckboxesPage.js').CheckboxesPage} */
  checkboxesPage: async ({ page }, use) => {
    await use(new CheckboxesPage(page));
  },
});

// Re-export expect so test files only need one import
export { expect } from '@playwright/test';
