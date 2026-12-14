import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pipeline } from "@huggingface/transformers";
import type { Embedder } from "./embedder.js";
import { MODELS, type ModelName } from "./models.js";

/** Runs the model inside this process. It is downloaded once into `cacheDir` and needs no API key. */
export async function createLocalEmbedder(name: ModelName, cacheDir: string): Promise<Embedder> {
  const model = MODELS[name];
  const folder = resolve(cacheDir, model.repo, model.revision);
  // Given a model name the library asks huggingface.co about it even when the files are here. Given the
  // folder it does not, so a running server never depends on that site.
  const extract = existsSync(resolve(folder, "onnx/model_quantized.onnx"))
    ? await pipeline("feature-extraction", folder, { dtype: "q8" })
    : await pipeline("feature-extraction", model.repo, { dtype: "q8", revision: model.revision, cache_dir: cacheDir });

  return {
    dimensions: model.dimensions,
    async embed(texts, kind) {
      const input = kind === "query" ? texts.map((text) => model.queryPrefix + text) : texts;
      const output = await extract(input, { pooling: model.pooling, normalize: true });
      return (output.tolist() as number[][]).map((vector) => Float32Array.from(vector));
    },
  };
}
