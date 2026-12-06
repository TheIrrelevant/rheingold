/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of rheingold infra: one factory per system port plus the root helpers. Re-exports only; only entry files import it.
 * @layer: surface
 * @depends: root.ts, paths.ts, clock.ts, hash.ts, log.ts, fs.ts, temp-store.ts, git.ts, calendar-bridge.ts, transcript.ts, usage.ts, pinger.ts, touchbar.ts, fakes.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: createTraceSink (MCP close-out B1); earlier: create (pilot S2)
 */
export { packageDir, workspaceRoot } from "./root.ts";
export { createPaths } from "./paths.ts";
export { createClock, fixedClock } from "./clock.ts";
export { createHasher } from "./hash.ts";
export { createLog } from "./log.ts";
export { createFs } from "./fs.ts";
export { createTempStore, safeKey } from "./temp-store.ts";
export { createGit } from "./git.ts";
export { createCalendarBridge, type BridgeOptions } from "./calendar-bridge.ts";
export { createTranscript } from "./transcript.ts";
export { createUsageSnapshot, defaultUsagePath } from "./usage.ts";
export { createPinger } from "./pinger.ts";
export { createTraceSink } from "./trace.ts";
export { createAppStarter, createTouchbarStore, touchbarBase, touchbarOrigin, type RawTouchbarStore } from "./touchbar.ts";
export { memoryFs, memoryTempStore } from "./fakes.ts";
