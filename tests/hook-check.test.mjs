// hook-check must find what a viewer can read, however the film draws it.
//   source kit/env.sh && node --test tests/*.test.mjs
// Each test draws a very short film with the kit's own moves and runs the real hook-check on it, in headless Chrome.
// It needs the engine, and a workspace that has playwright-core (scripts/smoke.ps1 or one kit/new-reel.sh makes it).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url))), workspace = process.env.REELS_WS || '';
let reel;

before(() => {
  assert.ok(fs.existsSync(path.join(repo, 'engine', 'scripts', 'serve.mjs')), 'install the engine first: scripts/install-engine');
  assert.ok(fs.existsSync(path.join(workspace, 'node_modules', 'playwright-core')), 'run `source kit/env.sh` and make one reel first: this test uses the workspace of REELS_WS');
  reel = fs.mkdtempSync(path.join(workspace, 'test-hook-check-'));       // inside the workspace: node finds playwright-core there
  for (const f of ['reel.js', 'moves.js', 'film.html', 'hook-check.mjs']) fs.copyFileSync(path.join(repo, 'kit', f), path.join(reel, f));
  for (const f of ['serve.mjs', 'springs.js']) fs.copyFileSync(path.join(repo, 'engine', 'scripts', f), path.join(reel, f));
  for (const f of ['brand', 'audio']) fs.mkdirSync(path.join(reel, f));
  fs.copyFileSync(path.join(repo, 'brands', 'example', 'brand.js'), path.join(reel, 'brand', 'brand.js'));
});
after(() => { if (reel) fs.rmSync(reel, { recursive: true, force: true }); });

/** Run hook-check on a film of 1.2 s. draw: the code of one frame, with g and t. Returns { code, line(name), all }. */
function check(draw, { config = { call: '', forbiddenNames: ['Acme Stores'] }, cuts = [], bom = false, configFile = 'config.json', files = {} } = {}) {
  fs.writeFileSync(path.join(reel, 'film.js'), `(() => { const g = document.getElementById('c').getContext('2d'), O = { px: 90, fill: '#ffffff', align: 'center' };
    window.FILM_DURATION = 1.2; window.CUTS = ${JSON.stringify(cuts)}; window.renderFrame = (t) => { g.reset(); g.fillStyle = '#1f2b3a'; g.fillRect(0, 0, 1080, 1920); ${draw} }; })();`);
  if (config) fs.writeFileSync(path.join(reel, configFile), (bom ? '\uFEFF' : '') + JSON.stringify(config));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(reel, name), text);
  const run = spawnSync(process.execPath, ['hook-check.mjs'], { cwd: reel, encoding: 'utf8', env: { ...process.env, W: '1080', H: '1920', REELS_CONFIG: path.join(reel, configFile) } });
  for (const name of Object.keys(files)) fs.rmSync(path.join(reel, name));
  const all = run.stdout + run.stderr;
  return { code: run.status, all, line: (name) => all.split(/\r?\n/).filter((l) => l.slice(5).startsWith(name)).join('\n') };
}
const mustFind = (result) => { assert.match(result.line('NAMES'), /^FAIL/, result.all); assert.equal(result.code, 1); };

test('a name in riseWords is found', () => mustFind(check(`R.riseWords(g, t, 0, null, 'We work with Acme Stores', 540, 600, { ...O, px: 70 });`)));
test('a name in slamWords is found', () => mustFind(check(`M.slamWords(g, t, [['Acme', 0.2], ['Stores', 0.5]], 540, 600, O);`)));
test('a name in captions is found', () => mustFind(check(`M.captions(g, t, [['for', 0, 0.2], ['Acme', 0.2, 0.5], ['Stores', 0.5, 1]], { y: 600, box: '#37c58b' });`)));
test('a name that two captions share is found', () => mustFind(check(`M.captions(g, t, [['for', 0, 0.2], ['Acme', 0.2, 0.5], ['Stores', 0.5, 0.8], ['today', 0.8, 1.1]], { y: 600, sizes: [2, 2] });`)));
test('a name over two rows is found', () => mustFind(check(`R.type(g, 'only at Acme', 540, 600, O); R.type(g, 'Stores', 540, 720, O);`)));
test('a name that is drawn from right to left is found', () => mustFind(check(`R.type(g, 'Stores', 560, 600, { ...O, align: 'left' }); R.type(g, 'and', 540, 900, O); R.type(g, 'Acme', 540, 600, { ...O, align: 'right' });`)));
test('a name that is drawn letter by letter is found', () => mustFind(check(`[...'ACME'].forEach((c, i) => R.type(g, c, 200 + 70 * i, 600, O)); R.type(g, 'stores', 700, 600, O);`)));
test('letters with an outline and a shadow are read once', () => mustFind(check(`[...'ACME'].forEach((c, i) => { R.type(g, c, 208 + 70 * i, 608, O); R.type(g, c, 200 + 70 * i, 600, { ...O, stroke: '#000000' }); }); R.type(g, 'stores', 700, 600, O);`)));
test('accents and signs do not hide a name', () => mustFind(check(`R.type(g, 'Ácme-Stores', 540, 600, O);`)));

test('one word of a name is not the name', () => {
  assert.match(check(`R.riseWords(g, t, 0, null, 'Many stores, no acme', 540, 600, { ...O, px: 70 });`).line('NAMES'), /^PASS/);
});
test('a very short name is not found inside other words', () => {
  const config = { call: '', forbiddenNames: ['X&Y'] };
  assert.match(check(`R.type(g, 'a box yard in the galaxy', 540, 600, O);`, { config }).line('NAMES'), /^PASS/);
  mustFind(check(`R.type(g, 'at X&Y now', 540, 600, O);`, { config }));
});
test('a name in the script or in the post is found, over two rows too', () => {
  mustFind(check('', { files: { 'audio/script.txt': 'We work with Acme\nStores.\n' } }));
  mustFind(check('', { files: { 'POSTS.md': 'With Acme Stores, and no fenced block.\n' } }));
  mustFind(check('', { files: { 'POSTS.md': '```\nWe helped Acme\nStores this year\n```\n' } }));
});
test('the example settings do not give a pass for the names', () => {
  assert.match(check(`R.type(g, 'hello', 540, 600, O);`, { configFile: 'config.example.json' }).line('NAMES'), /^WARN/);
});

test('the call is found when it is drawn word by word', () => {
  assert.match(check(`M.slamWords(g, t, [['write', -1], ['to', -1], ['me', -1]], 540, 600, O);`, { config: { call: 'write to me', forbiddenNames: ['Acme Stores'] } }).line('CALL'), /^PASS/);
});

test('a declared change on a still picture fails', () => {
  const result = check(`R.type(g, 'still', 540, 600, O);`, { cuts: [0.3, 0.6, 0.9] });
  assert.match(result.line('CHANGES'), /^FAIL.*0\.30, 0\.60, 0\.90/);
  assert.equal(result.code, 1);
});
test('a declared change that is on the picture passes', () => {
  assert.match(check(`if (t >= 0.3) g.fillStyle = '#ffffff'; if (t >= 0.6) g.fillStyle = '#ff6b5e'; if (t >= 0.9) g.fillStyle = '#37c58b'; g.fillRect(0, 0, 1080, 1920);`, { cuts: [0.3, 0.6, 0.9] }).line('CHANGES'), /^PASS/);
});

test('an empty table of numbers is not a source', () => {
  const template = fs.readFileSync(path.join(repo, 'kit', 'STORYBOARD.md'), 'utf8'), draw = `R.type(g, '408 h', 540, 600, O);`;
  assert.match(check(draw, { files: { 'STORYBOARD.md': template } }).line('SOURCES'), /^FAIL/);
  assert.match(check(draw, { files: { 'STORYBOARD.md': template.replace('|---|---|---|\n\n## Reference', '|---|---|---|\n| 408 h | Example | invented |\n\n## Reference') } }).line('SOURCES'), /^PASS/);
});

test('settings with a byte order mark are read', () => mustFind(check(`R.type(g, 'Acme Stores', 540, 600, O);`, { bom: true })));
test('settings that do not exist stop the check with one line', () => {
  const result = check('', { config: null, configFile: 'absent.json' });
  assert.equal(result.code, 2);
  assert.match(result.all, /^hook-check: cannot read the settings: [^\n]*\n$/);
});
