import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const dev = process.argv.includes('--dev');
const root = 'http://127.0.0.1:8000';
const route = (name, video) => {
  const port = { react: 5173, vue: 5174, example: 4192 }[name];
  const base = dev ? 'http://127.0.0.1:' + port : root;
  if (name === 'example') return base + '/examples/' + video + '/';
  return base + (dev ? '/' : '/' + name + '/') + (video === 'sample' ? '' : '?video=' + video);
};

for (const engine of dev ? [chromium] : [chromium, firefox, webkit]) {
  const browser = await engine.launch();
  try {
    for (const width of [320, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (/hydration|did not match/i.test(m.text())) errors.push(m.text()); });
      const framework = page.getByRole('combobox', { name: 'Framework' });
      const video = page.getByRole('combobox', { name: 'Video' });
      async function check(name, slug) {
        // Back/forward cache restores need not fire a new load event. Wait for the
        // destination, then verify its actual controls, layout and loaded poster below.
        await page.waitForURL(route(name, slug), { waitUntil: 'commit' });
        await framework.waitFor();
        assert.equal(await framework.inputValue(), name);
        assert.equal(await video.inputValue(), slug);
        const box = await page.getByRole('navigation', { name: 'Demo switcher' }).boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width + 1 && box.height < 65, JSON.stringify(box));
        const back = page.getByRole('link', { name: 'Back to all integrations' });
        assert.ok(box.y <= 10 && width - box.x - box.width <= 10);
        if (width >= 640) assert.equal(await back.innerText(), 'Back to all integrations');
        for (const control of [back, framework, video]) {
          const bounds = await control.boundingBox();
          assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width && bounds.height >= 30);
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const prefix = slug === 'sample' ? '/sequence/' : '/examples/' + slug + '/';
        await page.waitForFunction(path => [...document.images].some(img =>
          img.naturalWidth && new URL(img.currentSrc).pathname.startsWith(path)), prefix);
        assert.deepEqual(errors, []);
      }
      await page.goto(route('react', 'house'));
      await check('react', 'house');
      await framework.selectOption('vue');
      await check('vue', 'house');
      await video.selectOption('ring');
      await check('vue', 'ring');
      await page.reload();
      await check('vue', 'ring');
      await page.goBack({ waitUntil: 'commit' });
      await check('vue', 'house');
      await page.goForward({ waitUntil: 'commit' });
      await check('vue', 'ring');
      await framework.selectOption('example');
      await check('example', 'ring');
      for (const slug of ['earbuds', 'skincare', 'beer', 'house']) {
        await video.selectOption(slug);
        await check('example', slug);
      }
      await framework.selectOption('react');
      await check('react', 'house');
      await video.selectOption('sample');
      await check('react', 'sample');
      // A link shared before earbuds replaced the burger plays the sample and offers it in the select.
      await page.goto(route('react', 'sample') + '?video=burger');
      await framework.waitFor();
      assert.equal(await video.inputValue(), 'sample');
      assert.deepEqual(await video.locator('option').evaluateAll(options => options.map(o => o.value)),
        ['sample', 'house', 'beer', 'earbuds', 'ring', 'skincare']);
      await page.waitForFunction(() => [...document.images].some(img =>
        img.naturalWidth && new URL(img.currentSrc).pathname.startsWith('/sequence/')));
      await page.getByRole('link', { name: 'Back to all integrations' }).click();
      await page.waitForURL(root + '/');
      console.log(engine.name(), width, 'OK');
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
