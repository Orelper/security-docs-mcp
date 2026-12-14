import { describe, expect, it } from "vitest";
import { parseSections, slugify } from "../src/ingest/markdown.js";

describe("parseSections", () => {
  it("returns each heading with its own text, level and anchor", () => {
    const sections = parseSections("# Webhooks Cheat Sheet\n\nIntro.\n\n## Verify Signatures\n\nUse HMAC.\n");
    expect(sections).toEqual([
      { level: 1, heading: "Webhooks Cheat Sheet", anchor: "webhooks-cheat-sheet", body: "Intro." },
      { level: 2, heading: "Verify Signatures", anchor: "verify-signatures", body: "Use HMAC." },
    ]);
  });

  it("ignores # lines inside code fences, including indented and longer fences", () => {
    const markdown = "## Real\n\n````md\n```\n# not a heading\n```\n````\n\n- item\n\n  ```sh\n  # a comment\n  ```\n";
    expect(parseSections(markdown).map((s) => s.heading)).toEqual(["Real"]);
  });

  it("does not mistake backticks around a word for the start of a code block", () => {
    const markdown = "## One\n\n  ```https://example.com/...``` is an example.\n\n## Two\n\nText.\n";
    expect(parseSections(markdown).map((s) => s.heading)).toEqual(["One", "Two"]);
  });

  it("gives repeated headings distinct anchors", () => {
    const anchors = parseSections("## Do\n\na\n\n## Do\n\nb\n\n## Do\n\nc\n").map((s) => s.anchor);
    expect(anchors).toEqual(["do", "do_1", "do_2"]);
  });

  it("reduces links, code and emphasis in a heading to plain text", () => {
    const [section] = parseSections("## Use [`HttpOnly`](https://example.com) **always**\n\nText.\n");
    expect(section?.heading).toBe("Use HttpOnly always");
  });
});

describe("slugify", () => {
  it.each([
    ["Don't", "dont"],
    ["Input & Output", "input-output"],
    ["A10:2017-Insufficient Logging", "a102017-insufficient-logging"],
    ["1. Tool Security", "1-tool-security"],
  ])("%s -> %s", (heading, slug) => expect(slugify(heading)).toBe(slug));
});
