/*
 * ---metadata---
 * type: app-source
 * @description: Handoff use cases: render a project's handoff note, write it (replacing the previous one), read it, list open handoffs newest first. Pure over the HandoffStore port and Clock; same text and file names as the old handoff.ts.
 * @layer: business
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a): moved from handoff.ts, IO behind HandoffStore
 */
import type { Clock } from "../../kernel/index.ts";

export interface Handoff {
  project: string;
  session: string;
  model?: string;
  persona?: string;
  /** The task the user gave, in their words. */
  task: string;
  done: string[];
  remaining: string[];
  /** The first concrete step for the next session. */
  next: string;
  /** Plan files and other documents the work follows, workspace-relative or absolute. */
  links?: string[];
  /** Where and how to run or check the work: paths, commands, ports. */
  run?: string;
  /** Decisions, warnings, and traps the next session must know. */
  notes?: string;
}

export interface OpenHandoff {
  project: string;
  progress: string;
  updated: string;
  file: string;
}

/** A linked file as seen from the handoff folder. */
export type LinkInfo = { href: string; exists: boolean };

/** Storage of `.agents/handoff/<slug>.md`; `file` values are workspace-relative. */
export interface HandoffStore {
  link(link: string): LinkInfo;
  save(slug: string, text: string): string;
  load(slug: string): { file: string; text: string } | undefined;
  all(): Array<{ file: string; text: string }>;
}

export function slug(value: string): string {
  const cleaned = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!cleaned) {
    throw new Error("A project name is required.");
  }
  return cleaned;
}

function list(items: string[], mark: string): string {
  return items.length ? items.map((item) => `- [${mark}] ${item.trim()}`).join("\n") : "- none";
}

export function handoffText(note: Handoff, links: Array<LinkInfo & { link: string }>, updated: string): string {
  const total = note.done.length + note.remaining.length;
  const status = note.remaining.length ? "open" : "done";
  const sections = [
    `---\ntype: handoff\ndescription: Current handoff for ${note.project}.\nproject: ${note.project}\nsession: ${note.session}\nmodel: ${note.model ?? "unknown"}\npersona: ${note.persona ?? "none"}\nupdated: ${updated}\nstatus: ${status}\nprogress: ${note.done.length}/${total}\n---`,
    `# Handoff: ${note.project}`,
    `## Task\n\n${note.task.trim()}`,
    `## Progress\n\n${note.done.length} of ${total} done, ${note.remaining.length} remaining.`,
    `## Done\n\n${list(note.done, "x")}`,
    `## Remaining\n\n${list(note.remaining, " ")}`,
    `## Next step\n\n${note.next.trim()}`
  ];
  if (links.length) {
    sections.push(`## Linked files\n\n${links.map((l) => `- [${l.link}](${l.href})${l.exists ? "" : " (missing)"}`).join("\n")}`);
  }
  if (note.run?.trim()) {
    sections.push(`## Run and check\n\n${note.run.trim()}`);
  }
  if (note.notes?.trim()) {
    sections.push(`## Notes and warnings\n\n${note.notes.trim()}`);
  }
  return `${sections.join("\n\n")}\n`;
}

/** Writes the project's handoff, replacing the previous one. Returns the file and links that do not exist. */
export function writeHandoff(store: HandoffStore, clock: Clock, note: Handoff): { file: string; missingLinks: string[] } {
  const name = slug(note.project);
  const links = (note.links ?? []).map((link) => ({ link, ...store.link(link) }));
  const file = store.save(name, handoffText(note, links, clock.now().toISOString()));
  return { file, missingLinks: links.filter((l) => !l.exists).map((l) => l.link) };
}

export function readHandoff(store: HandoffStore, project: string): { file: string; text: string } {
  return store.load(slug(project)) ?? { file: "", text: `No handoff note for ${project}.` };
}

function field(text: string, key: string): string {
  return text.match(new RegExp(`^${key}:\\s*(.+)$`, "m"))?.[1]?.trim() ?? "";
}

/** Projects whose handoff still has remaining work, newest first. */
export function listOpenHandoffs(store: HandoffStore): OpenHandoff[] {
  return store
    .all()
    .filter(({ text }) => field(text, "status") === "open")
    .map(({ file, text }) => ({
      project: field(text, "project"),
      progress: field(text, "progress"),
      updated: field(text, "updated"),
      file
    }))
    .sort((left, right) => right.updated.localeCompare(left.updated));
}
