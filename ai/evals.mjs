// ai/evals.mjs
// ---------------------------------------------------------------------------
// Tests the tester: makes known changes, asks the model for its picks and compares
// them with the right answer. A missed test is a failure. An extra test only costs time.
//
//   npm run test:ai            run the evaluation
//   AI_MODEL=... npm run test:ai   compare another model
//
// The right answer comes from the code, not the model: `reaches` matches the calls that
// run the changed lines.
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
const totals = { right: 0, missed: 0, extra: 0, candidates: 0, picked: 0 };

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
  if (result.mode !== 'ai') throw new Error(`"${c.name}" was not decided by the model (${result.mode})`);
  const picked = new Set(result.picks.map((p) => p.test.key));
  const expected = tests.filter((t) => t.files.includes(c.file) && c.reaches.test(t.code));
  const missed = expected.filter((t) => !picked.has(t.key));
  const right = expected.length - missed.length;
  const extra = picked.size - right;
  totals.right += right;
  totals.missed += missed.length;
  totals.extra += extra;
  totals.candidates += result.candidates;
  totals.picked += picked.size;
  misses.push(...missed.map((t) => `${c.name}: ${t.title} (${result.skipped.find((s) => s.test.key === t.key)?.why})`));
  rows.push(`| ${c.name} | ${result.candidates} | ${expected.length} | ${picked.size} | ${missed.length} | ${extra} | ${Math.round((Date.now() - started) / 1000)} s |`);
  console.warn(rows.at(-1));
}

const summary = [
  `## ${MODEL}: ${totals.missed} missed, ${totals.extra} extra`,
  '',
  `Found ${totals.right} of ${totals.right + totals.missed} affected tests, and ran ${totals.picked} of ${totals.candidates} candidates.`,
  '',
  '| Change | Candidates | Affected | Picked | Missed | Extra | Time |',
  '| --- | --- | --- | --- | --- | --- | --- |',
  ...rows,
  ...(misses.length ? ['', '**Missed**', '', ...misses.map((m) => `- ${m.replace(/[<>`\n]+/g, ' ')}`)] : []),
].join('\n');
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
console.warn(`\n${summary}`);
process.exit(totals.missed > MAX_MISSED ? 1 : 0);
