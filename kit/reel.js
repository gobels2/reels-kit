// reel.js: small helpers for a 1080 x 1920 Reel drawn on a 2D canvas as a pure function of time.
// Load it after springs.js. Everything hangs on window.R. No brand in here: colours and fonts come from the caller.
(function (root) {
  const W = 1080, H = 1920;
  // Words and the thing to do stay inside SAFE. Instagram covers the rest: its top bar, the caption and
  // handle at the bottom, the buttons on the right from about y 880 down (engine/references/vertical.md).
  // Meta's ad zones are stricter at the bottom (35 %): keep the call above y 1250 if the Reel may be boosted.
  const SAFE = { x0: 70, x1: 940, y0: 270, y1: 1400 };

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  /** 0..1: how far t is through [a, b]. */
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = {
    out: (k) => 1 - Math.pow(1 - clamp(k), 3),
    in: (k) => Math.pow(clamp(k), 3),
    io: (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; },
  };
  /** mulberry32: seeded, so a frame never depends on the frame before it. */
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  /** Mix two #rrggbb colours: k = 0 gives a, k = 1 gives b. */
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * clamp(k)).toString(16).padStart(2, '0')).join(''); };
  const rgba = (c, a) => { const [r, gg, b] = hex(c); return `rgba(${r},${gg},${b},${a})`; };

  // ---- type. o: { px, weight = 700, fam = R.fonts.display, fill, align = 'left', alpha = 1, ls = -0.012 (em), stroke, lw } ----
  // fam: a CSS font list. The default is R.fonts.display, and a brand file can set R.fonts to its own type.
  // ls: on a canvas, bold type tighter than about -0.012 em starts to touch.
  const SYSTEM = '"Segoe UI", "Helvetica Neue", Arial, sans-serif', fonts = { display: SYSTEM, text: SYSTEM };
  const setType = (g, o) => { g.font = `${o.weight || 700} ${o.px}px ${o.fam || fonts.display}`; g.letterSpacing = ((o.ls ?? -0.012) * o.px).toFixed(2) + 'px'; g.textBaseline = 'alphabetic'; };
  const measure = (g, s, o) => { g.save(); setType(g, o); const w = g.measureText(s).width; g.restore(); return w; };
  function type(g, s, x, y, o) {
    g.save(); setType(g, o); g.textAlign = o.align || 'left'; g.globalAlpha *= o.alpha ?? 1;
    if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.lw || 4; g.strokeStyle = o.stroke; g.strokeText(s, x, y); }
    g.fillStyle = o.fill; g.fillText(s, x, y); g.restore();
  }
  const asParts = (p) => (typeof p === 'string' ? [[p, {}]] : p);
  /** A row of parts on one baseline: [[text, { fill, weight, fam }], ...]. Parts share the row's px. */
  const rowWidth = (g, parts, o) => asParts(parts).reduce((a, [s, p]) => a + measure(g, s, { ...o, ...p }), 0);
  function row(g, parts, x, y, o) {
    parts = asParts(parts);
    const ws = parts.map(([s, p]) => measure(g, s, { ...o, ...p })), total = ws.reduce((a, b) => a + b, 0);
    let cx = o.align === 'center' ? x - total / 2 : o.align === 'right' ? x - total : x;
    parts.forEach(([s, p], i) => { type(g, s, cx, y, { ...o, ...p, align: 'left' }); cx += ws[i]; });
    return total;
  }
  /** The largest size, up to o.px, at which the row is no wider than maxW. */
  const fit = (g, parts, o, maxW) => { const w = rowWidth(g, parts, o); return w <= maxW ? o.px : Math.floor((o.px * maxW) / w); };
  /** A row that rises into place from behind its own lower edge at t0. With t1, it lifts and fades out (OUT seconds). */
  const OUT = 0.26;                                               // the fade is linear: an eased 4-frame exit reads as a pop in the gate
  function rise(g, t, t0, t1, parts, x, y, o) {
    if (t < t0 || (t1 != null && t >= t1 + OUT)) return;
    const k = Spring.unit(t - t0, o.spring || 'snappy'), out = t1 == null ? 0 : seg(t, t1, t1 + OUT), h = o.px * 1.22;
    g.save(); g.beginPath(); g.rect(0, y - o.px * 0.96, W, h); g.clip();
    row(g, parts, x, y + (1 - k) * h - out * h * 0.45, { ...o, alpha: (o.alpha ?? 1) * (1 - out) });
    g.restore();
  }

  /** Like rise, but the words come up one after the other (o.stagger seconds apart, 0.06 by default). */
  function riseWords(g, t, t0, t1, parts, x, y, o) {
    if (t < t0 || (t1 != null && t >= t1 + OUT)) return;
    const words = [];                                               // each word keeps its part's style and its trailing space
    for (const [s, p] of asParts(parts)) for (const w of s.match(/\s*\S+\s*/g) || []) words.push([w, p]);   // a part's leading space stays with its first word
    const ws = words.map(([s, p]) => measure(g, s, { ...o, ...p })), total = ws.reduce((a, b) => a + b, 0);
    let cx = o.align === 'center' ? x - total / 2 : o.align === 'right' ? x - total : x;
    const out = t1 == null ? 0 : seg(t, t1, t1 + OUT), h = o.px * 1.22, step = o.stagger ?? 0.06;
    g.save(); g.beginPath(); g.rect(0, y - o.px * 0.96, W, h); g.clip();
    words.forEach(([s, p], i) => { const k = Spring.unit(t - t0 - i * step, o.spring || 'snappy'); if (k > 0) type(g, s, cx, y + (1 - k) * h - out * h * 0.45, { ...o, ...p, align: 'left', alpha: (o.alpha ?? 1) * (1 - out) }); cx += ws[i]; });
    g.restore();
  }

  root.R = { W, H, SAFE, fonts, clamp, lerp, seg, ease, rng, hex, mix, rgba, setType, measure, type, row, rowWidth, fit, rise, riseWords, OUT };
})(window);
