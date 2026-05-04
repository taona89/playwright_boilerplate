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
7. [Page Object Model explained](#7-page-object-model-explained)
8. [BDD explained](#8-bdd-explained)
9. [Fixtures explained](#9-fixtures-explained)
10. [Configuration explained](#10-configuration-explained)
11. [Adding a new page](#11-adding-a-new-page)
12. [Adding a new BDD scenario](#12-adding-a-new-bdd-scenario)
13. [CI / Azure DevOps integration](#13-ci--azure-devops-integration)
14. [Environment variables](#14-environment-variables)

---

## 1. What is in this project

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Test runner | `@playwright/test` | Execute, retry, report |
| BDD glue | `playwright-bdd` | Gherkin → Playwright spec bridge |
| POM | Plain ES classes | Encapsulate UI interactions |
| Fixtures | Playwright `test.extend` | Inject POMs into tests |
| Reporting | Built-in HTML + JSON | Trace viewer, screenshots, video |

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
├── features/                    ← BDD layer
│   ├── login.feature            ← Gherkin scenarios (business language)
│   └── steps/
│       └── loginSteps.js        ← Step definitions (map Gherkin → POM)
│
├── pages/                       ← Page Object Model layer
│   ├── BasePage.js              ← Abstract base — shared helpers
│   ├── LoginPage.js             ← Login page POM
│   └── SecurePage.js            ← Secure area POM
│
├── tests/                       ← Standard Playwright specs (no BDD)
│   └── login.spec.js
│
├── fixtures/
│   └── index.js                 ← Custom fixtures — inject POMs
│
├── utils/
│   └── testData.js              ← Centralised credentials + messages
│
├── reports/                     ← Generated — gitignored
│   ├── html/                    ← HTML report (open with `npm run report`)
│   └── results.json
│
├── playwright.config.js         ← Config for standard specs
├── playwright.bdd.config.js     ← Config for BDD specs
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

# 2. Install npm dependencies
npm install

# 3. Install Playwright browsers (Chromium, Firefox, WebKit)
npx playwright install --with-deps
```

---

## 6. Running tests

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
# Step 1: generate spec files from .feature files
# Step 2: run those specs
npm run test:bdd

# Or run the two steps separately:
npm run bddgen                                      # generates .bdd-generated/
npx playwright test --config=playwright.bdd.config.js
```

### Reports

```bash
# Open the last HTML report in your browser
npm run report
```

---

## 7. Page Object Model explained

### The problem POM solves

Without POM every test file repeats the same selectors:

```js
// BAD — selector scattered across multiple files
await page.locator('#username').fill('tomsmith');
```

If the `#username` selector changes, you update every single test file.

### The POM solution

```
BasePage           ← generic helpers (navigate, wait, fill, screenshot)
    └── LoginPage  ← everything specific to /login
    └── SecurePage ← everything specific to /secure
```

All selectors live in ONE class. Tests call **actions** (`login()`, `getFlashMessage()`) not selectors.

```js
// GOOD — test is readable, selector lives only in LoginPage
await loginPage.login('tomsmith', 'SuperSecretPassword!');
const msg = await loginPage.getFlashMessage();
```

### Private selectors pattern

Selectors are declared as JavaScript private class fields using `#`:

```js
class LoginPage extends BasePage {
  #usernameInput = '#username';  // private — inaccessible outside the class

  async enterUsername(value) {
    await this.clearAndFill(this.#usernameInput, value);
  }
}
```

This prevents tests from reaching into the POM's internal selectors, keeping the POM as the single source of truth.

---

## 8. BDD explained

### What is BDD?

Behaviour-Driven Development uses human-readable **Gherkin** syntax to describe test scenarios.  The same file can be understood by developers, testers, and business analysts.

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

### Example

```gherkin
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

## 9. Fixtures explained

Fixtures are Playwright's dependency-injection mechanism.

### Without fixtures (verbose)

```js
test('login', async ({ page }) => {
  const loginPage = new LoginPage(page);   // ← manual construction in every test
  await loginPage.open();
  ...
});
```

### With fixtures (clean)

```js
// fixtures/index.js — define once
export const test = base.extend({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
});

// any spec file
import { test } from '../fixtures/index.js';

test('login', async ({ loginPage }) => {   // ← injected automatically
  await loginPage.open();
});
```

Fixtures are also the bridge between BDD step definitions and POMs.  Because `createBdd(test)` receives your extended `test`, all step functions receive `loginPage` and `securePage` as named parameters automatically.

---

## 10. Configuration explained

### `playwright.config.js` (standard)

| Setting | What it does |
|---------|-------------|
| `testDir` | Points to `./tests` |
| `fullyParallel` | Files run in parallel |
| `retries` | 2 retries on CI, 0 locally |
| `trace: 'on-first-retry'` | Captures network/DOM trace on retry |
| `screenshot: 'only-on-failure'` | Screenshots saved only when a test fails |
| `projects` | Defines browser matrix (Chrome, Firefox, Safari, Pixel 5) |

### `playwright.bdd.config.js` (BDD)

Adds the `defineBddConfig` call which tells `bddgen` where to find features and steps, and where to write generated specs.

---

## 11. Adding a new page

1. Create `pages/DashboardPage.js` extending `BasePage`
2. Add private selectors and action/query methods
3. Implement `isLoaded()`
4. Register a fixture in `fixtures/index.js`:

```js
dashboardPage: async ({ page }, use) => {
  await use(new DashboardPage(page));
},
```

5. Use it in any spec:

```js
test('dashboard loads', async ({ dashboardPage }) => {
  await dashboardPage.open();
  await dashboardPage.isLoaded();
});
```

---

## 12. Adding a new BDD scenario

1. Write the scenario in the relevant `.feature` file (or create a new one)
2. Run `npm run bddgen` — it will list any **undefined steps** in the output
3. Implement the missing steps in `features/steps/`
4. Run `npm run test:bdd` to verify

---

## 13. CI / Azure DevOps integration

```yaml
# azure-pipelines.yml
trigger:
  - main

pool:
  vmImage: 'ubuntu-latest'

steps:
  - task: NodeTool@0
    inputs:
      versionSpec: '20.x'

  - script: npm ci
    displayName: 'Install dependencies'

  - script: npx playwright install --with-deps chromium
    displayName: 'Install Playwright browsers'

  - script: npm test
    displayName: 'Run POM tests'
    env:
      CI: true
      BASE_URL: $(BASE_URL)

  - script: npm run test:bdd
    displayName: 'Run BDD tests'
    env:
      CI: true

  - task: PublishTestResults@2
    inputs:
      testResultsFormat: 'JUnit'
      testResultsFiles: 'reports/results.json'
    condition: always()

  - task: PublishPipelineArtifact@1
    inputs:
      targetPath: 'reports/html'
      artifact: 'playwright-report'
    condition: always()
```

---

## 14. Environment variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `BASE_URL` | `https://the-internet.herokuapp.com` | Target application URL |
| `TEST_USERNAME` | `tomsmith` | Login username |
| `TEST_PASSWORD` | `SuperSecretPassword!` | Login password |
| `HEADLESS` | `true` | Set to `false` to watch the browser |
| `CI` | — | Set by CI systems; triggers stricter settings |

Create a `.env` file (gitignored) for local overrides:

```
BASE_URL=http://localhost:3000
TEST_USERNAME=admin
TEST_PASSWORD=secret
HEADLESS=false
```

Load it by adding `dotenv` to `package.json` or using `--env-file=.env` (Node 20+).
