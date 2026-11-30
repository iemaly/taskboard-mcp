import { WORKSPACES, type Workspace } from "./data.js";

export const SCOPES = ["tasks:read", "members:read", "tasks:write"] as const;
export type Scope = (typeof SCOPES)[number];

/**
 * What the connected agent is allowed to do.
 * In a real deployment this would come from a validated OAuth access token.
 * Here it comes from environment variables so the demo runs anywhere.
 */
export interface AccessContext {
  scopes: ReadonlySet<Scope>;
  workspaces: ReadonlySet<Workspace>;
}

function parseList<T extends string>(raw: string | undefined, allowed: readonly T[], name: string): Set<T> {
  if (!raw || raw.trim() === "") return new Set();
  const out = new Set<T>();
  for (const part of raw.split(",").map((p) => p.trim()).filter(Boolean)) {
    if (!(allowed as readonly string[]).includes(part)) {
      throw new Error(`Unknown ${name} "${part}". Allowed: ${allowed.join(", ")}`);
    }
    out.add(part as T);
  }
  return out;
}

export function accessFromEnv(env: NodeJS.ProcessEnv = process.env): AccessContext {
  return {
    scopes: parseList(env.MCP_SCOPES ?? "tasks:read", SCOPES, "scope"),
    workspaces: parseList(env.MCP_WORKSPACES, WORKSPACES, "workspace"),
  };
}

/** An empty workspace set means nothing is visible. Access is opt-in, never default-all. */
export function canSeeWorkspace(ctx: AccessContext, workspace: Workspace): boolean {
  return ctx.workspaces.has(workspace);
}
