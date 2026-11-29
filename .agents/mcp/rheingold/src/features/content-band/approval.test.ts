/*
 * ---metadata---
 * type: test
 * @description: User approval of band posts (12f D2, ADR 0014): "approve P03" parsing, one turn only, never in a child, and the master -> approved move needs the user's approval of that post on top of the lead's role and signature.
 * @depends: features/content-band/logic/approval.ts, features/content-band/logic/band.ts, features/session/store.ts, infra/fakes.ts, testkit/hooks/content-band.test.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12f D2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { memoryTempStore } from "../../infra/fakes.ts";
import { ROLES } from "../../testkit/hooks/content-band.test.ts";
import { createSessionStore } from "../session/index.ts";
import { approvedIds, onApprovalPrompt } from "./logic/approval.ts";
import { checkBand } from "./logic/band.ts";

const sig = (persona: string, role: string, stage: string, date: string) =>
  ["```signature", `persona: ${persona}`, `role: ${role}`, "model: m", `stage: ${stage}`, "verdict: approved", `date: ${date}`, "```"].join("\n");
const HEAD = "---\ntype: content\nbrand: LinkedIn/Brand\nmonth: 2026-11\n---\n# November\n\n";
const post = (stage: string, body: string) => `## Post 03 (2026-11-03, Tue 08:30, carousel) . stage: ${stage}\n${body}`;
const LIZZY = (date: string) => `### Notes / Lizzy\nShip it.\n${sig("elizabeth", "Creative Director", "S6 quality", date)}\n`;

test("approve phrases name posts; other text names none", () => {
  assert.deepEqual(approvedIds("approve P03 P04"), ["3", "4"]);
  assert.deepEqual(approvedIds("ok, approve post 3, 4 please"), ["3", "4"]);
  assert.deepEqual(approvedIds("I approve of this plan"), []);
  assert.deepEqual(approvedIds("post 3 looks fine"), []);
});

test("the approval lasts one turn and never opens in a child", () => {
  const session = createSessionStore(memoryTempStore());
  assert.match(onApprovalPrompt(session, "the user", "s", "approve P03") ?? "", /post\(s\) 3/);
  assert.deepEqual(session.read("s").approvedPosts, ["3"]);
  assert.equal(onApprovalPrompt(session, "the user", "s", "next"), undefined);
  assert.deepEqual(session.read("s").approvedPosts, []);
  session.patch("c", "session", "child", true);
  assert.equal(onApprovalPrompt(session, "the user", "c", "approve P03"), undefined);
});

test("master -> approved needs the user's approval of that post", () => {
  const before = HEAD + post("master", LIZZY("2026-11-02 10:00"));
  const after = HEAD + post("approved", LIZZY("2026-11-02 10:00") + sig("elizabeth", "Creative Director", "S6 quality", "2026-11-02 11:00") + "\n");
  const lead = (posts: string[]) => checkBand(ROLES, before, after, "elizabeth", "Lizzy", { posts, userName: "the user" });
  const denied = lead([]);
  assert.equal(denied.allow, false);
  assert.match(denied.allow ? "" : denied.reason, /the user's own approval.*approve 03/);
  assert.equal(lead(["4"]).allow, false, "another post approved");
  assert.equal(lead(["3"]).allow, true);
  assert.equal(checkBand(ROLES, before, after, "elizabeth", "Lizzy").allow, false, "no approval given");
});
