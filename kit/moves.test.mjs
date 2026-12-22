// kit/moves.test.mjs: the parts of moves.js that are plain numbers, checked without a browser.
//   node kit/moves.test.mjs        (after scripts/install-engine: it needs the engine's springs.js; exit 1 on a failure)
// The parts that draw are checked by examples/moves-demo: the gate, the text audit and hook-check on its frames.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const load = (f) => new Function('window', 'module', fs.readFileSync(f, 'utf8'))(globalThis, undefined);
const springs = path.join(here, '..', 'engine', 'scripts', 'springs.js');
if (!fs.existsSync(springs)) { console.error('the engine is not installed: run scripts/install-engine first'); process.exit(2); }
load(springs);
load(path.join(here, 'reel.js'));
load(path.join(here, 'moves.js'));
const M = globalThis.M, F = 1 / 30;

let failed = 0;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const check = (name, ok, got) => { if (!ok) { failed++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } else console.log('ok  ', name); };

// the grid: a beat of 155 bpm on the nearest frame
check('beat(0) is 0', M.beat(0) === 0);
check('beat(4) is frame 46', near(M.beat(4) * 30, 46), M.beat(4) * 30);
check('beat(1, 4) is bar 1 = beat 4', M.beat(1, 4) === M.beat(4));
check('every beat is on a frame, at most half a frame from the true time', Array.from({ length: 60 }, (_, n) => n).every((n) => near(Math.round(M.beat(n) * 30), M.beat(n) * 30, 1e-9) && Math.abs(M.beat(n) - (n * 60) / 155) <= F / 2 + 1e-9));

// numbers as Brazil writes them
check('fmt(5678)', M.fmt(5678) === '5.678', M.fmt(5678));
check('fmt(1234567.5, dec 1)', M.fmt(1234567.5, { dec: 1 }) === '1.234.567,5', M.fmt(1234567.5, { dec: 1 }));
check('fmt with R$ and a negative', M.fmt(-1234.5, { dec: 2, pre: 'R$ ' }) === '-R$ 1.234,50', M.fmt(-1234.5, { dec: 2, pre: 'R$ ' }));
check('fmt(999) has no dot', M.fmt(999) === '999', M.fmt(999));
globalThis.document = { documentElement: { lang: 'en' } }; load(path.join(here, 'moves.js'));      // the same file on an English page
check('fmt on an English page', globalThis.M.fmt(1234567.5, { dec: 1 }) === '1,234,567.5', globalThis.M.fmt(1234567.5, { dec: 1 }));
delete globalThis.document;
check('count starts and ends on its values', M.count(1, 1, 2, 0, 408) === 0 && M.count(3, 1, 2, 0, 408) === 408 && M.count(9, 1, 2, 0, 408) === 408);
check('count lin is half way at half time', near(M.count(2, 1, 2, 0, 408, 'lin'), 204));
check('meter runs at its rate and is still before t0', M.meter(0.5, 1, 10, 7) === 7 && near(M.meter(3, 1, 10, 7), 27));

// the cold open: 3 shots of 9 frames, 6 dark frames
const CO = {};
check('coldOpen frame 0 is shot 0', M.coldOpen(0, CO).i === 0);
check('coldOpen frame 8 is shot 0, frame 9 is shot 1', M.coldOpen(8 * F, CO).i === 0 && M.coldOpen(9 * F, CO).i === 1, [M.coldOpen(8 * F, CO).i, M.coldOpen(9 * F, CO).i]);
check('coldOpen frame 26 is shot 2, frame 27 is dark', M.coldOpen(26 * F, CO).i === 2 && M.coldOpen(27 * F, CO).i === -1);
check('coldOpen frame 32 is dark, frame 33 is over', M.coldOpen(32 * F, CO).i === -1 && M.coldOpen(33 * F, CO).i === null);
check('coldOpen.cuts', JSON.stringify(M.coldOpen.cuts(CO).map((t) => Math.round(t * 30))) === '[9,18,27,33]', M.coldOpen.cuts(CO));
check('coldOpen.end and hold', near(M.coldOpen.end(CO), 1.1) && near(M.coldOpen.hold(CO)[0], 0.9) && near(M.coldOpen.hold(CO)[1], 1.1));
check('coldOpen push grows inside a shot', M.coldOpen(0, CO).push === 1 && M.coldOpen(8 * F, CO).push > 1.03);
check('shotAt', M.shotAt(0.5, [1, 2]).i === -1 && M.shotAt(1, [1, 2]).i === 0 && M.shotAt(2.4, [1, 2]).i === 1 && near(M.shotAt(2.4, [1, 2]).u, 0.4));

// the punch-in and its tick
const P = { at: [2, 3] };
check('punchIn sizes', M.punchIn(1.99, P).s === 1 && M.punchIn(2, P).s === 1.6 && M.punchIn(3, P).s === 2.6 && M.punchIn(9, P).s === 2.6);
check('punchIn tick is 2 frames', M.punchIn(2, P).tick === 1 && M.punchIn(2 + F, P).tick === 1 && M.punchIn(2 + 2 * F, P).tick === 0 && M.punchIn(1.9, P).tick === 0);
check('pulseCuts gives the start and the end', JSON.stringify(M.pulseCuts([3, 6]).map((t) => Math.round(t * 30))) === '[90,92,180,182]', M.pulseCuts([3, 6]));

// hits
check('slam is not there before t0, and is at size 1 after it lands', M.slam(0.9, 1).a === 0 && M.slam(1, 1).a > 0 && near(M.slam(3, 1).s, 1, 1e-3) && M.slam(3, 1).a === 1);
check('slam starts large', M.slam(1, 1).s === 1.5 && M.slam(1 + 2 * F, 1).s < 1.5 && M.slam(1 + 2 * F, 1).s > 1);
check('shake is zero before the hit and dies away', M.shake(0.9, 1).join() === '0,0' && Math.hypot(...M.shake(1.01, 1)) > 2 && M.shake(2.5, 1).join() === '0,0');
check('shake is the same when asked two times', M.shake(1.05, 1).join() === M.shake(1.05, 1).join());

// the dial
check('needle: zero before, the end of the scale after the sweep, then its value', M.needle(1, 1, 0.4) === 0 && near(M.needle(1 + 12 * F, 1, 0.4), 1, 1e-6) && near(M.needle(4, 1, 0.4), 0.4, 1e-3), [M.needle(1 + 12 * F, 1, 0.4), M.needle(4, 1, 0.4)]);
check('needle goes a little past its value', Math.min(...Array.from({ length: 90 }, (_, i) => M.needle(1.4 + i * F, 1, 0.4))) < 0.4);

// time
const K = [[1, 1], [2, 2], [3, 2], [4, 4]];
check('warp: its own clock before and after, a freeze, a rush', M.warp(0.5, K) === 0.5 && near(M.warp(1.5, K), 1.5) && near(M.warp(2.5, K), 2) && near(M.warp(3.5, K), 3) && near(M.warp(5, K), 5));

// captions: the groups
const W = [['Muitas', 0, 0.2], ['horas', 0.2, 0.5], ['por', 0.5, 0.6], ['dia.', 0.6, 1.0], ['Isso', 1.3, 1.5], ['volta.', 1.5, 1.9], ['E', 2.6, 2.7], ['muito.', 2.7, 3.1]];
const G = M.groupsOf(W, 3).map((g) => g.map((w) => w[0]).join(' '));
check('captions: 3 words a group, a new group after a full stop and after a pause', JSON.stringify(G) === '["Muitas horas por","dia.","Isso volta.","E muito."]', G);
const G2 = M.groupsOf(W, 3, [1, 3, 2]).map((g) => g.map((w) => w[0]).join(' '));
check('captions: groups by given sizes, and the rest as a last group', JSON.stringify(G2) === '["Muitas","horas por dia.","Isso volta.","E muito."]', G2);

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
