/*
 * ---metadata---
 * type: app-source
 * @description: Calendar adapter: the EventKit bridge native/calendar.swift, compiled with swiftc on first use and cached by source hash in ~/Library/Caches/rheingold (F9); macOS-only and RHEINGOLD_NO_CALENDAR checks inside. Same behaviour as calendar.ts run(); nothing compiles at import time.
 * @layer: infra
 * @depends: node:child_process, node:crypto, node:fs, node:os, node:path, kernel/ports.ts, infra/root.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Calendar, CalendarResult } from "../kernel/index.ts";
import { packageDir } from "./root.ts";

export type BridgeOptions = {
  source?: string;
  cacheDir?: string;
  platform?: string;
  disabled?: boolean;
};

export function createCalendarBridge(options: BridgeOptions = {}): Calendar {
  const source = options.source ?? join(packageDir(), "native", "calendar.swift");
  const cacheDir = options.cacheDir ?? join(homedir(), "Library", "Caches", "rheingold");
  const platform = options.platform ?? process.platform;
  const disabled = options.disabled ?? Boolean(process.env.RHEINGOLD_NO_CALENDAR);

  /** Compiled bridge, cached by source hash so an edit rebuilds it once. */
  const bridge = (): string => {
    const code = readFileSync(source);
    const binary = join(cacheDir, `calendar-${createHash("sha1").update(code).digest("hex").slice(0, 10)}`);
    if (!existsSync(binary)) {
      mkdirSync(cacheDir, { recursive: true });
      execFileSync("swiftc", ["-O", source, "-o", binary], { stdio: "pipe", timeout: 180_000 });
    }
    return binary;
  };

  const run = (args: string[], input?: string): CalendarResult => {
    if (platform !== "darwin") return { ok: false, error: "macOS Calendar is only available on macOS" };
    if (disabled) return { ok: false, error: "calendar disabled (RHEINGOLD_NO_CALENDAR)" };
    try {
      const out = execFileSync(bridge(), args, { input, encoding: "utf8", timeout: 60_000 });
      return JSON.parse(out) as CalendarResult;
    } catch (error) {
      const stdout = (error as { stdout?: string }).stdout;
      if (stdout) {
        try {
          return JSON.parse(stdout) as CalendarResult;
        } catch {
          // fall through to the generic error
        }
      }
      return { ok: false, error: (error as Error).message.split("\n")[0] };
    }
  };

  return {
    read: (days) => run(["read", String(days)]),
    sync: (calendar, itemsJson) => run(["sync", calendar], itemsJson)
  };
}
