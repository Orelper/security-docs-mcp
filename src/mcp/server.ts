import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { searchInput } from "../search/query.js";
import type { Search } from "../search/search.js";
import type { IndexStore } from "../store/index-store.js";
import type { Passage } from "../types.js";
import { closest } from "./suggest.js";

export interface Deps {
  store: IndexStore;
  search: Search;
}

const INSTRUCTIONS = `Searches the OWASP Cheat Sheet Series (unofficial, CC BY-SA 4.0).
Start with search_guidance. Use read_section when a passage is cut short or you need its surroundings.
Cite the url of every passage you rely on. If the passages do not answer the question, say so.`;

const passage = z.object({
  guideId: z.string(),
  guideTitle: z.string(),
  sectionId: z.string(),
  path: z.array(z.string()),
  text: z.string(),
  url: z.string(),
});
const sectionText = passage.extend({
  subsections: z.array(z.object({ sectionId: z.string(), heading: z.string() })),
});
const guide = z.object({ id: z.string(), title: z.string(), url: z.string() });

const annotations = { readOnlyHint: true, openWorldHint: false };
const text = (value: string) => [{ type: "text" as const, text: value }];
const failure = (message: string) => ({ content: text(message), isError: true });

/** A new server per connection. The store and the search behind it are shared. */
export function createMcpServer({ store, search }: Deps): McpServer {
  const server = new McpServer({ name: "security-docs-mcp", version: "0.1.0" }, { instructions: INSTRUCTIONS });

  server.registerTool(
    "search_guidance",
    {
      title: "Search security guidance",
      description: "Find passages in the OWASP Cheat Sheets that answer a security question. Each has a source link.",
      inputSchema: searchInput,
      outputSchema: z.object({ results: z.array(passage) }),
      annotations,
    },
    async ({ query, limit }) => {
      try {
        const results = await search(query, { limit });
        return { content: text(results.map(formatPassage).join("\n\n---\n\n")), structuredContent: { results } };
      } catch (error) {
        // The SDK would pass the error's own text to the caller, and it can name files on this server.
        console.error(error);
        return failure("The search failed on the server. Try again in a moment.");
      }
    },
  );

  server.registerTool(
    "read_section",
    {
      title: "Read one section",
      description: "Read the full text of a section found by search_guidance, and the list of its subsections.",
      inputSchema: z.object({
        guide: z.string().max(200).describe("guideId from a search result"),
        section: z.string().max(300).describe("sectionId from a search result"),
      }),
      outputSchema: sectionText,
      annotations,
    },
    async ({ guide: guideId, section }) => {
      const found = store.section(guideId, section);
      if (!found) return failure(unknownSection(store, guideId, section));
      const below = found.subsections.map((s) => `- ${s.heading} (${s.sectionId})`).join("\n");
      const content = text(formatPassage(found) + (below && `\n\nSubsections:\n${below}`));
      return { content, structuredContent: { ...found } };
    },
  );

  server.registerTool(
    "list_guides",
    {
      title: "List guides",
      description: "List the OWASP Cheat Sheets that can be searched, optionally filtered by title.",
      inputSchema: z.object({ contains: z.string().max(100).optional().describe("Part of a title") }),
      outputSchema: z.object({ guides: z.array(guide) }),
      annotations,
    },
    async ({ contains }) => {
      const guides = store.guides(contains);
      return { content: text(guides.map((g) => `${g.title} (${g.id})`).join("\n")), structuredContent: { guides } };
    },
  );

  return server;
}

const formatPassage = (p: Passage) => `${[p.guideTitle, ...p.path].join(" > ")}\nSource: ${p.url}\n\n${p.text}`;

function unknownSection(store: IndexStore, guideId: string, section: string): string {
  const sectionIds = store.sectionIds(guideId);
  if (sectionIds.length > 0) {
    return `No section "${section}" in ${guideId}. Closest: ${closest(section, sectionIds, 5).join(", ")}`;
  }
  const guideIds = store.guides().map((g) => g.id);
  return `No guide "${guideId}". Closest: ${closest(guideId, guideIds, 5).join(", ")}`;
}
