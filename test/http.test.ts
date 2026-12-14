import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/http/app.js";
import { createRateLimit } from "../src/http/rate-limit.js";
import { createSearch } from "../src/search/search.js";
import { fakeEmbedder, fixtureStore } from "./fixtures.js";

type App = ReturnType<typeof createApp>;
let app: App;

beforeEach(async () => {
  const store = await fixtureStore();
  app = createApp({
    store,
    search: createSearch(store, fakeEmbedder),
    allowedHosts: ["localhost"],
    clientAddress: () => "192.0.2.1",
    requestsPerMinute: 5,
  });
});

const get = (path: string, host = "localhost") => app.request(`http://${host}${path}`, { headers: { host } });

describe("GET /api/search", () => {
  it("returns cited passages", async () => {
    const response = await get("/api/search?query=hmac&limit=1");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ results: [{ sectionId: "signatures" }] });
  });

  it.each([
    ["", "A question is required."],
    ["?query=a", "Write at least 3 characters."],
    [`?query=${"x".repeat(301)}`, "Keep the question under 300 characters."],
    ["?query=password&limit=99", "At most 10 passages."],
  ])("explains what is wrong with %s", async (qs, error) => {
    const response = await get(`/api/search${qs}`);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
  });

  it("limits how often one address can ask", async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await get("/api/search?query=hmac")).status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });
});

describe("the server", () => {
  it("refuses a Host it does not serve", async () => {
    expect((await get("/api/search?query=hmac", "evil.example")).status).toBe(403);
  });

  it("sends a content security policy", async () => {
    expect((await get("/health")).headers.get("content-security-policy")).toContain("default-src 'self'");
  });

  it("reports health to a checker that uses any host name, without using up the limit", async () => {
    for (let i = 0; i < 8; i++) expect((await get("/health", "127.0.0.1")).status).toBe(200);
  });

  it("answers MCP requests", async () => {
    const response = await app.request("http://localhost/mcp", {
      method: "POST",
      headers: { host: "localhost", "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(await response.text()).toContain("search_guidance");
  });

  it("refuses a batch, which would fit many searches into one counted request", async () => {
    const response = await app.request("http://localhost/mcp", {
      method: "POST",
      headers: { host: "localhost", "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify([1, 2].map((id) => ({ jsonrpc: "2.0", id, method: "tools/list" }))),
    });
    expect(response.status).toBe(400);
  });

  it("refuses an oversized body", async () => {
    const response = await app.request("http://localhost/mcp", {
      method: "POST",
      headers: { host: "localhost", "content-type": "application/json" },
      body: JSON.stringify({ padding: "x".repeat(200_000) }),
    });
    expect(response.status).toBe(413);
  });
});

describe("createRateLimit", () => {
  it("counts each address on its own and starts over after a minute", () => {
    let now = 0;
    const allow = createRateLimit(1, () => now);
    expect([allow("a"), allow("a"), allow("b")]).toEqual([true, false, true]);
    now = 60_000;
    expect(allow("a")).toBe(true);
  });
});
