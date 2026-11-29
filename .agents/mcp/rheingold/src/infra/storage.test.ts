/*
 * ---metadata---
 * type: test
 * @description: Contract suites of the storage ports, run on the real adapter and the in-memory fake: Fs (read/write/append/mkdir/list/stat, missing files never throw) and TempStore (areas, key sanitising, F9 file names on disk, debug flag).
 * @depends: infra/fs.ts, infra/temp-store.ts, infra/fakes.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: listDeep case (pilot S5a); earlier: create (pilot S2)
 */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Fs, TempStore } from "../kernel/index.ts";
import { memoryFs, memoryTempStore } from "./fakes.ts";
import { createFs } from "./fs.ts";
import { createTempStore } from "./temp-store.ts";

function fsContract(name: string, fs: Fs, base: string): void {
  test(`Fs contract: ${name}`, () => {
    const dir = `${base}/a/b`;
    assert.equal(fs.exists(dir), false);
    assert.equal(fs.read(`${dir}/missing.txt`), undefined);
    assert.deepEqual(fs.list(`${base}/nowhere`), []);
    assert.equal(fs.stat(`${base}/nowhere`), undefined);
    fs.mkdir(dir);
    assert.equal(fs.exists(dir), true);
    assert.equal(fs.stat(dir)?.isDirectory, true);
    fs.write(`${dir}/x.txt`, "one\n");
    fs.append(`${dir}/x.txt`, "two\n");
    assert.equal(fs.read(`${dir}/x.txt`), "one\ntwo\n");
    assert.equal(fs.stat(`${dir}/x.txt`)?.isFile, true);
    assert.equal(fs.stat(`${dir}/x.txt`)?.size, 8);
    fs.write(`${dir}/y.txt`, "");
    assert.deepEqual(fs.list(dir).sort(), ["x.txt", "y.txt"]);
    assert.deepEqual(fs.list(`${base}/a`), ["b"]);
    assert.deepEqual(fs.listDeep(`${base}/a`).sort(), ["b", "b/x.txt", "b/y.txt"]);
    assert.deepEqual(fs.listDeep(`${base}/nowhere`), []);
  });
}

fsContract("node adapter", createFs(), mkdtempSync(join(tmpdir(), "rheingold-fs-")));
fsContract("memory fake", memoryFs(), "/tmp/fake");

function tempContract(name: string, store: TempStore): void {
  test(`TempStore contract: ${name}`, () => {
    assert.equal(store.read("session", "s-1"), undefined);
    store.write("session", "s-1", '{"persona":"example-engineer"}');
    assert.equal(store.read("session", "s-1"), '{"persona":"example-engineer"}');
    assert.equal(store.read("read", "s-1"), undefined, "areas are separate");
    store.append("read", "s/1", "a\n");
    store.append("read", "s/1", "b\n");
    assert.equal(store.read("read", "s_1"), "a\nb\n", "keys are sanitised the same way");
    assert.equal(store.read("session", ""), undefined);
  });
}

const base = mkdtempSync(join(tmpdir(), "rheingold-temp-"));
tempContract("node adapter", createTempStore(base));
tempContract("memory fake", memoryTempStore());

test("TempStore adapter keeps today's file names and debug locations (F9)", () => {
  const store = createTempStore(base);
  store.write("session", "abc:def", "{}");
  assert.equal(readFileSync(join(base, "rheingold-session", "abc_def.json"), "utf8"), "{}");
  store.append("read", "abc", "/x\n");
  assert.equal(existsSync(join(base, "rheingold-read", "abc.txt")), true);
  assert.equal(store.debugOn(), false);
  writeFileSync(join(base, "rheingold-hook-debug"), "");
  assert.equal(store.debugOn(), true);
  store.debugAppend('{"a":1}');
  assert.equal(readFileSync(join(base, "rheingold-hook-debug.log"), "utf8"), '{"a":1}\n');
});
