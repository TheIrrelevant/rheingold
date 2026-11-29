/*
 * ---metadata---
 * type: app-source
 * @description: Plugin contracts (draft section 8, ADR 0009/0011): Ctx (business-safe ports), Infra (IO ports, only for the factories in src/plugins.ts), PluginFactory, ToolServer (structural subset of the MCP server, SDK stays out of the kernel) and ToolGroup. SessionPort and Catalog join Ctx in S7; HookRule joins in S9.
 * @layer: shared
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: HookInfra and the infra parameter of PluginFactory (pilot S9b); earlier: create (pilot S6)
 */
import type { Calendar, Clock, Config, Fs, Git, Hash, Log, Paths, TempStore, Transcript, UsageSnapshot } from "./ports.ts";

/** Business-safe capabilities, built once per process in the entry. IO primitives (Fs, TempStore) are never on it. */
export interface Ctx {
  config: Config;
  paths: Paths;
  clock: Clock;
  hash: Hash;
  log: Log;
}

/** IO-heavy ports, built in the entry and handed only to the factories in src/plugins.ts. */
export interface Infra {
  fs: Fs;
  calendar: Calendar;
  /** Loads a module by absolute file path (dynamic import), for plugins that mount another repo's code. */
  load(file: string): Promise<unknown>;
}

export type PluginFactory<T, I extends Infra = Infra> = (ctx: Ctx, io: I) => T;

/** Infra of the hook process: the ports only hook rules need (session temp store, git, transcripts, usage snapshot). */
export interface HookInfra extends Infra {
  temp: TempStore;
  git: Git;
  transcript: Transcript;
  usage: UsageSnapshot;
}

/** Structural subset of the MCP server the tool groups use; the SDK type stays out of the kernel. */
export interface ToolServer {
  tool(name: string, ...rest: unknown[]): unknown;
}

/** One removable set of MCP tools; registration order is list order. */
export interface ToolGroup {
  id: string;
  register(server: ToolServer): void | Promise<unknown>;
}
