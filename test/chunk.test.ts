import { describe, expect, it } from "vitest";
import { splitText } from "../src/ingest/chunk.js";

describe("splitText", () => {
  it("keeps short text whole", () => {
    expect(splitText("One.\n\nTwo.", 100)).toEqual(["One.\n\nTwo."]);
  });

  it("splits long text at blank lines and stays under the limit", () => {
    const paragraph = (n: number) => `Paragraph ${n} ${"word ".repeat(10)}`.trim();
    const parts = splitText([1, 2, 3, 4].map(paragraph).join("\n\n"), 140);
    expect(parts).toHaveLength(2);
    expect(parts.every((part) => part.length <= 140)).toBe(true);
    expect(parts.join("\n\n")).toBe([1, 2, 3, 4].map(paragraph).join("\n\n"));
  });

  it("never splits inside a code block, even one over the limit", () => {
    const code = "```js\nconst a = 1;\n\nconst b = 2;\n```";
    expect(splitText(`Before.\n\n${code}\n\nAfter.`, 20)).toEqual(["Before.", code, "After."]);
  });

  it("splits a long list between its lines", () => {
    const parts = splitText(Array.from({ length: 6 }, (_, i) => `- item number ${i}`).join("\n"), 50);
    expect(parts).toHaveLength(2);
    expect(parts.every((part) => part.startsWith("- item"))).toBe(true);
  });

  it("returns nothing for empty text", () => {
    expect(splitText("  \n\n ", 100)).toEqual([]);
  });
});
