/*
 * ---metadata---
 * type: app-source
 * @description: session_end gate: today's experience lesson must be recorded, and a handoff note written today when work remains. Pure over the NoteTimes port; now is handed in.
 * @layer: business
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b): moved from gates.ts
 */

/** Modification times of the markdown files below a workspace folder (two levels deep). */
export interface NoteTimes {
  mtimes(rel: string): Date[];
}

export interface GateResult {
  ok: boolean;
  reason: string;
}

/** The local calendar day as YYYY-MM-DD. */
export function localDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function touchedToday(times: NoteTimes, rel: string, now: Date): boolean {
  const day = localDay(now);
  return times.mtimes(rel).some((time) => localDay(time) === day);
}

export function sessionEnd(times: NoteTimes, now: Date, remaining = false): GateResult {
  if (!touchedToday(times, ".agents/experience", now)) {
    return { ok: false, reason: "Call experience_add with today's Do or Do Not lesson, then call session_end again." };
  }
  if (remaining && !touchedToday(times, ".agents/handoff", now)) {
    return { ok: false, reason: "Work is left for the next session. Call handoff_write (done, open, next), then call session_end again." };
  }
  return { ok: true, reason: "Experience is recorded. Session can close." };
}
