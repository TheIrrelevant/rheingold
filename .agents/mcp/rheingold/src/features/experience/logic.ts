/*
 * ---metadata---
 * type: app-source
 * @description: Experience use cases: search Do / Do Not bullets by task words (project files first) and add one lesson as its own entry file. Pure over the ExperienceStore port and Clock; same ranking and file names as the old notes.ts.
 * @layer: business
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a): moved from notes.ts, IO behind ExperienceStore
 */
import type { Clock } from "../../kernel/index.ts";

export type LessonKind = "do" | "do-not";

export interface ExperienceHit {
  file: string;
  kind: LessonKind;
  text: string;
}

/** Storage of `.agents/experience`; paths from `files()` are absolute, the others workspace-relative. */
export interface ExperienceStore {
  files(): string[];
  read(path: string): string;
  exists(rel: string): boolean;
  /** Writes a file, creating its folders. */
  write(rel: string, text: string): void;
  relative(path: string): string;
}

export const ENTRY_DIR = ".agents/experience/entries";

export function searchExperience(store: ExperienceStore, query: string, project = ""): ExperienceHit[] {
  const tokens = tokensOf(query);
  if (tokens.length === 0) {
    return [];
  }
  const hits: Array<ExperienceHit & { score: number }> = [];
  for (const file of experienceFiles(store, project)) {
    let kind: LessonKind = "do";
    for (const line of store.read(file).split("\n")) {
      kind = sectionKind(line, kind);
      const bullet = line.trim();
      if (!bullet.startsWith("-")) {
        continue;
      }
      const score = scoreBullet(bullet, tokens, file, project);
      if (score === 0) {
        continue;
      }
      hits.push({ file: store.relative(file), kind: bulletKind(bullet, kind), text: bullet.slice(0, 400), score });
    }
  }
  return hits
    .sort((left, right) => right.score - left.score)
    .slice(0, 8)
    .map(({ file, kind, text }) => ({ file, kind, text }));
}

export function addExperience(store: ExperienceStore, clock: Clock, project: string, kind: LessonKind, lesson: string): string {
  const folder = `${ENTRY_DIR}/${slug(project)}`;
  // Lessons recorded in the same second must not overwrite each other.
  let file = `${folder}/${stamp(clock)}.md`;
  for (let n = 2; store.exists(file); n += 1) {
    file = `${folder}/${stamp(clock)}-${n}.md`;
  }
  store.write(file, entryText(clock, project, kind, lesson));
  return file;
}

/** Project files when the project slug matches any path (absolute, as before), else every file. */
function experienceFiles(store: ExperienceStore, project: string): string[] {
  const files = store.files();
  const projectSlug = project ? slug(project) : "";
  const matched = projectSlug ? files.filter((file) => file.toLowerCase().includes(projectSlug)) : files;
  return matched.length > 0 ? matched : files;
}

function scoreBullet(bullet: string, tokens: string[], file: string, project: string): number {
  const hay = bullet.toLowerCase();
  const matched = tokens.filter((token) => hay.includes(token)).length;
  if (matched === 0) {
    return 0;
  }
  return matched + (project && file.toLowerCase().includes(slug(project)) ? 1 : 0);
}

function sectionKind(line: string, current: LessonKind): LessonKind {
  const heading = line.trim().toLowerCase();
  if (heading.includes("do not")) {
    return "do-not";
  }
  if (/^#{1,4}\s+do\b/.test(heading)) {
    return "do";
  }
  return current;
}

function bulletKind(bullet: string, current: LessonKind): LessonKind {
  if (/\bdo not:/i.test(bullet)) {
    return "do-not";
  }
  if (/\bdo:/i.test(bullet)) {
    return "do";
  }
  return current;
}

function tokensOf(query: string): string[] {
  return [...new Set(query.toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length >= 3))];
}

export function slug(value: string): string {
  const cleaned = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!cleaned) {
    throw new Error("A project name is required.");
  }
  return cleaned;
}

function stamp(clock: Clock): string {
  return clock.now().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
}

function entryText(clock: Clock, project: string, kind: LessonKind, lesson: string): string {
  const day = clock.now().toISOString().slice(0, 10);
  return `---\ntype: experience-entry\ndescription: ${kind} lesson for ${project}.\nlast-updated: ${day}\n---\n\n# ${kind === "do" ? "Do" : "Do Not"}\n\n- ${lesson.trim()}\n`;
}
