/*
 * ---metadata---
 * type: app-source
 * @description: Fs adapter over node:fs (sync, UTF-8): exists, read, write, append, mkdir, list, listDeep, stat; reads and listings never throw.
 * @layer: infra
 * @depends: node:fs, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: listDeep (pilot S5a); earlier: create (pilot S2)
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import type { Fs } from "../kernel/index.ts";

export function createFs(): Fs {
  return {
    exists: (path) => existsSync(path),
    read: (path) => {
      try {
        return readFileSync(path, "utf8");
      } catch {
        return undefined;
      }
    },
    write: (path, text) => writeFileSync(path, text),
    append: (path, text) => appendFileSync(path, text),
    mkdir: (path) => {
      mkdirSync(path, { recursive: true });
    },
    list: (path) => {
      try {
        return readdirSync(path);
      } catch {
        return [];
      }
    },
    listDeep: (path) => {
      try {
        return readdirSync(path, { recursive: true }).map(String);
      } catch {
        return [];
      }
    },
    stat: (path) => {
      try {
        const s = statSync(path);
        return { isFile: s.isFile(), isDirectory: s.isDirectory(), size: s.size, mtimeMs: s.mtimeMs };
      } catch {
        return undefined;
      }
    }
  };
}
