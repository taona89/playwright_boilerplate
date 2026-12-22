// ai/select.mjs
// ---------------------------------------------------------------------------
// Decides which tests a change needs:
//   1. Rules rule out tests that use no changed file.
//   2. The model reads the change and says which methods, selectors or values it alters.
//   3. Tracing finds the tests that reach those, directly or through other methods.
//   4. Safety net: if the model fails, or sees no effect in a change to code, every
//      candidate runs.
// ---------------------------------------------------------------------------

import { execFileSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { pageFixtures } from './catalogue.mjs';
import { prepareModel, whatChanged } from './model.mjs';
import { forget, outline, reaches, spread } from './trace.mjs';

// A change here can alter any test, so everything runs and the model is not asked.
const RUN_ALL = [/^fixtures\/index\.js$/, /^playwright.*\.config\.js$/, /^package(-lock)?\.json$/, /^tests\/global-setup\.js$/, /^utils\/selfHealing\.js$/];
// A change here alters no test.
const IGNORE = [/\.md$/, /^docs\//, /^ai\//, /^\.github\//, /^LICENSE$/, /^\.env\.example$/, /^\.gitignore$/, /^\.dockerignore$/, /^Dockerfile$/, /^compose\.yaml$/, /^\.prettierrc$/, /^\.eslintrc\.cjs$/];

// Files whose members the model rules on. A change to any other test file runs its candidates.
const TRACED = /^(pages|fixtures|utils)\//;

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64e6 });
const matches = (list, file) => list.some((re) => re.test(file));

/** Lines a diff adds or edits, per file: { 'tests/a.spec.js': [12, 13] } */
function changedLines(base) {
  const lines = {};
  let file;
  for (const l of git('diff', '-U0', base).split('\n')) {
    if (l.startsWith('+++ ')) file = l.startsWith('+++ b/') ? l.slice(6).trim() : undefined;
    const hunk = file && l.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/);
    if (hunk) {
      const from = Number(hunk[1]);
      const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
      // A pure deletion has count 0: mark the line it follows
      (lines[file] ??= []).push(...Array.from({ length: Math.max(count, 1) }, (_, i) => from + i));
    }
  }
  return lines;
}

/** True when a file's diff changes more than comments and blank lines. */
function changesCode(diff) {
  return diff.split('\n').some((l) => /^[+-](?![+-]{2} )/.test(l) && !/^[+-]\s*(\/\/|\/\*|\*( |\/|$)|$)/.test(l));
}

export async function select(tests, base, { useModel = true } = {}) {
  forget();
  const changed = git('diff', '--name-only', base).split('\n').filter(Boolean);
  const relevant = changed.filter((f) => !matches(IGNORE, f));
  const result = (mode, picks, extra = {}) => ({ mode, changed, total: tests.length, candidates: picks.length, picks, ...extra });
  const all = (why) => result('all', tests.map((test) => ({ test, why, by: 'rule' })));

  if (relevant.length === 0) return result('none', []);

  const global = relevant.find((f) => matches(RUN_ALL, f));
  if (global) return all(`${global} can alter any test`);

  // A file no test is known to use may still matter, so do not guess
  const known = new Set(tests.flatMap((t) => t.files));
  const snapshotSpec = (f) => f.match(/^snapshots\/(.+\.spec\.js)-snapshots\//)?.[1];
  const unknown = relevant.find((f) => !known.has(f) && !snapshotSpec(f));
  if (unknown) return all(`${unknown} is not linked to any test, so its effect is unknown`);

  const lines = changedLines(base);
  const specs = new Set(relevant.map(snapshotSpec).filter(Boolean).map((s) => `tests/${s}`));
  const picks = [];
  const open = [];
  for (const test of tests) {
    const edited = test.range && lines[test.file]?.some((n) => n >= test.range[0] && n <= test.range[1]);
    if (edited) picks.push({ test, why: 'The test itself changed', by: 'rule' });
    else if (specs.has(test.file)) picks.push({ test, why: 'Its screenshot baselines changed', by: 'rule' });
    else if (test.files.some((f) => relevant.includes(f))) open.push(test);
  }
  const candidates = picks.length + open.length;
  const runRest = (why, by = 'safety net') => open.filter((t) => !picks.some((p) => p.test === t)).map((test) => ({ test, why, by }));
  if (open.length === 0) return result('rules', picks, { candidates });
  if (!useModel) return result('rules', [...picks, ...runRest('Uses a changed file', 'rule')], { candidates });

  const sources = relevant.filter((f) => TRACED.test(f) && existsSync(f));
  // Specs, features and steps: every candidate that uses the file runs
  for (const test of open) {
    const file = test.files.find((f) => relevant.includes(f) && !sources.includes(f));
    if (file) picks.push({ test, why: `Uses ${file}`, by: 'rule' });
  }
  if (sources.length === 0) return result('rules', picks, { candidates });

  try {
    if (sources.some((f) => changesCode(git('diff', base, '--', f)))) await prepareModel();
    const altered = new Map();
    const changes = [];
    for (const file of sources) {
      const members = Object.keys(outline(file).members);
      if (members.length === 0) throw new Error(`${file} has no methods, selectors or values to rule on`);
      const diff = git('diff', '-U3', base, '--', file);
      if (!changesCode(diff)) {
        changes.push({ file, change: 'Only comments or blank lines changed.', altered: [] });
        continue;
      }
      if (diff.length > 12_000) throw new Error(`the change to ${file} is too large to judge`);
      const answer = await whatChanged({ file, text: readFileSync(file, 'utf8'), diff, members });
      if (answer.altered.length === 0) throw new Error(`the model saw no effect in a change to the code of ${file}`);
      answer.altered.forEach((m) => altered.set(`${file}#${m}`, ''));
      changes.push({ file, ...answer });
    }
    const fixtures = pageFixtures();
    const classes = [...new Set(tests.flatMap((t) => t.files))].filter((f) => TRACED.test(f) && outline(f).kind === 'class');
    const reachable = spread(altered, classes);
    for (const test of open.filter((t) => !picks.some((p) => p.test === t))) {
      const why = reaches(test, reachable, fixtures);
      if (why) picks.push({ test, why, by: 'AI' });
    }
    return result('ai', picks, { candidates, changes });
  } catch (error) {
    console.warn(`Every candidate runs, because ${error.message}`);
    return result('safety net', [...picks, ...runRest(`Safety net: ${error.message}`)], { candidates });
  }
}
