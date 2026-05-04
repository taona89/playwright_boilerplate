// utils/selfHealing.js
// ---------------------------------------------------------------------------
// SelfHealer — on test failure:
//   1. Screenshots the page
//   2. Captures a stripped DOM snapshot
//   3. Analyses every significant element and ranks XPath candidates
//   4. Identifies which elements the failed selector was targeting
//   5. Picks the best XPath from the hierarchy and rewrites the POM source file
//
// Output per failure — reports/self-healing/<timestamp>-<test-name>/
//   report.json            ← summary + auto-fix result
//   xpath-candidates.json  ← all ranked candidates
//   dom-snapshot.html      ← style-stripped HTML
//   screenshot.png         ← full-page capture
// ---------------------------------------------------------------------------

import { writeFileSync, readFileSync, readdirSync, mkdirSync } from 'fs';
import { join, resolve } from 'path';

// ── XPath hierarchy norm ───────────────────────────────────────────────────
export const XPATH_HIERARCHY = [
  { priority: 1,  strategy: 'data-testid',  type: 'attr',      attr: 'data-testid'  },
  { priority: 2,  strategy: 'data-test',    type: 'attr',      attr: 'data-test'    },
  { priority: 3,  strategy: 'data-cy',      type: 'attr',      attr: 'data-cy'      },
  { priority: 4,  strategy: 'aria-label',   type: 'attr',      attr: 'aria-label'   },
  { priority: 5,  strategy: 'id',           type: 'attr',      attr: 'id'           },
  { priority: 6,  strategy: 'name',         type: 'attr',      attr: 'name'         },
  { priority: 7,  strategy: 'placeholder',  type: 'attr',      attr: 'placeholder'  },
  { priority: 8,  strategy: 'role+text',    type: 'role-text'                       },
  { priority: 9,  strategy: 'text-content', type: 'text'                            },
  { priority: 10, strategy: 'class+tag',    type: 'class'                           },
  { priority: 11, strategy: 'structural',   type: 'structural'                      },
];

// Directories scanned when looking for the failed selector to replace.
const SOURCE_DIRS = ['pages', 'features/steps'];
const OUTPUT_DIR  = 'reports/self-healing';

export class SelfHealer {
  #page;

  constructor(page) {
    this.#page = page;
    mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  async heal({ testName, error }) {
    const ts   = new Date().toISOString().replace(/[:.]/g, '-');
    const slug = testName.replace(/[^a-z0-9]/gi, '_').slice(0, 50);
    const dir  = join(OUTPUT_DIR, `${ts}-${slug}`);
    mkdirSync(dir, { recursive: true });

    const failedLocator = this.#extractLocator(error?.message);

    await this.#page.screenshot({ path: join(dir, 'screenshot.png'), fullPage: true });

    const domSnapshot               = await this.#strippedDom();
    const { allCandidates, matched } = await this.#analyse(failedLocator);

    // ── Auto-fix ────────────────────────────────────────────────────────────
    const autoFix = failedLocator && matched.length
      ? await this.#applyFix(failedLocator, matched)
      : { applied: false, reason: failedLocator ? 'no DOM elements matched the failed selector' : 'could not extract selector from error' };

    const report = {
      timestamp:          new Date().toISOString(),
      test:               testName,
      url:                this.#page.url(),
      error:              error?.message ?? String(error),
      failedLocator,
      xpathHierarchyNorm: XPATH_HIERARCHY.map(({ priority, strategy }) => ({ priority, strategy })),
      autoFix,
    };

    writeFileSync(join(dir, 'report.json'),           JSON.stringify(report,        null, 2), 'utf-8');
    writeFileSync(join(dir, 'xpath-candidates.json'), JSON.stringify(allCandidates, null, 2), 'utf-8');
    writeFileSync(join(dir, 'dom-snapshot.html'),     domSnapshot,                            'utf-8');

    const status = autoFix.applied ? `auto-fixed → ${autoFix.pickedXpath}` : `no fix applied (${autoFix.reason})`;
    console.warn(`\n[SelfHealing] "${testName}" — ${status}\n  report: ${dir}\n`);
    return dir;
  }

  // ── Private: DOM analysis ──────────────────────────────────────────────────

  async #strippedDom() {
    return (await this.#page.content())
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/\s+style="[^"]*"/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Single evaluate call — returns all candidates + elements matched by failedLocator.
  async #analyse(failedLocator) {
    return this.#page.evaluate(({ hierarchy, failedLocator }) => {

      function structuralXPath(el) {
        if (el.id) return `//*[@id="${el.id}"]`;
        const parts = [];
        let node = el;
        while (node && node.nodeType === Node.ELEMENT_NODE && node !== document.body) {
          const tag      = node.tagName.toLowerCase();
          const siblings = node.parentElement
            ? [...node.parentElement.children].filter(c => c.tagName === node.tagName)
            : [];
          const idx = siblings.indexOf(node) + 1;
          parts.unshift(siblings.length > 1 ? `${tag}[${idx}]` : tag);
          node = node.parentElement;
        }
        return '//' + parts.join('/');
      }

      function buildXPaths(el, hierarchy) {
        const tag  = el.tagName.toLowerCase();
        const role = el.getAttribute('role');
        const text = el.textContent?.trim().replace(/\s+/g, ' ') ?? '';
        const out  = [];

        for (const h of hierarchy) {
          switch (h.type) {
            case 'attr': {
              const val = el.getAttribute(h.attr);
              if (val) out.push({ priority: h.priority, strategy: h.strategy, xpath: `//*[@${h.attr}="${val}"]` });
              break;
            }
            case 'role-text':
              if (role && text && text.length < 80)
                out.push({ priority: h.priority, strategy: h.strategy, xpath: `//*[@role="${role}" and normalize-space(.)="${text}"]` });
              break;
            case 'text':
              if (text && text.length < 80)
                out.push({ priority: h.priority, strategy: h.strategy, xpath: `//*[normalize-space(text())="${text}"]` });
              break;
            case 'class': {
              const stable = [...el.classList]
                .filter(c => !/^(active|disabled|hover|focus|selected|open|is-)/.test(c))
                .slice(0, 1);
              if (stable.length)
                out.push({ priority: h.priority, strategy: h.strategy, xpath: `//${tag}[contains(@class,"${stable[0]}")]` });
              break;
            }
            case 'structural':
              out.push({ priority: h.priority, strategy: h.strategy, xpath: structuralXPath(el) });
              break;
          }
        }
        return out.sort((a, b) => a.priority - b.priority);
      }

      function toCandidate(el, hierarchy) {
        const xpaths = buildXPaths(el, hierarchy);
        return {
          tag:          el.tagName.toLowerCase(),
          type:         el.getAttribute('type') ?? null,
          text:         el.textContent?.trim().slice(0, 80) || null,
          bestStrategy: xpaths[0]?.strategy ?? null,
          bestXpath:    xpaths[0]?.xpath    ?? null,
          xpaths,
        };
      }

      // All significant elements
      const QUERY = 'input,button,a,select,textarea,h1,h2,h3,h4,h5,h6,label,[data-testid],[aria-label],[role],[id]';
      const seen  = new Set();
      const allCandidates = [];
      for (const el of document.querySelectorAll(QUERY)) {
        if (seen.has(el)) continue;
        seen.add(el);
        const c = toCandidate(el, hierarchy);
        if (c.xpaths.length) allCandidates.push(c);
      }

      // Elements that the failing selector was actually targeting
      let matched = [];
      if (failedLocator) {
        try {
          matched = [...document.querySelectorAll(failedLocator)]
            .map(el => toCandidate(el, hierarchy))
            .filter(c => c.xpaths.length);
        } catch { /* invalid CSS selector — skip */ }
      }

      return { allCandidates, matched };
    }, { hierarchy: XPATH_HIERARCHY, failedLocator });
  }

  // ── Private: auto-fix ──────────────────────────────────────────────────────

  async #applyFix(failedLocator, matched) {
    // Pick the candidate whose best XPath has the lowest priority number.
    const best = matched.reduce((a, b) =>
      (a.xpaths[0]?.priority ?? 99) <= (b.xpaths[0]?.priority ?? 99) ? a : b
    );

    if (!best.bestXpath) return { applied: false, reason: 'no valid XPath could be generated for the matched element' };

    const updatedFiles = this.#rewriteSelector(failedLocator, best.bestXpath);

    return {
      applied:      updatedFiles.length > 0,
      pickedXpath:  best.bestXpath,
      strategy:     best.bestStrategy,
      reason:       updatedFiles.length ? undefined : 'selector string not found in any source file',
      updatedFiles,
    };
  }

  // Scans SOURCE_DIRS for JS files containing the failed selector and replaces it.
  #rewriteSelector(oldSelector, newXpath) {
    const updated = [];

    for (const srcDir of SOURCE_DIRS) {
      const dir = resolve(srcDir);
      let files = [];
      try { files = this.#jsFiles(dir); } catch { continue; }

      for (const file of files) {
        const original = readFileSync(file, 'utf-8');
        // Replace both single- and double-quoted occurrences.
        const rewritten = original
          .replaceAll(`'${oldSelector}'`, `'${newXpath}'`)
          .replaceAll(`"${oldSelector}"`, `"${newXpath}"`);

        if (rewritten !== original) {
          writeFileSync(file, rewritten, 'utf-8');
          updated.push(file);
        }
      }
    }

    return updated;
  }

  #jsFiles(dir) {
    const results = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) results.push(...this.#jsFiles(full));
      else if (entry.name.endsWith('.js')) results.push(full);
    }
    return results;
  }

  #extractLocator(message = '') {
    const m = message.match(/locator\('([^']+)'\)/);
    return m ? m[1] : null;
  }
}
