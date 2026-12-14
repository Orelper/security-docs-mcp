import { linesWithFences } from "./markdown.js";

/**
 * Splits a section's text into pieces of at most `maxChars`, at blank lines where possible and
 * between lines otherwise. A code block always stays whole, even when it is longer than the limit.
 */
export function splitText(text: string, maxChars: number): string[] {
  const pieces: string[] = [];
  let current = "";

  for (const block of blocks(text, maxChars)) {
    const joined = current ? `${current}${block.separator}${block.text}` : block.text;
    if (joined.length <= maxChars) {
      current = joined;
    } else {
      if (current) pieces.push(current);
      current = block.text;
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

interface Block {
  text: string;
  separator: "\n" | "\n\n";
}

/** Paragraphs and code blocks. A paragraph over the limit (usually a long list) becomes lines. */
function* blocks(text: string, maxChars: number): Generator<Block> {
  for (const { text: block, isCode } of paragraphs(text)) {
    if (isCode || block.length <= maxChars) {
      yield { text: block, separator: "\n\n" };
      continue;
    }
    for (const [index, line] of block.split("\n").entries()) {
      yield { text: line, separator: index === 0 ? "\n\n" : "\n" };
    }
  }
}

function* paragraphs(text: string): Generator<{ text: string; isCode: boolean }> {
  let lines: string[] = [];
  let hasCode = false;

  for (const { line, inCode } of linesWithFences(text)) {
    if (inCode || line.trim()) {
      lines.push(line);
      hasCode ||= inCode;
    } else if (lines.length > 0) {
      yield { text: lines.join("\n"), isCode: hasCode };
      lines = [];
      hasCode = false;
    }
  }
  if (lines.length > 0) yield { text: lines.join("\n"), isCode: hasCode };
}
