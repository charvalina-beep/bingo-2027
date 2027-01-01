// Bez signálu se appka otevře z paměti telefonu; když signál je, bere se vždy čerstvá verze
const SKLAD='bingo-appka-4';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(SKLAD).then(c=>c.addAll(['./','app.css','app.js','data.js','nastaveni.js','pond.js','island.js','veci.js','three.min.js','bg-w.jpg','koi-w.webp','listky.webp','pismo.woff2','pismo-ext.woff2'])))});
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('bingo-appka-')&&x!=SKLAD).map(x=>caches.delete(x))))])));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin)return;
  const klic=e.request.mode=='navigate'?'./':e.request,obr=/\.(webp|jpg|png|woff2)$/.test(u.pathname);
  e.respondWith((async()=>{const c=await caches.open(SKLAD),m=await c.match(klic);const sit=fetch(e.request).then(r=>{if(r.ok)c.put(klic,r.clone());return r});
    if(obr&&m){sit.catch(()=>{});return m}
    if(!m)return sit;return Promise.race([sit,new Promise(r=>setTimeout(r,3500,m))]).catch(()=>m)})())});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}e.waitUntil((async()=>{await self.registration.showNotification('Bingo 2027',{body:d.x||'U holek je něco nového.',icon:'ikona-192.png',badge:'ikona-192.png',tag:d.n?'n'+d.n:undefined,data:{id:d.id||null}});for(const c of await self.clients.matchAll({type:'window'}))c.postMessage({novinka:1})})())});
self.addEventListener('notificationclick',e=>{e.notification.close();const id=e.notification.data&&e.notification.data.id;e.waitUntil((async()=>{const l=await self.clients.matchAll({type:'window',includeUncontrolled:true});if(l[0]){await l[0].focus();l[0].postMessage({otevri:id});return}await self.clients.openWindow('./'+(id?'?p='+id:''))})())});
