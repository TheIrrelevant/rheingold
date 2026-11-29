---
type: reference
description: The content band of agency mode: one monthly content file per brand, stages and their owners, section ownership, signature blocks, and the enforced human approval gate.
@depends: .agents/mcp/rheingold/src/features/content-band/rules.ts, .agents/mcp/rheingold/src/features/content-band/logic/band.ts, .agents/mcp/rheingold/src/features/content-band/logic/parse.ts, .agents/mcp/rheingold/src/features/content-band/logic/approval.ts, .agents/mcp/rheingold/src/features/content-band/logic/shell.ts
last-updated: 2026-11-26
---

# Content band

The content band is how agency mode produces social media posts. The rules below are enforced by the `content-band` hook rule (`src/features/content-band/`: `rules.ts`, `logic/band.ts`, `logic/shell.ts`, `logic/approval.ts`), not by convention.

## The file

One file per brand and month:

```
<agency>/<platform>/<brand>/content/<YYYY-MM>/<YYYY-MM>.md
```

The folder names and the file name are configured in `rheingold.config.json` (layout keys `agency`, `brand.content` and `contentFile`); the path above uses the defaults.

Next to it: `todo.md` (assets waiting for the user's approval) and `assets/`.

- The head (front matter, title, intro) is written only by the agency lead (`elizabeth`).
- Each post is a block `## Post NN (<date>, <Day> <HH:MM>, <format>) . stage: <stage>`.
- Sections inside a post: `### Copy`, `### Assets`, `### Notes / <Role>`.
- Shell commands may only read content files. Writes go through Edit or Write so the band check can run.

## Section owners

| Section | Owner role | Persona id |
|---|---|---|
| `### Copy` | copywriter | clara |
| `### Assets`, embedded assets | asset owners | lion, nyx, richard, ando, elizabeth |
| `### Notes / Social Media Manager` | social media manager | klaus |
| `### Notes / Brand Manager` | brand manager | karl |
| `### Notes / Lizzy` | agency lead | elizabeth |

The persona ids are mapped to roles by the `band` key of `rheingold.config.json`. The writer is known from the Claude sub-agent type (`subagent_type` = persona id) or the session persona; an unknown writer is denied.

## Signatures

Every changed section ends with a new fenced block:

````
```signature
persona: clara
role: Copywriter
model: <model id>
stage: S1 copy
verdict: approved        # only where a verdict applies
date: 2026-11-03 14:00
```
````

- Earlier signature blocks are append-only.
- A new signature must name the writer; nobody signs for someone else.
- `persona`, `role`, `model`, `stage` and `date` are required.

## Stages

```
copy > assets > assembled > scheduled > brand-review > lizzy-gate > master > approved > queued > published
```

| Move | Who may make it | Extra condition |
|---|---|---|
| copy -> assets, assets -> assembled, scheduled -> brand-review, lizzy-gate -> master | elizabeth | master needs her signature with `verdict: approved` |
| assembled -> scheduled | klaus | |
| brand-review -> lizzy-gate (or back to copy / assets) | karl | lizzy-gate needs his signature with `verdict: approved` |
| master -> approved | elizabeth | the user's own `approve <post-id>` message in this turn |
| approved -> queued -> published | klaus | publishing only with the user's explicit go |

Only elizabeth may send a post back to an earlier stage. Every move needs the mover's signature in the post, at least as new as anyone else's (sign the note first, then move the header).

## The human approval gate

Moving a post from `master` to `approved` is open only when the user's own prompt contains `approve <post-id>`, for example `approve P03 P04` or `approve post 3, 4`.

- It opens exactly the named posts, for that turn only. The next prompt closes it again.
- It is read from the user prompt hook, never from agent output, so no agent can approve its own work.
- A spawned child can never open it.
- Without it the hook denies the move with: `approved needs the user's own message "approve <id>" in this turn`.
