import type { Embedder } from "../embed/embedder.js";
import type { IndexStore, NewChunk } from "../store/index-store.js";
import { splitText } from "./chunk.js";
import { parseSections } from "./markdown.js";

export interface GuideSource {
  /** The file name without ".md". It is also the page name on the OWASP site. */
  id: string;
  markdown: string;
}

interface Options {
  store: IndexStore;
  embedder: Embedder;
  maxChars: number;
}

type PendingChunk = Omit<NewChunk, "vector">;

const BATCH = 32;

/** Splits every guide, embeds the pieces and writes them to the store. Returns the number of chunks. */
export async function indexGuides(guides: GuideSource[], { store, embedder, maxChars }: Options): Promise<number> {
  const chunks = guides.flatMap((guide) => addSections(guide, store, maxChars));
  for (let start = 0; start < chunks.length; start += BATCH) {
    const batch = chunks.slice(start, start + BATCH);
    const vectors = await embedder.embed(batch.map(embeddingText), "passage");
    store.addChunks(batch.map((chunk, i) => ({ ...chunk, vector: vectors[i]! })));
  }
  return chunks.length;
}

/** "Prevention" alone says little, so the guide and headings go in front of the text. */
const embeddingText = (chunk: PendingChunk) => `${[chunk.guideTitle, ...chunk.path].join(" > ")}\n${chunk.text}`;

/** Saves a guide's sections and returns their chunks, not yet embedded. */
function addSections(guide: GuideSource, store: IndexStore, maxChars: number): PendingChunk[] {
  const sections = parseSections(guide.markdown);
  const title = sections[0]?.heading ?? guide.id;
  if (title.startsWith("DEPRECATED")) return [];

  store.addGuide({ id: guide.id, title });
  const chunks: PendingChunk[] = [];
  const ancestors: { id: number; level: number; heading: string }[] = [];

  for (const { level, heading, anchor, body } of sections) {
    while (ancestors.length > 0 && ancestors.at(-1)!.level >= level) ancestors.pop();
    // The title is stored with the guide, so the path starts below it.
    const path = [...ancestors.slice(1).map((a) => a.heading), ...(ancestors.length > 0 ? [heading] : [])];
    const parentId = ancestors.at(-1)?.id ?? null;
    const sectionId = store.addSection({ guideId: guide.id, parentId, anchor, heading, path, body });
    ancestors.push({ id: sectionId, level, heading });

    if (heading === "References") continue;
    for (const text of splitText(body, maxChars)) chunks.push({ sectionId, guideTitle: title, path, text });
  }
  return chunks;
}
