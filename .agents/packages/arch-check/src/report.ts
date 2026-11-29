/*
 * ---metadata---
 * type: library-source
 * @description: Text rendering of an arch-check report: summary line, errors, then warnings grouped by rule. Pure.
 * @layer: business
 * @depends: check.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (rheingold pilot S1b)
 */
import type { Report } from "./check.ts";

export function renderReport(name: string, report: Report): string {
  const lines = [
    `arch-check ${name} (profile ${report.profile}): ${report.files} files, ${report.declared} declared, ${report.legacy} legacy, ${report.tests} tests; ${report.errors} errors, ${report.warnings} warnings, ${report.cycles.length} cycles`
  ];
  for (const level of ["error", "warning"] as const) {
    const list = report.findings.filter((f) => f.level === level);
    if (list.length === 0) continue;
    lines.push("", `${level}s:`);
    const rules = [...new Set(list.map((f) => f.rule))].sort();
    for (const rule of rules) {
      lines.push(`  [${rule}]`);
      for (const f of list.filter((x) => x.rule === rule)) lines.push(`    ${f.file}: ${f.message}`);
    }
  }
  return `${lines.join("\n")}\n`;
}
