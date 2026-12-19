import { chromium } from 'playwright';

// Opens the five demos of a site built with subpaths (npm run preview or a deployment) and checks
// that each one loads without errors, shows its poster and advances the sequence on scroll.
const demos = ['html', 'react', 'next', 'angular', 'vue'];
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

// Samples the canvas until it matches or the timeout expires.
async function poll(page, matches) {
  const deadline = Date.now() + timeout;
  do {
    const pixels = await page.evaluate(sample);
    if (matches(pixels)) return pixels;
    await page.waitForTimeout(100);
  } while (Date.now() < deadline);
  return null;
}

// Samples the canvas every half second until two samples in a row match and are the same image.
async function steady(page, matches) {
  const deadline = Date.now() + timeout;
  let last = null;
  do {
    const pixels = await page.evaluate(sample);
    if (matches(pixels) && last && distance(last, pixels) <= 1) return pixels;
    last = matches(pixels) ? pixels : null;
    await page.waitForTimeout(500);
  } while (Date.now() < deadline);
  return null;
}

// The poster must show on screen: hiding it has to change the pixels of its visible area.
async function contributes(page, poster) {
  const clip = await poster.evaluate(img => {
    const box = img.getBoundingClientRect();
    const x = Math.max(0, box.left);
    const y = Math.max(0, box.top);
    return { x, y, width: Math.min(innerWidth, box.right) - x, height: Math.min(innerHeight, box.bottom) - y };
  });
  const shown = await page.screenshot({ clip });
  const style = await poster.evaluate(img => {
    const style = img.getAttribute('style');
    img.style.visibility = 'hidden';
    return style;
  });
  try {
    return !shown.equals(await page.screenshot({ clip }));
  } finally {
    await poster.evaluate((img, style) => style === null ? img.removeAttribute('style') : img.setAttribute('style', style), style);
  }
}

// Returns the reason the demo fails, or nothing when it passes.
async function inspect(page, url, release) {
  // Frames are held back, so a frame in an eager <img> would hold the load event too.
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout }).catch(() => null);
  if (!response?.ok()) return 'la página no carga';

  // The poster must be loaded, inside the viewport and not hidden by itself or an ancestor.
  const poster = await page.waitForFunction(() => [...document.images].find(img => {
    const box = img.getBoundingClientRect();
    return /\/poster\.\w+$/.test(new URL(img.currentSrc || img.src).pathname) && img.complete &&
      img.naturalWidth > 0 && box.width > 0 && box.height > 0 && box.right > 0 && box.bottom > 0 &&
      box.left < innerWidth && box.top < innerHeight &&
      img.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  }), null, { timeout }).catch(() => null);
  if (!poster || drawn(await page.evaluate(sample)) || !await contributes(page, poster)) return 'no muestra el póster cargado';

  release();
  if (!await page.waitForLoadState('load', { timeout }).then(() => true, () => false)) return 'la página no carga';
  if (!await poll(page, pixels => drawn(pixels))) return 'el canvas no dibuja ningún frame';
  // Without scrolling, the canvas must settle on one frame instead of playing on its own.
  const start = await steady(page, drawn);
  if (!start) return 'el canvas cambia sin hacer scroll';

  // Scroll to the middle of the tall element that holds the sticky canvas.
  const [before, after] = await page.evaluate(async () => {
    const before = scrollY;
    let el = document.querySelector('canvas');
    while (el && el.offsetHeight <= innerHeight + 1) el = el.parentElement;
    if (el) scrollTo(0, el.getBoundingClientRect().top + scrollY + (el.offsetHeight - innerHeight) / 2);
    await new Promise(requestAnimationFrame);
    return [before, scrollY];
  });
  if (after <= before) return 'la página no se desplaza al hacer scroll';
  if (!await poll(page, pixels => drawn(pixels) && distance(start, pixels) > 1)) return 'el canvas no cambia al hacer scroll';

  // Scrolling back must bring back the first frame and keep it: playback follows the scroll.
  await page.evaluate(async y => {
    scrollTo(0, y);
    await new Promise(requestAnimationFrame);
  }, before);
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
    await page?.close().catch(() => {});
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
  for (const demo of demos) if (!await check(context, demo)) failed.push(demo);
} finally {
  await browser.close();
}
if (failed.length) {
  console.error(`Fallan ${failed.length} de ${demos.length} demos: ${failed.join(', ')}.`);
  process.exitCode = 1;
} else {
  console.log('Las cinco demos pasan la comprobación de humo.');
}
