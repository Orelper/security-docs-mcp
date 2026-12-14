import { z } from "zod";
import { DEFAULT_LIMIT } from "./search.js";

/** What a search accepts, from an agent and from the web page alike. */
export const searchInput = z.object({
  query: z.string().trim().min(3).max(300).describe("A security question or topic, in plain words"),
  limit: z.coerce.number().int().min(1).max(10).default(DEFAULT_LIMIT).describe("How many passages to return"),
});
