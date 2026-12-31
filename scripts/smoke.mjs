import { setTimeout as delay } from 'node:timers/promises';
import { products } from './home.mjs';
import { chromium } from 'playwright';

// Opens the five demos and the five examples of a site built with subpaths (npm run preview or a
// deployment) in Chromium and checks that each one loads without errors, shows its poster and
// advances the sequence on scroll. examples/test/pages.mjs checks the example texts in depth.
const demos = ['html', 'react', 'next', 'angular', 'vue'];
const pages = [...demos, ...products.map(slug => `examples/${slug}`)];
const usage = 'Uso: npm run smoke -- [URL]  (por defecto http://127.0.0.1:8000)';
const timeout = Number(process.env.SMOKE_TIMEOUT_MS) || 15000;
// Frame files are held back until the poster has been checked, so the canvas cannot cover it.
const frame = /\/frame-\d+\.\w+$/;

const args = process.argv.slice(2);
let base;
try {
  base = new URL(args[0] ?? 'http://127.0.0.1:8000');
} catch {}
if (args.length > 1 || !['http:', 'https:'].includes(base?.protocol)) {
  console.error(usage);
  process.exit(1);
}
if (!base.pathname.endsWith('/')) base.pathname += '/';

// A small copy of the canvas: enough to tell whether it is blank or which frame it shows.
function sample() {
  const canvas = document.querySelector('canvas');
  if (!canvas || !canvas.width || !canvas.height) return null;
  const copy = document.createElement('canvas');
  copy.width = 32;
  copy.height = 18;
  const ctx = copy.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, copy.width, copy.height);
  return Array.from(ctx.getImageData(0, 0, copy.width, copy.height).data);
}

const drawn = pixels => pixels?.some((value, i) => i % 4 === 3 && value > 0);
// Mean difference per channel, from 0 to 255. A different frame of the same scene changes it clearly.
const distance = (a, b) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;

// A stalled page never answers an evaluation, so every browser call gets a deadline in Node.
async function within(promise) {
  let timer;
  const expired = new Promise((_, reject) => timer = setTimeout(
    () => reject(new Error(`el navegador no responde en ${timeout} ms`)), timeout));
  try {
    return await Promise.race([promise, expired]);
  } finally {
    clearTimeout(timer);
  }
}

// Samples the canvas until it matches or the timeout expires.
async function poll(page, matches) {
  const deadline = Date.now() + timeout;
  do {
    const pixels = await within(page.evaluate(sample));
    if (matches(pixels)) return pixels;
    await delay(100);
  } while (Date.now() < deadline);
  return null;
}

// Samples the canvas every half second until two samples in a row match and are the same image.
async function steady(page, matches) {
  const deadline = Date.now() + timeout;
  let last = null;
  do {
    const pixels = await within(page.evaluate(sample));
    if (matches(pixels) && last && distance(last, pixels) <= 1) return pixels;
    last = matches(pixels) ? pixels : null;
    await delay(500);
  } while (Date.now() < deadline);
  return null;
}

// The poster or the canvas must show on screen: hiding it has to change the pixels of its visible area.
async function contributes(page, element) {
  if (!element) return false;
  const clip = await within(element.evaluate(el => {
    const box = el.getBoundingClientRect();
    const x = Math.max(0, box.left);
    const y = Math.max(0, box.top);
    return { x, y, width: Math.min(innerWidth, box.right) - x, height: Math.min(innerHeight, box.bottom) - y };
  }));
  if (clip.width <= 0 || clip.height <= 0) return false;
  const shown = await within(page.screenshot({ clip, timeout }));
  const style = await within(element.evaluate(el => {
    const style = el.getAttribute('style');
    el.style.visibility = 'hidden';
    return style;
  }));
  try {
    return !shown.equals(await within(page.screenshot({ clip, timeout })));
  } finally {
    await within(element.evaluate((el, style) => style === null ? el.removeAttribute('style') : el.setAttribute('style', style), style));
  }
}

// The poster must be loaded, inside the viewport, not hidden by itself or an ancestor, not covered by a
// drawn canvas and visible on screen. A complete poster may reach the screen a moment later, so the whole
// condition is retried until the timeout expires.
async function showsPoster(page) {
  const deadline = Date.now() + timeout;
  do {
    const poster = await page.waitForFunction(() => [...document.images].find(img => {
      const box = img.getBoundingClientRect();
      return /\/poster\.\w+$/.test(new URL(img.currentSrc || img.src).pathname) && img.complete &&
        img.naturalWidth > 0 && box.width > 0 && box.height > 0 && box.right > 0 && box.bottom > 0 &&
        box.left < innerWidth && box.top < innerHeight &&
        img.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    }), null, { timeout: Math.max(1, deadline - Date.now()) }).catch(() => null);
    // Evidence only counts when the whole attempt finished before the deadline.
    const shown = poster && !drawn(await within(page.evaluate(sample))) && await contributes(page, poster);
    await poster?.dispose();
    if (shown && Date.now() <= deadline) return true;
    await delay(100);
  } while (Date.now() < deadline);
  return false;
}

// Returns the reason the demo fails, or nothing when it passes.
async function inspect(page, url, release) {
  // Frames are held back, so a frame in an eager <img> would hold the load event too.
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout }).catch(() => null);
  if (!response?.ok()) return 'la página no carga';

  if (!await showsPoster(page)) return 'no muestra el póster cargado';

  release();
  if (!await page.waitForLoadState('load', { timeout }).then(() => true, () => false)) return 'la página no carga';
  if (!await poll(page, pixels => drawn(pixels))) return 'el canvas no dibuja ningún frame';
  // Without scrolling, the canvas must settle on one frame instead of playing on its own.
  const start = await steady(page, drawn);
  if (!start) return 'el canvas cambia sin hacer scroll';

  // Scroll to the middle of the tall element that holds the sticky canvas.
  const [before, after] = await within(page.evaluate(async () => {
    const before = scrollY;
    let el = document.querySelector('canvas');
    while (el && el.offsetHeight <= innerHeight + 1) el = el.parentElement;
    if (el) scrollTo(0, el.getBoundingClientRect().top + scrollY + (el.offsetHeight - innerHeight) / 2);
    await new Promise(requestAnimationFrame);
    return [before, scrollY];
  }));
  if (after <= before) return 'la página no se desplaza al hacer scroll';
  if (!await poll(page, pixels => drawn(pixels) && distance(start, pixels) > 1)) return 'el canvas no cambia al hacer scroll';
  // The frames must reach the screen, not only the canvas bitmap.
  if (!await contributes(page, await within(page.$('canvas')))) return 'el canvas no se ve en pantalla';

  // Scrolling back must bring back the first frame and keep it: playback follows the scroll.
  await within(page.evaluate(async y => {
    scrollTo(0, y);
    await new Promise(requestAnimationFrame);
  }, before));
  if (!await steady(page, pixels => drawn(pixels) && distance(start, pixels) <= 1)) {
    return 'el canvas no vuelve al frame inicial al deshacer el scroll';
  }
}

async function check(context, demo) {
  const url = new URL(demo + '/', base).href;
  const issues = { network: [], page: [], console: [], checks: [] };
  let release;
  const frames = new Promise(resolve => release = resolve);
  let done = false;
  let page;
  try {
    page = await context.newPage();
    // Errors are collected while the demo is checked, not while its page closes.
    page.on('pageerror', error => done || issues.page.push('error en la página: ' + error.message));
    page.on('console', message => done || message.type() !== 'error' ||
      issues.console.push('error en la consola: ' + message.text()));
    page.on('response', response => done || response.status() < 400 ||
      issues.network.push(`HTTP ${response.status()}: ${response.url()}`));
    page.on('requestfailed', request => done ||
      issues.network.push(`petición fallida: ${request.url()} (${request.failure()?.errorText})`));
    await page.route(request => frame.test(new URL(request).pathname), async route => {
      await frames;
      await route.continue().catch(() => {});
    });
    const reason = await inspect(page, url, release);
    if (reason) issues.checks.push(reason);
  } catch (error) {
    // An unexpected exception is a failure of this demo, never a pass.
    issues.checks.push('error al comprobar la demo: ' + error.message.split('\n')[0]);
  } finally {
    release();
    done = true;
    // A stuck page may not close either; the next demo opens its own page anyway.
    await within(page?.close({ runBeforeUnload: false })).catch(() => {});
  }
  const list = [...issues.network, ...issues.page, ...issues.console, ...issues.checks];
  console.log(`${list.length ? '✗' : '✓'} ${demo} ${url}`);
  for (const issue of list) console.log('  - ' + issue);
  return list.length === 0;
}

let browser;
try {
  browser = await chromium.launch();
} catch (error) {
  console.error('No se pudo abrir Chromium: ' + error.message.split('\n')[0]);
  console.error('Instalalo con npx playwright install chromium.');
  process.exit(1);
}
const failed = [];
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  for (const name of pages) if (!await check(context, name)) failed.push(name);
} finally {
  await browser.close();
}
if (failed.length) {
  console.error(`Fallan ${failed.length} de ${pages.length} páginas: ${failed.join(', ')}.`);
  process.exitCode = 1;
} else {
  console.log('Las cinco demos y los cinco ejemplos pasan la comprobación de humo.');
}
