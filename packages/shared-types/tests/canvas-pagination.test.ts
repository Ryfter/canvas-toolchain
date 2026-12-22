import { describe, expect, it } from 'vitest';
import { CanvasPaginationOffHostError, parseNextCanvasLink } from '../src/canvas-pagination.js';

const ORIGIN = 'https://school.instructure.com';

describe('parseNextCanvasLink', () => {
  it('returns the next url on the same origin', () => {
    const header = `<${ORIGIN}/api/v1/courses?page=2>; rel="next"`;
    expect(parseNextCanvasLink(header, ORIGIN)).toBe(`${ORIGIN}/api/v1/courses?page=2`);
  });

  it('returns undefined when there is no next link', () => {
    expect(parseNextCanvasLink(null, ORIGIN)).toBeUndefined();
    expect(parseNextCanvasLink('<https://school.instructure.com/a>; rel="prev"', ORIGIN)).toBeUndefined();
  });

  it('refuses an off-origin next link (the pre-a7f1e9a miss)', () => {
    expect(() => parseNextCanvasLink('<https://evil.example/steal>; rel="next"', ORIGIN))
      .toThrow(CanvasPaginationOffHostError);
    expect(() => parseNextCanvasLink('<https://evil.example/steal>; rel="next"', ORIGIN))
      .toThrow(/CANVAS_PAGINATION_OFF_HOST/);
  });

  it('refuses a next url that is not a url', () => {
    expect(() => parseNextCanvasLink('<not a url>; rel="next"', ORIGIN))
      .toThrow(/CANVAS_PAGINATION_OFF_HOST/);
  });
});
