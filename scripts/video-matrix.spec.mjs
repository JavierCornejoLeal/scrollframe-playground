// Run against npm run preview, or use --dev with all seven development servers.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const dev = process.argv[2] === '--dev';
const ports = { html: 8080, react: 5173, next: 3000, angular: 4200, vue: 5174 };
const root = 'http://127.0.0.1:8000';
const route = name => dev ? 'http://127.0.0.1:' + ports[name] + '/' : root + '/' + name + '/';
const browser = await chromium.launch();

try {
  for (const name of Object.keys(ports)) {
    const page = await browser.newPage({ viewport: { width: 900, height: 640 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    for (const video of ['house', 'beer', 'burger', 'unknown']) {
      const prefix = video === 'unknown' ? '/sequence/' : '/examples/' + video + '/';
      await page.goto(route(name) + '?video=' + video);
      const canvas = page.locator('canvas').first();
      await canvas.waitFor({ state: 'visible' });
      await page.waitForFunction(prefix => Array.from(document.images).some(img =>
        img.naturalWidth && new URL(img.currentSrc).pathname.startsWith(prefix)), prefix, { timeout: 10000 });
      await page.evaluate(() => {
        const canvas = document.querySelector('canvas');
        const sample = document.createElement('canvas');
        sample.width = sample.height = 24;
        window.frameSample = () => {
          sample.getContext('2d').drawImage(canvas, 0, 0, 24, 24);
          return sample.toDataURL();
        };
        window.firstFrame = window.frameSample();
      });
      await page.evaluate(() => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) / 2));
      await page.waitForFunction(prefix =>
        performance.getEntriesByType('resource').some(r =>
          new URL(r.name).pathname.startsWith(prefix) && r.name.includes('/frame-')) &&
        window.frameSample() !== window.firstFrame, prefix, { timeout: 10000 });
      assert.deepEqual(errors, [], name + ': ' + video + ' ' + errors.join(', '));
      console.log(name, video, 'poster and frames OK');
    }
    await page.close();
  }
} finally {
  await browser.close();
}
