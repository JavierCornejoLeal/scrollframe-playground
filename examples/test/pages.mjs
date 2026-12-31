// Checks a running site: node test/pages.mjs [origin]. Defaults to `npm run dev`. Screenshots go to test/out/.
import {chromium,firefox,webkit} from 'playwright';import assert from 'node:assert/strict';import {mkdirSync} from 'node:fs';mkdirSync('test/out',{recursive:true});
const origin=(process.argv[2]??'http://127.0.0.1:4192').replace(/\/$/,'');
const points={house:[0,.1,.34,.6,.9],beer:[0,.12,.38,.6,.95],earbuds:[0,.12,.36,.62,.92],ring:[0,.12,.36,.62,.92],skincare:[0,.12,.36,.62,.92]};
// The product pages end in a demo store: option, quantity and the total it shows for them.
const shops={earbuds:['Medium',2,'$258'],ring:['Size 6.5',1,'$2,400'],skincare:['30 ml',3,'$114']};
for(const [type,vp,name] of [[chromium,{width:1440,height:810},'desk'],[chromium,{width:390,height:844},'phone'],[firefox,{width:1440,height:810},'ff'],[webkit,{width:390,height:844},'wk']]){
 const b=await type.launch();try{for(const [slug,ps] of Object.entries(points)){
 const p=await b.newPage({viewport:vp,deviceScaleFactor:name==='phone'?2:1});const errors=[];p.on('pageerror',x=>errors.push(x.message));p.on('response',r=>r.status()>=400&&errors.push(r.status()+' '+r.url()));
 await p.goto(origin+'/examples/'+slug+'/');let i=0;const seen=[];
 for(const g of ps){await p.evaluate(g=>{const s=document.querySelector('scroll-sequence');scrollTo(0,s.offsetTop+(s.offsetHeight-innerHeight)*g)},g);
 await p.waitForFunction(g=>{const s=document.querySelector('scroll-sequence');return s.querySelector('canvas')&&Math.abs(parseFloat(getComputedStyle(s).getPropertyValue('--sf-progress'))-g)<.003},g,{timeout:15000});await p.waitForTimeout(450);
 const v=await p.evaluate(()=>[...document.querySelectorAll('.caption')].filter(c=>+getComputedStyle(c).opacity>.5).map(c=>{const r=c.getBoundingClientRect();return [c.innerText.split('\n')[0],r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight]}));
 assert(v.length<=1,JSON.stringify(v));assert(v.every(x=>x[1]),slug+' caption outside '+name);v[0]&&seen.push(v[0][0]);
 if(name==='desk'||name==='phone')await p.screenshot({path:'test/out/'+slug+'-'+name+'-'+(i++)+'.jpg',type:'jpeg',quality:82})}
 if(slug==='ring')assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('scroll-sequence canvas')).objectFit),'contain','ring cropped '+name);
 if(shops[slug]){const [option,qty,total]=shops[slug],url=p.url(),summary=p.getByRole('region',{name:'Order summary (demo)'});
  await p.getByRole('link',{name:/^Order /}).click();await p.waitForFunction(()=>location.hash==='#buy');
  assert(!await summary.isVisible(),slug+' summary shown early');
  const form=p.getByRole('form',{name:/^Order /});await form.getByRole('combobox').selectOption(option);await form.getByRole('spinbutton',{name:'Quantity'}).fill(String(qty));
  await form.getByRole('button',{name:'Review order'}).click();await summary.waitFor();
  const text=await summary.innerText();assert(text.includes(option)&&text.includes(total)&&/nothing was charged/.test(text),slug+' summary '+text);
  assert.equal(p.url(),url+'#buy',slug+' left the page');assert(await summary.evaluate(s=>s===document.activeElement),slug+' summary not focused');
  if(name==='desk'||name==='phone')await summary.screenshot({path:'test/out/'+slug+'-'+name+'-order.jpg',type:'jpeg',quality:82});
  await p.getByRole('button',{name:'Change order'}).click();assert(!await summary.isVisible(),slug+' summary stays');
  // Editing the form after a review must not leave the old total on screen.
  await form.getByRole('button',{name:'Review order'}).click();await summary.waitFor();await form.getByRole('spinbutton',{name:'Quantity'}).fill('4');
  assert(!await summary.isVisible(),slug+' summary out of date');}
 await p.evaluate(()=>scrollTo(0,1e6));await p.waitForTimeout(250);if(name==='desk'||name==='phone')await p.screenshot({path:'test/out/'+slug+'-'+name+'-5.jpg',type:'jpeg',quality:82});
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+slug+name);assert.deepEqual(errors,[]);console.log(name,slug,new Set(seen).size,'texts ok');await p.close()}
 }finally{await b.close()}}
const b=await chromium.launch();for(const slug of Object.keys(points)){const p=await b.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});await p.goto(origin+'/examples/'+slug+'/');await p.waitForTimeout(400);assert(await p.evaluate(()=>[...document.querySelectorAll('.caption')].every(c=>+getComputedStyle(c).opacity===1&&c.getBoundingClientRect().height>0)));
 // Every example has its 1200x900 card for the home page and link previews.
 assert.deepEqual(await p.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();return [i.naturalWidth,i.naturalHeight]},'card.webp'),[1200,900],slug+' card');
 await p.screenshot({path:'test/out/'+slug+'-reduced.jpg',type:'jpeg',quality:80,fullPage:true});await p.close()}await b.close();console.log('reduced motion ok');
