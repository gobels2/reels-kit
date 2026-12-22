# reels-kit

A Claude Code skill that makes vertical videos (1080 x 1920) from code, for people who sell with Instagram Reels and do not want to edit video.

Português: [README.pt-BR.md](README.pt-BR.md)

![From one number to a vertical video. Three frames of the demo film: the loss, the proof and the gain](assets/cover.png)

Give it one number and one sentence, and Claude will:

1. **Write.** A storyboard with a hook, a proof and one call at the end, with the source of each number.
2. **Draw.** Each frame of the video in code, with your colours and your type.
3. **Render.** Chrome draws the frames and ffmpeg makes the MP4.
4. **Check.** Scripts read the hook, the cuts, the words on screen and the sound, and say what failed.

The video is made on your computer. No video editor. No video service. No API key for the render.

![The demo film: a number, a meter that runs, a dial, a chart that breaks, a before and after, and a call card](assets/demo.gif)

This is `examples/moves-demo`, 17.43 s, rendered with the example brand. Its text is in English. Its numbers are invented, and its last card says so.

## Why this exists

A short video needs a hook, cuts on the beat and words that a phone can show. I wanted a script to check these before I post. This is what I use. It is for a seller or a consultant who already works in Claude Code and wants a video that a script can check and change.

## What you need

- Windows 11. I tested this kit on Windows 11 only. For this public version I ran the install, the demo render, the checks and the rhythm analyzer. I also ran the skill one time in a new Claude Code session: it made a reel of 15.5 seconds with music and effects, and the checks passed. I did not run the Edge voice, the check of a voice or the captions with the speech model.
- [Claude Code](https://claude.com/claude-code)
- [Git for Windows](https://git-scm.com/download/win), which brings Git Bash
- [Node.js](https://nodejs.org) 20 or later
- [Python](https://www.python.org/downloads/) 3.9 or later
- [Google Chrome](https://www.google.com/chrome/)
- [ffmpeg](https://ffmpeg.org/download.html)
- [uv](https://docs.astral.sh/uv/), only for the Edge voice, for the check of a voice, and for captions
- One true number about your work, and where it comes from

## Install

These commands go into a PowerShell window. If this is new to you, start at [Never used a terminal?](#never-used-a-terminal).

**1. The programs.** Leave out the lines of the programs that you have. Then close the window and open a new one: the old window does not find a new program.

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Python.Python.3.12 -e
winget install --id Google.Chrome -e
winget install --id Gyan.FFmpeg.Essentials -e
```

**2. The skill.**

```powershell
git clone https://github.com/gobels2/reels-kit "$env:USERPROFILE\.claude\skills\reels-kit"
cd "$env:USERPROFILE\.claude\skills\reels-kit"
powershell -ExecutionPolicy Bypass -File scripts\install-engine.ps1
```

When it worked, the last line starts with `engine ready: Take One 43fd27b`.

**3. The test.** This renders the demo film and checks its size and its length. It takes some minutes, and the first run downloads one npm package.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\smoke.ps1
```

When it worked, you see `smoke: pass`, and the last line is the path of the MP4.

### Never used a terminal?

**Windows**

1. Press the Windows key, type `powershell` and press Enter. A window opens.
2. Copy the block of step 1, right-click in the window to paste it, and press Enter. Say yes when an installer asks.
3. Close the window. Open a new one, as in line 1.
4. Copy the block of step 2, paste it and press Enter. Wait for the line that starts with `engine ready`.
5. In the same window, copy the block of step 3, paste it and press Enter. Wait for `smoke: pass`.
6. If you closed the window between step 2 and step 3, first paste the line that starts with `cd`.

**macOS and Linux**

The scripts are written to run there too, and I have not tested them there. In a terminal:

```bash
git clone https://github.com/gobels2/reels-kit ~/.claude/skills/reels-kit
cd ~/.claude/skills/reels-kit
bash scripts/install-engine.sh
```

## Use

Open a new Claude Code session and write:

```
/reels-kit a vertical video about the 34 hours a month that we spend on retyping orders
```

The first time, Claude asks for what your settings need, such as the text of the call, the names that must never appear and your brand. Tell it the workspace folder and the language too, or it uses the example values (`~/reels-workspace` and English). The settings go into `kit/config.json`, which git ignores. Claude shows you the storyboard before it builds the video.

The finished video and its cover go to the `done` folder of your workspace (`~/reels-workspace/done` with the example settings).

`"language"` in `kit/config.json` also decides how a number is written: 5,678 and 0.5 with `"en"`, 5.678 and 0,5 with `"pt-BR"`.

To make the demo film without Claude, open Git Bash in the skill's folder:

```bash
source kit/env.sh
bash kit/new-reel.sh my-first-reel --from examples/moves-demo
cd "$REELS_WS/$(date +%F)-my-first-reel"
node hook-check.mjs
node export.mjs 30 out/reel.mp4
```

To measure the rhythm of a video that you have:

```bash
python kit/breakdown.py video.mp4 --sheet
```

It prints the cuts, the length of the shots and how much of the picture changes in each second. `--sheet` also writes a picture with the frame after each cut. See [docs/rhythm.md](docs/rhythm.md).

### Your brand

Copy `brands/example`, change `brand.js`, `BRAND.md` and `NUMBERS.md`, and point `"brand"` in `kit/config.json` at your copy. `NUMBERS.md` holds each number that a video may use, with its source. The rows in the example are samples.

### A narrator

A voice is optional. There are two routes:

- **Your own voice.** Record one file for each line. Nothing leaves your computer.
- **An Edge voice, through `edge-tts`.** This is an unofficial use of Microsoft Edge's read-aloud service. It sends your text to that service, and it can stop at any time.

## What it does not do

- It posts nothing. You upload the file yourself.
- It does not promise that people will watch. The checks read sizes, times and changes in the picture. They do not read sense.
- It does not hear. Claude places the sound and the voice by numbers, so you listen before you post.
- It does not film or make real-looking people. Every frame is a drawing in code.
- It was not tested on macOS or Linux.

## How it works

A video here is a web page with one function: give it a time, and it draws the frame for that time. The same time gives the same picture, apart from small differences of the graphics card at the edges of shapes, so a script can test the film before it is rendered. In the demo film, the scene changes and the hits fall on a grid of 155 beats a minute. Only its first second counts in frames.

`hook-check` fails a film when frame 0 has no words, when no number is on screen by 1.5 seconds, or when the film is longer than 20 seconds. It fails a film that declares no hard change in its first 5 seconds, or that declares one while the picture stays still. It fails a film with a forbidden name, also when the name comes up word by word, and a film with numbers when the `## Numbers` section of its storyboard holds no number. The call must be on screen for the last 2.5 seconds.

The check of the names reads the text that the code draws. It cannot read a name inside a picture, and your names must be in `kit/config.json`.

The kit has its own tests: `python -m unittest discover -s tests` for the rhythm script, `node kit/moves.test.mjs` for the moves, and, in Git Bash after `source kit/env.sh`, `node --test tests/*.test.mjs` for `hook-check` and the settings. The last one needs a first reel, because it uses the workspace that `kit/new-reel.sh` makes.

What went wrong in earlier videos, and the fix, is in [docs/lessons.md](docs/lessons.md).

## Credits and licence

MIT. See [LICENSE](LICENSE). The full list is in [THIRD_PARTY.md](THIRD_PARTY.md).

- [Take One](https://github.com/talsiach/take-one), by Tal Siach: this kit is built on the Take One engine. The install script downloads it at one fixed commit. `kit/export.mjs` is its exporter with one change. MIT. The Take One name and logo are not part of that licence.
- [anidoodle](https://github.com/alexgreensh/anidoodle), by Alex Greenshpun: the source of the engine's music and sound code, Apache-2.0
- [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft): the timing ideas of four moves in `kit/moves.js`, Apache-2.0

The Ohna name, mark and cover art are not part of the MIT licence.

Built by [Leo Göbel](https://github.com/gobels2) with Claude Code · [ohna.net](https://ohna.net)
