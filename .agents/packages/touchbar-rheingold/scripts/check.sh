#!/bin/sh
# ---metadata---
# @file scripts/check.sh
# @description Architecture and hygiene gate: 200-line limit, metadata header in the first 20 lines, per-target import allowlist, private API only in PrivateTouchBar.swift, contract fixtures equal to the rheingold originals.
# @layer entry
# @depends ARCHITECTURE.md section 14
# last-updated: 2026-12-06
# last-model: example-engineer(claude-opus-5-5)
# last-change: fixture origin found by walking up to the workspace (slice 1f.2, ADR 0009)
# ---metadata---
set -u

root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
fail=0
err() { echo "check: $*"; fail=1; }

files=$(find Sources Tests scripts -type f \( -name '*.swift' -o -name '*.sh' \))
for f in $files Package.swift; do
  n=$(wc -l < "$f" | tr -d ' ')
  [ "$n" -gt 200 ] && err "$f has $n lines (max 200)"
  head -20 "$f" | grep -q -- '---metadata---' || err "$f has no metadata header in the first 20 lines"
done

# Import allowlist per layer target (on macOS any target could import AppKit).
allowed() {
  case "$1" in
    TouchbarCore) echo "Foundation" ;;
    TouchbarData) echo "Foundation SQLite3 TouchbarCore" ;;
    TouchbarUI) echo "AppKit QuartzCore Foundation TouchbarCore" ;;
    TouchbarPlatform) echo "AppKit Foundation ObjectiveC ServiceManagement" ;;
    *) echo "*" ;;
  esac
}
for dir in Sources/*/; do
  target=$(basename "$dir")
  ok=$(allowed "$target")
  [ "$ok" = "*" ] && continue
  grep -rhoE '^import [A-Za-z0-9]+' "$dir" | sort -u | while read -r _ mod; do
    case " $ok " in *" $mod "*) ;; *) echo "check: $target imports $mod (not allowed)"; echo x > "$root/.check-fail" ;; esac
  done
done
[ -f .check-fail ] && { fail=1; rm -f .check-fail; }

# Private API lives in one adapter only.
hits=$(grep -rlE 'dlopen|dlsym|NSSelectorFromString|DFR[A-Z]' Sources | grep -v 'TouchbarPlatform/PrivateTouchBar.swift' || true)
[ -n "$hits" ] && err "private API outside PrivateTouchBar.swift: $hits"

# Contract fixtures: the vendored copy must equal the rheingold originals when the workspace is present.
# Walk up to the workspace that holds the rheingold MCP (the package lives at .agents/packages/touchbar-rheingold).
ws="$root"
while [ "$ws" != "/" ] && [ ! -d "$ws/.agents/mcp/rheingold" ]; do ws=$(dirname "$ws"); done
origin="$ws/.agents/mcp/rheingold/src/features/touchbar/fixtures/v1"
if [ -d "$ws/.agents/mcp/rheingold" ] && [ ! -d "$origin" ]; then err "rheingold found at $ws but its touchbar fixtures are missing"; fi
if [ -d "$origin" ]; then
  diff -r "$origin" contract/v1/fixtures > /dev/null || err "contract/v1/fixtures differ from $origin (copy them over)"
fi

[ "$fail" -eq 0 ] && echo "check: ok"
exit "$fail"
