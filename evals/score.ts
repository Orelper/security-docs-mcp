/** Where the first accepted section appears in the results, from 1. Null when it is missing. */
export function rankOfFirst(expected: string[], found: string[]): number | null {
  const index = found.findIndex((section) => expected.includes(section));
  return index === -1 ? null : index + 1;
}

export interface Summary {
  /** Share of questions whose first result is right. */
  hitAt1: number;
  /** Share of questions with a right result in the first five. */
  hitAt5: number;
  /** Mean reciprocal rank: 1 for a right first result, 1/2 for second, 0 for a miss. */
  mrr: number;
}

export function summarise(ranks: (number | null)[]): Summary {
  const share = (limit: number) => ranks.filter((rank) => rank !== null && rank <= limit).length / ranks.length;
  const mrr = ranks.reduce<number>((sum, rank) => sum + (rank ? 1 / rank : 0), 0) / ranks.length;
  return { hitAt1: share(1), hitAt5: share(5), mrr };
}
