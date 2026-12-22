import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { atomicWriteJson } from '../src/atomic-write.js';

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  dirs.length = 0;
});

describe('atomicWriteJson', () => {
  it.skipIf(process.platform === 'win32')('stays 0o600 when a stale fixed .tmp was left behind at 0o644 (609592e)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'atomic-write-'));
    dirs.push(dir);
    const path = join(dir, 'anthropic-config.json');
    writeFileSync(`${path}.tmp`, '{}');
    chmodSync(`${path}.tmp`, 0o644);

    atomicWriteJson(path, { apiKey: 'present' });

    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(readFileSync(path, 'utf8')).toContain('present');
    const temps = readdirSync(dir).filter((name) => name.includes('.tmp') && name !== 'anthropic-config.json.tmp');
    expect(temps).toEqual([]);
  });
});
