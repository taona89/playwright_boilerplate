// features/steps/checkboxesSteps.js
// Step definitions for checkboxes.feature

import { createBdd } from 'playwright-bdd';
import { test, expect } from '../../fixtures/index.js';

const { Given, When, Then } = createBdd(test);

Given('I am on the checkboxes page', async ({ checkboxesPage }) => {
  await checkboxesPage.open();
});

// Gherkin uses 1-based indexes; the POM uses 0-based
When('I check checkbox {int}', async ({ checkboxesPage }, num) => {
  await checkboxesPage.check(num - 1);
});

When('I uncheck checkbox {int}', async ({ checkboxesPage }, num) => {
  await checkboxesPage.uncheck(num - 1);
});

Then('checkbox {int} should be checked', async ({ checkboxesPage }, num) => {
  expect(await checkboxesPage.isChecked(num - 1)).toBe(true);
});

Then('checkbox {int} should be unchecked', async ({ checkboxesPage }, num) => {
  expect(await checkboxesPage.isChecked(num - 1)).toBe(false);
});
