/*
 * ---metadata---
 * type: app-source
 * @description: Agency use cases: list brands as <Platform>/<Brand> under the layout's agency folder, open one brand with its guideline, strategy, latest content month and report count. Pure over the AgencyStore port; folder names, user name and the fallback guideline come from Config.
 * @layer: business
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: AgencyConfig carries modes and personaNames (CP2 leak item 2); earlier: create (pilot S5b): moved from agency.ts; literals replaced by Config
 */
import type { Config } from "../../kernel/index.ts";

export interface FileCard {
  path: string;
  description?: string;
}

/** Read-only view of the agency folders; paths are workspace-relative. */
export interface AgencyStore {
  /** Sub-folder names (no hidden ones), sorted; empty when the folder is missing. */
  dirs(rel: string): string[];
  /** Markdown files below a folder (recursive, sorted, INDEX.md and hidden names skipped) with their description. */
  cards(rel: string): FileCard[];
}

export type AgencyConfig = Pick<Config, "layout" | "userName" | "defaultGuideline" | "modes" | "personaNames" | "exampleBrand">;

/** Brand ids as "<Platform>/<Brand>". */
export function listBrands(store: AgencyStore, config: AgencyConfig): string[] {
  const agency = config.layout.agency;
  return store.dirs(agency).flatMap((platform) => store.dirs(`${agency}/${platform}`).map((brand) => `${platform}/${brand}`));
}

function missingText(config: AgencyConfig): string {
  const fallback = config.defaultGuideline;
  const use = fallback ? `Use the agency rules and, when ${fallback.brand} work is shown, ${fallback.path}` : "Use the agency rules";
  return `No brand guideline yet for this brand. ${use}; tell ${config.userName} the guideline is missing.`;
}

/** Everything the agency lead needs to start on a brand: guideline and strategy files, content months, report count. */
export function openBrand(store: AgencyStore, config: AgencyConfig, brand: string) {
  const { layout } = config;
  const id = brand.replace(/^\/+|\/+$/g, "");
  const brands = listBrands(store, config);
  const match = brands.find((b) => b.toLowerCase() === id.toLowerCase());
  if (!match) {
    throw new Error(`Unknown brand "${brand}". Brands: ${brands.join(", ") || "none"}.`);
  }
  const base = `${layout.agency}/${match}`;
  const guideline = store.cards(`${base}/${layout.brand.guideline}`);
  const months = store.dirs(`${base}/${layout.brand.content}`);
  return {
    brand: match,
    folder: base,
    rules: `${layout.agency}/AGENTS.md`,
    guideline,
    guidelineMissing: guideline.length === 0 ? missingText(config) : undefined,
    strategy: store.cards(`${base}/${layout.brand.strategy}`),
    contentMonths: months,
    latestContent: months.length ? store.cards(`${base}/${layout.brand.content}/${months[months.length - 1]}`) : [],
    reports: store.cards(`${base}/${layout.brand.reports}`).length,
    next: `Read the guideline and strategy files, then ask ${config.userName} what they want. New monthly work goes to ` +
      `${base}/${layout.brand.content}/${layout.contentFile}.`
  };
}
