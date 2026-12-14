import type { Config } from "./config.js";
import { createLocalEmbedder } from "./embed/local-embedder.js";
import type { Deps } from "./mcp/server.js";
import { createSearch } from "./search/search.js";
import { openIndex } from "./store/index-store.js";

/** Opens the index and loads the model: the slow part, done once when a program starts. */
export async function createDeps(config: Config): Promise<Deps> {
  const store = openIndex(config.indexPath);
  const embedder = await createLocalEmbedder(config.EMBEDDING_MODEL, config.modelDir);
  return { store, search: createSearch(store, embedder) };
}
