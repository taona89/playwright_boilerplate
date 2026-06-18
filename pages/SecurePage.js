// pages/SecurePage.js
// ---------------------------------------------------------------------------
// SecurePage — Page Object for the authenticated area after login.
// Demonstrates a second POM extending BasePage.
// ---------------------------------------------------------------------------

import { BasePage } from './BasePage.js';

export class SecurePage extends BasePage {
  #heading    = '//*[normalize-space(text())="Secure Area"]';
  #subHeading = '.subheader';
  #logoutLink = 'a[href="/logout"]';

  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    super(page);
  }

  async isLoaded() {
    await this.waitForVisible(this.#logoutLink, 10_000);
  }

  /** Return the main heading text of the secure area. */
  async getHeading() {
    return this.getText(this.#heading);
  }

  /** Return the sub-heading (flavour text). */
  async getSubHeading() {
    return this.getText(this.#subHeading);
  }

  /** Log out and return to the login page. */
  async logout() {
    await this.page.locator(this.#logoutLink).click();
    await this.waitForPageLoad();
  }
}
