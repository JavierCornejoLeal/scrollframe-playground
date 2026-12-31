// ?video=house|beer|earbuds|ring|skincare renders that product's sequence in each integration; anything else keeps the
// sample. The HTML selector runs against a stub DOM; the framework components are checked in their source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (path) => readFileSync(new URL(`../demos/${path}`, import.meta.url), 'utf8');
const VIDEOS = {
  house: 'Moving through a bright open kitchen towards the living room and the garden',
  beer: 'Lager being poured into a glass until it is full and clear',
  earbuds: 'White wireless earbuds turning slowly on a black background',
  ring: 'A diamond engagement ring turning slowly on a dark background',
  skincare: 'A hand placing a skincare bottle on a white pedestal',
};
const SAMPLE = '/sequence/manifest.json';
const COMPONENTS = {
  html: 'html/index.html',
  react: 'react/src/components/HeroSequence.tsx',
  next: 'next/components/HeroSequence.tsx',
  vue: 'vue/src/components/HeroSequence.vue',
  angular: 'angular/src/app/hero-sequence/hero-sequence.ts',
};

for (const [demo, path] of Object.entries(COMPONENTS)) {
  test(`${demo} conoce los cinco vídeos en orden, retira la hamburguesa y conserva la muestra`, () => {
    const text = read(path);
    for (const alt of Object.values(VIDEOS)) assert.ok(text.includes(alt), `${demo}: alt «${alt}»`);
    for (const slug of Object.keys(VIDEOS)) assert.match(text, new RegExp(`["']${slug}["']`), `${demo}: ${slug}`);
    const order = Object.keys(VIDEOS).map(slug => text.search(new RegExp(`\\[["']${slug}["'],`)));
    assert.deepEqual([...order].sort((a, b) => a - b), order, `${demo}: orden house, beer, earbuds, ring, skincare`);
    assert.ok(order.every(index => index >= 0), `${demo}: entradas del mapa`);
    assert.doesNotMatch(text, /["']burger["']|cheeseburger/i, `${demo}: sin burger`);
    assert.ok(text.includes('/examples/${'), `${demo}: manifest /examples/<vídeo>/manifest.json`);
    assert.ok(text.includes('manifest.json'), `${demo}: manifest`);
    assert.ok(text.includes('get("video")') || text.includes("get('video')"), `${demo}: lee ?video=`);
    assert.ok(!/<iframe/i.test(text), `${demo}: sin iframe`);
  });
}

test('react y next usan ScrollSequence de @scrollframe/react con el manifest elegido', () => {
  for (const demo of ['react', 'next']) {
    const text = read(COMPONENTS[demo]);
    assert.match(text, /import \{ ScrollSequence \} from "@scrollframe\/react"/, demo);
    assert.match(text, /fetch\(`\/examples\/\$\{slug\}\/manifest\.json`/, demo);
  }
  // Next renders the sample on the server and in the first client render, then reads the URL.
  const next = read(COMPONENTS.next);
  assert.match(next, /^"use client";/);
  assert.match(next, /useEffect\(\(\) => \{\s*setSlug\(new URLSearchParams\(location\.search\)/);
});

test('vue y angular enlazan src y alt del vídeo elegido en scroll-sequence', () => {
  assert.match(read(COMPONENTS.vue), /<scroll-sequence v-if="product"[^>]*:src="`\/examples\/\$\{product\}\/manifest\.json`"[^>]*:alt=/);
  assert.match(read(COMPONENTS.angular), /<scroll-sequence \[attr\.src\]="[^"]+" \[attr\.alt\]="[^"]+"/);
});

// Runs the inline selector of the HTML page as the browser would, before the deferred element upgrades.
function runHtml(search) {
  const html = read(COMPONENTS.html);
  const script = html.match(/<\/scroll-sequence>\s*<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script, 'script en línea tras <scroll-sequence>');
  const attributes = { src: SAMPLE, alt: 'sample' };
  const stage = { removed: false, remove() { this.removed = true; } };
  const sequence = {
    setAttribute: (name, value) => { attributes[name] = value; },
    querySelector: (selector) => (selector === '[data-sf-stage]' ? stage : null),
  };
  const document = { querySelector: (selector) => (selector === 'scroll-sequence' ? sequence : null) };
  runInNewContext(script, { document, location: { search }, URLSearchParams });
  return { attributes, removed: stage.removed };
}

test('html cambia src y alt y retira el póster de la muestra para un vídeo permitido', () => {
  for (const [slug, alt] of Object.entries(VIDEOS)) {
    assert.deepEqual(runHtml(`?video=${slug}`), {
      attributes: { src: `/examples/${slug}/manifest.json`, alt }, removed: true,
    });
  }
});

test('html conserva la muestra sin ?video= o con un valor no permitido', () => {
  // Shared links to the retired burger clip play the sample instead of a missing manifest.
  for (const search of ['', '?video=', '?video=pizza', '?video=House', '?video=constructor', '?video=../house',
    '?video=burger', '?video=Ring']) {
    assert.deepEqual(runHtml(search), { attributes: { src: SAMPLE, alt: 'sample' }, removed: false }, search);
  }
});
