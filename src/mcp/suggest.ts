/** The ids most similar to a wrong one, so an agent can correct itself instead of guessing again. */
export function closest(wrong: string, ids: string[], count: number): string[] {
  const target = letterPairs(wrong);
  return ids
    .map((id) => ({ id, score: similarity(target, letterPairs(id)) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ id }) => id);
}

function letterPairs(text: string): Set<string> {
  const letters = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  return new Set(Array.from({ length: Math.max(letters.length - 1, 0) }, (_, i) => letters.slice(i, i + 2)));
}

/** Dice coefficient: shared pairs against all pairs. 1 means the same letters, 0 nothing in common. */
function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size + b.size === 0) return 0;
  return (2 * a.intersection(b).size) / (a.size + b.size);
}
