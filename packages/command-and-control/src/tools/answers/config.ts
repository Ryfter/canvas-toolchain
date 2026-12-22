// packages/command-and-control/src/tools/answers/config.ts

import { atomicWriteJson } from '@canvas-toolchain/shared-types';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { lectureAnswersConfigPath } from './paths.js';
import type { LectureAnswersConfig } from './types.js';

export function loadLectureAnswersConfig(): LectureAnswersConfig | null {
  const path = lectureAnswersConfigPath();
  if (!existsSync(path)) return null;
  try { return JSON.parse(readFileSync(path, 'utf-8')) as LectureAnswersConfig; }
  catch { return null; }
}

export function saveLectureAnswersConfig(cfg: LectureAnswersConfig): void {
  const path = lectureAnswersConfigPath();
  mkdirSync(dirname(path), { recursive: true });
  atomicWriteJson(path, cfg);
}
