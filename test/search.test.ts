import { beforeAll, describe, expect, it } from "vitest";
import { fuseRanks } from "../src/search/fuse.js";
import { createSearch, type Search } from "../src/search/search.js";
import { fakeEmbedder, fixtureStore } from "./fixtures.js";

describe("fuseRanks", () => {
  it("puts an item found by both lists above one found by a single list", () => {
    expect(fuseRanks([[1, 2, 3], [4, 2, 5]])[0]).toBe(2);
  });

  it("keeps the order of a single list", () => {
    expect(fuseRanks([[7, 8, 9], []])).toEqual([7, 8, 9]);
  });
});

describe("search", () => {
  let search: Search;
  beforeAll(async () => {
    search = createSearch(await fixtureStore(), fakeEmbedder);
  });
  const sections = async (...args: Parameters<Search>) => (await search(...args)).map((p) => p.sectionId);

  it("finds by meaning what shares no words with the text", async () => {
    expect(await sections("genuine", { mode: "keyword" })).toEqual([]);
    expect((await sections("genuine", { mode: "vector" }))[0]).toBe("signatures");
    expect((await sections("genuine"))[0]).toBe("signatures");
  });

  it("still answers when the question has no words to look up", async () => {
    expect((await search("?!")).length).toBeGreaterThan(0);
  });

  it("respects the limit", async () => {
    expect(await sections("password", { limit: 2 })).toHaveLength(2);
  });

  it("returns each section once", async () => {
    const found = (await search("password hash time signature", { limit: 10 })).map((p) => p.url);
    expect(new Set(found).size).toBe(found.length);
  });
});
