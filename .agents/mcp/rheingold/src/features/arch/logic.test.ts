/*
 * ---metadata---
 * type: test
 * @description: Arch logic on fakes (12d-1): the approval opens only for the turn whose user text says "approve architecture", never in a child; adding `status: approved` to markdown needs it, keeping or other files do not. 12d-2: a new package.json under GITHUB/ or .agents/ needs a declaring AGENTS.md. 12d-3: source in a repo without commits needs an approved ARCHITECTURE.md.
 * @depends: features/arch/logic.ts, features/session/store.ts, infra/fakes.ts, infra/paths.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: new-repo design gate tests (12d-3); earlier: package.json declaration tests (12d-2); earlier: create (12d-1)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { memoryTempStore } from "../../infra/fakes.ts";
import { createPaths } from "../../infra/paths.ts";
import { createSessionStore } from "../session/index.ts";
import { checkApproval, checkNewPackage, checkNewRepo, onArchPrompt } from "./logic.ts";

const doc = (status: string) => `---\ntype: architecture\nstatus: ${status}\n---\n# A\n`;

test("approve architecture opens the approval for one turn only", () => {
  const session = createSessionStore(memoryTempStore());
  assert.equal(onArchPrompt(session, "the user", "s", "looks good"), undefined);
  assert.equal(checkApproval(session, "the user", "s", "/r/ARCHITECTURE.md", doc("draft"), doc("approved")).allow, false);
  assert.match(onArchPrompt(session, "the user", "s", "Approve architecture for rheingold") ?? "", /open for this turn only/);
  assert.equal(checkApproval(session, "the user", "s", "/r/ARCHITECTURE.md", doc("draft"), doc("approved")).allow, true);
  onArchPrompt(session, "the user", "s", "next step");
  assert.equal(checkApproval(session, "the user", "s", "/r/ARCHITECTURE.md", doc("draft"), doc("approved")).allow, false);
});

test("a child never approves", () => {
  const session = createSessionStore(memoryTempStore());
  session.patch("c", "session", "child", true);
  assert.equal(onArchPrompt(session, "the user", "c", "approve architecture"), undefined);
  assert.equal(checkApproval(session, "the user", "c", "/r/adr/0001.md", "", doc("approved")).allow, false);
});

test("only an added status: approved line in markdown counts", () => {
  const session = createSessionStore(memoryTempStore());
  assert.equal(checkApproval(session, "the user", "s", "/r/ARCHITECTURE.md", doc("approved"), doc("approved") + "more\n").allow, true);
  assert.equal(checkApproval(session, "the user", "s", "/r/ARCHITECTURE.md", doc("draft"), doc("accepted")).allow, true);
  assert.equal(checkApproval(session, "the user", "s", "/r/config.ts", "", "status: approved").allow, true);
  const denied = checkApproval(session, "the user", "s", "/r/new.md", "", doc("approved"));
  assert.equal(denied.allow, false);
  assert.match(denied.allow ? "" : denied.reason, /approve architecture/);
});

test("a new package.json under GITHUB/ or .agents/ needs an AGENTS.md with a profile line", () => {
  const paths = createPaths("/ws", "/home/u");
  const files: Record<string, string> = { "/ws/GITHUB/old/package.json": "{}", "/ws/.agents/packages/ok/AGENTS.md": "---\nprofile: C\n---\n", "/ws/GITHUB/bare/AGENTS.md": "# no profile\n" };
  const tree = { exists: (p: string) => p in files, read: (p: string) => files[p], hasCommits: () => true };
  const check = (p: string) => checkNewPackage(paths, tree, "the user", p).allow;
  assert.equal(check("/ws/.agents/packages/ok/package.json"), true);
  assert.equal(check("/ws/GITHUB/old/package.json"), true, "existing package.json stays editable");
  assert.equal(check("/ws/GITHUB/bare/package.json"), false, "AGENTS.md without profile");
  assert.equal(check("/ws/.agents/packages/new/package.json"), false, "no AGENTS.md");
  assert.equal(check("/ws/GITHUB/app/node_modules/x/package.json"), true, "excluded folder");
  assert.equal(check("/ws/Tools/x/package.json"), true, "outside GITHUB/ and .agents/");
  assert.equal(check("/ws/GITHUB/app/tsconfig.json"), true);
  const denied = checkNewPackage(paths, tree, "the user", "/ws/GITHUB/new/package.json");
  assert.match(denied.allow ? "" : denied.reason, /GITHUB\/new\/AGENTS\.md/);
});

test("source in a GITHUB/ repo without commits needs an approved ARCHITECTURE.md", () => {
  const paths = createPaths("/ws", "/home/u");
  const files: Record<string, string> = { "/ws/GITHUB/ready/ARCHITECTURE.md": "---\nstatus: approved\n---\n", "/ws/GITHUB/draft/ARCHITECTURE.md": "---\nstatus: draft\n---\n" };
  const tree = { exists: (p: string) => p in files, read: (p: string) => files[p], hasCommits: (repo: string) => repo === "/ws/GITHUB/old" };
  const check = (p: string) => checkNewRepo(paths, tree, "the user", p).allow;
  assert.equal(check("/ws/GITHUB/old/src/a.ts"), true, "repo with history");
  assert.equal(check("/ws/GITHUB/ready/src/a.ts"), true, "approved design");
  assert.equal(check("/ws/GITHUB/draft/src/a.ts"), false, "draft design");
  assert.equal(check("/ws/GITHUB/blank/index.tsx"), false, "no design");
  assert.equal(check("/ws/GITHUB/blank/ARCHITECTURE.md"), true, "the design itself");
  assert.equal(check("/ws/GITHUB/blank/package.json"), true, "not source");
  assert.equal(check("/ws/GITHUB/blank/node_modules/x/a.js"), true, "excluded folder");
  assert.equal(check("/ws/.agents/x/a.ts"), true, "outside GITHUB/");
  const denied = checkNewRepo(paths, tree, "the user", "/ws/GITHUB/blank/a.py");
  assert.match(denied.allow ? "" : denied.reason, /GITHUB\/blank\/ARCHITECTURE\.md/);
});
