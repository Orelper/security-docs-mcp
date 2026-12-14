import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { extract } from "tar";
import type { GuideSource } from "./index-guides.js";

/** Pinned, so the index and the eval results can be reproduced. */
export const CORPUS_COMMIT = "28f30c5c8134247c19ae4a0e7c7826365ceb92d7";
const ARCHIVE = `https://codeload.github.com/OWASP/CheatSheetSeries/tar.gz/${CORPUS_COMMIT}`;

/** Downloads the guides. They are CC BY-SA 4.0 and are not stored in this repository. */
export async function downloadGuides(): Promise<GuideSource[]> {
  const response = await fetch(ARCHIVE);
  if (!response.ok || !response.body) throw new Error(`Downloading the guides failed: HTTP ${response.status}`);

  const folder = await mkdtemp(join(tmpdir(), "guides-"));
  try {
    const isGuide = (path: string) => /^[^/]+\/cheatsheets\/[^/]+\.md$/.test(path);
    await extract({ input: response.body, cwd: folder, strip: 2, filter: isGuide });
    const files = (await readdir(folder)).sort();
    return await Promise.all(
      files.map(async (file) => ({ id: basename(file, ".md"), markdown: await readFile(join(folder, file), "utf8") })),
    );
  } finally {
    await rm(folder, { recursive: true });
  }
}
