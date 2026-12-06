---
type: adr
description: The Control Strip R is the Warbler R outline extracted once into vector path data (one JSON resource); no font file ships; licence scope and repo visibility are the user's decision.
status: approved
date: 2026-12-05
owner: example-architect
last-updated: 2026-12-05
last-model: claude-opus-5-5 (example-architect)
last-change: approved by the user 2026-12-05 ("approve architecture"); moved to GITHUB/TouchbarRheingold
---

# 0005. Warbler R as an embedded vector path

## Context

the user wants a plain white R in the Kraftreich face Warbler (as in the logo) as the tray icon. The font files in the private brand guideline folder are under a Testing licence. Its own lines:

- "1 desktop workstation, for testing purposes only" and "0 apps or e-books, for testing purposes only".
- "you must use the font only for internal testing purposes. You must upgrade to a full and appropriate license before delivering or publishing any such use of the font."
- "You are allowed to convert text set in the font into outlined vectors, and to modify those vectors."
- Permitted desktop uses include "logos".

So outlines are allowed, shipping the font in an app is not, and publishing is not covered by the Testing licence. This ADR does not declare the use compliant; it keeps the risk in one replaceable file.

## Options

1. **Bundle the font and draw text** - simplest drawing; clearly outside the licence (font file in an app).
2. **PNG / PDF image of the R** - no font file; raster scaling on the 30 pt Touch Bar, still a derived asset.
3. **Outline extracted once into vector path data in one data file** - crisp at any size, no font file, one file to replace or regenerate.

## Decision

the user 2026-12-05: the repo is private and Kraftreich-licensed (no modification or commercial licence granted), so `Resources/r-glyph.json` is committed. A public package (rheingold MCP, later) ships without it and uses the system-R fallback.

Option 3 (recommendation; the user's stated decision is "embedded vector path", the open part is only where the data lives). Dev-only `scripts/extract-glyph.swift` reads the local Warbler file with CoreText (`CTFontCreatePathForGlyph`) and writes the R outline as move / line / curve data to `Resources/r-glyph.json`. `bundle.sh` copies it into the app bundle when present; Core's `GlyphPath.decode` reads it and `RTrayView` fills it white. If the file is absent (clean clone), `RTrayView` (UI target, where AppKit fonts are allowed) draws a system-serif R. Which Warbler cut (Display, Banner, Deck, Text; weight) matches the logo R is chosen by Lion / the user in 1c. Until the user decides on licence scope the JSON is **gitignored**, so a shared or public repo never contains Warbler-derived data; if the user chooses a private repo or upgrades the licence, the JSON is committed instead (one `.gitignore` line).

## Consequences

- One data file to delete or regenerate if the licence is upgraded or the cut changes; no Swift source depends on its presence, so a clean clone always builds.
- A clean clone shows the fallback R until `extract-glyph.swift` runs on the user's machine.
- Open for the user: (a) repo private or public; (b) commit the generated outline (only reasonable with a private repo or an upgraded licence); (c) whether a licence upgrade is wanted for the brand anyway.

## Over-engineering check

One script, one data file, one fallback; no font pipeline.
