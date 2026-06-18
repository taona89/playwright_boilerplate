// tests/a11y/login.a11y.spec.js
import { test, expect } from '../../fixtures/index.js';
import AxeBuilder       from '@axe-core/playwright';

// color-contrast is a known violation in the-internet.herokuapp.com's own CSS.
// It is not in code we own or control, so it is excluded from all scans here.
const EXCLUDED_RULES = ['color-contrast'];

test.describe('Accessibility — Login page', () => {

  // ── 1. Full scan ───────────────────────────────────────────────────────────

  test('has no critical or serious accessibility violations', { tag: ['@smoke', '@regression'] }, async ({ loginPage, page }) => {
    await test.step('navigate to login page', async () => {
      await loginPage.open();
    });

    await test.step('run axe scan and assert no critical/serious violations', async () => {
      const results = await new AxeBuilder({ page })
        .disableRules(EXCLUDED_RULES)
        .analyze();

      const blockers = results.violations.filter(
        v => v.impact === 'critical' || v.impact === 'serious'
      );

      if (blockers.length > 0) {
        const summary = blockers
          .map(v => `  [${v.impact}] ${v.id}: ${v.description} (${v.nodes.length} node(s))`)
          .join('\n');
        throw new Error(`Accessibility blockers found:\n${summary}`);
      }

      expect(blockers).toHaveLength(0);
    });
  });

  // ── 2. WCAG 2.1 AA conformance ─────────────────────────────────────────────

  test('passes WCAG 2.1 Level AA', { tag: ['@regression'] }, async ({ loginPage, page }) => {
    await test.step('open the login page', async () => {
      await loginPage.open();
    });

    await test.step('run axe with wcag2a, wcag2aa, and wcag21aa tags', async () => {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .disableRules(EXCLUDED_RULES)
        .analyze();

      if (results.violations.length > 0) {
        const report = results.violations
          .map(v => `  [${v.impact}] ${v.id}: ${v.description}\n    ${v.helpUrl}`)
          .join('\n');
        throw new Error(`WCAG 2.1 AA violations:\n${report}`);
      }
    });
  });

  // ── 3. Scoped scan (form only) ─────────────────────────────────────────────

  test('login form passes accessibility checks in isolation', { tag: ['@regression'] }, async ({ loginPage, page }) => {
    await test.step('open login page', async () => {
      await loginPage.open();
    });

    await test.step('scan only the login form element', async () => {
      const results = await new AxeBuilder({ page })
        .include('form#login')
        .withTags(['wcag2a', 'wcag2aa'])
        .disableRules(EXCLUDED_RULES)
        .analyze();

      const criticalViolations = results.violations.filter(v => v.impact === 'critical');
      expect(criticalViolations).toHaveLength(0);
    });
  });

  // ── 4. Error state ─────────────────────────────────────────────────────────

  test('error state after failed login has no critical violations', { tag: ['@regression'] }, async ({ loginPage, page }) => {
    await test.step('trigger login failure to show error banner', async () => {
      await loginPage.open();
      await loginPage.login('wronguser', 'wrongpassword');
    });

    await test.step('scan the page in its error state', async () => {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .disableRules(EXCLUDED_RULES)
        .analyze();

      const critical = results.violations.filter(v => v.impact === 'critical');
      expect(critical).toHaveLength(0);
    });
  });

  // ── 5. Keyboard navigation ─────────────────────────────────────────────────
  // Click body first so headless Chromium gives the page keyboard focus,
  // then verify Tab moves through the form fields in the correct order.

  test('form fields are reachable via keyboard Tab', { tag: ['@regression'] }, async ({ loginPage, page }) => {
    await test.step('open login page', async () => {
      await loginPage.open();
    });

    await test.step('establish keyboard focus on the document', async () => {
      await page.locator('body').click();
    });

    await test.step('tab into the username field', async () => {
      await page.keyboard.press('Tab');
      await expect(page.locator('#username')).toBeFocused();
    });

    await test.step('tab into the password field', async () => {
      await page.keyboard.press('Tab');
      await expect(page.locator('#password')).toBeFocused();
    });

    await test.step('tab onto the submit button', async () => {
      await page.keyboard.press('Tab');
      await expect(page.locator('button[type="submit"]')).toBeFocused();
    });
  });
});
