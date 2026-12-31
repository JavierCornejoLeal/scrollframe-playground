import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',webp:'image/webp',json:'application/json',woff2:'font/woff2'};
// The pages link /#frameworks; in the playground's npm run dev that is the home page on port 8000.
const server=createServer(async(req,res)=>{let path=req.url.split('?')[0];if(path==='/')return res.writeHead(302,{Location:'http://127.0.0.1:8000/#frameworks'}).end();if(!path.startsWith('/examples/'))return res.writeHead(404).end();
 path=path.slice('/examples'.length);if(path.endsWith('/'))path+='index.html';
 if(!/^\/[\w./-]+$/.test(path)||path.includes('..'))return res.writeHead(400).end();
 try{const body=await readFile(new URL('../public'+path,import.meta.url));res.writeHead(200,{'Content-Type':types[path.split('.').pop()]??'application/octet-stream','Content-Length':body.length,'Cache-Control':path.endsWith('.webp')?'max-age=3600':'no-cache'});res.end(body)}catch{res.writeHead(404).end()}
});server.listen(Number(process.env.EXAMPLES_PORT??4192),'127.0.0.1',()=>console.log(`http://127.0.0.1:${server.address().port}/examples/{house,beer,earbuds,ring,skincare}/`));
