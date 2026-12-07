/**
 * Split a leading YAML front-matter fence from a document.
 *
 * CRLF and a leading BOM are accepted. A hand-rolled `/^---\n/` split misses
 * both, and a writer that then treats the whole file as the body duplicates
 * the fence. `yaml` is null when there is no fence. The block's carriage
 * returns are removed so line-oriented readers can split on `\n`.
 */
const FM_PATTERN = /^---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n([\s\S]*))?$/;

export interface FrontMatterSplit {
  yaml: string | null;
  body: string;
}

export function splitFrontMatter(input: string): FrontMatterSplit {
  const str = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const match = FM_PATTERN.exec(str);
  if (!match) return { yaml: null, body: input };
  return { yaml: (match[1] ?? '').replace(/\r/g, ''), body: match[2] ?? '' };
}
