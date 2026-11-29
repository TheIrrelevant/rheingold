/*
 * ---metadata---
 * type: test
 * @description: Checks that shell commands, Cursor StrReplace, Delete and other write tools cannot bypass the content band.
 * last-updated: 2026-11-01
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: first version
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { handle } from "./testkit/hooks/adapters.test.ts";
import { checkBandCommand } from "./testkit/hooks/band-shell.test.ts";
import { writeState } from "./testkit/hooks/session-gate.test.ts";

const FILE = "VAULT/3-Agency/LinkedIn/ExampleBrand/3-Content/2026-11/2026-11-content.md";
const allowed = (command: string) => checkBandCommand(command).allow;

test("shell commands may read a content file but never write it", () => {
  for (const read of [`cat "${FILE}"`, `grep -n "^## Post" "${FILE}"`, `sed -n 1,40p "${FILE}"`, `wc -l ${FILE} && npm test`, `ls 3-Content/2026-11/ > /tmp/list.txt`]) {
    assert.equal(allowed(read), true, read);
  }
  for (const write of [
    `echo x >> "${FILE}"`,
    `sed -i '' 's/approved/queued/' "${FILE}"`,
    `cp /tmp/x.md "${FILE}"`,
    `tee "${FILE}" < /tmp/x.md`,
    `python3 - <<'EOF'\nopen("${FILE}","w").write("x")\nEOF`,
    `perl -pi -e 's/a/b/' ${FILE}`,
    `rm "${FILE}"`,
    `find VAULT -name '2026-11-content.md' -delete`
  ]) {
    assert.equal(allowed(write), false, write);
  }
});

test("the hook checks Cursor StrReplace, Delete and shell writes; other write tools are denied on content files", () => {
  const root = mkdtempSync(join(tmpdir(), "band-shell-"));
  for (const id of ["clara", "elizabeth"]) {
    mkdirSync(join(root, ".agents/personas", id), { recursive: true });
    writeFileSync(join(root, ".agents/personas", id, "identity.md"), "---\nname: x\n---\n");
  }
  const file = join(root, FILE);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, "---\ntype: content\n---\n# November\n\n## Post 01 (2026-11-03) . stage: copy\n");
  const session = `band-shell-${randomUUID()}`;
  writeState(session, { persona: "elizabeth", mode: "agency" });
  const run = (tool: string, input: Record<string, unknown>, agent?: string) => {
    const extra = agent ? { agent_id: "a1", agent_type: agent } : {};
    const out = handle(root, { hook_event_name: "PreToolUse", session_id: session, tool_name: tool, tool_input: input, cwd: root, ...extra });
    return out.kind === "verdict" && out.verdict.allow;
  };
  assert.equal(run("StrReplace", { path: file, old_string: "# November", new_string: "# Nov" }, "clara"), false, "clara may not change the head");
  assert.equal(run("StrReplace", { path: file, old_string: "# November", new_string: "# Nov" }), true, "Lizzy may");
  assert.equal(run("StrReplace", { path: file }, "clara"), false, "unreadable input");
  assert.equal(run("Delete", { path: file }, "clara"), false, "only Lizzy removes posts");
  assert.equal(run("MultiEdit", { file_path: file, edits: [] }), false);
  assert.equal(run("Bash", { command: `echo x >> "${file}"` }), false);
  assert.equal(run("Bash", { command: `cat "${file}"` }), true);
  const cursor = handle(root, { hook_event_name: "beforeShellExecution", session_id: session, command: `sed -i '' s/a/b/ "${file}"`, cwd: root });
  assert.equal(cursor.kind === "verdict" && cursor.verdict.allow, false);
});
