import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const dist='dist';
const walk=async(dir)=> (await Promise.all((await fs.readdir(dir,{withFileTypes:true})).map(x=>x.isDirectory()?walk(path.join(dir,x.name)):path.join(dir,x.name)))).flat();
let html=await fs.readFile(dist+'/index.html','utf8');
html=html.replace('<html lang="en">','<html lang="fr">').replace('</head>',`<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="theme-color" content="#1f6f54"><meta name="apple-mobile-web-app-capable" content="yes"><script src="/pwa.js" defer></script></head>`);
await fs.writeFile(dist+'/index.html',html);
const files=(await walk(dist)).filter(f=>!f.endsWith('sw.js')&&!f.endsWith('metadata.json'));
const hash=createHash('sha256');for(const f of files.sort())hash.update(await fs.readFile(f));const version=hash.digest('hex').slice(0,16);
const resources=files.map(f=>'/'+f.slice(dist.length+1).replaceAll('\\','/'));
await fs.writeFile(dist+'/sw.js',`
const CACHE='orveo-static-${version}', ASSETS=${JSON.stringify(resources)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('orveo-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')||u.pathname.startsWith('/auth/')||u.searchParams.has('code'))return;
 if(r.mode==='navigate'){e.respondWith(fetch(r).catch(async()=>await caches.match(u.pathname)||await caches.match('/index.html')));return}
 if(ASSETS.includes(u.pathname))e.respondWith(caches.open(CACHE).then(async c=>await c.match(u.pathname)||fetch(r)));
});`);
await fs.writeFile(dist+'/_redirects','/* /index.html 200\n');
console.log('PWA version',version,resources.length,'ressources statiques.');
