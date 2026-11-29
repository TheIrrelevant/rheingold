/*
 * ---metadata---
 * type: test
 * @description: Checks the content band sub-hooks: section owners, append-only signatures, stage moves, approval gates, and the writer from agent_type.
 * last-updated: 2026-11-01
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: section boundary cases (a) blank line after a bare header, (b) section appended at file end, (c) foreign signature; earlier: approved -> queued -> published
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { handle } from "./testkit/hooks/adapters.test.ts";
import { parseContent, signatures } from "./testkit/hooks/band-parse.test.ts";
import { checkBand } from "./testkit/hooks/content-band.test.ts";
import { writeState } from "./testkit/hooks/session-gate.test.ts";

const sig = (persona: string, role: string, stage: string, verdict?: string) =>
  ["```signature", `persona: ${persona}`, `role: ${role}`, "model: grok-4.7", `stage: ${stage}`, ...(verdict ? [`verdict: ${verdict}`] : []), "date: 2026-10-30 14:00", "```"].join("\n");

const HEAD = "---\ntype: content\nbrand: LinkedIn/ExampleBrand\nmonth: 2026-11\n---\n# November\n\n";
const post = (stage: string, body: string) => `## Post 01 (2026-11-03, Tue 08:30, carousel) . stage: ${stage}\n${body}`;
const COPY = `### Copy\nMost parks start with paths.\n${sig("clara", "Copywriter", "S1 copy")}\n`;
const SMM = `### Notes / Social Media Manager\nTue 08:30 fits.\n${sig("klaus", "Social Media Manager", "S4 schedule")}\n`;
const KARL_OK = `### Notes / Brand Manager\nOn brand.\n${sig("karl", "Brand Manager", "S5 brand", "approved")}\n`;
const KARL_NO = `### Notes / Brand Manager\nToo many hashtags.\n${sig("karl", "Brand Manager", "S5 brand", "rejected")}\n`;
const LIZZY_OK = `### Notes / Lizzy\nShip it.\n${sig("elizabeth", "Creative Director", "S6 quality", "approved")}\n`;

const ok = (before: string, after: string, writer: string) => assert.equal(checkBand(before, after, writer).allow, true, writer);
const no = (before: string, after: string, writer: string | undefined, why: RegExp) => {
  const verdict = checkBand(before, after, writer);
  assert.equal(verdict.allow, false);
  assert.match(verdict.allow ? "" : verdict.reason, why);
};

test("the parser finds posts, stages, sections and signatures", () => {
  const doc = parseContent(HEAD + post("copy", COPY + SMM));
  const p = doc.posts.get("01");
  assert.equal(p?.stage, "copy");
  assert.deepEqual([...(p?.sections.keys() ?? [])], ["Copy", "Notes / Social Media Manager"]);
  assert.equal(signatures(COPY)[0].persona, "clara");
});

test("the copywriter writes Copy with a signature; nobody else may", () => {
  const skeleton = HEAD + post("copy", "");
  ok("", skeleton, "elizabeth");
  ok(skeleton, HEAD + post("copy", COPY), "clara");
  no(skeleton, HEAD + post("copy", COPY), "elizabeth", /elizabeth may not write Post 01 \/ Copy/);
  no(skeleton, HEAD + post("copy", "### Copy\nNo signature.\n"), "clara", /new ```signature block/);
  no(skeleton, HEAD + post("copy", COPY.replace("persona: clara", "persona: karl")), "clara", /signature says karl/);
  no(skeleton, HEAD + post("copy", COPY.replace("model: grok-4.7\n", "")), "clara", /lacks model/);
});

test("signatures are append-only and notes belong to their author", () => {
  const v1 = HEAD + post("copy", COPY);
  const rework = COPY.replace("```\n", "```\nMost parks start with shade.\n" + sig("clara", "Copywriter", "S1 copy rework") + "\n");
  ok(v1, HEAD + post("copy", rework), "clara");
  no(v1, HEAD + post("copy", COPY.replace("2026-10-30", "2026-10-31") + sig("clara", "Copywriter", "S1")), "clara", /append-only/);
  no(v1, HEAD + post("copy", ""), "elizabeth", /may not write|may not be removed/);
  no(HEAD + post("scheduled", COPY), HEAD + post("scheduled", COPY + SMM), "elizabeth", /elizabeth may not write Post 01 \/ Notes \/ Social Media Manager/);
  ok(HEAD + post("scheduled", COPY), HEAD + post("scheduled", COPY + SMM), "klaus");
});

test("stage moves follow the band and its owners", () => {
  ok(HEAD + post("copy", COPY), HEAD + post("assets", COPY + LIZZY_OK), "elizabeth");
  no(HEAD + post("copy", COPY), HEAD + post("assets", COPY), "clara", /may not move copy -> assets/);
  no(HEAD + post("copy", COPY), HEAD + post("master", COPY), "elizabeth", /may not move copy -> master/);
  ok(HEAD + post("assembled", COPY), HEAD + post("scheduled", COPY + SMM), "klaus");
  ok(HEAD + post("lizzy-gate", COPY), HEAD + post("copy", COPY + LIZZY_OK), "elizabeth");
  no(HEAD + post("copy", COPY), HEAD + post("shipped", COPY), "elizabeth", /unknown stage/);
});

test("after the user's approval the Social Media Manager moves a post to queued, then published", () => {
  ok(HEAD + post("approved", COPY + SMM), HEAD + post("queued", COPY + SMM + SMM), "klaus");
  ok(HEAD + post("queued", COPY + SMM), HEAD + post("published", COPY + SMM + SMM), "klaus");
  no(HEAD + post("approved", COPY), HEAD + post("queued", COPY), "clara", /may not move approved -> queued/);
  no(HEAD + post("master", COPY), HEAD + post("queued", COPY), "klaus", /may not move master -> queued/);
  no(HEAD + post("approved", COPY), HEAD + post("scheduled", COPY), "klaus", /may not move approved -> scheduled/);
});

test("approval gates: Brand Manager before lizzy-gate, Lizzy before master", () => {
  const review = HEAD + post("brand-review", COPY + SMM);
  ok(review, HEAD + post("lizzy-gate", COPY + SMM + KARL_OK), "karl");
  no(review, HEAD + post("lizzy-gate", COPY + SMM + KARL_NO), "karl", /needs a Brand Manager signature with verdict: approved/);
  ok(review, HEAD + post("copy", COPY + SMM + KARL_NO), "karl");
  // Lizzy cannot forge Karl's approval: neither the move nor his notes are hers.
  no(review, HEAD + post("lizzy-gate", COPY + SMM + KARL_OK), "elizabeth", /elizabeth may not move brand-review -> lizzy-gate/);
  no(review, HEAD + post("brand-review", COPY + SMM + KARL_OK), "elizabeth", /may not write Post 01 \/ Notes \/ Brand Manager/);
  const gate = HEAD + post("lizzy-gate", COPY + SMM + KARL_OK);
  no(gate, HEAD + post("master", COPY + SMM + KARL_OK), "elizabeth", /needs a Lizzy signature/);
  ok(gate, HEAD + post("master", COPY + SMM + KARL_OK + LIZZY_OK), "elizabeth");
});

test("head and new posts: only Lizzy changes the head; new posts start at copy", () => {
  const v1 = HEAD + post("copy", COPY);
  no(v1, v1.replace("# November", "# Nov"), "klaus", /file head/);
  const two = `${v1}## Post 02 (2026-11-05, Thu 08:30, single) . stage: copy\n`;
  ok(v1, two, "elizabeth");
  no(v1, `${v1}## Post 02 (2026-11-05, Thu 08:30, single) . stage: assets\n`, "elizabeth", /starts at stage: copy/);
  no(v1, two, "karl", /only Lizzy or the copywriter may add Post 02/);
  no(v1, two, undefined, /persona is unknown/);
});

test("a stage move needs the mover's signature, at least as new as anyone else's in the post", () => {
  const late = (persona: string, role: string, section: string) =>
    `### ${section}\nDone.\n${sig(persona, role, "move").replace("2026-10-30 14:00", "2026-10-30 16:00")}\n`;
  no(HEAD + post("approved", COPY + SMM), HEAD + post("queued", COPY + SMM), "elizabeth", /may not move/);
  no(HEAD + post("approved", COPY + KARL_OK), HEAD + post("queued", COPY + KARL_OK), "klaus", /sign the move/);
  const signed = HEAD + post("approved", COPY + KARL_OK + late("klaus", "Social Media Manager", "Notes / Social Media Manager"));
  ok(signed, signed.replace("stage: approved", "stage: queued"), "klaus");
  const karlLater = HEAD + post("approved", COPY + SMM + late("karl", "Brand Manager", "Notes / Brand Manager"));
  no(karlLater, karlLater.replace("stage: approved", "stage: queued"), "klaus", /sign the move/);
  no(HEAD + post("lizzy-gate", COPY), HEAD + post("copy", COPY), "elizabeth", /sign the move/);
});

test("section boundaries: blank lines at a boundary are not a change; foreign signatures are", () => {
  // (a) last post, no blank line after its header: the copywriter's new section adds one, the lead stays the same.
  const bare = HEAD + post("copy", "").trimEnd();
  ok(bare, `${bare}\n\n${COPY}`, "clara");
  // (b) a section appended at file end, after a last section without a trailing newline, is a new section.
  const last = HEAD + post("scheduled", COPY + SMM).trimEnd();
  ok(last, `${last}\n\n${KARL_OK}`, "karl");
  ok(HEAD + post("scheduled", COPY + SMM), HEAD + post("scheduled", COPY + SMM + "\n\n" + KARL_OK), "karl");
  // (c) a writer may not leave another persona's signature in a section, not even before its own.
  const karl = HEAD + post("brand-review", COPY + SMM + KARL_OK);
  const forged = KARL_OK.trimEnd() + "\n" + sig("clara", "Copywriter", "S1 copy") + "\n" + sig("karl", "Brand Manager", "S5 brand", "approved") + "\n";
  no(karl, HEAD + post("brand-review", COPY + SMM + forged), "karl", /signature says clara/);
  no(karl, HEAD + post("brand-review", COPY + SMM + KARL_OK.replace("On brand.", "On brand, says Clara.") + sig("clara", "Copywriter", "S1 copy") + "\n"), "clara", /clara may not write Post 01 \/ Notes \/ Brand Manager/);
});

test("the hook takes the writer from a sub-agent's agent_type and denies untyped sub-agents", () => {
  const root = mkdtempSync(join(tmpdir(), "band-"));
  for (const id of ["clara", "elizabeth"]) {
    mkdirSync(join(root, ".agents/personas", id), { recursive: true });
    writeFileSync(join(root, ".agents/personas", id, "identity.md"), "---\nname: x\n---\n");
  }
  const dir = join(root, "VAULT/3-Agency/LinkedIn/ExampleBrand/3-Content/2026-11");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "2026-11-content.md");
  writeFileSync(file, HEAD + post("copy", ""));
  const session = `band-${randomUUID()}`;
  writeState(session, { persona: "elizabeth", mode: "agency" });
  const write = (extra: Record<string, string>) => {
    const out = handle(root, { hook_event_name: "PreToolUse", session_id: session, tool_name: "Write", tool_input: { file_path: file, content: HEAD + post("copy", COPY) }, cwd: root, ...extra });
    return out.kind === "verdict" && out.verdict.allow;
  };
  assert.equal(write({ agent_id: "a1", agent_type: "clara" }), true);
  assert.equal(write({ agent_id: "a2", agent_type: "general-purpose" }), false);
  assert.equal(write({}), false, "the main session is Lizzy, who may not write Copy");
});
