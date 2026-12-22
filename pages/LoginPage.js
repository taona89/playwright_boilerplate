// pages/LoginPage.js
// ---------------------------------------------------------------------------
// LoginPage — Page Object for https://the-internet.herokuapp.com/login
//
// Demonstrates:
//   • Inheriting from BasePage
//   • Defining selectors as class-level constants (easy to update)
//   • Exposing high-level action methods (login, getErrorMessage, etc.)
//   • Implementing isLoaded() so tests can verify navigation success
// ---------------------------------------------------------------------------

import { BasePage } from './BasePage.js';

export class LoginPage extends BasePage {
  // ── Selectors ──────────────────────────────────────────────────────────────
  // Centralise all CSS / XPath / role selectors here.
  // When the DOM changes, you update ONE place, not dozens of test files.

  #usernameInput = '#username';
  #passwordInput = '#password';
  #submitButton  = 'button[type="submit"]';
  #flashMessage  = '#flash';
  #successAlert  = '#flash.success';
  #errorAlert    = '#flash.error';
  #logoutButton  = 'a[href="/logout"]';

  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    super(page);
  }

  // ── Navigation ─────────────────────────────────────────────────────────────

  /** Navigate directly to the login page. */
  async open() {
    await this.goto('/login');
    await this.isLoaded();
  }

  /** Assert that the login form is visible — fulfils the BasePage contract. */
  async isLoaded() {
    await this.waitForVisible(this.#usernameInput);
    await this.waitForVisible(this.#passwordInput);
  }

  // ── Actions ────────────────────────────────────────────────────────────────

  /**
   * Fill username field.
   * @param {string} username
   */
  async enterUsername(username) {
    await this.clearAndFill(this.#usernameInput, username);
  }

  /**
   * Fill password field.
   * @param {string} password
   */
  async enterPassword(password) {
    await this.clearAndFill(this.#passwordInput, password);
  }

  /** Click the login submit button. */
  async submit() {
    await this.page.locator(this.#submitButton).click();
    await this.waitForPageLoad();
  }

  /**
   * Full login flow in one call.
   * @param {string} username
   * @param {string} password
   */
  async login(username, password) {
    await this.enterUsername(username);
    await this.enterPassword(password);
    await this.submit();
  }

  // ── Queries ────────────────────────────────────────────────────────────────

  /** Return the text of the flash message banner, without its close button. */
  async getFlashMessage() {
    await this.waitForVisible(this.#flashMessage);
    return (await this.getText(this.#flashMessage)).replace(/\s*×$/, '');
  }

  /** True if the green success banner is present. */
  async isLoginSuccessful() {
    return this.isVisible(this.#successAlert);
  }

  /** True if the red error banner is present. */
  async isLoginFailed() {
    return this.isVisible(this.#errorAlert);
  }

  /** True if the Logout link is visible — indicates an authenticated session. */
  async isLoggedIn() {
    return this.isVisible(this.#logoutButton);
  }

  /** Click the logout link. */
  async logout() {
    await this.page.locator(this.#logoutButton).click();
    await this.waitForPageLoad();
  }
}
