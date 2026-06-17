// tests/checkboxes.spec.js
// ---------------------------------------------------------------------------
// Standard Playwright spec for the Checkboxes page.
// Demonstrates a second POM, test.step() usage, and test tags.
//
// Run:  npm test
// Run smoke only:  npm run test:smoke
// ---------------------------------------------------------------------------

import { test, expect } from '../fixtures/index.js';

test.describe('Checkboxes Page', () => {
  test.beforeEach(async ({ checkboxesPage }) => {
    await checkboxesPage.open();
  });

  // ── Initial state ───────────────────────────────────────────────────────────

  test('loads with the correct default states', { tag: ['@smoke', '@regression'] }, async ({ checkboxesPage }) => {
    await test.step('verify page has two checkboxes', async () => {
      expect(await checkboxesPage.getTotalCount()).toBe(2);
    });

    await test.step('verify checkbox 1 is unchecked by default', async () => {
      expect(await checkboxesPage.isChecked(0)).toBe(false);
    });

    await test.step('verify checkbox 2 is checked by default', async () => {
      expect(await checkboxesPage.isChecked(1)).toBe(true);
    });

    await test.step('verify only one checkbox is checked', async () => {
      expect(await checkboxesPage.getCheckedCount()).toBe(1);
    });
  });

  // ── Checking ────────────────────────────────────────────────────────────────

  test('can check an unchecked checkbox', { tag: ['@regression'] }, async ({ checkboxesPage }) => {
    await test.step('check the first checkbox', async () => {
      await checkboxesPage.check(0);
    });

    await test.step('verify checkbox 1 is now checked', async () => {
      expect(await checkboxesPage.isChecked(0)).toBe(true);
    });

    await test.step('verify both checkboxes are now checked', async () => {
      expect(await checkboxesPage.getCheckedCount()).toBe(2);
    });
  });

  // ── Unchecking ──────────────────────────────────────────────────────────────

  test('can uncheck a checked checkbox', { tag: ['@regression'] }, async ({ checkboxesPage }) => {
    await test.step('uncheck the second checkbox', async () => {
      await checkboxesPage.uncheck(1);
    });

    await test.step('verify checkbox 2 is now unchecked', async () => {
      expect(await checkboxesPage.isChecked(1)).toBe(false);
    });

    await test.step('verify no checkboxes are checked', async () => {
      expect(await checkboxesPage.getCheckedCount()).toBe(0);
    });
  });

  // ── Toggle ──────────────────────────────────────────────────────────────────

  test('toggle reverses the current state', { tag: ['@regression'] }, async ({ checkboxesPage }) => {
    const initialState0 = await checkboxesPage.isChecked(0);
    const initialState1 = await checkboxesPage.isChecked(1);

    await test.step('toggle both checkboxes', async () => {
      await checkboxesPage.toggle(0);
      await checkboxesPage.toggle(1);
    });

    await test.step('verify states are reversed', async () => {
      expect(await checkboxesPage.isChecked(0)).toBe(!initialState0);
      expect(await checkboxesPage.isChecked(1)).toBe(!initialState1);
    });
  });

  // ── Idempotency ─────────────────────────────────────────────────────────────

  test('checking an already-checked checkbox does nothing', { tag: ['@regression'] }, async ({ checkboxesPage }) => {
    await test.step('call check() on checkbox 2 (already checked)', async () => {
      await checkboxesPage.check(1);
    });

    await test.step('state is unchanged', async () => {
      expect(await checkboxesPage.isChecked(1)).toBe(true);
    });
  });
});
