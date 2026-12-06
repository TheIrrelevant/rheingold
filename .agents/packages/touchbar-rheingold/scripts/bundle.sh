#!/bin/sh
# ---metadata---
# @file scripts/bundle.sh
# @description Builds the release binary with SwiftPM and assembles build/Touchbar Rheingold.app (Info.plist, optional r-glyph.json), ad-hoc signed.
# @layer entry
# @depends Package.swift, Resources/Info.plist, adr/0004-build-tool-swiftpm.md
# last-updated: 2026-12-05
# last-model: example-engineer(claude-opus-5-5)
# last-change: copies mascots.json (slice 1e)
# ---metadata---
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"

swift build -c release --product TouchbarRheingold
bin=$(swift build -c release --show-bin-path)/TouchbarRheingold

app="$root/build/Touchbar Rheingold.app"
# A running copy quits itself before its bundle is replaced (ADR 0007, no kill). Only copies that
# write the pid file understand --quit; an older binary would start a full app instead.
pidfile="${RHEINGOLD_TOUCHBAR_DIR:-$HOME/.rheingold/touchbar}/app.pid"
if [ -f "$pidfile" ] && [ -x "$app/Contents/MacOS/TouchbarRheingold" ]; then
  "$app/Contents/MacOS/TouchbarRheingold" --quit || true
  sleep 1
fi
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp "$bin" "$app/Contents/MacOS/TouchbarRheingold"
cp Resources/Info.plist "$app/Contents/Info.plist"
[ -f Resources/r-glyph.json ] && cp Resources/r-glyph.json "$app/Contents/Resources/"
[ -f Resources/mascots.json ] && cp Resources/mascots.json "$app/Contents/Resources/"

# Desktop files can carry Finder / iCloud extended attributes that codesign refuses.
xattr -cr "$app"
codesign --force --sign - "$app"
echo "built: $app"
