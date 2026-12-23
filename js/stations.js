// Stations: platforms, canopies, underground halls, signage, live departure boards, waiting passengers.
import * as THREE from 'three';
import {disposeGroup,canvas,ctex,stex} from './geo.js';
import {mats} from './materials.js';
import {NET} from './net.js';
import {pool,ground} from './world.js';
import {bore,tunShell,tunProf,headwall,nearAt,boxed} from './track.js';
import {buildPeople,peoplePair} from './people.js';
import {lite} from './lite.js';
import {B2,Pool,skins,glow,plain,pbr,register,syncEnv,forget,lampLit,setLamps,updateLamps,LAMP,kept,C,fil,grime,dirty,rng,tier,CUTS,spend} from './stations_kit.js';
import {attach} from './cells.js';
import {INFO} from './stations_info.js';
import {T,brickM,CAL,col,lampM,woodM,adverts,partMats,bay,slateRoof,rfBay,awnBay,shelter,shelterM,signT,railT,stair,bridge,tidy} from './stations_parts.js';
export const PLAT={}; // key c+dir -> info
const H=.93,EDGE=1.47;let pBl,pBlU;
const inf=c=>INFO[c]||INFO.SMR;
export function initStations(){
  skins();common(); // ask for every texture now, while the loading screen waits for them
  for(const k in NET.routes){const p=NET.routes[k];for(const t of p.st){const key=t.c+p.dir;if(PLAT[key]){PLAT[key].routes.push(k);continue}
    const m=p.at((t.a+t.b)/2),sg=t.side==='R'?1:-1;const op=NET.routes[p.line+(p.dir==='in'?'out':'in')],pr=op.project(m.x,m.z),q=op.at(pr.s),d=p.dirAt((t.a+t.b)/2),lat=(q.x-m.x)*-d.z+(q.z-m.z)*d.x;
    const inner=lat*sg>0,sep=Math.abs(lat),under=!!t.under,I=inf(t.c),open=inner&&sep<16;
    const back=open?Math.max(EDGE+.8,sep/2):under?EDGE+3.5:Math.max(EDGE+3.1,I.back||0);
    PLAT[key]={key,c:t.c,dir:p.dir,name:t.name,k,routes:[k],t,a:t.a,b:t.b,sg,inner,sep,under,open,back,I,x:m.x,y:m.y,z:m.z,L:t.b-t.a}}}
  pBl=new Pool(()=>T.blis(''),13,150,{t:[0,.7,1],n:'blis'});pBlU=new Pool(()=>T.blis('U'),13,150,{t:[0,.7,1],n:'blisU'});
  return Object.values(PLAT)}
const SG={y:['#ffc700','#111315'],w:['#f4f4f0','#111315'],k:['#15171a','#f6f6f2']};
function signTex(name,st){const[bg,fg]=SG[st];return stex(canvas(1024,132,(g,w,h)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=st==='y'?'#111315':'#ffc700';g.fillRect(0,0,h,h);g.fillStyle=st==='y'?'#ffc700':'#111';g.font=`700 ${h*.9}px ${CAL}`;g.textAlign='center';g.textBaseline='middle';g.fillText('M',h/2,h*.565);g.textAlign='left';g.fillStyle=fg;g.font=`700 ${h*.72}px ${CAL}`;const tw=g.measureText(name).width;g.save();g.translate(h+26,h*.565);g.scale(Math.min(1,(w-h-46)/tw),1);g.fillText(name,0,0);g.restore()}))}
// enamel wall artwork: 19.2 m of wall, 2.45 m high
function wallTex(P){const I=P.I,p=I.pal,R=rng(P.c.charCodeAt(0)*131+P.c.charCodeAt(1)*17+3);return stex(canvas(2048,512,(g,w,h)=>{const n=16,pw=w/n;g.fillStyle=p[0];g.fillRect(0,0,w,h);
    const band=(bg,fg)=>{g.fillStyle=bg;g.fillRect(0,0,w,74);g.fillStyle=fg;g.font='700 52px '+CAL;g.textBaseline='middle';for(let i=0;i<4;i++)g.fillText(P.name,i*w/4+26,42)};
    if(I.mode==='shapes'){for(let i=0;i<24;i++){g.fillStyle=p[1+Math.floor(R()*5)];const x=R()*w,y=96+R()*300,s=44+R()*92,q=Math.floor(R()*5);g.beginPath();if(q===0)g.arc(x,y,s*.6,0,7);else if(q===1)g.rect(x-s/2,y-s/2,s,s);else if(q===2){g.moveTo(x-s*.6,y+s*.5);g.lineTo(x+s*.6,y+s*.5);g.lineTo(x,y-s*.55)}else if(q===3)g.arc(x,y,s*.8,Math.PI,0);else g.rect(x-s,y-s*.12,s*2,s*.24);g.fill()}}
    else if(I.mode==='hoops'){let x=0;while(x<w){const q=pw*(1+Math.floor(R()*2.4));if(R()<.62){g.fillStyle=p[1+Math.floor(R()*5)];g.fillRect(x,0,q,h)}x+=q}}
    else if(I.mode==='field'){for(let i=0;i<n;i++)for(let j=0;j<2;j++){g.fillStyle=R()<.42?p[1]:R()<.3?p[2]:p[0];g.fillRect(i*pw,j*h/2,pw,h/2)}band(p[0],'#14181b')}
    else if(I.mode==='stripes'){for(let i=0;i<n;i++){g.fillStyle=i&1?p[1]:p[0];g.fillRect(i*pw,h*.5,pw,h*.5)}band(p[0],p[1])}
    else if(I.mode==='glass'){for(let i=0;i<n;i++){const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#f4f7f7');q.addColorStop(1,i%5===2?'#b9c6cb':'#dde3e4');g.fillStyle=q;g.fillRect(i*pw,0,pw,h)}}
    else{band('#ffc700','#111');g.fillStyle='#1b1c1e';g.font='700 270px '+CAL;g.textBaseline='middle';const tw=g.measureText(P.name).width;const m=tw>980?1:2;P.txt=[];for(let i=0;i<m;i++)P.txt.push([(i*w/m+30)/w,(i*w/m+62+tw)/w]);for(let i=0;i<m;i++)g.fillText(P.name,i*w/m+44,310)}
    // hairline speckle and handling marks
    for(let i=0;i<500;i++){g.fillStyle=`rgba(${R()<.5?'60,55,48':'255,255,255'},${R()*.06})`;g.fillRect(R()*w,R()*h,1+R()*3,1+R()*12)}}),{wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping})}
let G1=null;function common(){return G1??={way:glow('#ffffff',1),
  slat:grime(plain('#ffffff',.36,.55,{},'stn'),{d:.25,s:0,f:.1}),void:plain('#050506',.95,0,{},'stn'),
  slab:dirty(mats().slabs,{d:.34,s:0,f:.08,up:.08,sc:.09}),block:grime(pbr('slabs',1.2,{ground:true,color:'#b9a48f',ns:.9},'ext'),{d:.34,s:0,f:.08,up:.08,sc:.09}),brick:brickM(),tac:dirty(mats().tactile,{d:.3,s:0,f:.12,up:.1,sc:.09}),tacU:dirty(mats().tactileU,{d:.3,s:0,f:.12,up:.1,sc:.09},'stn'),
  floorU:mirrorFloor(),en:grime(pbr('enamel',2,{ns:.22},'stn'),{d:.10,s:.10,f:.10}),
  pm:{ext:peoplePair(m=>lampLit(register(m,'ext'))),stn:peoplePair(m=>lampLit(register(m,'stn'),true))}}}
// polished terrazzo: a faint, angle-dependent window on to the mirrored hall below
function mirrorFloor(){const m=grime(pbr('terrazzo',1.2,{ns:.35,transparent:true},'stn'),{d:.35,s:0,f:.35,up:.05,sc:.13});m.depthWrite=true;const p=m.onBeforeCompile,k=m.customProgramCacheKey();m.onBeforeCompile=(s,r)=>{p(s,r);s.uniforms.uM=MIR;s.fragmentShader='uniform float uM;\n'+s.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n{float ct=abs(dot(normalize(vViewPosition),normal));float fr=.05+.62*pow(1.-ct,3.2);float gg=texture2D(gT,vGw.xz*.31).r;gl_FragColor.a=1.-uM*fr*(.45+.55*smoothstep(.75,.25,gg));}')};m.customProgramCacheKey=()=>k+'mir';m.userData.order=4;return m}
const MIR={value:1};
function boardTex(){const c=canvas(640,200,g=>{g.fillStyle='#050505';g.fillRect(0,0,640,200)}),t=ctex(c),m=new THREE.MeshBasicMaterial({map:t});m.color.setScalar(1.7);m.userData.noCast=true;return{c,g:c.getContext('2d'),t,m}}
export function paintBoard(bd,rows,clock){const g=bd.g;g.fillStyle='#060606';g.fillRect(0,0,640,200);g.fillStyle='#ffb000';g.font='600 46px "Barlow Condensed", sans-serif';g.textBaseline='middle';rows.slice(0,3).forEach((r,i)=>{const y=30+i*48;g.textAlign='left';g.fillText(`${i+1}  ${r[0]}`,18,y);g.textAlign='right';g.fillText(r[1],622,y)});g.textAlign='center';g.font='600 36px "Barlow Condensed", sans-serif';g.fillText(clock,320,176);g.fillStyle='rgba(6,6,6,.6)';for(let x=0;x<640;x+=4)g.fillRect(x,0,1,200);for(let y=0;y<200;y+=4)g.fillRect(0,y,640,1);bd.t.needsUpdate=true}
// ---- geometry context for one platform ----
function ctxOf(P){const path=NET.routes[P.k],ox=P.x,oy=P.y,oz=P.z,sg=P.sg;
  const fr=s=>{const p=path.at(P.a+s,{}),d=path.dirAt(P.a+s,{});return{x:p.x-ox,y:p.y-oy,z:p.z-oz,rx:-d.z,rz:d.x,tx:d.x,tz:d.z,s}};
  const span=(a,b,ds=2.5)=>{const n=Math.max(1,Math.ceil((b-a)/ds)),F=[];for(let i=0;i<=n;i++)F.push(fr(a+(b-a)*i/n));return F};
  // object frame at distance s, x out from the track centre: +x to the track, z along
  const place=(s,x,dy=0,ry=0)=>{const f=fr(s),X=new THREE.Vector3(-f.rx*sg,0,-f.rz*sg),Y=new THREE.Vector3(0,1,0),m=new THREE.Matrix4().makeBasis(X,Y,new THREE.Vector3().crossVectors(X,Y)).setPosition(f.x+f.rx*x*sg,f.y+H+dy,f.z+f.rz*x*sg);return ry?m.multiply(new THREE.Matrix4().makeRotationY(ry)):m};
  const gy=(s,x)=>{const f=fr(s);return ground(f.x+f.rx*x*sg+ox,f.z+f.rz*x*sg+oz)-oy-f.y};
  // sweep a profile given with +x away from the track
  const sw=(B,m,prof,F,o={})=>{const f=typeof prof==='function'?prof:()=>prof;B.c(m,o.col||[1,1,1]).swp((q,j)=>{const a=f(q,j).map(([x,y])=>[x*sg,y]);return sg>0?a:a.reverse()},F,{crease:30,...o,cols:o.cols&&(sg>0?o.cols:o.cols.slice().reverse())})};
  return{path,fr,span,place,gy,sw,sg,open:P.open,back:P.back}}
const own=m=>{m.userData.own=true;return m};
function nameSign(P){const u=P.under,m=own(new THREE.MeshStandardMaterial({map:signTex(P.name,P.I.sg),roughness:.3}));m.emissive=new THREE.Color('#fff');m.emissiveMap=m.map;m.emissiveIntensity=u?.3:.1;return register(m,u?'stn':'ext')}
const quadX=(B,m,M,w,h,y,x,uv=[[0,0],[1,0],[1,1],[0,1]])=>{const g=B.m(m),k=g.count;g.quad([x,y,w/2],[x,y,-w/2],[x,y+h,-w/2],[x,y+h,w/2],{uv});g.xform(k,M)};
const PI=Math.PI,seedOf=P=>P.key.charCodeAt(0)*77+P.key.charCodeAt(1)*131+P.key.charCodeAt(2)*7+P.key.length;
// ================================================================ base: structure that must read from a distance
function* buildBase(P,crowd){const X=ctxOf(P),B=new B2(),K=skins(),k=common(),u=P.under,{fr,span,place,gy,sw,open,back}=X,L=P.L,I=P.I;const ppl=P.ppl=[];P.bl=[];P.sign=nameSign(P);P.board=boardTex();const R=rng(seedOf(P));
  const F=span(0,L),face=u?K.conU:K.con,cop=u?K.slpU:K.slp,slab=u?k.floorU:I.floor==='slab'?k.slab:I.floor==='block'?k.block:K.asph,tac=u?k.tacU:k.tac;
  // platform wall with set-back footing, coping with a rounded nose, white line, tactile strip
  const wc=(j,i,q)=>{const w=q[1]<-.3?.5:q[1]<H-.3?.78:.92;return u?[w*.62,w*.6,w*.56]:[w,w*.97,w*.92]};
  sw(B,face,[[EDGE+.20,-1.0],[EDGE+.20,H-.17],[EDGE+.30,H-.17]],F,{colf:wc});sw(B,cop,[[EDGE+.26,H-.165],[EDGE+.012,H-.165],[EDGE,H-.15],[EDGE,H-.022],[EDGE+.007,H-.007],[EDGE+.024,H],[EDGE+.55,H]],F,{crease:50,col:u?[.78,.76,.72]:[1,.97,.92]});
  sw(B,K['coat'+(u?'U':'')],[[EDGE+.03,H+.0015],[EDGE+.13,H+.0015]],F,{col:u?[.72,.71,.68]:[.70,.69,.65]});
  sw(B,tac,[[EDGE+.55,H+.001],[EDGE+.95,H+.001]],F,{col:u?[.95,.85,.62]:[.95,.88,.70]});
  const inP=[];sw(B,slab,[[EDGE+.95,H],[back+(open?.4:u?.02:0),H-(open?.003:0)]],F,u?{cols:[[1,1,1],[.72,.71,.70]]}:{});
  for(let s=.2;s<L;s+=.4)P.bl.push(place(s,EDGE+.75,.0005));
  yield;if(u){yield* buildHall(P,X,B,F,R,ppl);return B}
  // ---- open air ----
  const LP=[],lp=(M,x,y,z,k)=>{const v=new THREE.Vector3(x,y,z).applyMatrix4(M);LP.push([v.x+P.x,v.y+P.y,v.z+P.z,k])};P.LP=LP;P.lp=lp;const her=I.k==='her'||I.can==='deco',g0=s=>gy(s,back+1.2);
  if(!open){sw(B,face,[[back,H],[back,-1.0]],F,{colf:()=>[.8,.78,.72]});sw(B,cop,[[back-.22,H+.004],[back,H+.004],[back+.03,H-.02],[back+.03,H-.12]],F)}
  // ramped ends with gates
  for(const[s0,e]of[[0,-1],[L,1]]){yield;const q=[0,.35,.7,1].map(t=>({...fr(s0+e*8*t),t}));const f=e<0?q.slice().reverse():q;const y=t=>H-(H+.62)*t;const bw=Math.min(back,EDGE+3.1);sw(B,slab===K.asph?K.asph:K.asph,(a)=>[[EDGE+.12,y(a.t)],[bw,y(a.t)]],f);sw(B,face,(a)=>[[EDGE+.12,-1],[EDGE+.12,y(a.t)]],f,{colf:wc});sw(B,face,(a)=>[[bw,y(a.t)],[bw,-1]],f,{colf:wc});
    const g=B.m(face),a=fr(s0),p=(x,yy)=>[a.x+a.rx*x*X.sg,a.y+yy,a.z+a.rz*x*X.sg];if(back>bw+.1){const Q=[p(bw,-1),p(back,-1),p(back,H),p(bw,H)];g.quad(...Q);g.quad(Q[1],Q[0],Q[3],Q[2])}
    const w=bw-EDGE-.9,M=place(s0,EDGE+.9+w/2,0,PI/2);B.put(railT(1.12),M.clone().scale(new THREE.Vector3(1,1,w/2)))}
  // back of the platform: retaining wall in a cutting, railings on the level, buildings and walls at the older stations
  const len=her?Math.min(L-6,I.len||30):0,h0=(L-len)/2,h1=h0+len,hasB=her&&(I.bld==='both'||P.dir==='in');P.h0=hasB?h0:1e9;P.h1=hasB?h1:-1e9;
  if(!open){const inB=s=>hasB&&s>h0-.1&&s<h1+.1;let seg=[],mode=null;const flush=()=>{if(seg.length>1&&mode!=='none'){if(mode==='wall'){const D=seg;sw(B,her?k.brick:K.con,f=>{const y=Math.min(6.2,Math.max(2.1,g0(f.s)+.7));return[[back+.62,y-.02],[back+.02,y-.02],[back,H-.02]]},D,{swap:her,colf:(j,i,q)=>q[1]<1.2?[.72,.7,.66]:[.95,.93,.9]});sw(B,K.con,f=>{const y=Math.min(6.2,Math.max(2.1,g0(f.s)+.7));return[[back-.07,y-.03],[back-.07,y+.10],[back+.3,y+.15],[back+.68,y+.10],[back+.68,y-.03]].reverse()},D,{col:[.92,.9,.85]})}
          else if(mode==='brick'){sw(B,k.brick,[[back+.24,-1.2],[back+.24,H+1.75],[back,H+1.75],[back,H]].reverse(),seg,{crease:20,swap:true});sw(B,K.con,fil([[back-.05,H+1.72],[back-.05,H+1.79],[back+.12,H+1.86],[back+.29,H+1.79],[back+.29,H+1.72]].reverse(),.02,1),seg,{col:[1,.9,.7]})}
          else{const a=seg[0].s,b=seg.at(-1).s,n=Math.max(1,Math.round((b-a)/2));for(let i=0;i<n;i++)B.put(railT(1.22,I.k==='mod'?'steel':'galv'),place(a+(b-a)*(i+.5)/n,back-.06).scale(new THREE.Vector3(1,1,(b-a)/n/2)))}}seg=[]};
    yield;for(const f of span(0,L,1.25)){const m=inB(f.s)&&f.s>h0&&f.s<h1?'none':I.cut||g0(f.s)>H+.75?'wall':her?'brick':'rail';if(m!==mode){if(seg.length)seg.push(f);flush();mode=m;seg=[f]}else seg.push(f)}flush();
    // earth or paving meeting the back of the platform
    sw(B,her?K.asph:K.bal,f=>{const g=Math.min(H-.05,g0(f.s));return[[back+.02,Math.min(H-.1,Math.max(-1.1,g+.03))],[back+1.6,g+.04],[back+3.2,Math.min(H+.4,gy(f.s,back+3.2))-.1]]},F,{col:her?[1,1,1]:[.8,.74,.6]})}
  // canopies and buildings
  yield;
  if(I.can==='rf'){const W=back-EDGE-.35,xl=back-(W-1.25),n=Math.max(1,Math.floor(len/7.3)),a=L/2-n*3.65;P.h0=a;P.h1=a+n*7.3;for(let i=0;i<n;i++){const M=place(a+7.3*(i+.5),EDGE+.35+1.25);B.put(rfBay(W,I.pal,back>7.5),M);lp(M,-.6,3.3,-1.8,7);yield}}
  if(I.can==='awn'&&hasB){const n=Math.floor(len/3.65);for(let i=0;i<=n;i++)if(i<n)B.put(awnBay(Math.min(2.4,back-EDGE-1.0),I.pal),place(L/2+(i-n/2+.5)*3.65,back))}
  yield;if(hasB&&I.can!=='deco'){const n=Math.floor(len/3.65);for(let i=0;i<n;i++){yield;const t=(i*7+(P.dir==='in'?1:3))%5;B.put(bay(t===1||t===4?'door':(i===0||i===n-1)?'blank':'win',I.pal,!!I.stone),place(L/2+(i-n/2+.5)*3.65,back));}
    if(I.can!=='rf'||true){const parts=Math.max(1,Math.round(len/22));for(let i=0;i<parts;i++){const l=n*3.65/parts;B.put(slateRoof(l),place(L/2+(i-parts/2+.5)*l,back))}}}
  yield;if(I.can==='deco'&&hasB)deco(P,X,B);
  if(I.can==='vault')vault(P,X,B);if(I.can==='big'||I.can==='deck')bigRoof(P,X,B,I.can);
  yield;const ctr=!open||P.dir==='in';
  if(I.fb&&P.dir==='in'&&!open&&!P.inner&&P.sep<9){const s=L*I.fb[0],bx=Math.min(back-1.1,EDGE+4.5);if(1)B.put(bridge(P.sep+2*bx,I.fb[1],I.pal),place(s+8,bx))}
  // shelters
  yield;const covered=['rf','deco','vault','big','deck'].includes(I.can)?1:0;P.sh=[];if(!covered||(I.can==='awn'&&!hasB)){const N=hasB?[]:L>85?[.24,.52,.8]:[.3,.7];if(ctr)for(const q of N){yield;const s=L*q,bx=open?back:back-.32,ry=0;const ad=Math.floor(R()*8);const tp=(I.k==='mod'?shelterM:shelter)(I.pal,ad);P.sh.push([s,I.k==='mod'?3.9:3.6]);{const M=place(s,open?back+.8:bx);for(const z of[-1.7,1.7])lp(M,.66,2.38,z,3.4)}B.put(tp,place(s,open?back+.8:bx));
      for(let z=-2;z<=2.1;z+=.67)if(R()<crowd*.75)ppl.push([place(s,open?back+.8:bx),.36,0,z,'sit',PI/2])}}
  // lamps
  P.cols=[];yield;if(I.can!=='vault'){const x=open?back:back-.42;for(let s=5;s<L-2;s+=14.5){if(P.sh.some(q=>Math.abs(q[0]-s)<q[1]+.3)||(covered&&s>P.h0-1&&s<P.h1+1&&I.can!=='deck')||hasB&&s>h0&&s<h1)continue;P.cols.push(s);const M=place(s,x);if(ctr){lp(M,.85,4.75,0,9);if(open)lp(M,-.85,4.75,0,9);B.put(T.lamp(4.7),M);if(open)B.put(T.lamp(4.7),place(s,x,0,PI))}const q=B.m(pool()),n=q.count,w=x-EDGE;q.quad([-1.2,.014,5.5],[w,.014,5.5],[w,.014,-5.5],[-1.2,.014,-5.5],{uv:[[.38,1],[.5+w/11,1],[.5+w/11,0],[.38,0]]});q.xform(n,M)}}
  // totem
  if(ctr)B.put(T.cube(),place(2.4,open?back:back-.5));
  return B}
// Art Deco entrance block: rendered walls, banded parapet, cantilever slab, tall coloured windows
function deco(P,X,B){const K=skins(),{sw,span,place,back}=X,I=P.I,len=I.len,a=(P.L-len)/2,F=span(a,a+len),up=col(I.pal[0]),ac=col(I.pal[1]);sw(B,K.coat,fil([[back-2.6,H+3.35],[back-2.6,H+3.05],[back+.3,H+2.98]].reverse(),.04,3),F,{col:up});sw(B,K.coat,[[back-2.6,H+3.35],[back+.3,H+3.38]].reverse().reverse(),F,{col:up});sw(B,K.coat,[[back-2.61,H+3.30],[back-2.61,H+3.22]].reverse(),F,{col:ac});sw(B,K.coat,[[back+.05,H+5.4],[back+.05,H+3.3]].reverse().reverse().reverse(),F,{col:up});
  for(const y of[3.7,3.95,4.2])sw(B,K.coat,[[back+.04,H+y+.07],[back,H+y+.07],[back,H+y],[back+.04,H+y]].reverse(),F,{col:ac});sw(B,K.con,[[back+.4,H+5.5],[back-.03,H+5.5],[back-.03,H+5.36],[back+.1,H+5.36]].reverse(),F);
  const gl=['#c9402f','#e3b53a','#2f7fa8','#3f8a5f','#e8e2cf','#6b4b8a'].map((c,i)=>glassC(c));const R=rng(8);const n=Math.floor(len/3);for(let i=0;i<n;i++){const M=place(a+(i+.5)*len/n,back),q=B.c(K.coat,up),k=q.count;const w=len/n;q.rb(0,0,-w/2,.02,.7,w/2,.006);q.rb(0,.7,-w/2,.03,3.0,-w/2+.28,.006);q.rb(0,.7,w/2-.28,.03,3.0,w/2,.006);q.col=ac;q.rb(0,0,-w/2,.035,.16,w/2,.006);q.col=[.05,.055,.06];for(let z=-w/2+.28;z<w/2-.2;z+=(w-.56)/4)q.rb(-.05,.7,z-.018,.0,3.0,z+.018,.004);for(let y=.7;y<=3.01;y+=.46)q.rb(-.05,y-.015,-w/2+.28,.0,y+.015,w/2-.28,.004);q.xform(k,M);for(let c=0;c<4;c++)for(let r=0;r<5;r++){const g=B.m(gl[R()<.45?4:Math.floor(R()*6)]),kk=g.count,z0=-w/2+.28+c*(w-.56)/4;g.quad([-.03,.7+r*.46,z0+(w-.56)/4],[-.03,.7+r*.46,z0],[-.03,1.16+r*.46,z0],[-.03,1.16+r*.46,z0+(w-.56)/4]);g.xform(kk,M)}
    if(i%3===1){const b=place(a+(i+.5)*len/n,back-.12);B.put(T.bench('',1),b)}}}
const gC={};const glassC=c=>gC[c]??=(()=>{const m=plain(c,.12,0,{},'ext');m.emissive=new THREE.Color(c);m.emissiveIntensity=.10;return m})();
// Airport: white barrel vault on slender ribs with a glazed crown
function vault(P,X,B){const K=skins(),{sw,span,place,back,open}=X,F=span(-4,P.L+4),x1=open?back:back+1.2,x0=-(P.inner?2.6:P.sep/2),cx=(x0+x1)/2,r=(x1-x0)/2;const A=[];for(let i=0;i<=16;i++){const a=PI*i/16;A.push([cx+Math.cos(a)*(r+.2),H+2.5+Math.sin(a)*r*.62])}sw(B,K.coat,A.slice(0,6),F,{col:[.76,.77,.76],crease:60});sw(B,K.coat,A.slice(11),F,{col:[.76,.77,.76],crease:60});sw(B,K.pane,A.slice(5,12),F,{crease:60});
  for(let s=-3;s<P.L+4;s+=5.2){const M=place(s,0),q=B.c(K.coat,[.72,.73,.73]);const k=q.count;q.tube([[-x1,0,0],[-x1,1.6,0],...A.map(([x,y])=>[-x,y-H-.09,0]),[-x0,1.6,0],[-x0,-H-.4,0]],.075,8);q.xform(k,M)}for(let s=2;s<P.L;s+=5.2){const M=place(s,EDGE+1.9,3.6);const q=B.c(K.coat,'char'),k=q.count;q.rb(-.07,0,-1.2,.07,.07,1.2,.02,2);q.cyl([0,.05,.9],[0,1.2,.9],.008,5);q.cyl([0,.05,-.9],[0,1.2,-.9],.008,5);q.xform(k,M);if((s/5.2|0)%2)P.lp(M,0,-.1,0,8);const l=B.m(lampM()),k2=l.count;l.box(-.05,-.006,-1.15,.05,.001,1.15);l.xform(k2,M)}}
// broad flat roof on round columns: glazed-edge interchange roof (big) or concrete podium above the platforms (deck)
function bigRoof(P,X,B,kind){const K=skins(),{sw,span,place,back,open}=X,deck=kind==='deck',a=deck?P.L*.12:-3,b=deck?P.L*.8:P.L+3,F=span(a,b),x0=-(P.sep>1&&!P.inner?P.sep/2:2.7),x1=open?back:back+.9,y=deck?H+4.1:H+4.5;
  if(deck){sw(B,K.con,[[x0,y],[x1,y]].reverse(),F,{col:[.6,.58,.54]});sw(B,K.con,[[x0,y+1.3],[x1,y+1.3]],F);for(let s=a;s<=b;s+=(b-a)/12){const f=X.fr(s),g=B.c(K.con,[.7,.68,.63]),p=(x,yy,o)=>[f.x+f.rx*x*X.sg+f.tx*o,f.y+yy,f.z+f.rz*x*X.sg+f.tz*o];g.tube([p(x0,y-.12,0),p(x1,y-.12,0)],.2,4)}for(const s of[a,b]){const f=X.fr(s),e=s===a?1:-1;headwall(B,K.con,f,e,[[x1*X.sg,y],[x0*X.sg,y]].sort((p,q)=>q[0]-p[0]),Math.min(x0*X.sg,x1*X.sg),Math.max(x0*X.sg,x1*X.sg),y,y+1.35)}}
  else{sw(B,K.slat??common().slat,[[x0,y],[x1,y]].reverse(),F,{col:[.62,.63,.62]});sw(B,K.coat,fil([[x0,y+.02],[x0-.0,y+.34],[x1+.05,y+.5],[x1+.05,y]].reverse(),.1,3),F,{col:[.70,.72,.72]});for(let x=x0+.5;x<x1;x+=.62)sw(B,K.matt,[[x-.02,y-.004],[x+.02,y-.004]].reverse(),F,{col:[.03,.03,.03]});
    if(!open){sw(B,K.pane,[[back-.05,H+3.6],[back-.05,H+.1]],F);for(let s=0;s<P.L;s+=2.4){const q=B.c(K.metal,'zinc'),k=q.count;q.rb(-.04,0,-.03,.04,3.62,.03,.006);q.xform(k,place(s,back-.05))}sw(B,K.metal,[[back-.08,H+3.6],[back-.08,H+3.68],[back,H+3.68]].reverse(),F,{col:C.zinc})}}
  for(let s=a+3;s<b-1;s+=deck?8.2:7.6){const M=place(s,open?back:Math.min(back-.6,EDGE+2.6));if(open&&P.dir!=='in')continue;const g=B.c(deck?K.con:K.coat,deck?[.86,.84,.8]:[.6,.62,.62]),k=g.count;g.lathe([[0,0],[deck?.30:.13,0],[deck?.27:.105,.25],[deck?.27:.105,y-H-.3],[deck?.36:.2,y-H],[0,y-H]],22);g.xform(k,M)}
  for(let s=a+2;s<b-2;s+=3.2){const M=place(s,EDGE+1.15,y-H-(deck?.06:.03)),l=B.m(lampM()),k=l.count;if(Math.round((s-a)/3.2)%2)P.lp(M,0,-.1,0,2.2);l.box(-.07,-.012,-1.1,.07,0,1.1);l.xform(k,M)}}
// ================================================================ underground hall
// big wall lettering: is s +- half free of it, and where are the middles of the gaps?
function lettering(P){const sg=P.sg,L=P.L,TW=19.2,tdir=f=>(sg>0)===f?1:-1,free=(s,h,f)=>!P.txt||P.txt.every(([a,b])=>{const u=((tdir(f)*s/TW)%1+1)%1;for(const o of[-1,0,1])if(u+o>a-h/TW&&u+o<b+h/TW)return false;return true});
  const gap=(s,f)=>{if(!P.txt)return s;let best=s,bd=1e9;for(let i=0;i<P.txt.length;i++){const e=P.txt[i][1],n=(P.txt[i+1]?.[0]??P.txt[0][0]+1),c=(e+n)/2;for(let k=-6;k<=6;k++){const q=tdir(f)*(c+k)*TW;if(q>6&&q<L-6&&Math.abs(q-s)<bd){bd=Math.abs(q-s);best=q}}}return best};return{free,gap}}
function* buildHall(P,X,B,F,R,ppl){const{path,fr,span,place,sw,open,back:bk,sg}=X,K=skins(),k=common(),I=P.I,L=P.L,top=3.42,far=-(!P.inner&&P.sep<7?P.sep/2:2.42),shared=!P.inner&&P.sep<7;const wall=P.wall=own(k.en.clone());wall.onBeforeCompile=k.en.onBeforeCompile;wall.customProgramCacheKey=k.en.customProgramCacheKey;wall.map=wallTex(P);wall.vertexColors=true;if(I.mode==='glass'){wall.emissive=new THREE.Color('#fff');wall.emissiveMap=wall.map;wall.emissiveIntensity=.42}register(wall,'stn');wall.envMap=k.en.envMap;wall.envMapIntensity=k.en.envMapIntensity;
  P.mir=[];const Bm=P.Bm=new B2(); // parts repeated in the floor reflection
    const{free,gap}=lettering(P);const pas=open?[]:[.3,.72].map(q=>Math.round((gap(L*q,false)-.6)/1.2)*1.2+.6);P.pas=pas;const inPas=(s,m=0)=>pas.some(q=>Math.abs(q-s)<1.8+m);
  const panels=(B,x,rows,flip,from=0,to=L)=>{const h=(top-H)/rows;const g=B.m(wall);for(let s=from;s+1.19<to;s+=1.2){if(!flip&&inPas(s+.6,-.05))continue;const M=flip?place(s+.6,x,0,PI):place(s+.6,x);for(let r=0;r<rows;r++){const a=r*h,k0=g.count,z=.592;const u=s/19.2,w=1.2/19.2;g.col=r===0&&rows>1?[.93,.92,.90]:[1,1,1];g.tile(0,a+.004,-z,a+h-.004,z,.014,(sg>0)===!flip?[-u-w,a/(top-H),-u,(a+h)/(top-H)]:[u,a/(top-H),u+w,(a+h)/(top-H)],.016);g.xform(k0,M)}}};
  // text must read left to right, so the artwork runs with the reader on either side of the line
  if(!open){panels(Bm,bk,2,false);yield;const back2=[];let seg=[];for(const f of span(0,L,.6)){if(!inPas(f.s))seg.push(f);else{if(seg.length>1)back2.push(seg);seg=[]}}if(seg.length>1)back2.push(seg);for(const q of back2){sw(B,k.void,[[bk+.012,H],[bk+.012,top]],q);sw(Bm,K.metalU,fil([[bk-.028,H+.13],[bk-.028,H],[bk,H]].reverse(),.004,1).reverse().reverse(),q,{col:C.steel})}
    // passages with stairs
    for(const q of pas){yield;const M=place(q,bk),D=6.2,w=1.78,g=B.m(k.en),k0=g.count;for(const s of[-1,1])for(let i=0;i<5;i++)for(let r=0;r<2;r++){const x1=-.05-i*1.2,x0=x1-1.19,a=r*1.225,b=a+1.217;g.col=i%4===3?col(I.pal[1]).map(v=>v*.8):[.80,.79,.76];s>0?g.quad([x0,a,w],[x0,a,w],[x0,b,w],[x0,b,w]):0;s>0?g.quad([x1,a,w],[x0,a,w],[x0,b,w],[x1,b,w],{n:[0,0,-1]}):g.quad([x0,a,-w],[x1,a,-w],[x1,b,-w],[x0,b,-w],{n:[0,0,1]})}g.xform(k0,M);
      const f=B.m(k.floorU),k1=f.count;f.col=[.8,.79,.77];f.quad([-D,0,w],[0,0,w],[0,0,-w],[-D,0,-w]);f.xform(k1,M);const c=B.c(k.slat,[.55,.55,.54]),k2=c.count;c.quad([-D,2.46,-w],[0,2.46,-w],[0,2.46,w],[-D,2.46,w]);c.xform(k2,M);const l=B.m(K.ledW),k3=l.count;l.box(-D+.3,2.448,-.09,-.4,2.456,.09);l.xform(k3,M);
      B.put(stair(18,3.4,'U'),M.clone().multiply(new THREE.Matrix4().makeRotationY(PI/2).setPosition(-D+.0,0,0)));const e=B.c(k.en,[.55,.54,.52]),k4=e.count;for(const s of[-1,1]){const Q=[[-D,0,s*w],[-D-5.4,3.0,s*w],[-D-5.4,5.6,s*w],[-D,2.46,s*w]];s>0?e.quad(Q[0],Q[1],Q[2],Q[3],{n:[0,0,-1]}):e.quad(Q[1],Q[0],Q[3],Q[2],{n:[0,0,1]})}e.quad([-D-5.4,5.6,-w],[-D,2.46,-w],[-D,2.46,w],[-D-5.4,5.6,w]);e.quad([-D-5.4,2.9,w],[-D-5.4,2.9,-w],[-D-5.4,5.6,-w],[-D-5.4,5.6,w]);e.xform(k4,M);
      const y=Bm.c(K.coatU,'yel'),k5=y.count;y.rb(-.05,0,w,.05,2.5,w+.07,.02,2);y.rb(-.05,0,-w-.07,.05,2.5,-w,.02,2);y.rb(-.05,2.46,-w-.07,.05,2.56,w+.07,.02,2);y.xform(k5,M);const h=B.c(k.en,[.82,.81,.78]),k6=h.count;h.tile(0,2.565,-w-.02,top-H,w+.02,.012,[0,0,3,1],.016);h.xform(k6,M);
      const wy=P.way??=wayMat();const o=B.c(K.coatU,'char'),k7=o.count;o.rb(.0,2.60,-.95,.09,2.98,.95,.02,2);o.xform(k7,M);quadX(B,wy,M,1.82,.341,2.62,.0915)}}
  else{for(let s=6;s<L-3;s+=8.4){const M=place(s,bk),g=Bm.c(k.en,col(I.pal[1]).map(v=>v*.85)),k0=g.count;if(P.dir==='in'||P.sep>9){g.lathe([[0,.0],[.31,.0],[.31,.14],[.285,.145],[.28,.15],[.28,2.3],[.30,2.34],[.34,top-H+.3]],26,{cols:[0,1,2,3,4,5,6,7].map(i=>i<4?[.45,.46,.47]:[.74,.74,.72])});g.xform(k0,M)}}}
  // trackside wall: concrete or panels over a dark plinth, with framed posters
  yield;if(!shared){const D=span(0,L,2.5);sw(B,K.conU,[[far-.02,H+.02],[far-.02,-.36]],D,{colf:()=>[.30,.28,.25]});const h=top-H-.0;const g=B.m(wall);for(let s=0;s+1.19<L;s+=1.2){const M=place(s+.6,far,0,PI),k0=g.count;g.col=[.86,.85,.83];g.tile(0,.03,-.592,h,.592,.016,sg>0?[s/19.2,0,(s+1.2)/19.2,1]:[-(s+1.2)/19.2,0,-s/19.2,1],.018);g.xform(k0,M)}sw(B,K.conU,[[far-.0,top+.66],[far-.0,top-.02]],D,{colf:()=>[.46,.44,.41]});sw(B,K.metalU,fil([[far+.02,H+.03],[far+.05,H+.03],[far+.05,H-.05],[far,H-.05]].reverse(),.006,1),D,{col:C.zinc})}
  else{sw(B,K.conU,[[far,top-.02],[far,top+1.3]],F,{colf:()=>[.25,.24,.22]});sw(B,K.conU,[[far,top+1.3],[far,top-.02]],F,{colf:()=>[.25,.24,.22]})}
  // ceiling: dark void behind long metal slats, coffered up over the track
  yield;
  const cl=(x)=>top+.20+.42*Math.max(0,Math.min(1,(EDGE+.2-x)/1.6));sw(B,k.void,[...(open?[]:[[bk+.06,top-.3]]),[bk+(open?0:.06),top+.75],[far-.03,top+1.05],...(shared?[]:[[far-.03,H]])],F);const Fh=I.mode==='hoops'?(()=>{const o=[];for(let s=0;s<L;s+=2.4){o.push({...fr(s),b:s},{...fr(Math.min(L,s+2.4)),b:s})}return o})():F,hc=I.pal.slice(1).map(col);for(let x=far+.12;x<bk-.02;x+=.30){if(x>EDGE+.0&&x<EDGE+.62)continue;yield;const y=cl(x);sw(Bm,k.slat,[[x+.115,y+.03],[x+.12,y],[x-.12,y],[x-.115,y+.03]],Fh,{crease:20,colf:j=>{const q=Math.floor((Fh[j].b??0)/2.4+.01),v=(q*7919)%11;return I.mode==='hoops'&&v<6?hc[v%5].map(a=>a*.72):[.60,.60,.585]}})}
  sw(B,k.void,[[EDGE+.2,-2.6],[bk+(open?0:.1),-2.6]],F);
  // lighting raft over the platform edge, second run along the back wall
  yield;
  for(const[x,y]of[[EDGE+.33,top+.10],...(open?[]:[[bk-.42,top-.02]]),...(open&&P.dir==='in'?[]:[])]){sw(Bm,K.coatU,fil([[x-.21,y+.16],[x-.21,y],[x+.21,y],[x+.21,y+.16]],.045,3).reverse(),F,{col:[.62,.62,.60]});sw(Bm,K.led,[[x+.105,y-.004],[x-.105,y-.004]],F);sw(Bm,K.metalU,[[x+.125,y-.002],[x+.105,y-.006]],F,{col:C.steel});sw(Bm,K.metalU,[[x-.105,y-.006],[x-.125,y-.002]],F,{col:C.steel})}
  // hall ends: headwall cut to the running tunnel, tunnel carried through to it
  const n0=path.idx(P.a),n1=path.idx(P.b)+1;for(const[s,i,e]of[[0,n0,-1],[L,n1,1]]){yield;const nn=nearAt(P.k,i),q=nn.slice();if(boxed(P.k,i))q.box=1;const sO=path.s[i]-P.a,A=span(Math.min(s,sO)-(e<0?.4:0),Math.max(s,sO)+(e>0?.4:0),1.6);const t=tunShell(B,A,q,{k:.9});const f=fr(s),lo=Math.min(far*sg-(shared?0:sg*.02),bk*sg),hi=Math.max(far*sg-(shared?0:sg*.02),bk*sg);headwall(B,K.conU,f,e,t.p,lo,hi,-.4,5.3,[.42,.40,.37]);
    // platform end: enamel return wall with door and gate rail
    const M=place(s,(EDGE+.35+bk)/2,0,e>0?PI/2*sg:-PI/2*sg),w=bk-EDGE-.35,g=B.m(k.en),k0=g.count;const flip=1;g.col=[.72,.71,.68];const N=Math.max(2,Math.round(w/1.0));for(let c=0;c<N;c++)for(let r=0;r<2;r++)g.tile(.03,r*1.245,-w/2+c*w/N+.004,(r+1)*1.245-.008,-w/2+(c+1)*w/N-.004,.014,[c,r,c+1,r+1],.016);g.xform(k0,M);const d=B.c(K.coatU,col(I.pal[1]).map(v=>v*.5+.05)),k1=d.count;d.rb(.045,0,w/2-1.35,.07,2.05,w/2-.42,.008);d.col=C.steel;d.rb(.07,.95,w/2-1.27,.11,1.0,w/2-1.12,.008);d.xform(k1,M);B.put(railT(1.1,'char'),place(s-e*.12,EDGE+.62,0,PI/2).scale(new THREE.Vector3(1,1,.32)))}}
const wayMat=()=>{const x=own(new THREE.MeshBasicMaterial({map:stex(canvas(512,96,g=>{g.fillStyle='#111315';g.fillRect(0,0,512,96);g.fillStyle='#ffc700';g.fillRect(0,0,96,96);g.lineWidth=10;g.strokeStyle='#111';g.beginPath();g.moveTo(48,80);g.lineTo(48,20);g.moveTo(24,44);g.lineTo(48,18);g.lineTo(72,44);g.stroke();g.fillStyle='#fff';g.font='700 66px '+CAL;g.textBaseline='middle';g.fillText('Way out',120,52)}))}));x.color.setScalar(.95);x.userData.noCast=true;return x};
// ================================================================ fine: signs, furniture, joints, clutter (drawn near the camera only)
function* buildFine(P,crowd){const X=ctxOf(P),B=new B2(),K=skins(),k=common(),u=P.under?'U':'',{fr,span,place,gy,sw,open,back}=X,L=P.L,I=P.I,R=rng(seedOf(P)+99),ppl=P.ppl,her=I.k==='her';const F=span(0,L);
  // coping joints every 0.9 m, wall joints, drips
  {const g=B.c(K['matt'+u],[.10,.095,.085]);for(let s=.9;s<L;s+=.9){const f=fr(s),p=(x,y,o)=>[f.x+f.rx*x*X.sg+f.tx*o,f.y+y,f.z+f.rz*x*X.sg+f.tz*o];const a=.004*X.sg;g.quad(p(EDGE+.02,H+.0022,-a),p(EDGE+.55,H+.0022,-a),p(EDGE+.55,H+.0022,a),p(EDGE+.02,H+.0022,a));g.quad(p(EDGE-.0015,H-.15,-a),p(EDGE-.0015,H-.02,-a),p(EDGE-.0015,H-.02,a),p(EDGE-.0015,H-.15,a))}
    for(let i=0;i<70;i++){const s=1+R()*(L-2),x=EDGE+.75+R()*Math.max(.3,back-EDGE-1),f=fr(s);const r=.01+R()*.016,q=[];for(let a=0;a<7;a++){const t=a/7*6.283,rr=r*(.7+R()*.6);q.push([f.x+(f.rx*(x+Math.cos(t)*rr))*X.sg+f.tx*Math.sin(t)*rr,f.y+H+.003,f.z+(f.rz*(x+Math.cos(t)*rr))*X.sg+f.tz*Math.sin(t)*rr])}const k0=g.count;g.col=R()<.6?[.045,.043,.04]:[.4,.38,.34];for(const v of q)g.v(v,[0,1,0],[0,0]);for(let a=1;a<6;a++)X.sg>0?g.i.push(k0,k0+a+1,k0+a,k0,k0+a,k0+a+1):g.i.push(k0,k0+a,k0+a+1,k0,k0+a+1,k0+a)}}
  yield;const W=2.95,hs=W*132/1024;const sgn=(M,two)=>{B.put(signT(W,two),M);quadX(B,P.sign,M,W,hs,.02,.0135);if(two)quadX(B,P.sign,M.clone().multiply(new THREE.Matrix4().makeRotationY(PI)),W,hs,.02,.0315)};
  const disp=(s,x,y,post)=>{const M=place(s,x,y,PI/2);B.put(T.disp(u),M);for(const r of[0,PI])quadX(B,P.board.m,M.clone().multiply(new THREE.Matrix4().makeRotationY(r)),1.5,.469,.003,.0865);if(post){const g=B.c(K['coat'+u],'char'),n=g.count;g.lathe([[0,-y],[.12,-y],[.12,-y+.012],[.055,-y+.02],[.05,.55],[0,.56]],14);g.xform(n,M)}};
  if(P.under){const{free,gap}=lettering(P),pas=P.pas,clear=(s,m=2.6)=>open||pas.every(q=>Math.abs(q-s)>m);const wx=back-.02;
    for(let s=5.4;s<L-3;s+=10.8){if(!open&&clear(s,3.6)&&free(s,W/2,false)){const g=B.c(K.coatU,'char'),M=place(s,wx),n=g.count;g.rb(0,1.77,-W/2-.03,.03,1.79+hs+.02,W/2+.03,.01,2);g.xform(n,M);quadX(B,P.sign,M,W,hs,1.79,.0315)}}
    if(P.inner||P.sep>=7)for(let s=P.txt?gap(9,true):9;s<L-4;s+=P.txt?19.2:10.8){const M=place(s,-2.40,.42,PI);for(const o of[-.62,.62])B.put(T.poster('U',Math.floor(R()*8),1.06,1.62),M.clone().multiply(new THREE.Matrix4().makeTranslation(.02,0,o)));const g=B.c(K.coatU,'char'),n=g.count,m2=place(s+5.4,-2.4,0,PI);g.rb(.02,1.17,-W/2-.03,.05,1.2+hs+.02,W/2+.03,.01,2);if(I.mode==='name'){g.p.length=n*3;g.n.length=n*3;g.u.length=n*2;g.c.length=n*3;g.i=g.i.filter(i=>i<n)}else{g.xform(n,m2);quadX(B,P.sign,m2,W,hs,1.19,.0515)}}
    yield;for(const s of[L*.14,L*.5,L*.86])disp(s,Math.min(back-.6,EDGE+1.75),1.93);
    yield;
    for(let s=8;s<L-6;s+=8.7){if(!clear(s,3.5))continue;const M=open?place(s+4.2,back-.72):place(s,wx);if(open&&back<4.1)continue;B.put(T.bench('U'),M);for(const z of[-.7,0,.7])if(R()<crowd*.75)ppl.push([M,.30,0,z,'sit',PI/2])}
    if(!open){for(const q of pas){B.put(T.help('U'),place(q-2.6,wx));B.put(T.extg(),place(q+2.35,wx-.1,.45));for(const o of[3.4,-3.6])if(free(q+o,.55,false))B.put(T.poster('U',Math.floor(R()*8),1.06,1.62),place(q+o,wx,.42))}}
    yield;for(let s=4;s<L;s+=16){B.put(T.dome('U'),place(s,EDGE+1.4,top0+.18));if(!open)if(!P.txt)B.put(T.spk('U'),place(s+6,back-.12,2.2))}B.put(T.cctv('U'),place(3,EDGE+1.1,2.3,-PI/2));B.put(T.cctv('U'),place(L-3,EDGE+1.1,2.3,PI/2));
    for(const s of[L*.36,L*.8])if(clear(s,2.4))B.put(T.bin('U'),place(s,open?back-.5:back-.42,0,PI/2));
    return B}
  // open air
  const bx=open?back:back-.12,inH=s=>s>P.h0-.5&&s<P.h1+.5,busy=(s,m=1.8)=>P.sh.some(q=>Math.abs(q[0]-s)<q[1]+m);const hasB=P.h1>0,ctr=!open||P.dir==='in',deep=inH(L/2)&&hasB;
  for(let s=8;s<L-4;s+=13){if(busy(s,1.6))continue;const M=place(s,open?back:bx-(deep&&inH(s)?.02:0),2.12);if(open&&P.dir!=='in')continue;sgn(M,open)}
  for(const q of P.sh){const M=place(q[0],open?back+.8:back-.32);if(I.k!=='mod')quadX(B,P.sign,M,W*.62,hs*.62,2.475,1.7125)}
  const dx=EDGE+(open?Math.min(1.5,back-EDGE-.3):Math.min(2.1,back-EDGE-1));for(const s of[L*.17,L*.83])disp(s,dx,2.55,true);
  // seats clear of the shelters
  yield;
  for(let s=6;s<L-4;s+=her||I.can?8.6:12){if(busy(s,1.4)||(open&&back<3.3)||(open&&P.dir!=='in'&&s%2))continue;const M=place(s,open?back-.5:back-.14);if(!open||back>3.4){B.put(T.bench('',her?1:0),M);for(const z of[-.7,0,.7])if(R()<crowd*.5)ppl.push([M,.34,0,z,'sit',PI/2])}}
  yield;if(ctr){const e=L*.5+(P.sh.length?P.sh[1]?.[1]+1.2||5:5);const mx=open?back-.05:back-.36,ts=busy(e,1)?L*.42:e;B.put(T.tvm(''),place(ts,mx));B.put(T.val(''),place(ts+1.6,mx+.0));B.put(T.val(''),place(ts-1.4,mx));B.put(T.help(''),place(ts+3.2,mx+.05));if(!open)B.put(T.post('',1.75),place(ts+3.2,mx+.09));B.put(T.poster('',Math.floor(R()*8)),place(ts-2.7,mx+.14,.35))}
  yield;for(const s of[L*.38,L*.62,L*.9])if(!busy(s,.5))B.put(T.bin(''),place(s,(open?back:back-.45),0,PI/2));if(!open)B.put(T.grit(),place(3.6,back-.5));
  {const x=open?back:back-.42,C=P.cols,off=(s,y,a,d)=>place(s,x,y,a).multiply(new THREE.Matrix4().makeTranslation(d,0,0)),pole=s=>{if(!C.some(c=>Math.abs(c-s)<.1))B.put(T.post('',2.95),place(s,x))},hi=s=>C.some(c=>Math.abs(c-s)<.1),near=s=>{let b=s,d=9;for(const c of C)if(Math.abs(c-s)<d){d=Math.abs(c-s);b=c}return b};
   for(const e of[5,L-5]){const s=near(e);pole(s);B.put(T.cctv(''),off(s,hi(s)?3.2:2.75,e<9?-PI/2:PI/2,.05))}
   const done=[];for(let e=12;e<L;e+=29){const s=near(e);if(done.includes(s))continue;done.push(s);if(!hi(s)&&busy(s,.4))continue;pole(s);B.put(T.spk(''),off(s,hi(s)?3.5:2.7,0,.13))}}
  yield;if(!open&&!her)for(let i=0;i<3;i++)B.put(T.hoop(),place(1.2,back+1.0,Math.min(0,gy(1.2,back+1)-H),0).multiply(new THREE.Matrix4().makeTranslation(0,0,i*.9)));
  // "do not cross the line" boards on the ramp gates
  for(const[s,r]of[[.06,PI/2],[L-.06,-PI/2]]){const M=place(s,EDGE+1.75,.62,r*X.sg*-1*X.sg);const g=B.c(K.coat,'white'),n=g.count;g.rb(-.004,0,-.32,.004,.42,.32,.003);g.xform(n,M);for(const q of[0,PI])quadX(B,k.stop??=stopM(),M.clone().multiply(new THREE.Matrix4().makeRotationY(q)),.6,.38,.02,.0055)}
  return B}
const top0=2.5;const stopM=()=>{const m=new THREE.MeshStandardMaterial({map:stex(canvas(384,244,g=>{g.fillStyle='#f5f5f1';g.fillRect(0,0,384,244);g.strokeStyle='#b8141c';g.lineWidth=9;g.strokeRect(7,7,370,230);g.fillStyle='#b8141c';g.font='600 40px Barlow, sans-serif';g.textAlign='center';g.fillText('Passengers must not',192,88);g.fillText('pass this point',192,134);g.fillStyle='#111';g.font='500 27px Barlow, sans-serif';g.fillText('or cross the line',192,188)})),roughness:.4});return register(m,'ext')};
function addPeople(P,crowd){const X=ctxOf(P),R=rng(seedOf(P)+7),u=P.under,K=common(),L=P.ppl;const cnt=Math.round(crowd*(u?26:13));for(let i=0;i<cnt;i++){const s=P.L*(.08+.84*Math.min(1,Math.max(0,.5+(R()+R()-1)*.9))),x=EDGE+1.25+R()*Math.max(.3,Math.min(P.back,EDGE+4)-EDGE-2.0);L.push([X.place(s,x),0,0,0,'stand',PI/2+(R()-.5)*1.5+(R()<.2?PI:0)])}
  if(!L.length)return;const v=new THREE.Vector3(),q=L.map(([m,x,y,z,pose,ry])=>{v.set(x,y,z).applyMatrix4(m);const dx=m.elements[0],dz=m.elements[2];return{pose,x:v.x,y:v.y,z:v.z,ry:Math.atan2(-dz,dx)+ry,seed:1+Math.floor(R()*1e5)}});const pg=buildPeople(q,u?K.pm.stn:K.pm.ext);P.people=pg;P.g.add(pg);pg.updateMatrixWorld(true)}
function drop(P,scene){if(job?.P===P)job=null;scene.remove(P.g);P.g.traverse(o=>{if(o.isMesh&&o.material.userData.own){o.material.map?.dispose();o.material.dispose()}});P.sign.map.dispose();P.sign.dispose();forget(P.sign);if(P.wall)forget(P.wall);P.wall=null;disposeGroup(P.g);P.board.t.dispose();P.board.m.dispose();(P.under?pBlU:pBl).del(P.key);setLamps(P.key,null);lampDirty=true;P.g=P.fine=P.people=P.way=P.sign=P.board=P.halo=P.ppl=P.mir=P.txt=null}
let lampDirty=false;
// every material a station can have, each on one small thing, so that all of them can be made ready before a ride
// a hall wall lit from behind, as some stations have
let _bd,_lit;const lit=()=>_lit??=(()=>{const e=common().en,m=e.clone();m.userData={};m.onBeforeCompile=e.onBeforeCompile;m.customProgramCacheKey=e.customProgramCacheKey;m.vertexColors=true;m.emissive=new THREE.Color('#fff');m.emissiveMap=m.map;return register(m,'stn')})();
export function stationKinds(){const G=new THREE.Group(),g=new THREE.BufferGeometry(),bd=_bd??=boardTex();for(const[n,k]of[['position',3],['normal',3],['uv',2],['color',3]])g.setAttribute(n,new THREE.BufferAttribute(new Float32Array(k*3),k));
  common().stop??=stopM();lit();partMats();for(const m of new Set([...kept(),...Object.values(skins()),...Object.values(common()),...Object.values(mats()),bd.m]))if(m.isMaterial&&!m.userData.crowd){const q=new THREE.Mesh(g,m);q.castShadow=!m.transparent&&!m.userData.noCast;q.receiveShadow=true;G.add(q)}
  for(const m of Object.values(common().pm))G.add(buildPeople([{pose:'stand',x:0,y:0,z:0,ry:0,seed:1}],m));
  G.userData.end=()=>disposeGroup(G);return G}
export function updateStations(scene,x,z,r,crowd,ms=1e9){MIR.value=[0,.8,1][tier()];syncEnv();updateLamps(x,z,LAMP.k,lampDirty);lampDirty=false;
  let bd=1e9,go=null;for(const k in PLAT){const P=PLAT[k],d=Math.hypot(P.x-x,P.z-z);
    if(!P.g){if(d<r&&d<bd){bd=d;go=[P,newBase]}continue}
    if(!P.fine){if(d<Math.min(r,320)&&d<bd){bd=d;go=[P,newFine]}}else P.fine.visible=d<P.L/2+(lite?75:[110,160,230][tier()]);
    if(P.halo)P.halo.visible=d<P.L/2+30&&tier()>0;if(d>r*1.4)drop(P,scene)}
  if(!job&&go){tidy();job={P:go[0],it:go[1](go[0],crowd,scene)}}if(!job)return false;if(spend(job.it,ms))job=null;return true}
// the station being built, the nearest first, a few milliseconds of work per frame
let job=null;
function* newBase(P,crowd,scene){const b=yield* buildBase(P,crowd);yield;const g=yield* b.parts({cut:CUTS});g.name='station';g.position.set(P.x,P.y,P.z);if(P.Bm){yield;const m=yield* P.Bm.parts({cut:CUTS});P.Bm=null;g.add(m);P.halo=mirror(P,m,g)}yield;
  g.updateMatrixWorld(true);P.g=g;scene.add(g);const L=P.bl.map(m=>{m.elements[12]+=P.x;m.elements[13]+=P.y;m.elements[14]+=P.z;return m});(P.under?pBlU:pBl).add(P.key,L);P.bl=null;if(P.LP?.length)setLamps(P.key,P.LP);lampDirty=true;/* the plan it was built from, a megabyte or more, hangs on these */P.lp=P.LP=null}
function* newFine(P,crowd){const b=yield* buildFine(P,crowd);yield;const f=yield* b.parts({cut:CUTS});f.name='fittings';yield;addPeople(P,crowd);yield;P.fine=f;P.g.add(f);P.g.updateMatrixWorld(true);globalThis.G?.prep?.(f)}
// the hall seen in the polished floor: the same meshes reflected through the plane of the platform
function mirror(P,m,g){const X=ctxOf(P),a=X.fr(0),b=X.fr(P.L),t=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z).normalize(),s=new THREE.Vector3(-t.z,0,t.x).normalize(),n=new THREE.Vector3().crossVectors(s,t).normalize();if(n.y<0)n.negate();const d=n.dot(new THREE.Vector3((a.x+b.x)/2,(a.y+b.y)/2+H,(a.z+b.z)/2));
  const R=new THREE.Matrix4().set(1-2*n.x*n.x,-2*n.x*n.y,-2*n.x*n.z,2*d*n.x,-2*n.y*n.x,1-2*n.y*n.y,-2*n.y*n.z,2*d*n.y,-2*n.z*n.x,-2*n.z*n.y,1-2*n.z*n.z,2*d*n.z,0,0,0,1);const G=new THREE.Group();G.matrixAutoUpdate=false;for(const c of m.children){if(c.material.transparent)continue;const q=new THREE.Mesh(c.geometry,c.material);q.matrixAutoUpdate=false;q.matrix.copy(R);q.userData.shared=true;if(c.geometry.userData.wait)attach(q,2);G.add(q)}g.add(G);return G}
export const setStationLamps=k=>{LAMP.k=k;lampM().emissiveIntensity=k*7};
export const nearestPlat=(x,z)=>{let b=null,d=1e9;for(const k in PLAT){const P=PLAT[k],q=Math.hypot(P.x-x,P.z-z);if(q<d){d=q;b=P}}return[b,d]};
