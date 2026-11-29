/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests): the workspace config fixture the hook tests run on (the values the legacy fixed constants had), written once into a temp folder, so the suite no longer reads the live workspace rheingold.config.json. Only what the hook rules read; no machine paths.
 * @depends: -
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S11b)
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const WORKSPACE_CONFIG = {
  knowledge: "VAULT",
  profile: "VAULT/1-Profile",
  ideas: "VAULT/2-Ideas",
  research: "VAULT/7-Pennybacker",
  agency: "VAULT/3-Agency",
  brand: { guideline: "1-Brand Guideline", strategy: "2-Strategy", content: "3-Content", reports: "4-Reports", archive: "5-Archive" },
  contentFile: "<YYYY-MM>/<YYYY-MM>-content.md",
  archiveName: "<YYYY>/<Month>/<YYYY-MM-DD>-<kind>",
  reportName: "<YYYY-MM-DD>-report.md",
  ideaTags: 5,
  spawnLog: "VAULT/3-Agency/spawn-log.md",
  spawnStop: "VAULT/3-Agency/spawn-stop.md",
  index: {
    "VAULT/1-Profile": "CV and general facts about the user. Single source of truth about the user. Locked (Protocol B).",
    "VAULT/2-Ideas": "One idea per file, README style, with 5 tags each.",
    "VAULT/3-Agency": "Social media brands as <Platform>/<Brand>/ with guideline, strategy, content, reports and past posts.",
    "VAULT/4-Architecture": "Architecture portfolio: Published (on an online portfolio) and In Progress.",
    "VAULT/5-Photography": "Photo archive and shot references to take.",
    "VAULT/6-Art": "Drawings, art ideas, finished works.",
    "VAULT/7-Pennybacker": "Money-making ideas and claims, fact-checked, with business model, realistic profit and loss, and a step-by-step plan."
  },
  userName: "the user",
  blockedChars: "turkish",
  modes: { agency: "elizabeth", creative: "maximilian", pennybacker: "pennybacker" },
  band: {
    lizzy: ["elizabeth"],
    copywriter: ["clara"],
    "social media manager": ["klaus"],
    "brand manager": ["karl"],
    "art director": ["lion"],
    "video director": ["nyx"],
    photographer: ["richard"],
    "architecture designer": ["ando"],
    assets: ["lion", "nyx", "richard", "ando", "elizabeth"]
  },
  personaNames: { elizabeth: "Lizzy", maximilian: "Maximilian", pennybacker: "Pennybacker" },
  advisorName: "Fable"
};

let root: string | undefined;

/** A folder holding only rheingold.config.json with WORKSPACE_CONFIG, created once per test process. */
export function fixtureRoot(): string {
  if (!root) {
    root = mkdtempSync(join(tmpdir(), "rheingold-config-"));
    writeFileSync(join(root, "rheingold.config.json"), JSON.stringify(WORKSPACE_CONFIG, null, 2));
  }
  return root;
}
