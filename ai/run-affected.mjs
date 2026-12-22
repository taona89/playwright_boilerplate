// ai/run-affected.mjs
// ---------------------------------------------------------------------------
// Picks the tests a change affects, then runs them.
//
//   npm run test:affected                      changes since the main branch
//   BASE_REF=HEAD~1 npm run test:affected      changes since another commit
//   npm run test:affected -- --dry-run         show the picks, run nothing
//   npm run test:affected -- --no-ai           rules only
// ---------------------------------------------------------------------------

import { execFileSync, spawnSync } from 'child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'fs';
import { catalogue } from './catalogue.mjs';
import { MODEL } from './model.mjs';
import { select } from './select.mjs';

const flags = process.argv.slice(2);
const npx = (args) => spawnSync('npx', args, { stdio: 'inherit', shell: process.platform === 'win32' }).status ?? 1;

if (npx(['bddgen', '--config', 'playwright.bdd.config.js']) !== 0) process.exit(1);

const base = execFileSync('git', ['merge-base', process.env.BASE_REF || 'origin/master', 'HEAD'], { encoding: 'utf8' }).trim();
const started = Date.now();
const result = await select(catalogue(), base, { useModel: !flags.includes('--no-ai') });
const seconds = Math.round((Date.now() - started) / 1000);

const cell = (s) => String(s).replace(/[|<>`\r\n]+/g, ' ').trim();
const headline = `${result.picks.length} of ${result.total} tests picked`;
const summary = [
  `## ${headline}`,
  '',
  result.mode === 'ai' && `Rules narrowed ${result.total} tests to ${result.candidates}. ${MODEL} read the change and picked from those, in ${seconds} seconds.`,
  result.mode === 'none' && 'The change touches no test code.',
  result.change && `\n**What changed, as the model read it:** ${cell(result.change)}`,
  '',
  result.picks.length > 0 && '| Test | Picked by | Why |\n| --- | --- | --- |',
  ...result.picks.map((p) => `| ${cell(p.test.title)} | ${p.by} | ${cell(p.why)} |`),
  '',
  result.skipped?.length > 0 &&
    `<details><summary>${result.skipped.length} candidates the model ruled out</summary>\n\n| Test | Why |\n| --- | --- |\n${result.skipped.map((s) => `| ${cell(s.test.title)} | ${cell(s.why)} |`).join('\n')}\n\n</details>`,
]
  .filter((l) => l !== false && l !== undefined)
  .join('\n');

mkdirSync('reports', { recursive: true });
writeFileSync('reports/ai-selection.md', summary + '\n');
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
console.warn(`\n${summary}\n`);

if (flags.includes('--dry-run') || result.picks.length === 0) process.exit(0);

let failed = 0;
for (const config of [undefined, 'playwright.bdd.config.js']) {
  const where = result.picks.filter((p) => p.test.config === config).map((p) => p.test.key);
  if (where.length > 0) failed ||= npx(['playwright', 'test', ...(config ? [`--config=${config}`] : []), ...where]);
}
process.exit(failed);
