// Scrollframe Playground switcher: a fixed bar with two native selects to change framework and video in place.
// Contract (classic script, no dependencies; reads its attributes when it runs and mounts once the DOM is ready):
//   <script src="switcher.js" data-framework="html|react|next|angular|vue" defer></script>   video from ?video=
//   <script src="switcher.js" data-framework="example" data-video="house|beer|earbuds|ring|skincare" defer></script>
// Any other ?video=, such as links to the retired burger clip, shows the sample.
// Links go to the dev ports of scripts/serve.mjs only on 127.0.0.1 or localhost at one of those ports; anywhere else,
// including the static preview on port 8000, they are same-origin paths: /react/?video=house, /examples/house/, /.
(() => {
  'use strict';
  const script = document.currentScript;
  const own = (object, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(object, key);
  const frameworks = { html: 'HTML', react: 'React', next: 'Next.js', angular: 'Angular', vue: 'Vue' };
  const videos = { sample: 'Sample', house: 'House', beer: 'Beer', earbuds: 'Earbuds', ring: 'Ring', skincare: 'Skincare' };
  const products = ['house', 'beer', 'earbuds', 'ring', 'skincare'];
  // Page colour behind each product clip, sampled from its frames.
  // The ring is too wide for a phone crop: there its whole 16:9 frame is shown over that colour.
  const backdrops = { earbuds: '#000', ring: '#08080a', skincare: '#d3c2ae' };
  const ports = { html: '8080', react: '5173', next: '3000', angular: '4200', vue: '5174', example: '4192' };
  const framework = script && script.getAttribute('data-framework');
  const example = framework === 'example';
  const query = new URLSearchParams(location.search).get('video');
  const video = example ? script.getAttribute('data-video') : own(videos, query) ? query : 'sample';
  if (!(example ? products.includes(video) : own(frameworks, framework))) return;

  const dev = (location.hostname === '127.0.0.1' || location.hostname === 'localhost') &&
    Object.keys(ports).some(key => ports[key] === location.port);
  const origin = port => dev ? location.protocol + '//' + location.hostname + ':' + port : '';
  const href = (to, slug) => to === 'example' ? origin(ports.example) + '/examples/' + slug + '/'
    : origin(ports[to]) + (dev ? '/' : '/' + to + '/') + (slug === 'sample' ? '' : '?video=' + slug);

  const css = `:host{all:initial}
nav{position:fixed;z-index:2147483000;top:max(.5rem,env(safe-area-inset-top));right:max(.5rem,env(safe-area-inset-right));
max-width:calc(100vw - 1rem - env(safe-area-inset-left) - env(safe-area-inset-right));display:flex;flex-wrap:nowrap;
align-items:center;gap:.375rem;padding:.25rem;border:1px solid #e5e5e5;border-radius:.75rem;
background:rgb(255 255 255/.94);color:#111;box-shadow:0 2px 12px rgb(0 0 0/.12);
font:500 .8125rem/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
a{display:flex;align-items:center;justify-content:center;flex:none;gap:.375rem;padding:0 .5rem;height:2rem;
border-radius:.5rem;color:inherit;text-decoration:none;font-weight:600}
@media (max-width:39.99rem){a{width:2rem;padding:0}a span{display:none}}
a:hover{background:#f2f2f2}
label{position:relative;display:flex;min-width:0;align-items:center;gap:.375rem;color:#555}
label::after{content:'';position:absolute;right:.55rem;width:.32rem;height:.32rem;pointer-events:none;
border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-1px) rotate(45deg)}
select{appearance:none;min-width:0;max-width:8.5rem;min-height:2rem;padding:0 1.45rem 0 .4rem;border:1px solid #ccc;border-radius:.5rem;background:#fff;color:#111;
font:600 1rem/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
:focus-visible{outline:3px solid #1a73e8;outline-offset:2px}
@media (min-width:40rem){nav{padding-right:.5rem}select{font-size:.875rem}}
@media (max-width:39.99rem){label span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}
@media print{nav{display:none}}`;

  const el = (tag, attributes, ...children) => {
    const node = document.createElement(tag);
    for (const name in attributes) node.setAttribute(name, attributes[name]);
    node.append(...children);
    return node;
  };
  const choice = (label, options, value, go) => {
    const select = el('select', { autocomplete: 'off' },
      ...options.map(([key, text]) => el('option', { value: key }, text)));
    select.addEventListener('change', () => location.assign(go(select.value)));
    return [el('label', {}, el('span', {}, label), select), () => { select.value = value; }];
  };

  function mount() {
    if (!document.body || document.getElementById('scrollframe-switcher')) return;
    // Only the playground has this toolbar. Standalone demos keep their navigation,
    // and designed examples keep their editorial layout.
    if (!example) {
      // Overrides the inline-styled poster and canvas supplied by both Scrollframe adapters.
      const framing = own(backdrops, video) ? `:root, body { background: ${backdrops[video]} !important }` +
        (video === 'ring' ? ' @media (max-aspect-ratio: 4/5) { img[src*="/examples/ring/"], canvas { object-fit: contain !important } }' : '') : '';
      document.head.append(el('style', {}, '.page-text { display: none }' + framing));
    }
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    for (const [name, value] of [['viewBox', '0 0 24 24'], ['width', '18'], ['height', '18'], ['aria-hidden', 'true'],
      ['focusable', 'false'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'],
      ['stroke-linejoin', 'round']]) svg.setAttribute(name, value);
    path.setAttribute('d', 'M3 11 12 3l9 8M5 9.5V21h5v-6h4v6h5V9.5');
    svg.append(path);
    const back = 'Back to all integrations';
    const home = el('a', { href: origin('8000') + '/', 'aria-label': back, title: back }, svg, el('span', {}, back));
    const all = Object.keys(frameworks).map(key => [key, frameworks[key]]);
    const [first, resetFramework] = choice('Framework',
      video === 'sample' ? all : [['example', 'Example'], ...all], framework, to => href(to, video));
    const [second, resetVideo] = choice('Video', (example ? products : Object.keys(videos)).map(key => [key, videos[key]]),
      video, slug => href(framework, slug));
    const host = el('div', { id: 'scrollframe-switcher' });
    host.attachShadow({ mode: 'open' }).append(el('style', {}, css),
      el('nav', { 'aria-label': 'Demo switcher' }, home, first, second));
    const reset = () => { resetFramework(); resetVideo(); };
    reset();
    // A page restored from the back/forward cache keeps whatever the selects showed when it was left.
    addEventListener('pageshow', reset);
    document.body.append(host);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
