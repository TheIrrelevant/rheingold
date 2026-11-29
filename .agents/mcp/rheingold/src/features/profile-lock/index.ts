/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the profile-lock feature. Re-exports only.
 * @layer: surface
 * @depends: features/profile-lock/logic/lock.ts, logic/shell.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: hook rule (pilot S9b); earlier: create (pilot S7a)
 */
export {
  checkProfileTool,
  isProfilePath,
  isProfileUnlocked,
  mentionsProfile,
  namesProfile,
  onProfilePrompt,
  profileDeny,
  type ProfileLock
} from "./logic/lock.ts";
export { checkProfileCommand, locate, type Where } from "./logic/shell.ts";
export { profileLockRule, profileVerdict, type ProfileRuleDeps } from "./rules.ts";
