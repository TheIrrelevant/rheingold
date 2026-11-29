/*
 * ---metadata---
 * type: library-source
 * @description: File access of arch-check: reads a package's AGENTS.md and every .ts file under its src/ (skips node_modules, dist, coverage) into the in-memory set the pure check takes.
 * @layer: infra
 * @depends: node:fs, node:path
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: readExports for Profile C (rheingold close-out C1); earlier: create (rheingold pilot S1b)
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const SKIP = new Set(["node_modules", "dist", "coverage", ".turbo"]);

/** Package-relative posix path -> text of every `.ts` file under `<dir>/src` (no `.d.ts`). */
export function readSources(dir: string): Map<string, string> {
  const files = new Map<string, string>();
  const walk = (current: string) => {
    for (const name of readdirSync(current)) {
      if (SKIP.has(name)) continue;
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith(".ts") && !name.endsWith(".d.ts")) files.set(relative(dir, path).split(sep).join("/"), readFileSync(path, "utf8"));
    }
  };
  const src = join(dir, "src");
  if (existsSync(src)) walk(src);
  return files;
}

export function readAgentsText(dir: string): string | undefined {
  const file = join(dir, "AGENTS.md");
  return existsSync(file) ? readFileSync(file, "utf8") : undefined;
}

/** package.json `exports` targets (strings, and the `import` / `default` of condition objects). */
export function readExports(dir: string): string[] {
  const file = join(dir, "package.json");
  if (!existsSync(file)) return [];
  const exp = (JSON.parse(readFileSync(file, "utf8")) as { exports?: unknown }).exports;
  const targets: string[] = [];
  const add = (value: unknown) => {
    if (typeof value === "string") targets.push(value);
    else if (value && typeof value === "object") for (const key of ["import", "default"]) if (typeof (value as Record<string, unknown>)[key] === "string") targets.push((value as Record<string, string>)[key]);
  };
  if (typeof exp === "string") add(exp);
  else if (exp && typeof exp === "object") for (const value of Object.values(exp)) add(value);
  return targets.filter((t) => t.endsWith(".ts"));
}
