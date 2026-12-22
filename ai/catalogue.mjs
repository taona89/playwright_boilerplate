// ai/catalogue.mjs
// ---------------------------------------------------------------------------
// Lists every test with the code it runs and the files it depends on.
// No AI here: this is what lets the rules in select.mjs rule tests out safely.
// ---------------------------------------------------------------------------

import { execFileSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import path from 'path';

const FIXTURES = 'fixtures/index.js';
const BDD_CONFIG = 'playwright.bdd.config.js';

const read = (file) => readFileSync(file, 'utf8');
const posix = (file) => file.split(path.sep).join('/');

/** Local files a file imports, directly or through other files. */
function imports(file, seen = new Set()) {
  for (const [, target] of read(file).matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const found = posix(path.join(path.dirname(file), target));
    // fixtures/index.js imports every page object. Following it would make every test depend on
    // everything, so page objects are added per test instead, by the fixtures the test names.
    if (seen.has(found) || found === FIXTURES || !existsSync(found)) continue;
    seen.add(found);
    imports(found, seen);
  }
  return seen;
}

/** { loginPage: 'pages/LoginPage.js', ... } read from fixtures/index.js, plus the API client */
export function pageFixtures() {
  const source = read(FIXTURES);
  const files = Object.fromEntries(
    [...source.matchAll(/import\s*\{\s*(\w+)\s*\}\s*from\s*'(\.[^']+)'/g)].map(([, name, target]) => [
      name,
      posix(path.join(path.dirname(FIXTURES), target)),
    ]),
  );
  const pages = Object.fromEntries(
    [...source.matchAll(/(\w+): async \(\{ page \}, use\) => \{\s*await use\(new (\w+)\(/g)].map(([, fixture, cls]) => [
      fixture,
      files[cls],
    ]),
  );
  return { ...pages, apiClient: 'fixtures/apiClient.js' };
}

/** The statement that starts on a line (1-based), up to the line that closes it at the same indent. */
function statement(lines, start) {
  const indent = lines[start - 1].match(/^\s*/)[0];
  let end = start;
  while (end < lines.length && !new RegExp(`^${indent}\\}.*\\);?\\s*$`).test(lines[end - 1])) end++;
  return { start, end, code: lines.slice(start - 1, end).join('\n') };
}

/** Step definitions as { pattern, code }, so a BDD test can show what its steps really do. */
function stepDefinitions(files) {
  return files.flatMap((file) => {
    const lines = read(file).split(/\r?\n/);
    return lines.flatMap((line, i) => {
      const text = line.match(/^(?:Given|When|Then|And)\('([^']+)'/)?.[1];
      if (!text) return [];
      const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(`^${escaped.replace(/\\\{string\\\}/g, '"[^"]*"').replace(/\\\{int\\\}/g, '\\d+')}$`);
      return [{ pattern, file, code: statement(lines, i + 1).code }];
    });
  });
}

function listTests(config) {
  const args = ['playwright', 'test', '--list', '--reporter=json', ...(config ? [`--config=${config}`] : [])];
  const out = execFileSync('npx', args, { encoding: 'utf8', maxBuffer: 64e6, shell: process.platform === 'win32' });
  const report = JSON.parse(out.slice(out.indexOf('{')));
  const root = posix(path.relative(process.cwd(), report.config.rootDir));
  const tests = new Map(); // one entry per test, however many browsers it runs on
  const walk = (suite, titles) => {
    for (const spec of suite.specs ?? []) {
      const file = posix(path.join(root, spec.file));
      const key = `${file}:${spec.line}`;
      if (!tests.has(key)) tests.set(key, { key, file, line: spec.line, title: [...titles, spec.title].join(' > '), runs: 0 });
      tests.get(key).runs += spec.tests.length;
    }
    for (const child of suite.suites ?? []) walk(child, [...titles, child.title]);
  };
  for (const file of report.suites) walk(file, []);
  return [...tests.values()];
}

export function catalogue() {
  const fixtures = pageFixtures();
  const bdd = { config: BDD_CONFIG, tests: listTests(BDD_CONFIG) };
  const standard = { config: undefined, tests: listTests() };
  const steps = stepDefinitions(['features/steps/loginSteps.js', 'features/steps/checkboxesSteps.js']);

  return [standard, bdd].flatMap(({ config, tests }) =>
    tests.map((test) => {
      const lines = read(test.file).split(/\r?\n/);
      const own = statement(lines, test.line);
      const hooks = lines.flatMap((l, i) => (/^\s*test\.beforeEach\(/.test(l) ? [statement(lines, i + 1).code] : []));
      let code = [...hooks, own.code].join('\n');
      let source = test.file;

      if (config) {
        source = read(test.file).match(/Generated from: (\S+)/)[1];
        const texts = [...code.matchAll(/await \w+\(("(?:[^"\\]|\\.)*")/g)].map(([, t]) => JSON.parse(t));
        const used = [...new Set(texts.map((t) => steps.find((s) => s.pattern.test(t))).filter(Boolean))];
        code = [`// ${texts.join('\n// ')}`, ...used.map((s) => s.code)].join('\n');
        test.steps = [...new Set(used.map((s) => s.file))];
      }

      const files = new Set([source, ...(test.steps ?? []), ...(config ? [] : imports(test.file))]);
      for (const [fixture, file] of Object.entries(fixtures)) {
        if (new RegExp(`\\b${fixture}\\b`).test(code)) [file, ...imports(file)].forEach((f) => files.add(f));
      }
      return { ...test, config, source, code, range: config ? null : [own.start, own.end], files: [...files] };
    }),
  );
}
