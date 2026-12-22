#!/usr/bin/env node
/**
 * check-canvas-pagination.mjs — a local Link rel="next" parser drifts.
 *
 * The off-origin refusal has to be one function. Quiz shipped a different
 * error code, and later clients copied the parser again. Use
 * parseNextCanvasLink. The published Announcements bundle is hash-pinned, so
 * its source copy stays until the next module version.
 *
 *   node scripts/check-canvas-pagination.mjs
 *   node scripts/check-canvas-pagination.mjs --self-test
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COPIES = [
  'packages/shared-types/src/canvas-pagination.ts',
  'packages/module-contract/src/canvas-pagination.ts',
];
const ALLOWED = new Set([
  ...COPIES,
  'scripts/check-canvas-pagination.mjs',
  'packages/module-announcements/src/canvas.ts',
]);
const LOCAL = /function parseNextLink\b|rel="next"/;

export function paginationViolations(rel, text) {
  if (ALLOWED.has(rel) || /\.(?:test|spec)\./.test(rel) || rel.includes('/tests/')) return [];
  const out = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const t = raw.trim();
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return;
    if (LOCAL.test(raw)) {
      out.push({
        line: i + 1,
        rule: 'local Canvas pagination. Use parseNextCanvasLink (CANVAS_PAGINATION_OFF_HOST).',
      });
    }
  });
  return out;
}

function selfTest() {
  const cases = [
    ['quiz parser from a2c4696', 'packages/command-and-control/src/tools/quiz/canvas_fetch.ts',
      'function parseNextLink(linkHeader: string | null): string | undefined {', true],
    ['shell-ready parser from 9180883', 'packages/command-and-control/src/tools/shell_ready/fetch_graph.ts',
      'if (part.includes(\'rel="next"\')) {', true],
    ['helper is the implementation', COPIES[0],
      'if (!part.includes(\'rel="next"\')) continue;', false],
    ['published announcements snapshot stays', 'packages/module-announcements/src/canvas.ts',
      'function parseNextLink(link: string | null): string | undefined {', false],
  ];
  let bad = 0;
  for (const [name, rel, text, expectHit] of cases) {
    const got = paginationViolations(rel, text).length > 0;
    if (got !== expectHit) {
      bad++;
      console.log(`FAIL ${name}`);
    } else {
      console.log(`ok   ${name}`);
    }
  }
  const copies = COPIES.map((rel) => readFileSync(join(ROOT, rel), 'utf8'));
  if (new Set(copies).size !== 1) {
    bad++;
    console.log('FAIL canvas-pagination.ts copies differ. Keep shared-types and module-contract identical.');
  } else {
    console.log('ok   canvas-pagination.ts copies match');
  }
  console.log(bad === 0 ? `self-test passed (${cases.length + 1} cases)` : `self-test FAILED (${bad})`);
  return bad === 0 ? 0 : 1;
}

function main() {
  if (process.argv.includes('--self-test')) process.exit(selfTest());
  const files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
  let bad = 0;
  for (const rel of files) {
    if (!rel.endsWith('.ts')) continue;
    let text;
    try { text = readFileSync(join(ROOT, rel), 'utf8'); } catch { continue; }
    for (const v of paginationViolations(rel, text)) {
      bad++;
      console.error(`${rel}:${v.line}: ${v.rule}`);
    }
  }
  const copies = COPIES.map((rel) => readFileSync(join(ROOT, rel), 'utf8'));
  if (new Set(copies).size !== 1) {
    bad++;
    console.error('canvas-pagination.ts copies differ. Keep packages/shared-types and packages/module-contract identical, then import parseNextCanvasLink.');
  }
  if (bad) {
    console.error(`\ncheck-canvas-pagination: ${bad} violation(s).`);
    process.exit(1);
  }
  console.log(`check-canvas-pagination: clean (${files.length} files scanned)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
