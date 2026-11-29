/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/band-shell.ts in S11b): Shim: the content band shell check moved to src/features/content-band/logic/shell.ts (pilot S7a). Keeps CONTENT_NAME (legacy, equal to contentNamePattern of the workspace layout) and the old signature until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/content-band; earlier: first version (closes the Bash and Cursor Shell bypass of the content band)
 */
import * as band from "../../features/content-band/index.ts";
import type { Verdict } from "./checks.test.ts";

/** A monthly content file name: <YYYY-MM>-content.md */
export const CONTENT_NAME = /\d{4}-\d{2}-content\.md/i;

/** Shell check for monthly content files: reads pass, every write is denied. */
export const checkBandCommand = (command: string): Verdict => band.checkBandCommand(CONTENT_NAME, command);
