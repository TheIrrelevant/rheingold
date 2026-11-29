/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/workspace-tools.ts in S11b): Shim: the Tools/ registry and tool_info moved to src/features/workspace (pilot S5a).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/workspace (pilot S5a); this file keeps the old root-based signatures until S11
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as workspace from "../features/workspace/index.ts";
import type { WorkspaceTool } from "../features/workspace/index.ts";
import { createFs, createPaths } from "../infra/index.ts";

export type { WorkspaceTool } from "../features/workspace/index.ts";

const registry = (root: string) => workspace.createToolRegistry(createFs(), createPaths(root));

export const listWorkspaceTools = (root: string): WorkspaceTool[] => workspace.listWorkspaceTools(registry(root));
export const workspaceToolInfo = (root: string, id: string): { id: string; manifest: string; text: string } =>
  workspace.workspaceToolInfo(registry(root), id);
export const registerWorkspaceTools = (server: McpServer, root: string): void =>
  workspace.registerWorkspaceTools(server, { registry: registry(root) });
