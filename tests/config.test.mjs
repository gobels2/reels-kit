// env.sh must use the settings that are true now, and never another file in silence.
//   node --test tests/*.test.mjs
// Each test sources a copy of kit/env.sh in a temp folder, so your own kit/config.json is not read or changed.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const kit = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'kit');
// on Windows "bash" alone can be the one of WSL: use the one that comes with Git
const bash = process.platform === 'win32' ? path.join(execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), '..', '..', '..', 'bin', 'bash.exe') : 'bash';
const example = JSON.parse(fs.readFileSync(path.join(kit, 'config.example.json'), 'utf8'));
let folder;

beforeEach(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'reels kit test '));       // a path with spaces, on purpose
  fs.mkdirSync(path.join(folder, 'kit'));
  for (const f of ['env.sh', 'config.mjs', 'config.example.json']) fs.copyFileSync(path.join(kit, f), path.join(folder, 'kit', f));
  fs.writeFileSync(path.join(folder, 'own.json'), JSON.stringify({ ...example, workspace: './own', language: 'pt-BR' }));
});
afterEach(() => fs.rmSync(folder, { recursive: true, force: true }));

const SHOW = 'echo "$(basename "$REELS_CONFIG") $(basename "$REELS_WS") $REELS_LANG"';
function run(script) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('REELS_')));
  const r = spawnSync(bash, ['-c', script], { cwd: folder, encoding: 'utf8', env });
  return { code: r.status, lines: r.stdout.trim().split(/\r?\n/), err: r.stderr };
}

test('with no config.json, the example is used and a message says so', () => {
  const r = run(`source kit/env.sh; ${SHOW}`);
  assert.deepEqual(r.lines, ['config.example.json reels-workspace en']);
  assert.match(r.err, /there is no kit\/config\.json yet/);
});
test('a config.json that is made later is used by the next source, in the same shell', () => {
  assert.deepEqual(run(`source kit/env.sh; ${SHOW}; cp own.json kit/config.json; source kit/env.sh; ${SHOW}`).lines, ['config.example.json reels-workspace en', 'config.json own pt-BR']);
});
test('a script that is started from the shell sees the new config.json too', () => {
  assert.deepEqual(run(`source kit/env.sh; cp own.json kit/config.json; bash -c 'source kit/env.sh; ${SHOW}'`).lines, ['config.json own pt-BR']);
});
test('REELS_USE_CONFIG and REELS_USE_WS win, and stop when they are unset', () => {
  assert.deepEqual(run(`export REELS_USE_CONFIG=own.json REELS_USE_WS=./elsewhere; source kit/env.sh; ${SHOW}; unset REELS_USE_CONFIG REELS_USE_WS; source kit/env.sh; ${SHOW}`).lines,
    ['own.json elsewhere pt-BR', 'config.example.json reels-workspace en']);
});
test('a named file that does not exist stops, and leaves no old settings', () => {
  const r = run(`source kit/env.sh; export REELS_USE_CONFIG=absent.json; source kit/env.sh; echo "exit $? [\${REELS_CONFIG:-}]"`);
  assert.deepEqual(r.lines, ['exit 1 []']);
  assert.match(r.err, /REELS_USE_CONFIG names a file that does not exist: absent\.json/);
});
test('a byte order mark is accepted, and bad JSON is one line', () => {
  fs.writeFileSync(path.join(folder, 'kit', 'config.json'), '\uFEFF' + JSON.stringify(example));
  assert.deepEqual(run(`source kit/env.sh; ${SHOW}`).lines, ['config.json reels-workspace en']);
  fs.writeFileSync(path.join(folder, 'kit', 'config.json'), '{ "workspace": ');
  const r = run('source kit/env.sh; echo "exit $?"');
  assert.deepEqual(r.lines, ['exit 1']);
  assert.match(r.err, /config\.json is not valid JSON/);
});
