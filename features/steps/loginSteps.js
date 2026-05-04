// features/steps/loginSteps.js
// ---------------------------------------------------------------------------
// Step definitions for login.feature
//
// playwright-bdd injects Playwright fixtures (including our custom ones)
// directly into step functions.  Import `createBdd` and pass your custom
// `test` object so the steps receive `loginPage` and `securePage`.
// ---------------------------------------------------------------------------

import { createBdd } from 'playwright-bdd';
import { test }       from '../../fixtures/index.js';

// `createBdd(test)` returns Given/When/Then helpers that are
// aware of your custom fixtures — including loginPage and securePage.
const { Given, When, Then } = createBdd(test);

// ── Given ──────────────────────────────────────────────────────────────────

Given('I am on the login page', async ({ loginPage }) => {
  await loginPage.open();
});

// ── When ───────────────────────────────────────────────────────────────────

When('I enter username {string}', async ({ loginPage }, username) => {
  await loginPage.enterUsername(username);
});

When('I enter password {string}', async ({ loginPage }, password) => {
  await loginPage.enterPassword(password);
});

When('I click the login button', async ({ loginPage }) => {
  await loginPage.submit();
});

// Compound step — convenience for feature readability
When('I login with username {string} and password {string}', async ({ loginPage }, username, password) => {
  await loginPage.login(username, password);
});

When('I click the logout link', async ({ securePage }) => {
  await securePage.logout();
});

// ── Then ───────────────────────────────────────────────────────────────────

Then('I should be on the secure area page', async ({ securePage }) => {
  await securePage.isLoaded();
});

Then('I should see the heading {string}', async ({ securePage }, expectedHeading) => {
  const heading = await securePage.getHeading();
  if (!heading.includes(expectedHeading)) {
    throw new Error(`Expected heading to contain "${expectedHeading}" but got "${heading}"`);
  }
});

Then('I should see a success flash message containing {string}', async ({ loginPage }, expectedText) => {
  const msg = await loginPage.getFlashMessage();
  if (!msg.includes(expectedText)) {
    throw new Error(`Expected flash message to contain "${expectedText}" but got "${msg}"`);
  }
});

Then('I should see an error flash message', async ({ loginPage }) => {
  const failed = await loginPage.isLoginFailed();
  if (!failed) {
    throw new Error('Expected an error flash message but none was found');
  }
});

Then('the URL should not contain {string}', async ({ loginPage }, fragment) => {
  const url = loginPage.page.url();
  if (url.includes(fragment)) {
    throw new Error(`Expected URL to NOT contain "${fragment}" but got: ${url}`);
  }
});

Then('I should be on the login page', async ({ loginPage }) => {
  await loginPage.isLoaded();
});

Then('the username field should be visible', async ({ loginPage }) => {
  const visible = await loginPage.isVisible('#username');
  if (!visible) throw new Error('Username field is not visible');
});

Then('the password field should be visible', async ({ loginPage }) => {
  const visible = await loginPage.isVisible('#password');
  if (!visible) throw new Error('Password field is not visible');
});

Then('the submit button should be visible', async ({ loginPage }) => {
  const visible = await loginPage.isVisible('button[type="submit"]');
  if (!visible) throw new Error('Submit button is not visible');
});
