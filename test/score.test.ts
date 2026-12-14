import { describe, expect, it } from "vitest";
import { rankOfFirst, summarise } from "../evals/score.js";

describe("rankOfFirst", () => {
  it("is the position of the first accepted section, counting from 1", () => {
    expect(rankOfFirst(["b", "d"], ["a", "b", "c", "d"])).toBe(2);
  });
  it("is null when none was found", () => {
    expect(rankOfFirst(["x"], ["a", "b"])).toBeNull();
  });
});

describe("summarise", () => {
  it("reports the share of hits and the mean reciprocal rank", () => {
    expect(summarise([1, 2, 10, null])).toEqual({ hitAt1: 0.25, hitAt5: 0.5, mrr: (1 + 1 / 2 + 1 / 10) / 4 });
  });
});
