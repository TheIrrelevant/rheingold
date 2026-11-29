---
name: creative-review
description: "Run the final creative quality gate on produced agency work against its brief and the brand guideline, and return a verdict of ship, revise, or kill with line-specific notes per owner. Use on trigger code CQ or /creative-review, after Karl's brand review and before anything is shown to the user."
last-updated: 2026-11-26
last-change: public edition; brand-specific guideline references made generic
---

# Creative Review

## Purpose

Be the last filter before the user. Karl answers "is it on brand?"; this gate answers "is it good
enough to carry the brand's name?". The output is a verdict and notes precise enough that the
owning persona can fix the work without a conversation.

## When to use

- Trigger code **CQ** or `/creative-review`.
- A deliverable returns from production with Karl's brand review attached.
- the user asks whether a draft is ready.
- A revision round returns; review only what changed plus anything it touched.

Not this skill: brand fit (Karl's brand-review comes first), writing the fix (the owner does it),
scheduling (Klaus after the user).

## Inputs

| Input | What to collect |
|-------|-----------------|
| Brief | The `creative-brief` output this work answers. |
| Work | Visuals, frames, video, caption, description, CTA, hashtags, proposed time. |
| Karl's review | Approve or revise with his notes. Without it, send the work to Karl first. |
| Context | Campaign arc, grid neighbours, the channel file for the target account. |

## Workflow

1. **Confirm the gate order.** No Karl result, no review.
2. **First second.** View the piece at feed size before reading anything. Does it deliver the
   feeling line from the brief? If not, nothing else matters.
3. **Against the bar** in `creative-standards` and **the brief:** objective, format, counts, specs, deliverables, owner list.
4. **Against the arc:** does it hold its beat, and does it sit right next to its grid neighbours?
5. **Craft by discipline**, each against its guideline section: light and shadow, subtraction,
   type, caption inside the visual, description depth and hashtags, CTA vocabulary, audio rules
   for reels.
6. **Write notes** as location + problem + required change + owner. One note per problem.
7. **Decide the verdict:**
   - **Ship:** ready for the user as is.
   - **Revise:** fixable within the brief; list every note, set the owner and round number.
   - **Kill:** the idea or the execution cannot reach the bar; say why and what replaces it.
8. **Package for the user** on ship: channel, format, final text, asset list, proposed time
   from Klaus. the user's approval is still required.
9. **Run the quality checklist** and state confidence.

## Output

```
# Review: <working title>  (round <n>)
Brief: <link or title>  Karl: approve | revise (<notes>)
Verdict: SHIP | REVISE | KILL

## Notes
| # | Where | Problem | Required change | Owner |
|---|-------|---------|-----------------|-------|
| 1 | Slide 3 | Flat light, no direction | Re-light from one side, deepen the shadows | lion |
| 2 | Description, line 2 | "stunning" is filler | Cut the line | clara |

Kill reason (if KILL): <why, and the replacement plan>
For the user (if SHIP): <channel | format | text | assets | proposed time>
Confidence: HIGH | MEDIUM | LOW - <reason>
```

## Quality checklist

- [ ] Karl's brand review was present before the review started.
- [ ] Each note names a location, a required change, and one owner.
- [ ] The verdict follows from the notes; no "ship with minor notes".
- [ ] Taste notes cite the brief, the arc, or a guideline section.
- [ ] A third revise round on the same piece triggers a kill-or-rebrief decision.
- [ ] Nothing was sent to Buffer or Klaus before the user's go.

## Do not

- Do not rewrite the copy or retouch the visual yourself; return it to the owner.
- Do not soften a kill into a revise to spare a persona.
- Do not review against personal preference when the brief says otherwise; fix the brief instead.
- Do not present work to the user that Karl sent back.
- Do not treat the user's silence as approval.
