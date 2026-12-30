import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const files=['index.html','atlas/entry.js','js/gestures.js']
const version=createHash('sha256').update(Buffer.concat(files.map(f=>readFileSync(f)))).digest('hex').slice(0,12)
const main=`const CACHE='alive-shell-${version}',FILES=${JSON.stringify(files)};
const shell=()=>new URL('index.html',self.registration.scope).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new URL(f,self.registration.scope).href)))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('alive-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const r=event.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
const f=FILES.find(f=>u.href===new URL(f,self.registration.scope).href);if(r.mode!=='navigate'&&!f)return;
event.respondWith(fetch(r).then(response=>{if(!response.ok)throw Error('unavailable');return response}).catch(()=>caches.match(r.mode==='navigate'?shell():r).then(x=>x||Response.error())));});
`
writeFileSync('sw.js',main)
