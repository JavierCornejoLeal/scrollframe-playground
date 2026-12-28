import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

// The example pages link /#frameworks; in dev that request reaches port 4192, so it returns to the home page.
test('el servidor de los ejemplos devuelve su raíz a /#frameworks de la portada de dev', async t => {
  const child = spawn(process.execPath, [fileURLToPath(new URL('../examples/scripts/serve.mjs', import.meta.url))],
    { env: { ...process.env, EXAMPLES_PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => child.kill());
  const [line] = await once(child.stdout, 'data');
  const origin = String(line).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  assert.notEqual(origin, 'http://127.0.0.1:0');
  const root = await fetch(origin + '/', { redirect: 'manual' });
  assert.equal(root.status, 302);
  assert.equal(root.headers.get('location'), 'http://127.0.0.1:8000/#frameworks');
  // Other paths outside /examples/ still do not exist.
  assert.equal((await fetch(origin + '/other', { redirect: 'manual' })).status, 404);
});
