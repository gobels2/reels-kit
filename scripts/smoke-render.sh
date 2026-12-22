#!/bin/bash
# The render part of scripts/smoke.ps1, which sets REELS_USE_WS and REELS_USE_CONFIG and reads out/probe.txt after it.
set -eo pipefail
source kit/env.sh
bash kit/new-reel.sh smoke --from examples/moves-demo
cd "$REELS_WS/$(date +%F)-smoke"
echo "rendering the demo film, this takes some minutes"
node export.mjs 30 out/moves-demo.mp4 2>out/ffmpeg.log >/dev/null || { tail -n 5 out/ffmpeg.log; exit 1; }
ffprobe -v error -select_streams v:0 -show_entries stream=width,height:format=duration -of default=nw=1 out/moves-demo.mp4 > out/probe.txt
