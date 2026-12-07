import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
import { splitFrontMatter } from '@canvas-toolchain/shared-types';

export function extractClosFromFile(mdPath: string): string[] {
  const raw = readFileSync(mdPath, 'utf-8');
  const split = splitFrontMatter(raw);
  if (split.yaml === null || split.yaml.trim() === '') return [];

  let parsed: unknown;
  try {
    parsed = parseYaml(split.yaml);
  } catch {
    return [];
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];

  const closRaw = (parsed as Record<string, unknown>).clos;
  if (!Array.isArray(closRaw)) return [];

  return closRaw
    .map((v) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : null))
    .filter((v): v is string => v !== null && v.length > 0);
}
