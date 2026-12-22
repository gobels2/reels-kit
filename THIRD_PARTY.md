# Third-party work

Everything in this repository is under the MIT licence in `LICENSE`, except the parts named here.

## In this repository

| What | File here | Source | Licence |
|---|---|---|---|
| The frame exporter of Take One, with one change: the `SHUTTER` setting | `kit/export.mjs` | github.com/talsiach/take-one, `scripts/export.mjs`, commit `43fd27b` | MIT, Copyright (c) 2026 Tal Siach: `licenses/take-one-LICENSE-MIT.txt` |
| The lines that open a film page in Chrome and wait for it, and the way to record the words that a canvas prints | `kit/hook-check.mjs`, `kit/probe.mjs` | the same repository, its `scripts/` | the same |

## Ideas credited, no code copied

| What | Where | Source | Licence |
|---|---|---|---|
| The timing numbers of the cold open, the punch-in, the dial and the chart that breaks | `kit/moves.js` (own code for a 2D canvas) | github.com/Vincentwei1021/video-shotcraft | Apache-2.0 |
| The filter line that mixes the moments of one frame into motion blur (`SUB`), an idea that Take One credits to Raphael Aubry | `kit/export.mjs` (the line is Take One's) | github.com/howseen-ai/claude-motion-design | MIT |

## Not in this repository: the engine

This kit is built on the Take One engine. `scripts/install-engine` clones it from github.com/talsiach/take-one,
at commit `43fd27b8878241deb50a5884a154b173272b858f`, into `engine/`. Git ignores that folder.

- Take One is under the MIT licence, Copyright (c) 2026 Tal Siach.
- Its name and its logo are not part of that licence. This kit uses the name only to say what it is built on,
  and it uses no logo. It is not an official part of Take One.
- The music and sound code in the engine (`scripts/music/`, `scripts/music.mjs`, `scripts/sfx.mjs`), its render
  gate and its audio meter are adapted from anidoodle, github.com/alexgreensh/anidoodle, Apache-2.0, Copyright
  2026 Alex Greenshpun. The licence and the notice are in `engine/LICENSES/`.
- The engine names its own sources in `engine/THIRD_PARTY.md`.
- One file of the engine, `references/services.md`, is about paid services and has affiliate links of its
  author. This kit does not use that file.

## Installed on your computer, not shipped

| What | Used for | Licence |
|---|---|---|
| playwright-core (npm) | drives the Google Chrome that you already have | Apache-2.0 |
| ffmpeg and ffprobe | write and read the video | LGPL or GPL, it depends on the build |
| uv (optional) | runs the two Python tools below without an install step | Apache-2.0 or MIT |
| faster-whisper (Python, optional) | writes down what a listener hears | MIT |
| edge-tts (Python, optional) | a narrator, through Microsoft Edge's read-aloud service. Not an official use of that service | LGPL-3.0-only AND MIT |

## Fonts

No font file is in this repository. The example brand uses the fonts of your system.
