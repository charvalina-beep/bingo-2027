// Živé jezírko: kapři jako ohebné textury + vlnky na hladině (WebGL)
function Pond(cv,st,sizeOf,kolik=7){
  const W=390,H=844,N=7,gl=cv.getContext('webgl',{alpha:false,antialias:false});if(!gl)return null;
  const dp=Math.min(2,devicePixelRatio||1);cv.width=W*dp;cv.height=H*dp;
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const prog=(v,f)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,'precision highp float;'+f));gl.bindAttribLocation(p,0,'p');gl.bindAttribLocation(p,1,'t');gl.linkProgram(p);return p};
  const tex=src=>{const t=gl.createTexture(),i=new Image();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));t.ok=new Promise(r=>{i.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,i);par();r()};i.onerror=r});i.src=src;return t};
  const par=()=>{for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b)};
  let P1,P2,u1,u2,bg,ko,ft,fb,vb;const zaloz=()=>{
  P1=prog('attribute vec2 p,t;varying vec2 v;uniform vec2 o;void main(){v=t;vec2 q=(p+o)/vec2(390.,844.)*2.-1.;gl_Position=vec4(q.x,-q.y,0.,1.);}',
    'varying vec2 v;uniform sampler2D s;uniform vec4 c;uniform float k;void main(){vec4 a=texture2D(s,v);gl_FragColor=mix(a,vec4(c.rgb*a.a,a.a),k)*c.a;}');
  P2=prog('attribute vec2 p,t;varying vec2 v;void main(){v=t;gl_Position=vec4(p/vec2(390.,844.)*2.-1.,0.,1.);}',
    `varying vec2 v;uniform sampler2D s;uniform float T,n;uniform vec3 r[8];
    float ca(vec2 p,float t){vec2 i=p;float c=1.;for(int m=0;m<4;m++){float q=t*(1.-.35/float(m+1));i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));c+=1./length(vec2(p.x/(sin(i.x+q)/.006),p.y/(cos(i.y+q)/.006)));}c=1.17-pow(c/4.,1.4);return pow(abs(c),8.);}
    void main(){vec2 x=vec2(v.x*390.,(1.-v.y)*844.),d=vec2(sin(x.y*.045+T*.9)+sin(x.y*.021-T*.6+x.x*.02),cos(x.x*.05+T*.8)+sin(x.x*.027+x.y*.03-T*.5))*mix(.55,.95,n);float h=0.;
    for(int i=0;i<8;i++){float a=T-r[i].z;if(a<0.||a>3.)continue;vec2 q=x-r[i].xy;float l=length(q)+.01,w=l-a*78.,e=exp(-w*w/170.)*exp(-a*1.25),z=sin(w*.42)*e;d+=q/l*z*10.;h+=z*(-q.x-q.y)/l;}
    vec3 c=texture2D(s,v+vec2(d.x/390.,-d.y/844.)).rgb;
    float k=ca(mod((x+d*3.)*.0235,6.2832)-250.,T*.42+20.);c+=mix(vec3(.05,.06,.05),vec3(.30,.42,.34),n)*clamp(k,0.,1.)*mix(1.,smoothstep(900.,120.,x.y),n);c+=h*mix(.26,.30,n);gl_FragColor=vec4(c,1.);}`);
  const U=(p,n)=>gl.getUniformLocation(p,n);u1={o:U(P1,'o'),c:U(P1,'c'),k:U(P1,'k')};u2={T:U(P2,'T'),n:U(P2,'n'),r:U(P2,'r')};
  bg=tex(`bg-${st}.jpg`);ko=tex(`koi-${st}.webp`);ft=gl.createTexture();fb=gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,ft);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,cv.width,cv.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);par();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,ft,0);
  vb=gl.createBuffer();gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);return Promise.all([bg.ok,ko.ok])};
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const draw=a=>{gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,a,gl.DYNAMIC_DRAW);gl.vertexAttribPointer(0,2,gl.FLOAT,false,16,0);gl.vertexAttribPointer(1,2,gl.FLOAT,false,16,8);gl.drawArrays(gl.TRIANGLES,0,a.length/4)};
  const quad=f=>new Float32Array([0,0,0,f,W,0,1,f,0,H,0,1-f,W,0,1,f,W,H,1,1-f,0,H,0,1-f]);
  let sd=st=='w'?5:9;const R=(a=0,b=1)=>a+(b-a)*((sd=(sd*16807)%2147483647)/2147483647);
  const LEN=[150,128,136,112,122,98,108],VAR=st=='w'?[0,1,2,7,4,3,5]:[0,2,1,9,7,4,6],ST=[[120,120,.3],[300,90,2.6],[270,220,3.4],[90,240,5.4],[330,420,1.8],[70,560,.2],[200,700,4.6]];
  const VSE=ST.map(([x,y,a],i)=>({x,y,a,i,v:VAR[i],w:0,sp:R(13,19),ph:R(0,6),h:[],tx:x,ty:y,tt:0})),F=VSE.slice(0,kolik);
  const rp=new Float32Array(24).fill(-99);let ri=0,T=0;
  const aim=f=>{const up=R()<.68;f.tx=R(25,365);f.ty=up?R(95,262):R(290,760);f.tt=R(7,13)};
  const step=(f,dt)=>{const L=sizeOf(f.i)*LEN[f.i];f.L=L;f.tt-=dt;let D=Math.hypot(f.tx-f.x,f.ty-f.y);if(f.food){const o=f.food;f.tx=o.x;f.ty=o.y;D=Math.hypot(o.x-f.x,o.y-f.y);if(o.gone||T>o.end){f.food=null;f.tt=o.gone?1.2:0;if(o.gone){f.tx=f.x+Math.cos(f.a)*90;f.ty=f.y+Math.sin(f.a)*90}}else if(D<13){o.gone=1;wave(o.x,o.y);o.cb&&o.cb();f.food=null;aim(f)}}else if(f.tt<0||D<46)aim(f);
    let da=Math.atan2(f.ty-f.y,f.tx-f.x)-f.a;da=Math.atan2(Math.sin(da),Math.cos(da));
    for(const g of F)if(g!==f){const dx=f.x-g.x,dy=f.y-g.y,d=Math.hypot(dx,dy);if(d<62){const c=Math.cos(f.a)*dy-Math.sin(f.a)*dx;da+=Math.sign(c)*(1-d/62)*(f.food?.25:.9)}}
    const h=!!f.food,turn=h?Math.max(.35,Math.cos(Math.min(1.5,Math.abs(da)))):1,goal=h?5.2*turn*Math.min(1,.35+D/90):0;f.boost=(f.boost||0)+(goal-(f.boost||0))*Math.min(1,dt*(h?4.5:1.1));const v=f.sp*(1+f.boost),mx=h?Math.max(1.9,v/(L*.3)):v/(L*.44);f.w+=(Math.max(-mx,Math.min(mx,da*(h?2.6:.7)))-f.w)*Math.min(1,dt*(h?6:1.8));f.a+=f.w*dt;f.x+=Math.cos(f.a)*v*dt;f.y+=Math.sin(f.a)*v*dt;f.ph+=dt*(2.1+v*.07);
    const l=f.h[0];if(!l||Math.hypot(l[0]-f.x,l[1]-f.y)>2){f.h.unshift([f.x,f.y]);if(f.h.length>110)f.h.pop()}};
  for(let i=0;i<500;i++)F.forEach(f=>step(f,.06));
  const mesh=f=>{const n=26,L=f.L,S=[],hh=[[f.x,f.y],...f.h];let j=0,ac=0;for(let i=0;i<=n;i++){const d=i/n*L;while(j<hh.length-2){const q=Math.hypot(hh[j+1][0]-hh[j][0],hh[j+1][1]-hh[j][1]);if(ac+q>=d)break;ac+=q;j++}const a=hh[j],b=hh[j+1],q=Math.hypot(b[0]-a[0],b[1]-a[1])||1,t=(d-ac)/q;S.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
    for(let k=0;k<2;k++)for(let i=1;i<n;i++){S[i]=[(S[i-1][0]+2*S[i][0]+S[i+1][0])/4,(S[i-1][1]+2*S[i][1]+S[i+1][1])/4]}
    const nr=i=>{const a=S[Math.max(0,i-1)],b=S[Math.min(n,i+1)],x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)||1;return[x/l,y/l]};const Q=S.map((p,i)=>{const t=nr(i),u=i/n,o=L*(.008+.062*u*u)*Math.sin(u*5.4-f.ph);return[p[0]-t[1]*o,p[1]+t[0]*o]});for(let i=0;i<=n;i++)S[i]=Q[i];
    const V=[-.5,-.3,-.14,0,.14,.3,.5],G=[];for(let i=0;i<=n;i++){const t=nr(i),u=i/n;for(const v of V){const fl=(Math.max(0,Math.abs(v)-.14)*.16*Math.sin(f.ph*.62+(v>0?.5:0))*(u<.5?1:.4))*L;G.push([S[i][0]-t[1]*v*.5*L+t[0]*fl,S[i][1]+t[0]*v*.5*L+t[1]*fl,(f.v%2+.003+u*.994)/2,((f.v>>1)+.5+v*.985)/12])}}
    const o=[];for(let i=0;i<n;i++)for(let k=0;k<6;k++){const a=G[i*7+k],b=G[i*7+k+1],c=G[i*7+7+k],d=G[i*7+8+k];o.push(...a,...b,...c,...b,...d,...c)}return new Float32Array(o)};
  const wave=(x,y)=>{rp.set([x,y,T],ri*3);ri=(ri+1)%8};
  // klepnutí: vlnka + krmení, připlavou čtyři nejbližší; cb se zavolá, až ho některý sní
  const ripple=(x,y,cb)=>{wave(x,y);const o={x,y,cb,end:T+9};[...F].sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y)).slice(0,4).forEach(f=>{f.food=o});};
  const render=()=>{gl.viewport(0,0,cv.width,cv.height);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(P1);gl.activeTexture(gl.TEXTURE0);gl.disable(gl.BLEND);gl.uniform2f(u1.o,0,0);gl.uniform1f(u1.k,0);gl.uniform4f(u1.c,0,0,0,1);gl.bindTexture(gl.TEXTURE_2D,bg);draw(quad(0));
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.bindTexture(gl.TEXTURE_2D,ko);const M=F.map(mesh),n=st=='n';gl.uniform1f(u1.k,1);for(const[a,b]of[[7,10],[9,13],[5,8]]){gl.uniform4f(u1.c,n?.01:.05,n?.07:.16,n?.07:.25,n?.2:.13);gl.uniform2f(u1.o,a,b);M.forEach(draw)}gl.uniform2f(u1.o,0,0);
    for(let i=F.length-1;i>=0;i--){gl.uniform1f(u1.k,i>3?.2:.04);gl.uniform4f(u1.c,n?.1:.36,n?.32:.56,n?.3:.64,1);draw(M[i])}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.BLEND);gl.useProgram(P2);gl.bindTexture(gl.TEXTURE_2D,ft);gl.uniform1f(u2.T,T);gl.uniform1f(u2.n,n?1:0);gl.uniform3fv(u2.r,rp);draw(quad(0))};
  let last=0,hotovo=false,ztrata=false;const start=()=>{hotovo=false;zaloz().then(()=>{if(ztrata)return;hotovo=true;render();cv.style.opacity=1})};
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();ztrata=true;hotovo=false});cv.addEventListener('webglcontextrestored',()=>{ztrata=false;start()});start();
  // smyčka běží pořád a sama se v každém snímku dívá, jestli je jezírko vidět; při omezených animacích plavou rybky pomalu
  const loop=t=>{requestAnimationFrame(loop);const dt=Math.min(.05,Math.max(0,t-last)/1000);last=t;if(!hotovo||me.pauza||!cv.offsetParent)return;const r=cv.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;const k=dt*(still?.4:1);T+=k;F.forEach(f=>step(f,k));render()};
  // nová rybka připlave zleva, až se kamarádka přihlásí
  const pocet=n=>{n=Math.min(N,n);while(F.length>n)F.pop();while(F.length<n){const f=VSE[F.length];if(!f.h.length)for(let i=0;i<90;i++)step(f,.06);F.push(f)}};
  const me={ripple,still,F,pocet,pauza:false};requestAnimationFrame(loop);return me}
