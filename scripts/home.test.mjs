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

test('la portada muestra el título, la frase y las cinco tarjetas enlazadas a sus puertos', () => {
  assert.match(source, /<html lang="en">/);
  assert.match(source, /<title>Scrollframe Playground<\/title>/);
  assert.match(source, /<h1>Scrollframe Playground<\/h1>/);
  assert.match(source, /<p>Test the latest Scrollframe release in five frameworks\.<\/p>/);
  const links = [...source.matchAll(/<a class="card" href="([^"]+)">\s*<img src="([^"]+)" alt="" width="\d+" height="\d+">\s*<span class="name">([^<]+)<\/span>\s*<span class="package" data-demo="(\w+)">(@scrollframe\/\w+) [^<]+<\/span>\s*<\/a>/g)]
    .map(([, href, icon, name, demo, pkg]) => [demo, name, href, icon, pkg]);
  assert.deepEqual(links, cards.map(([demo, name, port, icon, pkg]) =>
    [demo, name, `http://127.0.0.1:${port}/`, `icons/${icon}.svg`, pkg]));
  assert.equal(source.match(/<a /g).length, 5);
  for (const [, , , icon] of cards) assert.ok(existsSync(new URL(`../home/icons/${icon}.svg`, import.meta.url)));
});

test('la portada no carga JavaScript, marcos ni código de las demos y se adapta a pantallas estrechas', () => {
  assert.doesNotMatch(source, /<(script|iframe|frame|object|embed|link)\b/i);
  assert.doesNotMatch(source, /\son\w+=/i);
  assert.match(source, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(source, /\.card:focus-visible\s*{[^}]*outline:/);
  assert.match(source, /\.card:hover\s*{/);
  assert.match(source, /@media \(max-width: [^)]+\)/);
});
