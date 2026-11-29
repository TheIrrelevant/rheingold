#!/bin/sh
# ---metadata---
# @file install.sh
# @description Registers Warhammer 40k Pings globally in every agent host found (Claude Code, Codex, Cursor, Pi). Each host calls the rheingold hook entry `hook.ts pings <host>`, which plays ping.sh. Backups: <config>.w40k-backup. Fetches the default pack when none is active.
# @depends ../../mcp/rheingold/src/hook.ts, pi-extension.ts, fetch-pack.sh, python3
# Usage: ./install.sh              add (or refresh) the hooks in every host found
#        ./install.sh --uninstall  remove only ours
set -e
dir=$(cd "$(dirname "$0")" && pwd)
hook=$(cd "$dir/../../mcp/rheingold/src" && pwd)/hook.ts
# RHEINGOLD_NODE (e.g. a stable symlink, so a node upgrade keeps hooks working), else the node on PATH.
node="${RHEINGOLD_NODE:-$(command -v node)}"
chmod +x "$dir/ping.sh" "$dir/fetch-pack.sh"
if [ "${1:-}" != "--uninstall" ] && [ ! -f "${RHEINGOLD_PINGS_HOME:-$HOME/.rheingold/pings}/pack" ]; then
  "$dir/fetch-pack.sh"
fi

python3 - "$node" "$hook" "${1:-}" <<'PY'
import json, os, shutil, sys
node, hook, mode = sys.argv[1], sys.argv[2], sys.argv[3]
home = os.path.expanduser("~")
marker = " pings "
cmd = lambda host: f'"{node}" --experimental-strip-types "{hook}" pings {host}'

def load(path, empty):
    if os.path.exists(path):
        shutil.copy(path, path + ".w40k-backup")
        return json.load(open(path))
    return empty

def strip(hooks, key):
    # Drop our entries (old direct ping.sh ones too), keep everything else.
    ours = lambda c: (marker in c and "hook.ts" in c) or "warhammer-40k-pings/ping.sh" in c
    for ev in list(hooks):
        if key == "cursor":
            hooks[ev] = [h for h in hooks[ev] if not ours(h.get("command", ""))]
        else:
            hooks[ev] = [g for g in hooks[ev] if not any(ours(h.get("command", "")) for h in g.get("hooks", []))]
        if not hooks[ev]:
            del hooks[ev]

def claude_like(path, host, events):
    s = load(path, {})
    hooks = s.setdefault("hooks", {})
    strip(hooks, host)
    if mode != "--uninstall":
        for ev, matcher in events:
            g = {"hooks": [{"type": "command", "command": cmd(host), "timeout": 3}]}
            hooks.setdefault(ev, []).append({"matcher": matcher, **g} if matcher else g)
    if not hooks:
        s.pop("hooks", None)
    json.dump(s, open(path, "w"), indent=2)
    print(f"{host}: {'removed' if mode == '--uninstall' else 'installed'} ({path})")

claude_like(f"{home}/.claude/settings.json", "claude", [
    ("SessionStart", None), ("UserPromptSubmit", None), ("Stop", None),
    ("Notification", "permission_prompt"), ("PreCompact", None), ("SessionEnd", None)])

if os.path.isdir(f"{home}/.codex"):
    claude_like(f"{home}/.codex/hooks.json", "codex", [
        ("SessionStart", None), ("UserPromptSubmit", None), ("Stop", None),
        ("PermissionRequest", None), ("PreCompact", None), ("SessionEnd", None)])

if os.path.isdir(f"{home}/.cursor"):
    path = f"{home}/.cursor/hooks.json"
    s = load(path, {"version": 1, "hooks": {}})
    hooks = s.setdefault("hooks", {})
    strip(hooks, "cursor")
    if mode != "--uninstall":
        for ev in ["sessionStart", "beforeSubmitPrompt", "stop", "preCompact", "sessionEnd"]:
            hooks.setdefault(ev, []).append({"command": cmd("cursor")})
    json.dump(s, open(path, "w"), indent=2)
    print(f"cursor: {'removed' if mode == '--uninstall' else 'installed'} ({path})")
PY

# Pi: a global extension file (Pi has no hook config).
pidir="$HOME/.pi/agent/extensions"
if [ -d "$HOME/.pi/agent" ]; then
  if [ "${1:-}" = "--uninstall" ]; then
    rm -f "$pidir/warhammer-40k-pings.ts"; echo "pi: removed ($pidir/warhammer-40k-pings.ts)"
  else
    mkdir -p "$pidir"
    sed -e "s#__NODE__#$node#" -e "s#__HOOK__#$hook#" "$dir/pi-extension.ts" > "$pidir/warhammer-40k-pings.ts"
    echo "pi: installed ($pidir/warhammer-40k-pings.ts)"
  fi
fi
