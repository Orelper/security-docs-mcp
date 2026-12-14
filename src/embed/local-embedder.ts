import { pipeline } from "@huggingface/transformers";
import type { Embedder } from "./embedder.js";
import { MODELS, type ModelName } from "./models.js";

/** Runs the model inside this process. It is downloaded once into `cacheDir` and needs no API key. */
export async function createLocalEmbedder(name: ModelName, cacheDir: string): Promise<Embedder> {
  const model = MODELS[name];
  const extract = await pipeline("feature-extraction", model.repo, {
    dtype: "q8",
    revision: model.revision,
    cache_dir: cacheDir,
  });

  return {
    dimensions: model.dimensions,
    async embed(texts, kind) {
      const input = kind === "query" ? texts.map((text) => model.queryPrefix + text) : texts;
      const output = await extract(input, { pooling: model.pooling, normalize: true });
      return (output.tolist() as number[][]).map((vector) => Float32Array.from(vector));
    },
  };
}
