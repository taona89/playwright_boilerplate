// pages/BasePage.js
// ---------------------------------------------------------------------------
// BasePage — the parent class that every Page Object extends.
//
// Responsibilities:
//   • Wrap Playwright's `page` instance so all POMs share the same API
//   • Provide helper methods used across multiple pages (wait, navigate, etc.)
//   • Enforce a consistent "isLoaded()" contract so tests can assert readiness
// ---------------------------------------------------------------------------

import { expect } from '@playwright/test';

export class BasePage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    /** @type {import('@playwright/test').Page} */
    this.page = page;
  }

  // ── Navigation ─────────────────────────────────────────────────────────────

  /**
   * Navigate to a path relative to baseURL.
   * @param {string} path  - e.g. '/login' or '/dashboard'
   */
  async goto(path = '/') {
    await this.page.goto(path);
  }

  /**
   * Wait for the page to reach a stable network state.
   */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
  }

  // ── Element helpers ────────────────────────────────────────────────────────

  /**
   * Get a locator.  Thin wrapper — keeps POM code concise.
   * @param {string} selector
   * @returns {import('@playwright/test').Locator}
   */
  locate(selector) {
    return this.page.locator(selector);
  }

  /**
   * Click an element and wait for navigation to settle.
   * @param {string} selector
   */
  async clickAndWait(selector) {
    await Promise.all([
      this.page.waitForLoadState('networkidle'),
      this.page.locator(selector).click(),
    ]);
  }

  /**
   * Fill a field and clear it first to avoid appending to existing text.
   * @param {string} selector
   * @param {string} value
   */
  async clearAndFill(selector, value) {
    const locator = this.page.locator(selector);
    await locator.clear();
    await locator.fill(value);
  }

  // ── Visibility / state ─────────────────────────────────────────────────────

  /**
   * Wait until a selector is visible (default 5 s).
   * @param {string} selector
   * @param {number} [timeout=5000]
   */
  async waitForVisible(selector, timeout = 5_000) {
    await this.page.locator(selector).waitFor({ state: 'visible', timeout });
  }

  /**
   * Return true if the selector is currently visible.
   * @param {string} selector
   * @returns {Promise<boolean>}
   */
  async isVisible(selector) {
    return this.page.locator(selector).isVisible();
  }

  /**
   * Return the trimmed text content of the first matching element.
   * @param {string} selector
   * @returns {Promise<string>}
   */
  async getText(selector) {
    return (await this.page.locator(selector).textContent()).trim();
  }

  // ── Screenshot helpers ─────────────────────────────────────────────────────

  /**
   * Take a named screenshot into reports/screenshots/.
   * @param {string} name  - filename without extension
   */
  async screenshot(name) {
    await this.page.screenshot({
      path: `reports/screenshots/${name}-${Date.now()}.png`,
      fullPage: true,
    });
  }

  /**
   * Assert the full page matches a stored visual baseline.
   * On first run, Playwright writes the baseline and fails — re-run with
   * `npm run test:visual:update` to accept and commit the baselines.
   *
   * @param {string} name     - baseline filename, e.g. 'login-blank.png'
   * @param {import('@playwright/test').PageScreenshotOptions & {
   *   mask?: import('@playwright/test').Locator[]
   * }} [options]
   */
  async assertMatchesSnapshot(name, options = {}) {
    await expect(this.page).toHaveScreenshot(name, {
      animations: 'disabled',
      ...options,
    });
  }

  // ── Contract ───────────────────────────────────────────────────────────────

  /**
   * Subclasses SHOULD override this to assert the page loaded correctly.
   * Called after navigation so tests can use `await loginPage.isLoaded()`.
   */
  async isLoaded() {
    throw new Error(`isLoaded() not implemented in ${this.constructor.name}`);
  }
}
