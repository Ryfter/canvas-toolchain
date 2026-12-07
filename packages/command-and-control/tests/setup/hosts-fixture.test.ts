import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { installerHostTarget } from '../../src/setup/hosts.js';

interface HostCase {
  name: string;
  platform: 'any' | 'linux' | 'darwin' | 'windows';
  presentFiles?: string[];
  presentDirs?: string[];
  env?: Record<string, string>;
  host: string;
  expectInstalled: boolean;
  expectConfigSuffix?: string;
  expectServersKey: string;
}

const fixturePath = fileURLToPath(new URL(
  '../../../../packages/shared-types/tests/fixtures/mcp-hosts-cases.json',
  import.meta.url,
));
const cases = (JSON.parse(readFileSync(fixturePath, 'utf8')) as { cases: HostCase[] }).cases;

function nodePlatform(name: HostCase['platform']): NodeJS.Platform {
  if (name === 'windows') return 'win32';
  if (name === 'darwin') return 'darwin';
  return 'linux';
}

function slash(p: string): string {
  return p.replace(/\\/g, '/');
}

describe('mcp host fixture (shared with the Go installer)', () => {
  it('has a case for every installer host', () => {
    const ids = new Set(cases.map((c) => c.host));
    for (const id of ['claude-desktop', 'claude-code', 'codex', 'gemini', 'cursor', 'vscode', 'kiro', 'antigravity']) {
      expect(ids.has(id), id).toBe(true);
    }
  });

  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const home = mkdtempSync(join(tmpdir(), 'mcp-hosts-'));
    try {
      for (const rel of c.presentDirs ?? []) mkdirSync(join(home, rel), { recursive: true });
      for (const rel of c.presentFiles ?? []) {
        const path = join(home, rel);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, '{}');
      }
      const env: Record<string, string> = {};
      for (const [key, value] of Object.entries(c.env ?? {})) {
        env[key] = value.replaceAll('{home}', home);
      }
      const got = installerHostTarget(c.host, {
        platform: nodePlatform(c.platform === 'any' ? 'linux' : c.platform),
        homedir: home,
        env,
      });
      expect(got, c.host).not.toBeNull();
      expect(got!.installed).toBe(c.expectInstalled);
      expect(got!.serversKey).toBe(c.expectServersKey);
      if (c.expectInstalled) {
        expect(slash(got!.configPath).endsWith(c.expectConfigSuffix!)).toBe(true);
      } else {
        expect(got!.configPath).toBe('');
      }
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});
