// tests/global-setup.js
// Runs ONCE before all tests when referenced in playwright.config.js globalSetup.
//
// Logs in as the test user and saves the browser storage state (cookies +
// localStorage) to playwright/.auth/user.json.  Tests in the "authenticated"
// project reuse this file so they can skip the login flow entirely — much
// faster than logging in inside every test.
//
// The saved file is gitignored.  It is re-created fresh on each CI run.

import { chromium } from '@playwright/test';
import { mkdirSync } from 'fs';

const BASE_URL = process.env.BASE_URL || 'https://the-internet.herokuapp.com';
const USERNAME = process.env.TEST_USERNAME || 'tomsmith';
const PASSWORD = process.env.TEST_PASSWORD || 'SuperSecretPassword!';
const AUTH_FILE = 'playwright/.auth/user.json';

export default async function globalSetup() {
  mkdirSync('playwright/.auth', { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({ baseURL: BASE_URL });
  const page    = await context.newPage();

  await page.goto('/login');
  await page.fill('#username', USERNAME);
  await page.fill('#password', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/secure', { timeout: 15_000 });
  await page.waitForLoadState('networkidle');

  await context.storageState({ path: AUTH_FILE });
  await browser.close();

  console.warn(`[globalSetup] Auth state saved to ${AUTH_FILE}`);
}
