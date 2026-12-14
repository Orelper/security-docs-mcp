import { createMcpHonoApp } from "@modelcontextprotocol/hono";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import { createMcpServer, type Deps } from "../mcp/server.js";
import { searchInput } from "../search/query.js";
import { createRateLimit } from "./rate-limit.js";

export interface AppOptions extends Deps {
  allowedHosts: string[];
  /** How to tell visitors apart. Behind a proxy the address comes from a header, so the caller decides. */
  clientAddress: (c: Context) => string;
  requestsPerMinute?: number;
}

const MAX_BODY_BYTES = 100_000;
const WEB_ROOT = "dist/web";

/** One server for the web page, the JSON API and MCP. */
export function createApp({ store, search, allowedHosts, clientAddress, requestsPerMinute = 60 }: AppOptions) {
  const allow = createRateLimit(requestsPerMinute);
  const mcp = createMcpHandler(() => createMcpServer({ store, search }));

  // Checks the Host and Origin headers, so another website cannot reach a server running on localhost.
  const routes = createMcpHonoApp({ host: "0.0.0.0", allowedHosts, allowedOrigins: allowedHosts });

  routes.get("/api/search", async (c) => {
    const input = searchInput.safeParse(c.req.query());
    if (!input.success) return c.json({ error: input.error.issues.map((issue) => issue.message).join(" ") }, 400);
    return c.json({ results: await search(input.data.query, { limit: input.data.limit }) });
  });

  routes.all("/mcp", (c: Context) => {
    const parsedBody = c.get("parsedBody");
    // A batch is one request to the rate limit but could hold a hundred searches.
    if (Array.isArray(parsedBody)) return c.json({ error: "Batches are not supported. Send one message." }, 400);
    return mcp.fetch(c.req.raw, { parsedBody });
  });
  routes.use("*", serveStatic({ root: WEB_ROOT }));

  const app = new Hono();
  app.use(secureHeaders({ contentSecurityPolicy: { defaultSrc: ["'self'"], frameAncestors: ["'none'"] } }));
  app.use(bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => c.json({ error: "Request too large" }, 413) }));
  for (const path of ["/api/*", "/mcp"]) {
    app.use(path, async (c, next) => {
      if (!allow(clientAddress(c))) return c.json({ error: "Too many requests. Try again in a minute." }, 429);
      await next();
    });
  }
  // Ahead of the Host check: a hosting platform checks health by its own internal address.
  app.get("/health", (c) => c.json({ ok: true, guides: store.guides().length }));
  app.route("/", routes);
  app.onError((error, c) => {
    console.error(error);
    return c.json({ error: "Something went wrong on the server" }, 500);
  });
  return app;
}
