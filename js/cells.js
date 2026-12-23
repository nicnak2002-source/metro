// Draws large models in cells: only cells inside the picture, each in the simplest version that looks the same from where the
// camera stands (its error stays under a pixel). The versions come from cells_core.js, worked out in the background.
import * as THREE from 'three';
import {lite,slim,free,own} from './lite.js';
// px: width of one pixel at one metre; k: how much of a pixel a surface may be off; pl: edges of the picture
export const VIEW={px:.0008,k:lite?.7:.55,x:0,y:0,z:0,pl:new Float64Array(24),on:false,n:0};
const PV=new THREE.Matrix4();
function planes(m,o){const e=m.elements;for(let i=0;i<6;i++){const a=i>>1,s=i&1?-1:1,x=e[3]+s*e[a],y=e[7]+s*e[4+a],z=e[11]+s*e[8+a],w=e[15]+s*e[12+a],l=Math.hypot(x,y,z)||1;o[i*4]=x/l;o[i*4+1]=y/l;o[i*4+2]=z/l;o[i*4+3]=w/l}}
export function frameView(cam,h){VIEW.px=2*Math.tan(cam.fov*Math.PI/360)/(cam.zoom||1)/Math.max(1,h);planes(PV.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),VIEW.pl);const e=cam.matrixWorld.elements;VIEW.x=e[12];VIEW.y=e[13];VIEW.z=e[14];VIEW.on=true;VIEW.n++}
const inside=(p,x,y,z,r)=>{for(let i=0;i<24;i+=4)if(p[i]*x+p[i+1]*y+p[i+2]*z+p[i+3]<-r)return false;return true};
export const seen=(x,y,z,r)=>!VIEW.on||inside(VIEW.pl,x,y,z,r);
// ---- background work ----
let WK=[],ids=0,busy=0,none=false;const CB=new Map();export const cellsBusy=()=>busy;
const local=async(job,opt)=>{const C=await import('./cells_core.js');await C.ready;return C.build(job,opt)};
// two helpers, but only one on a phone while the train is moving
const hands=()=>{const G=globalThis.G;return lite&&G&&!G.hold&&(G.mode==='ride'||G.mode==='platform')?1:2};
const hire=()=>{const w=new Worker(new URL('./cells_worker.js',import.meta.url),{type:'module'});w.n=0;w.onmessage=e=>{w.ok=true;const c=CB.get(e.data.id);if(!c)return;CB.delete(e.data.id);w.n--;if(e.data.job)c.job.back(e.data.job);e.data.err?c.no(new Error(e.data.err)):c.ok(e.data.o)};w.onerror=()=>{w.dead=true;for(const[i,c]of CB)if(c.w===w){CB.delete(i);local(c.job,c.opt).then(c.ok,c.no)}};return w};
let idle=0;function work(job,opt){busy++;/* without work for a few seconds the helpers go, and the memory they grew with them */const n=hands(),done=p=>p.finally(()=>{busy--;for(let i=WK.length;i-->hands();)if(!WK[i].n){WK[i].terminate();WK.splice(i,1)}clearTimeout(idle);idle=setTimeout(()=>{if(busy)return;for(const w of WK)w.terminate();WK=[]},5000)});
  if(!none)try{while(WK.length<n)WK.push(hire())}catch{none=true}
  const w=WK.slice(0,n).filter(w=>!w.dead).sort((a,b)=>a.n-b.n)[0];if(!w)return done(local(job,opt));w.n++;const id=ids++,go=opt.own&&w.ok;return done(new Promise((ok,no)=>{CB.set(id,{ok,no,w,job,opt});const{own,...q}=opt;w.postMessage({id,job:{P:job.P,A:job.A,I:job.I},opt:q,back:go},go?[job.P.buffer,job.I.buffer,...job.A.map(a=>a.a.buffer)]:[])}))}
// Prepares a shape. It may be handed to meshes at once; attach() keeps those out of sight until the versions are there.
const WEIGHT={normal:.5,color:.5,tc:.5,tb:.5,uv:.4},span=a=>a instanceof Int16Array?1/32767:a instanceof Int8Array?1/127:a instanceof Uint8Array?1/255:a instanceof Uint16Array?1/65535:1;
export function refine(g,opt={}){const u=g.userData;if(u.wait)return u.wait;const sh=u.sh,ix=g.index.array,A=[];for(const k in WEIGHT){const t=g.attributes[k];if(t)A.push({a:t.array,s:t.itemSize,n:k==='normal'?3:t.itemSize,k:t.normalized?span(t.array):1,w:WEIGHT[k]})}
  const tail=sh?ix.slice(sh[0],sh[0]+sh[1]):null,n=sh?sh[0]:ix.length;if(!g.boundingSphere)g.computeBoundingSphere();
  // lists that belong to this shape alone travel to the worker and back instead of being copied
  const at=g.attributes,ks=Object.keys(WEIGHT).filter(k=>at[k]),back=j=>{own(at.position.array=j.P);ks.forEach((k,i)=>own(at[k].array=j.A[i].a));g.index.array=j.I};
  return u.wait=work({P:at.position.array,A,I:sh?ix.slice(0,n):ix,back},opt).catch(e=>{console.warn('cells',e.message);const s=g.boundingSphere,c=s.center,J=g.index.array;return{I:sh?J.slice(0,n):J,ball:new Float32Array([c.x,c.y,c.z,s.radius]),R:new Uint32Array([0,n]),E:new Float32Array(1),n:1}}).then(o=>{
    let I=o.I;if(tail){const X=new I.constructor(I.length+tail.length);X.set(I);X.set(tail,I.length);u.sh=[I.length,tail.length];if(I!==g.index.array)free(I);I=X}
    const was=g.index.array;g.setIndex(new THREE.BufferAttribute(I,1));if(was&&was.buffer!==I.buffer)free(was);slim(g);g.setDrawRange(o.R[0],o.R[1]);u.ch={n:o.n,B:o.ball,R:o.R,E:o.E,L:o.E.length,big:I instanceof Uint32Array};u.kin?.forEach(m=>{m.visible=true});u.kin=null})}
// ---- choosing what to draw ----
const MX=4096,ST=new Int32Array(MX),CT=new Int32Array(MX),OF=new Int32Array(MX),BI=new Int32Array(MX),BS=new Int32Array(MX),BL=new Uint8Array(MX);let NR=0,MD=null;
// Neighbouring cells in the same version go out as one piece, but only in blocks of 2, 4, 8... cells that begin at a multiple of their size. The graphics
// layer of iPhones, iPads and Macs reads through every new (start, length) once and remembers it for as long as the shape exists, so there may only be a
// limited number of them. Free joining made new ones on every frame.
function pick(m,c,pl,tol,flat,ex,ey,ez){const e=m.matrixWorld.elements,B=c.B,R=c.R,E=c.E,L=c.L;let n=0;
  for(let i=0;i<c.n;i++){const j=i*4,x=B[j],y=B[j+1],z=B[j+2],r=B[j+3],X=e[0]*x+e[4]*y+e[8]*z+e[12],Y=e[1]*x+e[5]*y+e[9]*z+e[13],Z=e[2]*x+e[6]*y+e[10]*z+e[14];if(!inside(pl,X,Y,Z,r))continue;
    let a=tol;if(!flat){const d=Math.sqrt((X-ex)**2+(Y-ey)**2+(Z-ez)**2)-r;a*=d>.05?d:.05}let l=L-1;while(l>0&&E[l]>a)l--;const w=(i*L+l)*2;if(n===MX)break;ST[n]=R[w];CT[n]=R[w+1];BI[n]=i;BS[n]=1;BL[n++]=l;
    for(;n>1;n--){const p=n-2,q=n-1,s=BS[p];if(s!==BS[q]||BL[p]!==BL[q]||BI[p]+s!==BI[q]||BI[p]&(2*s-1)||ST[p]+CT[p]!==ST[q])break;CT[p]+=CT[q];BS[p]=2*s}}
  let k=0;for(let i=0;i<n;i++)if(CT[i]){ST[k]=ST[i];CT[k++]=CT[i]}return NR=k}
const first=g=>{const d=g.drawRange;if(NR){d.start=ST[0];d.count=CT[0]}else{d.start=0;d.count=0}};
// the first run goes out the ordinary way; the rest follow with everything still in place
function rest(r,g){if(NR<2)return;const gl=r.getContext(),big=g.userData.ch.big,t=big?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,b=big?4:2;MD??=gl.getExtension('WEBGL_multi_draw')||0;let s=0;for(let i=1;i<NR;i++){OF[i]=ST[i]*b;s+=CT[i]}
  if(MD)MD.multiDrawElementsWEBGL(gl.TRIANGLES,CT,1,t,OF,1,NR-1);else for(let i=1;i<NR;i++)gl.drawElements(gl.TRIANGLES,CT[i],t,OF[i]);const q=r.info.render;q.calls++;q.triangles+=s/3}
function before(r,s,cam,g){const c=g.userData.ch;pick(this,c,VIEW.pl,VIEW.px*VIEW.k*this.userData.fine,false,VIEW.x,VIEW.y,VIEW.z);first(g)}
function after(r,s,cam,g){rest(r,g)}
const SP=new Float64Array(24);let sf=-1,sc0=null;const sun=sc=>{if(sc0===sc&&sf===VIEW.n)return;sc0=sc;sf=VIEW.n;planes(PV.multiplyMatrices(sc.projectionMatrix,sc.matrixWorldInverse),SP)};
function shBefore(r,o,cam,sc,g){const u=g.userData;if(u.sh){NR=0;g.drawRange.start=u.sh[0];g.drawRange.count=u.sh[1];return}sun(sc);pick(this,u.ch,SP,(sc.right||30)*.0012*(this.userData.sf||1),true);first(g)}
function shAfter(r,o,cam,sc,g){rest(r,g)}
const hide=(m,g)=>{if(g.userData.ch)return;m.visible=false;(g.userData.kin??=[]).push(m)};
// fine: how much coarser it may be than usual, for things seen through glass or in a reflection
export function attach(m,fine=1){const g=m.geometry;m.userData.fine=fine;m.onBeforeRender=before;m.onAfterRender=after;m.onBeforeShadow=shBefore;m.onAfterShadow=shAfter;hide(m,g);return m}
// Many copies of one shape: all in the version the nearest one needs. near(): distance to it
const IM=new THREE.Vector3();
function instNear(){const M=this.instanceMatrix.array,e=this.matrixWorld.elements,c=this.userData.ball,n=this.count;let b=1e9;for(let i=0;i<n;i++){const k=i*16,x=M[k]*c[0]+M[k+4]*c[1]+M[k+8]*c[2]+M[k+12],y=M[k+1]*c[0]+M[k+5]*c[1]+M[k+9]*c[2]+M[k+13],z=M[k+2]*c[0]+M[k+6]*c[1]+M[k+10]*c[2]+M[k+14],d=(e[0]*x+e[4]*y+e[8]*z+e[12]-VIEW.x)**2+(e[1]*x+e[5]*y+e[9]*z+e[13]-VIEW.y)**2+(e[2]*x+e[6]*y+e[10]*z+e[14]-VIEW.z)**2;if(d<b)b=d}return Math.sqrt(b)-c[3]}
const setLevel=(g,a)=>{const c=g.userData.ch,E=c.E;let l=c.L-1;while(l>0&&(E[l]>a||!c.R[l*2+1]))l--;g.drawRange.start=c.R[l*2];g.drawRange.count=c.R[l*2+1]};
export function attachMany(m,{near=instNear,fine=1}={}){const g=m.geometry,b=m.onBeforeRender;m.userData.fine=fine;m.onBeforeRender=function(...q){b?.apply(this,q);const u=g.userData;this.userData.ball??=u.ch.B;setLevel(g,Math.max(.05,near.call(this))*VIEW.px*VIEW.k*fine)};
  m.onBeforeShadow=function(r,o,cam,sc){const u=g.userData;if(u.sh){g.drawRange.start=u.sh[0];g.drawRange.count=u.sh[1]}else setLevel(g,(sc.right||30)*.0012)};hide(m,g);return m}
