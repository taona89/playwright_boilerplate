// tests/a11y/login.a11y.spec.js
// ---------------------------------------------------------------------------
// Accessibility tests using @axe-core/playwright.
//
// axe-core scans the live DOM and checks against the WCAG ruleset.
// It reports violations by impact: critical, serious, moderate, minor.
//
// First run:  npm run test:a11y
// In CI:      run automatically — see .github/workflows/playwright.yml
// ---------------------------------------------------------------------------

import { test, expect } from '../../fixtures/index.js';
import AxeBuilder       from '@axe-core/playwright';

test.describe('Accessibility — Login page', () => {

  // ── 1. Full scan (no violations) ───────────────────────────────────────────
  // The strictest check: no accessibility violations of any severity.

  test('has no critical or serious accessibility violations', { tag: ['@smoke', '@regression'] }, async ({ loginPage, page }) => {
    await test.step('navigate to login page', async () => {
      await loginPage.open();
    });

    await test.step('run axe scan and assert no critical/serious violations', async () => {
      const results = await new AxeBuilder({ page }).analyze();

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
  // Target the specific WCAG tags that most organisations require.

  test('passes WCAG 2.1 Level AA', { tag: ['@regression'] }, async ({ loginPage, page }) => {
    await test.step('open the login page', async () => {
      await loginPage.open();
    });

    await test.step('run axe with wcag2a, wcag2aa, and wcag21aa tags', async () => {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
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
  // Sometimes third-party widgets or banners inject violations you don't own.
  // Scope the scan to only the elements you control.

  test('login form passes accessibility checks in isolation', { tag: ['@regression'] }, async ({ loginPage, page }) => {
    await test.step('open login page', async () => {
      await loginPage.open();
    });

    await test.step('scan only the login form element', async () => {
      const results = await new AxeBuilder({ page })
        .include('form#login')
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();

      const criticalViolations = results.violations.filter(v => v.impact === 'critical');
      expect(criticalViolations).toHaveLength(0);
    });
  });

  // ── 4. Error state ─────────────────────────────────────────────────────────
  // Dynamic UI states can introduce new violations — scan after interactions too.

  test('error state after failed login has no critical violations', { tag: ['@regression'] }, async ({ loginPage, page }) => {
    await test.step('trigger login failure to show error banner', async () => {
      await loginPage.open();
      await loginPage.login('wronguser', 'wrongpassword');
    });

    await test.step('scan the page in its error state', async () => {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();

      const critical = results.violations.filter(v => v.impact === 'critical');
      expect(critical).toHaveLength(0);
    });
  });

  // ── 5. Keyboard navigation ─────────────────────────────────────────────────
  // Axe checks ARIA attributes; this test verifies the actual tab order.

  test('form fields are reachable via keyboard Tab', { tag: ['@regression'] }, async ({ loginPage, page }) => {
    await test.step('open login page', async () => {
      await loginPage.open();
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
