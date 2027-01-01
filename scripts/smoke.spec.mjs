import { suite, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

// These tests open the fixture pages in the pinned Playwright Chromium.
const script = fileURLToPath(new URL('./smoke.mjs', import.meta.url));
const demos = ['html', 'react', 'next', 'angular', 'vue'];
const examples = ['house', 'beer', 'earbuds', 'ring', 'skincare'].map(slug => `examples/${slug}`);
const pages = [...demos, ...examples];
// An opaque red 1×1 PNG, so the poster visibly changes the screen.
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, crc]);
};
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0])),
  chunk('IDAT', deflateSync(Buffer.from([0, 255, 0, 0]))), chunk('IEND', Buffer.alloc(0))]);

// A page shaped like the demos: poster and canvas in a sticky stage inside a tall sequence.
// The canvas only paints once a frame request succeeds, and its colour follows the scroll.
function page({ poster = '/sequence/desktop/poster.webp', script = '', moves = true, style = '',
  index = 'Math.round(scrollY / (document.documentElement.scrollHeight - innerHeight) * 9)' } = {}) {
  return `<!doctype html><html><head><title>fixture</title><style>
body{margin:0}.seq{height:400vh}.stage{position:sticky;top:0;height:100vh}
.stage>*{position:absolute;inset:0;width:100%;height:100%}${style}</style></head><body>
<div class="seq"><div class="stage"><img alt="poster" src="${poster}"><canvas width="64" height="36"></canvas></div></div>
<script>
const ctx = document.querySelector('canvas').getContext('2d');
async function draw() {
  const i = ${moves ? index : '0'};
  const res = await fetch('/sequence/desktop/frame-' + String(i).padStart(4, '0') + '.webp');
  if (!res.ok) return;
  ctx.fillStyle = 'rgb(' + i * 25 + ',80,120)';
  ctx.fillRect(0, 0, 64, 36);
}
addEventListener('scroll', draw);
draw();
${script}
</script></body></html>`;
}

// The five examples pass unless a test gives its own page, or undefined for a 404.
async function serve(t, given) {
  const pages = { ...Object.fromEntries(examples.map(example => [example, page()])), ...given };
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    const demo = path.match(/^\/(\w+(?:\/\w+)?)\/$/)?.[1];
    if (demo && pages[demo]) {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end(pages[demo]);
    } else if (path === '/sequence/desktop/poster.webp' || /^\/sequence\/desktop\/frame-\d{4}\.webp$/.test(path)) {
      res.writeHead(200, { 'content-type': 'image/png' });
      res.end(png);
    } else {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
}

function smoke(args, signal) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { env: { ...process.env, SMOKE_TIMEOUT_MS: '3000' },
      signal });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => stdout += chunk);
    child.stderr.on('data', chunk => stderr += chunk);
    child.once('error', reject);
    child.once('close', status => resolve({ status, stdout, stderr }));
  });
}

// Each test has its own server port and its own browser, so they run three at a time: in series they
// were the longest wait of a pull request. The body is not indented, to keep the fixtures as they are.
suite('npm run smoke', { concurrency: 3 }, () => {
test('npm run smoke ejecuta el script con Playwright fijado en package.json y package-lock.json', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
  const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url)));
  assert.equal(pkg.scripts.smoke, 'node scripts/smoke.mjs');
  assert.match(pkg.devDependencies.playwright, /^\d+\.\d+\.\d+$/);
  assert.equal(lock.packages[''].devDependencies.playwright, pkg.devDependencies.playwright);
  assert.equal(lock.packages['node_modules/playwright'].version, pkg.devDependencies.playwright);
});

test('smoke pasa cuando las cinco demos cargan, muestran el póster y avanzan al hacer scroll', async t => {
  const url = await serve(t, Object.fromEntries(demos.map(demo => [demo, page()])));
  const result = await smoke([url + '/']);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, pages.map(name => `✓ ${name} ${url}/${name}/\n`).join('') +
    'Las cinco demos y los cinco ejemplos pasan la comprobación de humo.\n');
  assert.equal(result.status, 0);
});

test('smoke comprueba los cinco ejemplos en /examples/ después de las cinco demos', async t => {
  const url = await serve(t, { ...Object.fromEntries(demos.map(demo => [demo, page()])),
    'examples/beer': page({ moves: false }), 'examples/skincare': undefined });
  const result = await smoke([url]);
  const missing = 'Failed to load resource: the server responded with a status of 404 (Not Found)';
  assert.equal(result.stdout, [
    ...demos.map(demo => `✓ ${demo} ${url}/${demo}/`),
    `✓ examples/house ${url}/examples/house/`,
    `✗ examples/beer ${url}/examples/beer/`,
    '  - el canvas no cambia al hacer scroll',
    `✓ examples/earbuds ${url}/examples/earbuds/`,
    `✓ examples/ring ${url}/examples/ring/`,
    `✗ examples/skincare ${url}/examples/skincare/`,
    `  - HTTP 404: ${url}/examples/skincare/`,
    `  - error en la consola: ${missing}`,
    '  - la página no carga',
    '',
  ].join('\n'));
  assert.equal(result.stderr, 'Fallan 2 de 10 páginas: examples/beer, examples/skincare.\n');
  assert.equal(result.status, 1);
});

test('smoke informa cada demo que falla y termina con error', async t => {
  const url = await serve(t, {
    html: page({ script: "setTimeout(() => { throw new Error('kaput'); });" }),
    react: page({ script: "console.error('boom');" }),
    next: page({ poster: '/sequence/desktop/missing.webp' }),
    angular: page({ moves: false }),
  });
  const result = await smoke([url]);
  const missing = 'Failed to load resource: the server responded with a status of 404 (Not Found)';
  assert.equal(result.stdout, [
    `✗ html ${url}/html/`,
    '  - error en la página: kaput',
    `✗ react ${url}/react/`,
    '  - error en la consola: boom',
    `✗ next ${url}/next/`,
    `  - HTTP 404: ${url}/sequence/desktop/missing.webp`,
    `  - error en la consola: ${missing}`,
    '  - no muestra el póster cargado',
    `✗ angular ${url}/angular/`,
    '  - el canvas no cambia al hacer scroll',
    `✗ vue ${url}/vue/`,
    `  - HTTP 404: ${url}/vue/`,
    `  - error en la consola: ${missing}`,
    '  - la página no carga',
    ...examples.map(example => `✓ ${example} ${url}/${example}/`),
    '',
  ].join('\n'));
  assert.equal(result.stderr, 'Fallan 5 de 10 páginas: html, react, next, angular, vue.\n');
  assert.equal(result.status, 1);
});

test('smoke exige que el canvas se vea en pantalla al hacer scroll', async t => {
  // The canvas draws every frame, but opacity:0 keeps it off the screen.
  const url = await serve(t, { html: page({ style: '.stage>canvas{opacity:0}' }) });
  const result = await smoke([url]);
  assert.equal(result.stdout.split('\n').slice(0, 2).join('\n'),
    `✗ html ${url}/html/\n  - el canvas no se ve en pantalla`);
  assert.equal(result.status, 1);
});

test('smoke corta una demo que bloquea el navegador y sigue con las demás', { timeout: 60000 }, async t => {
  // The scroll handler never returns, so the page stops answering the checks.
  const url = await serve(t, { html: page({ script: "addEventListener('scroll', () => { for (;;); });" }),
    ...Object.fromEntries(demos.slice(1).map(demo => [demo, page()])) });
  const result = await smoke([url], t.signal);
  assert.equal(result.stdout, [
    `✗ html ${url}/html/`,
    '  - error al comprobar la demo: el navegador no responde en 3000 ms',
    ...pages.slice(1).map(name => `✓ ${name} ${url}/${name}/`),
    '',
  ].join('\n'));
  assert.equal(result.stderr, 'Fallan 1 de 10 páginas: html.\n');
  assert.equal(result.status, 1);
});

test('smoke falla cuando una comprobación lanza una excepción inesperada', async t => {
  // Breaks the canvas API the check uses to read pixels, after the page took its own context.
  const url = await serve(t, { html: page({ script:
    "HTMLCanvasElement.prototype.getContext = () => { throw new Error('sin contexto'); };" }) });
  const result = await smoke([url]);
  const lines = result.stdout.split('\n');
  assert.equal(lines[0], `✗ html ${url}/html/`);
  assert.match(lines[1], /^  - error al comprobar la demo: .*sin contexto/);
  assert.equal(lines[2], `✗ react ${url}/react/`);
  assert.equal(result.stderr, 'Fallan 5 de 10 páginas: html, react, next, angular, vue.\n');
  assert.equal(result.status, 1);
});

test('smoke exige que el póster se vea dentro de la pantalla y que la página se desplace', async t => {
  const url = await serve(t, {
    // Outside the viewport on the right, although it overlaps vertically.
    html: page({ style: '.stage>img{left:200vw}' }),
    // Hidden by a transparent ancestor.
    react: page({ style: '.stage{opacity:0}' }),
    // The canvas is drawn, but the page cannot scroll.
    next: page({ moves: false, style: '.seq{height:100vh}body{overflow:hidden}' }),
  });
  const result = await smoke([url]);
  assert.equal(result.stdout.split('\n').slice(0, 6).join('\n'), [
    `✗ html ${url}/html/`,
    '  - no muestra el póster cargado',
    `✗ react ${url}/react/`,
    '  - no muestra el póster cargado',
    `✗ next ${url}/next/`,
    '  - la página no se desplaza al hacer scroll',
  ].join('\n'));
  assert.equal(result.status, 1);
});

test('smoke exige un póster sin tapar y una secuencia que sigue al scroll, aunque haya frames en <img>', async t => {
  const url = await serve(t, {
    // An eager frame image delays the load event until the held frames are released.
    html: page({ script: "document.body.append(Object.assign(new Image(), { src: '/sequence/desktop/frame-0005.webp' }));" }),
    // An opaque canvas covers the poster completely.
    react: page({ style: '.stage>canvas{background:#000}' }),
    // Scrollable, but the canvas plays on its own once the frames arrive.
    next: page({ moves: false, script: "fetch('/sequence/desktop/frame-0001.webp').then(() => { let n = 0; " +
      "setInterval(() => { ctx.fillStyle = 'rgb(' + (n = (n + 7) % 250) + ',0,0)'; ctx.fillRect(0, 0, 64, 36); }, 50); });" }),
    // Follows the furthest scroll, so it never returns to the first frame.
    angular: page({ index: 'window.top_ = Math.max(window.top_ ?? 0, Math.round(scrollY / (document.documentElement.scrollHeight - innerHeight) * 9))' }),
  });
  const result = await smoke([url]);
  assert.equal(result.stdout.split('\n').slice(0, 7).join('\n'), [
    `✓ html ${url}/html/`,
    `✗ react ${url}/react/`,
    '  - no muestra el póster cargado',
    `✗ next ${url}/next/`,
    '  - el canvas cambia sin hacer scroll',
    `✗ angular ${url}/angular/`,
    '  - el canvas no vuelve al frame inicial al deshacer el scroll',
  ].join('\n'));
  assert.equal(result.status, 1);
});

test('smoke espera a que el póster cargado llegue a la pantalla antes de dar la demo por fallida', async t => {
  const url = await serve(t, {
    // The poster is complete from the start, but an opaque layer covers it for a moment.
    html: page({ script: "const cover = Object.assign(document.createElement('div'), { style: 'background:#000' }); " +
      "document.querySelector('.stage').append(cover); setTimeout(() => cover.remove(), 800);" }),
    // The canvas is briefly painted before any frame arrives, then cleared.
    react: page({ script: "ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 64, 36); setTimeout(() => ctx.clearRect(0, 0, 64, 36), 800);" }),
    ...Object.fromEntries(demos.slice(2).map(demo => [demo, page()])),
  });
  const result = await smoke([url]);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, pages.map(name => `✓ ${name} ${url}/${name}/\n`).join('') +
    'Las cinco demos y los cinco ejemplos pasan la comprobación de humo.\n');
  assert.equal(result.status, 0);
});

for (const args of [['http://127.0.0.1:1', 'extra'], ['ftp://127.0.0.1/'], ['no-es-una-url']]) {
  test(`smoke rechaza los argumentos ${args.join(' ')} sin abrir el navegador`, async () => {
    const result = await smoke(args);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, 'Uso: npm run smoke -- [URL]  (por defecto http://127.0.0.1:8000)\n');
    assert.equal(result.status, 1);
  });
}

test('poster evidence must finish within the original deadline', async t => {
  const url = await serve(t, {
    html: page({ script: `
      ctx.fillRect(0,0,64,36);
      setTimeout(() => {
        ctx.clearRect(0,0,64,36);
        const p = CanvasRenderingContext2D.prototype, read = p.getImageData;
        p.getImageData = function (...args) {
          p.getImageData = read;
          const until = performance.now() + 1400;
          while (performance.now() < until) {}
          return read.apply(this,args);
        };
      }, 2400);` }),
    react: page({ script: 'ctx.fillRect(0,0,64,36)' }),
    next: page({ script: 'document.images[0].remove()' }),
    angular: page({ style: '.stage>img{top:100vh}' }),
    vue: page({ style: '.seq{opacity:0}' }),
  });
  const result = await smoke([url]);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, demos.map(d =>
    `✗ ${d} ${url}/${d}/\n  - no muestra el póster cargado\n`).join('') +
    examples.map(example => `✓ ${example} ${url}/${example}/\n`).join(''));
  assert.equal(result.stderr, 'Fallan 5 de 10 páginas: html, react, next, angular, vue.\n');
});
});
