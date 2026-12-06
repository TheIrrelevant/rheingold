---
type: contract
description: Vendored copy of the state contract v1 fixtures written by the rheingold touchbar feature; the app's decoder tests read them and scripts/check.sh diffs them against the rheingold originals when the workspace is present.
last-updated: 2026-12-05
last-model: example-engineer(claude-opus-5-5)
last-change: create (slice 1d)
---

# State contract v1 fixtures

Source of truth: `.agents/mcp/rheingold/src/features/touchbar/fixtures/v1/` in the workspace workspace (ADR 0015 there, ADR 0002 here). Do not edit these copies; change the rheingold fixtures and copy them over. `scripts/check.sh` fails when they differ.
