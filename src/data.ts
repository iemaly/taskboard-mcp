// Sample data for a fictional task board.

export const WORKSPACES = ["design", "marketing", "open-source"] as const;
export type Workspace = (typeof WORKSPACES)[number];

export type Status = "todo" | "doing" | "done";

export interface Member {
  id: string;
  name: string;
  workspace: Workspace;
}

export interface Task {
  id: string;
  title: string;
  status: Status;
  workspace: Workspace;
  assigneeId?: string;
}

export const MEMBERS: Member[] = [
  { id: "m-1", name: "Robin", workspace: "design" },
  { id: "m-2", name: "Kai", workspace: "design" },
  { id: "m-3", name: "Mira", workspace: "marketing" },
  { id: "m-4", name: "Theo", workspace: "open-source" },
];

export const TASKS: Task[] = [
  { id: "t-1", title: "New onboarding illustrations", status: "doing", workspace: "design", assigneeId: "m-1" },
  { id: "t-2", title: "Dark mode colour tokens", status: "todo", workspace: "design", assigneeId: "m-2" },
  { id: "t-3", title: "Launch blog post", status: "todo", workspace: "marketing", assigneeId: "m-3" },
  { id: "t-4", title: "Newsletter template", status: "done", workspace: "marketing" },
  { id: "t-5", title: "Release v2.0 changelog", status: "doing", workspace: "open-source", assigneeId: "m-4" },
];
