#!/usr/bin/env node
/**
 * check-sort-comparators.mjs — timestamp sorts must be a total order.
 *
 * Same-millisecond ties over readdirSync input made findMostRecentPrior return
 * the oldest semester and let the filesystem choose which snapshot
 * computePruneList deleted (2c6f454, PR #141). A comparator that returns
 * -1 when the keys are equal is not a strict weak ordering.
 *
 *   node scripts/check-sort-comparators.mjs
 *   node scripts/check-sort-comparators.mjs --self-test
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TIMESTAMP = /\b(?:mtime(?:Ms)?|publishedAt|registeredAt|lastUpdatedAt|updatedAt|createdAt)\b/;
const NEVER_ZERO = /\?\s*1\s*:\s*-1/;

export function sortViolations(rel, text) {
  if (!/\.(?:ts|tsx|go|mjs)$/.test(rel) || /\.(?:test|spec)\./.test(rel) || rel.includes('/tests/')) {
    return [];
  }
  const lines = text.split(/\r?\n/);
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (NEVER_ZERO.test(lines[i]) && !lines[i].trim().startsWith('//') && !lines[i].trim().startsWith('*')) {
      out.push({
        line: i + 1,
        rule: 'comparator never returns 0 when the keys are equal. Return 0, or use compareByTimestamp from @canvas-toolchain/shared-types.',
      });
    }
    if (!lines[i].includes('.sort(') && !lines[i].includes('.sort (')) continue;
    const window = lines.slice(i, i + 8).join('\n');
    const end = window.indexOf(');');
    const body = end === -1 ? window : window.slice(0, end);
    if (TIMESTAMP.test(body) && !body.includes('compareByTimestamp')) {
      out.push({
        line: i + 1,
        rule: 'timestamp sort must use compareByTimestamp from @canvas-toolchain/shared-types so the tie-break key is required.',
      });
    }
  }
  return out;
}

function selfTest() {
  const cases = [
    ['2c6f454 pruning before the tie-break', 'packages/command-and-control/src/tools/publish/pruning.ts',
      '.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));', true],
    ['snapshot_store never-zero comparator', 'packages/command-and-control/src/tools/publish/snapshot_store.ts',
      'candidates.sort((a, b) => a.state.lastUpdatedAt < b.state.lastUpdatedAt ? 1 : -1);', true],
    ['page-io mtime without a tie-break', 'packages/canvas-design-studio/src/tools/page-io.ts',
      '.sort((a, b) => b.mtime - a.mtime);', true],
    ['compareByTimestamp is the allowed form', 'packages/command-and-control/src/tools/publish/pruning.ts',
      '.sort((a, b) => compareByTimestamp(a.publishedAt, b.publishedAt, a.snapshotId, b.snapshotId, \'desc\'));', false],
    ['position sort is not a timestamp', 'packages/canvas-design-studio/src/tools/import-course.ts',
      '.sort((a, b) => a.position - b.position);', false],
  ];
  let bad = 0;
  for (const [name, rel, text, expectHit] of cases) {
    const got = sortViolations(rel, text).length > 0;
    const ok = got === expectHit;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
  }
  console.log(bad === 0 ? `self-test passed (${cases.length} cases)` : `self-test FAILED (${bad})`);
  return bad === 0 ? 0 : 1;
}

function main() {
  if (process.argv.includes('--self-test')) process.exit(selfTest());
  const files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter((rel) => rel.startsWith('packages/') || rel.startsWith('installer/'));
  let bad = 0;
  for (const rel of files) {
    let text;
    try { text = readFileSync(join(ROOT, rel), 'utf8'); } catch { continue; }
    for (const v of sortViolations(rel, text)) {
      bad++;
      console.error(`${rel}:${v.line}: ${v.rule}`);
    }
  }
  if (bad) {
    console.error(`\ncheck-sort-comparators: ${bad} violation(s).`);
    process.exit(1);
  }
  console.log(`check-sort-comparators: clean (${files.length} files scanned)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
