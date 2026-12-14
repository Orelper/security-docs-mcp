import { mkdir, rename, rm } from "node:fs/promises";
import { loadConfig } from "../config.js";
import { createLocalEmbedder } from "../embed/local-embedder.js";
import { downloadGuides } from "../ingest/download.js";
import { indexGuides } from "../ingest/index-guides.js";
import { createIndex } from "../store/index-store.js";

/** The models read about 256 to 512 word pieces. 1,000 characters of English fits in the smaller one. */
const MAX_CHARS = 1000;

const config = loadConfig();
const unfinished = `${config.indexPath}.tmp`;

await mkdir(config.DATA_DIR, { recursive: true });
await rm(unfinished, { force: true });

console.log("Downloading the OWASP Cheat Sheets...");
const guides = await downloadGuides();

console.log(`Embedding ${guides.length} guides with ${config.EMBEDDING_MODEL}...`);
const embedder = await createLocalEmbedder(config.EMBEDDING_MODEL, config.modelDir);
const store = createIndex(unfinished, embedder.dimensions);
const count = await indexGuides(guides, { store, embedder, maxChars: MAX_CHARS });
store.close();

// Written under another name first, so a failed build never replaces a working index.
await rename(unfinished, config.indexPath);
console.log(`Saved ${count} passages to ${config.indexPath}`);
