/*
 * ---metadata---
 * type: test
 * @description: Agency use cases on the in-memory Fs with the neutral layout: brands as platform/brand, open by case-insensitive id, guideline fallback text from Config, unknown brand error.
 * @depends: features/agency/index.ts, infra/fakes.ts, infra/paths.ts, infra/config.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_LAYOUT } from "../../infra/config.ts";
import { memoryFs } from "../../infra/fakes.ts";
import { createPaths } from "../../infra/paths.ts";
import * as agency from "./index.ts";

const fs = memoryFs({
  "/ws/agency/shop/acme/guideline/GUIDE.md": "---\ndescription: The guide\n---\n",
  "/ws/agency/shop/acme/strategy/plan.md": "---\ndescription: Plan\n---\n",
  "/ws/agency/shop/acme/content/2026-10/2026-10.md": "x",
  "/ws/agency/shop/acme/content/2026-11/2026-11.md": "y",
  "/ws/agency/shop/acme/reports/2026-10-31-report.md": "r",
  "/ws/agency/blog/beta/strategy/s.md": "s"
});
const store = agency.createAgencyStore(fs, createPaths("/ws"));
const config = { layout: DEFAULT_LAYOUT, userName: "the user", defaultGuideline: undefined, modes: {}, personaNames: {}, exampleBrand: "shop/acme" };

test("brands are <platform>/<brand>", () => {
  assert.deepEqual(agency.listBrands(store, config), ["blog/beta", "shop/acme"]);
});

test("open a brand: guideline, strategy, latest content month, report count", () => {
  const brand = agency.openBrand(store, config, "/SHOP/Acme/");
  assert.equal(brand.brand, "shop/acme");
  assert.equal(brand.guideline.length, 1);
  assert.equal(brand.guidelineMissing, undefined);
  assert.deepEqual(brand.contentMonths, ["2026-10", "2026-11"]);
  assert.equal(brand.latestContent[0].path, "agency/shop/acme/content/2026-11/2026-11.md");
  assert.equal(brand.reports, 1);
  assert.match(brand.next, /ask the user what they want/);
});

test("missing guideline names the fallback from Config; unknown brands throw", () => {
  const beta = agency.openBrand(store, { ...config, defaultGuideline: { brand: "Acme", path: "agency/shop/acme/guideline/GUIDE.md" } }, "blog/beta");
  assert.match(beta.guidelineMissing ?? "", /when Acme work is shown, agency\/shop\/acme\/guideline\/GUIDE\.md; tell the user/);
  assert.throws(() => agency.openBrand(store, config, "x/y"), /Unknown brand "x\/y"\. Brands: blog\/beta, shop\/acme\./);
});
