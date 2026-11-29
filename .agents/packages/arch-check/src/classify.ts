/*
 * ---metadata---
 * type: library-source
 * @description: Profile B classifier of arch-check: maps a package-relative source path to its layer and module (feature) by file name, as in the rheingold draft sections 4 and 7. Pure.
 * @layer: business
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: src/plugins/*.ts classified as entry (rheingold 12d, the user 2026-11-29); earlier: create (rheingold pilot S1b)
 */

export type Layer = "entry" | "surface" | "backend" | "business" | "data" | "infra" | "external" | "shared";

/** Where a file sits: its layer and the module that owns it (`features/<name>`, `hosts`, `infra`, `kernel`, or `entry`). */
export type Place = { layer: Layer; module: string; feature?: string };

const ENTRY = new Set(["src/server.ts", "src/hook.ts", "src/plugins.ts"]);
const HOST_BACKEND = new Set(["engine.ts", "reply.ts", "codex.ts", "pi.ts"]);

export const isTest = (rel: string): boolean => rel.endsWith(".test.ts");

/** Layer and module of a package-relative path (`src/...`), or undefined when the name matches no Profile B slot. */
export function classifyB(rel: string): Place | undefined {
  // Entry: the three entry files and the plugin wiring split into src/plugins/*.ts (rheingold 12d).
  if (ENTRY.has(rel) || /^src\/plugins\/[^/]+\.ts$/.test(rel)) return { layer: "entry", module: "entry" };
  const parts = rel.split("/");
  if (parts[0] !== "src" || parts.length < 3) return undefined;
  const [, top, ...rest] = parts;
  const file = rest[rest.length - 1];
  if (top === "kernel") return { layer: file === "index.ts" && rest.length === 1 ? "surface" : "shared", module: "kernel" };
  if (top === "infra") return { layer: file === "index.ts" && rest.length === 1 ? "surface" : "infra", module: "infra" };
  if (top === "hosts" && rest.length === 1) {
    if (file === "index.ts") return { layer: "surface", module: "hosts" };
    if (file === "snapshot.ts") return { layer: "data", module: "hosts" };
    if (HOST_BACKEND.has(file)) return { layer: "backend", module: "hosts" };
    return undefined;
  }
  if (top !== "features") return undefined;
  if (rest.length === 1 && file === "example-app.ts") return { layer: "external", module: "features/example-app", feature: "example-app" };
  if (rest.length < 2) return undefined;
  const feature = rest[0];
  const module = `features/${feature}`;
  const inner = rest.slice(1);
  const place = (layer: Layer): Place => ({ layer, module, feature });
  if (inner.length === 1) {
    switch (inner[0]) {
      case "index.ts":
        return place("surface");
      case "tools.ts":
      case "rules.ts":
      case "handler.ts":
        return place("backend");
      case "logic.ts":
        return place("business");
      case "io.ts":
      case "store.ts":
        return place("data");
      case "external.ts":
        return place("external");
      default:
        return undefined;
    }
  }
  if (inner[0] === "logic") return place("business");
  if (inner[0] === "io") return place("data");
  return undefined;
}
