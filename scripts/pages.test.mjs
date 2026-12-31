// Readiness checks of examples/test/pages.mjs, run in Node with a stand-in for the page. The browser
// run itself needs a served site and three browsers, so it is not part of npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { atEnd, screenshots, settled, inflight } from '../examples/test/readiness.mjs';

const source = readFileSync(new URL('../examples/test/pages.mjs', import.meta.url), 'utf8');

// A page whose sequence starts at `top`, is `height` tall and shows `css` as --sf-progress.
function page({ top = 0, height = 3000, viewport = 1000, css, canvas = true, scrollY = 0, scrollHeight = 5000 }) {
  const sequence = {
    getBoundingClientRect: () => ({ top, height }),
    querySelector: selector => selector === 'canvas' && canvas ? {} : null,
  };
  Object.assign(globalThis, {
    innerHeight: viewport,
    scrollY,
    document: { querySelector: () => sequence, documentElement: { scrollHeight } },
    getComputedStyle: () => ({ getPropertyValue: () => css }),
  });
}

test('a point is ready once the sequence settled on the scroll position', () => {
  page({ top: -200, css: '0.1000' });
  assert.equal(settled(0.1), true);
});

test('a point is not ready while the sequence still eases towards the scroll position', () => {
  // 0.0990 is within the old .003 tolerance of 0.1, but the scroll is at 0.1.
  page({ top: -200, css: '0.0990' });
  assert.equal(settled(0.1), false);
});

test('a point is not ready when the scroll is elsewhere or the canvas is missing', () => {
  page({ top: -1000, css: '0.5000' });
  assert.equal(settled(0.1), false);
  page({ top: -200, css: '0.1000', canvas: false });
  assert.equal(settled(0.1), false);
});

test('the end of the page is ready once scrolled to the bottom and the sequence settled at 1', () => {
  page({ top: -4000, css: '1.0000', scrollY: 4000, scrollHeight: 5000 });
  assert.equal(atEnd(), true);
  page({ top: -4000, css: '0.9800', scrollY: 4000, scrollHeight: 5000 });
  assert.equal(atEnd(), false);
  page({ top: -3500, css: '1.0000', scrollY: 3500, scrollHeight: 5000 });
  assert.equal(atEnd(), false);
});

test('screenshots are taken locally and skipped in GitHub Actions', () => {
  assert.equal(screenshots({}), true);
  assert.equal(screenshots({ CI: '' }), true);
  assert.equal(screenshots({ CI: 'false' }), true);
  assert.equal(screenshots({ CI: 'true' }), false);
  assert.equal(screenshots({ CI: '1' }), false);
});

test('the page check waits for conditions, never for a fixed time', () => {
  assert.doesNotMatch(source, /waitForTimeout|setTimeout|sleep\(/);
});

test('every screenshot is behind the local screenshots switch', () => {
  const shots = source.match(/\.screenshot\(/g).length;
  const gated = source.match(/if\(shots[^;]*?\.screenshot\(/g)?.length ?? 0;
  assert.equal(gated, shots);
  assert.match(source, /if\(shots\)mkdirSync\('test\/out'/);
});

test('every scroll point pins the caption it must show, or none', () => {
  const block = /const points=\{([\s\S]*?)\};/.exec(source)[1];
  const slugs = [...block.matchAll(/(\w+):\[((?:\[[^\]]*\],?)+)\]/g)];
  assert.deepEqual(slugs.map(([, slug]) => slug), ['house', 'beer', 'earbuds', 'ring', 'skincare']);
  for (const [, slug, list] of slugs) {
    const pairs = [...list.matchAll(/\[([\d.]+),('[^']+'|null)\]/g)];
    assert.equal(pairs.length, 5, slug);
  }
});

test('the page errors are read only after every request has ended', async () => {
  const page = new EventEmitter();
  const ended = inflight(page);
  await ended(50);
  page.emit('request', 'a');
  page.emit('request', 'b');
  let done = false;
  const wait = ended(1000).then(() => { done = true; });
  page.emit('requestfinished', 'a');
  await new Promise(setImmediate);
  assert.equal(done, false);
  page.emit('requestfailed', 'b');
  await wait;
  page.emit('request', 'c');
  await assert.rejects(ended(20), /1 requests still running/);
  assert.match(source, /await ended\(\);[^]*?assert\.deepEqual\(errors,\[\]\)/);
});
