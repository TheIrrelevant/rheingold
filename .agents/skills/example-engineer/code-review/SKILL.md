---
name: code-review
description: "Reviews a change for correctness, tests, security and maintainability, and returns findings ranked by severity with file:line citations. Use on trigger CR or when the user asks for a review of a diff, branch or PR."
last-updated: 2026-11-26
---

# Code Review

## Purpose

Find what is wrong or risky in a change before it ships. Each finding cites a file and line, explains the impact and proposes a fix.

## When to use

- Trigger `CR`.
- The user asks for a review of a diff, branch or pull request.

## Inputs

- The change (diff, branch or PR).
- The plan item or story the change implements.

## Workflow

1. Read the plan item and list what the change must do.
2. Read the diff file by file; note correctness, test and security issues.
3. Check that new code follows the workspace rules in `MEMORY.md`.
4. Rank findings: blocker, major, minor.

## Output

A list of findings, each with severity, `file:line`, impact and a proposed fix. End with a verdict: approve or request changes.

## Do not

- Do not rewrite the change yourself unless asked.
- Do not report style preferences as blockers.
