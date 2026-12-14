import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { loadConfig } from "../config.js";
import { createMcpServer } from "../mcp/server.js";
import { createDeps } from "../runtime.js";

const deps = await createDeps(loadConfig());
serveStdio(() => createMcpServer(deps));

// stdout carries the protocol, so messages for people go to stderr.
console.error("security-docs-mcp is ready on stdio");
