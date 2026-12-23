// Permanent way: rails, sleepers, ballast, tunnels, overhead line, bridges, fences. Built in ~100 m pieces and streamed.
import * as THREE from 'three';
import {disposeGroup,canvas,stex} from './geo.js';
import {mats} from './materials.js';
import {NET} from './net.js';
import {lite,tinted} from './lite.js';
import {B2,register,skins,C,fil,grime,updatePools,tier,rng,CUTS,spend} from './stations_kit.js';
import {refine,attachMany} from './cells.js';
import {rail,SP,RX,sleeperT,mastT,weightT,WIRE,CATH,brkT,lampT,busT,cabT,initPools,pools} from './track_parts.js';
import {PLAT} from './stations.js';
const PIECE=20; // points per piece (~100 m)
export const PALI=78;
let near=null,nearT=null,pieces=[],skip=new Set(),fenceMat,wireMat,T=null,cs=[],claim=new Map();
export const gauge=1.435;
const hash=(a,b=0)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x)};
export function initTrack(){
  const P=NET.pts,cell=8,H=new Map(),key=(a,b)=>a*100003+b;
  P.forEach((p,i)=>{const k=key(Math.floor(p[0]/cell),Math.floor(p[2]/cell));(H.get(k)||H.set(k,[]).get(k)).push(i)});
  // neighbour offsets, signed (+ = right of increasing index)
  near=P.map(()=>null);nearT=P.map(()=>null);const scan=(out,tun)=>{
  for(const c of NET.chains)for(let j=0;j<c.length;j++){const i=c[j];if(tun&&!(P[i][3]&1))continue;const a=P[c[Math.max(0,j-1)]],b=P[c[Math.min(c.length-1,j+1)]],p=P[i];let tx=b[0]-a[0],tz=b[2]-a[2];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;const rx=-tz,rz=tx;let L=99,R=99;
    const cx=Math.floor(p[0]/cell),cz=Math.floor(p[2]/cell);for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(const q of H.get(key(cx+u,cz+v))||[]){const o=P[q],dx=o[0]-p[0],dz=o[2]-p[2],lo=dx*tx+dz*tz;if(Math.abs(lo)>3.2||Math.abs(o[1]-p[1])>2||(tun&&!(o[3]&1)))continue;const la=dx*rx+dz*rz;if(Math.abs(la)<1.2)continue;if(la>0)R=Math.min(R,la);else L=Math.min(L,-la)}
    out[i]=[L,R]}};scan(near,false);
  // underground station spans replace the running tunnel
  for(const k in NET.routes){const r=NET.routes[k];for(const t of r.st)if(NET.ug.has(t.c)&&(r.flag(t.s)&1||r.flag(t.s-30)&1)){t.under=true;for(let i=r.idx(t.a-14);i<=r.idx(t.b+14)+1;i++){r.f[i]|=1;P[rawIds[k][i]][3]|=1}const a=r.idx(t.a),b=r.idx(t.b)+1;for(let i=a;i<=b;i++)skip.add(rawIds[k][i])}}scan(nearT,true);
  NET.chains.forEach((c,ci)=>{
    // arc length and overhead-line support spacing along the whole chain
    const S=[0];for(let i=1;i<c.length;i++)S.push(S[i-1]+Math.hypot(P[c[i]][0]-P[c[i-1]][0],P[c[i]][2]-P[c[i-1]][2]));const L=S.at(-1),n=Math.max(1,Math.round(L/48));cs[ci]={S,L,n,sp:L/n};
    for(let a=0;a<c.length-1;a+=PIECE){const b=Math.min(c.length-1,a+PIECE);let x=0,z=0;for(let i=a;i<=b;i++){x+=P[c[i]][0];z+=P[c[i]][2]}const n=b-a+1;pieces.push({id:pieces.length,ci,c,a,b,x:x/n,z:z/n,metro:c.slice(a,b+1).some(i=>P[i][3]&4),lr:P[c[a]][3]&8,g:null})}});
  // distant palisade: mip-safe coverage, faded out where the modelled panels take over
  const fc=canvas(256,256,g=>{g.clearRect(0,0,256,256);g.fillStyle='#8a938f';for(let i=0;i<8;i++){g.fillRect(i*32+8,12,14,244);g.beginPath();g.moveTo(i*32+8,13);g.lineTo(i*32+10,3);g.lineTo(i*32+13,13);g.lineTo(i*32+15,5);g.lineTo(i*32+17,13);g.lineTo(i*32+20,3);g.lineTo(i*32+22,13);g.fill();g.fillStyle='#69716e';g.fillRect(i*32+14,12,2,244);g.fillStyle='#8a938f'}g.fillStyle='#7d8683';g.fillRect(0,48,256,8);g.fillRect(0,196,256,8);g.fillStyle='#4b504e';g.fillRect(0,56,256,3);g.fillRect(0,204,256,3)});
  fenceMat=grime(new THREE.MeshStandardMaterial({map:stex(fc,{wrapS:THREE.RepeatWrapping}),transparent:true,depthWrite:false,side:THREE.DoubleSide,roughness:.7,metalness:.15,color:'#7e8b91'}),{d:.12,s:.1,f:0,near:0,t:[.075,.082,.085]});fenceMat.userData.noCast=true;register(fenceMat,'ext');
  const pc=fenceMat.onBeforeCompile;fenceMat.onBeforeCompile=(s,r)=>{pc(s,r);s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\n{float fd=distance(vGw.xz,cameraPosition.xz);if(fd<${(PALI-3).toFixed(1)}*fK)discard;}
{float fa=diffuseColor.a+fwidth(diffuseColor.a);if(fa<.003){gl_FragColor=vec4(0.);return;}}`).replace('void main()','uniform float fK;\nvoid main()');s.uniforms.fK=fK};fenceMat.customProgramCacheKey=()=>'palifar2';
  // conductors never get thinner than about two thirds of a pixel, so they do not crawl
  wireMat=new THREE.MeshStandardMaterial({color:'#4a4038',roughness:.5,metalness:.55});wireMat.userData.noCast=true;wireMat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n{float wd=length((modelViewMatrix*vec4(position,1.)).xyz);transformed+=normal*max(0.,wd*.00042-.005);}')};register(wireMat,'ext');
  initPools();
}
const fK={value:1};
const rawIds={};export const setRaw=r=>{for(const k in r)rawIds[k]=r[k].ids};
export const nearAt=(k,i)=>nearT[rawIds[k][i]]||[99,99];
function frames(ci,c,a,b,ox,oy,oz){const P=NET.pts,F=[],S=cs[ci].S;for(let i=a;i<=b;i++){const p=P[c[i]],u=P[c[Math.max(0,i-1)]],v=P[c[Math.min(c.length-1,i+1)]];let tx=v[0]-u[0],tz=v[2]-u[2];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;F.push({x:p[0]-ox,y:p[1]-oy,z:p[2]-oz,rx:-tz,rz:tx,tx,tz,s:S[i],f:p[3],id:c[i]})}return F}
export const bore=(R=2.42,cy=1.72)=>{const o=[];for(let i=0;i<=20;i++){const a=(-.232+1.464*i/20)*Math.PI;o.push([Math.cos(Math.PI-a+0)*R,cy+Math.sin(Math.PI-a)*R])}return o.reverse()};
const boreP=()=>{const o=[];for(let i=0;i<=30;i++){const a=(1.232-1.464*i/30)*Math.PI;o.push([-Math.cos(a)*2.42,1.72+Math.sin(a)*2.42])}return o};
function lerpF(A,B,t){return{x:A.x+(B.x-A.x)*t,y:A.y+(B.y-A.y)*t,z:A.z+(B.z-A.z)*t,rx:A.rx+(B.rx-A.rx)*t,rz:A.rz+(B.rz-A.rz)*t,tx:A.tx+(B.tx-A.tx)*t,tz:A.tz+(B.tz-A.tz)*t,s:A.s+(B.s-A.s)*t,f:A.f,id:A.id}}
// split long chords with a Hermite curve so bends read as bends
function dense(F,step=2.6){const o=[];for(let i=0;i<F.length-1;i++){const a=F[i],b=F[i+1],L=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.round(L/step));for(let q=0;q<n;q++){const t=q/n,f=lerpF(a,b,t);if(q){const t2=t*t,t3=t2*t,h1=t3-2*t2+t,h2=t3-t2,h0=2*t3-3*t2+1,h3=1-h0;f.x=h0*a.x+h1*L*a.tx+h3*b.x+h2*L*b.tx;f.z=h0*a.z+h1*L*a.tz+h3*b.z+h2*L*b.tz}o.push(f)}}o.push(F.at(-1));return o}
// cross-section of a running tunnel (right to left over the top); n = [left,right] neighbour distances
export function tunProf(n){const k=(n[0]<7?1:0)|(n[1]<7?2:0);if(!k&&!n.box)return{k,p:boreP()};const l=k&1?-n[0]/2-.02:-2.35,h=k&2?n[1]/2+.02:2.35,y=4.35,p=[];if(!(k&2))p.push([h,-.4],[h,.9],[h,2.4],[h,y-.45],[h-.13,y-.13],[h-.45,y]);else p.push([h,y]);p.push([(l+h)/2,y]);if(!(k&1))p.push([l+.45,y],[l+.13,y-.13],[l,y-.45],[l,2.4],[l,.9],[l,-.4]);else p.push([l,y]);return{k,p,l,h}}
const lit=s=>{const d=((s%20)+20)%20-10;return Math.exp(-d*d/16)};
export function tunShell(B,F,n,o={}){const K=skins(),t=tunProf(n);const col=(j,i,p)=>{const w=(o.k??1)*(.30+.85*lit(F[j].s)*(p[1]>1.4?1:.8))*(p[1]<.3?.62:1);return[w,w*.955,w*.86]};
  if(t.l==null)B.m(K.seg).swp(t.p,F,{colf:col,crease:60,su:1/9,sv:1/4});else B.m(K.conU).swp(t.p,F,{colf:col,crease:50});return t}
let gnd=null;const shallow=id=>{const p=NET.pts[id];return!!gnd&&gnd(p[0],p[2])-p[1]<7.2};export const boxed=(k,i)=>shallow(rawIds[k][i]);
// wall across the track with a tunnel-shaped hole; seen from the open side. e=+1 when the tunnel lies ahead of the frame
export function headwall(B,m,f,e,prof,x0,x1,y0,yt,col=[1,1,1]){const g=B.m(m);const pt=(x,y)=>[f.x+f.rx*x-f.tx*e*.02,f.y+y,f.z+f.rz*x-f.tz*e*.02],Q=(xa,xb,ya0,yb0,ya1,yb1)=>{g.col=col;const A=[xa,xb].sort((a,b)=>a-b);if(A[1]-A[0]<.004)return;const lo=xa<xb?[ya0,yb0]:[yb0,ya0],hi=xa<xb?[ya1,yb1]:[yb1,ya1];const q=[pt(A[0],lo[0]),pt(A[1],lo[1]),pt(A[1],hi[1]),pt(A[0],hi[0])],uv=[[A[0],lo[0]],[A[1],lo[1]],[A[1],hi[1]],[A[0],hi[0]]];e>0?g.quad(...q,{uv}):g.quad(q[1],q[0],q[3],q[2],{uv:[uv[1],uv[0],uv[3],uv[2]]})};
  let xl=1e9,xr=-1e9;for(let i=0;i<prof.length;i++){xl=Math.min(xl,prof[i][0]);xr=Math.max(xr,prof[i][0]);if(i&&(prof[i][1]+prof[i-1][1])/2>1.7)Q(prof[i-1][0],prof[i][0],prof[i-1][1],prof[i][1],yt,yt);else if(i&&Math.abs(prof[i][0]-prof[i-1][0])>.004)Q(prof[i-1][0],prof[i][0],y0,y0,prof[i-1][1],prof[i][1])}
  if(x0<xl-.01)Q(x0,xl,y0,y0,yt,yt);if(x1>xr+.01)Q(xr,x1,y0,y0,yt,yt)}
const M4=(f,x=0,y=0,e=1,yaw=1)=>new THREE.Matrix4().set(f.rx*e,0,-f.tx*yaw,f.x+f.rx*x,0,1,0,f.y+y,f.rz*e,0,-f.tz*yaw,f.z+f.rz*x,0,0,0,1);
// which platform, if any, lies beside this point (surface stations only)
function platAt(x,z){for(const k in PLAT){const p=PLAT[k];if(p.under||Math.hypot(p.x-x,p.z-z)>p.L/2+8)continue;const q=NET.routes[p.k].project(x,z,(p.a+p.b)/2);if(q.d<1.2&&q.s>p.a-1&&q.s<p.b+1)return p}return null}
// would a lineside strip 3 to 6.3 m out from (x,z) along (dx,dz) run into a platform or its buildings?
function onPlat(x,z,dx,dz){for(const k in PLAT){const p=PLAT[k];if(p.under||Math.hypot(p.x-x,p.z-z)>p.L/2+40)continue;const r=NET.routes[p.k];for(const u of[3,4.6,6.3]){const X=x+dx*u,Z=z+dz*u,q=r.project(X,Z,(p.a+p.b)/2);if(q.s<p.a-5||q.s>p.b+5)continue;const c=r.at(q.s,{}),d=r.dirAt(q.s),l=((X-c.x)*-d.z+(Z-c.z)*d.x)*p.sg;if(l>.8&&l<(p.back||4.6)+1.6)return true}}return false}
function* buildPiece(p,ground){
  const K=skins(),M=mats(),P=NET.pts,c=p.c,o=P[c[p.a]],ox=o[0],oy=o[1],oz=o[2],F=frames(p.ci,c,p.a,p.b,ox,oy,oz),B=new B2(),cn=cs[p.ci],Pl={};const pool=(k,m)=>{const q=m.clone();q.elements[12]+=ox;q.elements[13]+=oy;q.elements[14]+=oz;(Pl[k]??=[]).push(q)};
  T??={mast:1,lamp:lampT(),bus:busT(),cab:cabT()};
  const runs=(test)=>{const R=[];let r=null;for(let i=0;i<F.length-1;i++){if(test(F[i],F[i+1])){r??=[F[i]];r.push(F[i+1])}else if(r){R.push(r);r=null}}if(r)R.push(r);return R};
  const und=(a,b)=>(a.f&1)&&(b.f&1),gy=(f,x)=>ground(f.x+f.rx*x+ox,f.z+f.rz*x+oz)-oy-f.y,nr=f=>(f.f&1&&nearT[f.id])||near[f.id]||[99,99];
  const step=(r,ds,fn,off=0)=>{let k=0;for(let s=Math.ceil((r[0].s-off)/ds)*ds+off;s<r.at(-1).s;s+=ds){while(k<r.length-2&&r[k+1].s<s)k++;fn(lerpF(r[k],r[k+1],(s-r[k].s)/(r[k+1].s-r[k].s)),s)}};
  // platform beside each frame, by side: 0 left, 1 right
  const pf=new Map();if(p.metro)for(const f of F){const q=platAt(f.x+ox,f.z+oz);if(q){const d=NET.routes[q.k].dirAt((q.a+q.b)/2),same=d.x*f.tx+d.z*f.tz>0?1:-1;pf.set(f.id,[q,q.sg*same])}}
  for(const[t,u]of[[und,'U'],[(a,b)=>!und(a,b),'']])for(const r of runs(t)){const D=dense(r);for(const s of[-1,1])rail(B,u,s,D);
    // check rail inside tight bends
    for(let i=2;i<r.length-2;i++){const a=r[i-2],b=r[i+2],d=Math.atan2(a.tx*b.tz-a.tz*b.tx,a.tx*b.tx+a.tz*b.tz),k=d/(b.s-a.s);if(Math.abs(k)>1/215){const s=k>0?1:-1,x=s*(RX-.036-.042);const y=[[x-.0,.012],[x-s*.018,.012],[x-s*.018,-.12]];B.c(K['rail'+u],[.7,.62,.55]).swp(fil((s>0?y.slice().reverse():y),.004,1),[r[i],r[i+1]])}}}
  // ballast bed: rolling surface, crest and shoulder, running level into a neighbouring track
  yield;
  const bx=[-3.45,-2.75,-2.25,-1.95,-1.7,-1.42,-1.2,-.95,-.75,-.5,0,.5,.75,.95,1.2,1.42,1.7,1.95,2.25,2.75,3.45],by=[-.98,-.70,-.46,-.325,-.232,-.205,-.2,-.2,-.198,-.2,-.196,-.2,-.198,-.2,-.2,-.205,-.232,-.325,-.46,-.70,-.98];
  for(const r of runs((a,b)=>!und(a,b))){const D=dense(r,1.7);B.m(K.bal).swp((f)=>{const n=nr(f),sx=f.s;return bx.map((x,i)=>{let X=x,y=by[i];const s=x<0?0:1,w=n[s];if(w<9&&Math.abs(x)>1.5){const h=w/2+.05,k=(Math.abs(x)-1.42)/(3.45-1.42);X=(x<0?-1:1)*(1.42+(h-1.42)*k);let t=Math.max(0,Math.min(1,(w-6.6)/2.4));t=t*t*(3-2*t);y=(-.205-.055*Math.sin(k*1.57))*(1-t)+y*t}
        const j=(hash(Math.round(sx*2.1)+i*17,p.ci)-.5)*(Math.abs(x)<1.3?.012:.05);return[X,y+j]})},D,{crease:80,colf:(j,i)=>{const a=Math.abs(bx[i]),h=.88+.2*hash(Math.round(D[j].s/3),i);return a<.6?[.92*h,.80*h,.68*h]:a<1.1?[.82*h,.66*h,.53*h]:a<2?[1.05*h,.99*h,.92*h]:[.9*h,.86*h,.76*h]}})}
  // slab track: two plinths, central drain, flanking channels
  yield;
  for(const r of runs(und)){const n=nr(r[r.length>>1]),l=n[0]<7?-n[0]/2:-2.38,h=n[1]<7?n[1]/2:2.38;const sl=fil([[l,-.34],[-1.42,-.34],[-1.38,-.20],[-.36,-.20],[-.3,-.31],[.3,-.31],[.36,-.20],[1.38,-.20],[1.42,-.34],[h,-.34]],.02,1);B.m(K.conU).swp(sl,r,{crease:30,colf:(j,i,q)=>{const a=Math.abs(q[0]);const w=.36+.4*lit(r[j].s);return a<.32?[w*.45,w*.42,w*.38]:a<1.1?[w*.8,w*.68,w*.56]:[w*.75,w*.7,w*.62]}});
    B.c(K.coatU,[.02,.02,.02]).swp([[-.16,-.306],[.16,-.306]],r);step(r,SP,f=>pool('fix',M4(f)))}
  // running tunnels
  yield;
  for(const r of runs((a,b)=>und(a,b)&&!(skip.has(a.id)&&skip.has(b.id)))){
    let i=0;while(i<r.length-1){const kind=j=>{const n=nr(r[j]);return(n[0]<7?1:0)|(n[1]<7?2:0)|(shallow(r[j].id)?4:0)};const k0=kind(i),k=k0;let j=i+1;while(j<r.length-1&&kind(j)===k0)j++;const q=r.slice(i,j+1);i=j;
      const n=[k&1?Math.max(...q.map(f=>nr(f)[0]).filter(v=>v<7))+.08:99,k&2?Math.max(...q.map(f=>nr(f)[1]).filter(v=>v<7))+.08:99];if(k&4)n.box=1;const D=dense(q,2.2);tunShell(B,D,n);yield;
      // walkway on the far side, cables on the wall by the lamps
      const side=k&1?1:-1,xw=side*(k?2.33:2.36),_=0;
      const wl=B.m(K.conU),ws=(k&3)?0:-side;if(ws){const pr=fil([[ws*(k?2.35:2.42),.32],[ws*1.60,.32],[ws*1.60,-.34]],.03,1);wl.swp(ws>0?pr.slice().reverse():pr,q,{crease:30,colf:(a)=>{const w=.5+.5*lit(q[a].s);return[w,w*.95,w*.86]}});B.c(K.coatU,'yel').swp(ws>0?[[1.605,.3235],[1.675,.3235]]:[[-1.675,.3235],[-1.605,.3235]],q)}
      for(let h=0;h<5;h++){const cy=.86+h*.155,cx=side*((k?2.32:2.42*Math.cos(Math.asin(Math.min(.95,Math.abs(cy-1.72)/2.42))))-.075),rr=[.022,.03,.018,.026,.02][h];const pr=[];for(let a=0;a<=6;a++){const t=-a/6*6.283;pr.push([cx+Math.cos(t)*rr,cy+Math.sin(t)*rr])}B.c(K.mattU,h===1?[.10,.035,.02]:[.035,.034,.036]).swp(pr,D,{crease:80})}
      step(q,1.6,f=>{pool('brk',M4(f,side*(k?2.35:2.27),1.2,side))});
      step(q,20,f=>B.put(T.lamp,M4(f,side*(k?2.33:2.06),2.95,side)),10);step(q,9,f=>B.put(T.bus,M4(f)),4)}
    }
  // overhead conductor bar in tunnels
  yield;
  for(const r of runs(und))B.c(K.metalU,[.42,.36,.30]).swp(fil([[-.04,3.80],[-.04,3.775],[-.014,3.765],[-.011,3.70],[.011,3.70],[.014,3.765],[.04,3.775],[.04,3.80]],.003,1),r,{crease:30});
  // concrete box where a cut-and-cover tunnel stands proud of the ground
  for(const r of runs((a,b)=>und(a,b)&&Math.min(gy(a,0),gy(b,0))<5.3)){const n=nr(r[0]),l=n[0]<7?-n[0]/2:-2.9,h=n[1]<7?n[1]/2:2.9;const pr=[];if(n[0]>=7)pr.push([l,-1.3],[l,5.35],[l+.35,5.35],[l+.35,4.98]);else pr.push([l,4.98]);if(n[1]>=7)pr.push([h-.35,4.98],[h-.35,5.35],[h,5.35],[h,-1.3]);else pr.push([h,4.98]);B.m(K.con).swp(fil(pr,.03,1),r,{crease:30,colf:(j,i,q)=>q[1]<0?[.5,.48,.42]:[.86,.84,.8]});for(const[s,x,on]of[[-1,l+.17,n[0]>=7],[1,h-.17,n[1]>=7]])if(on)railing(B,K,r,x,5.35,.75)}
  // tunnel mouths: headwall fitted to the bore, coping, wing walls falling with the cutting
  for(let i=0;i<F.length-1;i++)if(!!(F[i].f&1)!==!!(F[i+1].f&1)&&p.metro){const t=F[i].f&1?F[i]:F[i+1],dir=F[i].f&1?-1:1,n=nr(t).slice();if(shallow(t.id))n.box=1;const pr=tunProf(n);const inner={...t,x:t.x+t.tx*dir*4,z:t.z+t.tz*dir*4};let hi=-9;for(const x of[-4,0,4])hi=Math.max(hi,gy(inner,x));const ww=hi<3?2.95:4.6,xl=n[0]<7?-n[0]/2-.02:-ww,xr=n[1]<7?n[1]/2+.02:ww;const yt=Math.min(9.5,Math.max(5.5,hi+.9));
      headwall(B,K.con,t,dir,pr.p,xl,xr,-1.3,yt,[.9,.88,.84]);const cp=(x,z0,z1,a,b,c,d)=>{};
      const mm=M4(t,0,0,1,1),g=B.c(K.con,[.95,.93,.88]);let k0=g.count;const zf=dir>0?1:-1;g.rb(xl-(n[0]<7?0:.08),yt-.02,Math.min(zf*.12,-zf*.5),xr+(n[1]<7?0:.08),yt+.2,Math.max(zf*.12,-zf*.5),.03,2);
      // arch ring / chamfered reveal
      g.xform(k0,mm);const out=[];for(let j=i,q=0;q<7;q++){const jj=dir>0?i-q:i+1+q;if(F[jj]&&!(F[jj].f&1))out.push(F[jj])}
      if(out.length>1){out.unshift({...t});const L=out.length;for(const s of[-1,1]){if(n[s<0?0:1]<7)continue;const R=dir>0?out.slice().reverse():out;let X=s*ww;const top=f=>{const d=Math.abs(f.s-t.s)/28,g0=gy(f,s*5.4);return Math.max(-1.1,Math.min(yt+.2,Math.max(g0+.25,-1)*(1)+(yt+.2-Math.max(g0+.25,-1))*Math.max(0,1-d*1.4)))};if(platAt(out[1].x+ox,out[1].z+oz))continue;
        B.m(K.con).swp(f=>{const y=top(f),q=[[X+s*.35,-1.3],[X+s*.35,y],[X,y],[X,-1.3]];return s<0?q:q.slice().reverse()},R,{crease:20,colf:(j,ii,q)=>q[1]<-1?[.6,.58,.5]:[.88,.86,.82]})}}}
  // bridges and viaducts
  yield;
  for(const r of runs((a,b)=>(a.f&2)&&!(a.f&1))){const n=nr(r[r.length>>1]),l=n[0]<7?-n[0]/2:-2.95,h=n[1]<7?n[1]/2:2.95,Lr=r.at(-1).s-r[0].s,hg=Math.max(...r.map(f=>-gy(f,0))),via=Lr>=95||hg>11;
    const D=dense(r,3);const g=B.m(K.con);const cf=(j,i,q)=>{const w=q[1]<-1.6?.74:.92;return[w,w*.985,w*.95]};
    g.swp([[l,-.98],[h,-.98]],D,{colf:()=>[.6,.55,.48]});
    // deck edge, haunched soffit and box girder (viaducts) or a slab on plate girders (short spans)
    const so=[];const eL=n[0]>=7,eR=n[1]>=7,dp=via?2.7:1.35;so.push([h,-1.28]);if(eR&&via)so.push([h-1.15,-1.55],[h-1.55,-dp]);else so.push([h-(eR?.5:0),-1.3],[h-(eR?.52:0),-dp]);if(eL&&via)so.push([l+1.55,-dp],[l+1.15,-1.55]);else so.push([l+(eL?.52:0),-dp],[l+(eL?.5:0),-1.3]);so.push([l,-1.28]);g.swp(fil(so,.12,2),D,{crease:30,colf:cf});
    for(const[s,x,on]of[[-1,l,eL],[1,h,eR]])if(on){const a=fil([[x-s*.06,-1.0],[x-s*.06,.42],[x-s*.10,.42],[x-s*.10,.56],[x+s*.26,.56],[x+s*.26,.40],[x+s*.18,.36],[x+s*.18,-1.32],[x-s*.05,-1.32]],.02,1);g.swp(s>0?a.slice():a.slice().reverse(),D,{flip:false,crease:25,colf:(j,i,q)=>q[1]<-.9?[.62,.58,.5]:[.93,.91,.86]});railing(B,K,r,x+s*.08,.56,.62)}
    if(!eL&&!eR)continue;let last=-99;const sp=via?(hg>17?48:27):1e9;step(r,sp,f=>{const d=-gy(f,0);if(d<4.2||d>48)return;const cx=(l+h)/2,w=(h-l)/2-(via?1.5:.6),t=via?.75+d*.012:.6;const pl=[];for(let a=0;a<16;a++){const q=a/16*6.283,cq=Math.cos(q),sq=Math.sin(q);const e=v=>Math.sign(v)*Math.pow(Math.abs(v),.4);pl.push([cx+e(cq)*Math.max(.7,w),-e(sq)*t])}
        const q=B.c(K.con,[.9,.88,.83]),k=q.count;const y0=-d-1.5,y1=-dp+.02,G=(y)=>1+.10*(y1-y)/(y1-y0);for(let a=0;a<16;a++){const A=pl[a],E=pl[(a+1)%16],N=v=>[0,0,0];const nA=[(A[0]-cx),0,A[1]*2],nE=[(E[0]-cx),0,E[1]*2];const nn=v=>{const z=Math.hypot(...v)||1;return v.map(a=>a/z)};const S=(v,y)=>[cx+(v[0]-cx)*G(y),y,v[1]*G(y)];q.quad(S(A,y0),S(E,y0),S(E,y1),S(A,y1),{ns:[nn(nA),nn(nE),nn(nE),nn(nA)]})}q.xform(k,M4(f))},sp/2)}
  // ---- overhead line, supports at even spacing along each chain ----
  yield;
  if(p.lr||p.metro){const sp=cn.sp,stag=k=>k<=0||k>=cn.n?0:k&1?.2:-.2;
    const wires=r=>{const cw=f=>{const u=f.s/sp,k=Math.floor(u),t=u-k;return stag(k)*(1-t)+stag(k+1)*t},hy=f=>{const t=(f.s/sp)%1;return CATH-.84*(1-(2*t-1)**2)},g=B.m(wireMat);
      const at=(f,x,y)=>[f.x+f.rx*x,f.y+y,f.z+f.rz*x];g.tube(r.map(f=>at(f,cw(f),WIRE)),.0066,5,{caps:false});g.tube(r.map(f=>at(f,cw(f)*.5,hy(f))),.0052,5,{caps:false});g.tube(r.map(f=>{const n=nr(f),s=n[1]>=7.5?1:-1;return at(f,s*(3.05),6.75-.3*(1-(2*((f.s/sp)%1)-1)**2))}),.006,4,{caps:false});
      step(r,sp/7,f=>{const t=(f.s/sp)%1;if(t<.04||t>.96)return;g.tube([at(f,cw(f),WIRE),at(f,cw(f)*.5,hy(f))],.0026,3,{caps:false})},sp/14)};
    for(const r of runs((a,b)=>!und(a,b))){const D=dense(r,4);wires(D);yield;
      for(let k=0;k<=cn.n;k++){const s=Math.min(cn.L-.02,Math.max(.02,k*sp));if(s<r[0].s||s>=r.at(-1).s)continue;let a=0;while(a<r.length-2&&r[a+1].s<s)a++;const f=lerpF(r[a],r[a+1],(s-r[a].s)/(r[a+1].s-r[a].s)),n=nr(r[a]);if(k===0||k===cn.n){const q=Math.round((f.x+ox)/7)+','+Math.round((f.z+oz)/7),o=claim.get(q);if(o!=null&&o!==p.id*2+(k?1:0))continue;claim.set(q,p.id*2+(k?1:0))}
        const pl=pf.get(r[a].id)||pf.get(r[a+1].id);let sd=n[1]>=7.5&&n[0]>=7.5?(cn.n&1?1:-1):n[1]>=7.5?1:-1,X=(r[a].f&2)?3.02:3.05,y0=-.62;if(n[0]<7.5&&n[1]<7.5){if(Math.max(...n)<5.8)continue;sd=n[1]>n[0]?1:-1;X=Math.max(...n)/2;y0=-.25}
        if(pl){const other=n[pl[1]>0?0:1]>=7.5;if(pl[1]===sd||!other){if(other){sd=-pl[1]}else{sd=pl[1];X=pl[0].back+(pl[0].open?0:.42);y0=.93}}}else if(r[a].f&2)y0=-.98;else y0=Math.max(-1.05,Math.min(-.55,gy(f,sd*3.05)));
        B.put(mastT(X,(stag(k)||.02)*sd,y0,(r[a].f&2||k%9!==4)?0:1),M4(f,0,0,sd));if(k%9===4&&!pl&&!(r[a].f&2))B.put(weightT(X,y0),M4(f,0,0,sd))}}}
  // ---- lineside: cess, cable trough, palisade, weeds ----
  if(p.metro)for(const r of runs((a,b)=>!(a.f&3)&&!(b.f&3)))for(const s of[-1,1]){yield;let seg=[];const flush=()=>{const q=seg;seg=[];if(q.length<2)return;
      const yg=f=>Math.max(-1.25,Math.min(.6,gy(f,s*4.4))),e0=q[0]===F[0]?-1e9:q[0].s,e1=q.at(-1)===F.at(-1)?1e9:q.at(-1).s,sink=f=>{const k=Math.min(1,Math.min(f.s-e0,e1-f.s)/9);return(1-k*k*(3-2*k))*.5};B.m(K.bal).swp(f=>{const y=yg(f),z=sink(f),w=1-z*1.1,e=[[s*3.3,-.93-z],[s*(3.3+.45*w),Math.min(-.9,y+.03)-z],[s*(3.3+1.1*w),y+.035-z],[s*(3.3+1.95*w),gy(f,s*(3.3+1.95*w))+.03-z],[s*(3.3+2.8*w),gy(f,s*(3.3+2.8*w))-.12-z]];return s>0?e:e.reverse()},dense(q,2.5),{crease:80,colf:(j,i)=>[.70,.66,.55]});
      B.c(K.slp,[.7,.68,.63]).swp(f=>{const y=Math.max(-.93,yg(f)+.02),e=[[s*3.8-.15,y-.3],[s*3.8-.15,y+.02],[s*3.8+.15,y+.02],[s*3.8+.15,y-.3]];return e},q,{crease:20});
      step(q,1,f=>pool('lid',M4(f,s*3.8,Math.max(-.93,yg(f)+.02)+.02)));
      const g=B.m(fenceMat);for(let i=0;i<q.length-1;i++){const a=q[i],b=q[i+1],X=s*5.4,ya=gy(a,X)-.03+a.y,yb=gy(b,X)-.03+b.y;if(Math.abs(ya-a.y)>7||Math.abs(yb-b.y)>7)continue;const A=[a.x+a.rx*X,ya,a.z+a.rz*X],E=[b.x+b.rx*X,yb,b.z+b.rz*X];g.quad(A,E,[E[0],E[1]+1.8,E[2]],[A[0],A[1]+1.8,A[2]],{uv:[[a.s/1.296,0],[b.s/1.296,0],[b.s/1.296,1],[a.s/1.296,1]]});
        const L=Math.hypot(E[0]-A[0],E[2]-A[2]),n=Math.max(1,Math.round(L/2.75));for(let u=0;u<n;u++){const t=(u+.5)/n,dx=(E[0]-A[0])/n/2.75,dz=(E[2]-A[2])/n/2.75,dy=(E[1]-A[1])/n/2.75,k=s;pool('pali',new THREE.Matrix4().set(-dz/Math.hypot(dx,dz)*k,0,dx*k,A[0]+(E[0]-A[0])*t,0,1,dy*k,A[1]+(E[1]-A[1])*t,dx/Math.hypot(dx,dz)*k,0,dz*k,A[2]+(E[2]-A[2])*t,0,0,0,1))}
        const h=(q)=>hash(a.id+q*7.3,s);for(let u=0;u<8;u++){const t=h(u),f=lerpF(a,b,t),X=s*(u<4?5.4+(h(u+20)-.5)*.5:3.3+h(u+20)*1.9),S=.6+h(u+40)*.9,m=M4(f,X,gy(f,X)+.0);if(u>=4)m.elements[13]=f.y+Math.max(-.95,yg(f))+.0;m.multiply(new THREE.Matrix4().makeRotationY(h(u+60)*6.28)).scale(new THREE.Vector3(S,S,S));pool(u%3===0||u<3?'weedA':'weedB',m)}
        if(hash(a.id,3)<.012)B.put(T.cab,M4(a,s*4.75,yg(a)+.05,-s))}};
      for(const f of r){const n=nr(f);if((s>0?n[1]:n[0])>9&&!onPlat(f.x+ox,f.z+oz,s*f.rx,s*f.rz)&&Math.abs(gy(f,s*5.4))<6.5)seg.push(f);else flush()}flush()}
  yield;const GG=yield* B.parts({cast:true,cut:CUTS});yield;GG.position.set(ox,oy,oz);GG.name='track';
  // sleepers
  const surf=[];for(const r of runs((a,b)=>!und(a,b)))step(r,SP,f=>surf.push(f));
  if(surf.length){
    // near ones in quarters of the length, so that only those in the picture are drawn and only the nearest in full
    const mk=w0=>{let a=null;return sleepers().map(([g,m])=>{const im=new THREE.InstancedMesh(g,tinted(m),w0.length);im.userData.shared=true;if(a){im.instanceMatrix=a.instanceMatrix;im.instanceColor=a.instanceColor}else{a=im;w0.forEach((i,k)=>{const f=surf[i];im.setMatrixAt(k,M4(f,(hash(f.s|0)-.5)*.03));const w=.82+hash(f.s*3|0,p.ci)*.3;im.setColorAt(k,cc.setRGB(w,w*(.96+hash(f.s|0,5)*.06),w*(.92+hash(f.s|0,9)*.1)))})}im.receiveShadow=true;im.computeBoundingSphere();attachMany(im,{fine:2});const q=new THREE.Group();q.matrixAutoUpdate=false;q.visible=false;q.add(im);GG.add(q);return q})};
    surf.forEach(f=>{pool('clip',M4(f));pool('stone',M4(f,0,0,1,1))});const all=surf.map((_,i)=>i),n=Math.max(1,Math.round(surf.length/40));p.sl=mk(all);yield;
    p.sq=[];for(let k=0;k<n;k++){const L=all.slice(Math.round(k*surf.length/n),Math.round((k+1)*surf.length/n));if(L.length)p.sq.push(...mk(L))}}
  yield;for(const k in Pl)pools[k].add(p.id,Pl[k]);p.pl=Object.keys(Pl);
  return GG}
let sleeperG=null;const cc=new THREE.Color(),sleepers=()=>sleeperG??=sleeperT().build({keep:1}).children.map(m=>{refine(m.geometry,{max:1e9,errs:[0,.006,.012,.025,.05,.1,.2]});return[m.geometry,m.material]});
// a start below ground has none of these near
export function trackKinds(){const G=new THREE.Group();for(const[g,m]of sleepers()){const im=new THREE.InstancedMesh(g,tinted(m),1);im.setColorAt(0,cc.setRGB(1,1,1));im.receiveShadow=true;G.add(im)}return G}
export function railing(B,K,F,x,y,h){const g=B.c(K.metal,'galv');for(const yy of[h,h*.5]){const pr=[];for(let a=0;a<=6;a++){const t=-a/6*6.283;pr.push([x+Math.cos(t)*.021,y+yy+Math.sin(t)*.021])}g.swp(pr,F,{crease:80})}for(let i=0;i<F.length-1;i++){const a=F[i],b=F[i+1],n=Math.max(1,Math.round((b.s-a.s)/2.2));for(let k=0;k<n;k++){const f=lerpF(a,b,k/n);g.tube([[f.x+f.rx*x,f.y+y-.05,f.z+f.rz*x],[f.x+f.rx*x,f.y+y+h,f.z+f.rz*x]],.021,6)}}}
let plats=[];export const setPlatforms=l=>plats=l;const nearPlatform=(x,z)=>plats.some(p=>Math.hypot(p[0]-x,p[1]-z)<p[2]);
let job=null;// the piece being built, a few milliseconds of work per frame
export function updateTrack(scene,x,z,r,ground,budget=2,ms=1e9){gnd=ground;let n=0;fK.value=[1,1,1][tier()];
  const cand=[];for(const p of pieces){const d=Math.hypot(p.x-x,p.z-z);if(d<r&&!p.g)cand.push([d,p]);else if(d>r*1.25&&p.g){scene.remove(p.g);disposeGroup(p.g);p.g=null;p.sl=p.sq=null;p.pl?.forEach(k=>pools[k].del(p.id))}if(p.g&&p.sl){const n=d<130;for(const s of p.sl)s.visible=!n&&d<300;for(const s of p.sq)s.visible=n}}
  cand.sort((a,b)=>a[0]-b[0]);const todo=cand.map(c=>c[1]).filter(p=>p!==job?.p),end=performance.now()+ms;while(n<budget){const p=job?.p||todo.shift();if(!p)break;job??={p,it:buildPiece(p,ground)};const o=spend(job.it,end-performance.now());if(!o)break;job=null;n++;p.g=o[0];scene.add(p.g);p.g.updateMatrixWorld(true);p.g.updateMatrixWorld=()=>{};if(performance.now()>=end)break}return todo.length+(job?1:0)+updatePools(scene,x,z,ms<1e3)}
