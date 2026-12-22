# moves-demo: every move of `kit/moves.js` in one short film

A test and an example to copy from. Not a reel to post. No sound.

- Length: 17.43 s
- Frame: 1080 x 1920, 30 fps
- Grid: 155 bpm. `M.beat(n)` is beat n on the nearest frame

| Time | Beat | What happens | The move |
|---|---|---|---|
| 0.00 to 0.90 | frames | Three shots of 9 frames: "34 h a month", "408 h a year", "retyping orders" | `M.coldOpen`, `M.zoomAt` (the slow push) |
| 0.90 to 1.10 | frames | Dark, with nothing on it | the dark beat of `M.coldOpen` (`window.HOLDS`) |
| 1.17, 1.53, 1.93 | 3, 4, 5 | The three rows of the hook land, one on each beat | `M.slamWords`, `M.slamText` |
| 2.33 to 3.50 | 6 to 9 | A meter runs from 0 to 408 and lands on the beat. The frame shakes and flashes. Then light crosses the card | `M.count`, `M.odometer`, `M.shake`, `M.flash` |
| 4.63 | 12 | A dial: the needle goes to the end of the scale, then falls back into the red. The camera goes slowly nearer | `M.needle`, `M.gauge` |
| 6.20, 6.97 | 16, 18 | The same picture, nearer, and nearer again, with no move between | `M.punchIn`, `M.zoomAt`, `M.tick` |
| 8.50 to 10.07 | 22 to 26 | A calm line. Then one value breaks out of the chart and the axis gives way | `M.shockChart`, `M.shake`, `M.flash`, `M.slamText` |
| 11.60 to 14.70 | 30 to 38 | By hand, then in a system: the line slows down in the middle and then rushes. The spoken words are captions | `M.wipe`, `M.warp`, `M.captions` |
| 14.70 to 17.43 | 38 to 45 | The call, held 2.7 s, with light that crosses the card | `M.slam` |

## Numbers

| Number on screen | Real or example | Source |
|---|---|---|
| 34 hours a month | Example, invented | `brands/example/NUMBERS.md`, row S1 |
| 408 hours a year | Example, arithmetic | 34 hours x 12 months, row S2 |

The chart has no number on it, and its values are invented too. The last card says so on screen.

## Reference

None. This film is a test of the moves.
