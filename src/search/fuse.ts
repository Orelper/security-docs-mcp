/**
 * Reciprocal rank fusion: every list gives each of its items 1 / (k + rank) points, and the points
 * are added up. Only positions count, so lists whose scores are on different scales can be merged.
 * k = 60 is the value from the original paper (Cormack et al., 2009).
 */
export function fuseRanks(lists: number[][], k = 60): number[] {
  const points = new Map<number, number>();
  for (const list of lists) {
    for (const [index, id] of list.entries()) {
      points.set(id, (points.get(id) ?? 0) + 1 / (k + index + 1));
    }
  }
  return [...points.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}
