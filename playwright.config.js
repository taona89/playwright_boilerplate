// playwright.config.js
// ---------------------------------------------------------------------------
// Main Playwright configuration — used for standard POM-style spec files.
// BDD tests have their own config: playwright.bdd.config.js
// ---------------------------------------------------------------------------

import { defineConfig, devices } from '@playwright/test';
import os from 'os';

export default defineConfig({
  // ── Where Playwright looks for tests ──────────────────────────────────────
  testDir: './tests',

  // ── Global setup — runs once before all tests ─────────────────────────────
  // Logs in and saves auth state to playwright/.auth/user.json so the
  // "authenticated" project can skip the login flow in every test.
  globalSetup: './tests/global-setup.js',

  // ── Parallelism ───────────────────────────────────────────────────────────
  fullyParallel: true,
  // On CI, use half the available CPUs (min 2) so workers scale with the runner.
  workers: process.env.CI ? Math.max(2, Math.floor(os.cpus().length / 2)) : undefined,

  // ── Retry strategy ────────────────────────────────────────────────────────
  retries: process.env.CI ? 2 : 0,

  // ── Global test timeout ───────────────────────────────────────────────────
  timeout: 30_000,
  expect: {
    timeout: 5_000,
    toHaveScreenshot: {
      maxDiffPixels: 100,
      animations: 'disabled',
    },
  },

  // ── Snapshot storage ──────────────────────────────────────────────────────
  snapshotDir: 'snapshots',

  // ── Fail-fast on CI ───────────────────────────────────────────────────────
  forbidOnly: !!process.env.CI,

  // ── Reporters ─────────────────────────────────────────────────────────────
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['json', { outputFile: 'reports/results.json' }],
    ['allure-playwright', { outputFolder: 'allure-results', detail: true, suiteTitle: true }],
  ],

  // ── Shared settings for every test ────────────────────────────────────────
  use: {
    baseURL: process.env.BASE_URL || 'https://the-internet.herokuapp.com',
    trace:      'on-first-retry',
    screenshot: 'only-on-failure',
    video:      'on-first-retry',
    headless:   process.env.HEADLESS !== 'false',
  },

  // ── Browser / project matrix ──────────────────────────────────────────────
  projects: [

    // ── Functional projects (unauthenticated) ────────────────────────────
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: ['**/visual/**', '**/a11y/**', '**/authenticated/**', '**/api/**'],
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testIgnore: ['**/visual/**', '**/a11y/**', '**/authenticated/**', '**/api/**'],
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      testIgnore: ['**/visual/**', '**/a11y/**', '**/authenticated/**', '**/api/**'],
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
      testIgnore: ['**/visual/**', '**/a11y/**', '**/authenticated/**', '**/api/**'],
    },

    // ── Authenticated project ────────────────────────────────────────────
    // Reuses the auth state saved by global-setup.js — no login flow needed.
    {
      name: 'authenticated',
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'playwright/.auth/user.json',
      },
      testMatch: '**/authenticated/**/*.spec.js',
    },

    // ── Accessibility project ────────────────────────────────────────────
    // Runs axe-core scans on Chromium (axe requires a real browser engine).
    {
      name: 'a11y-chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/a11y/**/*.spec.js',
    },

    // ── Visual regression ────────────────────────────────────────────────
    // Chromium only — baselines are OS + browser specific.
    {
      name: 'visual-chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/visual/**/*.spec.js',
    },

    // ── API tests ────────────────────────────────────────────────────────
    // Browserless — uses Playwright's request context only.
    {
      name: 'api',
      use: {
        baseURL: process.env.API_BASE_URL || 'https://reqres.in',
        extraHTTPHeaders: {
          Accept: 'application/json',
        },
      },
      testMatch: '**/api/**/*.spec.js',
      timeout: 10_000,
    },
  ],

  // ── Output folders ────────────────────────────────────────────────────────
  outputDir: 'reports/test-results',
});
