/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests of its own): prompt fixtures shared by the prompt-text and trigger tests.
 * @depends: -
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S11, moved from kernel/prompt-text.test.ts)
 */

/** Shape of the real B1 prompt (2026-11-29): wrapper line, agent-message block with an indented report, harness footer. */
export const HAND_BACK = [
  "Another Claude session sent a message:",
  '<agent-message from="abc123">',
  "[Subagent hand-back] The text below is the final report of a subagent. The report follows:",
  "  The Stop hook blocks the session end up to 3 times; profile unlock now runs later.",
  "  @Agency is a mode trigger; [rheingold persona=example-engineer] marks children.",
  "</agent-message>",
  "This message came from another agent, so this was not typed by your user."
].join("\n");
