// pages/CheckboxesPage.js
// ---------------------------------------------------------------------------
// CheckboxesPage — Page Object for https://the-internet.herokuapp.com/checkboxes
//
// Demonstrates a second POM that is unrelated to authentication, showing how
// the boilerplate scales to cover multiple pages of an application.
//
// Default state on the site:
//   Checkbox 1 — unchecked
//   Checkbox 2 — checked
// ---------------------------------------------------------------------------

import { BasePage } from './BasePage.js';

export class CheckboxesPage extends BasePage {
  #container  = '#checkboxes';
  #checkboxes = '#checkboxes input[type="checkbox"]';

  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    super(page);
  }

  // ── Navigation ─────────────────────────────────────────────────────────────

  /** Navigate directly to the checkboxes page. */
  async open() {
    await this.goto('/checkboxes');
    await this.isLoaded();
  }

  /** Assert that the checkboxes container is visible. */
  async isLoaded() {
    await this.waitForVisible(this.#container);
  }

  // ── Queries ────────────────────────────────────────────────────────────────

  /**
   * Return true if the checkbox at the given 0-based index is checked.
   * @param {number} index  0 = first checkbox, 1 = second, etc.
   * @returns {Promise<boolean>}
   */
  async isChecked(index) {
    return this.page.locator(this.#checkboxes).nth(index).isChecked();
  }

  /**
   * Return how many checkboxes are currently checked.
   * @returns {Promise<number>}
   */
  async getCheckedCount() {
    return this.page.locator(`${this.#checkboxes}:checked`).count();
  }

  /**
   * Return the total number of checkboxes on the page.
   * @returns {Promise<number>}
   */
  async getTotalCount() {
    return this.page.locator(this.#checkboxes).count();
  }

  // ── Actions ────────────────────────────────────────────────────────────────

  /**
   * Ensure the checkbox at the given index is checked.
   * Idempotent — does nothing if already checked.
   * @param {number} index
   */
  async check(index) {
    const cb = this.page.locator(this.#checkboxes).nth(index);
    if (!(await cb.isChecked())) await cb.check();
  }

  /**
   * Ensure the checkbox at the given index is unchecked.
   * Idempotent — does nothing if already unchecked.
   * @param {number} index
   */
  async uncheck(index) {
    const cb = this.page.locator(this.#checkboxes).nth(index);
    if (await cb.isChecked()) await cb.uncheck();
  }

  /**
   * Toggle the checkbox at the given index.
   * @param {number} index
   */
  async toggle(index) {
    await this.page.locator(this.#checkboxes).nth(index).click();
  }
}
