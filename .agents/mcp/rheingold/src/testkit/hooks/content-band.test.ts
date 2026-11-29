/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/content-band.ts in S11b): Shim: the content band rules moved to src/features/content-band/logic/band.ts (pilot S7a). Keeps ROLES (legacy fixed band, equal to Config.band) and the old checkBand signature until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: legacy lead name (CP2 leak item 2); earlier: bodies moved to features/content-band; earlier: stage moves need the mover signature (signedMove)
 */
import * as band from "../../features/content-band/index.ts";
import type { Verdict } from "./checks.test.ts";

/** Band roles and the persona ids that fill them. */
export const ROLES: Record<string, string[]> = {
  lizzy: ["elizabeth"],
  copywriter: ["clara"],
  "social media manager": ["klaus"],
  "brand manager": ["karl"],
  "art director": ["lion"],
  "video director": ["nyx"],
  photographer: ["richard"],
  "architecture designer": ["ando"],
  assets: ["lion", "nyx", "richard", "ando", "elizabeth"]
};

/** Band check for one write to a content file. `writer` is the persona id doing the write, if known. */
export const checkBand = (before: string, after: string, writer: string | undefined): Verdict => band.checkBand(ROLES, before, after, writer, "Lizzy");
