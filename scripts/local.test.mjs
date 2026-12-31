import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// These fixtures use POSIX shell commands. On Windows run the suite in WSL.
const test = process.platform === 'win32' ? nodeTest.skip : nodeTest;

// Fixture versions differ from the real demos to prove setup reads each package.json.
const versions = [['html', '@scrollframe/element', '1.0.1'], ['react', '@scrollframe/react', '1.0.2'],
  ['next', '@scrollframe/react', '1.0.3'], ['angular', '@scrollframe/element', '1.0.4'], ['vue', '@scrollframe/element', '1.0.5']];

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'local-demos-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const write = (file, content = '') => {
    const path = join(cwd, file);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, content, { mode: 0o755 });
  };
  for (const file of ['package.json', 'scripts/local.mjs', 'scripts/home.mjs', 'scripts/site.mjs', 'home']) {
    cpSync(new URL('../' + file, import.meta.url), join(cwd, file), { recursive: true });
  }
  const root = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
  root.devDependencies['@scrollframe/cli'] = '8.7.6';
  write('package.json', JSON.stringify(root));
  for (const [demo, pkg, version] of versions) {
    write(`demos/${demo}/package.json`, JSON.stringify({ dependencies: { '@scrollframe/core': '7.7.7', [pkg]: version } }));
  }
  write('custom frames/manifest.json', '{}');
  write('scripts/prepare-demo.mjs', `import { appendFileSync, mkdirSync } from 'node:fs';
    appendFileSync('calls', 'prepare ' + process.argv.slice(2).join(' ') + '\\n');
    if (process.argv[2] !== 'all') process.exit(2);
    mkdirSync('dist/shared', { recursive: true });`);
  write('bin/npm', '#!/bin/sh\necho "${PLAYGROUND_BASE_PATH:+PLAYGROUND_BASE_PATH=$PLAYGROUND_BASE_PATH }$@" >> calls\n');
  // The frames of npm run media --prefix examples, and a build that writes each page.
  for (const slug of slugs) write(`examples/public/${slug}/manifest.json`, '{}');
  write('examples/scripts/build.mjs', `import { appendFileSync, writeFileSync } from 'node:fs';
    appendFileSync('calls', 'examples build' + (process.env.SITE_URL ? ' ' + process.env.SITE_URL : '') + '\\n');
    for (const slug of ${JSON.stringify(slugs)}) writeFileSync('examples/public/' + slug + '/index.html', slug);`);
  write('examples/node_modules/.package-lock.json', '{}');
  const run = (action, env = { SEQUENCE: 'custom frames' }) => {
    const args = JSON.parse(readFileSync(join(cwd, 'package.json'))).scripts[action].split(' ');
    assert.equal(args.shift(), 'node');
    const base = { ...process.env, PATH: `${cwd}/bin:${process.env.PATH}` };
    delete base.SEQUENCE;
    delete base.PLAYGROUND_BASE_PATH;
    const { status, stdout, stderr } = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', env: { ...base, ...env } });
    return { status, stdout, stderr };
  };
  const calls = () => existsSync(join(cwd, 'calls')) ? readFileSync(join(cwd, 'calls'), 'utf8') : '';
  return { cwd, run, write, calls };
}

const slugs = ['house', 'beer', 'earbuds', 'ring', 'skincare'];
const frameworks = ['react', 'vue', 'angular', 'next'];
const ok = { status: 0, stdout: '', stderr: '' };
const examples = 'ci --prefix examples --ignore-scripts\n';
const setupCalls = (sequence = 'custom frames') => `ci --prefix demos/html --ignore-scripts\nprepare all ${sequence}\n`
  + frameworks.map(d => `ci --prefix dist/shared/${d} --ignore-scripts\n`).join('') + examples;
test('setup instala HTML, prepara all, instala las cuatro aplicaciones y prepara los ejemplos para dev', t => {
  const { cwd, run, calls } = fixture(t);
  assert.deepEqual(run('setup'), ok);
  assert.ok(existsSync(join(cwd, 'dist/shared/.ready')));
  assert.equal(calls(), setupCalls() + 'examples build\n');
  assert.equal(readFileSync(join(cwd, 'examples/public/beer/index.html'), 'utf8'), 'beer');
});

// CI installs the examples tooling before generating their frames and says so explicitly.
test('setup con PLAYGROUND_EXAMPLES_INSTALLED=1 no reinstala los ejemplos pero los compila; otro valor sí instala', t => {
  const { cwd, run, calls } = fixture(t);
  assert.deepEqual(run('setup', { SEQUENCE: 'custom frames', PLAYGROUND_EXAMPLES_INSTALLED: '1' }), ok);
  assert.equal(calls(), setupCalls().replace(examples, '') + 'examples build\n');
  assert.ok(existsSync(join(cwd, 'dist/shared/.ready')));
  const other = fixture(t);
  assert.deepEqual(other.run('setup', { SEQUENCE: 'custom frames', PLAYGROUND_EXAMPLES_INSTALLED: 'true' }), ok);
  assert.equal(other.calls(), setupCalls() + 'examples build\n');
});

test('setup con PLAYGROUND_EXAMPLES_INSTALLED=1 sin las dependencias de los ejemplos falla sin instalar nada', t => {
  const { cwd, run, calls } = fixture(t);
  rmSync(join(cwd, 'examples/node_modules'), { recursive: true });
  assert.deepEqual(run('setup', { SEQUENCE: 'custom frames', PLAYGROUND_EXAMPLES_INSTALLED: '1' }), { status: 1, stdout: '',
    stderr: 'Faltan las dependencias de los ejemplos. Ejecutá npm ci --prefix examples --ignore-scripts.\n' });
  assert.equal(calls(), '');
  assert.equal(existsSync(join(cwd, 'dist/shared')), false);
});

test('setup sirve el vídeo de cada producto desde el origen de cada demo sin copiar las páginas', t => {
  const { cwd, run, write } = fixture(t);
  write('examples/public/beer/mobile-light/frame-0000.webp', 'light frame');
  write('examples/public/beer/clip.mp4', 'private input');
  assert.deepEqual(run('setup'), ok);
  for (const dir of ['html', ...frameworks.map(demo => demo + '/public')]) {
    const base = join(cwd, 'dist/shared', dir, 'examples');
    for (const slug of slugs) assert.equal(readFileSync(join(base, slug, 'manifest.json'), 'utf8'), '{}');
    assert.equal(readFileSync(join(base, 'beer/mobile-light/frame-0000.webp'), 'utf8'), 'light frame');
    assert.equal(existsSync(join(base, 'beer/index.html')), false);
    assert.equal(existsSync(join(base, 'beer/clip.mp4')), false);
  }
});

test('setup sin los fotogramas de los ejemplos instala sus dependencias y explica cómo verlos', t => {
  const { cwd, run, calls } = fixture(t);
  rmSync(join(cwd, 'examples/public/skincare/manifest.json'));
  assert.deepEqual(run('setup'), { status: 0, stderr: '', stdout: 'Faltan los fotogramas de los ejemplos. '
    + 'Para verlos en dev, ejecutá npm run media --prefix examples y npm run build --prefix examples.\n' });
  assert.equal(calls(), setupCalls());
  assert.ok(existsSync(join(cwd, 'dist/shared/.ready')));
});

const packageTexts = html => [...html.matchAll(/data-demo="(\w+)">([^<]*)</g)].map(([, demo, text]) => [demo, text]);
const withoutPackages = html => html.replace(/(data-cli>)[^<]*/g, '$1').replace(/(data-demo="\w+">)[^<]*/g, '$1');

test('setup genera la portada con el paquete y la versión de cada demo', t => {
  const { cwd, run } = fixture(t);
  assert.deepEqual(run('setup'), ok);
  const source = readFileSync(join(cwd, 'home/index.html'), 'utf8');
  const home = readFileSync(join(cwd, 'dist/shared/home/index.html'), 'utf8');
  assert.ok(home.includes('<code data-cli>@scrollframe/cli 8.7.6</code>'));
  assert.deepEqual(packageTexts(home), versions.map(([demo, pkg, version]) => [demo, `${pkg} ${version}`]));
  assert.equal(withoutPackages(home), withoutPackages(source));
  const icons = readdirSync(join(cwd, 'home/icons')).sort();
  assert.deepEqual(icons, ['angular.svg', 'html5.svg', 'nextdotjs.svg', 'react.svg', 'vuedotjs.svg']);
  assert.deepEqual(readdirSync(join(cwd, 'dist/shared/home')).sort(), ['icons', 'index.html']);
  assert.deepEqual(readdirSync(join(cwd, 'dist/shared/home/icons')).sort(), icons);
  for (const icon of icons) {
    assert.deepEqual(readFileSync(join(cwd, 'dist/shared/home/icons', icon)), readFileSync(join(cwd, 'home/icons', icon)));
  }
});

test('setup falla sin .ready si una demo no declara su paquete de Scrollframe', t => {
  const { cwd, run, write, calls } = fixture(t);
  write('demos/vue/package.json', JSON.stringify({ dependencies: { '@scrollframe/core': '7.7.7' } }));
  assert.deepEqual(run('setup'), { status: 1, stdout: '',
    stderr: 'Falta @scrollframe/react o @scrollframe/element en demos/vue/package.json.\n' });
  assert.equal(calls(), setupCalls() + 'examples build\n');
  assert.equal(existsSync(join(cwd, 'dist/shared/.ready')), false);
  assert.deepEqual(run('build'), { status: 1, stdout: '', stderr: 'Ejecutá npm run setup antes de compilar.\n' });
});

test('setup usa por defecto la secuencia de npm run frames en dist/sequence', t => {
  const { run, write, calls } = fixture(t);
  write('dist/sequence/manifest.json', '{}');
  assert.deepEqual(run('setup', {}), ok);
  assert.equal(calls(), setupCalls('dist/sequence') + 'examples build\n');
});

test('setup sin secuencia indica npm run frames y no instala nada', t => {
  const { cwd, run, calls } = fixture(t);
  assert.deepEqual(run('setup', {}), { status: 1, stdout: '',
    stderr: 'Falta dist/sequence/manifest.json. Ejecutá npm run frames o indicá otra carpeta con SEQUENCE.\n' });
  assert.equal(calls(), '');
  assert.equal(existsSync(join(cwd, 'dist/shared')), false);
});

// The examples are built first, then each framework for its subpath in dist/site.
const builds = 'examples build\nrun build --prefix dist/shared/react -- --base /react/\n'
  + 'run build --prefix dist/shared/vue -- --base /vue/\n'
  + 'run build --prefix dist/shared/angular -- --base-href /angular/\n'
  + 'PLAYGROUND_BASE_PATH=/next run build --prefix dist/shared/next\n';
const htmlPage = '<link rel="stylesheet" href="/scroll-sequence.css" />\n<script src="/index.global.js" defer></script>\n'
  + '<scroll-sequence src="/sequence/manifest.json"></scroll-sequence>\n<a href="/">Back to all integrations</a>\n';
const outputs = { html: 'html', react: 'react/dist', vue: 'vue/dist', angular: 'angular/dist/angular/browser', next: 'next/out' };

// A prepared dist/shared after setup, with the build outputs the fake npm would leave.
function built(t) {
  const context = fixture(t);
  const { write } = context;
  write('dist/shared/.playground');
  write('dist/shared/.ready');
  write('dist/shared/sequence/manifest.json', '{"baseUrl":"/sequence"}');
  write('dist/shared/sequence/mobile/0000.webp', 'frame');
  for (const [demo, dir] of Object.entries(outputs)) {
    write(`dist/shared/${dir}/sequence/manifest.json`, 'copy');
    write(`dist/shared/${dir}/examples/house/manifest.json`, 'dev only');
    if (demo === 'html') {
      write('dist/shared/html/index.html', htmlPage);
      write('dist/shared/html/index.global.js', 'js');
      write('dist/shared/html/scroll-sequence.css', 'css');
    } else {
      write(`dist/shared/${dir}/index.html`, `<script src="/${demo}/assets/app.js"></script>`);
      write(`dist/shared/${dir}/assets/app.js`, demo);
    }
  }
  return context;
}

function tree(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory()
    ? tree(join(dir, entry.name), prefix + entry.name + '/') : [prefix + entry.name]).sort();
}

const siteFiles = ['angular/assets/app.js', 'angular/index.html', 'html/index.global.js', 'html/index.html',
  'html/scroll-sequence.css', 'icons/angular.svg', 'icons/html5.svg', 'icons/nextdotjs.svg', 'icons/react.svg',
  'icons/vuedotjs.svg', 'index.html', 'next/assets/app.js', 'next/index.html', 'react/assets/app.js', 'react/index.html',
  'sequence/manifest.json', 'sequence/mobile/0000.webp', 'vue/assets/app.js', 'vue/index.html']
  .concat(slugs.flatMap(slug => [`examples/${slug}/index.html`, `examples/${slug}/manifest.json`])).sort();

test('build compila las cuatro aplicaciones con su ruta base y reúne dist/site con una sola secuencia', t => {
  const { cwd, run, calls, write } = built(t);
  write('dist/site/stale.html', 'old');
  write('examples/public/burger/index.html', 'retired');
  write('examples/public/earbuds/source.mp4', 'not public');
  write('dist/keep', 'original');
  assert.deepEqual(run('build'), ok);
  assert.equal(calls(), builds);
  assert.deepEqual(tree(join(cwd, 'dist/site')), siteFiles);
  const site = file => readFileSync(join(cwd, 'dist/site', file), 'utf8');
  for (const demo of ['react', 'vue', 'angular', 'next']) {
    assert.equal(site(demo + '/index.html'), `<script src="/${demo}/assets/app.js"></script>`);
    assert.equal(site(demo + '/assets/app.js'), demo);
  }
  // The HTML page loads its script and styles from /html/; the sequence and the back link stay absolute.
  assert.equal(site('html/index.html'), htmlPage.replace('"/scroll-sequence.css"', '"/html/scroll-sequence.css"')
    .replace('"/index.global.js"', '"/html/index.global.js"'));
  assert.equal(site('sequence/manifest.json'), '{"baseUrl":"/sequence"}');
  assert.equal(site('sequence/mobile/0000.webp'), 'frame');
  assert.equal(site('examples/house/index.html'), 'house');
  assert.equal(readFileSync(join(cwd, 'dist/keep'), 'utf8'), 'original');
  assert.equal(readFileSync(join(cwd, 'dist/shared/react/dist/sequence/manifest.json'), 'utf8'), 'copy');
  // Repeating the build regenerates the same site.
  assert.deepEqual(run('build'), ok);
  assert.deepEqual(tree(join(cwd, 'dist/site')), siteFiles);
});

test('la portada del sitio enlaza las subrutas con las mismas tarjetas y versiones que la de dev', t => {
  const { cwd, run } = built(t);
  assert.deepEqual(run('build'), ok);
  const home = readFileSync(join(cwd, 'dist/site/index.html'), 'utf8');
  const source = readFileSync(join(cwd, 'home/index.html'), 'utf8');
  const links = [...home.matchAll(/<a class="card" href="([^"]+)">[^]*?data-demo="(\w+)">/g)].map(([, href, demo]) => [demo, href]);
  assert.deepEqual(links, versions.map(([demo]) => [demo, `/${demo}/`]));
  assert.ok(home.includes('<code data-cli>@scrollframe/cli 8.7.6</code>'));
  assert.deepEqual(packageTexts(home), versions.map(([demo, pkg, version]) => [demo, `${pkg} ${version}`]));
  const withoutLinks = html => withoutPackages(html).replace(/(<a class="card" href=")[^"]*/g, '$1')
    .replaceAll('"http://127.0.0.1:4192/examples/', '"/examples/');
  assert.equal(withoutLinks(home), withoutLinks(source));
  assert.doesNotMatch(home, /127\.0\.0\.1/);
  // The examples link their subpath with the exact markup of the handoff.
  const flat = html => html.replace(/>\s+</g, '><');
  assert.ok(flat(home).includes(flat(`<section class="examples">
  <h1>Show the product while people scroll.</h1>
  <ul>
    <li><a class="example" href="/examples/house/"><img src="/examples/house/card.webp" alt="" width="1200" height="900"><span>A house tour</span></a></li>
    <li><a class="example" href="/examples/beer/"><img src="/examples/beer/card.webp" alt="" width="1200" height="900"><span>A drink being poured</span></a></li>
    <li><a class="example" href="/examples/earbuds/"><img src="/examples/earbuds/card.webp" alt="" width="1200" height="900"><span>Wireless earbuds</span></a></li>
    <li><a class="example" href="/examples/ring/"><img src="/examples/ring/card.webp" alt="" width="1200" height="900"><span>A diamond ring</span></a></li>
    <li><a class="example" href="/examples/skincare/"><img src="/examples/skincare/card.webp" alt="" width="1200" height="900"><span>Skincare</span></a></li>
  </ul>
</section>`)));
  assert.match(home, /<section id="frameworks"/);
});

test('build pasa SITE_URL a los ejemplos para las vistas previas de los enlaces', t => {
  const { run, calls } = built(t);
  assert.deepEqual(run('build', { SITE_URL: 'https://scrollframe-playground.vercel.app' }), ok);
  assert.equal(calls(), builds.replace('examples build', 'examples build https://scrollframe-playground.vercel.app'));
});

test('build sin los fotogramas de los ejemplos falla con un mensaje claro y sin sitio', t => {
  const { cwd, run, calls, write } = built(t);
  write('dist/site/index.html', 'old');
  rmSync(join(cwd, 'examples/public/house/manifest.json'));
  assert.deepEqual(run('build'), { status: 1, stdout: '',
    stderr: 'Faltan los fotogramas de los ejemplos en examples/public. Ejecutá npm run media --prefix examples.\n' });
  assert.equal(calls(), '');
  assert.equal(existsSync(join(cwd, 'dist/site')), false);
});

test('build sin las dependencias de los ejemplos pide repetir setup', t => {
  const { cwd, run, calls } = built(t);
  rmSync(join(cwd, 'examples/node_modules'), { recursive: true });
  assert.deepEqual(run('build'), { status: 1, stdout: '',
    stderr: 'Faltan las dependencias de los ejemplos. Ejecutá npm run clean y npm run setup.\n' });
  assert.equal(calls(), '');
});

test('build fallido no deja un sitio anterior que preview pueda servir', t => {
  const { cwd, run, calls, write } = built(t);
  write('dist/site/index.html', 'old');
  write('bin/npm', '#!/bin/sh\necho "$@" >> calls\nif [ "$4" = dist/shared/vue ]; then exit 8; fi\n');
  assert.deepEqual(run('build'), { status: 8, stdout: '', stderr: '' });
  assert.equal(calls(), 'examples build\nrun build --prefix dist/shared/react -- --base /react/\n'
    + 'run build --prefix dist/shared/vue -- --base /vue/\n');
  assert.equal(existsSync(join(cwd, 'dist/site')), false);
});

test('build sin la salida de una aplicación no reúne el sitio', t => {
  const { cwd, run, calls } = built(t);
  rmSync(join(cwd, 'dist/shared/next/out/index.html'));
  assert.deepEqual(run('build'), { status: 1, stdout: '',
    stderr: 'Falta dist/shared/next/out/index.html. Revisá setup y build.\n' });
  assert.equal(calls(), builds);
  assert.equal(existsSync(join(cwd, 'dist/site')), false);
});

test('clean solo elimina la salida de setup y admite repetir', t => {
  const { cwd, run, write } = fixture(t);
  write('dist/npm/keep', 'original');
  assert.deepEqual(run('setup'), ok);
  assert.deepEqual(run('clean'), ok);
  assert.deepEqual(run('clean'), ok);
  assert.equal(existsSync(join(cwd, 'dist/shared')), false);
  assert.equal(readFileSync(join(cwd, 'dist/npm/keep'), 'utf8'), 'original');
});

test('clean conserva una carpeta que no creó setup', t => {
  const { cwd, run, write } = fixture(t);
  write('dist/shared/keep', 'original');
  assert.deepEqual(run('clean'), { status: 1, stdout: '', stderr: 'No se reconoce dist/shared como salida de setup.\n' });
  assert.equal(readFileSync(join(cwd, 'dist/shared/keep'), 'utf8'), 'original');
});

test('clean rechaza --dry-run sin borrar la salida marcada', t => {
  const { cwd, write } = fixture(t);
  write('dist/shared/.playground');
  write('dist/shared/keep', 'original');
  const result = spawnSync(process.execPath, ['scripts/local.mjs', 'clean', '--dry-run'], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'No se admiten argumentos adicionales.\n');
  assert.equal(readFileSync(join(cwd, 'dist/shared/keep'), 'utf8'), 'original');
  assert.ok(existsSync(join(cwd, 'dist/shared/.playground')));
});

test('una instalación fallida no permite compilar pero sí limpiar', t => {
  const { cwd, run, calls, write } = fixture(t);
  write('bin/npm', '#!/bin/sh\necho "$@" >> calls\nif [ "$3" = dist/shared/vue ]; then exit 8; fi\n');
  assert.deepEqual(run('setup'), { status: 8, stdout: '', stderr: '' });
  const expected = 'ci --prefix demos/html --ignore-scripts\nprepare all custom frames\n'
    + 'ci --prefix dist/shared/react --ignore-scripts\nci --prefix dist/shared/vue --ignore-scripts\n';
  assert.equal(calls(), expected);
  assert.equal(existsSync(join(cwd, 'dist/shared/.ready')), false);
  assert.equal(existsSync(join(cwd, 'dist/shared/home')), false);
  assert.deepEqual(run('build'), { status: 1, stdout: '', stderr: 'Ejecutá npm run setup antes de compilar.\n' });
  assert.equal(calls(), expected);
  assert.deepEqual(run('clean'), ok);
  assert.equal(existsSync(join(cwd, 'dist/shared')), false);
});
