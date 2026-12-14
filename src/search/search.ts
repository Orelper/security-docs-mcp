import type { Embedder } from "../embed/embedder.js";
import type { IndexStore } from "../store/index-store.js";
import type { Passage, SearchMode } from "../types.js";
import { fuseRanks } from "./fuse.js";

export const DEFAULT_LIMIT = 5;
/** The evals put this and "combined" about level, so the simpler one runs. */
export const DEFAULT_MODE: SearchMode = "vector";
const CANDIDATES = 20;

export interface SearchOptions {
  limit?: number;
  mode?: SearchMode;
}

export type Search = (query: string, options?: SearchOptions) => Promise<Passage[]>;

/** The one search the MCP tools, the JSON API and the evals all call. */
export function createSearch(store: IndexStore, embedder: Embedder): Search {
  const byWord = (query: string) => store.keywordSearch(query, CANDIDATES);
  const byMeaning = async (query: string) => {
    const [vector] = await embedder.embed([query], "query");
    return store.vectorSearch(vector!, CANDIDATES);
  };

  return async (query, { limit = DEFAULT_LIMIT, mode = DEFAULT_MODE } = {}) => {
    // When two passages tie in the fusion, the list that comes first wins.
    const lists = [
      ...(mode === "keyword" ? [] : [await byMeaning(query)]),
      ...(mode === "vector" ? [] : [byWord(query)]),
    ];
    return onePerSection(store.passages(fuseRanks(lists))).slice(0, limit);
  };
}

/** A long section has several passages. Showing the best one leaves room for other sources. */
function onePerSection(passages: Passage[]): Passage[] {
  const seen = new Set<string>();
  return passages.filter((passage) => !seen.has(passage.url) && seen.add(passage.url));
}
