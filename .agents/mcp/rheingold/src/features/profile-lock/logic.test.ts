/*
 * ---metadata---
 * type: test
 * @description: Profile lock with a neutral folder and user: paths inside the folder, write tools denied and read tools allowed, MCP code naming the vault, shell writes / reads / destructive commands above the folder, and the per-turn unlock through SessionPort (never in a child).
 * @depends: features/profile-lock/index.ts, features/session/index.ts, infra/fakes.ts, infra/paths.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: seed state with the real owner (pilot S10b); earlier: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createSessionStore } from "../session/index.ts";
import { memoryTempStore } from "../../infra/fakes.ts";
import { createPaths } from "../../infra/paths.ts";
import * as lock from "./index.ts";

const paths = createPaths("/ws", "/home/u");
const LOCK: lock.ProfileLock = { dir: "knowledge/profile", userName: "the user" };

test("tool check: write tools on the folder, reads and other folders pass", () => {
  assert.equal(lock.isProfilePath(paths, LOCK, "/ws/Knowledge/Profile/cv.md"), true);
  assert.equal(lock.isProfilePath(paths, LOCK, "/ws/knowledge/profiles/x"), false);
  const denied = lock.checkProfileTool(paths, LOCK, "Write", { file_path: "knowledge/profile/cv.md" });
  assert.equal(denied.allow, false);
  assert.match(denied.allow ? "" : denied.reason, /knowledge\/profile is locked \(Protocol B\)\. Ask the user/);
  assert.equal(lock.checkProfileTool(paths, LOCK, "Read", { file_path: "/ws/knowledge/profile/cv.md" }).allow, true);
  assert.equal(lock.checkProfileTool(paths, LOCK, "Edit", { path: "profile/x" }, "/ws/knowledge").allow, false);
  assert.equal(lock.checkProfileTool(paths, LOCK, "Write", { file_path: "/ws/knowledge/ideas/a.md" }).allow, true);
  assert.equal(lock.checkProfileTool(paths, LOCK, "run_code", { code: "rm -rf knowledge" }).allow, false);
});

test("shell check: reads pass, writes and destructive parents are denied", () => {
  const check = (command: string, cwd?: string) => lock.checkProfileCommand(paths, LOCK, command, cwd).allow;
  assert.equal(check("cat knowledge/profile/cv.md"), true);
  assert.equal(check("echo x > knowledge/profile/a.md"), false);
  assert.equal(check("rm -rf knowledge"), false);
  assert.equal(check("rm -rf knowledge/ideas"), true);
  assert.equal(check("touch cv.md", "/ws/knowledge/profile"), false);
  assert.equal(check("sed -i '' s/a/b/ knowledge/profile/a.md"), false);
  assert.equal(check("cd knowledge && rm -r profile"), false);
  assert.equal(lock.locate(paths, LOCK, "/ws", "knowledge/*"), "inside");
  assert.equal(lock.locate(paths, LOCK, "/ws", "~/x"), "none");
});

test("unlock for one turn from the user's prompt; children never unlock", () => {
  const session = createSessionStore(memoryTempStore());
  assert.match(lock.onProfilePrompt(session, LOCK, "s1", "please profile unlock") ?? "", /the user wrote "profile unlock"/);
  assert.equal(lock.isProfileUnlocked(session, "s1"), true);
  assert.equal(lock.onProfilePrompt(session, LOCK, "s1", "next"), undefined);
  assert.equal(lock.isProfileUnlocked(session, "s1"), false);
  session.patch("c1", "session", "child", true);
  assert.equal(lock.onProfilePrompt(session, LOCK, "c1", "profile unlock"), undefined);
});

test("name patterns come from the locked folder", () => {
  const numbered: lock.ProfileLock = { dir: "kb/2-Private Notes", userName: "u" };
  assert.equal(lock.namesProfile(numbered, "kb/2-Private\\ Notes/a"), true);
  assert.equal(lock.namesProfile(numbered, "ls kb/*"), true);
  assert.equal(lock.namesProfile(numbered, "cd 2-*"), true);
  assert.equal(lock.namesProfile(numbered, "kb/3-Other"), false);
  assert.equal(lock.mentionsProfile(numbered, "rm -rf kb"), true);
  assert.equal(lock.namesProfile(LOCK, "knowledge/p*"), true);
  assert.equal(lock.namesProfile(LOCK, "knowledge/ideas"), false);
});
