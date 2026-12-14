import type { Embedder } from "../src/embed/embedder.js";
import { indexGuides, type GuideSource } from "../src/ingest/index-guides.js";
import { createIndex, type IndexStore } from "../src/store/index-store.js";

/** Short documents written for these tests. They are not OWASP text. */
export const GUIDES: GuideSource[] = [
  {
    id: "Webhook_Guide",
    markdown: [
      "# Webhook Guide",
      "Receiving calls from other systems.",
      "## Signatures",
      "Check the HMAC signature before parsing the body.",
      "### Timing",
      "Compare in constant time.",
      "## Replay",
      "Reject old timestamps.",
      "## References",
      "Nothing to index here.",
    ].join("\n\n"),
  },
  {
    id: "Password_Guide",
    markdown: [
      "# Password Guide",
      "## Hashing",
      "Use a slow hash such as Argon2id for every password.",
      "## Do",
      "Add a salt.",
      "## Do",
      "Allow long passwords with spaces.",
    ].join("\n\n"),
  },
  { id: "Old_Guide", markdown: "# DEPRECATED: Old Guide\n\nMoved elsewhere." },
];

/** Counts a few known words, so "meaning" is predictable and no model is downloaded. */
const TOPICS = [/hmac|signature|genuine/gi, /time|timestamp|old/gi, /password|hash|argon/gi, /salt|spaces/gi];

export const fakeEmbedder: Embedder = {
  dimensions: TOPICS.length,
  embed: async (texts) =>
    texts.map((text) => Float32Array.from(TOPICS, (topic) => (text.match(topic)?.length ?? 0) + 0.01)),
};

export async function fixtureStore(path = ":memory:"): Promise<IndexStore> {
  const store = createIndex(path, fakeEmbedder.dimensions);
  await indexGuides(GUIDES, { store, embedder: fakeEmbedder, maxChars: 400 });
  return store;
}
