// probe.mjs: why does the film not reach READY? Loads film.html the way the render scripts do and prints
// every console line and page error, then the state of the page.   node probe.mjs [seconds=6]
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';
const wait = Number(process.argv[2] || 6) * 1000, FILM = process.env.FILM || 'film.html';
const { srv, url } = await serve('.');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('console', (m) => console.log(`[console.${m.type()}]`, m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message, '\n', (e.stack || '').split('\n').slice(0, 4).join('\n')));
page.on('requestfailed', (r) => console.log('[requestfailed]', r.url(), r.failure()?.errorText));
page.on('response', (r) => { if (r.status() >= 400) console.log('[http ' + r.status() + ']', r.url()); });
await page.goto(url + '/' + FILM);
await page.waitForTimeout(wait);
console.log(await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2'), info = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return { READY: window.READY === true, renderFrame: typeof window.renderFrame, duration: window.FILM_DURATION,
    fonts: [...document.fonts].map((f) => `${f.family} ${f.stretch} ${f.status}`), webgl2: !!gl, gpu: gl && info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null };
}));
await browser.close(); srv.close();
