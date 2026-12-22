# Source me from bash before any other script (on Windows: Git Bash):   source kit/env.sh
# 1. Reads the settings (kit/config.json, see kit/config.mjs) into REELS_* variables. It reads them again each time, so
#    source it again after a change. Do not set REELS_CONFIG or REELS_WS by hand: they are results. To use another
#    settings file or another workspace, first: export REELS_USE_CONFIG=<file> or export REELS_USE_WS=<folder>
# 2. Puts ffmpeg and ffprobe on PATH when this shell is older than the winget install.
# 3. Tells the engine's checks where playwright-core is (the workspace's shared node_modules).
# Every path is written so that bash, node and python can all read it (C:/... on Windows).
reels_native() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s\n' "$1"; fi; }
REELS_KIT="$(reels_native "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)")"
REELS_HOME="${REELS_KIT%/kit}"
REELS_ENGINE="$REELS_HOME/engine"
unset REELS_CONFIG REELS_WS REELS_BRAND REELS_LANG REELS_VOICE REELS_RATE     # after an error, no old value stays
export REELS_USE_CONFIG REELS_USE_WS
reels_settings="$(node "$REELS_KIT/config.mjs")" || return 1
{ IFS= read -r REELS_CONFIG; IFS= read -r REELS_WS; IFS= read -r REELS_BRAND; IFS= read -r REELS_LANG; IFS= read -r REELS_VOICE; IFS= read -r REELS_RATE; } <<EOF
$reels_settings
EOF
[ -n "${REELS_USE_WS:-}" ] && REELS_WS="$(reels_native "$REELS_USE_WS")"
REELS_DONE="$REELS_WS/done"                          # every finished reel and its cover go here
if ! command -v ffmpeg >/dev/null 2>&1 && [ -n "${LOCALAPPDATA:-}" ]; then
  for d in "$(cygpath -u "$LOCALAPPDATA")"/Microsoft/WinGet/Packages/Gyan.FFmpeg*/ffmpeg-*/bin; do
    [ -x "$d/ffmpeg.exe" ] && PATH="$d:$PATH" && break
  done
fi
export PATH REELS_KIT REELS_HOME REELS_ENGINE REELS_CONFIG REELS_WS REELS_BRAND REELS_LANG REELS_VOICE REELS_RATE REELS_DONE
export PLAYWRIGHT_NODE_MODULES="$REELS_WS/node_modules"
export W=1080 H=1920                                # the frame: every render script and check reads these two
command -v ffmpeg >/dev/null 2>&1 || echo "env.sh: ffmpeg not found. On Windows: winget install --id Gyan.FFmpeg.Essentials -e" >&2
[ -f "$REELS_ENGINE/scripts/serve.mjs" ] || echo "env.sh: the engine is not installed. Run scripts/install-engine.ps1 or scripts/install-engine.sh" >&2
