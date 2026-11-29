/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the vault feature. Re-exports only.
 * @layer: surface
 * @depends: features/vault/logic/ports.ts, logic/naming.ts, logic/index-tree.ts, io.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: hook rule (pilot S9b); earlier: create (pilot S7a)
 */
export { vaultNames, type VaultNames, type VaultTree } from "./logic/ports.ts";
export { checkVaultCommand, checkVaultWrite, ideaTags } from "./logic/naming.ts";
export { buildIndex, INDEX_FILE, mainFolderOf, onVaultChange, writeIndex, type VaultDeps } from "./logic/index-tree.ts";
export { createVaultTree } from "./io.ts";
export { vaultRule } from "./rules.ts";
