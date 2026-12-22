// brand.js: the example brand. A plain moving background, a card, seven colours and the fonts of the system.
// Copy this folder, change the values, and point "brand" in kit/config.json at your copy.
// Load it after reel.js. Everything hangs on window.BRAND, and every value is a pure function of its arguments.
(function (root) {
  const { W, H, mix, rgba, clamp, fonts } = root.R;

  fonts.display = fonts.text = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

  const C = {
    ink: '#15181d',        // words and lines on a light ground
    paper: '#ffffff',      // words on the dark ground
    card: '#ffffff',
    night: '#1f2b3a',      // the ground at the start
    day: '#cbd8e4',        // the ground at the call
    gain: '#37c58b',       // what comes back
    loss: '#ff6b5e',       // what is lost
    lossInk: '#b93226',    // the same, dark enough for a white card
  };

  /** The ground: one flat colour with wide diagonal bands that drift, so no frame is still.
   *  o: { t, day: 0 (night) to 1 (day), speed: pixels a second }. */
  function background(g, o) {
    const day = clamp(o.day ?? 0), base = mix(C.night, C.day, day), band = mix(base, day > 0.5 ? '#ffffff' : '#5d7da0', day > 0.5 ? 0.6 : 0.3);
    const step = 360, lean = 420, off = ((o.t ?? 0) * (o.speed ?? 90)) % step;
    g.fillStyle = base; g.fillRect(-60, -60, W + 120, H + 120);                  // wider than the frame: a shake shows no edge
    g.fillStyle = band;
    for (let x = -lean - 2 * step + off; x < W + step; x += step) {
      g.beginPath(); g.moveTo(x + lean, -60); g.lineTo(x + lean + step / 2, -60); g.lineTo(x + step / 2, H + 60); g.lineTo(x, H + 60); g.fill();
    }
  }

  /** A card. o: { fill, r: corner, shadow: how far down its soft shadow lies (0: none) }. */
  function plate(g, x, y, w, h, o = {}) {
    const r = o.r ?? 40, drop = o.shadow ?? 18;
    if (drop) { g.fillStyle = rgba('#000000', 0.22); g.beginPath(); g.roundRect(x, y + drop, w, h, r); g.fill(); }
    g.fillStyle = o.fill || C.card; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  }

  root.BRAND = { C, background, plate };
})(window);
