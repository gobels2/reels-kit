// moves-demo: every move of kit/moves.js in one short film on the 155 bpm grid. A test and an example to copy from,
// not a reel to post. Its numbers are invented: 34 hours a month x 12 months = 408 hours a year (STORYBOARD.md).
(function () {
  const { W, H, clamp, lerp, seg, ease, rgba, type, rise, riseWords, fit } = R;
  const { C, background, plate } = BRAND;
  const g = document.getElementById('c').getContext('2d');
  const b = M.beat, F = M.F, TAU = Math.PI * 2;

  // ---- times: every scene start and every hit is on a beat (155 bpm), except the cold open, which counts in frames
  const CO = { t0: 0, n: 3, each: 9 * F, black: 6 * F };             // over at 1.1 s
  const W1 = b(3), W2 = b(4), W3 = b(5), RUN = b(6), LAND = b(9);
  const DIAL = b(12), P1 = b(16), P2 = b(18), CHART = b(22), SHOCK = b(26), WIPE = b(30), CALL = b(38), END = b(45);
  window.FILM_DURATION = END;
  window.CUTS = [...M.coldOpen.cuts(CO), W1, W2, W3, DIAL, CHART, WIPE, CALL, ...M.pulseCuts([LAND, P1, P2, SHOCK])];   // a flash or a tick ends 2 frames later: that end is a hit too
  window.HOLDS = [M.coldOpen.hold(CO)];

  const big = (s, y, px, fill) => type(g, s, 540, y, { px: fit(g, s, { px }, 900), fill, align: 'center' });
  const label = (t, t0, t1, s, y, fill) => rise(g, t, t0, t1, s, 540, y, { px: 46, ls: 0.1, fill, align: 'center' });
  /** Light that crosses a card: a card that holds for more than a second needs a move of its own. */
  function light(x, y, w, h, r, k, fill) {
    const lean = h * 0.3, a = x - 300 - lean + (w + 600 + lean) * k;
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = fill;
    g.beginPath(); g.moveTo(a + lean, y); g.lineTo(a + lean + 180, y); g.lineTo(a + 180, y + h); g.lineTo(a, y + h); g.fill(); g.restore();
  }

  // ---- 1. the cold open: three shots of 9 frames, then 6 dark frames
  function shot(i, push) {
    g.fillStyle = [C.loss, C.ink, C.gain][i]; g.fillRect(0, 0, W, H);
    window.TEXT_AUDIT_SKIP = true;                                 // these words flash on purpose: the text audit leaves them out
    M.zoomAt(g, 540, 940, push, () => {
      if (i === 0) { big('34 h', 960, 420, C.ink); big('a month', 1150, 150, C.ink); }
      if (i === 1) { big('408 h', 960, 400, C.loss); big('a year', 1150, 150, C.paper); }
      if (i === 2) { big('retyping', 880, 210, C.ink); big('orders', 1130, 210, C.ink); }
    });
    window.TEXT_AUDIT_SKIP = false;
  }

  // ---- 2. the hook: words that slam on the beat, a meter that runs, a hit
  function hook(t) {
    const [dx, dy] = M.shake(t, LAND, { amp: 28 });
    g.save(); g.translate(dx, dy);
    background(g, { t });
    M.slamWords(g, t, [['34 hours', W1, { fill: C.loss }]], 540, 470, { px: 180, fill: C.paper });
    M.slamWords(g, t, [['every month', W2]], 540, 640, { px: 150, fill: C.paper });
    M.slamText(g, t, W3, 'retyping orders', 540, 770, { px: 80, fill: C.paper, from: 1.25 });
    if (t >= RUN) {
      const k = Spring.unit(t - RUN, 'snappy'), v = M.count(t, RUN, LAND - RUN, 0, 408, 'in');
      g.save(); g.translate(540, 1110); g.scale(lerp(0.7, 1, k), lerp(0.7, 1, k)); g.translate(-540, -1110); g.globalAlpha *= clamp(k * 3);
      plate(g, 150, 920, 780, 390);
      M.odometer(g, v, 540, 1170, { px: 250, fill: t >= LAND ? C.lossInk : C.ink, digits: 3, lead: 0.22 });
      type(g, 'HOURS A YEAR', 540, 1262, { px: 48, ls: 0.1, fill: C.ink, align: 'center' });
      if (t >= LAND) light(150, 920, 780, 390, 40, (t - LAND) * 0.8, rgba(C.loss, 0.24));
      g.restore();
    }
    g.restore();
    M.flash(g, t, LAND, { fill: C.paper, a: 0.6 });
  }

  // ---- 3. the dial: a needle that checks itself, then a jump-cut punch-in on the red end
  function dial(t) {
    const P = M.punchIn(t, { at: [P1, P2] }), k = M.needle(t, DIAL + 0.15, 0.88);
    const wob = 0.014 * Math.sin(t * TAU * 5.5) * seg(t, DIAL + 0.9, DIAL + 1.2);             // in the red, the needle shivers
    const push = 1 + 0.06 * seg(t, DIAL, P1);                                                 // a hold needs a move of its own: the camera goes slowly nearer
    const tip = [540 + 216, 1010 + 60];                                                       // where the needle points at 0.88
    background(g, { t });
    M.zoomAt(g, tip[0], tip[1], P.s * (P.i === 0 ? push : 1 + 0.03 * seg(t, P.i === 1 ? P1 : P2, P.i === 1 ? P2 : CHART)), () => {
      M.gauge(g, 540, 1010, 300, k + wob, { ink: C.ink, face: C.card, bad: C.lossInk, shadow: 0, lit: Math.min(k, 0.88), litFill: C.loss });
    }, P.i === 0 ? tip : [540, 1000]);
    M.tick(g, P.tick);
    riseWords(g, t, DIAL + 0.05, P1 - 0.3, 'Every month.', 540, 470, { px: 150, fill: C.paper, align: 'center' });    // the words leave before the picture jumps over their place
    label(t, DIAL + 0.5, P1 - 0.3, 'HOURS THAT DO NOT RETURN', 600, C.loss);
  }

  // ---- 4. the chart that breaks
  const CALM = [31, 37, 29, 41, 34, 43, 32, 39, 36, 40, 33, 38];
  function chart(t) {
    const [dx, dy] = M.shake(t, SHOCK, { amp: 34, tau: 0.11 });
    const push = 1 + 0.035 * seg(t, CHART, SHOCK) + 0.05 * seg(t, SHOCK + 0.2, WIPE);            // the camera goes nearer all the time: after the shock nothing else moves
    background(g, { t });
    g.save(); g.translate(540 + dx, 1080 + dy); g.scale(push, push); g.translate(-540, -1080);
    plate(g, 90, 720, 900, 720, { fill: C.ink });
    M.shockChart(g, t, { x: 150, y: 790, w: 780, h: 580, vals: CALM, spike: 372, t0: CHART + 0.1, run: SHOCK - CHART - 0.2, tShock: SHOCK, line: C.gain, bad: C.loss, grid: C.paper, ink: C.ink });
    g.restore();
    riseWords(g, t, CHART + 0.05, SHOCK - 0.26, 'A normal day.', 540, 500, { px: 130, fill: C.paper, align: 'center' });
    M.slamText(g, t, SHOCK, 'Then one error.', 540, 500, { px: 125, fill: C.loss });
    M.flash(g, t, SHOCK, { fill: C.loss, a: 0.5 });
  }

  // ---- 5. before and after, on a clock that slows down and then rushes, with the spoken words as captions
  const WORDS = (() => { const s = 'Thirty-four hours a month. You get them back.'.split(' '), out = []; let t = WIPE + 0.2; for (const w of s) { const d = 0.17 + 0.02 * w.length; out.push([w, t, t + d]); t += d + (/[.]$/.test(w) ? 0.3 : 0.04); } return out; })();
  function panel(x, y, w, h, fill, mark) {
    plate(g, x, y, w, h, { fill, r: 36, shadow: 0 });
    for (let i = 0; i < 6; i++) {
      const yy = y + 96 + i * 84; g.fillStyle = rgba(C.ink, 0.18); g.beginPath(); g.roundRect(x + 60, yy, w - 250, 34, 17); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath();
      if (mark === 'x') { g.moveTo(x + w - 130, yy - 4); g.lineTo(x + w - 90, yy + 36); g.moveTo(x + w - 90, yy - 4); g.lineTo(x + w - 130, yy + 36); }
      else { g.moveTo(x + w - 136, yy + 16); g.lineTo(x + w - 116, yy + 36); g.lineTo(x + w - 84, yy - 2); }
      g.stroke();
    }
  }
  function before(t) {
    background(g, { t });
    const u = M.warp(t, [[WIPE, WIPE], [WIPE + 0.7, WIPE + 0.7], [WIPE + 1.5, WIPE + 0.95], [WIPE + 2.1, WIPE + 2.1]]);    // slow in the middle, then a rush
    const k = ease.io(seg(u, WIPE + 0.3, WIPE + 2.0));
    M.wipe(g, k, () => panel(110, 800, 860, 620, '#ffc2bb', 'x'), () => panel(110, 800, 860, 620, C.gain, 'v'), { x: 110, x1: 970, y: 800, y1: 1420, bar: C.card, ink: C.ink });
    if (k >= 1) light(110, 800, 860, 620, 36, (t - WIPE - 2.1) * 0.9, rgba(C.paper, 0.3));
    label(t, WIPE + 0.05, CALL - 0.26, k < 0.5 ? 'BY HAND' : 'IN A SYSTEM', 750, k < 0.5 ? C.loss : C.gain);
    M.captions(g, t, WORDS, { y: 520, px: 104, sizes: [4, 4], fill: C.paper, box: C.gain, boxInk: C.ink });
  }

  // ---- 6. the call, held to the end
  function call(t) {
    background(g, { t, day: ease.io(seg(t, CALL, CALL + 0.5)) });
    const k = M.slam(t, CALL, { from: 1.2 });
    g.save(); g.translate(540, 900); g.scale(k.s, k.s); g.translate(-540, -900); g.globalAlpha *= k.a;
    plate(g, 90, 560, 900, 700, { r: 44 });
    light(90, 560, 900, 700, 44, (t - CALL) / (END - CALL), rgba(C.gain, 0.24));
    type(g, 'What do you', 540, 720, { px: 104, fill: C.ink, align: 'center' });
    type(g, 'still do by hand?', 540, 840, { px: 104, fill: C.ink, align: 'center' });
    type(g, 'TELL ME ABOUT IT', 540, 960, { px: 46, ls: 0.1, fill: C.lossInk, align: 'center' });
    type(g, 'your-site.com', 540, 1090, { px: 120, fill: C.ink, align: 'center' });
    type(g, 'A sample film. The numbers are invented.', 540, 1190, { px: 38, weight: 400, fill: C.ink, align: 'center', ls: 0 });
    g.restore();
  }

  window.renderFrame = (t) => {
    t = Math.max(0, t); g.reset();
    const co = M.coldOpen(t, CO);
    if (co.i === -1) { g.fillStyle = '#101418'; g.fillRect(0, 0, W, H); return; }                // the dark beat: nothing on it
    if (co.i != null) { shot(co.i, co.push); return; }
    if (t < DIAL) hook(t); else if (t < CHART) dial(t); else if (t < WIPE) chart(t); else if (t < CALL) before(t); else call(t);
  };
})();
