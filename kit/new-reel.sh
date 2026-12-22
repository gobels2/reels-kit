#!/bin/bash
# Make the folder of one reel in the workspace.
#   bash kit/new-reel.sh <slug> [--from <folder with film.js>] [--brand <brand folder>]
# Makes <workspace>/<yyyy-mm-dd>-<slug>/ with the engine's render scripts, the reel helpers and the brand,
# all copied in, so the reel stays as it was built when the kit changes later. Run it again to copy the
# scripts again: it keeps a film.js and a STORYBOARD.md that are already there.
set -e
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"
slug=${1:?slug, like my-first-reel}; shift
from=""; brand="$REELS_BRAND"
while [ $# -gt 0 ]; do case "$1" in
  --from) from=${2:?folder}; shift 2;;
  --brand) brand=${2:?folder}; shift 2;;
  *) echo "new-reel: unknown option $1" >&2; exit 1;;
esac; done
[ -f "$REELS_ENGINE/scripts/serve.mjs" ] || { echo "new-reel: install the engine first (scripts/install-engine)" >&2; exit 1; }
[ -f "$brand/brand.js" ] || { echo "new-reel: no brand.js in $brand" >&2; exit 1; }
[ -z "$from" ] || [ -f "$from/film.js" ] || { echo "new-reel: no film.js in $from" >&2; exit 1; }
mkdir -p "$REELS_WS"
[ -f "$REELS_WS/package.json" ] || echo '{ "name": "reels", "private": true, "type": "module", "dependencies": { "playwright-core": "1.63.0" } }' > "$REELS_WS/package.json"
[ -d "$REELS_WS/node_modules/playwright-core" ] || (cd "$REELS_WS" && npm install --no-audit --no-fund)
d="$REELS_WS/$(date +%F)-$slug"
mkdir -p "$d/brand" "$d/audio" "$d/out"
cp "$REELS_ENGINE"/scripts/{serve.mjs,frames.mjs,springs.js} "$REELS_KIT"/{export.mjs,reel.js,moves.js,probe.mjs,hook-check.mjs} "$d/"
cp -r "$REELS_ENGINE"/scripts/{music.mjs,music,sfx.mjs} "$d/audio/"      # a score imports ./music/plan.mjs
cp "$REELS_KIT/voice.py" "$d/audio/"                                      # the narrator, when the reel has one
cp -r "$brand"/. "$d/brand/"
[ -f "$d/film.html" ] || sed "s/<html lang=\"en\">/<html lang=\"$REELS_LANG\">/" "$REELS_KIT/film.html" > "$d/film.html"
if [ ! -f "$d/film.js" ]; then
  if [ -n "$from" ]; then cp "$from/film.js" "$d/"; [ -f "$from/STORYBOARD.md" ] && cp "$from/STORYBOARD.md" "$d/"; else cp "$REELS_KIT/film.js" "$d/"; fi
fi
[ -f "$d/STORYBOARD.md" ] || cp "$REELS_KIT/STORYBOARD.md" "$d/"      # the five parts, to fill in
echo "reel ready: $d"
