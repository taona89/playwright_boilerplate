// ai/trace.mjs
// ---------------------------------------------------------------------------
// Exact code tracing, no AI: which members a file has (methods and selectors, or
// keys of exported objects), which members call which, and which tests reach them.
// ---------------------------------------------------------------------------

import { readFileSync } from 'fs';
import path from 'path';

const cache = new Map();

/** { kind: 'class' | 'data', name, parent, members: { name: code } } for a source file */
export function outline(file) {
  if (cache.has(file)) return cache.get(file);
  const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  let found = { kind: 'other', members: {} };

  const cls = text.match(/^(?:export )?class (\w+)(?: extends (\w+))?/m);
  if (cls) {
    const members = {};
    for (const [, name, body] of text.matchAll(/^ {2}(?:async |get )?(\w+)\([^\n]*\) \{\n([\s\S]*?)^ {2}\}/gm)) {
      if (name !== 'constructor') members[name] = body;
    }
    for (const [, field, value] of text.matchAll(/^ {2}(#\w+)\s*=([^\n]*)$/gm)) members[field] = value;
    const from = cls[2] && text.match(new RegExp(`import \\{[^}]*\\b${cls[2]}\\b[^}]*\\} from '([^']+)'`));
    found = { kind: 'class', name: cls[1], parent: from ? path.posix.join(path.posix.dirname(file), from[1]) : undefined, members };
  } else {
    const members = {};
    for (const [, object, body] of text.matchAll(/^export const (\w+)\s*=\s*\{\n([\s\S]*?)^\}/gm)) {
      const keys = [...body.matchAll(/^ {2}(\w+)\s*:/gm)];
      keys.forEach((k, i) => (members[`${object}.${k[1]}`] = body.slice(k.index, keys[i + 1]?.index)));
    }
    for (const [, name, body] of text.matchAll(/^export (?:async )?function (\w+)\([^\n]*\) \{\n([\s\S]*?)^\}/gm)) members[name] = body;
    if (Object.keys(members).length > 0) found = { kind: 'data', members };
  }
  cache.set(file, found);
  return found;
}

/** Files change during an evaluation, so the cache must be dropped between cases. */
export const forget = () => cache.clear();

/** The file that defines a method for a class, following `extends`. */
function definedIn(file, method) {
  for (let f = file; f; f = outline(f).parent) if (outline(f).members[method] !== undefined) return f;
  return undefined;
}

/**
 * Adds every method that uses an altered selector or calls an altered method, however indirectly.
 * `altered` maps 'file#member' to why it is altered.
 */
export function spread(altered, classFiles) {
  const all = new Map(altered);
  for (let grew = true; grew; ) {
    grew = false;
    for (const file of classFiles) {
      for (const [method, body] of Object.entries(outline(file).members)) {
        const id = `${file}#${method}`;
        if (all.has(id)) continue;
        const call = [...body.matchAll(/\bthis\.(\w+)\(/g)].map((m) => m[1]).find((m) => all.has(`${definedIn(file, m)}#${m}`));
        const field = [...body.matchAll(/\bthis\.(#\w+)/g)].map((m) => m[1]).find((f) => all.has(`${file}#${f}`));
        if (field) {
          all.set(id, `${method}() uses ${field}`);
          grew = true;
        } else if (call) {
          all.set(id, `${method}() calls ${call}()`);
          grew = true;
        }
      }
    }
  }
  return all;
}

/** Why a test reaches an altered member, or undefined when it does not. */
export function reaches(test, altered, fixtures) {
  for (const [, fixture, method] of test.code.matchAll(/\b(\w+)\.(\w+)\b/g)) {
    const file = fixtures[fixture] && definedIn(fixtures[fixture], method);
    if (file && altered.has(`${file}#${method}`)) return `Calls ${fixture}.${method}()${altered.get(`${file}#${method}`) === '' ? '' : `; ${altered.get(`${file}#${method}`)}`}`;
  }
  for (const id of altered.keys()) {
    const file = id.slice(0, id.indexOf('#'));
    const member = id.slice(file.length + 1);
    if (outline(file).kind === 'data' && test.files.includes(file) && new RegExp(`\\b${member.replace('.', '\\.')}\\b`).test(test.code)) return `Uses ${member}`;
  }
  return undefined;
}
