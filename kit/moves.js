// moves.js: hard, fast moves for a Reel that must stop a thumb. Load it after springs.js and reel.js.
// Everything hangs on window.M. Every value is a pure function of t (seconds): no state, no clock, no Math.random.
// The cold open, the punch-in, the dial and the chart follow recipe cards of video-shotcraft
// (github.com/Vincentwei1021/video-shotcraft, Apache-2.0): their timing numbers, our own code for a 2D canvas.
//
// A hard change is a "pop" for the gate. Each move that makes one says which times go into window.CUTS,
// and a move that holds a frame still says which range goes into window.HOLDS.
(function (root) {
  const { W, H, clamp, lerp, seg, ease, rng, rgba, type, measure } = root.R;
  const F = 1 / 30, TAU = Math.PI * 2, EPS = 1e-6;                // F: one frame at 30 fps

  // ------------------------------------------------------------------ the beat
  /** The grid, at 155 beats a minute. A beat is 60 / 155 = 0.387 s = 11.6 frames, so a beat does not fall on a frame:
   *  beat(n) is beat n (from 0) on the nearest frame, never more than half a frame off. beat(n, 4) is bar n.
   *  Put every scene change and every hit on beat(...), and render the music with --tempo 155. */
  const BPM = 155;
  const beat = (n, per = 1, bpm = BPM) => Math.round(((n * per * 60) / bpm) * 30) / 30;
  /** The last beat at or before t, as a count (a float: 3.5 is half way from beat 3 to beat 4). For a pulse on every beat. */
  const beatAt = (t, bpm = BPM) => (t * bpm) / 60;

  // ------------------------------------------------------------------ cuts
  /** Which shot is on at t, for shots that cut hard at `starts`. { i: index (-1 before the first), u: seconds inside it }. */
  const shotAt = (t, starts) => { let i = -1; for (let k = 0; k < starts.length; k++) if (t >= starts[k] - EPS) i = k; return { i, u: i < 0 ? 0 : t - starts[i] }; };

  /** A cold open: o.n shots of o.each seconds cut hard (3 shots of 9 frames), then o.black seconds of dark (6 frames).
   *  { i: the shot, -1 in the dark beat, null before and after; u: seconds inside it; push: 1 to 1.04 }.
   *  Scale each shot by `push`: three stills in a row read as slides. Keep the dark beat empty: it is the breath.
   *  CUTS: coldOpen.cuts(o).   HOLDS: coldOpen.hold(o), if the dark beat is fully still. */
  const CO = (o = {}) => ({ t0: o.t0 ?? 0, n: o.n ?? 3, each: o.each ?? 9 * F, black: o.black ?? 6 * F });
  function coldOpen(t, o) {
    const { t0, n, each, black } = CO(o), u = t - t0;
    if (u < -EPS || u >= n * each + black - EPS) return { i: null, u: 0, push: 1 };
    if (u >= n * each - EPS) return { i: -1, u: u - n * each, push: 1 };
    const i = Math.floor(u / each + EPS), v = u - i * each;
    return { i, u: v, push: 1 + 0.04 * (v / each) };
  }
  coldOpen.cuts = (o) => { const { t0, n, each, black } = CO(o), out = []; for (let k = 1; k <= n; k++) out.push(t0 + k * each); if (black > 0) out.push(t0 + n * each + black); return out; };
  coldOpen.hold = (o) => { const { t0, n, each, black } = CO(o); return [t0 + n * each, t0 + n * each + black]; };
  coldOpen.end = (o) => { const { t0, n, each, black } = CO(o); return t0 + n * each + black; };

  /** Jump-cut punch-in: one picture, three sizes, no tween between them ("look here, nearer, this is it").
   *  o.at = [t1, t2]: the jumps. o.steps = [1, 1.6, 2.6]: a step under 1.5 times reads as a shake.
   *  { s: the scale now, i: the step, tick: 1 on the 2 frames after a jump }. Draw with zoomAt, then M.tick.
   *  Give each size 1 s or more, the last one 1.5 s. CUTS: o.at. */
  function punchIn(t, o) {
    const steps = o.steps || [1, 1.6, 2.6]; let i = 0, last = -9;
    for (const a of o.at) if (t >= a - EPS) { i++; last = a; }
    return { s: steps[Math.min(i, steps.length - 1)], i, tick: t - last < 2 * F - EPS ? 1 : 0 };
  }
  /** Draw `draw()` at scale s about (cx, cy). With `to`, the point (cx, cy) lands on to = [x, y] (the middle of the frame, say). */
  function zoomAt(g, cx, cy, s, draw, to) {
    g.save(); g.translate(to ? to[0] : cx, to ? to[1] : cy); g.scale(s, s); g.translate(-cx, -cy); draw(); g.restore();
  }
  /** The short dark pulse after a jump cut. Without it the jump reads as a lost frame. k = punchIn(...).tick.
   *  The pulse ends 2 frames after the jump, and the gate reads that end as a pop too: CUTS: pulseCuts(o.at). */
  const tick = (g, k, a = 0.1) => { if (k > 0) { g.save(); g.fillStyle = rgba('#000000', a * k); g.fillRect(0, 0, W, H); g.restore(); } };
  /** A flash over the whole frame at t0 that dies in o.frames frames (2). o.fill, o.a (0.8). CUTS: pulseCuts([t0]).
   *  One flash a second at the most: more than three in a second can harm a viewer. */
  function flash(g, t, t0, o = {}) {
    const n = o.frames ?? 2, u = (t - t0) / F; if (u < -EPS || u >= n - EPS) return;
    g.save(); g.fillStyle = rgba(o.fill || '#ffffff', (o.a ?? 0.8) * (1 - Math.floor(u + EPS) / n)); g.fillRect(0, 0, W, H); g.restore();
  }

  /** The times a 2-frame pulse (a flash, a tick) gives the gate: its start and its end. window.CUTS = [...pulseCuts([A, B])]. */
  const pulseCuts = (times, frames = 2) => times.flatMap((t) => [t, t + frames * F]);

  // ------------------------------------------------------------------ hits
  /** What the camera does when something lands at t0: [dx, dy] that dies away. Seeded sines, so a frame is the same in any order. */
  function shake(t, t0, o = {}) {
    const u = t - t0; if (u < -EPS) return [0, 0];
    const e = (o.amp ?? 22) * Math.exp(-Math.max(0, u) / (o.tau ?? 0.09)); if (e < 0.3) return [0, 0];
    const r = rng(o.seed ?? 7), hz = o.hz ?? 19;
    return [e * Math.sin(u * TAU * hz + r() * TAU), 0.7 * e * Math.sin(u * TAU * hz * 1.31 + r() * TAU)];
  }
  /** A thing that lands hard at t0: from o.from times its size (1.5) to 1 in o.frames frames (4), then one small squash.
   *  { s: scale, a: alpha (in over 2 frames) }. CUTS: t0.
   *  A word that must be whole on frame 0 does not slam at 0 (it is half there on that frame): give it t0 = -1. */
  function slam(t, t0, o = {}) {
    const u = t - t0, from = o.from ?? 1.5; if (u < -EPS) return { s: from, a: 0 };
    const d = (o.frames ?? 4) * F, k = clamp(u / d), land = from + (1 - from) * (1 - Math.pow(1 - k, 3));
    const squash = u > d ? -0.05 * Math.exp(-(u - d) / 0.08) * Math.sin((u - d) * TAU * 6) : 0;
    return { s: land + squash, a: clamp((u + F) / (2 * F)) };
  }
  /** One word or number that slams in, drawn about its own middle. o is a type style (px, fill, weight, fam) plus slam's o. */
  function slamText(g, t, t0, s, x, y, o) {
    const k = slam(t, t0, o); if (k.a <= 0) return;
    const lift = o.px * 0.34;
    g.save(); g.translate(x, y - lift); g.scale(k.s, k.s); type(g, s, 0, lift, { ...o, align: 'center', alpha: (o.alpha ?? 1) * k.a }); g.restore();
  }
  /** A row whose words slam in one after the other: words = [[text, t0, { fill }], ...]. The row is laid out whole from the start,
   *  so no word moves when the next one comes. o.align 'center' (x is the middle) or 'left'. CUTS: every t0. */
  function slamWords(g, t, words, x, y, o) {
    const sp = measure(g, ' ', o), ws = words.map(([s, , p]) => measure(g, s, { ...o, ...(p || {}) })), total = ws.reduce((a, b) => a + b, 0) + sp * (words.length - 1);
    let cx = o.align === 'left' ? x : x - total / 2;
    words.forEach(([s, t0, p], i) => { slamText(g, t, t0, s, cx + ws[i] / 2, y, { ...o, ...(p || {}) }); cx += ws[i] + sp; });
    return total;
  }

  // ------------------------------------------------------------------ numbers
  // The page's language decides how a number is written: "5,678" and "0.5" on a page with lang="en", "5.678" and "0,5" on every other.
  const EN = /^en/i.test(root.document?.documentElement?.lang || ''), SEP = EN ? { group: ',', point: '.' } : { group: '.', point: ',' };
  /** A number as text: fmt(5678) = "5.678", fmt(0.5, { dec: 1 }) = "0,5" (Brazil). o.pre ("R$ "), o.suf (" h"). */
  function fmt(n, o = {}) {
    const [i, f] = Math.abs(n).toFixed(o.dec ?? 0).split('.');
    return (n < 0 ? '-' : '') + (o.pre || '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, SEP.group) + (f ? SEP.point + f : '') + (o.suf || '');
  }
  /** A count from a to b: it starts at t0 and takes dur seconds. e: 'out' (fast, then it lands), 'lin' (a meter), 'in', 'io'. */
  const count = (t, t0, dur, a, b, e = 'out') => { const k = seg(t, t0, t0 + dur); return a + (b - a) * (e === 'lin' ? k : ease[e](k)); };
  /** A meter that does not stop: start + perSecond for each second after t0. "What it costs while you watch." */
  const meter = (t, t0, perSecond, start = 0) => start + Math.max(0, t - t0) * perSecond;

  /** A number whose digits roll like a meter's. v is the value now, as a float: the fraction shows as the last digit's roll.
   *  o: { px, fill, weight, fam, dec (decimals, 0), digits (the least number of digits: fix it, or the row grows as v grows),
   *       lead (alpha of the zeros in front, 1), pre, preFill, suf, sufPx, sufFill, align: 'center' | 'left' | 'right' }.
   *  Every digit has the width of "0", so the row does not shake. Returns the width. */
  function odometer(g, v, x, y, o) {
    const dec = o.dec ?? 0, n = Math.max(0, v) * Math.pow(10, dec), whole = Math.floor(n + EPS);
    const real = Math.max(dec + 1, String(whole).length), len = Math.max(o.digits ?? 1, real);
    const T = { px: o.px, weight: o.weight ?? 700, fam: o.fam || root.R.fonts.display, fill: o.fill, ls: 0 };
    const cw = measure(g, '0', T) * (o.track ?? 1.03), sw = measure(g, '.', T), h = o.px * 0.98;   // h: how far a digit rolls
    const SP = { ...T, px: o.sufPx ?? o.px }, pw = o.pre ? measure(g, o.pre, T) : 0, fw = o.suf ? measure(g, o.suf, SP) : 0;
    const cells = [];
    for (let p = len - 1; p >= 0; p--) {
      cells.push({ p });
      if (p === dec && dec > 0) cells.push({ sep: SEP.point }); else if (p > dec && (p - dec) % 3 === 0) cells.push({ sep: SEP.group, p });
    }
    const total = pw + cells.reduce((a, c) => a + (c.sep ? sw : cw), 0) + fw;
    let cx = o.align === 'left' ? x : o.align === 'right' ? x - total : x - total / 2;
    if (o.pre) { type(g, o.pre, cx, y, { ...T, fill: o.preFill || o.fill }); cx += pw; }
    for (const c of cells) {
      const dim = c.p >= real ? (o.lead ?? 1) : 1;                                  // a zero in front of the number
      if (c.sep) { if (dim > 0) type(g, c.sep, cx, y, { ...T, alpha: dim }); cx += sw; continue; }
      const base = Math.pow(10, c.p), q = Math.floor(n / base + EPS), d = q % 10, low = n - q * base;
      const roll = clamp(c.p === 0 ? low : low - (base - 1));                       // the last digit rolls all the time, the others as the digit below passes 9
      if (dim > 0) {
        g.save(); g.beginPath(); g.rect(cx - 2, y - o.px * 0.84, cw + 4, o.px * 0.92); g.clip();          // the window: one digit high, so nothing rolls over a label under it
        type(g, String(d), cx + cw / 2, y - roll * h, { ...T, align: 'center', alpha: dim });
        if (roll > 0.001) type(g, String((d + 1) % 10), cx + cw / 2, y + h - roll * h, { ...T, align: 'center', alpha: dim });
        g.restore();
      }
      cx += cw;
    }
    if (o.suf) type(g, o.suf, cx, y, { ...SP, fill: o.sufFill || o.fill });
    return total;
  }

  // ------------------------------------------------------------------ the dial
  /** A needle that checks itself: from t0 it sweeps to the end of the scale in o.up frames (12), then springs back to
   *  `target` (0..1) and goes a little past it. A needle that goes only to its value has no weight. Returns 0..1. */
  function needle(t, t0, target, o = {}) {
    const u = t - t0, up = (o.up ?? 12) * F; if (u <= 0) return 0;
    if (u < up) return ease.out(u / up);
    return 1 + (target - 1) * Spring.unit(u - up, o.spring || Spring.make(210, 20));
  }
  /** The dial: 270 degrees of scale with ticks, a red end from o.red (0.72) on, and the needle at k (0..1).
   *  o: { ink, face, band, bad, needle, lw (4), ticks (10), shadow (10), lit: 0..1 with litFill, the part already passed }. */
  function gauge(g, cx, cy, r, k, o = {}) {
    const a0 = Math.PI * 0.75, ang = (v) => a0 + Math.PI * 1.5 * v, ink = o.ink || '#15181d', lw = o.lw ?? 4, rb = r * 0.78, bw = r * 0.15;
    g.save(); g.lineCap = 'butt';
    if ((o.shadow ?? 10) > 0) { g.beginPath(); g.arc(cx + (o.shadow ?? 10), cy + (o.shadow ?? 10), r, 0, TAU); g.fillStyle = ink; g.fill(); }
    g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fillStyle = o.face || '#ffffff'; g.fill(); g.lineWidth = lw; g.strokeStyle = ink; g.stroke();
    g.lineWidth = bw;
    g.beginPath(); g.arc(cx, cy, rb, ang(0), ang(1)); g.strokeStyle = o.band || '#d5d9de'; g.stroke();
    g.beginPath(); g.arc(cx, cy, rb, ang(o.red ?? 0.72), ang(1)); g.strokeStyle = o.bad || '#e5484d'; g.stroke();
    if (o.lit > 0) { g.beginPath(); g.arc(cx, cy, rb, ang(0), ang(clamp(o.lit))); g.strokeStyle = o.litFill || '#37c58b'; g.stroke(); }
    g.lineWidth = lw; g.strokeStyle = ink;
    for (let i = 0, n = o.ticks ?? 10; i <= n; i++) { const a = ang(i / n), c = Math.cos(a), s = Math.sin(a); g.beginPath(); g.moveTo(cx + c * (rb - bw / 2), cy + s * (rb - bw / 2)); g.lineTo(cx + c * (rb + bw / 2), cy + s * (rb + bw / 2)); g.stroke(); }
    const a = ang(clamp(k, -0.03, 1.04)), c = Math.cos(a), s = Math.sin(a);
    g.lineCap = 'round'; g.lineWidth = r * 0.06; g.strokeStyle = o.needle || ink;
    g.beginPath(); g.moveTo(cx - c * r * 0.16, cy - s * r * 0.16); g.lineTo(cx + c * r * 0.72, cy + s * r * 0.72); g.stroke();
    g.beginPath(); g.arc(cx, cy, r * 0.1, 0, TAU); g.fillStyle = ink; g.fill();
    g.restore();
  }

  // ------------------------------------------------------------------ time
  /** A speed ramp or a freeze: keys [[t, u], ...] turn the reel's clock t into the scene's clock u, with straight lines between
   *  them. A flat stretch is a freeze, a shallow one is slow motion, a steep one is a rush. Draw the scene at warp(t, keys).
   *  One scene has one move on its clock. A freeze in which nothing else moves is dead air: put its range in window.HOLDS. */
  function warp(t, keys) {
    if (t <= keys[0][0]) return keys[0][1] + (t - keys[0][0]);
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [ta, ua] = keys[i - 1], [tb, ub] = keys[i]; return ua + ((ub - ua) * (t - ta)) / (tb - ta); }
    const [tl, ul] = keys[keys.length - 1]; return ul + (t - tl);
  }

  // ------------------------------------------------------------------ the chart that breaks
  /** A calm line, then one value that breaks out of the chart: it hits the top, the axis gives way and the calm line is
   *  pressed to the floor. "The spike is so large that the chart had to change."
   *  o: { x, y, w, h, vals: [the calm values], spike, t0 (the line starts), run (seconds to draw it), tShock,
   *       max1 (the top before, 1.25 times the largest calm value), max2 (the top after, 1.15 times the spike), step (grid),
   *       line, bad, grid, ink, lw (8), area (alpha of the fill under the line, 0.22) }.
   *  Returns { top: the top value now, tip: [x, y] of the line's end, hit: 0..1 after the shock }. CUTS: o.tShock.
   *  A thin line that grows changes little of the picture: the fill under it, and a slow push of the scene, keep the gate's
   *  dead-air check quiet. After the shock nothing in the chart moves: push the scene in, or leave it within a second. */
  function shockChart(g, t, o) {
    const { x, y, w, h, vals } = o, n = vals.length, lw = o.lw ?? 8;
    const max1 = o.max1 ?? Math.max(...vals) * 1.25, max2 = o.max2 ?? o.spike * 1.15;
    const p = seg(t, o.t0, o.t0 + o.run) * (n - 1), up = seg(t, o.tShock, o.tShock + 4 * F);
    const top = max1 + (max2 - max1) * Spring.unit(t - o.tShock - 3 * F, o.spring || 'snappy');
    const X = (i) => x + (w * i) / n, Y = (v) => y + h - (h * v) / top;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    const step = o.step ?? max1 / 4, gap = (h * step) / top;                       // the grid closes up as the axis grows
    if (gap > 5) { g.strokeStyle = rgba(o.grid || '#ffffff', 0.22 * clamp((gap - 5) / 18)); g.lineWidth = 2; for (let v = step; v <= top + EPS; v += step) { g.beginPath(); g.moveTo(x, Y(v)); g.lineTo(x + w, Y(v)); g.stroke(); } }
    g.strokeStyle = rgba(o.grid || '#ffffff', 0.55); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h); g.lineTo(x + w, y + h); g.stroke();
    let tip = [X(0), Y(vals[0])];
    g.save(); g.beginPath(); g.rect(x - lw, y - lw / 2, w + 2 * lw, h + lw); g.clip();         // the spike hits the top before the axis moves
    const whole = Math.floor(p + EPS), path = () => {
      g.beginPath(); g.moveTo(X(0), Y(vals[0]));
      for (let i = 1; i <= whole; i++) { g.lineTo(X(i), Y(vals[i])); tip = [X(i), Y(vals[i])]; }
      if (whole < n - 1) { const k = p - whole; tip = [lerp(X(whole), X(whole + 1), k), lerp(Y(vals[whole]), Y(vals[whole + 1]), k)]; g.lineTo(tip[0], tip[1]); }
    };
    if ((o.area ?? 0.22) > 0) { path(); g.lineTo(tip[0], y + h); g.lineTo(X(0), y + h); g.closePath(); g.fillStyle = rgba(o.line || '#37c58b', o.area ?? 0.22); g.fill(); }
    g.strokeStyle = o.line || '#37c58b'; g.lineWidth = lw; path(); g.stroke();
    if (up > 0) {
      const v = lerp(vals[n - 1], o.spike, ease.out(up)); tip = [lerp(X(n - 1), X(n), ease.out(up)), Y(v)];
      g.strokeStyle = o.bad || '#e5484d'; g.beginPath(); g.moveTo(X(n - 1), Y(vals[n - 1])); g.lineTo(tip[0], tip[1]); g.stroke();
    }
    g.restore();
    tip[1] = Math.max(tip[1], y);
    g.fillStyle = up > 0 ? (o.bad || '#e5484d') : (o.line || '#37c58b'); g.strokeStyle = o.ink || '#15181d'; g.lineWidth = 4;
    g.beginPath(); g.arc(tip[0], tip[1], lw * 1.5, 0, TAU); g.fill(); g.stroke();
    g.restore();
    return { top, tip, hit: up };
  }

  // ------------------------------------------------------------------ before and after
  /** Two pictures of one place and a line that crosses them. k = 0: all `a`. k = 1: all `b`. `b` is on the left of the line.
   *  o: { x, y, x1, y1 (the box, the whole frame by default), bar (colour), ink, handle (the knob's radius, 34) }.
   *  The text audit does not know a clip: keep the words out of the box, or draw them one time, over both. */
  function wipe(g, k, a, b, o = {}) {
    const x0 = o.x ?? 0, x1 = o.x1 ?? W, y0 = o.y ?? 0, y1 = o.y1 ?? H, cut = lerp(x0, x1, clamp(k));
    g.save(); g.beginPath(); g.rect(cut, y0, x1 - cut, y1 - y0); g.clip(); a(); g.restore();
    g.save(); g.beginPath(); g.rect(x0, y0, cut - x0, y1 - y0); g.clip(); b(); g.restore();
    if (k <= 0 || k >= 1) return cut;
    const r = o.handle ?? 34, cy = (y0 + y1) / 2, ink = o.ink || '#15181d';
    g.save(); g.fillStyle = o.bar || '#ffffff'; g.strokeStyle = ink; g.lineWidth = 4;
    g.fillRect(cut - 5, y0, 10, y1 - y0); g.strokeRect(cut - 5, y0, 10, y1 - y0);
    g.beginPath(); g.arc(cut, cy, r, 0, TAU); g.fill(); g.stroke();
    g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath();
    g.moveTo(cut - r * 0.2, cy - r * 0.32); g.lineTo(cut - r * 0.52, cy); g.lineTo(cut - r * 0.2, cy + r * 0.32);
    g.moveTo(cut + r * 0.2, cy - r * 0.32); g.lineTo(cut + r * 0.52, cy); g.lineTo(cut + r * 0.2, cy + r * 0.32); g.stroke();
    g.restore();
    return cut;
  }

  // ------------------------------------------------------------------ the spoken words as captions
  /** The words of the voice, a few at a time, with the word being said in a box. Most people watch with the sound off.
   *  words = [[text, t0, t1], ...] on the reel's clock (kit/words.py gives them for each line).
   *  o: { y, x (540), px (78), per (3 words a group), fill, box (the box's colour), boxInk (the word in the box), maxW (840),
   *       sizes: [3, 5, 4] = the words of each group, when the groups that `per` makes break a phrase in a bad place }.
   *  A group ends at a full stop, at a question mark, or at a pause of 0.45 s. Returns the group on screen, or null. */
  function groupsOf(words, per, sizes) {
    if (sizes) { const cut = []; let i = 0; for (const n of sizes) { if (i >= words.length) break; cut.push(words.slice(i, i + n)); i += n; } if (i < words.length) cut.push(words.slice(i)); return cut; }
    const out = []; let cur = [];
    words.forEach((w, i) => { cur.push(w); const nx = words[i + 1]; if (cur.length >= per || /[.?!:]$/.test(w[0]) || !nx || nx[1] - w[2] > 0.45) { out.push(cur); cur = []; } });
    return out;
  }
  function captions(g, t, words, o) {
    const groups = groupsOf(words, o.per ?? 3, o.sizes);
    // a group comes up to 0.12 s before its first word, when the pause before it has that room, and stays to the next group
    const startOf = (gi) => { const G = groups[gi], prevEnd = gi ? groups[gi - 1][groups[gi - 1].length - 1][2] : -9; return G[0][1] - Math.min(0.12, Math.max(0, (G[0][1] - prevEnd) * 0.6)); };
    for (let gi = 0; gi < groups.length; gi++) {
      const G = groups[gi], lastEnd = G[G.length - 1][2], a = startOf(gi), b = gi + 1 < groups.length ? Math.min(startOf(gi + 1), lastEnd + 0.3) : lastEnd + 0.3;
      if (t < a - EPS || t >= b - EPS) continue;
      const T = { px: o.px ?? 78, weight: o.weight ?? 700, fam: o.fam || root.R.fonts.display, fill: o.fill || '#ffffff' }, maxW = o.maxW ?? 840;
      const widthAt = (px) => { const S = { ...T, px }, sp = measure(g, ' ', S); return G.reduce((s, w) => s + measure(g, w[0], S), 0) + sp * (G.length - 1); };
      if (widthAt(T.px) > maxW) T.px = Math.floor((T.px * maxW) / widthAt(T.px));
      const sp = measure(g, ' ', T), ws = G.map((w) => measure(g, w[0], T)), total = ws.reduce((s, w) => s + w, 0) + sp * (G.length - 1);
      const x0 = (o.x ?? W / 2) - total / 2, lefts = []; let cx = x0; ws.forEach((w) => { lefts.push(cx); cx += w + sp; });
      const k = Spring.unit(t - a, 'snappy'), sc = lerp(0.9, 1, k), y = o.y, lift = T.px * 0.34;
      g.save(); g.translate(o.x ?? W / 2, y - lift); g.scale(sc, sc); g.translate(-(o.x ?? W / 2), -(y - lift));
      g.globalAlpha *= Math.min(clamp((t - a) / 0.1), clamp((b - t) / 0.1));          // 3 frames in and 3 frames out: a group that changes in one frame is a pop for the gate
      let said = -1; G.forEach((w, i) => { if (t >= w[1] - EPS) said = i; });
      G.forEach((w, i) => type(g, w[0], lefts[i], y, T));
      if (said >= 0 && o.box) {                                                     // the box slides from word to word: a jump would read as a pop
        const keysL = G.slice(0, said + 1).map((w, i) => [w[1], lefts[i]]), keysR = G.slice(0, said + 1).map((w, i) => [w[1], lefts[i] + ws[i]]);
        const bl = Spring.to(t, keysL, 'snappy'), br = Spring.to(t, keysR, 'snappy'), pad = T.px * 0.16, grow = clamp((t - G[0][1] + F) / (3 * F));
        g.save(); g.globalAlpha *= grow; g.fillStyle = o.box; g.beginPath(); g.roundRect(bl - pad, y - T.px * 0.9, br - bl + 2 * pad, T.px * 1.18, T.px * 0.2); g.fill();
        g.clip(); G.forEach((w, i) => type(g, w[0], lefts[i], y, { ...T, fill: o.boxInk || '#15181d' }));    // the words are dark where the box is, wherever it is
        g.restore();
      }
      g.restore();
      return G;
    }
    return null;
  }

  root.M = { F, BPM, beat, beatAt, shotAt, coldOpen, punchIn, zoomAt, tick, flash, pulseCuts, shake, slam, slamText, slamWords, fmt, count, meter, odometer, needle, gauge, warp, shockChart, wipe, captions, groupsOf };
})(window);
