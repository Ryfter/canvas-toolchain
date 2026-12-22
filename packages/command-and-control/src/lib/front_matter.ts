// packages/command-and-control/src/lib/front_matter.ts
//
// Minimal YAML front-matter parser built on the maintained `yaml` package
// (the library the rest of the toolchain already standardizes on). Replaces
// gray-matter, which pinned the vulnerable js-yaml@3 (issue #103 / Dependabot
// GHSA-h67p-54hq-rp68). Surface kept tiny on purpose: parse only — the answers
// chunkers never re-serialize.
//
// Behavior mirrors the gray-matter usage it replaces: a leading `---` fenced
// block is parsed into `data`; everything after the closing fence is `content`.
// No front matter (or a malformed / non-object block) yields empty data and the
// original input unchanged, so non-design keys are preserved and parse failures
// degrade gracefully rather than throwing.

import { splitFrontMatter } from '@canvas-toolchain/shared-types';
import { parse as parseYaml } from 'yaml';

export interface ParsedFrontMatter {
  data: Record<string, unknown>;
  content: string;
}

export function parseFrontMatter(input: string): ParsedFrontMatter {
  const split = splitFrontMatter(input);
  if (split.yaml === null) {
    return { data: {}, content: input };
  }

  const block = split.yaml;
  const content = split.body;
  if (!block || block.trim() === '') {
    return { data: {}, content };
  }

  let parsed: unknown;
  try {
    parsed = parseYaml(block);
  } catch {
    return { data: {}, content };
  }

  const data =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};

  return { data, content };
}
