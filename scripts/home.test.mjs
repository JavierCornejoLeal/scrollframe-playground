import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const source = readFileSync(new URL('../home/index.html', import.meta.url), 'utf8');
const cards = [
  ['html', 'HTML', '8080', 'html5', '@scrollframe/element'],
  ['react', 'React', '5173', 'react', '@scrollframe/react'],
  ['next', 'Next.js', '3000', 'nextdotjs', '@scrollframe/react'],
  ['angular', 'Angular', '4200', 'angular', '@scrollframe/element'],
  ['vue', 'Vue', '5174', 'vuedotjs', '@scrollframe/element'],
];

// The three product pages, served by npm --prefix examples run dev on port 4192.
const examples = [['house', 'A house tour'], ['beer', 'A drink being poured'], ['burger', 'A product that turns']];
const examplesSection = base => `<section class="examples">
    <h1>Show the product while people scroll.</h1>
    <ul>
${examples.map(([slug, text]) => `      <li><a class="example" href="${base}/${slug}/"><img src="${base}/${slug}/card.webp" alt="" width="1200" height="900"><span>${text}</span></a></li>
`).join('')}    </ul>
  </section>`;

test('la portada muestra primero los tres ejemplos y debajo, en #frameworks, las cinco tarjetas', () => {
  assert.match(source, /<html lang="en">/);
  assert.match(source, /<title>Scrollframe Playground<\/title>/);
  assert.match(source, /<p class="brand">Scrollframe Playground<\/p>/);
  // The top of the page leads to the framework comparison and names both kinds of page.
  assert.match(source, /<header>[^]*<a class="compare" href="#frameworks">Compare the five frameworks <span aria-hidden="true">↓<\/span><\/a>[^]*<\/header>/);
  const heading = source.indexOf('<p class="eyebrow">Designed examples</p>');
  assert.ok(heading >= 0 && heading < source.indexOf('<section class="examples">'));
  assert.match(source, /<section id="frameworks"[^>]*>\s*<p class="eyebrow">Framework demos<\/p>\s*<h2[^>]*>Test the latest Scrollframe release in five frameworks\.<\/h2>\s*<p class="lede">[^<]+<\/p>/);
  assert.equal(source.match(/<h1\b/g).length, 1);
  const section = examplesSection('http://127.0.0.1:4192/examples');
  assert.ok(source.includes(section));
  assert.ok(source.indexOf(section) < source.indexOf('<section id="frameworks"'));
  assert.ok(source.indexOf('<section id="frameworks"') < source.indexOf('<a class="card"'));
  const links = [...source.matchAll(/<a class="card" href="([^"]+)">\s*<img src="([^"]+)" alt="" width="\d+" height="\d+">\s*<span class="name">([^<]+)<\/span>\s*<span class="package" data-demo="(\w+)">(@scrollframe\/\w+) [^<]+<\/span>\s*<\/a>/g)]
    .map(([, href, icon, name, demo, pkg]) => [demo, name, href, icon, pkg]);
  assert.deepEqual(links, cards.map(([demo, name, port, icon, pkg]) =>
    [demo, name, `http://127.0.0.1:${port}/`, `icons/${icon}.svg`, pkg]));
  assert.equal(source.match(/<a /g).length, 9);
  for (const [, , , icon] of cards) assert.ok(existsSync(new URL(`../home/icons/${icon}.svg`, import.meta.url)));
});

test('la portada no carga JavaScript, marcos ni código de las demos y se adapta a pantallas estrechas', () => {
  assert.doesNotMatch(source, /<(script|iframe|frame|object|embed|link)\b/i);
  assert.doesNotMatch(source, /\son\w+=/i);
  assert.match(source, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(source, /\.card:focus-visible\s*{[^}]*outline:/);
  assert.match(source, /\.card:hover\s*{/);
  assert.match(source, /@media \(max-width: [^)]+\)/);
  // The examples size their cards without stretching and only the frameworks list keeps five columns.
  assert.match(source, /\.example img\s*{[^}]*height: auto;/);
  assert.match(source, /\.example:focus-visible\s*{[^}]*outline:/);
  assert.doesNotMatch(source, /^\s*ul\s*{/m);
  assert.match(source, /\.frameworks ul\s*{[^}]*grid-template-columns: repeat\(5, 10rem\);/);
  assert.doesNotMatch(source, /place-content: center/);
});
