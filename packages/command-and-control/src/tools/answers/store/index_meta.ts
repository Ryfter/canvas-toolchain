// packages/command-and-control/src/tools/answers/store/index_meta.ts

import { atomicWriteJson } from '@canvas-toolchain/shared-types';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { indexMetaPath } from '../paths.js';
import type { IndexMeta } from '../types.js';

export function readIndexMeta(courseDir: string): IndexMeta | null {
  const path = indexMetaPath(courseDir);
  if (!existsSync(path)) return null;
  try { return JSON.parse(readFileSync(path, 'utf-8')) as IndexMeta; }
  catch { return null; }
}

export function writeIndexMeta(courseDir: string, meta: IndexMeta): void {
  const path = indexMetaPath(courseDir);
  mkdirSync(dirname(path), { recursive: true });
  atomicWriteJson(path, meta, { mode: 0o644 });
}
