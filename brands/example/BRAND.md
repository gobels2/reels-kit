# Example brand

A neutral brand, so that the kit draws something before you add your own. Copy this folder, change each
section, and point `"brand"` in `kit/config.json` at your copy.

## What may be said

- A number is real and has a row in `NUMBERS.md`, or it is said as an example ("if your team spends 34 hours
  a month...").
- No client name. Write "a client". The names that must never appear are in `forbiddenNames` in the config.
- Never an invented client, result, testimonial, deadline or limit of places.
- The call: one thing to do, and one address. Here: `your-site.com`.

## Voice

Short declarative sentences. Concrete nouns. No hype.

## Narrator

None. Write here which voice you use, at which rate, and which words it says wrong.

## Look

| | |
|---|---|
| Ground | `night` `#1f2b3a`, `day` `#cbd8e4`, with wide diagonal bands that drift |
| Words | `paper` `#ffffff` on the dark ground, `ink` `#15181d` on a card |
| What is lost | `loss` `#ff6b5e`, and `lossInk` `#b93226` on a white card |
| What comes back | `gain` `#37c58b` |
| Type | the fonts of the system: Segoe UI, Helvetica Neue or Arial, weight 700 |
| Shape | flat fills, cards with 40 px corners and a soft shadow |

## `brand.js` in one look

```js
BRAND.background(g, { t, day: 0, speed: 90 });          // first. day: 0 is the dark ground, 1 is the light one
BRAND.plate(g, x, y, w, h, { fill, r: 40, shadow: 18 }); // a card
BRAND.C.loss                                             // a colour
BRAND.ready = async () => { ... };                       // optional: load pictures before the first frame
```

Every value is a pure function of its arguments: no clock, no `Math.random`, nothing kept between frames.

## Your own type

1. Put the `.woff2` file and its licence in your brand folder.
2. Add its `@font-face` rule to `film.html`, with `src: url('brand/<file>.woff2')`.
3. In `brand.js`, set `R.fonts.display` and `R.fonts.text` to the family name.
