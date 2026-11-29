---
name: example-tool-use
description: "How to use the example-tool MCP server. Owner persona: example-designer. Any other persona loads this skill before calling an example-tool tool. Use whenever a task needs example-tool."
owner persona: example-designer
last-updated: 2026-11-26
---

# Example tool: use

## Owner

`example-designer` owns this tool: its `identity.md` lists the tool as its own, and it is the persona that normally calls it. Any other persona reads this skill first and follows it.

## Before calling

1. Check that the example-tool server is connected (it is declared in the host's MCP config).
2. Read the task's plan item; the tool is used only for that item.

## Rules

- Read and preview tools may run without asking.
- Anything that leaves the machine (publishing, sending, paid generation) is never called by an agent; the user does it, or gives an explicit go per item.
- Record what was produced and where in the task's notes.

## Do not

- Do not call the tool from a spawned child running a free model.
- Do not change the tool's settings or credentials.
