import { join } from "node:path";
import { z } from "zod";
import { MODEL_NAMES } from "./embed/models.js";

const list = z.string().transform((value) => value.split(",").map((item) => item.trim()).filter(Boolean));

const Env = z.object({
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATA_DIR: z.string().default("data"),
  EMBEDDING_MODEL: z.enum(MODEL_NAMES).default("bge-small-en-v1.5"),
  ALLOWED_HOSTS: list.default(["localhost", "127.0.0.1"]),
  CLIENT_IP_HEADER: z.string().optional(),
});

export type Config = ReturnType<typeof loadConfig>;

/** Reads the environment once. A bad value stops the program with a message naming the variable. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = Env.safeParse(env);
  if (!parsed.success) throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
  const { DATA_DIR, EMBEDDING_MODEL } = parsed.data;
  return {
    ...parsed.data,
    // Vectors from different models cannot be compared, so each model gets its own index.
    indexPath: join(DATA_DIR, `index-${EMBEDDING_MODEL}.db`),
    modelDir: join(DATA_DIR, "models"),
  };
}
