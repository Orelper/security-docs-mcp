import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createMcpServer, type Deps } from "../src/mcp/server.js";
import { createSearch } from "../src/search/search.js";
import type { IndexStore } from "../src/store/index-store.js";
import { fakeEmbedder, fixtureStore } from "./fixtures.js";

async function connect(deps: Deps): Promise<Client> {
  const client = new Client({ name: "test", version: "1.0.0" }, { versionNegotiation: { mode: "auto" } });
  const handler = createMcpHandler(() => createMcpServer(deps));
  const fetch = (url: string | URL, init?: RequestInit) => handler.fetch(new Request(url, init));
  await client.connect(new StreamableHTTPClientTransport(new URL("http://test.local/mcp"), { fetch }));
  return client;
}

let store: IndexStore;
let client: Client;
beforeAll(async () => {
  store = await fixtureStore();
  client = await connect({ store, search: createSearch(store, fakeEmbedder) });
});
afterAll(() => client.close());

const call = (name: string, args: Record<string, unknown>) => client.callTool({ name, arguments: args });
const textOf = (result: Awaited<ReturnType<typeof call>>) => JSON.stringify(result.content);

describe("MCP tools", () => {
  it("offers three read-only tools", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(["list_guides", "read_section", "search_guidance"]);
    expect(tools.every((tool) => tool.annotations?.readOnlyHint)).toBe(true);
  });

  it("search_guidance returns passages with their source", async () => {
    const result = await call("search_guidance", { query: "hmac signature", limit: 1 });
    expect(result.structuredContent).toMatchObject({
      results: [{ sectionId: "signatures", url: expect.stringContaining("Webhook_Guide.html#signatures") }],
    });
    expect(textOf(result)).toContain("Webhook_Guide.html#signatures");
  });

  it.each([{ query: "a" }, { query: "x".repeat(301) }, { query: "password", limit: 50 }, {}])(
    "search_guidance rejects bad input %#",
    async (args) => expect((await call("search_guidance", args)).isError).toBe(true),
  );

  it("search_guidance does not reveal what broke on the server", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = await connect({ store, search: () => Promise.reject(new Error("ENOENT /app/data/secret-path")) });
    const result = await broken.callTool({ name: "search_guidance", arguments: { query: "passwords" } });
    expect(result.isError).toBe(true);
    expect(textOf(result)).not.toContain("secret-path");
    expect(log).toHaveBeenCalled();
    log.mockRestore();
    await broken.close();
  });

  it("read_section returns the section and what is below it", async () => {
    const result = await call("read_section", { guide: "Webhook_Guide", section: "signatures" });
    expect(result.structuredContent).toMatchObject({ subsections: [{ sectionId: "timing" }] });
  });

  it("read_section suggests the closest ids when one is wrong", async () => {
    const wrongSection = await call("read_section", { guide: "Webhook_Guide", section: "signature-check" });
    expect(wrongSection.isError).toBe(true);
    expect(textOf(wrongSection)).toContain("signatures");

    const wrongGuide = await call("read_section", { guide: "Webhooks", section: "signatures" });
    expect(wrongGuide.isError).toBe(true);
    expect(textOf(wrongGuide)).toContain("Webhook_Guide");
  });

  it("list_guides filters by title", async () => {
    const result = await call("list_guides", { contains: "pass" });
    expect(result.structuredContent).toMatchObject({ guides: [{ id: "Password_Guide" }] });
  });
});
