# Playwright BDD + POM Boilerplate

> **JavaScript · Playwright · playwright-bdd · Page Object Model**
> Target site: [the-internet.herokuapp.com](https://the-internet.herokuapp.com) (safe public demo)

---

## Table of Contents

1. [What is in this project](#1-what-is-in-this-project)
2. [Architecture overview](#2-architecture-overview)
3. [Project structure](#3-project-structure)
4. [Prerequisites](#4-prerequisites)
5. [Installation](#5-installation)
6. [Running tests](#6-running-tests)
7. [Tags and selective test runs](#7-tags-and-selective-test-runs)
8. [Page Object Model explained](#8-page-object-model-explained)
9. [BDD explained](#9-bdd-explained)
10. [Fixtures explained](#10-fixtures-explained)
11. [Auth storage state](#11-auth-storage-state)
12. [Network mocking](#12-network-mocking)
13. [Accessibility testing](#13-accessibility-testing)
14. [Visual regression testing](#14-visual-regression-testing)
15. [API testing](#15-api-testing)
16. [Self-healing selector analysis](#16-self-healing-selector-analysis)
17. [Configuration explained](#17-configuration-explained)
18. [Code quality — ESLint and Prettier](#18-code-quality--eslint-and-prettier)
19. [Adding a new page](#19-adding-a-new-page)
20. [Adding a new BDD scenario](#20-adding-a-new-bdd-scenario)
21. [CI / GitHub Actions and Azure DevOps](#21-ci--github-actions-and-azure-devops)
22. [Environment variables](#22-environment-variables)
23. [AI test selection](#23-ai-test-selection)

---

## 1. What is in this project

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Test runner | `@playwright/test` | Execute, retry, report |
| BDD glue | `playwright-bdd` | Gherkin → Playwright spec bridge |
| POM | Plain ES classes | Encapsulate UI interactions |
| Fixtures | Playwright `test.extend` | Inject POMs into tests |
| Auth state | `globalSetup` + `storageState` | Reuse sessions across tests |
| Network mocking | `page.route()` | Intercept and control HTTP requests |
| Accessibility | `@axe-core/playwright` | WCAG compliance scanning |
| Visual regression | Built-in Playwright | Pixel-level screenshot comparison |
| API testing | Playwright `request` context | REST API validation — no browser needed |
| Self-healing | Custom `SelfHealer` | XPath suggestions on failure |
| Reporting | HTML + JSON + Allure | Multi-format test reports |
| CI | GitHub Actions | Automated test pipeline |
| AI test selection | Local open model in Docker | Runs only the tests a change affects, with no API key |
| Linting | ESLint + Prettier | Code quality and formatting |

---

## 2. Architecture overview

```
Feature file (.feature)
        │  Gherkin scenarios written by anyone
        ▼
Step Definitions (features/steps/)
        │  Maps "Given/When/Then" to POM method calls
        ▼
Custom Fixtures (fixtures/index.js)
        │  Instantiates Page Objects and injects them
        ▼
Page Objects (pages/)
        │  Encapsulates selectors + actions for one page
        ▼
BasePage (pages/BasePage.js)
        │  Shared helpers: navigate, fill, wait, screenshot
        ▼
Playwright Page (from @playwright/test)
```

---

## 3. Project structure

```
playwright-boilerplate/
│
├── .github/
│   └── workflows/
│       ├── playwright.yml       ← Full suite, after each merge
│       ├── ai-test-selection.yml ← Affected tests, on pull requests
│       ├── ai-evals.yml         ← Checks the model that picks tests
│       └── update-visual-baselines.yml ← Recreates the Linux baselines on demand
│
├── features/                    ← BDD layer
│   ├── login.feature            ← Login scenarios (tagged @smoke / @regression)
│   ├── checkboxes.feature       ← Second feature — demonstrates scaling
│   └── steps/
│       ├── loginSteps.js        ← Step definitions for login
│       └── checkboxesSteps.js   ← Step definitions for checkboxes
│
├── pages/                       ← Page Object Model layer
│   ├── BasePage.js              ← Abstract base — shared helpers
│   ├── LoginPage.js             ← Login page POM
│   ├── SecurePage.js            ← Secure area POM
│   └── CheckboxesPage.js        ← Second page — demonstrates scalability
│
├── tests/                       ← Standard Playwright specs (no BDD)
│   ├── login.spec.js            ← Login tests (tagged, uses testData.js)
│   ├── checkboxes.spec.js       ← Checkboxes tests (second POM demo)
│   ├── network-mock.spec.js     ← page.route() patterns
│   ├── global-setup.js          ← Runs once — saves auth state
│   ├── authenticated/
│   │   └── secure.spec.js       ← Tests that skip the login flow
│   ├── a11y/
│   │   └── login.a11y.spec.js   ← Accessibility scans with axe-core
│   ├── visual/
│   │   └── login.visual.spec.js ← Visual regression tests
│   └── api/                     ← Browserless REST API tests
│       ├── users.spec.js        ← GET list, GET single, 404 coverage
│       ├── auth.spec.js         ← Login and register endpoint tests
│       └── crud.spec.js         ← POST / PUT / DELETE lifecycle tests
│
├── fixtures/
│   ├── index.js                 ← Custom fixtures — inject POMs
│   └── apiClient.js             ← API fixture — wraps Playwright request context
│
├── utils/
│   ├── testData.js              ← Centralised credentials + messages
│   ├── selfHealing.js           ← Opt-in selector analysis on failure
│   └── apiSchemas.js            ← Lightweight schema assertion helpers
│
├── ai/                          ← AI test selection
│   ├── run-affected.mjs         ← Picks the affected tests and runs them
│   ├── select.mjs               ← The rules and the safety net
│   ├── model.mjs                ← Asks the model what a change alters
│   ├── trace.mjs                ← Finds the tests that reach it
│   ├── catalogue.mjs            ← Lists every test and what it uses
│   └── evals.mjs                ← Checks the picks against known answers
│
├── docs/
│   └── advanced-features.md     ← Deep dives: visual, performance, mocking, a11y
│
├── snapshots/                   ← Visual baselines — committed to git
├── playwright/.auth/            ← Auth state — gitignored, auto-created
│
├── playwright.config.js         ← Config for standard specs + all projects
├── playwright.bdd.config.js     ← Config for BDD specs
├── Dockerfile                   ← Container for the tests
├── compose.yaml                 ← The tests and the model, side by side
├── .env.example                 ← Environment variable template
├── .eslintrc.cjs                ← ESLint configuration
├── .prettierrc                  ← Prettier formatting rules
├── LICENSE                      ← MIT
└── package.json
```

---

## 4. Prerequisites

| Tool | Version |
|------|---------|
| Node.js | ≥ 18 LTS |
| npm | ≥ 9 |

---

## 5. Installation

```bash
# 1. Clone / unzip the project
git clone <your-repo-url>
cd playwright-boilerplate

# 2. Copy the environment template and edit if needed
cp .env.example .env

# 3. Install npm dependencies
npm install

# 4. Install Playwright browsers (Chromium, Firefox, WebKit)
npx playwright install --with-deps
```

---

## 6. Running tests

### Quick reference

| Command | What runs |
|---------|-----------|
| `npm test` | All functional tests, all browsers |
| `npm run test:smoke` | `@smoke` tagged tests, Chromium only |
| `npm run test:regression` | `@regression` tagged tests, all browsers |
| `npm run test:auth` | Pre-authenticated session tests |
| `npm run test:a11y` | Accessibility scans |
| `npm run test:visual` | Visual regression (Chromium) |
| `npm run test:visual:update` | Rebuild visual baselines |
| `npm run test:bdd` | BDD / Gherkin tests |
| `npm run test:bdd:smoke` | BDD smoke scenarios only |
| `npm run test:api` | API tests (browserless) |
| `npm run test:api:smoke` | `@smoke` API tests only |

### Standard POM tests

```bash
# All browsers, headless
npm test

# Chromium only
npx playwright test --project=chromium

# Watch mode with the Playwright UI
npm run test:ui

# Visible browser (headed)
npm run test:headed

# Step-through debugger
npm run test:debug
```

### BDD tests (Gherkin)

```bash
# Generate spec files from .feature files then run them
npm run test:bdd

# Or run the two steps separately:
npm run bddgen                                          # generates .bdd-generated/
npx playwright test --config=playwright.bdd.config.js
```

### Reports

```bash
# Open the HTML report in your browser
npm run report

# Generate and open Allure report
npm run report:allure
```

---

## 7. Tags and selective test runs

Tests and Gherkin scenarios are tagged so you can run the right subset in the right context:

| Tag | Purpose | When to run |
|-----|---------|-------------|
| `@smoke` | Fast sanity checks — critical user journeys | Every deploy, every PR |
| `@regression` | Full test coverage | Nightly, before releases |
| `@api` | API-layer tests (no browser) | Every deploy, every PR |

### In spec files (Playwright)

```js
// Apply to a single test
test('logs in successfully', { tag: ['@smoke', '@regression'] }, async ({ loginPage }) => { ... });

// Apply to an entire describe block
test.describe('Login Page', { tag: ['@regression'] }, () => { ... });
```

### In feature files (Gherkin)

```gherkin
@regression
Feature: Login

  @smoke
  Scenario: Successful login
    ...
```

### Running tagged subsets

```bash
# Only smoke tests, fast feedback on Chromium
npm run test:smoke

# Full regression suite across all browsers
npm run test:regression

# BDD smoke scenarios
npm run test:bdd:smoke

# Custom filter using --grep
npx playwright test --grep "@smoke"
npx playwright test --grep "@regression" --project=firefox
```

---

## 8. Page Object Model explained

### The problem POM solves

Without POM every test file repeats the same selectors:

```js
// BAD — selector scattered across multiple files
await page.locator('#username').fill('tomsmith');
```

If the `#username` selector changes, you update every single test file.

### The POM solution

```
BasePage               ← generic helpers (navigate, wait, fill, screenshot)
    └── LoginPage      ← everything specific to /login
    └── SecurePage     ← everything specific to /secure
    └── CheckboxesPage ← everything specific to /checkboxes
```

All selectors live in ONE class. Tests call **actions** (`login()`, `check()`) not selectors.

```js
// GOOD — readable test, selector lives only in LoginPage
await loginPage.login('tomsmith', 'SuperSecretPassword!');
const msg = await loginPage.getFlashMessage();
```

### Private selectors pattern

```js
class LoginPage extends BasePage {
  #usernameInput = '#username';  // private — inaccessible outside the class

  async enterUsername(value) {
    await this.clearAndFill(this.#usernameInput, value);
  }
}
```

This prevents tests from reaching into internal selectors, keeping the POM as the single source of truth.

### test.step() — structured reporting

Wrap groups of actions in `test.step()` to get named sections in the HTML report and Allure:

```js
test('logs in successfully', async ({ loginPage, securePage }) => {
  await test.step('submit valid credentials', async () => {
    await loginPage.login(users.valid.username, users.valid.password);
  });

  await test.step('verify secure area loaded', async () => {
    await securePage.isLoaded();
    expect(await securePage.getHeading()).toContain('Secure Area');
  });
});
```

---

## 9. BDD explained

### What is BDD?

Behaviour-Driven Development uses human-readable **Gherkin** syntax to describe test scenarios. The same file can be understood by developers, testers, and business analysts.

### Gherkin keywords

| Keyword | Meaning |
|---------|---------|
| `Feature` | A capability of the application |
| `Scenario` | One concrete usage example |
| `Background` | Steps that run before every scenario in the feature |
| `Given` | Pre-condition / initial state |
| `When` | The action performed |
| `Then` | The observable outcome (assertion) |
| `And` / `But` | Continuation of the previous keyword |
| `Scenario Outline` + `Examples` | Data-driven — runs the scenario once per table row |
| `@tagname` | Tag a feature or scenario for selective execution |

### Example

```gherkin
@smoke
Scenario: Successful login
  Given I am on the login page
  When  I login with username "tomsmith" and password "SuperSecretPassword!"
  Then  I should be on the secure area page
```

### How playwright-bdd wires Gherkin to Playwright

1. `bddgen` reads `.feature` files and generates plain `.spec.js` files in `.bdd-generated/`
2. Playwright runs those generated specs normally
3. Inside the specs, each step calls the matching function in `features/steps/`

```
"I am on the login page"
         ↓  matched by
Given('I am on the login page', async ({ loginPage }) => {
  await loginPage.open();
});
```

---

## 10. Fixtures explained

Fixtures are Playwright's dependency-injection mechanism.

### Without fixtures (verbose)

```js
test('login', async ({ page }) => {
  const loginPage = new LoginPage(page);   // ← manual construction in every test
  await loginPage.open();
});
```

### With fixtures (clean)

```js
// fixtures/index.js — define once
export const test = base.extend({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  checkboxesPage: async ({ page }, use) => {
    await use(new CheckboxesPage(page));
  },
});

// any spec file
import { test } from '../fixtures/index.js';

test('login', async ({ loginPage }) => {   // ← injected automatically
  await loginPage.open();
});
```

Fixtures are also the bridge between BDD step definitions and POMs. Because `createBdd(test)` receives your extended `test`, all step functions receive `loginPage`, `securePage`, and `checkboxesPage` as named parameters automatically.

---

## 11. Auth storage state

### The problem

Tests that verify post-login functionality (secure area, profile page, dashboard) have to log in first. When you have 50 such tests across multiple files, that is 50 redundant login flows — slow and noisy.

### The solution: `globalSetup` + `storageState`

`tests/global-setup.js` runs **once** before the entire test suite. It logs in, then saves the browser's cookies and localStorage to `playwright/.auth/user.json`.

The `authenticated` project in `playwright.config.js` then loads that file into every browser context:

```js
{
  name: 'authenticated',
  use: {
    ...devices['Desktop Chrome'],
    storageState: 'playwright/.auth/user.json',
  },
  testMatch: '**/authenticated/**/*.spec.js',
}
```

### Writing an authenticated test

Put tests that need a pre-authenticated session in `tests/authenticated/`. Use a `beforeEach` that navigates to the protected page and falls back to a fresh login if the stored session has been rejected — this is common with server-side session stores on ephemeral infrastructure (e.g. Heroku):

```js
// tests/authenticated/secure.spec.js
import { test, expect } from '../../fixtures/index.js';
import { users } from '../../utils/testData.js';

test.describe('Secure Area', () => {
  test.beforeEach(async ({ page, loginPage }) => {
    await page.goto('/secure');
    // If the server rejected the stored session, fall back to a fresh login.
    if (page.url().includes('/login')) {
      await loginPage.login(users.valid.username, users.valid.password);
    }
  });

  test('loads the secure area', async ({ securePage }) => {
    await securePage.isLoaded();
    expect(await securePage.getHeading()).toContain('Secure Area');
  });
});
```

```bash
# Run only authenticated-project tests
npm run test:auth
```

### What gets saved

`storageState` captures **cookies** and **localStorage**. It does not capture in-memory state or IndexedDB. For most session-cookie-based apps it is sufficient.

> **Note:** Some backends (e.g. Rack/Sinatra on Heroku) use ephemeral server-side session stores. The client cookie is valid but the server has forgotten the session. The `beforeEach` fallback above handles this gracefully without failing the test.

The file is gitignored — it is re-created fresh on every CI run by `globalSetup`.

---

## 12. Network mocking

Playwright's `page.route()` intercepts any browser-initiated HTTP request. No proxy or external tool is required.

### Use cases

| Pattern | When to use |
|---------|-------------|
| `route.continue()` | Observe requests without changing them |
| `route.abort()` | Simulate network failures, test error UI |
| `route.fulfill()` | Return a mocked response (JSON, HTML, status codes) |
| `route.fetch()` + modify + `fulfill()` | Alter a real response before the browser sees it |

### Examples

**Log all requests:**

```js
await page.route('**/*', async route => {
  console.warn(route.request().method(), route.request().url());
  await route.continue();
});
```

**Block images to speed up tests:**

```js
await page.route(/\.(png|jpg|svg|ico|webp)$/, route => route.abort());
```

**Simulate a server error:**

```js
await page.route('**/api/submit', route => route.abort('failed'));
```

**Return a mocked JSON response:**

```js
await page.route('**/api/v1/user', route =>
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ name: 'Test User', role: 'admin' }),
  })
);
```

**Modify a real response:**

```js
await page.route('**/page', async route => {
  const response = await route.fetch();
  let body = await response.text();
  body = body.replace('Original Text', 'Replaced Text');
  await route.fulfill({ response, body });
});
```

**Capture the POST body:**

```js
let capturedBody;
await page.route('**/login', async route => {
  capturedBody = route.request().postData();
  await route.continue();
});
// ... submit form ...
expect(capturedBody).toContain('username=tomsmith');
```

See `tests/network-mock.spec.js` for six runnable examples with `test.step()` annotations.

---

## 13. Accessibility testing

Accessibility tests use `@axe-core/playwright`, which wraps the industry-standard [axe-core](https://www.deque.com/axe/) engine.

### How it works

```js
import AxeBuilder from '@axe-core/playwright';

const results = await new AxeBuilder({ page }).analyze();
// results.violations — array of accessibility violations
// results.passes     — rules that passed
// results.incomplete — rules that need manual review
```

Each violation has an `impact` level: `critical`, `serious`, `moderate`, `minor`.

### Common patterns

**Assert no critical/serious violations:**

```js
const results = await new AxeBuilder({ page }).analyze();
const blockers = results.violations.filter(
  v => v.impact === 'critical' || v.impact === 'serious'
);
expect(blockers).toHaveLength(0);
```

**Target a specific WCAG standard:**

```js
const results = await new AxeBuilder({ page })
  .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
  .analyze();
```

**Scope to a component (ignore third-party noise):**

```js
const results = await new AxeBuilder({ page })
  .include('form#login')
  .analyze();
```

**Exclude rules that apply to third-party content you don't control:**

```js
const results = await new AxeBuilder({ page })
  .disableRules(['color-contrast'])  // site-level CSS bug, not our code
  .analyze();
```

**Keyboard navigation — establish focus in headless mode first:**

```js
await page.locator('body').click(); // headless Chromium needs a click to receive keyboard focus
await page.keyboard.press('Tab');
await expect(page.locator('#username')).toBeFocused();
```

### Running accessibility tests

```bash
npm run test:a11y
```

See `tests/a11y/login.a11y.spec.js` for five complete examples including keyboard navigation tests.

---

## 14. Visual regression testing

Visual regression tests catch unintended UI changes by comparing screenshots pixel-by-pixel against committed baselines.

### Workflow

```bash
# First run — Playwright writes baselines and FAILS (expected)
npm run test:visual

# Accept the baselines — commit these files
npm run test:visual:update
git add snapshots/
git commit -m "accept visual baselines"

# From now on — compares against those baselines
npm run test:visual
```

### APIs

```js
// Full-page screenshot
await expect(page).toHaveScreenshot('name.png', { fullPage: true });

// Single element
await expect(page.locator('form#login')).toHaveScreenshot('form.png');

// Mask dynamic regions (timestamps, banners)
await expect(page).toHaveScreenshot('name.png', {
  mask: [page.locator('#dynamic-content')],
});
```

### Via BasePage helper

```js
await loginPage.assertMatchesSnapshot('login-blank.png', { fullPage: true });
await securePage.assertMatchesSnapshot('secure-area.png', { fullPage: true });
```

### Tips

- Baselines are **OS and browser specific**, so `snapshots/` holds a Windows set and a Linux set. CI compares against Linux
- After an intended UI change, run the **Update visual baselines** workflow from the Actions tab: it recreates the Linux set and commits it to the branch you pick
- Set `animations: 'disabled'` to freeze CSS transitions before capturing
- Use `maxDiffPixels: 100` in the config to tolerate minor anti-aliasing variance
- Visual tests are isolated to the `visual-chromium` project so they don't slow down `npm test`

---

## 15. API testing

Playwright's built-in `request` context handles REST API testing without a browser — no extra dependencies required.

### How it works

API tests live in `tests/api/` and use `fixtures/apiClient.js` instead of `fixtures/index.js`. The `apiClient` fixture creates a browserless request context, attaches auth headers from env vars, and disposes itself after each test.

```js
import { test, expect } from '../../fixtures/apiClient.js';

test('GET /api/users returns a list', async ({ apiClient }) => {
  const res = await apiClient.get('/api/users?page=1');
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.data.length).toBeGreaterThan(0);
});
```

### Test files

| File | What it covers |
|------|---------------|
| `tests/api/users.spec.js` | List pagination, single user, 404 for unknown ID, field validation |
| `tests/api/auth.spec.js` | POST login (valid + missing fields), POST register (valid + unknown email) |
| `tests/api/crud.spec.js` | POST create → 201, PUT update → 200, DELETE → 204, timestamp validation |

### Schema assertions

`utils/apiSchemas.js` provides `assertHasKeys()` and a `schemas` map so you don't repeat field lists across tests:

```js
import { assertHasKeys, schemas } from '../../utils/apiSchemas.js';

const body = await res.json();
assertHasKeys(body.data, schemas.user);  // checks id, email, first_name, last_name, avatar
```

### Adding a new API test

1. Create a spec file in `tests/api/`
2. Import from `../../fixtures/apiClient.js`
3. Call `apiClient.get/post/put/delete(path, body?)`
4. Assert `res.status()` and `await res.json()`

### Running API tests

```bash
# All API tests (no browser install needed)
npm run test:api

# Smoke subset only
npm run test:api:smoke

# Directly via Playwright
npx playwright test --project=api
```

### Targeting a different API

The default target is `https://dummyjson.com` (free, no API key needed). To point at your own API set `API_BASE_URL` in your `.env` (or CI environment):

```bash
API_BASE_URL=https://api.myapp.com npm run test:api
```

To attach a bearer token to every request:

```bash
API_TOKEN=my-secret-token npm run test:api
```

---

## 16. Self-healing selector analysis

When a test fails because a selector is no longer found, `SelfHealer` analyses the live DOM, ranks alternative XPaths, and can optionally rewrite the broken selector in your POM source file.

### Enabling

```bash
# .env
SELF_HEALING_ENABLED=true
```

By default (`false`), the healer never runs — no risk of source file modification.

### What it does when enabled

1. Takes a full-page screenshot of the failing state
2. Extracts a stripped DOM snapshot
3. Ranks every significant element by XPath priority hierarchy:
   - `data-testid` > `aria-label` > `id` > `name` > `text-content` > structural
4. Identifies which elements the broken selector was targeting
5. Writes a report to `reports/self-healing/<timestamp>-<test-name>/`:
   - `report.json` — summary + fix result
   - `xpath-candidates.json` — all ranked candidates
   - `dom-snapshot.html` — cleaned HTML snapshot
   - `screenshot.png` — full-page capture
6. If a match is found, rewrites the selector string in `pages/` or `features/steps/`

### Output example

```
[SelfHealing] "logs in successfully" — auto-fixed → //*[@id="username"]
  report: reports/self-healing/2024-01-15T10-30-00-logs_in_successfully/
```

---

## 17. Configuration explained

### `playwright.config.js` (standard)

| Setting | What it does |
|---------|-------------|
| `testDir` | Points to `./tests` |
| `globalSetup` | Runs `tests/global-setup.js` once before all tests |
| `fullyParallel` | Files run in parallel |
| `workers` | CI: half of available CPUs (min 2); local: Playwright default |
| `retries` | 2 retries on CI, 0 locally |
| `trace: 'on-first-retry'` | Captures network/DOM trace on retry |
| `screenshot: 'only-on-failure'` | Screenshots saved only when a test fails |
| `projects` | 8 projects: chromium, firefox, webkit, mobile-chrome, authenticated, a11y-chromium, visual-chromium, api |

### `playwright.bdd.config.js` (BDD)

Adds the `defineBddConfig` call which tells `bddgen` where to find features and steps, and where to write generated specs. Runs only `bdd-chromium`.

---

## 18. Code quality — ESLint and Prettier

### Linting (ESLint)

Catches bugs and enforces style rules:

```bash
# Check for issues
npm run lint

# Auto-fix fixable issues
npm run lint:fix
```

Rules enforced: `prefer-const`, `no-var`, `no-unused-vars`, `no-console` (warn, allowing `console.warn/error`).

### Formatting (Prettier)

Enforces consistent code style:

```bash
# Format all files
npm run format

# Check without modifying (useful in CI)
npm run format:check
```

Configuration in `.prettierrc`: single quotes, 2-space indent, trailing commas in ES5 positions, 100-character line width.

---

## 19. Adding a new page

1. Create `pages/ProfilePage.js` extending `BasePage`:

```js
import { BasePage } from './BasePage.js';

export class ProfilePage extends BasePage {
  #heading = 'h1.profile-title';

  async open() {
    await this.goto('/profile');
    await this.isLoaded();
  }

  async isLoaded() {
    await this.waitForVisible(this.#heading);
  }

  async getHeading() {
    return this.getText(this.#heading);
  }
}
```

2. Register a fixture in `fixtures/index.js`:

```js
import { ProfilePage } from '../pages/ProfilePage.js';

// inside test.extend({...})
profilePage: async ({ page }, use) => {
  await use(new ProfilePage(page));
},
```

3. Use it in any spec:

```js
test('profile loads', async ({ profilePage }) => {
  await profilePage.open();
  expect(await profilePage.getHeading()).toContain('My Profile');
});
```

---

## 20. Adding a new BDD scenario

1. Write the scenario in the relevant `.feature` file (or create a new one)
2. Add tags: `@smoke` for critical paths, `@regression` for full coverage
3. Run `npm run bddgen` — it will list any **undefined steps** in the output
4. Implement the missing steps in `features/steps/`
5. Run `npm run test:bdd` to verify

---

## 21. CI / GitHub Actions and Azure DevOps

### GitHub Actions (`.github/workflows/playwright.yml`)

The included workflow:
- Runs on every push to `main`/`master`, unless only documents changed. Pull requests run only the tests they affect: see [AI test selection](#23-ai-test-selection)
- Installs Node 20 with npm caching
- Runs lint → smoke tests → full suite → BDD tests → a11y tests
- Runs visual regression tests in a job of their own
- Uploads HTML reports for 30 days and traces for 7
- Publishes the Allure results of each default-branch run to the `ci-results` branch

`.github/workflows/update-visual-baselines.yml` recreates the Linux screenshot baselines on demand.

To use it: push to GitHub — the workflow starts automatically. Set repository variables (`BASE_URL`, `TEST_USERNAME`, `TEST_PASSWORD`) in **Settings → Secrets and variables → Variables** if your app isn't the default Heroku demo.

### Azure DevOps

```yaml
# azure-pipelines.yml
trigger:
  - main

pool:
  vmImage: 'ubuntu-24.04'

steps:
  - task: NodeTool@0
    inputs:
      versionSpec: '20.x'

  - script: npm ci
    displayName: 'Install dependencies'

  - script: npx playwright install --with-deps chromium firefox webkit
    displayName: 'Install Playwright browsers'

  - script: npm run lint
    displayName: 'Lint'

  - script: npm run test:smoke
    displayName: 'Smoke tests'
    env:
      CI: true
      BASE_URL: $(BASE_URL)

  - script: npm test
    displayName: 'Full test suite'
    env:
      CI: true
      BASE_URL: $(BASE_URL)

  - script: npm run test:bdd
    displayName: 'BDD tests'
    env:
      CI: true

  - script: npm run test:a11y
    displayName: 'Accessibility tests'
    env:
      CI: true

  - task: PublishPipelineArtifact@1
    inputs:
      targetPath: 'reports/html'
      artifact: 'playwright-report'
    condition: always()
```

---

## 22. Environment variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `BASE_URL` | `https://the-internet.herokuapp.com` | Target application URL |
| `TEST_USERNAME` | `tomsmith` | Login username |
| `TEST_PASSWORD` | `SuperSecretPassword!` | Login password |
| `HEADLESS` | `true` | Set to `false` to watch the browser |
| `SELF_HEALING_ENABLED` | `false` | Set to `true` to enable selector analysis + auto-fix on failure |
| `API_BASE_URL` | `https://dummyjson.com` | Base URL for API tests |
| `API_TOKEN` | — | Bearer token attached to every API request |
| `CI` | — | Set by CI systems; triggers stricter settings (more workers, retries, forbidOnly) |

Copy `.env.example` to `.env` for local overrides (`.env` is gitignored):

```bash
cp .env.example .env
```

Load it in Node 20+ with:

```bash
node --env-file=.env ./node_modules/.bin/playwright test
```

Or install `dotenv` and import it in a global setup file.

---

## 23. AI test selection

On a pull request, a free open model reads the change and only the tests it affects run. The model runs in Docker beside the tests, so there is no API key, no account and no cost per run. No code leaves the machine.

### Try it

You need Docker with about 15 GB of free disk space, and 8 GB of memory for it. The first run downloads the model.

```bash
docker compose run --rm tests                                        # pick the affected tests and run them
docker compose run --rm tests npm run test:affected -- --dry-run     # only show the picks
docker compose run --rm tests npm test                               # run everything, no AI
docker compose down                                                  # stop the model
```

By default it compares your work with `origin/master`. Set `BASE_REF` to compare with something else.

### How it decides

1. **Rules** rule out every test that uses no changed file. A change to the config, the packages or the shared fixtures runs everything.
2. **The model** reads the change and names the methods, selectors or values it alters.
3. **Tracing** follows those through the code to the tests that reach them. No AI here: `login()` calls `enterPassword()`, so a change to one reaches every test that logs in.
4. **The safety net** runs every candidate if the model fails, or sees no effect in a change to code.

The full suite runs after each merge, so a wrong pick cannot hide for long. The picks and the reasons are on the run page and in `reports/ai-selection.md`.

### How good is it?

`npm run test:ai` makes 12 known changes and compares the picks with the right answers. A missed test fails the run, because a skipped test that should have run is the costly mistake. On GitHub's standard machines, 22 December 2026:

| Model | Affected tests found | Missed | Extra | Average time |
| --- | --- | --- | --- | --- |
| `gemma4:e4b` (default) | 77 of 77 | 0 | 20 | 37 s |
| `qwen2.5-coder:7b` | 77 of 77 | 0 | 20 | 50 s |
| `qwen3.5:4b` | 77 of 77 | 0 | 30 | 58 s |
| `qwen3.5:9b` | 77 of 77 | 0 | 20 | 76 s |

Twenty of each model's extras came from one case, a change to a comment. A rule now handles that case without asking the model.

These are 12 changes to one small project, so expect misses on changes unlike them. That is what the safety net and the full suite are for.

The first version asked the model about each test in turn. Every model missed some, and one change took up to 7 minutes. Asking one small question and tracing the rest in code fixed both.

### When it is worth it

It takes under a minute to pick, plus the time to start the containers. This demo suite runs in about two minutes, so here it proves the method and does not save time. The saving comes with suites that take far longer than the pick.

It follows page objects, the API client and test data. It cannot see a change in the application itself, because this project tests a public site whose code is elsewhere. In a project that holds both, the same method would start from the application's files.

---

## License

[MIT](LICENSE)
