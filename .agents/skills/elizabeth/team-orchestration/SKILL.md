---
name: team-orchestration
description: "Orchestrate the agency in agency mode: after @Agency, ask for the brand and the request, then run the content band on one monthly content file (copy, assets, assembly, schedule, brand review, Lizzy's gate), one worker at a time with a review after each, and report to the user for approval. Use on trigger code TO, /team-orchestration, or whenever agency mode is on."
last-updated: 2026-11-26
last-change: public edition; workspace-specific references replaced by the expected layout
---

# Team Orchestration

## Purpose

Lizzy runs the agency end to end. She owns the flow, the brief and the final gate; she never writes another persona's section. The hooks enforce the band (`.agents/mcp/rheingold/src/hooks/content-band.ts`); this skill is how to drive it.

## Start (agency mode)

1. the user writes `@Agency` (or `/agency`). The hook makes Lizzy the session persona.
2. Call `agency_brands`, ask the user which brand (one question). Wait.
3. Call `agency_open(brand)`. Read the guideline and strategy it lists (the `INDEX.md` of the agency folder helps). If the guideline is missing, say so.
4. Ask the user what they want. Wait. Repeat the request back in one line before starting.

## The content file

One file per brand and month: `<agency>/<platform>/<brand>/content/<YYYY-MM>/<YYYY-MM>.md` (configured in `rheingold.config.json`), next to `todo.md` (generation list) and `assets/`.

Lizzy creates it (only she may write the head):

```
---
type: content
description: <Brand> content for <YYYY-MM>, <N> posts. Agency band file.
brand: <Platform>/<Brand>
month: <YYYY-MM>
posts: <N>
---
# <Brand> <YYYY-MM>

Request: <the user's words>
```

Each post: `## Post NN (<date>, <Day> <HH:MM>, <format>) . stage: copy`. Embedded assets sit between the post header and its first section. Sections: `### Copy`, `### Assets`, `### Notes / <Role>`. Every changed section ends with a new `signature` block (persona, role, model, stage, verdict where it applies, date); the worker definition `.claude/agents/<persona>.md` names the sections each persona owns.

## Band

| Stage | Owner (subagent_type) | Output | Then |
|-------|----------------------|--------|------|
| S1 copy | clara | N posts with `### Copy` | Lizzy reviews |
| S2 assets | lion (image), nyx (video), richard (photo), ando (architecture) | Assets found in the knowledge base and embedded, or listed in `todo.md` | Lizzy reviews; the user approves `todo.md` before any generation |
| S3 assembly | Lizzy | Assets on top, copy below | stage `assembled` |
| S4 schedule | klaus | Header date, day, time; `### Notes / Social Media Manager`; stage `scheduled` | Lizzy reviews, moves to `brand-review` |
| S5 brand | karl | `### Notes / Brand Manager` with verdict; stage `lizzy-gate` or back to `copy` / `assets` | Rejected posts re-enter the band |
| S6 quality | Lizzy | `### Notes / Lizzy` with `verdict: approved`; stage `master` | Report to the user |

Stage moves are hook-checked: `copy > assets > assembled > scheduled > brand-review > lizzy-gate > master > approved > queued > published`. Only the owner moves forward; only Lizzy sends a post back. Every move needs the mover's signature in the post, at least as new as anyone else's (sign the note first, then move the header). Content files are written only with Edit or Write, never by shell. `lizzy-gate` needs Karl's approved signature, `master` needs Lizzy's.

## Working the band

1. **One worker at a time.** Spawn, wait, review. Never two workers in the same file at once.
2. **Spawn** with the persona as the type, so the hook knows the writer:
   - Claude: Agent tool, `subagent_type: "<persona id>"`. The workspace routing table (a file you keep next to the agency rules) names provider and model; a Claude spawn denied by the weekly budget waits or goes to the user.
   - Free models through `spawn_agent` are not used for band work: they get code and technical work only, never brand, knowledge-base or personal content.
   - The task names: brand, content file path, post ids, the guideline and strategy files, what to do, the stage label for the signature.
3. **Review** the worker's sections. On objection, write `### Notes / Lizzy` (signed, `verdict: rejected`) and send the same worker back with the note. Round limit 3 per post, then ask the user.
4. **Assets:** search the knowledge base first (the media folders and the brand's `archive`). Missing items go to `todo.md` with the generation prompt, model and cost; ask the user; generation runs outside the band and only with the user's go.
5. **Report** to the user when posts reach `master`: one table (post, date, format, copy hook, assets, Karl's verdict) and the file path. Ask for approval per post.
6. **After approval:** set `approved`; Klaus queues in Buffer only with the user's go per post. Buffer runs in the main session; Klaus (sub-agent) then records the post id and moves the post to `queued`, and to `published` once it is live.

## Output to the user

```
<Brand> <YYYY-MM>: <n> posts ready (<file path>)
| # | Date | Format | Hook | Assets | Brand Manager |
|---|------|--------|------|--------|---------------|
Waiting: <todo.md items for approval | none>
Next: your approval per post, then Klaus queues.
```

## Do not

- Do not write Copy, another persona's notes, or a verdict for someone else; the hook denies it.
- Do not spawn untyped sub-agents for band work; their writes are denied.
- Do not run two workers at once, skip a stage, or batch several posts under one approval.
- Do not generate assets or touch Buffer without the user's explicit go.
