/*
 * ---metadata---
 * type: app-source
 * @description: ArchChecker over the workspace arch-check package (ADR 0013, 12d-4): reads the package AGENTS.md and every .ts file under its src through the Fs port and runs checkProfileB or checkProfileC (with the AGENTS.md Adapters / Entry lists and the package.json exports). The only file that imports arch-check (vendor rule).
 * @layer: external
 * @depends: kernel/ports.ts, kernel/exclusions.ts, features/arch/logic.ts, @rheingold/arch-check (file: dependency, .agents/packages/arch-check)
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: Profile C with the Pure list (close-out C1, C3); earlier: create (12d-4)
 */
import { checkProfileB, checkProfileC, readAgents } from "@rheingold/arch-check";
import { EXCLUDED_DIRS, type Fs, type Paths } from "../../kernel/index.ts";
import type { ArchChecker } from "./logic.ts";

/** package.json `exports` targets ending in .ts (strings and the import / default of condition objects). */
function exportsOf(text: string | undefined): string[] {
  let exp: unknown;
  try {
    exp = text === undefined ? undefined : (JSON.parse(text) as { exports?: unknown }).exports;
  } catch {
    return [];
  }
  const values = typeof exp === "string" ? [exp] : exp && typeof exp === "object" ? Object.values(exp) : [];
  return values
    .flatMap((v) => (typeof v === "string" ? [v] : v && typeof v === "object" ? [(v as Record<string, unknown>).import, (v as Record<string, unknown>).default] : []))
    .filter((t): t is string => typeof t === "string" && t.endsWith(".ts"));
}

export function createArchChecker(fs: Fs, paths: Paths): ArchChecker {
  return {
    findings(pkg) {
      const agents = fs.read(paths.join(pkg, "AGENTS.md"));
      const info = agents === undefined ? undefined : readAgents(agents);
      if (info?.profile !== "B" && info?.profile !== "C") return undefined;
      const src = paths.join(pkg, "src");
      const files = new Map<string, string>();
      for (const rel of fs.listDeep(src)) {
        const parts = rel.split(/[\\/]/);
        if (!rel.endsWith(".ts") || rel.endsWith(".d.ts") || parts.some((p) => EXCLUDED_DIRS.has(p))) continue;
        const text = fs.read(paths.join(src, rel));
        if (text !== undefined) files.set(`src/${parts.join("/")}`, text);
      }
      if (info.profile === "B") return checkProfileB({ files, legacy: info.legacy }).findings;
      return checkProfileC({ files, legacy: info.legacy, adapters: info.adapters, entries: info.entries, pure: info.pure, exports: exportsOf(fs.read(paths.join(pkg, "package.json"))) }).findings;
    }
  };
}
