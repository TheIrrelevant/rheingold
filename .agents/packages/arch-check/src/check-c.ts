/*
 * ---metadata---
 * type: library-source
 * @description: Profile C (library) check over a file set (RULE.md 5): `src/index.ts` is a re-export surface; `src/cli.ts`, `src/main.ts` and the AGENTS.md `## Entry` files are entry; the `## Adapters` files are adapters; every other file is business. node: and vendor value imports only in adapters and entry (an IO-free vendor on the `## Pure` list also in business), one importing file per vendor, business never value-imports an adapter or entry file, package.json exports only to the surface or an adapter, 200-line limit, no cycles. Pure.
 * @layer: business
 * @depends: check.ts, classify.ts, graph.ts, parse.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: ## Pure vendors (rheingold close-out C3); earlier: create (rheingold close-out C1, the architect's Profile C rule set)
 */
import type { Report } from "./check.ts";
import { isTest } from "./classify.ts";
import { findCycles, resolveRel } from "./graph.ts";
import { onlyReExports, parseImports } from "./parse.ts";
import { packageName, type Finding } from "./rules.ts";

export type CheckInputC = {
  /** Package-relative path (`src/...`) -> source text, tests included. */
  files: ReadonlyMap<string, string>;
  legacy: readonly string[];
  /** AGENTS.md `## Adapters`: the only files that may value-import node: or a vendor package. */
  adapters: readonly string[];
  /** AGENTS.md `## Entry`, next to the default `src/cli.ts` and `src/main.ts`. */
  entries: readonly string[];
  /** AGENTS.md `## Pure`: IO-free vendor packages business may import (still one importing file each). */
  pure?: readonly string[];
  /** package.json `exports` targets, package-relative (`./src/index.ts` or `src/index.ts`). */
  exports?: readonly string[];
  maxLines?: number;
};

export type RoleC = "surface" | "entry" | "adapter" | "business";

export function classifyC(rel: string, adapters: ReadonlySet<string>, entries: ReadonlySet<string>): RoleC {
  if (rel === "src/index.ts") return "surface";
  if (rel === "src/cli.ts" || rel === "src/main.ts" || entries.has(rel)) return "entry";
  return adapters.has(rel) ? "adapter" : "business";
}

const lineCount = (text: string): number => text.split("\n").length - (text.endsWith("\n") ? 1 : 0);

export function checkProfileC(input: CheckInputC): Report {
  const { files } = input;
  const maxLines = input.maxLines ?? 200;
  const legacy = new Set(input.legacy);
  const adapters = new Set(input.adapters);
  const entries = new Set(input.entries);
  const pure = new Set(input.pure ?? []);
  const findings: Finding[] = [];
  const err = (rule: string, file: string, message: string) => findings.push({ level: "error", rule, file, message });
  for (const listed of [...adapters, ...entries, ...legacy]) {
    if (!files.has(listed)) findings.push({ level: "warning", rule: "list-stale", file: listed, message: "listed in AGENTS.md but not in src" });
  }
  const valueEdges = new Map<string, string[]>();
  const vendorAdapters = new Map<string, string[]>();
  let tests = 0;
  let declared = 0;
  for (const [rel, text] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    const isLegacy = legacy.has(rel);
    const lines = lineCount(text);
    if (lines > maxLines) findings.push({ level: isLegacy ? "warning" : "error", rule: "lines", file: rel, message: `${lines} lines (max ${maxLines})` });
    if (isTest(rel)) {
      tests += 1;
      continue;
    }
    const refs = parseImports(text);
    const local = refs.filter((r) => !r.typeOnly && r.spec.startsWith(".")).map((r) => resolveRel(files, rel, r.spec)).filter((t): t is string => Boolean(t));
    valueEdges.set(rel, local);
    if (isLegacy) continue;
    declared += 1;
    const role = classifyC(rel, adapters, entries);
    if (role === "surface" && !onlyReExports(text)) err("surface", rel, "src/index.ts may only re-export");
    for (const ref of refs.filter((r) => !r.typeOnly && !r.spec.startsWith("."))) {
      const name = packageName(ref.spec);
      const isPure = !ref.spec.startsWith("node:") && pure.has(name);
      if (role === "business" && !isPure) err("vendor", rel, `business imports \`${ref.spec}\`; move it into an adapter listed under ## Adapters (or ## Pure for an IO-free library)`);
      if ((role === "adapter" && !ref.spec.startsWith("node:")) || (role === "business" && isPure)) {
        vendorAdapters.set(name, [...new Set([...(vendorAdapters.get(name) ?? []), rel])]);
      }
    }
    if (role === "business") {
      for (const target of local) {
        const targetRole = classifyC(target, adapters, entries);
        if (targetRole === "adapter" || targetRole === "entry") err("layer", rel, `business value-imports ${targetRole} ${target}; take a type or a port instead`);
      }
    }
  }
  for (const [name, users] of vendorAdapters) {
    if (users.length > 1) err("one-adapter", users[0], `\`${name}\` is imported by ${users.length} adapters (${users.join(", ")}); keep one`);
  }
  for (const target of input.exports ?? []) {
    const rel = target.replace(/^\.\//, "");
    if (rel !== "src/index.ts" && !adapters.has(rel)) err("exports", "package.json", `export ${target} is neither src/index.ts nor a listed adapter`);
  }
  const cycles = findCycles(valueEdges);
  for (const cycle of cycles) err("cycle", cycle[0], `cycle: ${[...cycle, cycle[0]].join(" -> ")}`);
  const errors = findings.filter((f) => f.level === "error").length;
  return { profile: "C", files: files.size, tests, declared, legacy: legacy.size, errors, warnings: findings.length - errors, findings, cycles };
}
