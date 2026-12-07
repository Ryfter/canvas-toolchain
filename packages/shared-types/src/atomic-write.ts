import { randomBytes } from 'node:crypto';
import { chmodSync, mkdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { platform } from 'node:os';
import { dirname } from 'node:path';

const RENAME_ATTEMPTS = 5;
const RENAME_RETRY_MS = 50;

export interface AtomicWriteOptions {
  /** POSIX mode. Forced with chmod because writeFileSync ignores mode when the temp file already exists. */
  mode?: number;
  /**
   * When set, a failed write throws `${errorCode}_BLOCKED` or `${errorCode}_FAILED`
   * instead of the raw filesystem error. Canvas store and module credentials use this.
   */
  errorCode?: string;
}

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Write `filePath` by creating a unique temp file in the same directory, forcing
 * its mode, and renaming it into place. A fixed `file.tmp` name collides when
 * several MCP hosts boot at once, and on Windows a rename over a file another
 * program has open fails with EPERM, EBUSY, or EACCES.
 */
export function atomicWriteFile(filePath: string, data: string, options: AtomicWriteOptions = {}): void {
  const mode = options.mode ?? 0o600;
  mkdirSync(dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}-${randomBytes(6).toString('hex')}.tmp`;
  try {
    writeFileSync(tmp, data, { encoding: 'utf-8', mode });
    if (platform() !== 'win32') chmodSync(tmp, mode);
  } catch (err) {
    try { unlinkSync(tmp); } catch { /* best-effort cleanup */ }
    throw wrapWriteError(err, filePath, options.errorCode, false);
  }
  for (let attempt = 1; ; attempt++) {
    try {
      renameSync(tmp, filePath);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      const transient = code === 'EPERM' || code === 'EBUSY' || code === 'EACCES';
      if (!transient || attempt >= RENAME_ATTEMPTS) {
        try { unlinkSync(tmp); } catch { /* best-effort cleanup */ }
        throw wrapWriteError(err, filePath, options.errorCode, transient);
      }
      sleepSync(RENAME_RETRY_MS);
    }
  }
}

export function atomicWriteJson(filePath: string, value: unknown, options?: AtomicWriteOptions): void {
  atomicWriteFile(filePath, JSON.stringify(value, null, 2), options);
}

function wrapWriteError(err: unknown, filePath: string, errorCode: string | undefined, blocked: boolean): Error {
  if (!errorCode) return err instanceof Error ? err : new Error(String(err));
  const code = (err as NodeJS.ErrnoException).code;
  const detail = err instanceof Error ? err.message : String(err);
  if (blocked) {
    return new Error(
      `${errorCode}_BLOCKED: could not replace ${filePath} (${code}). Another program ` +
        'is holding the file — close your Canvas tools and retry.',
    );
  }
  return new Error(`${errorCode}_FAILED: could not write ${filePath} (${detail}).`);
}
