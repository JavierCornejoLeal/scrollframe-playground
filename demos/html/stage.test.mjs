// Smoke test: stage the HTML demo and request it through a local static server,
// as a browser would. Uses the real local assets from html/ when present;
// otherwise a tiny synthetic fixture generated in the system temp directory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const stager = join(root, 'demos/html/stage.mjs');
const RUNTIME_ASSETS = ['index.global.js', 'scroll-sequence.css', 'sequence'];
const localAssets = join(root, 'html');
const hasLocalAssets = RUNTIME_ASSETS.every((name) => existsSync(join(localAssets, name)));

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webp': 'image/webp',
};

function tempDir(t, prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// Minimal stand-in for html/: text placeholders, no real images or library.
function writeFixture(dir) {
  writeFileSync(join(dir, 'index.global.js'), '"use strict";/* synthetic scrollframe fixture */\n');
  writeFileSync(join(dir, 'scroll-sequence.css'), 'scroll-sequence{display:grid}\n');
  const sets = ['mobile', 'tablet', 'desktop', 'large'];
  const manifest = {
    version: 1,
    frameCount: 2,
    baseUrl: '/sequence',
    pattern: 'frame-{index}.webp',
    padding: 4,
    poster: 'poster.webp',
    sets: sets.map((name) => ({ name, dir: name })),
  };
  mkdirSync(join(dir, 'sequence'));
  writeFileSync(join(dir, 'sequence/manifest.json'), JSON.stringify(manifest));
  for (const set of sets) {
    mkdirSync(join(dir, 'sequence', set));
    for (const file of ['poster.webp', 'frame-0000.webp', 'frame-0001.webp']) {
      writeFileSync(join(dir, 'sequence', set, file), `synthetic ${set}/${file}`);
    }
  }
  return dir;
}

function stage(...args) {
  return spawnSync(process.execPath, [stager, ...args], { cwd: root, encoding: 'utf8' });
}

function serve(dir) {
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(dir, pathname === '/' ? 'index.html' : pathname));
    if (!file.startsWith(dir + sep) || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

const source = hasLocalAssets ? 'local html/ assets' : 'synthetic fixture';

test(`stages the HTML demo and serves it over HTTP (${source})`, async (t) => {
  const assets = hasLocalAssets ? localAssets : writeFixture(tempDir(t, 'scrollframe-html-fixture-'));
  const out = tempDir(t, 'scrollframe-html-');
  writeFileSync(join(out, 'keep.txt'), 'previous');

  const result = stage('--assets', assets, '--out', out);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, `HTML demo staged in ${out}\n`);
  assert.equal(result.status, 0);
  assert.equal(readFileSync(join(out, 'keep.txt'), 'utf8'), 'previous', 'staging never deletes');
  assert.deepEqual(readdirSync(out).sort(), ['index.global.js', 'index.html', 'keep.txt', 'scroll-sequence.css', 'sequence']);

  const server = await serve(out);
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  const html = await page.text();
  assert.equal(html, readFileSync(join(root, 'demos/html/index.html'), 'utf8'));
  assert.match(html, /<scroll-sequence src="\/sequence\/manifest\.json"/);
  assert.doesNotMatch(html, /https?:\/\//, 'no CDN or remote URLs');

  const urls = [...html.matchAll(/(?:href|src|srcset)="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(
    urls.filter((url) => !url.endsWith('.webp')),
    ['/scroll-sequence.css', '/index.global.js', '/sequence/manifest.json', '/'],
  );
  for (const url of urls) {
    const response = await fetch(base + url);
    assert.equal(response.status, 200, url);
    await response.arrayBuffer();
  }

  for (const asset of ['index.global.js', 'scroll-sequence.css']) {
    const body = Buffer.from(await (await fetch(`${base}/${asset}`)).arrayBuffer());
    assert.ok(body.equals(readFileSync(join(assets, asset))), asset);
  }

  const manifest = await (await fetch(`${base}/sequence/manifest.json`)).json();
  assert.equal(manifest.baseUrl, '/sequence');
  for (const set of manifest.sets) {
    for (const index of [0, manifest.frameCount - 1]) {
      const name = manifest.pattern.replace('{index}', String(index).padStart(manifest.padding, '0'));
      const path = `${manifest.baseUrl}/${set.dir}/${name}`;
      const frame = await fetch(base + path);
      assert.equal(frame.status, 200, path);
      assert.match(frame.headers.get('content-type'), /image\/webp/);
      const body = Buffer.from(await frame.arrayBuffer());
      assert.ok(body.equals(readFileSync(join(assets, path))), path);
    }
  }

  assert.equal((await fetch(`${base}/hero-sequence.html`)).status, 404, 'CDN snippet is not staged');
});

test('fails without writing when the local assets are missing', (t) => {
  const empty = tempDir(t, 'scrollframe-html-src-');
  const out = tempDir(t, 'scrollframe-html-out-');

  const result = stage('--assets', empty, '--out', out);
  assert.equal(result.stdout, '');
  assert.equal(
    result.stderr,
    `Faltan recursos locales de la demo HTML: ${RUNTIME_ASSETS.map((name) => join(empty, name)).join(', ')}\n`,
  );
  assert.equal(result.status, 1);
  assert.deepEqual(readdirSync(out), []);
});
