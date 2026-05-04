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
//     ...
//   });
//
// playwright-bdd reads this file via the `steps` config so BDD step
// definitions get the same fixtures automatically.
// ---------------------------------------------------------------------------

import { test as base } from '@playwright/test';
import { LoginPage }   from '../pages/LoginPage.js';
import { SecurePage }  from '../pages/SecurePage.js';
import { SelfHealer }  from '../utils/selfHealing.js';

/**
 * @typedef {Object} PageFixtures
 * @property {LoginPage}  loginPage
 * @property {SecurePage} securePage
 */

export const test = base.extend({
  // Fires after every test; runs self-healing analysis on failure.
  selfHealer: [async ({ page }, use, testInfo) => {
    const healer = new SelfHealer(page);
    await use(healer);
    if (testInfo.status !== testInfo.expectedStatus) {
      await healer.heal({ testName: testInfo.title, error: testInfo.error });
    }
  }, { auto: true }],

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  securePage: async ({ page }, use) => {
    await use(new SecurePage(page));
  },
});

// Re-export expect so test files only need one import
export { expect } from '@playwright/test';
