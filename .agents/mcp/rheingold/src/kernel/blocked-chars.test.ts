/*
 * ---metadata---
 * type: test
 * @description: Config.blockedChars (2026-11-30): "turkish" preset, own characters, empty blocks nothing, only added lines count.
 * @depends: kernel/file-checks.ts
 * last-updated: 2026-11-30
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { blockedChars, newBlockedLines } from "./file-checks.ts";

/** Built from code points so this file carries no blocked characters itself. */
const S = String.fromCodePoint(0x15f);
const A = String.fromCodePoint(0xe4);
const O = String.fromCodePoint(0xf6);

test("blockedChars: preset, own characters, nothing", () => {
  const tr = blockedChars("turkish");
  assert.equal(tr?.name, "Turkish");
  assert.deepEqual(newBlockedLines(tr, "", `plain\n${S}ey\n`), [`${S}ey`]);
  const own = blockedChars(`${A}${O}]`);
  assert.deepEqual(newBlockedLines(own, "", `a\n${A}b\nx]y\n${S}\n`), [`${A}b`, "x]y"]);
  assert.equal(blockedChars(undefined), undefined);
  assert.equal(blockedChars("  "), undefined);
  assert.deepEqual(newBlockedLines(undefined, "", `${S}ey`), []);
});

test("legacy lines with blocked characters do not count", () => {
  const tr = blockedChars("Turkish");
  assert.deepEqual(newBlockedLines(tr, `${S}ey\n`, `${S}ey\nnew\n`), []);
});
