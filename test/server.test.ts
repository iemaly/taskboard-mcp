import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { accessFromEnv } from "../src/access.js";
import { createServer } from "../src/server.js";

async function connect(env: Record<string, string>) {
  const [clientT, serverT] = InMemoryTransport.createLinkedPair();
  await createServer(accessFromEnv(env)).connect(serverT);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientT);
  return client;
}

const text = (r: any) => r.content[0].text as string;

describe("scopes decide which tools exist", () => {
  it("read-only agent cannot see write tools", async () => {
    const c = await connect({ MCP_SCOPES: "tasks:read", MCP_WORKSPACES: "design" });
    const names = (await c.listTools()).tools.map((t) => t.name).sort();
    expect(names).toEqual(["get_task", "list_tasks"]);
  });

  it("all scopes expose all tools", async () => {
    const c = await connect({ MCP_SCOPES: "tasks:read,members:read,tasks:write", MCP_WORKSPACES: "design" });
    const names = (await c.listTools()).tools.map((t) => t.name).sort();
    expect(names).toEqual(["create_task", "get_task", "list_members", "list_tasks"]);
  });

  it("rejects unknown scopes at startup", () => {
    expect(() => accessFromEnv({ MCP_SCOPES: "admin" })).toThrow(/Unknown scope/);
  });
});

describe("workspace scoping", () => {
  it("only returns tasks from allowed workspaces", async () => {
    const c = await connect({ MCP_SCOPES: "tasks:read", MCP_WORKSPACES: "marketing" });
    const tasks = JSON.parse(text(await c.callTool({ name: "list_tasks", arguments: {} })));
    expect(tasks.map((t: any) => t.id)).toEqual(["t-3", "t-4"]);
  });

  it("no workspaces means nothing is visible", async () => {
    const c = await connect({ MCP_SCOPES: "tasks:read" });
    const tasks = JSON.parse(text(await c.callTool({ name: "list_tasks", arguments: {} })));
    expect(tasks).toEqual([]);
  });

  it("hides other workspaces with the same error as a missing id", async () => {
    const c = await connect({ MCP_SCOPES: "tasks:read", MCP_WORKSPACES: "design" });
    const other = await c.callTool({ name: "get_task", arguments: { taskId: "t-3" } });
    const missing = await c.callTool({ name: "get_task", arguments: { taskId: "t-99" } });
    expect(other.isError).toBe(true);
    expect(text(other)).toBe("Task t-3 not found.");
    expect(text(missing)).toBe("Task t-99 not found.");
  });

  it("members are filtered by workspace too", async () => {
    const c = await connect({ MCP_SCOPES: "members:read", MCP_WORKSPACES: "design" });
    const members = JSON.parse(text(await c.callTool({ name: "list_members", arguments: {} })));
    expect(members.map((m: any) => m.id)).toEqual(["m-1", "m-2"]);
  });
});

describe("create_task", () => {
  const env = { MCP_SCOPES: "tasks:read,tasks:write", MCP_WORKSPACES: "design" };

  it("creates a todo task in an allowed workspace", async () => {
    const c = await connect(env);
    const r = await c.callTool({ name: "create_task", arguments: { workspace: "design", title: "Icon audit", assigneeId: "m-2" } });
    expect(JSON.parse(text(r))).toMatchObject({ status: "todo", workspace: "design", assigneeId: "m-2" });
  });

  it("refuses a workspace the agent cannot see", async () => {
    const c = await connect(env);
    const r = await c.callTool({ name: "create_task", arguments: { workspace: "marketing", title: "Sneaky task" } });
    expect(r.isError).toBe(true);
    expect(text(r)).toBe("Workspace marketing not found.");
  });
});
