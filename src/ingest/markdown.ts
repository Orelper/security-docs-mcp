/** A heading and the text under it, up to the next heading of any level. */
export interface Section {
  level: number;
  heading: string;
  anchor: string;
  body: string;
}

const HEADING = /^(#{1,6})\s+(.+?)\s*#*$/;

/**
 * Yields each line with whether it belongs to a fenced code block. A fence closes only on the same
 * character, at least as long as the one that opened it. Backticks with more backticks later on the
 * same line are inline code, not a fence.
 */
export function* linesWithFences(markdown: string): Generator<{ line: string; inCode: boolean }> {
  let fence = "";
  for (const line of markdown.split("\n")) {
    const marker = /^\s*(`{3,}(?!.*`)|~{3,})/.exec(line)?.[1] ?? "";
    if (!fence && marker) {
      fence = marker;
      yield { line, inCode: true };
    } else if (fence) {
      yield { line, inCode: true };
      if (marker.startsWith(fence) && line.trim() === marker) fence = "";
    } else {
      yield { line, inCode: false };
    }
  }
}

export function parseSections(markdown: string): Section[] {
  const sections: Section[] = [];
  const used = new Set<string>();
  let lines: string[] = [];

  const closeSection = () => {
    const current = sections.at(-1);
    if (current) current.body = lines.join("\n").trim();
    lines = [];
  };

  for (const { line, inCode } of linesWithFences(markdown)) {
    const match = inCode ? null : HEADING.exec(line);
    if (!match) {
      lines.push(line);
      continue;
    }
    closeSection();
    const heading = plainText(match[2] ?? "");
    sections.push({ level: match[1]?.length ?? 1, heading, anchor: uniqueAnchor(slugify(heading), used), body: "" });
  }
  closeSection();
  return sections;
}

function plainText(heading: string): string {
  return heading
    .replace(/<[^>]+>/g, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*]/g, "")
    .trim();
}

/** Matches Python-Markdown, which builds the anchors on the OWASP site. */
export function slugify(heading: string): string {
  return heading
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, "-");
}

function uniqueAnchor(slug: string, used: Set<string>): string {
  let anchor = slug;
  for (let n = 1; used.has(anchor); n++) anchor = `${slug}_${n}`;
  used.add(anchor);
  return anchor;
}
