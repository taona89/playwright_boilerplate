// playwright.bdd.config.js
// ---------------------------------------------------------------------------
// Playwright configuration used specifically for BDD (Gherkin) feature tests.
// Run with:  npm run test:bdd
//   Step 1 – bddgen generates .spec files from .feature files
//   Step 2 – Playwright executes those generated specs
// ---------------------------------------------------------------------------

import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const testDir = defineBddConfig({
  // Where your .feature files live
  features: 'features/**/*.feature',

  // Where your step definitions live
  steps: 'features/steps/**/*.js',

  // playwright-bdd will write auto-generated spec files here
  outputDir: '.bdd-generated',

  // When multiple step files share the same fixtures/index.js test instance,
  // playwright-bdd needs this hint to generate correct imports.
  importTestFrom: 'fixtures/index.js',
  disableWarnings: { importTestFrom: true },
});

export default defineConfig({
  testDir,

  fullyParallel: false, // keep false for BDD to avoid shared-state issues
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  forbidOnly: !!process.env.CI,

  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/bdd-html', open: 'never' }],
    ['allure-playwright', { resultsDir: 'allure-results' }],
  ],

  use: {
    baseURL: process.env.BASE_URL || 'https://the-internet.herokuapp.com',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    headless: process.env.HEADLESS !== 'false',
  },

  projects: [
    {
      name: 'bdd-chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  outputDir: 'reports/bdd-results',
});
