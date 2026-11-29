/*
 * ---metadata---
 * type: library-source
 * @description: Command line entry of arch-check: `cli.ts <packageDir> [--json]`. Reads the package, runs the check for its declared profile (B or C) and prints the report; exit 1 on errors, 2 on usage or an undeclared profile.
 * @layer: entry
 * @depends: agents.ts, check.ts, check-c.ts, io.ts, report.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: Profile C (rheingold close-out C1); earlier: create (rheingold pilot S1b)
 */
import { resolve } from "node:path";
import { readAgents } from "./agents.ts";
import { checkProfileC } from "./check-c.ts";
import { checkProfileB } from "./check.ts";
import { readAgentsText, readExports, readSources } from "./io.ts";
import { renderReport } from "./report.ts";

const args = process.argv.slice(2);
const json = args.includes("--json");
const target = args.find((a) => !a.startsWith("--"));
if (!target) {
  console.error("Usage: cli.ts <packageDir> [--json]");
  process.exit(2);
}
const dir = resolve(target);
const agentsText = readAgentsText(dir);
const info = agentsText ? readAgents(agentsText) : undefined;
if (info?.profile !== "B" && info?.profile !== "C") {
  // Profile A gets its classifier when its pilot starts.
  console.error(`arch-check: ${dir}/AGENTS.md declares profile \`${info?.profile ?? "none"}\`; supported: B, C`);
  process.exit(2);
}
const files = readSources(dir);
const report =
  info.profile === "B"
    ? checkProfileB({ files, legacy: info.legacy })
    : checkProfileC({ files, legacy: info.legacy, adapters: info.adapters, entries: info.entries, pure: info.pure, exports: readExports(dir) });
process.stdout.write(json ? `${JSON.stringify(report, null, 2)}\n` : renderReport(target, report));
process.exit(report.errors > 0 ? 1 : 0);
