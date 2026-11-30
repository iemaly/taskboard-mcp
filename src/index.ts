#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { accessFromEnv } from "./access.js";
import { createServer } from "./server.js";

const ctx = accessFromEnv();
const server = createServer(ctx);
await server.connect(new StdioServerTransport());
// stdout carries the protocol, so diagnostics go to stderr.
console.error(
  `taskboard-mcp ready. scopes=[${[...ctx.scopes].join(", ")}] workspaces=[${[...ctx.workspaces].join(", ")}]`,
);
