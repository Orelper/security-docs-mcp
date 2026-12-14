import { z } from "zod";
import { DEFAULT_LIMIT } from "./search.js";

/** What a search accepts, from an agent and from the web page alike. */
export const searchInput = z.object({
  query: z
    .string("A question is required.")
    .trim()
    .min(3, "Write at least 3 characters.")
    .max(300, "Keep the question under 300 characters.")
    .describe("A security question or topic, in plain words"),
  limit: z.coerce.number().int().min(1).max(10, "At most 10 passages.").default(DEFAULT_LIMIT).describe("How many passages to return"),
});
