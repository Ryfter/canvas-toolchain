#!/usr/bin/env node
/**
 * check-front-matter.mjs — a hand-rolled /^---/ fence split misses CRLF.
 *
 * Readers then return empty or throw, and writers that keep the whole file as
 * the body duplicate the fence. Use splitFrontMatter from
 * @canvas-toolchain/shared-types.
 *
 *   node scripts/check-front-matter.mjs
 *   node scripts/check-front-matter.mjs --self-test
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HELPER = 'packages/shared-types/src/front-matter.ts';
const FENCE = /\/\^---/;

export function frontMatterViolations(rel, text) {
  if (rel === HELPER || rel === 'scripts/check-front-matter.mjs') return [];
  if (/\.(?:test|spec)\./.test(rel) || rel.includes('/tests/')) return [];
  const out = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const t = raw.trim();
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return;
    if (FENCE.test(raw)) {
      out.push({
        line: i + 1,
        rule: 'hand-rolled front-matter fence. Use splitFrontMatter from @canvas-toolchain/shared-types.',
      });
    }
  });
  return out;
}

function selfTest() {
  const cases = [
    ['LF-only aias fence', 'packages/canvas-design-studio/src/course/aias_config.ts',
      'const FM_PATTERN = /^---\\n([\\s\\S]*?)\\n---\\n?([\\s\\S]*)$/;', true],
    ['quiz fence added in a2c4696', 'packages/command-and-control/src/tools/quiz/parse.ts',
      'const FM_PATTERN = /^---\\r?\\n([\\s\\S]*?)\\r?\\n---\\r?\\n?/;', true],
    ['canonical helper is the implementation', HELPER,
      'const FM_PATTERN = /^---[ \\t]*\\r?\\n(?:([\\s\\S]*?)\\r?\\n)?---[ \\t]*(?:\\r?\\n([\\s\\S]*))?$/;', false],
    ['a test assertion is not a parser', 'packages/canvas-design-studio/tests/import-course.test.ts',
      'expect(overview).toMatch(/^---\\n/);', false],
  ];
  let bad = 0;
  for (const [name, rel, text, expectHit] of cases) {
    const got = frontMatterViolations(rel, text).length > 0;
    if (got !== expectHit) {
      bad++;
      console.log(`FAIL ${name}`);
    } else {
      console.log(`ok   ${name}`);
    }
  }
  console.log(bad === 0 ? `self-test passed (${cases.length} cases)` : `self-test FAILED (${bad})`);
  return bad === 0 ? 0 : 1;
}

function main() {
  if (process.argv.includes('--self-test')) process.exit(selfTest());
  const files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
  let bad = 0;
  for (const rel of files) {
    if (!/\.(?:ts|mjs)$/.test(rel)) continue;
    let text;
    try { text = readFileSync(join(ROOT, rel), 'utf8'); } catch { continue; }
    for (const v of frontMatterViolations(rel, text)) {
      bad++;
      console.error(`${rel}:${v.line}: ${v.rule}`);
    }
  }
  if (bad) {
    console.error(`\ncheck-front-matter: ${bad} violation(s).`);
    process.exit(1);
  }
  console.log(`check-front-matter: clean (${files.length} files scanned)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
