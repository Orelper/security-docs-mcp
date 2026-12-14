import { serve } from "@hono/node-server";
import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context } from "hono";
import { loadConfig } from "../config.js";
import { createApp } from "../http/app.js";
import { createDeps } from "../runtime.js";

const config = loadConfig();
const header = config.CLIENT_IP_HEADER;

const clientAddress = (c: Context) =>
  (header && c.req.header(header)) || getConnInfo(c).remote.address || "unknown";

const app = createApp({ ...(await createDeps(config)), allowedHosts: config.ALLOWED_HOSTS, clientAddress });

serve({ fetch: app.fetch, hostname: config.HOST, port: config.PORT }, ({ port }) => {
  console.log(`Page: http://localhost:${port}   MCP: http://localhost:${port}/mcp`);
});
