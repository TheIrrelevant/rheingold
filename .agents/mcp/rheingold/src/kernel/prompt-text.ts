/*
 * ---metadata---
 * type: app-source
 * @description: userText(prompt): the part of a prompt payload the user typed (B1). Drops a harness message from another session (agent hand-back) entirely, and closed harness blocks (agent-message, task-notification, system-reminder, pasted content, local command output). An unclosed tag is left as text, so it never swallows the rest.
 * @layer: shared
 * @depends: -
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S10c)
 */

/** Opening line of a message another session (a sub-agent hand-back) sends into this one. */
const HARNESS_MESSAGE = /^\s*Another Claude session sent a message:/;

const BLOCKS = [
  "agent-message",
  "task-notification",
  "system-reminder",
  "pasted_content",
  "pasted-content",
  "local-command-caveat",
  "local-command-stdout",
  "local-command-stderr"
];

/** Each closed block, attributes allowed on the opening tag, shortest match. */
const BLOCK = new RegExp(`<(${BLOCKS.join("|")})(?:\\s[^>]*)?>[\\s\\S]*?</\\1>`, "g");

export function userText(prompt: string): string {
  if (HARNESS_MESSAGE.test(prompt)) return "";
  return prompt.replace(BLOCK, "");
}
