#!/bin/sh
# ---metadata---
# @file ping.sh
# @description Warhammer 40k Pings player: plays a random line of the active pack for one event category. Sound only, no UI, prints nothing.
# @depends fetch-pack.sh (fills the pings home), afplay (macOS)
# Usage: ping.sh <category>   (session.start, task.acknowledge, task.complete, input.required, resource.limit, session.end)
# Controls: ping.sh --toggle (mute / unmute), ping.sh --volume 0.3, ping.sh --status

home="${RHEINGOLD_PINGS_HOME:-$HOME/.rheingold/pings}"
mkdir -p "$home" 2>/dev/null

case "$1" in
  --toggle)
    if [ -f "$home/muted" ]; then rm -f "$home/muted"; echo "Warhammer 40k Pings: on"; else touch "$home/muted"; echo "Warhammer 40k Pings: muted"; fi
    exit 0 ;;
  --volume)
    printf '%s\n' "$2" > "$home/volume"; echo "Volume: $2"; exit 0 ;;
  --status)
    [ -f "$home/muted" ] && echo "muted" || echo "on"
    echo "pack: $(cat "$home/pack" 2>/dev/null || echo none)"
    echo "volume: $(cat "$home/volume" 2>/dev/null || echo 0.5)"; exit 0 ;;
esac

[ -t 0 ] || cat >/dev/null
category="$1"
[ -z "$category" ] && exit 0
[ -f "$home/muted" ] && exit 0
pack=$(cat "$home/pack" 2>/dev/null)
dir="$home/packs/$pack"
[ -n "$pack" ] && [ -f "$dir/sounds.tsv" ] || exit 0

# Debounce: one line per category within 3 seconds (Stop can fire several times in a row).
now=$(date +%s)
prev=$(cat "$home/at.$category" 2>/dev/null || echo 0)
[ $((now - prev)) -lt 3 ] && exit 0
echo "$now" > "$home/at.$category"

# A random line of this category, not the one played last time.
last=$(cat "$home/last" 2>/dev/null)
pick=$(awk -F'\t' -v c="$category" -v last="$last" -v seed="$$$now" '
  $1 == c { all[n++] = $2; if ($2 != last) fresh[m++] = $2 }
  END {
    srand(seed)
    if (m > 0) print fresh[int(rand() * m)]
    else if (n > 0) print all[int(rand() * n)]
  }' "$dir/sounds.tsv")
[ -z "$pick" ] && exit 0
echo "$pick" > "$home/last"

volume=$(cat "$home/volume" 2>/dev/null || echo 0.5)
nohup afplay -v "$volume" "$dir/sounds/$pick" >/dev/null 2>&1 &
exit 0
