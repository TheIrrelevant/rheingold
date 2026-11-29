/*
 * ---metadata---
 * type: app-source
 * @description: Content band rules for one write to a monthly content file: section owners, append-only signatures signed by the writer, stage moves by their role with the needed approvals and a signed move, head, header and asset ownership. Pure; the band roles come in from Config.band.
 * @layer: business
 * @depends: kernel/types.ts, features/content-band/logic/parse.ts, features/content-band/logic/approval.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: master -> approved needs the user's approval of that post in this turn (12f D2, ADR 0014); earlier: lead name injected (CP2 leak item 2); earlier: create (pilot S7a): moved from hooks/content-band.ts; roles injected
 */
import { ALLOW, type Verdict } from "../../../kernel/index.ts";
import { normalizePostId } from "./approval.ts";
import { type ContentDoc, parseContent, type Post, sectionRole, signatures, STAGES } from "./parse.ts";

/** Forward stage moves and the role that may make them. The lead may also send any post back to an earlier stage. */
const MOVES: Array<[string, string, string]> = [
  ["copy", "assets", "lizzy"],
  ["assets", "assembled", "lizzy"],
  ["assembled", "scheduled", "social media manager"],
  ["scheduled", "brand-review", "lizzy"],
  ["brand-review", "lizzy-gate", "brand manager"],
  ["brand-review", "copy", "brand manager"],
  ["brand-review", "assets", "brand manager"],
  ["lizzy-gate", "master", "lizzy"],
  ["master", "approved", "lizzy"],
  ["approved", "queued", "social media manager"],
  ["queued", "published", "social media manager"]
];

const REQUIRED = ["persona", "role", "model", "stage", "date"] as const;

function deny(what: string): Verdict {
  return { allow: false, reason: `Content band: ${what}. Rules: docs/PLAN-vault-agency.md section 5.` };
}

/** Same text up to blank lines and spaces at its edges: a boundary newline is not an edit of the neighbour. */
function same(a: string | undefined, b: string | undefined): boolean {
  return a === undefined || b === undefined ? a === b : a.trim() === b.trim();
}

/** Band roles (Config.band) -> persona ids; an unknown role falls back to lizzy. */
export type BandRoles = Record<string, string[]>;

const members = (roles: BandRoles, role: string): string[] => roles[role] ?? roles.lizzy ?? [];

function plays(roles: BandRoles, writer: string | undefined, role: string): boolean {
  return writer !== undefined && members(roles, role).includes(writer);
}

function approvedBy(post: Post, section: string): boolean {
  const last = signatures(post.sections.get(section) ?? "").at(-1);
  return last?.verdict?.toLowerCase() === "approved";
}

/** A changed section: owner writes it, old signatures stay untouched, a new complete signature by the writer closes it. */
function checkSection(roles: BandRoles, postId: string, name: string, before: string | undefined, after: string | undefined, writer: string): Verdict {
  const role = sectionRole(name);
  const where = `Post ${postId} / ${name}`;
  if (!plays(roles, writer, role)) {
    return deny(`${writer} may not write ${where} (owner: ${role}, ${members(roles, role).join(" or ")})`);
  }
  if (after === undefined) {
    return deny(`${where} may not be removed; sections and their signatures are the post's history`);
  }
  const old = signatures(before ?? "");
  const now = signatures(after);
  if (old.some((sig, i) => now[i]?.raw !== sig.raw)) {
    return deny(`${where}: earlier signature blocks are append-only`);
  }
  const foreign = now.slice(old.length).find((sig) => sig.persona !== writer);
  if (foreign) {
    return deny(`${where}: signature says ${foreign.persona ?? "nobody"}, but the writer is ${writer}; sign only your own work`);
  }
  const last = now.at(-1);
  if (now.length <= old.length || !last) {
    return deny(`${where}: close the change with a new \`\`\`signature block (persona, role, model, stage, date)`);
  }
  const missing = REQUIRED.filter((key) => !last[key]);
  if (missing.length) {
    return deny(`${where}: signature lacks ${missing.join(", ")}`);
  }
  if (last.persona !== writer) {
    return deny(`${where}: signature says ${last.persona}, but the writer is ${writer}`);
  }
  return ALLOW;
}

/** Sort key for a signature date; a date without a time counts as the end of that day. */
const when = (date: string | undefined) => (date === undefined ? "" : /^\d{4}-\d{2}-\d{2}$/.test(date.trim()) ? `${date.trim()} 23:59` : date.trim());

/** The mover signed the post at least as late as anyone else: same edit, or a note signed just before the move. */
function signedMove(post: Post, writer: string): boolean {
  const all = [...post.sections.values()].flatMap((text) => signatures(text));
  const latest = (sigs: typeof all) => sigs.map((sig) => when(sig.date)).sort().at(-1);
  const mine = latest(all.filter((sig) => sig.persona === writer));
  return mine !== undefined && mine >= (latest(all.filter((sig) => sig.persona !== writer)) ?? "");
}

/** The user's approval of posts in the current turn (normalized ids, see approval.ts) and the name deny texts use. */
export interface UserApproval {
  posts: readonly string[];
  userName: string;
}

const NO_APPROVAL: UserApproval = { posts: [], userName: "the user" };

function checkStage(roles: BandRoles, lead: string, post: Post, from: string | undefined, writer: string, approval: UserApproval): Verdict {
  const to = post.stage;
  if (from === to) {
    return ALLOW;
  }
  if (!to || !(STAGES as readonly string[]).includes(to)) {
    return deny(`Post ${post.id}: unknown stage "${to ?? ""}" (${STAGES.join(" > ")})`);
  }
  const back = from !== undefined && STAGES.indexOf(to as never) < STAGES.indexOf(from as never);
  const move = MOVES.find(([a, b]) => a === from && b === to);
  if (!(back && plays(roles, writer, "lizzy")) && !(move && plays(roles, writer, move[2]))) {
    return deny(`Post ${post.id}: ${writer} may not move ${from ?? "new"} -> ${to}`);
  }
  if (to === "lizzy-gate" && !approvedBy(post, "Notes / Brand Manager")) {
    return deny(`Post ${post.id}: lizzy-gate needs a Brand Manager signature with verdict: approved`);
  }
  if (to === "master" && !approvedBy(post, "Notes / Lizzy")) {
    return deny(`Post ${post.id}: master needs a ${lead} signature with verdict: approved`);
  }
  if (to === "approved" && from === "master" && !approval.posts.includes(normalizePostId(post.id))) {
    return deny(`Post ${post.id}: master -> approved needs ${approval.userName}'s own approval in this turn: ${approval.userName} writes "approve ${post.id}" in their message`);
  }
  if (from !== undefined && !signedMove(post, writer)) {
    return deny(`Post ${post.id}: sign the move ${from} -> ${to}: add your signature in your notes section first (or in the same edit), at least as new as the post's latest signature`);
  }
  return ALLOW;
}

function checkPost(roles: BandRoles, lead: string, id: string, before: Post | undefined, after: Post | undefined, writer: string, approval: UserApproval): Verdict {
  if (!after) {
    return plays(roles, writer, "lizzy") ? ALLOW : deny(`only ${lead} may remove Post ${id}`);
  }
  if (!before) {
    if (!plays(roles, writer, "lizzy") && !plays(roles, writer, "copywriter")) {
      return deny(`only ${lead} or the copywriter may add Post ${id}`);
    }
    if (after.stage !== "copy") {
      return deny(`a new Post ${id} starts at stage: copy`);
    }
  } else {
    if (before.header !== after.header && !plays(roles, writer, "lizzy") && !plays(roles, writer, "social media manager")) {
      return deny(`only ${lead} or the Social Media Manager may change the header of Post ${id}`);
    }
    if (!same(before.lead, after.lead) &&!plays(roles, writer, "assets")) {
      return deny(`only ${lead} or the asset owners may change the embedded assets of Post ${id}`);
    }
    const stage = checkStage(roles, lead, after, before.stage, writer, approval);
    if (!stage.allow) {
      return stage;
    }
  }
  const names = new Set([...(before?.sections.keys() ?? []), ...after.sections.keys()]);
  for (const name of names) {
    const old = before?.sections.get(name);
    const now = after.sections.get(name);
    if (!same(old, now)) {
      const verdict = checkSection(roles, id, name, old, now, writer);
      if (!verdict.allow) {
        return verdict;
      }
    }
  }
  return ALLOW;
}

/** Band check for one write to a content file. `writer` is the persona id doing the write, if known. */
/** `lead` is the name texts use for the band lead (Config.personaNames of the lizzy role). */
/** `approval`: the posts the user approved in this turn; without it no post may move master -> approved. */
export function checkBand(roles: BandRoles, before: string, after: string, writer: string | undefined, lead: string, approval: UserApproval = NO_APPROVAL): Verdict {
  if (!writer) {
    return deny("the writer's persona is unknown; spawn band workers with subagent_type set to the persona id");
  }
  const old: ContentDoc = parseContent(before);
  const now: ContentDoc = parseContent(after);
  if (!same(old.head, now.head) &&!plays(roles, writer, "lizzy")) {
    return deny(`only ${lead} may change the file head (front matter, title, intro)`);
  }
  const ids = new Set([...old.posts.keys(), ...now.posts.keys()]);
  for (const id of ids) {
    const verdict = checkPost(roles, lead, id, old.posts.get(id), now.posts.get(id), writer, approval);
    if (!verdict.allow) {
      return verdict;
    }
  }
  return ALLOW;
}
