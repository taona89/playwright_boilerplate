// ai/select.mjs
// ---------------------------------------------------------------------------
// Decides which tests a change needs:
//   1. Rules rule out tests that do not use any changed file.
//   2. The model reads the change and the remaining tests, and rules out more.
//   3. Safety net: anything the model gives no usable verdict on runs.
// ---------------------------------------------------------------------------

import { execFileSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { judge, prepareModel } from './model.mjs';

// A change here can alter any test, so everything runs and the model is not asked.
const RUN_ALL = [/^fixtures\/index\.js$/, /^playwright.*\.config\.js$/, /^package(-lock)?\.json$/, /^tests\/global-setup\.js$/, /^utils\/selfHealing\.js$/];
// A change here alters no test.
const IGNORE = [/\.md$/, /^docs\//, /^ai\//, /^\.github\//, /^LICENSE$/, /^\.env\.example$/, /^\.gitignore$/, /^\.dockerignore$/, /^Dockerfile$/, /^compose\.yaml$/, /^\.prettierrc$/, /^\.eslintrc\.cjs$/];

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

export async function select(tests, base, { useModel = true } = {}) {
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
  if (open.length === 0) return result('rules', picks, { candidates });

  const runOpen = (why) => open.map((test) => ({ test, why, by: 'safety net' }));
  if (!useModel) return result('rules', [...picks, ...runOpen('Uses a changed file')], { candidates });

  try {
    await prepareModel();
    const answer = await judge({
      diff: git('diff', '-U3', base, '--', ...relevant.filter((f) => !f.endsWith('.png'))).slice(0, 12_000),
      sources: relevant
        .filter((f) => /^(pages|fixtures|utils)\//.test(f) && existsSync(f))
        .map((file) => ({ file, text: readFileSync(file, 'utf8').slice(0, 8_000) })),
      tests: open,
    });
    const skipped = [];
    for (const test of open) {
      const v = answer.verdicts.get(test.key);
      if (!v) picks.push({ test, why: 'The model gave no usable answer', by: 'safety net' });
      else if (v.affected) picks.push({ test, why: v.why, by: 'AI' });
      else skipped.push({ test, why: v.why });
    }
    return result('ai', picks, { candidates, skipped, change: answer.change });
  } catch (error) {
    console.warn(`The model is unavailable, so every candidate runs: ${error.message}`);
    return result('rules', [...picks, ...runOpen('The model was unavailable')], { candidates });
  }
}
