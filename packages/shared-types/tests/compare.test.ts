import { describe, it, expect } from 'vitest';
import { compareByTimestamp } from '../src/compare.js';

describe('compareByTimestamp', () => {
  it('orders ISO timestamps descending and breaks ties on the second key', () => {
    const rows = [
      { at: '2026-01-01T00:00:00.000Z', id: 'b' },
      { at: '2026-01-01T00:00:00.000Z', id: 'a' },
      { at: '2026-06-01T00:00:00.000Z', id: 'c' },
    ];
    rows.sort((x, y) => compareByTimestamp(x.at, y.at, x.id, y.id, 'desc'));
    expect(rows.map((r) => r.id)).toEqual(['c', 'b', 'a']);
  });

  it('returns 0 when both keys match, so equal rows are not reordered', () => {
    expect(compareByTimestamp('2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', 's', 's', 'desc')).toBe(0);
    expect(compareByTimestamp(10, 10, 2, 2, 'asc')).toBe(0);
  });

  it('orders numeric timestamps and numeric tie-breaks ascending', () => {
    const rows = [
      { mtime: 5, name: 'b' },
      { mtime: 5, name: 'a' },
      { mtime: 1, name: 'c' },
    ];
    rows.sort((x, y) => compareByTimestamp(x.mtime, y.mtime, x.name, y.name, 'asc'));
    expect(rows.map((r) => r.name)).toEqual(['c', 'a', 'b']);
  });
});
