/* Local server: builds the data if it is out of date, serves the site, rebuilds and reloads when something changes.
   --dist serves the finished static build instead. Listens on this computer only. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {spawn} from 'node:child_process';
import {ROOT,config,needData} from './config.mjs';
import {current,fingerprint,imageManifest} from './build-data.mjs';

const DIST=process.argv.includes('--dist'),port=Number(process.env.PORT)||config.port;
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
const clients=new Set();
const reload=()=>{for(const c of clients)c.write('data: reload\n\n')};
/* Added to the page: reloads it when /__live says so. /__live keeps its connection open, and a browser opens only 6 to a
   site, all tabs together, so one connection per tab froze the site at 6 tabs. One tab has it and tells the others; when
   that tab is closed, the next one takes over. RUN: a page from an earlier run of the server reloads too. */
const RUN=String(Date.now());
const LIVE=`<script>{const tabs=new BroadcastChannel('live'),reload=()=>location.reload();tabs.onmessage=reload;
navigator.locks.request('live',()=>new Promise(()=>{new EventSource('/__live?${RUN}').onmessage=()=>{tabs.postMessage('');reload()}}))}</script>`;
/* a separate process, so changed model code is picked up */
let building=false,again=false;
function build(){
  if(building){again=true;return Promise.resolve()}
  building=true;
  return new Promise(done=>{const p=spawn(process.execPath,['--expose-gc',path.join(ROOT,'tools/build-data.mjs')],{stdio:'inherit'});
    p.on('exit',code=>{building=false;images=null;if(code)console.error('data build failed');else reload();if(again){again=false;build()}done()})});
}
let images=null;
/* the images that exist, by the address they are asked for at: the items' have a list of their own (imageManifest) */
const imageList=url=>{if(!images){const m=imageManifest();images={'/data/images.json':JSON.stringify({files:m.files||{}}),'/data/itemimages.json':JSON.stringify({files:m.items||{}})}}return images[url]};
/* a path inside root, or null */
const inside=(root,rel)=>{const p=path.resolve(root,'.'+path.sep+rel);return p===root||p.startsWith(root+path.sep)?p:null};
const gz=new Map();

const server=http.createServer((req,res)=>{
  /* only this machine's own names, so another website cannot reach in through DNS tricks */
  if(!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host||'')){res.writeHead(403).end();return}
  if(!/^(GET|HEAD)$/.test(req.method)){res.writeHead(405).end();return}
  let url;try{url=decodeURIComponent(new URL(req.url,'http://x').pathname)}catch{res.writeHead(400).end();return}
  if(url.includes('\0')){res.writeHead(400).end();return}
  if(url==='/__live'&&!DIST){
    res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache'});
    if(!req.url.endsWith('?'+RUN)){res.end('data: reload\n\n');return}
    clients.add(res);req.on('close',()=>clients.delete(res));return;
  }
  if(!DIST&&/^\/data\/(item)?images\.json$/.test(url)){res.writeHead(200,{'content-type':TYPES['.json'],'cache-control':'no-cache'}).end(imageList(url));return}
  if(url.endsWith('/'))url+='index.html';
  const file=DIST?inside(path.join(ROOT,'dist'),url):url.startsWith('/data/')?inside(config.outDir,url.slice(6)):url.startsWith('/images/')?inside(config.imageDir,url.slice(8)):inside(path.join(ROOT,'web'),url);
  const st=file&&fs.statSync(file,{throwIfNoEntry:false});
  if(!st||!st.isFile()){res.writeHead(404,{'content-type':'text/plain'}).end('Not found');return}
  const ext=path.extname(file).toLowerCase(),head={'content-type':TYPES[ext]||'application/octet-stream','x-content-type-options':'nosniff',
    'cache-control':/^\/data\/[0-9a-f]{12}\//.test(url)?'public, max-age=31536000, immutable':'no-cache'};
  if(!/^\.(html|js|css|json)$/.test(ext)){res.writeHead(200,{...head,'content-length':st.size});fs.createReadStream(file).pipe(res);return}
  let body=fs.readFileSync(file);
  if(url==='/index.html'&&!DIST)body=Buffer.from(body.toString().replace('</body>',LIVE+'</body>'));
  if(/\bgzip\b/.test(req.headers['accept-encoding']||'')&&body.length>1000){
    const k=file+st.mtimeMs;if(!gz.has(k)){if(gz.size>500)gz.clear();gz.set(k,zlib.gzipSync(body,{level:5}))}
    body=gz.get(k);head['content-encoding']='gzip';head.vary='Accept-Encoding';
  }
  res.writeHead(200,{...head,'content-length':body.length}).end(req.method==='HEAD'?undefined:body);
});

if(!DIST){
  try{needData()}catch(e){console.error(e.message);process.exit(1)}
  const cur=current();if(!cur||cur.build!==fingerprint())await build();
  let timer,data=false;
  const changed=isData=>{data=data||isData;clearTimeout(timer);timer=setTimeout(()=>{const d=data;data=false;gz.clear();if(d)build();else reload()},400)};
  fs.watch(path.join(ROOT,'web'),{recursive:true},(e,f)=>changed(/js[\\/]core/.test(f||'')));
  fs.watch(config.dataDir,{recursive:true},()=>changed(true));
  if(fs.existsSync(config.imageDir))fs.watch(config.imageDir,{recursive:true},()=>{images=null;changed(false)});
}
server.listen(port,'127.0.0.1',()=>console.log(`http://localhost:${port}/`));
