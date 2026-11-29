/*
 * ---metadata---
 * type: library-source
 * @description: Profile B check of arch-check over an in-memory file set: classifies each source file, applies the layer rules to declared files, reports legacy files as warnings, checks the 200-line limit, stale legacy entries and value-edge cycles. Pure (file texts in, report out).
 * @layer: business
 * @depends: classify.ts, graph.ts, parse.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: Report.profile also C (rheingold close-out C1); earlier: create (rheingold pilot S1b)
 */
import { classifyB, isTest } from "./classify.ts";
import { findCycles, followSurface, resolveRel } from "./graph.ts";
import { nowReads, onlyReExports, parseImports } from "./parse.ts";
import { checkFile, legacyNotes, type Edge, type Finding } from "./rules.ts";

export type CheckInput = {
  /** Package-relative path (`src/...`) -> source text, tests included. */
  files: ReadonlyMap<string, string>;
  /** Package-relative paths on the AGENTS.md legacy list. */
  legacy: readonly string[];
  maxLines?: number;
};

export type Report = {
  profile: "B" | "C";
  files: number;
  tests: number;
  declared: number;
  legacy: number;
  errors: number;
  warnings: number;
  findings: Finding[];
  cycles: string[][];
};

export function checkProfileB(input: CheckInput): Report {
  const { files } = input;
  const maxLines = input.maxLines ?? 200;
  const legacy = new Set(input.legacy);
  const findings: Finding[] = [];
  const valueEdges = new Map<string, string[]>();
  let tests = 0;
  let declared = 0;
  for (const entry of legacy) {
    if (!files.has(entry)) findings.push({ level: "warning", rule: "legacy-stale", file: entry, message: "on the legacy list but not in src" });
  }
  for (const [rel, text] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    const isLegacy = legacy.has(rel);
    const lines = text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
    if (lines > maxLines) {
      findings.push({ level: isLegacy ? "warning" : "error", rule: "lines", file: rel, message: `${lines} lines (max ${maxLines})` });
    }
    if (isTest(rel)) {
      tests += 1;
      continue;
    }
    const refs = parseImports(text);
    valueEdges.set(
      rel,
      refs.filter((r) => !r.typeOnly && r.spec.startsWith(".")).map((r) => resolveRel(files, rel, r.spec)).filter((t): t is string => Boolean(t))
    );
    if (isLegacy) {
      findings.push(...legacyNotes(rel, refs, nowReads(text)));
      continue;
    }
    const place = classifyB(rel);
    if (!place) {
      findings.push({ level: "error", rule: "unclassified", file: rel, message: "name matches no Profile B slot and the file is not on the legacy list" });
      continue;
    }
    declared += 1;
    const edges: Edge[] = refs.map((ref) => {
      const target = ref.spec.startsWith(".") ? resolveRel(files, rel, ref.spec) : undefined;
      const reached = target ? followSurface(files, target, ref.names) : [];
      return { ref, targets: reached.map((t) => ({ rel: t, place: classifyB(t) })) };
    });
    const facts = { rel, place, text, nowReads: nowReads(text), surfaceOk: place.layer !== "surface" || onlyReExports(text) };
    findings.push(...checkFile(facts, edges));
  }
  const cycles = findCycles(valueEdges);
  for (const cycle of cycles) {
    const allLegacy = cycle.every((f) => legacy.has(f));
    findings.push({ level: allLegacy ? "warning" : "error", rule: "cycle", file: cycle[0], message: `cycle: ${[...cycle, cycle[0]].join(" -> ")}` });
  }
  const errors = findings.filter((f) => f.level === "error").length;
  return {
    profile: "B",
    files: files.size,
    tests,
    declared,
    legacy: legacy.size,
    errors,
    warnings: findings.length - errors,
    findings,
    cycles
  };
}
