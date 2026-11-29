/*
 * ---metadata---
 * type: library-source
 * @description: Profile B layer rules of arch-check for one classified file: node: and vendor bans per layer, the allowed layer matrix for relative imports (after following index.ts re-exports), no import between features, storage-primitive types, current-time reads. Pure.
 * @layer: business
 * @depends: classify.ts, parse.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (rheingold pilot S1b)
 */
import type { Layer, Place } from "./classify.ts";
import type { ImportRef } from "./parse.ts";

export type Finding = { level: "error" | "warning"; rule: string; file: string; message: string };

/** One import of a file with the source files it reaches (index.ts re-exports followed). Empty targets: bare or unresolved. */
export type Edge = { ref: ImportRef; targets: { rel: string; place?: Place }[] };

export type FileFacts = { rel: string; place: Place; text: string; nowReads: number; surfaceOk: boolean };

/** Layer -> layers it may import through relative paths. `own` = same module only. */
const MATRIX: Record<Layer, { any: Layer[]; own: Layer[] }> = {
  entry: { any: ["entry", "surface", "backend", "business", "data", "infra", "external", "shared"], own: [] },
  surface: { any: [], own: ["surface", "backend", "business", "data", "infra", "external", "shared"] },
  backend: { any: ["shared"], own: ["backend", "business"] },
  business: { any: ["shared"], own: ["business"] },
  data: { any: ["shared", "infra"], own: ["business", "data"] },
  infra: { any: ["shared", "infra"], own: [] },
  external: { any: ["shared", "infra"], own: ["business"] },
  shared: { any: ["shared"], own: [] }
};

/** Vendor (bare) packages a layer may import; `tools.ts` alone may use the MCP SDK and zod. */
function vendorAllowed(facts: FileFacts, spec: string): boolean {
  const { layer } = facts.place;
  if (layer === "entry" || layer === "external") return true;
  if (layer === "backend" && facts.rel.endsWith("/tools.ts")) return spec === "zod" || spec.startsWith("@modelcontextprotocol/sdk");
  return false;
}

const STORAGE_TYPES = new Set(["Fs", "TempStore"]);
const STORAGE_LAYERS = new Set<Layer>(["data", "external", "infra", "entry"]);
const NOW_BANNED = new Set<Layer>(["business", "shared"]);

export const packageName = (spec: string): string =>
  spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];

export function checkFile(facts: FileFacts, edges: Edge[]): Finding[] {
  const out: Finding[] = [];
  const { rel, place } = facts;
  const err = (rule: string, message: string) => out.push({ level: "error", rule, file: rel, message });
  const vendors = new Set<string>();
  for (const { ref, targets } of edges) {
    const { spec } = ref;
    if (spec.startsWith("node:")) {
      if (place.layer !== "entry" && place.layer !== "infra") err("node", `imports \`${spec}\`: node: modules only in infra and entry`);
      continue;
    }
    if (!spec.startsWith(".")) {
      if (!vendorAllowed(facts, spec)) err("vendor", `imports \`${spec}\`: not allowed in the ${place.layer} layer`);
      else if (!ref.typeOnly) vendors.add(packageName(spec));
      continue;
    }
    if (targets.length === 0) {
      err("resolve", `cannot resolve \`${spec}\``);
      continue;
    }
    for (const target of targets) {
      const to = target.place;
      if (!to) {
        // Declared code may not lean on files that are not in the layout yet (legacy or unclassified); only entry may.
        if (place.layer !== "entry") err("legacy-import", `imports ${target.rel}, which is not in the Profile B layout yet`);
        continue;
      }
      if (place.feature && to.feature && place.feature !== to.feature && place.layer !== "entry") {
        err("feature", `imports ${target.rel} of feature \`${to.feature}\`: no import between features (shared logic goes to kernel)`);
        continue;
      }
      const row = MATRIX[place.layer];
      const same = place.module === to.module;
      if (!row.any.includes(to.layer) && !(same && row.own.includes(to.layer))) {
        err("layer", `${place.layer} imports ${to.layer} (${target.rel})${same ? "" : ` of module ${to.module}`}`);
      }
    }
    const storage = ref.names.filter((n) => STORAGE_TYPES.has(n));
    // The kernel declares the ports (Fs, TempStore among them), so its own files may name them.
    if (storage.length > 0 && !STORAGE_LAYERS.has(place.layer) && place.module !== "kernel") {
      err("storage-type", `imports ${storage.join(", ")}: storage primitives only in data, external, infra and entry`);
    }
  }
  if (place.layer === "external" && vendors.size > 1) err("vendor", `uses ${vendors.size} vendor packages (${[...vendors].join(", ")}): one per external file`);
  if (NOW_BANNED.has(place.layer) && facts.nowReads > 0) err("clock", `reads the current time ${facts.nowReads}x: use the Clock port`);
  if (place.layer === "surface" && !facts.surfaceOk) err("surface", "index.ts holds more than re-exports");
  return out;
}

/** What a legacy file would need to move: node:, vendor and current-time use, as warnings (input for the port plan). */
export function legacyNotes(rel: string, refs: ImportRef[], nowReads: number): Finding[] {
  const node = [...new Set(refs.filter((r) => r.spec.startsWith("node:")).map((r) => r.spec))];
  const vendor = [...new Set(refs.filter((r) => !r.spec.startsWith(".") && !r.spec.startsWith("node:")).map((r) => packageName(r.spec)))];
  const notes: string[] = [];
  if (node.length) notes.push(`node: ${node.join(", ")}`);
  if (vendor.length) notes.push(`vendor: ${vendor.join(", ")}`);
  if (nowReads) notes.push(`now-reads: ${nowReads}`);
  return notes.length ? [{ level: "warning", rule: "legacy", file: rel, message: notes.join("; ") }] : [];
}
