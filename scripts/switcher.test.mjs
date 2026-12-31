import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../home/switcher.js', import.meta.url), 'utf8');

// A minimal DOM: enough to run home/switcher.js as a classic script and read what it renders.
class Element {
  constructor(tag) { Object.assign(this, { tag, attributes: {}, children: [], listeners: {}, value: '' }); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  append(...nodes) { this.children.push(...nodes); }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  attachShadow() { return (this.shadow = new Element('#shadow')); }
  get textContent() { return this.children.map(c => typeof c === 'string' ? c : c.textContent).join(''); }
  set textContent(text) { this.children = [String(text)]; }
  *all() { for (const c of [...this.children, this.shadow]) if (c instanceof Element) { yield c; yield* c.all(); } }
  find(tag) { return [...this.all()].filter(e => e.tag === tag); }
  fire(type, event = {}) { for (const listener of this.listeners[type] ?? []) listener(event); }
}

function run({ attributes, href = 'http://127.0.0.1:5173/', readyState = 'complete', times = 1 }) {
  const url = new URL(href);
  const assigned = [];
  const window = new Element('#window');
  const body = new Element('body');
  const document = new Element('#document');
  Object.assign(document, {
    readyState, body, head: new Element("head"),
    createElement: tag => new Element(tag),
    createElementNS: (ns, tag) => new Element(tag),
    getElementById: id => [...body.all()].find(e => e.getAttribute('id') === id) ?? null,
  });
  const location = { hostname: url.hostname, port: url.port, protocol: url.protocol, search: url.search,
    assign: to => assigned.push(to) };
  for (let i = 0; i < times; i++) {
    const script = new Element('script');
    for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value);
    document.currentScript = script;
    runInNewContext(source, { document, location, URLSearchParams, addEventListener: window.addEventListener.bind(window) });
    document.currentScript = null;
  }
  const view = () => {
    const [framework, video] = body.find('select');
    const options = select => select.find('option').map(o => [o.getAttribute('value'), o.textContent]);
    return { framework, video, frameworks: framework && options(framework), videos: video && options(video),
      home: body.find('a')[0], nav: body.find('nav')[0], labels: body.find('label').map(l => l.children[0].textContent) };
  };
  return { document, window, body, assigned, view };
}

const frameworks = [['html', 'HTML'], ['react', 'React'], ['next', 'Next.js'], ['angular', 'Angular'], ['vue', 'Vue']];
const example = ['example', 'Example'];
const products = [['house', 'House'], ['beer', 'Beer'], ['earbuds', 'Earbuds'], ['ring', 'Ring'], ['skincare', 'Skincare']];
const framing = page => page.document.head.children.map(style => style.textContent).join('');

function choose(select, value) {
  select.value = value;
  select.fire('change');
}

test('en dev cambia de framework sin perder el vídeo y de vídeo sin perder el framework', () => {
  const { view, assigned } = run({ attributes: { 'data-framework': 'react' }, href: 'http://127.0.0.1:5173/?video=house' });
  const { framework, video, frameworks: fw, videos, home, nav, labels } = view();
  assert.deepEqual(fw, [example, ...frameworks]);
  assert.deepEqual(videos, [['sample', 'Sample'], ...products]);
  assert.deepEqual([framework.value, video.value], ['react', 'house']);
  assert.deepEqual(labels, ['Framework', 'Video']);
  assert.equal(nav.getAttribute('aria-label'), 'Demo switcher');
  assert.equal(home.getAttribute('href'), 'http://127.0.0.1:8000/');
  assert.equal(home.getAttribute('aria-label'), 'Back to all integrations');
  assert.equal(home.textContent, 'Back to all integrations');
  assert.equal(home.find('svg')[0].getAttribute('aria-hidden'), 'true');
  choose(framework, 'vue');
  choose(framework, 'example');
  framework.value = 'react';
  choose(video, 'earbuds');
  choose(video, 'ring');
  choose(video, 'skincare');
  choose(video, 'sample');
  assert.deepEqual(assigned, ['http://127.0.0.1:5174/?video=house', 'http://127.0.0.1:4192/examples/house/',
    'http://127.0.0.1:5173/?video=earbuds', 'http://127.0.0.1:5173/?video=ring', 'http://127.0.0.1:5173/?video=skincare',
    'http://127.0.0.1:5173/']);
});

test('un vídeo ausente o fuera de la lista es el de muestra y no ofrece el ejemplo diseñado', () => {
  // ?video=burger links shared before the earbuds replaced it fall back to the sample too.
  for (const search of ['', '?video=evil', '?video=__proto__', '?video=HOUSE', '?video=sample', '?video=burger']) {
    const { view, assigned } = run({ attributes: { 'data-framework': 'next' }, href: 'http://127.0.0.1:3000/' + search });
    const { framework, video, frameworks: fw } = view();
    assert.deepEqual(fw, frameworks);
    assert.deepEqual([framework.value, video.value], ['next', 'sample']);
    choose(framework, 'angular');
    assert.deepEqual(assigned, ['http://127.0.0.1:4200/']);
  }
});

test('fuera de los puertos de dev enlaza las subrutas del mismo origen, también en la vista previa del 8000', () => {
  for (const href of ['http://127.0.0.1:8000/react/?video=beer', 'https://playground.example/react/?video=beer',
    'http://127.0.0.1:9999/react/?video=beer', 'http://192.168.1.2:5173/?video=beer', 'http://127.0.0.2:5173/?video=beer']) {
    const { view, assigned } = run({ attributes: { 'data-framework': 'react' }, href });
    const { framework, video, home } = view();
    assert.equal(home.getAttribute('href'), '/');
    choose(framework, 'html');
    choose(framework, 'example');
    framework.value = 'react';
    choose(video, 'sample');
    assert.deepEqual(assigned, ['/html/?video=beer', '/examples/beer/', '/react/'], href);
  }
});

test('en un ejemplo diseñado ofrece el ejemplo y los cinco frameworks, y navega entre los cinco ejemplos', () => {
  for (const [href, expected] of [
    ['http://127.0.0.1:4192/examples/beer/', ['http://127.0.0.1:4192/examples/ring/', 'http://127.0.0.1:4200/?video=beer']],
    ['http://127.0.0.1:8000/examples/beer/', ['/examples/ring/', '/angular/?video=beer']],
    ['https://playground.example/examples/beer/?video=house', ['/examples/ring/', '/angular/?video=beer']],
  ]) {
    const { view, assigned } = run({ attributes: { 'data-framework': 'example', 'data-video': 'beer' }, href });
    const { framework, video, frameworks: fw, videos } = view();
    assert.deepEqual(fw, [example, ...frameworks]);
    assert.deepEqual(videos, products);
    assert.deepEqual([framework.value, video.value], ['example', 'beer']);
    choose(video, 'ring');
    video.value = 'beer';
    choose(framework, 'angular');
    assert.deepEqual(assigned, expected);
  }
});

test('al volver desde la caché de navegación restaura los valores de la página', () => {
  const { view, window } = run({ attributes: { 'data-framework': 'vue' }, href: 'http://127.0.0.1:5174/?video=beer' });
  const { framework, video } = view();
  framework.value = 'html';
  video.value = 'house';
  window.fire('pageshow', { persisted: true });
  assert.deepEqual([framework.value, video.value], ['vue', 'beer']);
  assert.equal(framework.getAttribute('autocomplete'), 'off');
});

test('lee los atributos al ejecutarse, monta una sola vez al cargar el DOM e ignora atributos desconocidos', () => {
  const page = run({ attributes: { 'data-framework': 'html' }, readyState: 'loading', times: 2 });
  assert.equal(page.view().nav, undefined);
  page.document.fire('DOMContentLoaded');
  assert.equal(page.body.find('nav').length, 1);
  assert.equal(page.body.children.length, 1);
  assert.equal(page.body.children[0].getAttribute('id'), 'scrollframe-switcher');
  for (const attributes of [{}, { 'data-framework': 'svelte' }, { 'data-framework': 'example' },
    { 'data-framework': 'example', 'data-video': 'sample' }, { 'data-framework': 'example', 'data-video': 'burger' },
    { 'data-framework': 'constructor' }]) {
    assert.equal(run({ attributes }).body.children.length, 0, JSON.stringify(attributes));
  }
});

test('los productos usan el fondo de su clip y solo el anillo se encaja entero en pantallas estrechas', () => {
  for (const [slug, background] of [['earbuds', '#000'], ['ring', '#08080a'], ['skincare', '#d3c2ae']]) {
    for (const framework of ['html', 'react', 'next', 'angular', 'vue']) {
      const page = run({ attributes: { 'data-framework': framework }, href: 'http://127.0.0.1:8000/' + framework + '/?video=' + slug });
      const css = framing(page);
      assert.ok(css.includes('.page-text { display: none }'), slug);
      // The backdrop matches the clip at every size. Only the ring is wider than a phone crop.
      assert.ok(css.includes(`:root, body { background: ${background} !important }`), slug);
      assert.equal(css.includes('@media (max-aspect-ratio: 4/5) { img[src*="/examples/ring/"], canvas { object-fit: contain !important } }'),
        slug === 'ring', slug);
      assert.equal(css.includes('object-fit'), slug === 'ring', slug);
    }
  }
  for (const search of ['', '?video=house', '?video=beer', '?video=burger']) {
    const css = framing(run({ attributes: { 'data-framework': 'vue' }, href: 'http://127.0.0.1:5174/' + search }));
    assert.equal(css, '.page-text { display: none }', search);
  }
  // Designed examples keep their own layout.
  assert.equal(framing(run({ attributes: { 'data-framework': 'example', 'data-video': 'ring' } })), '');
});

test('no enfoca, no desplaza ni enlaza URLs externas y respeta las zonas seguras', () => {
  assert.doesNotMatch(source, /focus\(|autofocus|scrollTo|scrollIntoView|scrollBy|\bimport\b|\bexport\b/);
  assert.deepEqual(source.match(/https?:\/\/[^'"\s]*/g), ['http://www.w3.org/2000/svg']);
  assert.match(source, /env\(safe-area-inset-top/);
  assert.match(source, /position:\s*fixed/);
  assert.match(source, /:focus-visible/);
});

test('en móvil estrecho mantiene inicio y los dos selectores en una fila con las etiquetas accesibles', () => {
  assert.match(source, /nav\{[^}]*flex-wrap:nowrap/);
  assert.doesNotMatch(source, /flex-wrap:wrap/);
  // Below 40rem the label text is visually hidden but still names each select.
  assert.match(source, /@media \(max-width:39\.99rem\)\{label span\{[^}]*clip-path:inset\(50%\)/);
  assert.match(source, /select\{[^}]*min-width:0/);
});
