# What went wrong, and the fix

Notes from reels made with this kit. Each row is a thing that failed a check or looked wrong. The narrated reels
were in Brazilian Portuguese, so the spoken examples are too.

## The hook

| What went wrong | What to do |
|---|---|
| The hook was small under a large picture | Words on top and large (three rows of about 110 px), the picture under them |
| The first second was calm, and the stills looked full | A cold open of two or three shots of one beat each, with the hook in large type. `hook-check` prints how much of the picture changes in each second: move the next event into a quiet one |
| The words of a cold open are up for 9 frames, and the text audit reads that as FLASH | Set `window.TEXT_AUDIT_SKIP = true` while the cold open draws, and `false` after. `hook-check` still reads those words |
| Fast rows behind a cold open flickered | Scroll one pattern, not a new one on each frame. Keep it at 80 px a frame or less |

## Holds and pops

The gate calls a still picture "dead air" and an undeclared jump a "pop".

| What went wrong | What to do |
|---|---|
| Dead air in holds, with the stills all approved | Give every hold a motion that means something: a slow push of the whole scene (`scale(1 + 0.05 * seg(t, a, b))`), light that crosses a card, a second hand |
| A needle that shivers and a thin line that grows were still dead air: both change under 0.5 % of the picture | Put a fill under the line, and push the whole scene |
| A dark, silent beat was a still | Give the dark its own motion, or declare it in `window.HOLDS` |
| The end of a 2-frame flash was a pop: the declared time covered only its start | `window.CUTS = [..., ...M.pulseCuts([A, B])]` declares both ends |
| Caption changes read as pops | Words come up one by one (`riseWords`), a row leaves with a linear 0.26 s fade, and 0.26 s or more lies between two captions |
| A page that counts changes hard at each count | Put every count time in `window.CUTS`, with a short squash after each one |
| A thing entered with its top already in view (a pop), then it started late (dead air) | It starts fully outside the frame and moves from its first frame |
| After the last hit of a scene nothing moved for 0.7 s | The camera goes nearer for the whole hold |

## Words on screen

| What went wrong | What to do |
|---|---|
| A long caption on one row came out small | Two rows. A caption is never under about 80 px |
| Something to read sat on its own colour | Check every still where the background changes |
| A picture that jumped to 2.6 times its size covered the words above it | The words leave 0.3 s before the jump |
| After a punch-in, the frame's edge cut the words on a card | After the jump, draw no words on a thing that the frame cuts |
| Two coloured parts of one row lost the space between them | End a part with its space: `['Good ', red], ['luck.', {}]` |
| A stamp over a number failed the text audit ("overlaps") | Give the stamp its own place |
| A list that scrolls inside a card printed over the card's title, for the audit, which does not know a clip | Fade each line near the edges, and skip its text when the fade is zero |
| A row of words stayed up 0.5 s and failed as FLASH | Keep a row up 0.6 s or more, and a result 1 s or more |
| A row landed on a card that was still opening | Start the card 0.16 s before its row |
| A small copy of the main object, under 100 px wide, could not be read on a phone | Make it about 150 px or more, and drop its small text |
| A counter that ran down to zero showed numbers that the source does not give | Draw the change as a bar that empties, and show only the number that the source gives |

## Fast things and motion blur

| What went wrong | What to do |
|---|---|
| In a `SUB=6` master, fast things were rows of copies | Keep moves under about 80 px a frame. For a thing with a word on it, about 50 |
| Things that crossed the frame on the `camera` spring moved 130 px a frame | `Spring.make(70, 16)` for an entry, `Spring.make(40, 12)` for a flight of 700 px or a thing with a word on it |
| A picture that passed the camera covered the next scene's words | Draw the next scene first, the passing picture over it |
| A thing that entered crossed a caption on its way | It comes from the side that has no words. Check a frame from the middle of every entry |
| A zoom about a point near the frame's edge showed an empty band | Zoom the background about its own middle, and the things about their own point: two calls of `M.zoomAt` |

## Sound

| What went wrong | What to do |
|---|---|
| The music check refused a score of style `lofi` at 155 bpm | Use a faster style, such as `drive` |
| The key check failed in D minor: the drums and the vinyl sat on C | The engine counts every part: write drums and vinyl on a note of the key |
| The mixer refused quiet ticks ("buried cue") | Add `gainDb` 3 to 5 to that cue |

## The narrator

| What went wrong | What to do |
|---|---|
| The mix was in range by its average, and two spoken lines still came back wrong | An average says nothing about single words. Transcribe each line and the finished MP4 (`kit/transcribe.py`) |
| Two words ran together and came back as other words: "diz sucesso" as "de sucesso", "nova a" as "nova" | A comma between them, in the spoken text only: "diz, sucesso". Transcribe the line again after every change |
| A sentence of two words came back as other sounds from a multilingual voice | Join it to the sentence before it, or give it a verb |
| A long number, said as words, ran into the next word and came back as another number | A shorter clause after the number. Record the hook's number first, alone, before the storyboard |
| A comma or a full stop did not help | Record the clause as its own take and join the takes. Cut the silence at the end of the first one |
| An effect on a spoken word hid it from the transcript | Put every effect in a pause of the voice, and none on the first word of a line |
| A melody hid short words that no effect touched | Lower the lead melody, or give it a rest under that phrase. Transcribe the mix again |
| A faster rate bought little speed, and more lines failed the transcript | Commas and short silences take the gain. Plan the length by the words, not by the rate |
| The service answered one line with no audio | `voice.py lines` asks again, up to five times |

## The computer

| What went wrong | What to do |
|---|---|
| `film.js` ran before the canvas existed, and the page never got ready | Load the scripts after the canvas. `node probe.mjs` shows the error |
| A long master stopped when the tool's time limit ended | Export in parts with `START` and `END` (END is not included), then join them |
| A stopped export left its `node`, ffmpeg and headless Chrome running | Look for them before the next export. Never stop Chrome by its name alone: your own Chrome runs too |
| An export log printed thousands of characters: ffmpeg writes its progress with carriage returns | Do not print the log. Read the size of the output file |
| This build of ffmpeg refused `-vsync` | Use `-fps_mode passthrough` |
