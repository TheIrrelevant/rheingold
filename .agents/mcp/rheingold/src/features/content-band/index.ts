/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the content-band feature. Re-exports only.
 * @layer: surface
 * @depends: features/content-band/logic/parse.ts, logic/band.ts, logic/shell.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: approval exports (12f D2); earlier: hook rule (pilot S9b); earlier: create (pilot S7a)
 */
export { parseContent, sectionRole, signatures, STAGES, type ContentDoc, type Post, type Signature, type Stage } from "./logic/parse.ts";
export { approvedIds, normalizePostId, onApprovalPrompt } from "./logic/approval.ts";
export { checkBand, type BandRoles, type UserApproval } from "./logic/band.ts";
export { checkBandCommand } from "./logic/shell.ts";
export { bandVerdict, contentBandRule, writerOf, type BandRuleDeps } from "./rules.ts";
