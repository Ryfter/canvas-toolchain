/**
 * Total order for a timestamp sort. Callers must pass a tie-break key:
 * same-millisecond stamps over a `readdirSync` listing are not a total order,
 * and the filesystem then picks the winner (PR #141, `2c6f454`).
 */
export type SortDirection = 'asc' | 'desc';

export function compareByTimestamp(
  aTimestamp: string | number,
  bTimestamp: string | number,
  aTieBreak: string | number,
  bTieBreak: string | number,
  direction: SortDirection,
): number {
  const byTime = directed(aTimestamp, bTimestamp, direction);
  if (byTime !== 0) return byTime;
  return directed(aTieBreak, bTieBreak, direction);
}

function directed(a: string | number, b: string | number, direction: SortDirection): number {
  const order = typeof a === 'number' && typeof b === 'number'
    ? (a < b ? -1 : a > b ? 1 : 0)
    : String(a).localeCompare(String(b));
  if (order === 0) return 0;
  return direction === 'asc' ? order : -order;
}
