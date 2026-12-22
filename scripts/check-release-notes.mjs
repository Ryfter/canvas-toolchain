#!/usr/bin/env node
// check-release-notes.mjs — fails when the release notes at the top of
// .github/RELEASE_TEMPLATE/installer-release.md do not name the version the
// repo is at. The installer workflow publishes that file as the GitHub
// Release body, so a stale top section ships the wrong notes (v2.2.0 to v2.3.0
// all went out carrying the v2.1.0 text; PR #255). The first "What's new"
// heading is the top section: a later exact heading does not count, and a
// non-exact first heading is a failure rather than something to skip.
// Pass a version or tag to check against instead of the root package.json
// version. `--self-test` runs the built-in cases.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEMPLATE = '.github/RELEASE_TEMPLATE/installer-release.md';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// A markdown ATX heading may have up to 3 leading spaces. 4 spaces is a code block.
const WHATS_NEW = /^[ \t]{0,3}## What['’]s new\b/i;
const EXACT = /^[ \t]{0,3}## What's new in v(\d+\.\d+\.\d+)\s*$/;

function linesOf(text) {
  return String(text).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
}

/** The first "What's new" heading, classified. Later headings are not consulted. */
function parseTop(text) {
  for (const line of linesOf(text)) {
    if (!WHATS_NEW.test(line)) continue;
    const m = EXACT.exec(line);
    if (!m) return { kind: 'malformed', line };
    return { kind: 'version', version: m[1] };
  }
  return { kind: 'missing' };
}

/** The version named by the first "## What's new in vX.Y.Z" heading, or null. */
export function topNotesVersion(text) {
  const top = parseTop(text);
  return top.kind === 'version' ? top.version : null;
}

export function check(text, expected) {
  const want = String(expected).replace(/^v/, '');
  const top = parseTop(text);
  if (top.kind === 'missing') return `no "## What's new in vX.Y.Z" section found in ${TEMPLATE}`;
  if (top.kind === 'malformed') {
    return `release notes top section is not an exact "## What's new in vX.Y.Z" line (${top.line.trim()}); fix the first heading in ${TEMPLATE}`;
  }
  if (top.kind !== 'version') {
    const unreachable = top.kind;
    throw new Error(`unexpected release-notes heading kind: ${unreachable}`);
  }
  if (top.version !== want) {
    return `release notes top section is v${top.version} but the repo is at v${want}; add "## What's new in v${want}" at the top of ${TEMPLATE}`;
  }
  return null;
}

function expectPass(name, text, version) {
  const got = check(text, version);
  const ok = got === null;
  return [name, ok, ok ? '' : `expected a pass, got: ${got}`];
}

function expectFail(name, text, version, parts) {
  const got = check(text, version);
  const ok = typeof got === 'string' && parts.every((part) => got.includes(part));
  return [name, ok, ok ? '' : `expected a failure containing ${JSON.stringify(parts)}, got: ${JSON.stringify(got)}`];
}

function selfTest() {
  const valid = "# T\n\n## What's new in v2.4.2\n\nx\n\n## What's new in v2.4.1\n";
  const crlf = (text) => text.replace(/\n/g, '\r\n');
  // Shape of the template that tags v2.2.0, v2.2.1 and v2.3.0 published (issue #253, PR #255).
  const staleV210 = [
    '# Canvas Toolchain Installer',
    '',
    "## What's new in v2.1.0",
    '',
    'The GitHub releases for v2.2.0, v2.2.1 and v2.3.0 carried this section.',
    'Full diff: [v2.0.0...v2.1.0](https://github.com/Ryfter/canvas-toolchain/compare/v2.0.0...v2.1.0)',
    '',
    "## What's new in v2.0.0",
    '',
  ].join('\n');
  const laterExact = "## What's new in v2.1.0\n\nold notes\n\n## What's new in v2.2.0\n\nnot the top\n";
  const colonBypass = "## What's new in v2.1.0:\n\nstale body\n\n## What's new in v2.4.2\n";
  const emdashBypass = "## What's new in v2.4.2 — notes\n\n## What's new in v2.4.1\n";
  const indentedStale = "  ## What's new in v2.1.0\n\n## What's new in v2.4.2\n";
  const curlyStale = "## What\u2019s new in v2.1.0\n\n## What's new in v2.4.2\n";
  const codeBlock = "    ## What's new in v2.9.9\n\n## What's new in v2.4.2\n";
  const bomOnHeading = `\uFEFF## What's new in v2.4.2\n\n## What's new in v2.4.1\n`;

  const cases = [
    expectPass('valid template passes', valid, '2.4.2'),
    expectPass('valid template passes with a v prefix', valid, 'v2.4.2'),
    expectPass('valid CRLF template passes', crlf(valid), '2.4.2'),
    expectPass('valid CR-only template passes', valid.replace(/\n/g, '\r'), '2.4.2'),
    expectPass('valid template with a BOM on the top heading passes', bomOnHeading, '2.4.2'),
    expectFail('stale v2.1.0 top fails for v2.2.0', staleV210, '2.2.0', ['v2.1.0', 'v2.2.0']),
    expectFail('stale v2.1.0 top fails for v2.3.0', staleV210, '2.3.0', ['v2.1.0', 'v2.3.0']),
    expectFail('stale CRLF template fails for v2.2.0', crlf(staleV210), '2.2.0', ['v2.1.0', 'v2.2.0']),
    expectFail('a later exact heading does not rescue a stale top', laterExact, '2.2.0', ['v2.1.0', 'v2.2.0']),
    expectFail('a colon on the stale heading is not skipped', colonBypass, '2.4.2', []),
    expectFail('an em dash on the top heading is not skipped', emdashBypass, '2.4.1', []),
    expectFail('an indented stale heading is still the top', indentedStale, '2.4.2', ['v2.1.0', 'v2.4.2']),
    expectFail('a curly apostrophe on the stale heading is not skipped', curlyStale, '2.4.2', []),
    expectPass('four-space indent is a code block, not the top heading', codeBlock, '2.4.2'),
    expectFail('a missing heading fails', '# T\n', '2.4.2', []),
    expectFail('a version mismatch fails', valid, '2.4.3', ['v2.4.2', 'v2.4.3']),
    [
      'topNotesVersion reads an exact heading',
      topNotesVersion("## What's new in v10.0.1\n") === '10.0.1',
      '',
    ],
    [
      'topNotesVersion does not skip a non-exact first heading',
      topNotesVersion(colonBypass) === null,
      `got ${JSON.stringify(topNotesVersion(colonBypass))}`,
    ],
  ];

  const onDisk = check(readFileSync(join(ROOT, TEMPLATE), 'utf8'), JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version);
  cases.push(['on-disk template matches package.json', onDisk === null, onDisk ?? '']);

  let bad = 0;
  for (const [name, ok, detail] of cases) {
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : `\n    ${detail}`}`);
  }
  console.log(bad === 0 ? `self-test passed (${cases.length} cases)` : `self-test FAILED (${bad})`);
  return bad === 0 ? 0 : 1;
}

function main() {
  if (process.argv.includes('--self-test')) process.exit(selfTest());
  const arg = process.argv.slice(2).find((a) => !a.startsWith('--'));
  const expected = arg ?? JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
  const problem = check(readFileSync(join(ROOT, TEMPLATE), 'utf8'), expected);
  if (problem) {
    console.error(`release notes guard: ${problem}`);
    process.exit(1);
  }
  console.log(`release notes guard: top section is v${String(expected).replace(/^v/, '')}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
