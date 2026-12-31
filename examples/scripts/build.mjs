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
// The product pages end in a demo store: a real form that only fills in an order summary, nothing is sent.
const shop=`h3,dl{margin:0}.order{pointer-events:auto}
.buy{display:grid;gap:2.5rem 5rem;padding:clamp(3.5rem,9vw,7rem) clamp(1.25rem,5vw,5rem);background:var(--buy-bg);color:var(--buy-ink)}
.buy h2{font-size:clamp(2.25rem,5vw,4rem);line-height:1;text-wrap:balance}
.buy-copy p{max-width:46ch;margin-top:1rem;line-height:1.55;color:var(--muted)}
.buy-copy .price{margin-top:1.5rem;font-size:clamp(1.5rem,2.4vw,2rem);color:inherit}
.buy-form,.summary{display:grid;gap:1.1rem;align-content:start}
.buy label{display:grid;gap:.45rem;font-weight:600}
.buy :is(select,input){font:inherit;font-weight:400;min-height:2.9rem;padding:.6rem .8rem;border:1px solid var(--line);border-radius:var(--r);background:var(--buy-bg);color:inherit}
.buy button{font:inherit;font-weight:650;min-height:3rem;padding:.8rem 1.4rem;border:1px solid var(--accent);border-radius:var(--r);background:var(--accent);color:var(--accent-ink);cursor:pointer}
.buy button.quiet{justify-self:start;background:none;color:inherit;border-color:var(--line)}
.buy :is(select,input,button):focus-visible,.summary:focus-visible{outline:3px solid var(--focus);outline-offset:3px}
.note{font-size:.9375rem;line-height:1.5;color:var(--muted)}
.summary{padding:clamp(1.25rem,3vw,2rem);border:1px solid var(--line);border-radius:var(--r)}
.summary[hidden]{display:none}.summary h3{font-size:1.25rem}.summary dl{display:grid;grid-template-columns:auto 1fr;gap:.6rem 1rem}
.summary dd{margin:0;text-align:right}.summary .total{font-weight:700}
@media(min-width:60rem){.buy{grid-template-columns:minmax(0,1fr) minmax(0,26rem)}.summary{grid-column:2}}`;
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const buy=({name,text,label,options})=>{const prices=options.map(o=>o[1]),low=Math.min(...prices);return `
<section class="buy" id="buy" aria-labelledby="buy-title">
<div class="buy-copy"><h2 id="buy-title">${name}</h2><p>${text}</p><p class="price">${prices.every(x=>x===low)?'':'From '}${money(low)}</p></div>
<form class="buy-form" aria-label="Order ${name}">
<label>${label}<select name="option">${options.map(([o,price])=>`<option value="${o}" data-price="${price}">${o}${prices.every(x=>x===low)?'':', '+money(price)}</option>`).join('')}</select></label>
<label>Quantity<input type="number" name="qty" min="1" max="5" value="1" required></label>
<button type="submit" aria-controls="summary">Review order</button>
<p class="note">This is a demo store. Reviewing an order sends nothing and charges nothing.</p>
</form>
<div class="summary" id="summary" role="region" aria-labelledby="summary-title" tabindex="-1" hidden>
<h3 id="summary-title">Order summary (demo)</h3>
<dl><dt>${name}</dt><dd data-option></dd><dt>Quantity</dt><dd data-qty></dd><dt class="total">Total</dt><dd class="total" data-total></dd></dl>
<p class="note">Demo only: no order was placed and nothing was charged.</p>
<button type="button" class="quiet" data-edit>Change order</button>
</div>
</section>
<script>{const f=document.querySelector('.buy-form'),s=document.getElementById('summary'),m=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
f.addEventListener('submit',e=>{e.preventDefault();const o=f.option.selectedOptions[0],q=+f.qty.value;s.querySelector('[data-option]').textContent=o.value;s.querySelector('[data-qty]').textContent=q;s.querySelector('[data-total]').textContent=m(o.dataset.price*q);s.hidden=false;s.focus()});
f.addEventListener('input',()=>{s.hidden=true});
s.querySelector('[data-edit]').addEventListener('click',()=>{s.hidden=true;f.option.focus()})}</script>`};
const ROOT=process.env.ROOT_PATH??'/examples';
process.chdir(new URL('..',import.meta.url).pathname);
const module=createRequire(import.meta.url);
const packageDir=name=>module.resolve(name+'/package.json').replace(/package\.json$/,'');
mkdirSync('public/fonts',{recursive:true});
for(const [name,file] of [['@fontsource-variable/albert-sans','albert-sans-latin-wght-normal'],['@fontsource/alfa-slab-one','alfa-slab-one-latin-400-normal']]){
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
const stills={house:.39,beer:.48,earbuds:.5,ring:.4,skincare:.8};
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
 const cover='scale=1200:900:force_original_aspect_ratio=increase,crop=1200:900';
 // The bottle stands left of centre, so its card is cut around it; the small earbuds are brought closer; the whole
 // ring is kept, on its own dark background.
 const crop={skincare:'scale=-2:900,crop=1200:900:(iw-1200)*.2:0',earbuds:'scale=-2:1350,crop=1200:900',ring:'scale=1200:-2,pad=1200:900:0:(oh-ih)/2:color=0x08080a'}[slug]??cover;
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
 earbuds:{title:'Nocto One earbuds',credit:'9636767/',alt:'White wireless earbuds turning slowly on a black background',length:'560vh',
 fonts:font('Albert Sans','albert-sans','100 900'),
 // Thin white type on black: the earbuds are small in the middle, so the words keep to the left, or the bottom on phones.
 css:`html{background:#000;color:#f3f4f6;font-family:'Albert Sans',system-ui,sans-serif;--code-bg:#1b1c1f;--code-ink:#f3f4f6;
--buy-bg:#000;--buy-ink:#f3f4f6;--muted:#a3a7ae;--line:#4a4d53;--accent:#f3f4f6;--accent-ink:#000;--focus:#8fb4ff;--r:999px}
.captions{display:grid;padding:clamp(1.5rem,5vw,5rem);pointer-events:none}
.caption{align-self:end;max-width:24rem}
.caption :is(h1,h2){font-size:clamp(2.5rem,5.6vw,5.25rem);line-height:.96;font-weight:200;letter-spacing:-.045em;text-wrap:balance}
.caption p{margin-top:1rem;max-width:30ch;font-size:clamp(1rem,1.3vw,1.1875rem);line-height:1.5;color:#a3a7ae}
.order{display:inline-block;margin-top:1.5rem;padding:.8rem 1.4rem;border-radius:999px;background:#f3f4f6;color:#000;font-weight:650;text-decoration:none}
.order:focus-visible{outline-color:#8fb4ff}
@media(min-aspect-ratio:4/3){.caption{align-self:center;max-width:min(24rem,26vw)}
/* The clip leaves a wide black margin: bring the product closer. */
scroll-sequence :is(canvas,img){transform:scale(1.35)}}
.buy h2{font-weight:200;letter-spacing:-.04em}.buy .summary{border-radius:1.5rem}.buy :is(select,input){border-radius:.75rem}
.made{background:#16171a;color:#f3f4f6}.made h2{font-weight:300;letter-spacing:-.02em}
html:not(.moving) .captions{gap:3rem;padding-top:100svh}`,
 body:`<div class="captions">
<div class="caption" style="--in:-1;--out:.2"><h1>Nocto One</h1><p>Quiet wireless earbuds, in white, with a case the size of a pebble. Scroll to turn them.</p></div>
<div class="caption" style="--in:.24;--out:.47"><h2>Made to disappear</h2><p>A short stem and a soft tip, so they sit inside the ear instead of on it.</p></div>
<div class="caption" style="--in:.51;--out:.74"><h2>One tap, one gesture</h2><p>Tap to pause. Hold to hear the room around you without taking them out.</p></div>
<div class="caption" style="--in:.78;--out:2"><h2>Ready when you open it</h2><p>The case charges them on the way and fits a coin pocket.</p><a class="order" href="#buy">Order Nocto One, $129</a></div></div>`,
 buy:{name:'Nocto One',text:'White earbuds with a charging case and silicone tips in three sizes. Pick the size you will start with; the other two come in the box.',label:'Ear tips to fit',options:[['Small',129],['Medium',129],['Large',129]]}},
 ring:{title:'Ilse diamond ring',credit:'4004214/',alt:'A diamond engagement ring turning slowly on a dark background',length:'560vh',
 fonts:'',
 // A jeweller's window: the whole ring always shows, fitted onto a field the colour of the clip's own background, with the
 // clip's edges faded into it. Words sit above it on phones and beside it on wide screens.
 css:`html{background:#08080a;color:#f1e9dc;font-family:'Didot','Bodoni 72','Iowan Old Style','Palatino Linotype',Georgia,serif;--code-bg:#1c1a17;--code-ink:#f1e9dc;
--buy-bg:#08080a;--buy-ink:#f1e9dc;--muted:#bdb2a1;--line:#5c5346;--accent:#d2b67e;--accent-ink:#08080a;--focus:#d2b67e;--r:0;--band:28.125vw}
scroll-sequence :is(canvas,img){object-fit:contain!important;--fade:linear-gradient(#0000 calc(50% - var(--band)),#000 calc(50% - var(--band)*.8),#000 calc(50% + var(--band)*.8),#0000 calc(50% + var(--band)));-webkit-mask-image:var(--fade);mask-image:var(--fade)}
.captions{display:grid;padding:clamp(4.5rem,9vh,5rem) 6vw 2rem;pointer-events:none;justify-items:center;text-align:center}
.caption{align-self:start;max-width:34rem;text-shadow:0 0 1.5em #08080a}
.caption :is(h1,h2){font-size:clamp(2.25rem,4.4vw,4rem);line-height:1.04;font-weight:400;font-style:italic;text-wrap:balance}
.caption p{margin:1rem auto 0;max-width:34ch;font-size:clamp(1.0625rem,1.35vw,1.25rem);line-height:1.6;color:#d8cdbb}
.order{display:inline-block;margin-top:1.25rem;padding:.75rem 1.5rem;border:1px solid #d2b67e;color:#f1e9dc;text-decoration:none;letter-spacing:.02em}
.order:hover{background:#d2b67e;color:#08080a}
@media(min-aspect-ratio:4/3){html{--band:17.4375vw}scroll-sequence>[data-sf-stage]{width:62vw;justify-self:end}
.captions{justify-items:start;text-align:left;padding:clamp(1.5rem,5vw,5rem)}.caption{align-self:center;max-width:min(28rem,30vw)}.caption p{margin-left:0}}
.buy h2{font-weight:400;font-style:italic}.buy-copy p{line-height:1.65}
.made{background:#1c1a17;color:#f1e9dc}.made h2{font-weight:400;font-style:italic}
html:not(.moving) .captions{gap:3rem;padding-top:100svh}`,
 body:`<div class="captions">
<div class="caption" style="--in:-1;--out:.2"><h1>The Ilse ring</h1><p>One round diamond, raised above a band of smaller ones. Scroll to turn it in the light.</p></div>
<div class="caption" style="--in:.24;--out:.47"><h2>Held up by four claws</h2><p>The centre stone sits high and open, so light reaches it from the sides as well as from above.</p></div>
<div class="caption" style="--in:.51;--out:.74"><h2>Small stones all along</h2><p>A row of diamonds follows the band over the top of the finger, where it shows.</p></div>
<div class="caption" style="--in:.78;--out:2"><h2>Made to your size</h2><p>Choose the size and we make the ring for you.</p><a class="order" href="#buy">Order the Ilse, $2,400</a></div></div>`,
 buy:{name:'Ilse ring',text:'A round centre diamond in a four-claw setting, on a white gold band set with smaller diamonds. Each ring is made to order in the size you choose.',label:'Ring size (US)',options:['4','4.5','5','5.5','6','6.5','7','7.5','8','8.5','9'].map(x=>['Size '+x,2400])}},
 skincare:{title:'Ferne daily serum',credit:'6802248/',alt:'A hand placing a skincare bottle on a white pedestal',length:'520vh',
 fonts:'',
 // Soft sand and a humanist face; the bottle lands left of centre, so the words sit on the right, or at the top on phones.
 css:`html{background:#e7dccb;color:#3a2e24;font-family:Optima,Candara,'Segoe UI',system-ui,sans-serif;--code-bg:#3a2e24;--code-ink:#f4eee5;
--buy-bg:#f4eee5;--buy-ink:#3a2e24;--muted:#65564a;--line:#b9a991;--accent:#4f5638;--accent-ink:#f4eee5;--focus:#4f5638;--r:.5rem}
.captions{display:grid;padding:clamp(1.5rem,5vw,5rem);pointer-events:none}
.caption{align-self:start;max-width:28rem;padding:clamp(1.25rem,2.2vw,2rem);background:#f4eee5eb;border-radius:1rem}
.caption :is(h1,h2){font-size:clamp(2.25rem,5vw,4.5rem);line-height:1.02;font-weight:400;letter-spacing:-.02em;text-wrap:balance}
.caption p{margin-top:1rem;max-width:32ch;font-size:clamp(1.0625rem,1.35vw,1.25rem);line-height:1.5;color:#5a4b3f}
.order{display:inline-block;margin-top:1.5rem;padding:.8rem 1.4rem;border-radius:.5rem;background:#4f5638;color:#f4eee5;font-weight:600;text-decoration:none}
@media(min-aspect-ratio:4/3){.caption{align-self:center;justify-self:end;max-width:min(28rem,34vw)}}
@media(max-aspect-ratio:1/1){.captions{padding:1rem}.caption{align-self:end}
.caption :is(h1,h2){font-size:clamp(2rem,8vw,3rem)}.caption p{margin-top:.6rem}.order{margin-top:1rem}}
.made{background:#4f5638;color:#f4eee5}
html:not(.moving) .captions{gap:3rem;padding-top:100svh}html:not(.moving) .caption{justify-self:start}`,
 body:`<div class="captions">
<div class="caption" style="--in:-1;--out:.2"><h1>Ferne daily serum</h1><p>A light serum for mornings and evenings. Scroll to set it down.</p></div>
<div class="caption" style="--in:.24;--out:.47"><h2>Keep it where you will see it</h2><p>A weighted glass bottle that stands steady on a shelf or by the sink.</p></div>
<div class="caption" style="--in:.51;--out:.74"><h2>Two pumps are enough</h2><p>Warm the serum between your fingers and press it in after washing.</p></div>
<div class="caption" style="--in:.78;--out:2"><h2>Unscented, on purpose</h2><p>No added fragrance, so it sits quietly under anything else you use.</p><a class="order" href="#buy">Order Ferne, from $24</a></div></div>`,
 buy:{name:'Ferne daily serum',text:'A fragrance-free serum in a glass pump bottle. Start with the small one, or take the full size.',label:'Bottle',options:[['15 ml',24],['30 ml',38]]}}};
const names={house:'A house tour',beer:'A drink being poured',earbuds:'Wireless earbuds',ring:'A diamond ring',skincare:'Skincare'};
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
${base}${p.buy?'\n'+shop:''}
${p.css}</style>`)+`
<body>
<main><scroll-sequence src="${ROOT}/${slug}/manifest.json" alt="${p.alt}" scroll-length="${p.length}">${stage}
${p.body}</scroll-sequence>${p.buy?buy(p.buy):''}</main>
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
