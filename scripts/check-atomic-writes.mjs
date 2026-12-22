#!/usr/bin/env node
/**
 * check-atomic-writes.mjs — fixed `${path}.tmp` writers are not atomic.
 *
 * writeFileSync's mode is ignored when that temp file already exists (609592e),
 * and a shared temp name collides when several MCP hosts boot together
 * (canvas-store, 0c83335). Use atomicWriteFile / atomicWriteJson.
 *
 *   node scripts/check-atomic-writes.mjs
 *   node scripts/check-atomic-writes.mjs --self-test
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** `${ident}.tmp` as a whole template, or Go's path + ".tmp". Not `${path}.${pid}-….tmp`. */
const FIXED_TMP = /\$\{[A-Za-z_][\w]*\}\.tmp[`'"]|\+\s*"\.tmp"/;

const COPIES = [
  'packages/shared-types/src/atomic-write.ts',
  'packages/module-contract/src/atomic-write.ts',
  'packages/shared-llm/src/atomic-write.ts',
];

export function atomicWriteViolations(rel, text) {
  if (COPIES.includes(rel) || /\.(?:test|spec)\./.test(rel) || rel.includes('/tests/')) return [];
  const out = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const t = raw.trim();
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return;
    if (FIXED_TMP.test(raw)) {
      out.push({
        line: i + 1,
        rule: 'fixed .tmp name. Use atomicWriteFile or atomicWriteJson (unique temp, chmod, rename).',
      });
    }
  });
  return out;
}

function selfTest() {
  const cases = [
    ['609592e still used a fixed temp name', 'packages/command-and-control/src/kb/config.ts',
      'const tmpPath = `${configPath}.tmp`;', true],
    ['setup_anthropic fixed temp', 'packages/command-and-control/src/tools/setup_anthropic.ts',
      'const tmpPath = `${configPath}.tmp`;', true],
    ['Go path + ".tmp"', 'installer/tasks/configs.go', 'tmp := path + ".tmp"', true],
    ['unique temp is allowed', 'packages/shared-types/src/canvas-store.ts',
      'const tmp = `${path}.${process.pid}-${randomBytes(6).toString(\'hex\')}.tmp`;', false],
    ['helper file is the implementation', 'packages/shared-types/src/atomic-write.ts',
      'const tmp = `${filePath}.${process.pid}-${randomBytes(6).toString(\'hex\')}.tmp`;', false],
  ];
  let bad = 0;
  for (const [name, rel, text, expectHit] of cases) {
    const got = atomicWriteViolations(rel, text).length > 0;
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
    console.log('FAIL atomic-write.ts copies differ. Keep shared-types, module-contract, and shared-llm identical.');
  } else {
    console.log('ok   atomic-write.ts copies match');
  }
  console.log(bad === 0 ? `self-test passed (${cases.length + 1} cases)` : `self-test FAILED (${bad})`);
  return bad === 0 ? 0 : 1;
}

function main() {
  if (process.argv.includes('--self-test')) process.exit(selfTest());
  const files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
  let bad = 0;
  for (const rel of files) {
    if (!/\.(?:ts|go)$/.test(rel)) continue;
    let text;
    try { text = readFileSync(join(ROOT, rel), 'utf8'); } catch { continue; }
    for (const v of atomicWriteViolations(rel, text)) {
      bad++;
      console.error(`${rel}:${v.line}: ${v.rule}`);
    }
  }
  const copies = COPIES.map((rel) => readFileSync(join(ROOT, rel), 'utf8'));
  if (new Set(copies).size !== 1) {
    bad++;
    console.error('atomic-write.ts copies differ. Keep packages/shared-types, packages/module-contract, and packages/shared-llm identical, then import atomicWriteFile / atomicWriteJson.');
  }
  if (bad) {
    console.error(`\ncheck-atomic-writes: ${bad} violation(s).`);
    process.exit(1);
  }
  console.log(`check-atomic-writes: clean (${files.length} files scanned)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
