// Writes the pages into public/, next to the frames that scripts/media.sh generates. The site must serve public/ at
// ROOT (/examples by default), because every URL in the pages and manifests starts with it.
import {copyFileSync,existsSync,mkdirSync,readFileSync as read,writeFileSync as write} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {parseManifest,renderStageMarkup} from '@scrollframe/core';
const font=(family,file,weight)=>`@font-face{font-family:'${family}';src:url(${ROOT}/fonts/${file}.woff2) format('woff2');font-weight:${weight};font-display:swap}`;
const base=`*{box-sizing:border-box}body{margin:0;overflow-x:clip}h1,h2,p{margin:0}
html{-webkit-text-size-adjust:100%}a{color:inherit;text-underline-offset:.2em}
a:focus-visible{outline:3px solid currentColor;outline-offset:4px}
.moving .captions{height:100svh}.moving .caption{grid-area:1/1;--p:var(--sf-progress,0);opacity:min((var(--p) - var(--in))/.045,(var(--out) - var(--p))/.045)}
html:not(.moving) scroll-sequence{height:auto}
.made{display:grid;gap:2rem 4rem;padding:clamp(3.5rem,9vw,7rem) clamp(1.25rem,5vw,5rem)}
.made h2{font-size:clamp(1.75rem,3.6vw,3rem);line-height:1.1;max-width:20ch;text-wrap:balance}
.made p{max-width:58ch;line-height:1.55}
.made pre{margin:0;padding:1rem 1.25rem;overflow-x:auto;border-radius:8px;font:500 .9375rem/1.6 ui-monospace,Menlo,Consolas,monospace;background:var(--code-bg);color:var(--code-ink)}
.made nav{display:flex;flex-wrap:wrap;gap:.75rem 2rem;font-weight:600}
.made small{font-size:.875rem}
@media(min-width:60rem){.made{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.made nav,.made small{grid-column:1/-1}}
@media(max-width:30rem){.made pre{font-size:.75rem}}`;
const ROOT=process.env.ROOT_PATH??'/examples';
process.chdir(new URL('..',import.meta.url).pathname);
const module=createRequire(import.meta.url);
const packageDir=name=>module.resolve(name+'/package.json').replace(/package\.json$/,'');
mkdirSync('public/fonts',{recursive:true});
for(const [name,file] of [['@fontsource-variable/albert-sans','albert-sans-latin-wght-normal'],['@fontsource/alfa-slab-one','alfa-slab-one-latin-400-normal'],['@fontsource/bagel-fat-one','bagel-fat-one-latin-400-normal']]){
 const short=name.split('/')[1];
 copyFileSync(packageDir(name)+'files/'+file+'.woff2','public/fonts/'+short+'.woff2');
 copyFileSync(packageDir(name)+'LICENSE','public/fonts/'+short+'-LICENSE.txt');
}
for(const file of ['index.global.js','scroll-sequence.css'])copyFileSync('node_modules/@scrollframe/element/dist/'+file,'public/'+file);
write('public/icon.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1d1c1a"/><path d="M8 9h16v3H8zM8 14.5h11v3H8zM8 20h6v3H8z" fill="#f4f3f0"/></svg>');
// The same FFmpeg the Scrollframe CLI would pick: FFMPEG_PATH, the bundled one, then PATH.
const bundled=module('ffmpeg-static');
const ffmpeg=process.env.FFMPEG_PATH||(existsSync(bundled)?bundled:'ffmpeg');
// One still per example, for the home cards and link previews.
import { statSync } from 'node:fs';
const stills={house:.39,beer:.48,burger:.31};
for(const [slug,at] of Object.entries(stills)){
 if(!existsSync('public/'+slug+'/manifest.json'))throw new Error('No frames for "'+slug+'": run npm run media first.');
 const {frameCount, sets, lightSets = [], poster, pattern, padding} =
   JSON.parse(read('public/'+slug+'/manifest.json'));
 if (!Number.isSafeInteger(frameCount) || frameCount < 1 || !sets?.length) {
   throw new Error(`Invalid manifest for ${slug}: run npm run media -- ${slug}`);
 }
 for (const {dir} of [...sets, ...lightSets]) {
   const check = file => {
     const path = `public/${slug}/${dir}/${file}`;
     const stat = statSync(path, {throwIfNoEntry:false});
     if (!stat?.isFile() || !stat.size) {
       throw new Error(`Missing or empty ${path}: run npm run media -- ${slug}`);
     }
   };
   check(poster);
   for (let i = 0; i < frameCount; i++) {
     check(pattern.replace('{index}', String(i).padStart(padding, '0')));
   }
 }
 const frame='public/'+slug+'/desktop/frame-'+String(Math.round(at*(frameCount-1))).padStart(4,'0')+'.webp';
 const crop=slug==='burger'?'scale=1200:-2,crop=1200:900:0:ih-950':'scale=1200:900:force_original_aspect_ratio=increase,crop=1200:900';
 execFileSync(ffmpeg,['-v','error','-y','-i',frame,'-vf',crop,'-c:v','libwebp','-quality','82','public/'+slug+'/card.webp']);
}
const pages={
 house:{title:'House for sale',credit:'7578540/',alt:'Moving through a bright open kitchen towards the living room and the garden',length:'620vh',
 fonts:font('Albert Sans','albert-sans','100 900'),
 // One listing panel; its text changes with the room in view.
 css:`html{background:#e9e6e1;color:#22211f;font-family:'Albert Sans',system-ui,sans-serif;--code-bg:#22211f;--code-ink:#f4f1ec}
.panel{align-self:end;height:auto!important;display:grid;margin:clamp(1rem,3vw,2.5rem);padding:clamp(1.25rem,2.4vw,2.25rem);width:min(27rem,calc(100% - 2rem));background:#fbfaf8;border-radius:4px}
.moving scroll-sequence>.wrap{height:100svh;display:grid;pointer-events:none}.wrap a{pointer-events:auto}
.caption :is(h1,h2){font-size:clamp(1.75rem,2.9vw,2.6rem);line-height:1.08;letter-spacing:-.025em;font-weight:480;text-wrap:balance}
.caption p{margin-top:.75rem;line-height:1.5;text-wrap:pretty}
.visit{justify-self:start;margin-top:1.5rem;padding:.8rem 1.25rem;background:#22211f;color:#fbfaf8;border-radius:4px;text-decoration:none;font-weight:600}.visit:hover{background:#45423d}
html:not(.moving) .panel{gap:1.75rem}html:not(.moving) .wrap{padding-top:30svh}`,
 body:`<div class="wrap"><div class="captions panel">
<div class="caption" style="--in:-1;--out:.2"><h1>Come in, the kitchen is first.</h1><p>An open ground floor, shown in one walk. Scroll to move through it.</p></div>
<div class="caption" style="--in:.23;--out:.45"><h2>Four seats at the island</h2><p>One marble top for cooking, breakfast and homework.</p></div>
<div class="caption" style="--in:.48;--out:.72"><h2>Daylight on two sides</h2><p>High windows over the counter, and a glass wall at the far end.</p></div>
<div class="caption" style="--in:.75;--out:2"><h2>Straight out to the garden</h2><p>From the sink you can see the sofa, the lawn and the terrace.</p></div>
<a class="visit" href="#made">Book a visit</a></div></div>`},
 beer:{title:'Lager',credit:'5538050/',alt:'Lager being poured into a glass until it is full and clear',length:'520vh',
 fonts:font('Alfa Slab One','alfa-slab-one','400'),
 css:`html{background:#2b1c0d;color:#fff3d6;font-family:system-ui,sans-serif;--code-bg:#2b1c0d;--code-ink:#fff3d6}
.captions{display:grid;padding:clamp(1.25rem,6vh,4rem) 7vw;pointer-events:none;justify-items:center}
.caption{align-self:center;text-align:center;font:400 clamp(2.5rem,8.4vw,8.25rem)/.98 'Alfa Slab One',Georgia,serif;letter-spacing:-.01em;max-width:11ch;text-wrap:balance}
.caption small{display:block;margin-top:1.25rem;font:500 clamp(1.0625rem,1.5vw,1.375rem)/1.45 system-ui,sans-serif;letter-spacing:0}
.top{align-self:start;color:#fff8e6;text-shadow:0 0 .5em #2b1c0dcc,0 0 .12em #2b1c0d99}.dark{color:#3a1f05}
.made{background:#e0a02c;color:#2b1c0d}.made h2{font-family:'Alfa Slab One',Georgia,serif;font-weight:400}
html:not(.moving) .captions{gap:4rem}html:not(.moving) .caption{color:#fff8e6;text-shadow:0 0 .5em #2b1c0d,0 0 .12em #2b1c0d}`,
 body:`<div class="captions">
<h1 class="caption top" style="--in:-1;--out:.19">Take a clean glass.<small>Scroll to pour.</small></h1>
<p class="caption dark" style="--in:.5;--out:.71">Let it settle.<small>The haze is only bubbles.</small></p>
<p class="caption dark" style="--in:.77;--out:2">Now it’s ready.<small>A pale lager, best served cold.</small></p></div>`},
 burger:{title:'Burger',credit:'8879542/',alt:'A cheeseburger with ketchup turning slowly on a wooden board',length:'620vh',
 fonts:font('Bagel Fat One','bagel-fat-one','400'),
 // Text on one side and the product on the other; on phones the text sits on the dark wall above it.
 css:`html{background:#1e2021;color:#ffefd6;font-family:system-ui,sans-serif;--code-bg:#1e2021;--code-ink:#ffefd6}
.captions{display:grid;padding:clamp(1.25rem,5vw,5rem);pointer-events:none}
.caption{align-self:start;max-width:34rem}
.caption :is(h1,h2){font:400 clamp(2.75rem,6.8vw,6.5rem)/.98 'Bagel Fat One',system-ui,sans-serif;letter-spacing:-.01em;text-wrap:balance}
.caption p{margin-top:1.1rem;max-width:30ch;font-size:clamp(1.0625rem,1.5vw,1.375rem);line-height:1.45;color:#e6d8c2;text-wrap:balance}
scroll-sequence :is(canvas,img){object-position:50% 90%}
@media(min-aspect-ratio:1/1){.caption{align-self:center;max-width:42vw}
scroll-sequence>[data-sf-stage]{width:58vw;justify-self:end;-webkit-mask-image:linear-gradient(90deg,#0000,#0003 7%,#000b 16%,#000 25%);mask-image:linear-gradient(90deg,#0000,#0003 7%,#000b 16%,#000 25%)}}
.made{background:#c4301c;color:#fff4e2}.made h2{font-family:'Bagel Fat One',system-ui,sans-serif;font-weight:400}
html:not(.moving) .captions{gap:2.5rem}html:not(.moving) .caption{max-width:min(34rem,42vw)}
@media(max-aspect-ratio:1/1){html:not(.moving) .captions{padding-top:100svh}html:not(.moving) .caption{max-width:none}}`,
 body:`<div class="captions">
<div class="caption" style="--in:-1;--out:.19"><h1>Turn the burger.</h1><p>Scroll to see it from every side.</p></div>
<div class="caption" style="--in:.23;--out:.5"><h2>Follow the ketchup</h2><p>Over the cheese, down the bun and onto the board.</p></div>
<div class="caption" style="--in:.55;--out:.76"><h2>Greens on this side</h2><p>Lettuce under the cheese, still crisp.</p></div>
<div class="caption" style="--in:.8;--out:2"><h2>Now pick where to bite</h2><p>There is no wrong side.</p></div></div>`}};
const names={house:'A house tour',beer:'A drink being poured',burger:'A product that turns'};
const site=process.env.SITE_URL??'';
const head=(title,description,image,path,extra)=>`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:type" content="website">${site?`\n<meta property="og:url" content="${site}${path}">\n<meta property="og:image" content="${site}${image}">\n<meta name="twitter:card" content="summary_large_image">`:''}
<link rel="icon" href="${ROOT}/icon.svg" type="image/svg+xml">
${extra}
</head>`;
const js="if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!navigator.connection?.saveData)document.documentElement.classList.add('moving')";
copyFileSync('../home/switcher.js','public/switcher.js');
for(const [slug,p] of Object.entries(pages)){
 const file='public/'+slug+'/manifest.json';const raw={...JSON.parse(read(file)),baseUrl:ROOT+'/'+slug};write(file,JSON.stringify(raw));
 const stage=renderStageMarkup(parseManifest(raw),{alt:p.alt});
 const others=Object.keys(pages).filter(x=>x!==slug).map(x=>`<a href="${ROOT}/${x}/">${names[x]}</a>`).join(' ');
 write('public/'+slug+'/index.html',head(p.title+' · Scrollframe example',names[slug]+' that follows your scroll, built from one short video with Scrollframe.',ROOT+'/'+slug+'/card.webp',ROOT+'/'+slug+'/',`<link rel="stylesheet" href="${ROOT}/scroll-sequence.css">
<script>${js}</script>
<script src="${ROOT}/index.global.js" defer></script>
<script src="${ROOT}/switcher.js" data-framework="example" data-video="${slug}" defer></script>
<style>${p.fonts}
${base}
${p.css}</style>`)+`
<body>
<main><scroll-sequence src="${ROOT}/${slug}/manifest.json" alt="${p.alt}" scroll-length="${p.length}">${stage}
${p.body}</scroll-sequence></main>
<footer class="made" id="made">
<div><h2>This page is one short video.</h2><p style="margin-top:1rem">Scrollframe cuts it into images and shows the one that matches your scroll. The texts are plain HTML on top. The product is made up; the technique is real.</p></div>
<pre><code>npx @scrollframe/cli your-video.mp4

&lt;scroll-sequence src="/${slug}/manifest.json"&gt;
  Your text
&lt;/scroll-sequence&gt;</code></pre>
<nav aria-label="More">${others} <a href="/#frameworks">Try it in React, Next, Vue or Angular</a> <a href="https://github.com/JavierCornejoLeal/scrollframe">GitHub</a></nav>
<small>Video from <a href="https://www.pexels.com/video/${p.credit}">Pexels</a>.</small>
</footer>
</body></html>`);
}
