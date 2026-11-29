---
type: adr
description: Plan item 12f - a general generation gate (every asset-generating tool needs "go generate" in the user's own prompt, that turn only), the user's approval of content-band posts (master -> approved only for the posts the user names), and ComfyUI as a plugin. layout.ts from the public copy is already in (kernel/layout.ts).
status: accepted (the user 2026-11-29)
date: 2026-11-29
approved-by: the user
owner: example-engineer
---

# 0014. Generation gate, band approval and the ComfyUI plugin

## Context

Plan item 12f brings four parts of the public copy (`GITHUB/Rheingold`) into the workspace MCP. `layout.ts` is already in (`kernel/layout.ts` and Config since the pilot). Three remain:

- **Generation.** "No Krea generation without the user's go" is only a preference today; nothing enforces it. Krea, Blender and ComfyUI tools spend credits or GPU time. the user (2026-11-29): every generation tool asks the user first, as one general hook.
- **Band approval.** The content band lets the lead (Lizzy) move a post from `master` to `approved` alone, with no step that requires the user's own approval. The public copy gates that move on the user's prompt.
- **ComfyUI.** The public copy has a ComfyUI connector (`packages/comfy`, `comfy-tools.ts`, skill `comfy/use`). ComfyUI runs on a separate GPU machine; address and token come later.

## Decision

1. **`generate` feature, one hook rule `generate-gate`** (after `arch` in `HOOK_RULES`).
   - Generation tools are one list of name patterns in the feature: Krea `generate_*`, `enhance_*`, `remove_background`, `swap_video`, `ad_studio_generate_ad`, `drama_studio_shoot_units`; Blender `generate_*`; `comfy_generate`. MCP tool names are matched by server and tool, whatever the host prefix. Adding a tool is one line.
   - The user's own prompt (`PromptEvent.prompt`, never hand-backs) containing "go generate" opens every listed tool for that turn. Every other prompt closes it. Children never open it.
   - Session key `generateApproved`, owner `generate`.
   - A listed tool outside an open turn is denied with: ask the user with what will be generated, the model and the cost.
2. **Band approval in `content-band`.**
   - The prompt "approve P03 P04" (also "approve post 3, 4") opens the `master -> approved` move for exactly those posts, that turn only.
   - Session key `approvedPosts`, owner `content-band`.
   - The move rule then needs both the lead's role and the user's approval of that post id.
   - **Behaviour change:** Lizzy can no longer approve for the user.
3. **`comfy` plugin.**
   - The package is copied to `.agents/packages/comfy` as Profile C. Its adapters are the config, HTTP client, job log, templates, submit and mock server; only the history parser is business.
   - Its tools are one tool group in `features/comfy` (`comfy_status`, `comfy_templates`, `comfy_generate`, `comfy_job`, `comfy_cancel`), with only `external.ts` importing the package. Only the owner personas generate.
   - `RHEINGOLD_COMFY_URL` and `RHEINGOLD_COMFY_TOKEN` (the package's names) come only from env and are empty until the user sets them. `comfy_status` then reports "not configured".
   - Tests run against the package's mock ComfyUI server.
   - The skill `comfy/use` is copied; it goes on the `.mcp.json` lists only if it needs a server entry (it does not: the tools live in rheingold).

## Options considered

- Generation approval per job label ("generate p03-hero"): stricter, but every tool would need a label. the user chose "go generate" per turn.
- Generation gate per tool family (Krea only): the user asked for one general hook.

## Consequences

- No credits or GPU time are spent without the user's words in that turn; agents cannot approve for the user.
- Posts reach `approved` only with the user's own approval.
- ComfyUI works as soon as the env values are set; until then the tools answer and nothing breaks.
- Two more hook rule ids (`generate-gate`; band approval runs inside `content-band`), one more tool group, and two more session keys in the owner table.

## Over-engineering check

Earned: each part replaces a written-only rule or an open gap, reuses the per-turn pattern of `profile unlock` and `approve architecture`, and comfy is a plugin that one line removes.
