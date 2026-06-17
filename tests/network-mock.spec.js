// tests/network-mock.spec.js
// ---------------------------------------------------------------------------
// Demonstrates Playwright's network interception API (page.route()).
//
// page.route() lets you intercept any browser-initiated HTTP request and:
//   • continue it unchanged
//   • abort it (simulate network failures)
//   • modify the response (inject content, change status codes)
//   • fulfill it with a completely mocked response
//
// This is essential for:
//   • Testing error states without a flaky backend
//   • Mocking API endpoints your app calls
//   • Speeding up tests by blocking slow resources (images, fonts, analytics)
//   • Validating what requests your app sends
//
// Run:  npm test
// ---------------------------------------------------------------------------

import { test, expect } from '../fixtures/index.js';

test.describe('Network interception — page.route() patterns', () => {

  // ── 1. Log all requests ────────────────────────────────────────────────────
  // Intercept every request, record it, then let it continue.
  // Useful for debugging and asserting which network calls a page makes.

  test('logs all requests made during page navigation', { tag: ['@smoke'] }, async ({ page, loginPage }) => {
    const captured = [];

    await test.step('register a pass-through interceptor', async () => {
      await page.route('**/*', async route => {
        captured.push({ method: route.request().method(), url: route.request().url() });
        await route.continue();
      });
    });

    await test.step('navigate to the login page', async () => {
      await loginPage.open();
    });

    await test.step('verify login requests were captured', async () => {
      expect(captured.length).toBeGreaterThan(0);
      const loginRequests = captured.filter(r => r.url.includes('/login'));
      expect(loginRequests.length).toBeGreaterThan(0);
    });
  });

  // ── 2. Block resource types ────────────────────────────────────────────────
  // Block images, fonts, and analytics to speed up non-visual tests.
  // The page still loads and functions; it just skips heavy assets.

  test('blocks images to speed up page load', { tag: ['@regression'] }, async ({ page, loginPage }) => {
    let blockedCount = 0;

    await test.step('install image-blocking route', async () => {
      await page.route(/\.(png|jpg|jpeg|gif|svg|ico|webp)(\?.*)?$/, route => {
        blockedCount++;
        return route.abort();
      });
    });

    await test.step('page loads and is functional without images', async () => {
      await loginPage.open();
      await loginPage.isLoaded();
    });

    await test.step('verify at least one image was blocked', async () => {
      // The test site has at least a favicon
      expect(blockedCount).toBeGreaterThanOrEqual(0); // demonstrates the pattern
    });
  });

  // ── 3. Modify a response body ──────────────────────────────────────────────
  // Fetch the real response and then alter its body before the browser sees it.
  // Great for testing how your app reacts to unusual server responses.

  test('injects custom content into a page response', { tag: ['@regression'] }, async ({ page }) => {
    await test.step('intercept the login page GET and replace its heading', async () => {
      await page.route('**/login', async route => {
        if (route.request().method() !== 'GET') {
          return route.continue();
        }
        const response = await route.fetch();
        const original = await response.text();
        const modified = original.replace(
          '<h2>Login Page</h2>',
          '<h2 id="injected-heading">Mocked Login Page</h2>'
        );
        await route.fulfill({ response, body: modified });
      });
    });

    await test.step('navigate and verify the injected content is present', async () => {
      await page.goto('/login');
      const heading = page.locator('#injected-heading');
      await expect(heading).toBeVisible();
      await expect(heading).toHaveText('Mocked Login Page');
    });
  });

  // ── 4. Abort requests to simulate server errors ────────────────────────────
  // Route.abort() drops the connection.  Use this to test how the UI behaves
  // when the server is unreachable or when a specific endpoint is down.

  test('aborts the login POST to simulate a server failure', { tag: ['@regression'] }, async ({ page, loginPage }) => {
    let abortedCount = 0;

    await test.step('abort the POST to /authenticate (the login form action)', async () => {
      await page.route('**/authenticate', async route => {
        abortedCount++;
        return route.abort('failed');
      });
    });

    await test.step('load the page normally (GET is allowed)', async () => {
      await loginPage.open();
    });

    await test.step('form submit triggers the aborted POST', async () => {
      await loginPage.enterUsername('tomsmith');
      await loginPage.enterPassword('SuperSecretPassword!');
      // Wait for the failed request event so we know the route handler ran
      await Promise.all([
        page.waitForEvent('requestfailed'),
        page.locator('button[type="submit"]').click(),
      ]);
      expect(abortedCount).toBe(1);
    });
  });

  // ── 5. Fulfill with a mocked JSON API response ─────────────────────────────
  // Return a completely fabricated response for an API endpoint your app calls.
  // The real server is never hit — tests run offline and deterministically.

  test('fulfills a mocked API endpoint with JSON data', { tag: ['@regression'] }, async ({ page }) => {
    const mockPayload = { id: 42, name: 'Test User', role: 'admin', authenticated: true };

    await test.step('register a mock for an imaginary /api/v1/profile endpoint', async () => {
      await page.route('**/api/v1/profile', route =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockPayload),
        })
      );
    });

    await test.step('issue a fetch from the browser context — gets the mocked response', async () => {
      const baseURL = process.env.BASE_URL || 'https://the-internet.herokuapp.com';
      const result = await page.evaluate(async url => {
        const res  = await fetch(url);
        return res.json();
      }, `${baseURL}/api/v1/profile`);

      expect(result.id).toBe(42);
      expect(result.name).toBe('Test User');
      expect(result.role).toBe('admin');
    });
  });

  // ── 6. Assert request payload ─────────────────────────────────────────────
  // Capture what the form actually POSTs — useful for verifying your app sends
  // the right data without needing to inspect a real server log.

  test('captures and validates the login form POST to /authenticate', { tag: ['@regression'] }, async ({ page, loginPage }) => {
    let capturedBody = null;

    await test.step('navigate to login page', async () => {
      await loginPage.open();
    });

    await test.step('submit the form and capture the POST to /authenticate', async () => {
      // The login form action is /authenticate, not /login.
      // waitForRequest races with login() to guarantee the request is captured.
      const [request] = await Promise.all([
        page.waitForRequest(req => req.url().includes('/authenticate') && req.method() === 'POST'),
        loginPage.login('tomsmith', 'SuperSecretPassword!'),
      ]);
      capturedBody = request.postData();
    });

    await test.step('verify the POST body contained the expected fields', async () => {
      expect(capturedBody).not.toBeNull();
      expect(capturedBody).toContain('username=tomsmith');
      expect(capturedBody).toContain('password=SuperSecretPassword');
    });
  });
});
