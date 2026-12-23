// Shared modelling kit for stations and track: smooth-creased sweeps, lathes, reusable part templates,
// weathering shader, and camera-following pools for fine detail.
import * as THREE from 'three';
import {Geo,Builder} from './geo.js';
import {slim} from './lite.js';
import * as MT from './materials.js';
import {refine,attach,attachMany,seen,VIEW} from './cells.js';
// how far simpler versions of stations and track may be from the original, in metres
export const CUTS={own:true,max:4000,min:3,errs:[0,.006,.012,.025,.05,.1,.2,.4]};
import {HOOKS} from './gfx_shared.js';
const {glow,texture}=MT;export{glow};
// materials here are often created long after the lead's setEnv ran: remember them and copy the current environment across
const mine=[];const keep=(m,sp)=>{mine.push([m,sp]);const r=ref(sp);if(r&&!m.envMap){m.envMap=r.envMap;m.envMapIntensity=r.envMapIntensity}return m};
const ref=sp=>{const M=MT.mats();return sp==='stn'?M.conT:M.concrete};
export const pbr=(t,s,o={},sp='ext')=>keep(MT.pbr(t,s,o,sp),sp),plain=(c,r,k,o={},sp='ext')=>keep(MT.plain(c,r,k,o,sp),sp),glass=(c,o={},sp='ext')=>keep(MT.glass(c,o,sp),sp),register=(m,sp)=>keep(MT.register(m,sp),sp);
let envK='';export function syncEnv(){for(const[m,sp]of mine){const r=ref(sp);if(m.envMap!==r.envMap){m.envMap=r.envMap;m.envMapIntensity=r.envMapIntensity*(m.userData.envK??1)}}}
export const kept=()=>mine.map(q=>q[0]);
export const forget=m=>{const i=mine.findIndex(q=>q[0]===m);if(i>=0)mine.splice(i,1)};
export const tier=()=>globalThis.G?.tier??2;
export const rng=s=>{s=(Math.abs(Math.floor(s))%2147483646)+1;return()=>(s=(s*16807)%2147483647)/2147483647};
const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};export{smooth};
// ---- lamp light: the ten nearest platform lamps, summed in the shader (off by day) ----
const NL=10;export const LAMP={p:{value:Array.from({length:NL},()=>new THREE.Vector4())},c:{value:Array.from({length:NL},()=>new THREE.Vector3())},n:{value:0},k:0,list:new Map()};
// off: the same shader, but never lit by them (people inside a train or below ground)
export function lampLit(m,off){if(m.userData.lampLit)return m;m.userData.lampLit=1;const prev=m.onBeforeCompile,key=m.customProgramCacheKey?.bind(m);m.onBeforeCompile=(sh,r)=>{prev?.call(m,sh,r);sh.uniforms.lpP=LAMP.p;sh.uniforms.lpC=LAMP.c;sh.uniforms.lpN=off?{value:0}:LAMP.n;
    sh.vertexShader='varying vec3 vLw;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 q_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq_=instanceMatrix*q_;\n#endif\n#ifdef USE_BATCHING\nq_=batchingMatrix*q_;\n#endif\nvLw=(modelMatrix*q_).xyz;}');
    sh.fragmentShader='varying vec3 vLw;uniform vec4 lpP[10];uniform vec3 lpC[10];uniform int lpN;\n'+sh.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    if(lpN>0){vec3 wn=inverseTransformDirection(normal,viewMatrix),wv=normalize(cameraPosition-vLw),ls=vec3(0.),lg=vec3(0.);for(int i=0;i<10;i++){if(i>=lpN)break;vec3 l=lpP[i].xyz-vLw;float d2=dot(l,l);if(d2>400.)continue;ls+=lpC[i]*.012*max(0.,.25-wn.y)*smoothstep(36.,0.,dot(l.xz,l.xz));l/=sqrt(d2);float a=smoothstep(400.,90.,d2)/(d2+.6)*smoothstep(-.05,.45,l.y);vec3 c=lpC[i]*a;ls+=c*max(0.,dot(wn,l)*.9+.1);vec3 hh_=normalize(l+wv);float sp=pow(max(0.,dot(wn,hh_)),mix(90.,6.,roughnessFactor));lg+=c*sp*(1.-roughnessFactor)*max(0.,dot(wn,l));}
      reflectedLight.directDiffuse+=diffuseColor.rgb*(1.-.85*metalnessFactor)*ls;reflectedLight.directSpecular+=lg*mix(vec3(.35),diffuseColor.rgb*2.,metalnessFactor);}`)};
  const k=key?key():'';m.customProgramCacheKey=()=>k+'|lamp';return m}
// L: [[x,y,z,strength]] in world space
export const setLamps=(id,L)=>L?LAMP.list.set(id,L):LAMP.list.delete(id);let lx=1e9,lz=0,lk=-1;
export function updateLamps(x,z,k,dirtyList){if(k<.01){LAMP.n.value=0;lk=k;return}if(!dirtyList&&Math.hypot(x-lx,z-lz)<1&&Math.abs(k-lk)<.01)return;lx=x;lz=z;lk=k;const b=[];for(const L of LAMP.list.values())for(const q of L){const d=Math.hypot(q[0]-x,q[2]-z);if(d<75)b.push([d,q])}b.sort((a,c)=>a[0]-c[0]);const n=Math.min(NL,b.length);for(let i=0;i<n;i++){const q=b[i][1],f=k*q[3]*(1-smooth(55,75,b[i][0]));LAMP.p.value[i].set(q[0],q[1],q[2],0);LAMP.c.value[i].set(1*f,.86*f,.66*f)}LAMP.n.value=n}
// ---- weathering: world-anchored blotches, rain streaks and scuffs, so no large surface is ever one flat tone ----
// d dirt, s streaks (vertical faces), f scuffs, t dirt tint, up dust on upward faces
export function grime(m,{d=.35,s=.3,f=.12,t=[.17,.14,.105],up=.15,sc=.11,near=0}={}){const prev=m.onBeforeCompile,key=m.customProgramCacheKey?.bind(m),gt=texture('stations_grime.jpg');
  const gA={value:new THREE.Vector4(d,s*1.5,f,up)},gB={value:new THREE.Vector4(...t,sc)}; // (one shader for all of them: fewer to make and to keep)
  m.onBeforeCompile=(sh,r)=>{prev?.call(m,sh,r);sh.uniforms.gT={value:gt};sh.uniforms.gA=gA;sh.uniforms.gB=gB;
    sh.vertexShader='varying vec3 vGw,vGn;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 q_=vec4(transformed,1.);vec3 n_=objectNormal;\n#ifdef USE_INSTANCING\nq_=instanceMatrix*q_;n_=mat3(instanceMatrix)*n_;\n#endif\nvGw=(modelMatrix*q_).xyz;vGn=mat3(modelMatrix)*n_;}');
    sh.fragmentShader='varying vec3 vGw,vGn;uniform sampler2D gT;uniform vec4 gA,gB;\n'+sh.fragmentShader.replace('#include <color_fragment>','\n#ifdef USE_COLOR\ndiffuseColor.rgb*=clamp(vColor.rgb,vec3(0.),vec3(1.4));\n#endif\n').replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      ${near?`if(distance(vGw,cameraPosition)<${near.toFixed(1)})discard;`:''}
      {vec3 gn=abs(normalize(vGn));vec2 gu=gn.y>.72?vGw.xz:vec2(gn.x>gn.z?vGw.z:vGw.x,vGw.y);float gv=1.-smoothstep(.5,.8,gn.y);
      vec3 g1=texture2D(gT,gu*gB.w).rgb,g2=texture2D(gT,gu*(gB.w*4.3)+.37).rgb;float st=0.;if(gA.y>0.)st=texture2D(gT,gu*vec2(1.7,.8)*gB.w).g;
      float gd=clamp(smoothstep(.35,.85,g1.r*.65+g2.r*.45)*gA.x+st*gv*gA.y+max(0.,normalize(vGn).y)*gA.w*g2.r,0.,.92);
      diffuseColor.rgb=mix(diffuseColor.rgb,gB.xyz*(.6+.8*dot(diffuseColor.rgb,vec3(.33))),gd);diffuseColor.rgb*=.93+.14*g2.r;
      float sf=smoothstep(.45,.95,g2.b)*gA.z;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.25+.015,sf);roughnessFactor=clamp(roughnessFactor+gd*.45+(g2.r-.5)*.16+sf*.3,.03,1.);}`)};
  const kk='|gr'+near;m.customProgramCacheKey=()=>(key?key():'')+kk;return lampLit(m)}
// thin strips seen edge-on extrapolate vertex colours at MSAA edges: clamp them or they sparkle
export function safe(m){const prev=m.onBeforeCompile,key=m.customProgramCacheKey?.bind(m);m.onBeforeCompile=(sh,r)=>{prev?.call(m,sh,r);sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=clamp(vColor.rgb,vec3(0.),vec3(1.3));')};const k=key?key():'';m.customProgramCacheKey=()=>k+'|safe';return m}
// weathered copy of a shared material, leaving the original alone
export function dirty(m,o,space='ext'){const c=m.clone();c.userData={...m.userData,lampLit:0};c.onBeforeCompile=m.onBeforeCompile;if(Object.hasOwn(m,'customProgramCacheKey'))c.customProgramCacheKey=m.customProgramCacheKey;return grime(register(c,space),o)}
let S=null;
// paint / metal / rubber parts all take their colour from vertex colours, so one material covers hundreds of parts
export function skins(){return S??=(()=>{const o={};for(const[x,sp]of[['','ext'],['U','stn']]){
    o['coat'+x]=grime(plain('#ffffff',.38,0,{},sp),{d:.28,s:.35,f:.2});          // gloss paint, powder coat
    o['matt'+x]=grime(plain('#ffffff',.78,0,{},sp),{d:.35,s:.25,f:.1});          // rubber, plastic, timber stain
    o['pale'+x]=grime(plain('#ffffff',.5,.6,{},sp),{d:.16,s:.12,f:.2,t:[.075,.082,.085]});  // old, dull galvanising
    o['metal'+x]=grime(plain('#ffffff',.42,.82,{},sp),{d:.3,s:.3,f:.25});        // galvanised, stainless
    o['rail'+x]=grime(pbr('stations_rust',.9,{ns:.5,color:'#b08d74'},sp),{d:.2,s:0,f:0,t:[.13,.085,.055]});
    o['head'+x]=lampLit(safe(plain('#ffffff',.2,1,{},sp)));
    o['con'+x]=grime(pbr('stations_con',3.6,{ns:.8,ground:!x},sp),{d:.5,s:.7,f:.05,t:[.13,.12,.1]});
    o['slp'+x]=grime(pbr('concrete',1.9,{ns:.6,ground:!x},sp),{d:.4,s:0,f:.05,up:.25,sc:.23,t:[.16,.12,.09]});
    o['bal'+x]=grime(pbr('stations_ballast',2,{ns:1.35,ground:!x},sp),{d:.3,s:0,f:0,up:.1,sc:.06});
  }
  o.asph=grime(pbr('stations_asph',1.6,{ns:.7,ground:true},'ext'),{d:.3,s:0,f:.1,up:.1,sc:.07});
  o.stone=pbr(null,1,{color:'#ffffff',roughness:.88,flatShading:true},'ext');o.stoneU=pbr(null,1,{color:'#ffffff',roughness:.88,flatShading:true},'stn');
  o.leaf=plain('#ffffff',.85,0,{side:THREE.DoubleSide},'ext');
  o.seg=grime(pbr('stations_seg',1,{ns:1},'stn'),{d:.45,s:.2,f:0,t:[.09,.08,.07],sc:.05});
  o.pane=glass('#c9d8d6',{opacity:.16,roughness:.06});o.paneU=glass('#c9d8d6',{opacity:.16,roughness:.05},'stn');
  o.led=glow('#fff4e4',3.2);o.ledW=glow('#fff0dc',2.2);
  return o})()}
export const C={galv:[.20,.215,.22],steel:[.60,.61,.62],zinc:[.20,.215,.22],black:[.018,.019,.021],char:[.045,.048,.053],yel:[1,.56,.012],white:[.80,.79,.75],cream:[.72,.62,.42],rust:[.20,.085,.035],
  rubber:[.028,.028,.028],maroon:[.17,.022,.02],green:[.022,.10,.062],blue:[.02,.10,.26],oak:[.27,.15,.075],porc:[.30,.17,.11],red:[.52,.03,.022],con:[.8,.78,.74],grey:[.28,.29,.30],teal:[.02,.18,.21],bronze:[.12,.075,.045]};
export class G2 extends Geo{
  // sweep with smoothing below the crease angle; prof may be an array or f(frame,index)->array; o.cols per profile point; o.colf(j,i)
  swp(prof,F,o={}){const fn=typeof prof==='function'?prof:()=>prof,cr=Math.cos((o.crease??38)*Math.PI/180),P0=fn(F[0],0),n=P0.length,sg=o.flip?-1:1,cl=o.closed;
    const seg=[];const N=P0=>{const e=[];const m=cl?n:n-1;for(let i=0;i<m;i++){const a=P0[i],b=P0[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;e.push([-dy/l*sg,dx/l*sg])}return e};
    const E0=N(P0),m=E0.length,sm=i=>{if(!cl&&(i<=0||i>=m))return false;const a=E0[(i-1+m)%m],b=E0[i%m];return a[0]*b[0]+a[1]*b[1]>cr};
    // vertex columns: (profile index, which edges contribute to its normal)
    const col=[];for(let e=0;e<m;e++){for(const[i,q]of[[e,0],[e+1,1]]){if(q===0&&sm(e)&&col.length){seg.push([col.length-1]);continue}if(q===0)seg.push([col.push([i%n,e,null])-1]);else{const s=sm(e+1)&&!(cl&&e+1===m);col.push([i%n,e,s?(e+1)%m:null]);seg[seg.length-1].push(col.length-1)}}}
    const base=this.count;let pl=[0];for(let i=1;i<=n;i++){const a=P0[i-1],b=P0[i%n];pl.push(pl[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
    F.forEach((f,j)=>{const P=j?fn(f,j):P0,E=j&&typeof prof==='function'?N(P):E0;for(const[i,e,e2]of col){let nx=E[e][0],ny=E[e][1];if(e2!=null){nx+=E[e2][0];ny+=E[e2][1];const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l}
        const c=o.colf?o.colf(j,i,P[i]):o.cols?o.cols[i]:null;if(c)this.col=c;this.v([f.x+f.rx*P[i][0],f.y+P[i][1],f.z+f.rz*P[i][0]],[f.rx*nx,ny,f.rz*nx],o.swap?[f.s*(o.sv??1),-(pl[i===0&&e===n-1?n:i])*(o.su??1)]:[(pl[i===0&&e===n-1?n:i])*(o.su??1),f.s*(o.sv??1)])}
      if(j){const w=col.length;for(const[a0,b0]of seg){const a=base+(j-1)*w+a0,b=base+(j-1)*w+b0,c=a+w,d=b+w;o.flip?this.i.push(a,d,b,a,c,d):this.i.push(a,b,d,a,d,c)}}});return this}
  // surface of revolution about y; prof [[r,y]...] from bottom to top
  lathe(prof,seg=20,o={}){const F=[];for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2;F.push({x:0,y:0,z:0,rx:Math.cos(a),rz:-Math.sin(a),s:a})}return this.swp(prof.slice().reverse(),F,{crease:42,...o,cols:o.cols&&o.cols.slice().reverse(),su:o.su??1,sv:o.sv??.2})}
  // vertical prism from a closed plan outline [[x,z]...] counter-clockwise seen from above, flat caps
  prism(pl,y0,y1,o={}){const n=pl.length;for(let i=0;i<n;i++){const a=pl[i],b=pl[(i+1)%n];this.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],o)}if(o.caps!==false){const T=THREE.ShapeUtils.triangulateShape(pl.map(p=>new THREE.Vector2(p[0],-p[1])),[]);for(const[y,s]of[[y1,1],[y0,-1]]){const k=this.count;for(const p of pl)this.v([p[0],y,p[1]],[0,s,0],p);for(const t of T)s>0?this.i.push(k+t[0],k+t[1],k+t[2]):this.i.push(k+t[0],k+t[2],k+t[1])}}return this}
  rb(x0,y0,z0,x1,y1,z1,r=.008,sg=1){return this.rbox(x0,y0,z0,x1,y1,z1,r,sg)}
  // panel facing +x at x, bevelled rim, uv given
  tile(x,y0,z0,y1,z1,b,uv,dx=.012){const p=(X,y,z)=>[X,y,z],[u0,v0,u1,v1]=uv;const fu=b/(Math.abs(z1-z0)),fv=b/(y1-y0);
    const A=[p(x,y0,z1),p(x,y0,z0),p(x,y1,z0),p(x,y1,z1)],B=[p(x+dx,y0+b,z1-b),p(x+dx,y0+b,z0+b),p(x+dx,y1-b,z0+b),p(x+dx,y1-b,z1-b)],U=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]],V=[[u0+fu*(u1-u0),v0+fv*(v1-v0)],[u1-fu*(u1-u0),v0+fv*(v1-v0)],[u1-fu*(u1-u0),v1-fv*(v1-v0)],[u0+fu*(u1-u0),v1-fv*(v1-v0)]];
    // rounded look: rim normals lean outwards, face normal straight
    const n=[1,0,0],r=[[0,-.75,0],[0,0,-.75],[0,.75,0],[0,0,.75]];this.quad(...B,{n,uv:V});for(let i=0;i<4;i++){const j=(i+1)%4,k=[.66,r[i][1],r[i][2]];this.quad(A[i],A[j],B[j],B[i],{ns:[k,k,n,n],uv:[U[i],U[j],V[j],V[i]]})}return this}
}
export class B2 extends Builder{
  constructor(){super();this.pl=new Map()}
  m(mat){let g=this.g.get(mat);if(!g)this.g.set(mat,g=new G2());g.col=[1,1,1];return g}
  c(mat,col){const g=this.m(mat);g.col=typeof col==='string'?C[col]:col;return g}
  // place a template (a finished B2) by matrix; tint multiplies its vertex colours
  put(T,M,tint){for(const[m,g]of T.g){if(!g.i.length)continue;let L=this.pl.get(m);if(!L)this.pl.set(m,L=[]);L.push([g,M,tint])}return this}
  build(o){return spend(this.parts(o),1e9)[0]}
  // the same in small steps, so that no frame has to pay for a whole station
  *parts(o={}){const G=new THREE.Group(),mats=new Set([...this.g.keys(),...this.pl.keys()]);let w=0;
    for(const m of mats){const g=this.g.get(m),L=this.pl.get(m)||[];let nv=g?g.count:0,ni=g?g.i.length:0;for(const[t]of L){nv+=t.count;ni+=t.i.length}if(!ni)continue;
      const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2),K=new Float32Array(nv*3),I=nv>65535?new Uint32Array(ni):new Uint16Array(ni);let v=0,q=0;if(g){P.set(g.p);N.set(g.n);U.set(g.u);K.set(g.c);I.set(g.i);v=g.count;q=g.i.length}
      for(const[t,M,tn]of L){const e=M.elements,n=t.count,p=t.p,nn=t.n;const flip=M.determinant()<0;for(let i=0;i<n;i++){const a=i*3,b=(v+i)*3,x=p[a],y=p[a+1],z=p[a+2],X=nn[a],Y=nn[a+1],Z=nn[a+2];P[b]=e[0]*x+e[4]*y+e[8]*z+e[12];P[b+1]=e[1]*x+e[5]*y+e[9]*z+e[13];P[b+2]=e[2]*x+e[6]*y+e[10]*z+e[14];let nx=e[0]*X+e[4]*Y+e[8]*Z,ny=e[1]*X+e[5]*Y+e[9]*Z,nz=e[2]*X+e[6]*Y+e[10]*Z;const l=Math.hypot(nx,ny,nz)||1;N[b]=nx/l;N[b+1]=ny/l;N[b+2]=nz/l;K[b]=t.c[a]*(tn?tn[0]:1);K[b+1]=t.c[a+1]*(tn?tn[1]:1);K[b+2]=t.c[a+2]*(tn?tn[2]:1);U[(v+i)*2]=t.u[i*2];U[(v+i)*2+1]=t.u[i*2+1]}
        const s=t.i;if(flip)for(let i=0;i<s.length;i+=3){I[q+i]=s[i]+v;I[q+i+1]=s[i+2]+v;I[q+i+2]=s[i+1]+v}else for(let i=0;i<s.length;i++)I[q+i]=s[i]+v;v+=n;q+=s.length;if((w+=n)>9000){w=0;yield}}
      if(globalThis.TEST&&P.some(v=>v!==v)){const i=P.findIndex(v=>v!==v);console.log('NaN',i/3|0,'of',nv,'own',g?g.count:0,m.color?.getHexString(),m.map?.image?.src)}const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.BufferAttribute(P,3));b.setAttribute('normal',new THREE.BufferAttribute(N,3));b.setAttribute('uv',new THREE.BufferAttribute(U,2));b.setAttribute('color',new THREE.BufferAttribute(K,3));b.setIndex(new THREE.BufferAttribute(I,1));b.computeBoundingSphere();const cx=o.cut&&!m.transparent&&ni>900;if(cx)refine(b,o.cut);else if(!o.keep)slim(b);
      const me=new THREE.Mesh(b,m);me.castShadow=o.cast!==false&&!m.transparent&&!m.userData.noCast;me.receiveShadow=true;me.matrixAutoUpdate=false;if(m.userData.order)me.renderOrder=m.userData.order;if(cx)attach(me);G.add(me);if((w+=nv)>4000){w=0;yield}}
    G.matrixAutoUpdate=o.auto??true;return G}
}
// A finished part that is kept for further use, in lists of 4 and 2 bytes a number. The open lists it was made in take 8 and more.
export const packed=B=>{if(B.g)for(const g of B.g.values()){const I=g.p.length/3>65535?Uint32Array:Uint16Array;for(const k of['p','n','u','c'])g[k]=new Float32Array(g[k]);g.i=new I(g.i)}return B};
// Runs work that can pause (a generator) for about ms milliseconds; [result] once it is finished
export const spend=(it,ms)=>{const t=performance.now()+ms;let q;do q=it.next();while(!q.done&&performance.now()<t);return q.done?[q.value]:null};
// round the corners of an open 2-D profile
export function fil(P,r,seg=2){P=P.filter((q,i)=>!i||Math.hypot(q[0]-P[i-1][0],q[1]-P[i-1][1])>1e-4);const o=[P[0]];for(let i=1;i<P.length-1;i++){const a=P[i-1],b=P[i],c=P[i+1],la=Math.hypot(a[0]-b[0],a[1]-b[1]),lc=Math.hypot(c[0]-b[0],c[1]-b[1]),k=Math.min(r,la*.45,lc*.45),p=[b[0]+(a[0]-b[0])/la*k,b[1]+(a[1]-b[1])/la*k],q=[b[0]+(c[0]-b[0])/lc*k,b[1]+(c[1]-b[1])/lc*k];for(let j=0;j<=seg;j++){const t=j/seg,u=1-t;o.push([u*u*p[0]+2*u*t*b[0]+t*t*q[0],u*u*p[1]+2*u*t*b[1]+t*t*q[1]])}}o.push(P.at(-1));return o}
// ---- pools: one instanced draw per kind of small part, holding only those near the camera ----
const pools=[];
export class Pool{
  constructor(tpl,r,max,o={}){this.r=r;this.max=max;this.sets=new Map();this.dirty=true;this.x=this.z=1e9;this.o=o;this.tpl=tpl;pools.push(this)}
  // list of Matrix4 in world space
  add(id,L){if(!L.length)return;const A=new Float64Array(L.length*16);let x=0,z=0;L.forEach((m,i)=>{A.set(m.elements,i*16);x+=m.elements[12];z+=m.elements[14]});x/=L.length;z/=L.length;let R=0;for(const m of L)R=Math.max(R,Math.hypot(m.elements[12]-x,m.elements[14]-z));this.sets.set(id,{A,x,z,R,n:L.length});this.dirty=true}
  del(id){if(this.sets.delete(id))this.dirty=true}
  update(scene,x,z,later){const T=tier(),r=this.r*(this.o.t?this.o.t[T]:[.5,.75,1][T]);if(later&&!this.im&&r)return 1;const st=this.o.step||Math.max(.8,r*.09);
    // only what lies in front of the camera, with room to spare; looked at again when the view turns
    const c=globalThis.cam,e=c?.matrixWorld.elements,fx=e?-e[8]:0,fz=e?-e[10]:0,fl=Math.hypot(fx,fz),ha=c?Math.atan(Math.tan(c.fov*.00872665)*Math.max(1,c.aspect)):2,cone=!!c&&fl>.6&&ha<1.15,yaw=cone?Math.atan2(fx,fz):9,tn=Math.abs(((yaw-(this.yaw??0)+Math.PI*3)%(Math.PI*2))-Math.PI);
    if(!this.dirty&&Math.hypot(x-this.x,z-this.z)<st&&r===this.lr&&cone===this.cone&&(!cone||tn<.2&&ha<=this.ha+.02))return;this.dirty=false;this.x=x;this.z=z;this.lr=r;this.cone=cone;this.yaw=yaw;this.ha=ha;
    const ux=cone?fx/fl:0,uz=cone?fz/fl:0,bk=st+3,cc=Math.cos(Math.min(1.5,ha+.3)),rm=this.o.min?this.o.min**2:0;
    if(!this.im){if(!r)return;const K=(typeof this.tpl==='function'?this.tpl():this.tpl).build({keep:1}).children,bx=new THREE.Box3(),sp=this.sp=new THREE.Sphere();for(const m of K)bx.union(new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position));bx.getBoundingSphere(sp);this.C=new Float32Array(this.max*16);this.was=new Uint8Array(this.max);
      // one list of positions serves every material of the part. Rings: those further off use a simpler version
      const D=this.o.cast?[]:this.o.rings||[];this.D=D.map(d=>d[0]??d);for(const m of K)if(!m.material.transparent&&m.geometry.index.count>300)refine(m.geometry,{max:1e9,errs:[0,.0015,.003,.006,.012,.025,.05]});else slim(m.geometry);
      this.im=[[0,1],...D.map(d=>d.length?d:[d,1])].map(([d,fine])=>{const g={IA:new THREE.InstancedBufferAttribute(new Float32Array(this.max*16),16),n:0,v:0};g.IA.setUsage(THREE.DynamicDrawUsage);const nr=Math.max(.05,d-sp.radius);
        g.L=K.map(m=>{const im=new THREE.InstancedMesh(m.geometry,m.material,1);im.instanceMatrix=g.IA;im.frustumCulled=false;im.castShadow=!!this.o.cast;im.receiveShadow=true;im.matrixAutoUpdate=false;im.name=this.o.n;im.userData.shared=true;im.onBeforeRender=()=>{im.count=g.v};if(m.geometry.userData.wait)attachMany(im,{near:()=>nr,fine});if(this.o.cast){const b=im.onBeforeShadow;im.onBeforeShadow=function(...q){b?.apply(this,q);im.count=g.n}}scene.add(im);return im});return g})}
    const ox=Math.round(x),oz=Math.round(z);let n=0;const M=this.C,r2=r*r;for(const s of this.sets.values()){if(Math.hypot(s.x-x,s.z-z)>s.R+r)continue;for(let i=0;i<s.n&&n<this.max;i++){const k=i*16,dx=s.A[k+12]-x,dz=s.A[k+14]-z;const dd=dx*dx+dz*dz;if(dd>r2||dd<rm)continue;if(cone){const qx=dx+ux*bk,qz=dz+uz*bk;if(qx*ux+qz*uz<cc*Math.hypot(qx,qz))continue}const w=n*16;for(let q=0;q<16;q++)M[w+q]=s.A[k+q];M[w+12]-=ox;M[w+14]-=oz;n++}}
    this.n=n;this.ox=ox;this.oz=oz;this.new=true;for(const g of this.im)for(const im of g.L){im.matrix.makeTranslation(ox,0,oz);im.matrixWorldNeedsUpdate=true;im.updateMatrixWorld(true)}}
  // every frame: only those really in the picture; parts that cast shadows keep the others behind them in the list
  trim(){if(!this.im)return;const n=this.n,M=this.C,c=this.sp.center,R=this.sp.radius,w=this.was,D=this.D,all=!!this.o.cast;let ch=this.new;
    for(let i=0;i<n;i++){const k=i*16,sc=Math.max(1,Math.hypot(M[k],M[k+1],M[k+2])),X=M[k]*c.x+M[k+4]*c.y+M[k+8]*c.z+M[k+12]+this.ox,Y=M[k+1]*c.x+M[k+5]*c.y+M[k+9]*c.z+M[k+13],Z=M[k+2]*c.x+M[k+6]*c.y+M[k+10]*c.z+M[k+14]+this.oz;let s=0;if(seen(X,Y,Z,R*sc)){s=1;if(D.length){const d=(X-VIEW.x)**2+(Y-VIEW.y)**2+(Z-VIEW.z)**2;while(s<=D.length&&d>D[s-1]**2)s++}}if(w[i]!==s){w[i]=s;ch=true}}
    if(!ch)return;this.new=false;this.im.forEach((g,q)=>{const T=g.IA.array;let a=0;for(let pass=0;pass<(all?2:1);pass++){for(let i=0;i<n;i++){if(pass?w[i]:w[i]!==q+1)continue;const d=a++*16,k=i*16;for(let e=0;e<16;e++)T[d+e]=M[k+e]}if(!pass)g.v=a}g.n=a;
      g.IA.clearUpdateRanges();if(a){g.IA.addUpdateRange(0,a*16);g.IA.needsUpdate=true}for(const im of g.L){const u=im.geometry.userData;im.count=g.v;im.visible=a>0&&(!u.wait||!!u.ch)}})}
}
HOOKS.push(()=>{for(const p of pools)p.trim()});
// several pools over the same places: a detailed set close by and a simple one further off, or one part in several pieces
export class Pair{constructor(...p){this.p=p}add(i,L){for(const q of this.p)q.add(i,L)}del(i){for(const q of this.p)q.del(i)}}
// gentle: the first use of a kind of part prepares its shapes, so on the map only one new kind per call. Tells how many are still to come
export const updatePools=(scene,x,z,gentle)=>{let one=false,left=0;for(const p of pools){const was=p.im;left+=p.update(scene,x,z,one)||0;if(gentle&&!was&&p.im)one=true}return left};
export const poolStats=()=>pools.map(p=>[p.o.n,p.im?p.im.reduce((s,g)=>s+g.v,0):0]);
