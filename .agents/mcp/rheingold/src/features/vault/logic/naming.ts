/*
 * ---metadata---
 * type: app-source
 * @description: Vault naming (Protocol C): archive posts YYYY/<Month>/YYYY-MM-DD-post|story (media -post-NN.<ext>), reports dated the month's last day, ideas with exactly N distinct tags; for writes and for cp / mv / ditto / rsync destinations. Pure over Paths; folder names from VaultNames.
 * @layer: business
 * @depends: kernel/layout.ts, kernel/shell-words.ts, kernel/shell-command.ts, features/vault/logic/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: naming also applies when the agency folder is outside knowledge (found by the logic test, pilot S7b); earlier: create (pilot S7a): moved from hooks/vault-rules.ts; folder names and tag count from VaultNames
 */
import { ALLOW, baseName, commandIndex, escapeRegex, MONTHS, shellSegments, type Paths, type Verdict } from "../../../kernel/index.ts";
import type { VaultNames } from "./ports.ts";

const MEDIA = "jpg|jpeg|png|webp|gif|heic|mp4|mov|m4v|webm";
const PAST_NAME = new RegExp(`^(\\d{4})/(${MONTHS.join("|")})/(\\d{4})-(\\d{2})-(\\d{2})-(post|story)(?:\\.md|-\\d{2}\\.(?:${MEDIA}))$`);
const NOT_IDEA = /(^|\/)(INDEX|AGENTS|README)\.md$|-(creative|planning)\.md$|^analysis\//i;
const COPY_INTO = new Set(["cp", "mv", "ditto", "rsync"]);

function deny(names: VaultNames, what: string): Verdict {
  return { allow: false, reason: `Vault naming (Protocol C): ${what}. Rules: ${names.knowledge}/AGENTS.md.` };
}

function lastDay(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function validDay(year: number, month: number, day: number): boolean {
  return month >= 1 && month <= 12 && day >= 1 && day <= lastDay(year, month);
}

/** Workspace-relative path with forward slashes, or undefined outside the workspace. */
function rel(paths: Paths, path: string): string | undefined {
  const r = paths.relative(paths.root, path).split("\\").join("/");
  return r.startsWith("..") || paths.isAbsolute(r) ? undefined : r;
}

/** The idea's metadata tags: inline `tags: [a, b]` or a block list under `tags:`. */
export function ideaTags(text: string): string[] | undefined {
  const head = /^---\n([\s\S]*?)\n---/.exec(text)?.[1];
  if (head === undefined) return undefined;
  const inline = /^tags:\s*\[(.*)\]\s*$/m.exec(head);
  if (inline) return inline[1].split(",").map((t) => t.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
  const block = /^tags:\s*\n((?:[ \t]+-[^\n]*\n?)+)/m.exec(head);
  return block ? block[1].split("\n").map((l) => l.replace(/^[ \t]+-\s*/, "").trim()).filter(Boolean) : undefined;
}

/** Under the knowledge folder or the agency folder (the agency may live outside knowledge, as in the neutral layout). */
function inVault(names: VaultNames, r: string): boolean {
  return r.startsWith(`${names.knowledge}/`) || r.startsWith(`${names.agency}/`);
}

/** Naming check for a workspace-relative path (no content needed). */
function checkName(names: VaultNames, r: string): Verdict {
  const agency = escapeRegex(names.agency);
  const past = new RegExp(`^${agency}/[^/]+/[^/]+/${escapeRegex(names.archive)}/(.+)$`).exec(r);
  if (past) {
    const m = PAST_NAME.exec(past[1]);
    if (!m) return deny(names, `"${past[1]}" in ${names.archive} must be YYYY/<Month>/YYYY-MM-DD-post.md, -story.md, or media -post-NN.<ext> (Month in English, e.g. 2026/November)`);
    const [, y, month, y2, mo2, d] = m;
    if (y !== y2 || MONTHS[Number(mo2) - 1] !== month) return deny(names, `"${past[1]}": the folder YYYY/<Month> must match the file date`);
    if (!validDay(Number(y2), Number(mo2), Number(d))) return deny(names, `"${past[1]}": ${y2}-${mo2}-${d} is not a date`);
  }
  const report = new RegExp(`^${agency}/[^/]+/[^/]+/${escapeRegex(names.reports)}/(.+)$`).exec(r);
  if (report) {
    const m = /^(\d{4})-(\d{2})-(\d{2})-report\.md$/.exec(report[1]);
    if (!m) return deny(names, `"${report[1]}" in ${names.reports} must be YYYY-MM-DD-report.md`);
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (mo < 1 || mo > 12 || d !== lastDay(y, mo)) return deny(names, `"${report[1]}": a report is dated with the last day of its month`);
  }
  return ALLOW;
}

/** Protocol C for a write: naming in the agency folders, and exactly N distinct tags on idea files. */
export function checkVaultWrite(paths: Paths, names: VaultNames, path: string, after: string): Verdict {
  const r = rel(paths, path);
  if (!r || !inVault(names, r)) return ALLOW;
  const named = checkName(names, r);
  if (!named.allow) return named;
  const ideaPath = new RegExp(`^${escapeRegex(names.ideas)}/(.+\\.md)$`, "i").exec(r)?.[1];
  if (ideaPath && !NOT_IDEA.test(ideaPath)) {
    const tags = ideaTags(after);
    const n = names.ideaTags;
    if (!tags || tags.length !== n || new Set(tags.map((t) => t.toLowerCase())).size !== n) {
      return deny(names, `idea ${ideaPath} needs exactly ${n} distinct strong tags in its metadata (tags: [a, b, c, d, e]), found ${tags?.length ?? 0}`);
    }
  }
  return ALLOW;
}

/** Protocol C for shell: cp, mv, ditto and rsync destinations in the agency folders follow the naming. */
export function checkVaultCommand(paths: Paths, names: VaultNames, command: string, cwd: string = paths.root): Verdict {
  if (!command.includes(names.archive) && !command.includes(names.reports)) return ALLOW;
  for (const seg of shellSegments(command)) {
    const at = commandIndex(seg.words);
    if (at < 0 || !COPY_INTO.has(baseName(seg.words[at] ?? ""))) continue;
    const args = seg.words.slice(at + 1).filter((a) => !a.startsWith("-"));
    const dest = args.at(-1);
    if (args.length < 2 || dest === undefined || dest.includes("$") || dest.endsWith("/")) continue;
    const r = rel(paths, paths.isAbsolute(dest) ? dest : paths.resolve(cwd, dest));
    if (r && inVault(names, r)) {
      const verdict = checkName(names, r);
      if (!verdict.allow) return verdict;
    }
  }
  return ALLOW;
}
