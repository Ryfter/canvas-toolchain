// packages/curriculum-intelligence/src/parsers/front_matter.ts
//
// YAML front-matter parse + serialize built on the maintained `yaml` package
// (already a CI dependency and the toolchain's standard YAML lib). Replaces
// gray-matter, which pinned the vulnerable js-yaml@3 (issue #103 / Dependabot
// GHSA-h67p-54hq-rp68). Behavior preserved: unknown/namespaced keys are kept,
// parse failures degrade to empty data rather than throwing, and serialize
// round-trips through parse.

import { splitFrontMatter } from '@canvas-toolchain/shared-types';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

export interface ParsedBrief {
  data: Record<string, unknown>;
  body: string;
}

export function parseBriefFile(content: string): ParsedBrief {
  const split = splitFrontMatter(content);
  if (split.yaml === null) {
    return { data: {}, body: content };
  }

  const block = split.yaml;
  const body = split.body;
  if (!block || block.trim() === '') {
    return { data: {}, body };
  }

  let parsed: unknown;
  try {
    parsed = parseYaml(block);
  } catch {
    return { data: {}, body };
  }

  const data =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};

  return { data, body };
}

export function serializeBriefFile(data: Record<string, unknown>, body: string): string {
  const yaml = stringifyYaml(data); // ends with a trailing newline
  const separator = body.startsWith('\n') ? '' : '\n';
  return `---\n${yaml}---${separator}${body}`;
}
