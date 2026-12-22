# Rhythm

How a video moves, in numbers, and the grid that this kit draws on.

## The grid

The kit draws on 155 beats a minute. A beat is 60 / 155 = 0.387 s, which is 11.6 frames at 30 fps, so a beat
does not fall on a frame. `M.beat(n)` gives beat n on the nearest frame, never more than half a frame off.
`M.beat(n, 4)` gives bar n (1.55 s).

- Put every scene change and every hit on `M.beat(...)`.
- Write tempo 155 in the score of the music. The cuts then fall on the music with no work in an editor.
- The cold open is the exception: it counts in frames (3 shots of 9 frames, then 6 dark frames).

To use another tempo, change `BPM` in `kit/moves.js` and give the same number to the music.

## Read any video

```bash
source kit/env.sh
python kit/breakdown.py reference.mp4 my-draft.mp4 --sheet --json rhythm.json
```

It reads only the picture, at 108 x 192 in grey. For each file it prints:

| Line | What it says |
|---|---|
| `cuts` | Each hard cut: more than 35 % of the picture changes in one frame |
| `shots` | How many shots, how long the middle one lasts, and the longest |
| `hits that are not cuts` | A thing that lands, or a flash: one frame that changes 3 times more than its neighbours |
| `picture that changes, by second` | How much of the picture changes from frame to frame, in percent |
| `half seconds with almost no motion` | Where under 0.5 % of the picture changes |
| `the first 3 s` | The same numbers for the start |

`--sheet` writes `<name>-cuts.png`: the frame after each of the first 18 cuts. `--json` writes the numbers.

This is the sheet of `examples/moves-demo`:

![The frame after each cut of the demo film](../assets/rhythm-sheet.jpg)

## How to use the numbers

1. Measure a reference that you like and your draft in one command.
2. Compare the length, the cuts of the first 3 s, and the changes in each second.
3. Look for a second of your first five in which under 3 % of the picture changes. Give it an event of its own.
4. Look at `half seconds with almost no motion`. Give each one a slow push or a drift, or declare it as a hold.

A camera in a hand changes a large part of the picture all the time, so the number of a filmed video and the
number of an animation do not mean the same thing. Compare animation with animation.

The script reads greys, so it can miss a cut between two colours of the same brightness.

The numbers say how a video moves. They do not say if it is good, and they do not say if people will watch it.
A reference is material: take its rhythm, never its words, pictures, music or brand.

## The targets of this kit

12 to 18 seconds. Three hard changes or more in the first 5 seconds, then an event every 1 to 2 seconds. These
are my choices for a short animation. They are not a measured law. `kit/hook-check.mjs` fails a film over 20 s,
and `--max` changes that limit.
