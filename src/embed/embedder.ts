/** Turns text into vectors whose distance reflects meaning. */
export interface Embedder {
  readonly dimensions: number;
  /** Some models expect questions and documents to be marked differently. */
  embed(texts: string[], kind: "query" | "passage"): Promise<Float32Array[]>;
}
