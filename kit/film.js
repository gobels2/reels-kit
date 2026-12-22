// film.js: the reel. Starter, replace it with the storyboard. Every frame is a pure function of t (seconds):
// no state between frames, no Math.random, no clock. The hook is a loss with a number, whole at 1.5 s (SKILL.md).
// examples/moves-demo/film.js uses every move of moves.js, with the checks it had to pass.
(function () {
  const { rise } = R, { C } = BRAND, g = document.getElementById('c').getContext('2d'), b = M.beat;
  const HIT = b(2), LAND = b(4), END = b(16);                  // every scene change and every hit is on the 155 bpm grid
  window.FILM_DURATION = END;
  window.CUTS = [HIT, ...M.pulseCuts([LAND])];                 // every hard change, and both ends of a flash
  window.renderFrame = (t) => {
    t = Math.max(0, t); g.reset();
    const [dx, dy] = M.shake(t, LAND);
    g.save(); g.translate(dx, dy);
    BRAND.background(g, { t });
    rise(g, t, -1, null, 'The number you lose', 540, 470, { px: 100, fill: C.paper, align: 'center' });
    M.slamText(g, t, HIT, 'in the first second', 540, 620, { px: 100, fill: C.loss });
    M.odometer(g, M.count(t, HIT, LAND - HIT, 0, 408, 'in'), 540, 1000, { px: 260, fill: C.paper, digits: 3, lead: 0.25 });
    g.restore();
    M.flash(g, t, LAND, { fill: C.paper, a: 0.6 });
  };
})();
