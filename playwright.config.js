// playwright.config.js
// ---------------------------------------------------------------------------
// Main Playwright configuration — used for standard POM-style spec files.
// BDD tests have their own config: playwright.bdd.config.js
// ---------------------------------------------------------------------------

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  // ── Where Playwright looks for tests ──────────────────────────────────────
  testDir: './tests',

  // ── Parallelism ───────────────────────────────────────────────────────────
  // Run files in parallel; disable inside each file so POM state is stable.
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,

  // ── Retry strategy ────────────────────────────────────────────────────────
  retries: process.env.CI ? 2 : 0,

  // ── Global test timeout ───────────────────────────────────────────────────
  timeout: 30_000,
  expect: {
    timeout: 5_000,
    toHaveScreenshot: {
      // Allow up to 100 pixels to differ (handles minor anti-aliasing variance)
      maxDiffPixels: 100,
      // Freeze CSS animations / transitions before capturing
      animations: 'disabled',
    },
  },

  // ── Snapshot storage ──────────────────────────────────────────────────────
  // All baselines live in one predictable top-level directory.
  // Sub-dirs are created per test file automatically.
  snapshotDir: 'snapshots',

  // ── Fail-fast on CI ───────────────────────────────────────────────────────
  forbidOnly: !!process.env.CI,

  // ── Reporters ─────────────────────────────────────────────────────────────
  reporter: [
    ['list'],                              // console output
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['json', { outputFile: 'reports/results.json' }],
    ['allure-playwright', { outputFolder: 'allure-results', detail: true, suiteTitle: true }],
  ],

  // ── Shared settings for every test ────────────────────────────────────────
  use: {
    // Base URL — override with BASE_URL env var or update here
    baseURL: process.env.BASE_URL || 'https://the-internet.herokuapp.com',

    // Always collect traces on retry so you have evidence for failures
    trace: 'on-first-retry',

    // Screenshot on failure
    screenshot: 'only-on-failure',

    // Video on retry
    video: 'on-first-retry',

    // Headless by default; set HEADLESS=false to watch locally
    headless: process.env.HEADLESS !== 'false',
  },

  // ── Browser matrix ────────────────────────────────────────────────────────
  projects: [
    // ── Functional projects (skip visual tests) ──────────────────────────
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: '**/visual/**',
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testIgnore: '**/visual/**',
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      testIgnore: '**/visual/**',
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
      testIgnore: '**/visual/**',
    },

    // ── Visual regression (Chromium only — baselines are OS+browser specific)
    {
      name: 'visual-chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/visual/**/*.spec.js',
    },
  ],

  // ── Output folders ────────────────────────────────────────────────────────
  outputDir: 'reports/test-results',
});
