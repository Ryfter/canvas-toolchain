import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const { blockRenameBasename } = vi.hoisted(() => ({ blockRenameBasename: { name: '' } }));

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return {
    ...actual,
    renameSync(from: string, to: string) {
      const base = String(to).replace(/\\/g, '/').split('/').pop() ?? '';
      if (blockRenameBasename.name && base === blockRenameBasename.name) {
        const err = new Error('blocked') as NodeJS.ErrnoException;
        err.code = 'EISDIR';
        throw err;
      }
      return actual.renameSync(from, to);
    },
  };
});

import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';

function moduleSource(id: string, version: string, toolName: string): string {
  return `export default { id: '${id}', name: 'Fixture', description: 'test', version: '${version}',
  tools: [{ schema: { name: '${toolName}', description: 'fixture', inputSchema: { type: 'object' } },
            handler: async () => ({ content: [{ type: 'text', text: 'ok' }] }) }] };\n`;
}

let home: string;
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'cc-loader-'));
  process.env.CC_HOME = home;
});
afterEach(() => {
  delete process.env.CC_HOME;
  rmSync(home, { recursive: true, force: true });
});

async function placeArtifact(id: string, version: string, source: string, recordSha?: string) {
  const { artifactPath } = await import('../src/channel/installed.js');
  const { loadInstalledModules, saveInstalledModules } = await import('../src/channel/installed.js');
  const p = artifactPath(id, version);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, source);
  const file = loadInstalledModules();
  file.modules[id] = {
    id, version, installedAt: '2026-07-11T00:00:00Z',
    sha256: recordSha ?? createHash('sha256').update(source).digest('hex'),
  };
  saveInstalledModules(file);
}

describe('dynamic artifact loading', () => {
  it('loads an enabled installed artifact and registers its tools', async () => {
    await placeArtifact('fixture', '1.0.0', moduleSource('fixture', '1.0.0', 'fixture_tool'));
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { fixture: { enabled: true } } });
    const { loadModules } = await import('../src/modules/registry.js');
    const loaded = await loadModules({}); // no static modules
    expect(loaded.handlers.has('fixture_tool')).toBe(true);
  });

  it('skips (never loads) an artifact whose bytes no longer match the recorded sha256', async () => {
    const src = moduleSource('fixture', '1.0.0', 'fixture_tool');
    await placeArtifact('fixture', '1.0.0', src, createHash('sha256').update('something else').digest('hex'));
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { fixture: { enabled: true } } });
    const { loadModules } = await import('../src/modules/registry.js');
    const loaded = await loadModules({});
    expect(loaded.handlers.has('fixture_tool')).toBe(false);
  });

  it('skips a contract-violating artifact fail-soft', async () => {
    await placeArtifact('bad', '1.0.0', `export default { nope: true };\n`);
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { bad: { enabled: true } } });
    const { loadModules } = await import('../src/modules/registry.js');
    const loaded = await loadModules({});
    expect(loaded.tools).toHaveLength(0);
  });

  it('ignores disabled installed artifacts', async () => {
    await placeArtifact('fixture', '1.0.0', moduleSource('fixture', '1.0.0', 'fixture_tool'));
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { fixture: { enabled: false } } });
    const { loadModules } = await import('../src/modules/registry.js');
    expect((await loadModules({})).handlers.has('fixture_tool')).toBe(false);
  });

  it('semver-newer installed artifact wins over a bundled module with the same id', async () => {
    await placeArtifact('dup', '2.0.0', moduleSource('dup', '2.0.0', 'dup_tool_new'));
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { dup: { enabled: true } } });
    const bundled = {
      dup: async () => ({
        id: 'dup', name: 'Bundled', description: 'old', version: '1.0.0',
        tools: [{ schema: { name: 'dup_tool_old', description: 'x', inputSchema: { type: 'object' as const } },
                  handler: async () => ({ content: [] }) }],
      }),
    };
    const { loadModules } = await import('../src/modules/registry.js');
    const loaded = await loadModules(bundled as never);
    expect(loaded.handlers.has('dup_tool_new')).toBe(true);
    expect(loaded.handlers.has('dup_tool_old')).toBe(false);
  });

  it('bundled wins when versions are equal or bundled is newer', async () => {
    await placeArtifact('dup', '1.0.0', moduleSource('dup', '1.0.0', 'dup_tool_installed'));
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { dup: { enabled: true } } });
    const bundled = {
      dup: async () => ({
        id: 'dup', name: 'Bundled', description: 'same', version: '1.0.0',
        tools: [{ schema: { name: 'dup_tool_bundled', description: 'x', inputSchema: { type: 'object' as const } },
                  handler: async () => ({ content: [] }) }],
      }),
    };
    const { loadModules } = await import('../src/modules/registry.js');
    const loaded = await loadModules(bundled as never);
    expect(loaded.handlers.has('dup_tool_bundled')).toBe(true);
    expect(loaded.handlers.has('dup_tool_installed')).toBe(false);
  });

  it('prunes the retained previous version after the new version loads successfully once', async () => {
    const oldSrc = moduleSource('fixture', '1.0.0', 'fixture_old');
    const newSrc = moduleSource('fixture', '1.1.0', 'fixture_new');
    const { artifactPath, loadInstalledModules, saveInstalledModules } = await import('../src/channel/installed.js');
    for (const [v, s] of [['1.0.0', oldSrc], ['1.1.0', newSrc]] as const) {
      const p = artifactPath('fixture', v);
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, s);
    }
    saveInstalledModules({ modules: { fixture: {
      id: 'fixture', version: '1.1.0', installedAt: '2026-07-11T00:00:00Z',
      sha256: createHash('sha256').update(newSrc).digest('hex'),
      previous: { version: '1.0.0', sha256: createHash('sha256').update(oldSrc).digest('hex') },
    } } });
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { fixture: { enabled: true } } });
    const { loadModules } = await import('../src/modules/registry.js');
    const loaded = await loadModules({});
    expect(loaded.handlers.has('fixture_new')).toBe(true);
    expect(existsSync(artifactPath('fixture', '1.0.0'))).toBe(false);
    expect(loadInstalledModules().modules.fixture.previous).toBeUndefined();
  });

  it('leaves the module loaded and logs accurately when pruning the retained previous version fails', async () => {
    const oldSrc = moduleSource('fixture', '1.0.0', 'fixture_old');
    const newSrc = moduleSource('fixture', '1.1.0', 'fixture_new');
    const { artifactPath, loadInstalledModules, saveInstalledModules } = await import('../src/channel/installed.js');
    for (const [v, s] of [['1.0.0', oldSrc], ['1.1.0', newSrc]] as const) {
      const p = artifactPath('fixture', v);
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, s);
    }
    saveInstalledModules({ modules: { fixture: {
      id: 'fixture', version: '1.1.0', installedAt: '2026-07-11T00:00:00Z',
      sha256: createHash('sha256').update(newSrc).digest('hex'),
      previous: { version: '1.0.0', sha256: createHash('sha256').update(oldSrc).digest('hex') },
    } } });
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { fixture: { enabled: true } } });
    // Block the ledger replace. The writer uses a unique temp name, so a directory
    // at the old fixed `installed-modules.json.tmp` path no longer stops it.
    blockRenameBasename.name = 'installed-modules.json';
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { loadModules } = await import('../src/modules/registry.js');
      const loaded = await loadModules({});
      expect(loaded.handlers.has('fixture_new')).toBe(true);
      expect(loadInstalledModules().modules.fixture.previous).toBeDefined();
      const messages = errorSpy.mock.calls.map((call) => call.join(' ')).join('\n');
      expect(messages).not.toMatch(/skipping/);
      expect(messages).toMatch(/pruning/);
    } finally {
      blockRenameBasename.name = '';
      errorSpy.mockRestore();
    }
  });

  it('skips (never imports) a ledger entry whose id is not a safe path segment (#126)', async () => {
    const { saveInstalledModules } = await import('../src/channel/installed.js');
    // install_module can never write this shape — only a hand-edited/tampered ledger can.
    saveInstalledModules({ modules: { '../escape': {
      id: '../escape', version: '1.0.0', installedAt: '2026-07-11T00:00:00Z', sha256: 'a'.repeat(64),
    } } });
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { '../escape': { enabled: true } } });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { loadModules } = await import('../src/modules/registry.js');
      const loaded = await loadModules({});
      expect(loaded.tools).toHaveLength(0);
      expect(errorSpy.mock.calls.map((c) => c.join(' ')).join('\n')).toMatch(/invalid id\/version/);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('skips a ledger entry whose version is not a safe path segment (#126)', async () => {
    const src = moduleSource('fixture', '1.0.0', 'fixture_tool');
    await placeArtifact('fixture', '1.0.0', src);
    const { loadInstalledModules, saveInstalledModules } = await import('../src/channel/installed.js');
    const file = loadInstalledModules();
    file.modules.fixture.version = '../1.0.0';
    saveInstalledModules(file);
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { fixture: { enabled: true } } });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { loadModules } = await import('../src/modules/registry.js');
      expect((await loadModules({})).handlers.has('fixture_tool')).toBe(false);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('never prunes a previous version whose version string is not a safe segment (#126)', async () => {
    const newSrc = moduleSource('fixture', '1.1.0', 'fixture_new');
    const { artifactPath, loadInstalledModules, saveInstalledModules } = await import('../src/channel/installed.js');
    const p = artifactPath('fixture', '1.1.0');
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, newSrc);
    saveInstalledModules({ modules: { fixture: {
      id: 'fixture', version: '1.1.0', installedAt: '2026-07-11T00:00:00Z',
      sha256: createHash('sha256').update(newSrc).digest('hex'),
      // A naive rmSync(dirname(artifactPath('fixture', '../..'))) resolves to CC_HOME itself.
      previous: { version: '../..', sha256: 'a'.repeat(64) },
    } } });
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { fixture: { enabled: true } } });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { loadModules } = await import('../src/modules/registry.js');
      const loaded = await loadModules({});
      expect(loaded.handlers.has('fixture_new')).toBe(true);
      // CC_HOME must survive: the tampered prune target resolved to it.
      expect(existsSync(join(home, 'installed-modules.json'))).toBe(true);
      expect(existsSync(artifactPath('fixture', '1.1.0'))).toBe(true);
      // The garbage previous record is cleared without touching the filesystem.
      expect(loadInstalledModules().modules.fixture.previous).toBeUndefined();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('freshly imports changed artifact bytes on a second loadModules call in the same process (cache-bust)', async () => {
    await placeArtifact('cachebust', '1.0.0', moduleSource('cachebust', '1.0.0', 'cb_tool_v1'));
    const { saveModuleManifest } = await import('../src/modules/manifest.js');
    saveModuleManifest({ modules: { cachebust: { enabled: true } } });
    const { loadModules } = await import('../src/modules/registry.js');
    const first = await loadModules({});
    expect(first.handlers.has('cb_tool_v1')).toBe(true);

    const { artifactPath, loadInstalledModules, saveInstalledModules } = await import('../src/channel/installed.js');
    const newSrc = moduleSource('cachebust', '1.0.0', 'cb_tool_v2');
    writeFileSync(artifactPath('cachebust', '1.0.0'), newSrc);
    const file = loadInstalledModules();
    file.modules.cachebust.sha256 = createHash('sha256').update(newSrc).digest('hex');
    saveInstalledModules(file);

    const second = await loadModules({});
    expect(second.handlers.has('cb_tool_v2')).toBe(true);
    expect(second.handlers.has('cb_tool_v1')).toBe(false);
  });
});
