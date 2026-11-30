import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type AccessContext, canSeeWorkspace } from "./access.js";
import { MEMBERS, TASKS, WORKSPACES, type Task } from "./data.js";

const json = (value: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
});

const fail = (message: string) => ({
  content: [{ type: "text" as const, text: message }],
  isError: true,
});

/**
 * Builds an MCP server for one access context.
 * Tools are registered only when the matching scope is granted,
 * so the agent never even sees an action it is not allowed to take.
 */
export function createServer(ctx: AccessContext): McpServer {
  const server = new McpServer({ name: "taskboard-mcp", version: "0.1.0" });
  const tasks: Task[] = TASKS.map((t) => ({ ...t }));
  let nextId = tasks.length + 1;

  const visibleTasks = () => tasks.filter((t) => canSeeWorkspace(ctx, t.workspace));
  const visibleMembers = () => MEMBERS.filter((m) => canSeeWorkspace(ctx, m.workspace));

  if (ctx.scopes.has("tasks:read")) {
    server.registerTool(
      "list_tasks",
      {
        title: "List tasks",
        description: "List tasks in the workspaces this agent can see, optionally filtered by status.",
        inputSchema: { status: z.enum(["todo", "doing", "done"]).optional() },
      },
      async ({ status }) => json(visibleTasks().filter((t) => !status || t.status === status)),
    );

    server.registerTool(
      "get_task",
      {
        title: "Get task",
        description: "One task by id.",
        inputSchema: { taskId: z.string() },
      },
      async ({ taskId }) => {
        const task = visibleTasks().find((t) => t.id === taskId);
        // Same answer for "does not exist" and "not your workspace", so nothing leaks.
        return task ? json(task) : fail(`Task ${taskId} not found.`);
      },
    );
  }

  if (ctx.scopes.has("members:read")) {
    server.registerTool(
      "list_members",
      {
        title: "List members",
        description: "Members of the workspaces this agent can see.",
        inputSchema: {},
      },
      async () => json(visibleMembers()),
    );
  }

  if (ctx.scopes.has("tasks:write")) {
    server.registerTool(
      "create_task",
      {
        title: "Create task",
        description: "Add a task to a workspace. New tasks always start in 'todo'.",
        inputSchema: {
          workspace: z.enum(WORKSPACES),
          title: z.string().min(3).max(120),
          assigneeId: z.string().optional(),
        },
        annotations: { destructiveHint: false, idempotentHint: false },
      },
      async ({ workspace, title, assigneeId }) => {
        if (!canSeeWorkspace(ctx, workspace)) return fail(`Workspace ${workspace} not found.`);
        if (assigneeId && !visibleMembers().some((m) => m.id === assigneeId && m.workspace === workspace)) {
          return fail(`Member ${assigneeId} is not in workspace ${workspace}.`);
        }
        const task: Task = { id: `t-${nextId++}`, title, status: "todo", workspace, assigneeId };
        tasks.push(task);
        return json(task);
      },
    );
  }

  return server;
}
