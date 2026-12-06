/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the rheingold kernel: types, ports and pure shared helpers. Re-exports only.
 * @layer: surface
 * @depends: types.ts, ports.ts, plugin.ts, hook-rule.ts, session-owners.ts, prompt-text.ts, layout.ts, tool-result.ts, shell-words.ts, front-matter.ts, exclusions.ts, file-checks.ts, checked-path.ts, shell-command.ts, names.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: blockedChars exports (2026-11-30); earlier: userText (pilot S10c); earlier: SESSION_OWNERS (pilot S10b); earlier: HookRule and its events (pilot S9a); earlier: persona names (CP2 leak item 2); earlier: shell-command and checked-path helpers, session and edit snapshot ports (pilot S7a); plugin contracts (pilot S6); layout helpers and Config types (pilot S4); earlier: create (pilot S2)
 */
export { ALLOW, deny } from "./types.ts";
export type { Host, Outcome, Payload, Verdict } from "./types.ts";
export type {
  Calendar, CalendarResult, Clock, Config, ConfigFlags, EditSnapshot, FileStat, Fs, Git, Hash, HostDeps, Log, Paths, Pinger, SessionPort, SessionView, TempArea, TempStore, Transcript, UsageSnapshot
} from "./ports.ts";
export { SESSION_OWNERS } from "./session-owners.ts";
export { userText } from "./prompt-text.ts";
export type { Ctx, HookInfra, Infra, PluginFactory, ToolGroup, ToolServer } from "./plugin.ts";
export type { AgentHost, HookEvent, HookRule, NotificationEvent, PromptEvent, ShellEvent, SubagentEvent, ToolEvent } from "./hook-rule.ts";
export { heredocWord, shellSegments, stripHeredocs } from "./shell-words.ts";
export type { Segment } from "./shell-words.ts";
export { frontMatter, frontmatterValue } from "./front-matter.ts";
export { jsonResult } from "./tool-result.ts";
export { brandFolder, cleanPath, contentFilePattern, contentNamePattern, contentPathPattern, escapeRegex, mergeLayout, MONTHS, templateBody } from "./layout.ts";
export type { BrandFolders, Layout } from "./layout.ts";
export { BINARY_EXTS, checkedParts, EXCLUDED_DIRS, EXEMPT_FILES } from "./exclusions.ts";
export { blockedChars, hasTurkish, metadataPreview, metadataRule, newBlockedLines, newTurkishLines, type BlockedChars } from "./file-checks.ts";
export { extOf, hasMetadata, isChecked } from "./checked-path.ts";
export { baseName, commandIndex, SHELL_TOOLS } from "./shell-command.ts";
export { modeNames, modePersonaName, personaName } from "./names.ts";
