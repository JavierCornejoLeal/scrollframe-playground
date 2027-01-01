import { spawnSync } from 'node:child_process';
import { copyFileSync, linkSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { products, writeHome } from './home.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const output = 'dist/shared';
const marker = output + '/.playground';
const ready = output + '/.ready';
const frameworks = ['react', 'vue', 'angular', 'next'];
// npm run build compiles each framework for its subpath in dist/site; dev keeps serving them at /.
const builds = {
  react: [['--', '--base', '/react/']],
  vue: [['--', '--base', '/vue/']],
  angular: [['--', '--base-href', '/angular/']],
  // Read by next.config.ts: static export under /next/.
  next: [[], { PLAYGROUND_BASE_PATH: '/next' }],
};
const stat = path => lstatSync(path, { throwIfNoEntry: false });
// The frames of npm run media --prefix examples; its build needs them.
const examplesMedia = () => products.every(slug => stat(`examples/public/${slug}/manifest.json`)?.isFile());

// Each dev server needs same-origin media. Link the generated copies, not the originals.
function stageProductMedia() {
  const targets = ['html', ...frameworks.map(name => name + '/public')];
  for (const slug of products) {
    const source = 'examples/public/' + slug;
    const files = ['manifest.json'];
    const variants = [];
    for (const variant of readdirSync(source, { withFileTypes: true })) {
      if (!variant.isDirectory() || !/^(mobile|tablet|desktop|large)(-light)?$/.test(variant.name)) continue;
      variants.push(variant.name);
      for (const file of readdirSync(source + '/' + variant.name, { withFileTypes: true })) {
        if (file.isFile() && file.name.endsWith('.webp')) files.push(variant.name + '/' + file.name);
      }
    }
    for (const target of targets) {
      const dest = `${output}/${target}/examples/${slug}`;
      mkdirSync(dest, { recursive: true });
      for (const variant of variants) mkdirSync(dest + '/' + variant);
      for (const file of files) {
        const path = dest + '/' + file;
        if (target === 'html') copyFileSync(source + '/' + file, path);
        else linkSync(`${output}/html/examples/${slug}/${file}`, path);
      }
    }
  }
}
// Navigation belongs to the playground, never to the standalone npm demos.
function stageSwitcher() {
  for (const name of ['html', ...frameworks]) {
    const dir = output + '/' + name;
    const entry = dir + '/' + (name === 'next' ? 'app/layout.tsx' : name === 'angular' ? 'src/index.html' : 'index.html');
    if (!stat(entry)) continue;
    const source = readFileSync(entry, 'utf8');
    const script = `<script src="./switcher.js" data-framework="${name}" defer></script>`;
    const marker = name === 'next' ? '</body>' : '</head>';
    if (!source.includes(marker)) throw new Error('Falta ' + marker + ' en ' + entry);
    copyFileSync('home/switcher.js', dir + (name === 'html' ? '' : '/public') + '/switcher.js');
    writeFileSync(entry, source.replace(marker, script + marker));
  }
}

const examplesBuild = [process.execPath, ['examples/scripts/build.mjs']];

function fail(message) {
  console.error(message);
  process.exit(1);
}

function run(command, args, env) {
  const result = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, ...env } });
  if (result.error) fail(result.error.message);
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (stat('dist')?.isSymbolicLink() || stat(output)?.isSymbolicLink()) {
  fail('No se admiten enlaces simbólicos en dist o dist/shared.');
}

if (process.argv.length > 3) fail('No se admiten argumentos adicionales.');

switch (process.argv[2]) {
  case 'setup': {
    if (stat(output)) fail('Ya existe dist/shared. Ejecutá npm run clean o apartá la carpeta.');
    // By default use the output of npm run frames; SEQUENCE points to any other folder.
    const sequence = process.env.SEQUENCE || 'dist/sequence';
    if (!stat(sequence + '/manifest.json')) {
      fail(process.env.SEQUENCE ? 'Falta manifest.json. Indicá la carpeta con SEQUENCE.'
        : 'Falta dist/sequence/manifest.json. Ejecutá npm run frames o indicá otra carpeta con SEQUENCE.');
    }
    // CI installs the examples tooling before generating their frames and passes this, so setup
    // does not install it twice. Locally setup always installs it.
    const examplesInstalled = process.env.PLAYGROUND_EXAMPLES_INSTALLED === '1';
    if (examplesInstalled && !stat('examples/node_modules')) {
      fail('Faltan las dependencias de los ejemplos. Ejecutá npm ci --prefix examples --ignore-scripts.');
    }
    run('npm', ['ci', '--prefix', 'demos/html', '--ignore-scripts']);
    run(process.execPath, ['scripts/prepare-demo.mjs', 'all', sequence]);
    writeFileSync(marker, '', { flag: 'wx' });
    for (const demo of frameworks) run('npm', ['ci', '--prefix', output + '/' + demo, '--ignore-scripts']);
    // use-scrollframe only refreshes the demo packages and their shared sequence.
    if (process.env.PLAYGROUND_DEMO_REFRESH !== '1') {
      if (!examplesInstalled) run('npm', ['ci', '--prefix', 'examples', '--ignore-scripts']);
      if (examplesMedia()) run(...examplesBuild);
      else console.log('Faltan los fotogramas de los ejemplos. '
        + 'Para verlos en dev, ejecutá npm run media --prefix examples y npm run build --prefix examples.');
    }
    try {
      stageSwitcher();
      if (examplesMedia()) stageProductMedia();
      writeHome(output + '/home');
    } catch (error) {
      fail(error.message);
    }
    writeFileSync(ready, '', { flag: 'wx' });
    break;
  }
  case 'build': {
    if (!stat(marker)?.isFile() || !stat(ready)?.isFile()) fail('Ejecutá npm run setup antes de compilar.');
    // Only build assembles the site, so setup and clean do not load it.
    const { site, writeSite } = await import('./site.mjs');
    // Remove the previous site first, so a failed build never leaves one for preview.
    rmSync(site, { recursive: true, force: true });
    if (!stat('examples/node_modules')) fail('Faltan las dependencias de los ejemplos. Ejecutá npm run clean y npm run setup.');
    if (!examplesMedia()) {
      fail('Faltan los fotogramas de los ejemplos en examples/public. Ejecutá npm run media --prefix examples.');
    }
    run(...examplesBuild);
    for (const demo of frameworks) {
      const [args, env] = builds[demo];
      run('npm', ['run', 'build', '--prefix', output + '/' + demo, ...args], env);
    }
    try {
      writeSite();
    } catch (error) {
      fail(error.message);
    }
    break;
  }
  case 'clean':
    if (!stat(output)) break;
    if (!stat(marker)?.isFile()) fail('No se reconoce dist/shared como salida de setup.');
    rmSync(output, { recursive: true });
    break;
  default:
    fail('Uso: node scripts/local.mjs <setup|build|clean>');
}
