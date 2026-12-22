import { describe, expect, it } from 'vitest';
import { splitFrontMatter } from '../src/front-matter.js';

describe('splitFrontMatter', () => {
  it('splits a CRLF fence that /^---\\n/ misses', () => {
    const raw = '---\r\ninstitution: Example\r\n---\r\n\r\nBody stays.\r\n';
    const split = splitFrontMatter(raw);
    expect(split.yaml).toBe('institution: Example');
    expect(split.body).toBe('\r\nBody stays.\r\n');
  });

  it('strips a leading BOM and still splits', () => {
    const split = splitFrontMatter('\uFEFF---\r\ntitle: Week\r\n---\r\nHello\r\n');
    expect(split.yaml).toBe('title: Week');
    expect(split.body.trim()).toBe('Hello');
  });

  it('returns null yaml and the original text when there is no fence', () => {
    const raw = 'Just a body.\n';
    expect(splitFrontMatter(raw)).toEqual({ yaml: null, body: raw });
  });

  it('treats an empty fence as an empty block', () => {
    const split = splitFrontMatter('---\n---\nBody\n');
    expect(split.yaml).toBe('');
    expect(split.body).toBe('Body\n');
  });
});
