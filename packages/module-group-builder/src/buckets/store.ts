import { atomicWriteJson } from '@canvas-toolchain/module-contract';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Bucket } from './heuristic.js';
import { courseDir } from '../ctx.js';

function bucketsPath(courseId: string): string { return join(courseDir(courseId), 'major-buckets.json'); }

export function loadMajorBuckets(courseId: string): Record<string, Bucket> | undefined {
  const p = bucketsPath(courseId);
  if (!existsSync(p)) return undefined;
  try { return JSON.parse(readFileSync(p, 'utf-8')) as Record<string, Bucket>; }
  catch { return undefined; }
}

export function saveMajorBuckets(courseId: string, map: Record<string, Bucket>): string {
  const dir = courseDir(courseId);
  mkdirSync(dir, { recursive: true });
  const p = bucketsPath(courseId);
  atomicWriteJson(p, map);
  return p;
}
