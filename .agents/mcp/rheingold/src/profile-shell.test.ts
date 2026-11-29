/*
 * ---metadata---
 * type: test
 * @description: Checks the per-segment profile shell check and its tokenizer: harmless commands that only mention VAULT, quote '>' or chain after a read pass; real writes still deny.
 * last-updated: 2026-10-31
 * last-model: claude-opus-5-5
 * last-change: pdfinfo, pdftotext and open as reads inside the profile; pdftotext output into the profile denies
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkProfileCommand, locate } from "./testkit/hooks/profile-shell.test.ts";
import { shellSegments } from "./testkit/hooks/shell-words.test.ts";

const ROOT = "/ws";
const denied = (command: string, cwd = ROOT) => assert.equal(checkProfileCommand(command, ROOT, cwd).allow, false, command);
const allowed = (command: string, cwd = ROOT) => assert.equal(checkProfileCommand(command, ROOT, cwd).allow, true, command);

test("tokenizer keeps quoted text whole, finds redirect targets and drops descriptor duplicates", () => {
  assert.deepEqual(shellSegments(`git commit -m "a > b; c" 2>&1 | head`), [
    { words: ["git", "commit", "-m", "a > b; c"], redirects: [] },
    { words: ["head"], redirects: [] }
  ]);
  assert.deepEqual(shellSegments("echo hi >> 'a b.txt' 2>/dev/null"), [{ words: ["echo", "hi"], redirects: ["a b.txt", "/dev/null"] }]);
  assert.deepEqual(shellSegments("cat <<'EOF' > out.md\nx > y\nEOF\nls"), [
    { words: ["cat", "<heredoc:x > y>"], redirects: ["out.md"] },
    { words: ["ls"], redirects: [] }
  ]);
  assert.deepEqual(shellSegments(`echo "$(rm -rf x)"`).map((s) => s.words[0]), ["rm", "echo"]);
});

test("locate resolves paths, globs and folders above the profile", () => {
  assert.equal(locate(ROOT, ROOT, "VAULT/1-Profile/cv.md"), "inside");
  assert.equal(locate(ROOT, "/ws/VAULT", "1-*"), "inside");
  assert.equal(locate(ROOT, ROOT, "vault/*/cv.tex"), "inside");
  assert.equal(locate(ROOT, ROOT, "VAULT"), "above");
  assert.equal(locate(ROOT, ROOT, "VAULT/2-Ideas"), "none");
  assert.equal(locate(ROOT, ROOT, "fix VAULT path"), "none");
});

test("false positives from the handoff now pass", () => {
  allowed(`ls /ws/VAULT && npm test`);
  allowed(`git commit -m "fix VAULT path" -m "Co-Authored-By: Claude <noreply@anthropic.com>"`);
  allowed(`cat "VAULT/1-Profile/cv.md" && git status`);
  allowed(`sed -n 1p "VAULT/1-Profile/cv.md" > /tmp/out.txt`);
  allowed("cat > /tmp/note.md <<'EOF'\nSee VAULT/1-Profile > cv.md\nEOF");
  allowed("python3 - <<'EOF'\nprint('a > b')\nEOF");
  allowed(`cp -r VAULT /tmp/backup && echo "VAULT" > /tmp/log`);
  allowed(`grep -rn "1-Profile" docs | head`);
  allowed(`rm -rf dist && node build.js`, "/ws/GITHUB/app");
});

test("real profile writes still deny after the rewrite", () => {
  denied(`echo x > /ws/VAULT/1-My\\ Profile/a.md`);
  denied("python3 - <<'EOF'\nopen('VAULT/1-Profile/cv.md','w')\nEOF");
  denied(`ls "VAULT/1-Profile" | xargs rm`);
  denied(`P="VAULT/1-Profile"; rm -rf "$P"`);
  denied(`echo "$(rm -rf 'VAULT/1-Profile')"`);
  denied(`rsync -a --delete /tmp/x/ VAULT/`);
  denied(`find . -name '*.md' -delete`);
  denied(`mv VAULT /tmp/old`);
  denied(`touch cv.md`, "/ws/VAULT/1-Profile");
  denied(`cat cv.md > ../../VAULT/1-My\\ Profile/cv.md`, "/ws/GITHUB");
});

test("pdf reads and open pass inside the profile, pdftotext output into it denies", () => {
  const profile = "/ws/VAULT/1-Profile";
  allowed(`pdfinfo cv.pdf`, profile);
  allowed(`pdftotext -layout cv.pdf - | head`, profile);
  allowed(`pdftotext cv.pdf /tmp/cv.txt`, profile);
  allowed(`open cv.pdf`, profile);
  allowed(`pdfinfo "VAULT/1-Profile/cv.pdf"`);
  denied(`pdftotext cv.pdf`, profile);
  denied(`pdftotext -f 1 cv.pdf out.txt`, profile);
  denied(`pdftotext /tmp/a.pdf "VAULT/1-Profile/a.txt"`);
});
