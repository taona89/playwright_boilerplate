# Playwright Advanced Features

## 1. Visual / Screenshot Comparison Testing
## 2. Performance Testing via Chrome DevTools Protocol (CDP)

---

## 1. Visual / Screenshot Comparison Testing

### What it is

Playwright has built-in visual regression testing. On the first run it captures a **baseline** screenshot. On every subsequent run it compares the new screenshot pixel-by-pixel against the baseline and fails the test if the difference exceeds your configured tolerance.

No third-party library is needed — it ships with `@playwright/test`.

---

### APIs

| API | Compares |
|-----|----------|
| `expect(page).toHaveScreenshot('name.png')` | Full viewport |
| `expect(locator).toHaveScreenshot('name.png')` | Single element |
| `expect(buffer).toMatchSnapshot('name.png')` | Raw `Buffer` from `page.screenshot()` |

---

### Where baselines are stored

Baselines live next to the spec file in a `__snapshots__` folder, namespaced by platform and browser:

```
tests/
  login.spec.js
  __snapshots__/
    login.spec.js-snapshots/
      login-page-chromium-win32.png
      login-page-firefox-linux.png
```

Snapshots are **OS and browser specific** by default because fonts and anti-aliasing differ across platforms. Commit the snapshots that match your CI environment (usually Linux).

---

### Creating baselines

The first time you run a visual test, Playwright will **fail** the test and write the baseline file. Use the `--update-snapshots` flag to create or overwrite baselines:

```bash
npx playwright test --update-snapshots
```

---

### Configuration

Global defaults go in `playwright.config.js`:

```js
// playwright.config.js
export default defineConfig({
  expect: {
    toHaveScreenshot: {
      maxDiffPixels: 100,          // absolute pixel count allowed to differ
      threshold: 0.2,              // per-pixel color difference tolerance (0–1)
      animations: 'disabled',      // freeze CSS animations before capture
    },
  },

  // Control where snapshots are stored
  snapshotDir: '.snapshots',

  // Fine-grained path template
  snapshotPathTemplate:
    '{snapshotDir}/{testFilePath}/{arg}-{projectName}-{platform}{ext}',
});
```

---

### All options (per-assertion)

```js
await expect(page).toHaveScreenshot('name.png', {
  // Tolerance
  threshold: 0.2,            // 0 = exact, 1 = ignore all color difference
  maxDiffPixels: 50,         // max total pixels that may differ
  maxDiffPixelRatio: 0.01,   // max ratio of differing pixels (0–1)

  // Capture area
  fullPage: true,            // capture full scrollable page, not just viewport
  clip: { x: 0, y: 0, width: 800, height: 600 },  // crop to rectangle

  // Dynamic content
  animations: 'disabled',    // 'disabled' | 'allow'
  mask: [page.locator('.timestamp'), page.locator('.ad')],  // grey-out regions

  // Rendering
  omitBackground: true,      // transparent PNG background (Chromium only)
  caret: 'hide',             // 'hide' | 'initial'

  // Timeout for the comparison itself
  timeout: 5000,
});
```

---

### Example spec

```js
// tests/visual.spec.js
import { test, expect } from '@playwright/test';

test.describe('Visual regression — Login page', () => {

  test('login page matches baseline', async ({ page }) => {
    await page.goto('/login');

    // Mask the dynamic flash message area so it doesn't cause false failures
    await expect(page).toHaveScreenshot('login-page.png', {
      fullPage: true,
      animations: 'disabled',
      mask: [page.locator('#flash')],
    });
  });

  test('login form element matches baseline', async ({ page }) => {
    await page.goto('/login');

    const form = page.locator('form#login');
    await expect(form).toHaveScreenshot('login-form.png', {
      threshold: 0.1,
    });
  });

  test('error state matches baseline', async ({ page }) => {
    await page.goto('/login');
    await page.fill('#username', 'wrong');
    await page.fill('#password', 'wrong');
    await page.click('button[type="submit"]');

    await expect(page).toHaveScreenshot('login-error.png', {
      animations: 'disabled',
    });
  });
});
```

---

### Integrating with POM

Add a helper to `BasePage.js` so any page object can take a named screenshot assertion:

```js
// pages/BasePage.js  (add this method)
async assertMatchesSnapshot(name, options = {}) {
  await expect(this.page).toHaveScreenshot(name, {
    animations: 'disabled',
    ...options,
  });
}
```

Usage in a test:

```js
test('login page visual', async ({ loginPage }) => {
  await loginPage.open();
  await loginPage.assertMatchesSnapshot('login-page.png');
});
```

---

### Running visual tests

```bash
# Create / update baselines
npx playwright test tests/visual.spec.js --update-snapshots

# Run comparison
npx playwright test tests/visual.spec.js

# Open the HTML report — it shows a diff image for failures
npx playwright show-report
```

---

### Tips and gotchas

| Issue | Solution |
|-------|----------|
| Tests fail on CI due to different fonts/OS | Generate baselines on CI (Linux), or use Docker locally |
| Animations cause flakiness | Always set `animations: 'disabled'` |
| Timestamps, ads, or carousels differ | Use `mask: [locator]` to grey them out |
| Minor anti-aliasing differences | Raise `threshold` to `0.2`–`0.3` or use `maxDiffPixels` |
| Baselines grow stale after UI changes | Re-run with `--update-snapshots` and commit the new files |

---

---

## 2. Performance Testing via Chrome DevTools Protocol (CDP)

### What it is

Playwright exposes Chrome DevTools Protocol (CDP) directly, giving you programmatic access to the same metrics and traces you'd see in the browser's DevTools **Performance** and **Network** panels. This is Chromium-only.

Three complementary approaches are available:

| Approach | What you get |
|----------|-------------|
| `page.metrics()` | Quick snapshot of V8/DOM counters |
| `CDPSession` + `Performance.getMetrics` | Continuous CDP metrics stream |
| `browser.startTracing()` / `stopTracing()` | Full Chrome trace (Timeline-level detail) |
| `page.evaluate()` + Web Vitals API | LCP, CLS, FCP, TTFB, INP from the browser |

---

### Approach 1 — `page.metrics()`

The simplest API. Returns a snapshot of runtime counters at the moment of the call.

```js
// tests/performance/metrics.spec.js
import { test, expect } from '@playwright/test';

test('page metrics after login', async ({ page }) => {
  await page.goto('/login');

  const before = await page.metrics();

  await page.fill('#username', 'tomsmith');
  await page.fill('#password', 'SuperSecretPassword!');
  await page.click('button[type="submit"]');
  await page.waitForURL('/secure');

  const after = await page.metrics();

  const heapGrowthMB = (after.JSHeapUsedSize - before.JSHeapUsedSize) / 1024 / 1024;
  const scriptDuration = after.ScriptDuration - before.ScriptDuration;
  const layoutDuration = after.LayoutDuration - before.LayoutDuration;

  console.log(`Heap growth:      ${heapGrowthMB.toFixed(2)} MB`);
  console.log(`Script duration:  ${(scriptDuration * 1000).toFixed(1)} ms`);
  console.log(`Layout duration:  ${(layoutDuration * 1000).toFixed(1)} ms`);

  // Assert heap growth stays reasonable
  expect(heapGrowthMB).toBeLessThan(5);
});
```

#### All metrics returned by `page.metrics()`

| Metric | Description |
|--------|-------------|
| `Timestamp` | Monotonic timestamp (seconds) |
| `Documents` | Number of live document objects |
| `Frames` | Number of frames |
| `JSEventListeners` | Number of registered JS event listeners |
| `Nodes` | DOM node count |
| `LayoutCount` | Number of layout operations |
| `RecalcStyleCount` | Number of style recalculations |
| `LayoutDuration` | Total time spent in layout (seconds) |
| `RecalcStyleDuration` | Total time spent recalculating styles (seconds) |
| `ScriptDuration` | Total time spent executing scripts (seconds) |
| `TaskDuration` | Total time spent on all tasks (seconds) |
| `JSHeapUsedSize` | Current JS heap used (bytes) |
| `JSHeapTotalSize` | Total JS heap allocated (bytes) |
| `FirstMeaningfulPaint` | Timestamp of First Meaningful Paint |

---

### Approach 2 — CDPSession (`Performance.enable` / `Performance.getMetrics`)

Gives you a live CDP connection. You can enable domains and call CDP commands directly.

```js
// tests/performance/cdp-session.spec.js
import { test, expect } from '@playwright/test';

test('CDP performance metrics', async ({ page, context }) => {
  // Open a CDP session on this page
  const client = await context.newCDPSession(page);

  // Enable the Performance domain so the browser starts collecting metrics
  await client.send('Performance.enable');

  // Navigate and interact
  await page.goto('/login');
  await page.fill('#username', 'tomsmith');
  await page.fill('#password', 'SuperSecretPassword!');
  await page.click('button[type="submit"]');
  await page.waitForURL('/secure');

  // Pull the current metrics
  const { metrics } = await client.send('Performance.getMetrics');

  // Convert the array of { name, value } objects to a plain object
  const m = Object.fromEntries(metrics.map(({ name, value }) => [name, value]));

  console.table(m);

  // Assertions
  expect(m.TaskDuration).toBeLessThan(2);         // under 2 seconds of main-thread work
  expect(m.JSHeapUsedSize).toBeLessThan(50e6);    // under 50 MB heap
  expect(m.Nodes).toBeLessThan(1500);             // DOM not bloated

  await client.detach();
});
```

You can also listen to CDP events:

```js
// Listen for network requests via CDP
await client.send('Network.enable');
client.on('Network.responseReceived', (event) => {
  console.log(event.response.url, event.response.status, event.response.timing);
});
```

---

### Approach 3 — Chrome Tracing

Captures a full Timeline-level trace (same format as DevTools > Performance panel). Good for offline analysis or catching long tasks and layout thrashing.

```js
// tests/performance/tracing.spec.js
import { test } from '@playwright/test';
import fs from 'fs';
import path from 'path';

test('capture chrome trace', async ({ page, browser }) => {
  // Start tracing before navigation
  await browser.startTracing(page, {
    path: 'reports/trace-login.json',   // where to write the trace file
    screenshots: true,                   // embed screenshots in trace
    categories: [
      'devtools.timeline',               // main thread tasks, layout, paint
      'v8.execute',                      // JS execution
      'disabled-by-default-devtools.timeline.frame',  // frame timing
    ],
  });

  await page.goto('/login');
  await page.fill('#username', 'tomsmith');
  await page.fill('#password', 'SuperSecretPassword!');
  await page.click('button[type="submit"]');
  await page.waitForURL('/secure');

  // Stop tracing — returns a Buffer of the JSON trace
  const traceBuffer = await browser.stopTracing();

  // Optionally parse it
  const traceJson = JSON.parse(traceBuffer.toString());
  const events = traceJson.traceEvents;

  // Find all "Long Task" events (main-thread tasks > 50 ms)
  const longTasks = events.filter(
    (e) => e.name === 'RunTask' && e.dur > 50_000  // dur is in microseconds
  );

  console.log(`Long tasks (>50ms): ${longTasks.length}`);
  longTasks.forEach((t) =>
    console.log(`  ${(t.dur / 1000).toFixed(1)} ms at ${t.ts}`)
  );
});
```

> **Note:** `browser.startTracing()` is **Chromium-only**. Use `{ project: 'chromium' }` in your config or skip on other browsers with `test.skip(!browserName.startsWith('chromium'))`.

---

### Approach 4 — Web Vitals via `page.evaluate()`

Measures real user-facing performance metrics (Core Web Vitals) by running the browser's own Performance APIs from inside the page.

```js
// tests/performance/web-vitals.spec.js
import { test, expect } from '@playwright/test';

// Thresholds from Google's Core Web Vitals spec
const THRESHOLDS = {
  TTFB: 800,    // ms — Time to First Byte
  FCP:  1800,   // ms — First Contentful Paint
  LCP:  2500,   // ms — Largest Contentful Paint
  CLS:  0.1,    //    — Cumulative Layout Shift (unitless score)
  TBT:  200,    // ms — Total Blocking Time (proxy for INP/FID)
};

test('Core Web Vitals — login page', async ({ page }) => {
  // Collect LCP and CLS via PerformanceObserver before navigation
  await page.addInitScript(() => {
    window.__vitals = { lcp: 0, cls: 0, tbt: 0 };

    // LCP
    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      window.__vitals.lcp = entries[entries.length - 1].startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });

    // CLS
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) {
          window.__vitals.cls += entry.value;
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });

    // Long Tasks (used to estimate Total Blocking Time)
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__vitals.tbt += entry.duration - 50;  // blocking portion
      }
    }).observe({ type: 'longtask', buffered: true });
  });

  await page.goto('/login');

  // Wait for page to settle
  await page.waitForLoadState('networkidle');

  // Read navigation timing (TTFB, FCP)
  const navTiming = await page.evaluate(() => {
    const [nav] = performance.getEntriesByType('navigation');
    const [fcp] = performance.getEntriesByName('first-contentful-paint');
    return {
      ttfb: nav.responseStart - nav.requestStart,
      domContentLoaded: nav.domContentLoadedEventEnd - nav.startTime,
      loadComplete: nav.loadEventEnd - nav.startTime,
      fcp: fcp ? fcp.startTime : null,
    };
  });

  // Read observer-collected vitals
  const vitals = await page.evaluate(() => window.__vitals);

  console.log('--- Web Vitals ---');
  console.log(`TTFB:  ${navTiming.ttfb.toFixed(0)} ms   (threshold: ${THRESHOLDS.TTFB} ms)`);
  console.log(`FCP:   ${(navTiming.fcp ?? 0).toFixed(0)} ms   (threshold: ${THRESHOLDS.FCP} ms)`);
  console.log(`LCP:   ${vitals.lcp.toFixed(0)} ms   (threshold: ${THRESHOLDS.LCP} ms)`);
  console.log(`CLS:   ${vitals.cls.toFixed(4)}      (threshold: ${THRESHOLDS.CLS})`);
  console.log(`TBT:   ${vitals.tbt.toFixed(0)} ms   (threshold: ${THRESHOLDS.TBT} ms)`);
  console.log(`DOM Content Loaded: ${navTiming.domContentLoaded.toFixed(0)} ms`);
  console.log(`Load Complete:      ${navTiming.loadComplete.toFixed(0)} ms`);

  // Assertions
  expect(navTiming.ttfb, 'TTFB').toBeLessThan(THRESHOLDS.TTFB);
  expect(vitals.lcp, 'LCP').toBeLessThan(THRESHOLDS.LCP);
  expect(vitals.cls, 'CLS').toBeLessThan(THRESHOLDS.CLS);
  expect(vitals.tbt, 'TBT').toBeLessThan(THRESHOLDS.TBT);
});
```

---

### Resource timing (network waterfall)

```js
test('no slow resources', async ({ page }) => {
  await page.goto('/login');

  const resources = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((r) => ({
      name: r.name.split('/').pop(),
      duration: r.duration,
      transferSize: r.transferSize,
      initiatorType: r.initiatorType,
    }))
  );

  const slow = resources.filter((r) => r.duration > 500);
  if (slow.length) {
    console.warn('Slow resources (>500ms):', slow);
  }

  expect(slow.length, 'Resources taking over 500ms').toBe(0);
});
```

---

### Config for performance tests

Add a dedicated performance project in `playwright.config.js`:

```js
projects: [
  // ... existing projects

  {
    name: 'performance',
    use: {
      ...devices['Desktop Chrome'],
      // Run headed to enable all CDP domains
      headless: true,
      // Throttle CPU to simulate mid-range device (Chromium only)
      launchOptions: {
        args: ['--disable-dev-shm-usage'],
      },
    },
    testMatch: '**/performance/**/*.spec.js',
  },
],
```

Run only performance tests:

```bash
npx playwright test --project=performance
```

---

### Suggested folder layout

```
tests/
  performance/
    metrics.spec.js        ← page.metrics() — quick counters
    cdp-session.spec.js    ← CDPSession — continuous metrics
    tracing.spec.js        ← Chrome trace — timeline detail
    web-vitals.spec.js     ← LCP, CLS, FCP, TTFB assertions
  visual/
    login.visual.spec.js   ← screenshot comparison
reports/
  trace-login.json         ← generated trace (open in chrome://tracing or Perfetto)
  bdd-html/
  html/
```

---

### Limitations and gotchas

| Limitation | Detail |
|------------|--------|
| CDP / tracing is Chromium-only | `page.metrics()`, `CDPSession`, `startTracing()` do not work on Firefox or WebKit |
| Headless vs headed timing differs | Headless Chrome skips compositing; real-device timings will vary |
| `startTracing` is one-at-a-time | Only one trace can be active per browser instance |
| PerformanceObserver needs `addInitScript` | Observers must be registered before navigation or they miss early events |
| CLS accumulates over time | Read CLS after the page is fully settled, not immediately after load |
| Network throttling | Use `CDPSession` + `Network.emulateNetworkConditions` to simulate slow networks |

#### Network throttling example

```js
const client = await context.newCDPSession(page);
await client.send('Network.enable');
await client.send('Network.emulateNetworkConditions', {
  offline: false,
  downloadThroughput: (1.5 * 1024 * 1024) / 8,  // 1.5 Mbps
  uploadThroughput: (750 * 1024) / 8,             // 750 Kbps
  latency: 40,                                     // ms RTT
});

await page.goto('/login');
```

#### CPU throttling example

```js
await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });  // 4× slowdown
```
