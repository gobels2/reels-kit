// kit/config.mjs: reads the settings and prints them for env.sh, one value on each line, in the order of KEYS.
// The file is $REELS_USE_CONFIG when you set it, or kit/config.json, or kit/config.example.json when you have not made
// your own yet. A file that you name and that does not exist is an error: no other file takes its place.
//   workspace       where the reels are made. "~" is your home folder. A relative path starts at the repository
//   brand           the brand folder: brand.js, BRAND.md, NUMBERS.md and its fonts
//   call            the text that must be on screen for the last 2.5 s (hook-check reads it)
//   forbiddenNames  names that must never be in a film or its caption (hook-check reads it)
//   language        the page's language: how numbers are written, and what the speech model listens for
//   voice, rate     the optional edge-tts narrator
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const kit = path.dirname(fileURLToPath(import.meta.url)), repo = path.dirname(kit);
const named = process.env.REELS_USE_CONFIG, own = path.join(kit, 'config.json'), example = path.join(kit, 'config.example.json');
if (named && !fs.existsSync(named)) { console.error(`config: REELS_USE_CONFIG names a file that does not exist: ${named}`); process.exit(1); }
const file = named || (fs.existsSync(own) ? own : example);
if (!named && file === example) console.error('config: there is no kit/config.json yet, so these are the example settings');
const KEYS = ['workspace', 'brand', 'language', 'voice', 'rate'];
let config;
try { config = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { console.error(`config: ${file} is not valid JSON: ${e.message}`); process.exit(1); }
const missing = KEYS.filter((k) => typeof config[k] !== 'string' || !config[k].trim());
if (missing.length) { console.error(`config: ${file} needs a text for: ${missing.join(', ')}`); process.exit(1); }
const full = (p) => path.resolve(repo, p.replace(/^~(?=$|[\\/])/, () => os.homedir())).replaceAll('\\', '/');
console.log([path.resolve(file).replaceAll('\\', '/'), full(config.workspace), full(config.brand), config.language, config.voice, config.rate].join('\n'));
