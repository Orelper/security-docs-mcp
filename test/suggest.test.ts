import { expect, it } from "vitest";
import { closest } from "../src/mcp/suggest.js";

it("ranks ids by how many letter pairs they share with the wrong one", () => {
  const ids = ["introduction", "signature-verification", "replay-attacks"];
  expect(closest("verify-signature", ids, 1)).toEqual(["signature-verification"]);
});

it("returns no suggestions from an empty list", () => {
  expect(closest("anything", [], 3)).toEqual([]);
});
