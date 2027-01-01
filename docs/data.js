// Spojení s databází: pošle moje změny, stáhne novinky, hlídá fotky a upozornění
const Data=(()=>{
  const C=self.BINGO||{},KOD='bingo-2027-kod',cp=o=>JSON.parse(JSON.stringify(o)),J=JSON.stringify;
  const cti=k=>{try{return localStorage.getItem(k)}catch{return null}},pis=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}};
  // kód z pozvánky v adrese má přednost; v prohlížeči v adrese zůstane, aby ho iPhone přenesl na plochu
  const zAdresy=()=>(location.hash.match(/p=([a-z0-9-]{10,20})/i)||[])[1];
  const D={kod:zAdresy()||cti(KOD)||'',jmeno:'',spravce:false,pozvane:[],pripraveno:!!C.url,appka:null};
  if(D.kod)pis(KOD,D.kod);
  const rpc=async(f,b,ms=20000)=>{const a=new AbortController,t=setTimeout(()=>a.abort(),ms);try{const r=await fetch(`${C.url}/rest/v1/rpc/${f}`,{method:'POST',headers:{apikey:C.klic,'Content-Type':'application/json'},body:J({kod:D.kod,...b}),signal:a.signal});const x=await r.text();if(!r.ok){let e={};try{e=JSON.parse(x)}catch{}throw Object.assign(new Error(e.message||'chyba '+r.status),{kod:e.code,stav:r.status})}return x?JSON.parse(x):null}finally{clearTimeout(t)}};
  // --- fotky: po stažení zůstanou v telefonu
  const pam=new Map,sklad=()=>self.caches?caches.open('bingo-fotky'):null;
  D.foto=id=>{if(!pam.has(id)){const p=(async()=>{const u='foto/'+id,c=await sklad(),m=c&&await c.match(u);if(m)return m.text();const d=await rpc('bingo_foto',{id});if(!d)throw Error('neni');c&&c.put(u,new Response(d)).catch(()=>{});return d})();p.catch(()=>pam.delete(id));pam.set(id,p)}return pam.get(id)};
  const nahraj=async o=>{const d=o.f,id='f'+[...crypto.getRandomValues(new Uint8Array(12))].map(b=>b.toString(16).padStart(2,'0')).join('');await rpc('bingo_foto_uloz',{id,data:d},60000);if(o.f!=d)return;o.f='foto:'+id;pam.set(id,Promise.resolve(d))};
  // --- porovnání: co se u mě změnilo od posledního stavu serveru
  const ostrov=k=>{const{win,...o}=k;return o},bezFotky=f=>f&&f.startsWith('foto:')?f.slice(5):null;
  let S=null,IDS=[],pozice=new Map;
  const rozdil=(A,S)=>{const ops=[],Z=new Map(S.F.map(f=>[f.id,f])),M=new Map(A.F.map(f=>[f.id,f]));
    for(const f of [...A.F].reverse())if(f.w==0&&!Z.has(f.id))ops.push({co:'pridat',id:f.id,i:f.i,v:f.v,b:f.b,x:f.x||'',f:bezFotky(f.f),m:!!f.m});
    for(const z of S.F){const f=M.get(z.id);if(!f){if(z.w==0)ops.push({co:'smazat',id:z.id});continue}
      if(z.w==0&&f.f!=z.f)ops.push({co:'foto',id:f.id,f:bezFotky(f.f)})}
    for(const f of A.F){const z=Z.get(f.id)||{r:{},c:[]};for(const d of new Set([...Object.keys(f.r),...Object.keys(z.r)])){const a=(f.r[d]||[]).includes(0),b=(z.r[d]||[]).includes(0);if(a!=b)ops.push({co:'reakce',id:f.id,druh:d,je:a})}
      const zc=new Set(z.c.map(k=>k[2])),fc=new Set(f.c.map(k=>k[2]));for(const k of f.c)if(k[0]==0&&!zc.has(k[2]))ops.push({co:'komentar',id:f.id,k:k[2],x:k[1]});for(const k of z.c)if(k[0]==0&&!fc.has(k[2]))ops.push({co:'smazat_komentar',k:k[2]})}
    const nep=new Set(S.N.filter(n=>!n.r).map(n=>n.n)),pr=A.N.filter(n=>n.r&&nep.has(n.n)).map(n=>n.n);if(pr.length)ops.push({co:'precteno',id:Math.max(...pr)});
    const z={};if(J(A.G)!=J(S.G))z.karta=A.G;if(J(ostrov(A.K))!=J(ostrov(S.K)))z.ostrov=ostrov(A.K);if(ops.length)z.ops=ops;return z};
  // --- odpověď serveru přeložená do tvaru, se kterým appka pracuje (0 = já)
  const preloz=r=>{pozice=new Map([[r.ja,0],...r.hraci.map((h,i)=>[h.id,i+1])]);const p=id=>pozice.get(id),zn=id=>pozice.has(id);
    return{PP:[{j:'Ty'},...r.hraci.slice(0,6).map(h=>({j:h.j,ry:h.o.ryba||0,st:h.o.strom||'sakura',tv:h.o.tvar||'kulaty',i:h.o.i||[],t:h.o.t||null,g:h.g}))],
      G:r.karta,K:r.ostrov&&{...r.ostrov,win:zn(r.vyhra)?p(r.vyhra):null},
      F:r.nastenka.filter(f=>zn(f.w)).map(f=>({id:f.id,w:p(f.w),i:f.i,v:f.v,b:f.b,t:f.t,x:f.x,f:f.f?'foto:'+f.f:null,...(f.m?{m:1}:{}),r:Object.fromEntries(Object.entries(f.r).map(([k,l])=>[k,l.filter(zn).map(p)]).filter(x=>x[1].length)),c:f.c.filter(k=>zn(k[0])).map(k=>[p(k[0]),k[1],k[2]])})),
      N:r.novinky.map(n=>({n:n.n,x:n.x,id:n.id,d:n.d,t:n.t,r:n.r?1:0}))}};
  const prazdny=A=>({G:null,K:{},F:[],N:[]}),uklid=s=>({G:s.G,K:s.K,F:s.F,N:s.N});
  let bezi=null,znovu=false,tm=0,chyba=0,start=false;
  const kolo=async()=>{const A=D.appka;if(!A||!D.kod)return;
    // napoprvé jen stáhnout; co se změnilo bez signálu, je v poznámce „čeká“
    if(!S){const u=cti('bingo-2027-zaklad');try{const z=u&&JSON.parse(u);if(z&&z.kod==D.kod)S=z.S}catch{}}
    const ja=A.stav();for(const f of ja.F)if(f.w==0&&f.f&&f.f.startsWith('data:'))await nahraj(f);for(const g of ja.G)for(const l of g.l||[])if(l.f&&l.f.startsWith('data:'))await nahraj(l);
    let posl,zm;if(S){posl=cp(uklid(A.stav()));zm=rozdil(posl,S)}else{const r=await rpc('bingo_sync',{zmeny:{}});info(r);if(r.karta){const n=preloz(r);if(!n.K)n.K=A.stav().K;S=cp(uklid(n));A.nacti(n);ulozZaklad();return}posl=cp(uklid(A.stav()));zm={karta:posl.G,ostrov:ostrov(posl.K)}}
    const r=await rpc('bingo_sync',{zmeny:zm});info(r);const n=preloz(r);A.vyhra(n.K?n.K.win:null);
    const ted=J(uklid(A.stav()),(k,v)=>k=='nw'||k=='win'?undefined:v),pred=J(posl,(k,v)=>k=='nw'||k=='win'?undefined:v);
    if(ted==pred&&A.volno()){S=cp(uklid(n));A.nacti(n)}else{S=posl;if(ted!=pred)znovu=true}ulozZaklad()};
  const ulozZaklad=()=>pis('bingo-2027-zaklad',J({kod:D.kod,S}));
  const info=r=>{D.jmeno=r.jmeno;D.spravce=r.spravce;D.pozvane=r.pozvane||[]};
  D.hned=()=>{clearTimeout(tm);if(bezi){znovu=true;return bezi}return bezi=(async()=>{try{do{znovu=false;await kolo()}while(znovu);chyba=0}catch(e){if(e.kod=='28000'){D.kod='';S=null;pis(KOD);pis('bingo-2027-zaklad');D.odhlas()}else{if(!chyba++&&D.appka)D.appka.hlas('e-dojeti.webp',e.stav?'Uložení se teď nepovedlo, zkusím to znovu.':'Nejsi připojená. Všechno si pamatuju a pošlu to později.');console.warn(e.message)}}finally{bezi=null}})()};
  D.brzy=()=>{if(!start)return;clearTimeout(tm);tm=setTimeout(D.hned,700)};
  D.bez=()=>{if(!start){start=true;setInterval(()=>{if(!document.hidden&&D.kod)D.hned()},20000);document.addEventListener('visibilitychange',()=>{if(D.kod)D.hned()});addEventListener('online',()=>D.kod&&D.hned())}
    D.hned().then(()=>{const id=(location.search.match(/p=([a-z0-9-]+)/)||[])[1];if(id&&D.appka){history.replaceState(null,'',location.pathname+location.hash);D.appka.otevri(id)}});obnovit().catch(()=>{})};
  D.prihlas=async k=>{const st=D.kod;D.kod=k.toLowerCase();try{await rpc('bingo_sync',{zmeny:{}});S=null;pis('bingo-2027-zaklad');pis(KOD,D.kod);return'ok'}catch(e){D.kod=st;return e.kod=='28000'?'kod':'sit'}};
  D.pozvi=async(jmeno,znovu=null)=>{const k=await rpc('bingo_pozvi',{jmeno,znovu});await D.hned();return k};
  D.odeber=async koho=>{await rpc('bingo_odeber',{koho});await D.hned()};
  D.smazMe=async()=>{await rpc('bingo_smaz_me',{});D.kod='';S=null;start&&clearTimeout(tm);for(const k of[KOD,'bingo-2027-zaklad','bingo-2027-data','bingo-navod'])pis(k);if(self.caches)await caches.delete('bingo-fotky');history.replaceState(null,'',location.pathname);location.reload()};
  // --- upozornění
  const b64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0)),ios=/iPhone|iPad|iPod/.test(navigator.userAgent),stoji=matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
  let reg=null,odber=null;if('serviceWorker'in navigator&&isSecureContext){reg=navigator.serviceWorker.register('sw.js').catch(()=>null);navigator.serviceWorker.addEventListener('message',e=>{if(!D.kod)return;D.hned().then(()=>e.data&&e.data.otevri&&D.appka&&D.appka.otevri(e.data.otevri))})}
  D.upozorneni=()=>{if(ios&&!stoji)return'plocha';if(!('PushManager'in self)||!('Notification'in self)||!reg)return'neumi';if(!C.vapid)return'chysta';if(Notification.permission=='denied')return'zakazano';return odber&&Notification.permission=='granted'?'zapnuto':'vypnuto'};
  const posli=async s=>{const j=s.toJSON();await rpc('bingo_zarizeni',{adresa:j.endpoint,klice:j.keys});odber=s};
  const obnovit=async()=>{if(!C.vapid||!reg||!('PushManager'in self)||Notification.permission!='granted')return;const r=await navigator.serviceWorker.ready,s=await r.pushManager.getSubscription();if(s)await posli(s)};
  D.zapni=async()=>{if(await Notification.requestPermission()!='granted')return false;const r=await navigator.serviceWorker.ready;await posli(await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(C.vapid)}));return true};
  // pozvánka otevřená na telefonu, kde už je přihlášený jiný kód
  addEventListener('hashchange',()=>{const k=zAdresy();if(k&&k!=D.kod)location.reload()});
  return D})();
