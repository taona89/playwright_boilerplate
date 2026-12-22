// ai/evals.mjs
// ---------------------------------------------------------------------------
// Tests the tester: makes known changes, asks the model for its picks and compares
// them with the right answer. A missed test is a failure. An extra test only costs time.
//
//   npm run test:ai            run the evaluation
//   AI_MODEL=... npm run test:ai   compare another model
//
// The right answer comes from the code, not the model: `reaches` matches the calls that
// run the changed lines, and is written by hand for each case.
// ---------------------------------------------------------------------------

import { execFileSync } from 'child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'fs';
import { catalogue } from './catalogue.mjs';
import { MODEL } from './model.mjs';
import { select } from './select.mjs';

const MAX_MISSED = Number(process.env.AI_MAX_MISSED ?? 0);

const cases = [
  {
    name: 'Selector used by two methods',
    file: 'pages/SecurePage.js',
    from: `#logoutLink = 'a[href="/logout"]'`,
    to: `#logoutLink = 'a.button[href="/logout"]'`,
    reaches: /securePage\.(isLoaded|logout)\b/,
  },
  {
    name: 'One query method',
    file: 'pages/LoginPage.js',
    from: 'return this.getText(this.#flashMessage);',
    to: 'return (await this.getText(this.#flashMessage)).toString();',
    reaches: /loginPage\.getFlashMessage\b/,
  },
  {
    name: 'Method called through another method',
    file: 'pages/LoginPage.js',
    from: 'await this.clearAndFill(this.#passwordInput, password);',
    to: 'await this.page.locator(this.#passwordInput).fill(password);',
    reaches: /loginPage\.(enterPassword|login)\b/,
  },
  {
    name: 'Method used by one test',
    file: 'pages/CheckboxesPage.js',
    from: 'await this.page.locator(this.#checkboxes).nth(index).click();',
    to: 'await this.page.locator(this.#checkboxes).nth(index).click({ delay: 10 });',
    reaches: /checkboxesPage\.toggle\b/,
  },
  {
    name: 'API client method',
    file: 'fixtures/apiClient.js',
    from: 'const res = await this._request.delete(`${this._baseURL}${path}`, {',
    to: 'const res = await this._request.delete(`${this._baseURL}${path}`, { timeout: 5_000,',
    reaches: /apiClient\.delete\b/,
  },
  {
    name: 'Expected message in the test data',
    file: 'utils/testData.js',
    from: `loginFailure: 'Your username is invalid!'`,
    to: `loginFailure: 'Your username is invalid'`,
    reaches: /messages\.loginFailure\b/,
  },
  {
    name: 'Shared helper in the base class',
    file: 'pages/BasePage.js',
    from: 'return (await this.page.locator(selector).textContent()).trim();',
    to: 'return (await this.page.locator(selector).innerText()).trim();',
    reaches: /(loginPage\.getFlashMessage|securePage\.(getHeading|getSubHeading))\b/,
  },
  {
    name: 'Selector of the error banner',
    file: 'pages/LoginPage.js',
    from: `#errorAlert    = '#flash.error'`,
    to: `#errorAlert    = '#flash.alert'`,
    reaches: /loginPage\.isLoginFailed\b/,
  },
  {
    name: 'Selector used by one step of login',
    file: 'pages/LoginPage.js',
    from: `#submitButton  = 'button[type="submit"]'`,
    to: `#submitButton  = 'button.radius'`,
    reaches: /loginPage\.(submit|login)\b/,
  },
  {
    name: 'Guard removed from a method',
    file: 'pages/CheckboxesPage.js',
    from: 'if (await cb.isChecked()) await cb.uncheck();',
    to: 'await cb.uncheck();',
    reaches: /checkboxesPage\.uncheck\b/,
  },
  {
    name: 'Shared credentials',
    file: 'utils/testData.js',
    from: "username: process.env.TEST_USERNAME || 'tomsmith',",
    to: "username: process.env.TEST_USERNAME || 'tom.smith',",
    reaches: /users\.valid\b/,
  },
  {
    name: 'Comment only',
    file: 'pages/LoginPage.js',
    from: '/** Click the login submit button. */',
    to: '/** Clicks the button that submits the login form. */',
    reaches: /(?!)/,
  },
];

execFileSync('npx', ['bddgen', '--config', 'playwright.bdd.config.js'], { stdio: 'inherit', shell: process.platform === 'win32' });
if (execFileSync('git', ['diff', '--name-only', 'HEAD'], { encoding: 'utf8' }).trim()) {
  throw new Error('Commit or stash your changes first: the evaluation edits files and restores them');
}
const tests = catalogue();
const rows = [];
const misses = [];
const totals = { net: 0, right: 0, missed: 0, extra: 0, candidates: 0, picked: 0 };

for (const c of cases) {
  const original = readFileSync(c.file, 'utf8');
  if (!original.includes(c.from)) throw new Error(`"${c.name}" no longer matches ${c.file}: update the case`);
  const started = Date.now();
  let result;
  try {
    writeFileSync(c.file, original.replace(c.from, () => c.to));
    result = await select(tests, 'HEAD');
  } finally {
    writeFileSync(c.file, original);
  }
  // The safety net misses nothing, but it means the model did not do its job
  const net = result.mode !== 'ai';
  const picked = new Set(result.picks.map((p) => p.test.key));
  const expected = tests.filter((t) => t.files.includes(c.file) && c.reaches.test(t.code));
  const missed = expected.filter((t) => !picked.has(t.key));
  const right = expected.length - missed.length;
  const extra = picked.size - right;
  totals.net += net ? 1 : 0;
  totals.right += right;
  totals.missed += missed.length;
  totals.extra += extra;
  totals.candidates += result.candidates;
  totals.picked += picked.size;
  misses.push(...missed.map((t) => `${c.name}: ${t.title}`));
  rows.push(`| ${c.name}${net ? ' (safety net)' : ''} | ${result.candidates} | ${expected.length} | ${picked.size} | ${missed.length} | ${extra} | ${Math.round((Date.now() - started) / 1000)} s |`);
  console.warn(rows.at(-1));
}

const summary = [
  `## ${MODEL}: ${totals.missed} missed, ${totals.extra} extra, ${totals.net} fell back to the safety net`,
  '',
  `Found ${totals.right} of ${totals.right + totals.missed} affected tests, and ran ${totals.picked} of ${totals.candidates} candidates across ${cases.length} changes.`,
  '',
  '| Change | Candidates | Affected | Picked | Missed | Extra | Time |',
  '| --- | --- | --- | --- | --- | --- | --- |',
  ...rows,
  ...(misses.length ? ['', '**Missed**', '', ...misses.map((m) => `- ${m.replace(/[<>`\n]+/g, ' ')}`)] : []),
].join('\n');
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
console.warn(`\n${summary}`);
process.exit(totals.missed > MAX_MISSED ? 1 : 0);
