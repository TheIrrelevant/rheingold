/*
 * ---metadata---
 * type: app-source
 * @description: VaultTree over the Fs port. A file that cannot be read throws, as the readFileSync calls it replaces did (the hook then fails open).
 * @layer: data
 * @depends: kernel/ports.ts, features/vault/logic/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7a): moved from hooks/vault-index.ts
 */
import type { Fs } from "../../kernel/index.ts";
import type { VaultTree } from "./logic/ports.ts";

export function createVaultTree(fs: Fs): VaultTree {
  return {
    exists: (path) => fs.exists(path),
    list: (dir) => fs.list(dir),
    isDir: (path) => fs.stat(path)?.isDirectory === true,
    read: (path) => {
      const text = fs.read(path);
      if (text === undefined) throw new Error(`Cannot read ${path}`);
      return text;
    },
    write: (path, text) => fs.write(path, text)
  };
}
