#!/bin/bash
# Clones the render engine, Take One (github.com/talsiach/take-one, MIT), at one fixed commit into engine/.
#   bash scripts/install-engine.sh
set -e
url=https://github.com/talsiach/take-one
commit=43fd27b8878241deb50a5884a154b173272b858f
dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/engine"
if [ ! -d "$dir" ]; then
  # autocrlf=false: a shell script with Windows line ends does not run
  git clone --quiet --no-checkout -c core.autocrlf=false "$url" "$dir"
  git -C "$dir" -c advice.detachedHead=false checkout --quiet "$commit"
fi
have="$(git -C "$dir" rev-parse HEAD)"
[ "$have" = "$commit" ] && [ -f "$dir/scripts/serve.mjs" ] || { echo "install-engine: $dir is not the expected version. Delete that folder and run this again." >&2; exit 1; }
echo "engine ready: Take One 43fd27b in $dir"
