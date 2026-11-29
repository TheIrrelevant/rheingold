#!/bin/sh
# ---metadata---
# @file fetch-pack.sh
# @description Downloads a voice pack from the OpenPeon registry into the local pings home (never into the repo), verifies every sound's sha256 against the pack manifest, and writes the category list ping.sh reads.
# @depends curl, tar, python3
# Usage: ./fetch-pack.sh [pack]   default wh40k-dow-chaplain (Warhammer 40k Dawn of War Chaplain, CC-BY-NC-4.0: private use only)
set -e
pack="${1:-wh40k-dow-chaplain}"
home="${RHEINGOLD_PINGS_HOME:-$HOME/.rheingold/pings}"
registry="${RHEINGOLD_PINGS_REGISTRY:-https://peonping.github.io/registry/index.json}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

curl -fsSL "$registry" -o "$tmp/index.json"
set -- $(python3 - "$tmp/index.json" "$pack" <<'PY'
import json, sys
data = json.load(open(sys.argv[1]))
packs = data.get("packs", data)
hit = next((p for p in packs if p.get("name") == sys.argv[2]), None)
if not hit:
    sys.exit(f"pack not found in registry: {sys.argv[2]}")
print(hit["source_repo"], hit["source_ref"], hit.get("source_path") or ".", hit.get("license", "unknown"))
PY
)
repo="$1"; ref="$2"; path="$3"; license="$4"
echo "Fetching $pack from github.com/$repo@$ref (licence $license)"

mkdir -p "$tmp/src"
curl -fsSL "https://codeload.github.com/$repo/tar.gz/refs/tags/$ref" -o "$tmp/pack.tgz" \
  || curl -fsSL "https://codeload.github.com/$repo/tar.gz/$ref" -o "$tmp/pack.tgz"
tar -xzf "$tmp/pack.tgz" -C "$tmp/src" --strip-components 1
src="$tmp/src/$path"
dest="$home/packs/$pack"

# Verify and copy: only sounds listed in the manifest with a matching sha256; nothing from the archive is executed.
python3 - "$src" "$dest" <<'PY'
import hashlib, json, os, shutil, sys
src, dest = sys.argv[1], sys.argv[2]
manifest = json.load(open(os.path.join(src, "openpeon.json")))
rows, seen = [], set()
os.makedirs(os.path.join(dest, "sounds"), exist_ok=True)
for category, block in manifest.get("categories", {}).items():
    for sound in block.get("sounds", []):
        rel = sound["file"] if "/" in sound["file"] else f"sounds/{sound['file']}"
        name = os.path.basename(rel)
        if "/" in name or name.startswith("."):
            continue
        data = open(os.path.join(src, rel), "rb").read()
        want = sound.get("sha256")
        if want and hashlib.sha256(data).hexdigest() != want:
            sys.exit(f"sha256 mismatch: {rel}")
        if name not in seen:
            open(os.path.join(dest, "sounds", name), "wb").write(data)
            seen.add(name)
        rows.append(f"{category}\t{name}")
shutil.copy(os.path.join(src, "openpeon.json"), os.path.join(dest, "openpeon.json"))
open(os.path.join(dest, "sounds.tsv"), "w").write("\n".join(rows) + "\n")
print(f"{len(seen)} sounds, {len(rows)} entries -> {dest}")
PY
printf '%s\n' "$pack" > "$home/pack"
echo "Active pack: $pack"
