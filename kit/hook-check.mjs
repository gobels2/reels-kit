// kit/hook-check.mjs: the hook rules of SKILL.md that a machine can check. Run it in the reel folder, at the stills gate
// and again on the last film.js. It draws the film in headless Chrome, records every word the page prints, and reads
// the reel's text files.
//
//   node hook-check.mjs [film.html] [--max 20] [--call "your-site.com"] [--names "Client A,Client B"]
//
//   FRAME 0   frame 0 prints words (60 px or more, not faded). No logo opening, no empty frame.
//   NUMBER    a number is on screen at 1.5 s or before. The hook is a loss with a number.
//   LENGTH    FAIL over --max seconds (20). WARN outside 12 to 18.
//   CHANGES   the hard changes declared in window.CUTS in the first 5 s: FAIL with none, WARN under 3.
//             FAIL also when the picture stays still at a declared time: a declaration alone is not a change.
//             It does not tell a hard change from a slow one: the gate does. It prints the change of each second too.
//   NAMES     no forbidden name in the picture, in audio/script.txt or in the fenced blocks of POSTS.md
//             (in all of POSTS.md when it has no fenced block).
//             The names come from "forbiddenNames" in config.json, or from --names. A name is found when the film draws
//             it word by word or letter by letter, on one row, over two rows, or over two captions in a row.
//             Capitals, accents and the signs between its words do not matter. It cannot read a name in a picture, and
//             after the first 5 s it looks at 4 frames a second.
//   SOURCES   a film that shows a number needs "## Numbers" in STORYBOARD.md: each number, real or example, and its source.
//   CALL      the text of "call" in config.json, or of --call, is on screen for the last 2.5 s.
//
// Exit 1 on a FAIL. It reads sizes and times, not sense: a number that is not a loss passes. Read the hook yourself.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return v; };
const MAX = Number(opt('max', 20)), callArg = opt('call', null), namesArg = opt('names', null);
// `source kit/env.sh` sets REELS_CONFIG. Without it the check does not know the names, and it must not pass in silence.
if (!process.env.REELS_CONFIG && (callArg === null || namesArg === null)) { console.error('hook-check: run `source <repository>/kit/env.sh` first, or give both --call and --names.'); process.exit(2); }
let config = {};
if (process.env.REELS_CONFIG) try { config = JSON.parse(fs.readFileSync(process.env.REELS_CONFIG, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { console.error(`hook-check: cannot read the settings: ${e.message}`); process.exit(2); }
const CALL = callArg ?? config.call ?? '';
const LIST = (namesArg !== null ? namesArg.split(',') : config.forbiddenNames || []).map((s) => s.trim()).filter(Boolean);
const bare = (s) => s.normalize('NFD').replace(/\p{M}/gu, '');                                      // no accents
/** A name is text, not a pattern, and any signs or spaces can stand between its words: "Client A" also finds "ClientA" and
 *  "Client-A". A name of 3 letters or fewer must stand alone, or it would be found inside other words. */
const plain = (s) => { const words = bare(s).match(/[\p{L}\p{N}]+/gu); if (words && words.join('').length < 4) return `(?<![\\p{L}\\p{N}])${words.join('[^\\p{L}\\p{N}]*')}(?![\\p{L}\\p{N}])`; return words ? words.join('[^\\p{L}\\p{N}]*') : s.replace(/[\\^$.*+?()[\]{}|\/-]/g, '\\$&'); };
const NAMES = LIST.length ? new RegExp(LIST.map(plain).join('|'), 'iu') : /(?!)/;
const FILM = args[0] || 'film.html', W = Number(process.env.W || 1080), H = Number(process.env.H || 1920);

const { srv, url } = await serve('.');
const GPU = process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist'];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.addInitScript(() => {
  window.__texts = [];
  const P = CanvasRenderingContext2D.prototype;
  for (const name of ['fillText', 'strokeText']) {
    const orig = P[name];
    P[name] = function (s, x, y, ...rest) {
      try {
        const m = this.getTransform(), px = parseFloat((this.font.match(/([\d.]+)px/) || [0, 0])[1]) * Math.hypot(m.a, m.b), p = new DOMPoint(x, y).matrixTransform(m);
        const w = this.measureText(s).width, left = x - (this.textAlign === 'center' ? w / 2 : /right|end/.test(this.textAlign) ? w : 0);
        window.__texts.push({ s: String(s), px, a: this.globalAlpha, x: p.x, y: p.y, left: new DOMPoint(left, y).matrixTransform(m).x });        // also the words that window.TEXT_AUDIT_SKIP hides from the text audit: a cold open's words count here
      } catch { /* a draw must never fail because of the check */ }
      return orig.call(this, s, x, y, ...rest);
    };
  }
});
await page.goto(url + '/' + FILM + (H > W ? '?portrait=1' : ''));
await page.waitForFunction(() => typeof window.renderFrame === 'function' && window.READY === true, null, { timeout: 120000 });
const info = await page.evaluate(() => ({ dur: window.FILM_DURATION || 0, cuts: (window.CUTS || []).slice() }));
// one sample: the words of the frame, and the share of the picture that changed since the sample before (grey, 108 px wide)
const sample = (t) => page.evaluate(async (t) => {
  window.__texts = []; await window.renderFrame(t);
  const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const s = (window.__small ||= Object.assign(document.createElement('canvas'), { width: 108, height: 192 })), x = s.getContext('2d', { willReadFrequently: true });
  x.drawImage(c, 0, 0, 108, 192); const d = x.getImageData(0, 0, 108, 192).data, grey = new Uint8Array(108 * 192);
  for (let i = 0; i < grey.length; i++) grey[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
  let changed = -1; if (window.__prev) { changed = 0; for (let i = 0; i < grey.length; i++) if (Math.abs(grey[i] - window.__prev[i]) > 4) changed++; changed /= grey.length; }
  let moved = 0; if (window.__rgb) for (let i = 0; i < d.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(d[i + k] - window.__rgb[i + k]) > 4)) moved++;
  window.__prev = grey; window.__rgb = d; return { texts: window.__texts, changed, moved: moved / grey.length };       // moved: in colour, because two colours can have the same grey
}, t);

const frames = [];
const head = Math.min(5, info.dur);
for (let i = 0; i <= Math.round(head * 15); i++) { const t = i / 15; frames.push({ t, ...(await sample(t)) }); }     // the first 5 s at 15 frames a second
for (let t = head + 0.25; t < info.dur - 1e-6; t += 0.25) frames.push({ t, ...(await sample(t)) });                 // the rest every quarter second
await browser.close(); srv.close();

const out = []; let failed = false;
const say = (level, name, text) => { out.push(`${level.padEnd(4)} ${name.padEnd(8)} ${text}`); if (level === 'FAIL') failed = true; };
const shown = (f) => f.texts.filter((x) => x.px >= 60 && x.a >= 0.6 && x.y > 0 && x.y < H + 40 && x.x > -200 && x.x < W + 200);
/** Drawn strings as one text: single letters join to a word, all else gets a space. */
const join = (list) => list.reduce((text, x, i) => text + (i && !(x.s.length === 1 && list[i - 1].s.length === 1) ? ' ' : '') + x.s, '');
/** What a viewer can read in one frame: in the order of the drawing, and row by row from left to right. */
function readings(all) {
  const texts = [];                                                                                 // an outline, a shadow or a caption's box draws a string again in its place: once is enough
  for (const x of all) if (!texts.some((o) => o.s === x.s && Math.hypot(o.left - x.left, o.y - x.y) < 0.2 * x.px)) texts.push(x);
  const rows = [];
  for (const x of [...texts].sort((a, b) => a.y - b.y)) { const r = rows[rows.length - 1]; if (r && Math.abs(x.y - r[0].y) <= 0.5 * Math.min(x.px, r[0].px)) r.push(x); else rows.push([x]); }
  return [join(texts), rows.map((r) => join(r.sort((a, b) => a.left - b.left))).join(' ')].map(bare);
}
const short = (s) => (s.length > 60 ? s.slice(0, 57) + '...' : s);

// FRAME 0
const f0 = shown(frames[0]).filter((x) => /[\p{L}\d]/u.test(x.s));
if (f0.length) say('PASS', 'FRAME 0', `frame 0 prints: ${short([...new Set(f0.map((x) => x.s.trim()))].join(' | '))}`);
else say('FAIL', 'FRAME 0', 'frame 0 prints no words of 60 px or more. The hook is whole on the first frame.');

// NUMBER
const firstNum = frames.find((f) => f.t <= 1.5 + 1e-6 && shown(f).some((x) => /\d/.test(x.s)));
if (firstNum) say('PASS', 'NUMBER', `a number is on screen at ${firstNum.t.toFixed(2)} s: ${short([...new Set(shown(firstNum).filter((x) => /\d/.test(x.s)).map((x) => x.s.trim()))].join(' '))}`);
else { const later = frames.find((f) => shown(f).some((x) => /\d/.test(x.s))); say('FAIL', 'NUMBER', later ? `the first number comes at ${later.t.toFixed(2)} s. It must be on screen at 1.5 s or before.` : 'the film shows no number. The hook is a loss with a number.'); }

// LENGTH
const len = info.dur.toFixed(2);
if (info.dur > MAX) say('FAIL', 'LENGTH', `${len} s. The limit is ${MAX} s, and the target is 12 to 18 s.`);
else if (info.dur > 18 || info.dur < 12) say('WARN', 'LENGTH', `${len} s. The target is 12 to 18 s.`);
else say('PASS', 'LENGTH', `${len} s.`);

// CHANGES
const early = info.cuts.filter((c) => c <= 5).sort((a, b) => a - b);
const perSecond = []; for (let s = 0; s < head; s++) { const v = frames.filter((f) => f.t > s && f.t <= s + 1 && f.t <= head && f.changed >= 0).map((f) => f.changed); perSecond.push(v.length ? Math.round((100 * v.reduce((a, b) => a + b, 0)) / v.length) : 0); }
const motion = `Picture that changes from one sample to the next, by second: ${perSecond.map((v) => v + ' %').join(', ')}.`;
// the picture at each declared time: the first two samples from that time on, each against the sample before it
const still = early.filter((c) => c > 1 / 30 && Math.max(0, ...frames.filter((f) => f.t >= c - 1e-6).slice(0, 2).map((f) => f.moved)) < 0.003);
if (still.length) say('FAIL', 'CHANGES', `window.CUTS declares ${still.map((c) => c.toFixed(2)).join(', ')} s, and the picture stays still there (under 0.3 % changes). ${motion}`);
else if (!early.length) say('FAIL', 'CHANGES', `no hard change is declared in the first 5 s (window.CUTS). ${motion}`);
else if (early.length < 3) say('WARN', 'CHANGES', `${early.length} hard change(s) in the first 5 s (${early.map((c) => c.toFixed(2)).join(', ')}): the target is 3 or more. ${motion}`);
else say('PASS', 'CHANGES', `${early.length} hard changes in the first 5 s (${early.map((c) => c.toFixed(2)).join(', ')}). ${motion}`);
const quiet = perSecond.map((v, i) => (v < 3 ? i + 1 : 0)).filter(Boolean);
if (quiet.length) say('WARN', 'QUIET', `second ${quiet.join(', ')} of the first 5: under 3 % of the picture changes. Give that second an event of its own.`);

// NAMES
const named = [], seen = new Set();
const found = (text, where) => { const m = NAMES.exec(text); if (m && !seen.has(m[0].toLowerCase())) { seen.add(m[0].toLowerCase()); named.push(`${where}: "${short(m[0])}"`); } };
for (const f of frames) for (const text of readings(f.texts)) found(text, `picture, from ${f.t.toFixed(2)} s`);
const fresh = []; let before = new Set();                                                          // each string when it comes up: a name can end in the next caption
for (const f of frames) { const now = new Set(f.texts.map((x) => x.s.trim())); for (const s of now) if (!before.has(s)) fresh.push({ s }); before = now; }
found(bare(join(fresh)), 'picture, over two captions');
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null);
const script = read('audio/script.txt'); if (script) { seen.clear(); found(bare(script), 'audio/script.txt'); }
const posts = read('POSTS.md'), blocks = posts ? [...posts.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((m) => m[1]) : [];
for (const text of blocks.length ? blocks : [posts || '']) { seen.clear(); found(bare(text), 'POSTS.md'); }
if (!LIST.length) say('WARN', 'NAMES', 'config.json has no "forbiddenNames": nothing was checked.');
else if (named.length) say('FAIL', 'NAMES', `a forbidden name is used. Write "a client". ${[...new Set(named)].slice(0, 6).join('; ')}`);
else if (namesArg === null && /config\.example\.json$/.test(process.env.REELS_CONFIG)) say('WARN', 'NAMES', 'none of the example names is in the film. Your own names were not checked: write them in kit/config.json.');
else say('PASS', 'NAMES', `none of the ${LIST.length} forbidden name(s) is in the picture${script ? ', in the script' : ''}${posts ? ', in the post text' : ''}.`);

// SOURCES
const anyNumber = frames.some((f) => shown(f).some((x) => /\d/.test(x.s)));
const board = read('STORYBOARD.md'), sect = board && board.split(/^## /m).find((s) => /^Numbers\b/.test(s));
if (!anyNumber) say('PASS', 'SOURCES', 'the film shows no number.');
else if (sect && /\d/.test(sect.replace(/<!--[\s\S]*?-->/g, ''))) say('PASS', 'SOURCES', 'STORYBOARD.md has "## Numbers". Read each row against its source.');
else say('FAIL', 'SOURCES', 'the film shows numbers, and STORYBOARD.md has no "## Numbers" section with a number in it (each number, real or example, and its source).');

// CALL
if (CALL) {
  const re = new RegExp(plain(CALL), 'iu'), tail = frames.filter((f) => f.t >= info.dur - 2.5), miss = tail.filter((f) => !readings(f.texts.filter((x) => x.a >= 0.6)).some((text) => re.test(text)));
  if (!tail.length || miss.length) say('FAIL', 'CALL', `"${CALL}" is not on screen for the whole last 2.5 s${miss.length ? ` (missing at ${miss[0].t.toFixed(2)} s)` : ''}.`);
  else say('PASS', 'CALL', `"${CALL}" is on screen for the last 2.5 s.`);
}

console.log(out.join('\n'));
console.log(failed ? '\nhook-check: FAIL' : '\nhook-check: pass (a machine read sizes and times: read the hook yourself)');
process.exit(failed ? 1 : 0);
