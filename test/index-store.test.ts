import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { openIndex, type IndexStore } from "../src/store/index-store.js";
import { fakeEmbedder, fixtureStore } from "./fixtures.js";

let store: IndexStore;
beforeAll(async () => {
  store = await fixtureStore();
});

const sectionsFor = (ids: number[]) => store.passages(ids).map((p) => p.sectionId);

describe("indexing", () => {
  it("lists guides, leaving out deprecated ones", () => {
    expect(store.guides().map((g) => g.id)).toEqual(["Password_Guide", "Webhook_Guide"]);
    expect(store.guides("webhook").map((g) => g.title)).toEqual(["Webhook Guide"]);
  });

  it("does not index reference lists", () => {
    expect(store.keywordSearch("nothing to index here", 10)).toEqual([]);
  });
});

describe("keywordSearch", () => {
  it("finds a passage by its words and by its heading", () => {
    expect(sectionsFor(store.keywordSearch("hmac", 5))).toEqual(["signatures"]);
    expect(sectionsFor(store.keywordSearch("replay", 5))).toEqual(["replay"]);
  });

  it.each(['"unclosed', "AND OR NOT", "c++ (hmac)", "hmac*", "col:hmac", "-hmac ^"])("treats %s as plain words", (query) => {
    expect(() => store.keywordSearch(query, 5)).not.toThrow();
  });

  it("returns nothing when the query has no words", () => {
    expect(store.keywordSearch("?!  --", 5)).toEqual([]);
  });
});

describe("vectorSearch", () => {
  it("returns the nearest passage first", async () => {
    const [vector] = await fakeEmbedder.embed(["is this call genuine"], "query");
    expect(sectionsFor(store.vectorSearch(vector!, 1))).toEqual(["signatures"]);
  });
});

describe("passages", () => {
  it("keeps the requested order and cites the source", () => {
    const ids = [...store.keywordSearch("salt", 1), ...store.keywordSearch("hmac", 1)];
    expect(store.passages(ids)).toMatchObject([
      { sectionId: "do" },
      {
        guideTitle: "Webhook Guide",
        path: ["Signatures"],
        text: "Check the HMAC signature before parsing the body.",
        url: "https://cheatsheetseries.owasp.org/cheatsheets/Webhook_Guide.html#signatures",
      },
    ]);
  });
});

describe("section", () => {
  it("returns the text and direct subsections", () => {
    expect(store.section("Webhook_Guide", "signatures")).toMatchObject({
      text: "Check the HMAC signature before parsing the body.",
      subsections: [{ sectionId: "timing", heading: "Timing" }],
    });
  });

  it("tells repeated headings apart", () => {
    expect(store.section("Password_Guide", "do_1")?.text).toBe("Allow long passwords with spaces.");
  });

  it("returns undefined for an unknown section", () => {
    expect(store.section("Webhook_Guide", "nope")).toBeUndefined();
  });
});

describe("openIndex", () => {
  it("reopens a saved index read-only", async () => {
    const path = join(mkdtempSync(join(tmpdir(), "index-")), "index.db");
    (await fixtureStore(path)).close();
    expect(openIndex(path).guides()).toHaveLength(2);
  });

  it("names the command to run when the index is missing", () => {
    expect(() => openIndex("/nowhere/index.db")).toThrow(/npm run build:index/);
  });
});
