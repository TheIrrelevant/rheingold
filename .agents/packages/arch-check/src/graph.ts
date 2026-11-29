/*
 * ---metadata---
 * type: library-source
 * @description: Import graph of arch-check: resolves relative specifiers against the package file set (posix paths, no node:), follows index.ts re-exports to the source files that define the imported names, and finds cycles on value edges. Pure.
 * @layer: business
 * @depends: parse.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (rheingold pilot S1b)
 */
import { parseImports } from "./parse.ts";

/** `a/b/../c/./d` -> `a/c/d`. */
export function normalize(path: string): string {
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return out.join("/");
}

const dirOf = (rel: string): string => rel.split("/").slice(0, -1).join("/");

/** The package file a relative specifier points at (exact, `.ts`, or `/index.ts`), or undefined. */
export function resolveRel(files: ReadonlyMap<string, string>, from: string, spec: string): string | undefined {
  const base = normalize(`${dirOf(from)}/${spec}`);
  for (const candidate of [base, `${base}.ts`, `${base}/index.ts`]) if (files.has(candidate)) return candidate;
  return undefined;
}

const isIndex = (rel: string): boolean => rel.endsWith("/index.ts");

function defines(text: string, name: string): boolean {
  const escaped = name.replace(/[$]/g, "\\$");
  return new RegExp(`\\bexport\\s+(?:declare\\s+)?(?:async\\s+)?(?:const|let|var|function\\*?|class|type|interface|enum)\\s+${escaped}\\b`).test(text);
}

/**
 * Source files behind an import of `target`: a non-index file is itself; an index.ts is followed through its
 * re-exports to the files that define the imported names (all re-export targets when names are unknown).
 */
export function followSurface(files: ReadonlyMap<string, string>, target: string, names: string[], seen = new Set<string>()): string[] {
  if (!isIndex(target) || seen.has(target)) return [target];
  seen.add(target);
  const reexports = parseImports(files.get(target) ?? "").filter((r) => r.kind === "export");
  const wanted = names.filter((n) => n !== "*" && n !== "default");
  const out = new Set<string>();
  for (const ref of reexports) {
    const next = resolveRel(files, target, ref.spec);
    if (!next) continue;
    const starred = ref.names.includes("*");
    if (wanted.length === 0) {
      for (const f of followSurface(files, next, ["*"], seen)) out.add(f);
      continue;
    }
    const hit = starred ? wanted.filter((n) => isIndex(next) || defines(files.get(next) ?? "", n)) : wanted.filter((n) => ref.names.includes(n));
    if (hit.length > 0) for (const f of followSurface(files, next, hit, seen)) out.add(f);
  }
  return out.size > 0 ? [...out] : [target];
}

/** Value-edge cycles (type-only imports are erased at runtime), each as a file list, deduplicated by member set. */
export function findCycles(edges: ReadonlyMap<string, string[]>): string[][] {
  const cycles = new Map<string, string[]>();
  const state = new Map<string, 1 | 2>();
  const stack: string[] = [];
  const visit = (node: string) => {
    state.set(node, 1);
    stack.push(node);
    for (const next of edges.get(node) ?? []) {
      if (state.get(next) === 1) {
        const cycle = stack.slice(stack.indexOf(next));
        cycles.set([...cycle].sort().join("|"), cycle);
      } else if (!state.has(next)) visit(next);
    }
    stack.pop();
    state.set(node, 2);
  };
  for (const node of [...edges.keys()].sort()) if (!state.has(node)) visit(node);
  return [...cycles.values()];
}

