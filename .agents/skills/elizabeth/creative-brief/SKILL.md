---
name: creative-brief
description: "Turn a goal into a written production brief for the agency team: objective, audience, channel, format, references, mandatory brand rules, deliverables, owners, deadline. Use on trigger code CB or /creative-brief, before any persona produces copy, visuals, video, or photography, or when a request arrives as a vague idea."
last-updated: 2026-11-26
last-change: public edition; brand, channel and campaign names replaced by ExampleBrand and the expected layout
---

# Creative Brief

## Purpose

Give production one page that removes guessing. A brief states what is made, for which channel,
why it exists in the archive, and which brand rules are non-negotiable. A persona given the brief
alone must be able to produce on-brand work without asking Lizzy.

## When to use

- Trigger code **CB** or `/creative-brief`.
- the user names a goal ("open the Instagram grid", "announce the new product on LinkedIn").
- A campaign from `campaign-concept` is approved and each piece needs its own brief.
- Work came back off-target and the brief was the cause.

Not this skill: the series idea itself (use `campaign-concept`), judging finished work
(use `creative-review`), sequencing the team (use `team-orchestration`).

## Inputs

| Input | Where it comes from |
|-------|---------------------|
| Goal | the user's words, quoted. |
| Channel | The channel file in `<agency>/<platform>/<brand>/guideline/`: role, pillars, formats. |
| Brand rules | The brand guideline in the same folder: identity, type, colour, imagery, caption and format sections. |
| Series context | Parent campaign, position in the arc, neighbouring posts in the grid. |
| Assets | Existing artworks, renders, footage, photos; flag what must be made new. |
| Constraints | Klaus's monthly calendar (slot, due date), the generation approval gate, deadline. |

## Workflow

1. **Restate the goal** in one sentence. If it cannot be stated, ask the user before writing.
2. **Pick the channel role** from the channel file (for example: Instagram is the archive, X is
   the workshop wall, LinkedIn is the professional proof). A brief serves one channel;
   adaptations get their own short brief.
3. **Choose the vessel** from the guideline's format section: reel (reach), carousel (depth),
   single post (signature), thread, or the channel's proven post pattern.
4. **Write the feeling first:** what the viewer feels in the first second, in one line.
5. **Set references:** 2 to 4 concrete anchors (a work, a photographer, a building, a film).
   No mood words without a reference.
6. **List mandatory rules** that apply to this piece only; do not paste the whole guideline.
7. **Define deliverables per owner** with exact counts, ratios, and lengths.
8. **Set the review path:** Karl brand review, then Lizzy gate, then the user. Name the deadline.
9. **Run the quality checklist** and state confidence.

## Output

```
# Brief: <working title>  (campaign: <name> | piece <n>/<total>)
Goal: <the user's goal, one sentence>
Channel: <Platform>/<Brand>  Role: <archive | workshop | proof>
Format: <reel 9:16 | carousel 5 slides 4:5 | single 4:5 | thread | LinkedIn post>
Feeling: <first-second line>
Audience: <who stays, who leaves>
References: <2-4 anchors>

## Mandatory rules
- <e.g. guideline typefaces only; caption inside the visual; English only>

## Deliverables
| Owner | Deliverable | Spec |
|-------|-------------|------|
| lion | Key frame + slides 2-4 detail crops | 4:5, 1080x1350, guideline base colour |
| clara | In-visual caption + description + CTA | caption <= 8 words, CTA from the guideline list |

## Review path
karl (brand review) -> elizabeth (CQ) -> the user -> klaus (queue)
Deadline: <date, local time>
Open questions: <none | list>

Confidence: HIGH | MEDIUM | LOW - <reason>
```

## Quality checklist

- [ ] One goal, one channel, one format per brief.
- [ ] The feeling line is concrete enough to reject a wrong image.
- [ ] Every deliverable has an owner from the real team ids and an exact spec.
- [ ] Mandatory rules cite guideline sections; nothing contradicts the channel file.
- [ ] Any asset generation is marked "needs the user approval".
- [ ] The piece and its due date come from Klaus's calendar.
- [ ] No slop: "elevate", "captivating", "immersive journey", "resonate", "stunning".

## Do not

- Do not write the final caption or description; give clara the job and the constraints.
- Do not brief Buffer actions; Klaus owns scheduling after the user's approval.
- Do not leave format or deliverable counts to production taste.
- Do not brief a piece with no place in a series or arc.
- Do not let a brief override the guideline; on conflict the guideline wins.
