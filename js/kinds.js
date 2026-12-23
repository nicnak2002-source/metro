// iPhones, iPads and Macs finish a shader only when something is first drawn with it, and the picture stands still while they do. So every kind of
// surface there is gets drawn once behind the loading screen, as a triangle without any size, instead of in the middle of a ride.
import * as THREE from 'three';
import {SUN,sunDone,sunAgain} from './gfx_sun.js';
const NAMES=new WeakMap();let nid=0;const id=o=>{let i=NAMES.get(o);if(!i)NAMES.set(o,i=++nid);return i};
const type=d=>d.array?d.array.constructor:d.was||Float32Array; // "was": lite.js lets go of numbers the graphics chip has, and leaves their type behind
const form=a=>{const d=a.isInterleavedBufferAttribute?a.data:a;return type(d).name+a.itemSize+(a.normalized?'n':'')+(a.gpuType||'')+(d===a?'':'/'+d.stride+'+'+a.offset)+(d.meshPerAttribute?'i'+d.meshPerAttribute:'')};
const layout=g=>{const L=[];for(const n in g.attributes)L.push(n+':'+form(g.attributes[n]));return L.sort().join(' ')};
const cls=o=>o.isInstancedMesh?'I'+(o.instanceColor?form(o.instanceColor):''):o.isBatchedMesh?'B'+(o._colorsTexture?'c':''):o.isPoints?'P':o.isLine?(o.isLineSegments?'S':'L'):'M';
// things far away do not cast a shadow for the moment, but they will
const casts=(o,m)=>o.castShadow||!m.transparent&&!m.userData.noCast,depth=(o,m)=>casts(o,m)?'s'+(o.customDepthMaterial?id(o.customDepthMaterial):''):'';
const drawn=o=>o.isMesh||o.isLine||o.isPoints;
// same formats, three corners, all in one point
function small(g){const q=g.isInstancedBufferGeometry?new THREE.InstancedBufferGeometry():new THREE.BufferGeometry(),D=new Map();if(q.isInstancedBufferGeometry)q.instanceCount=1;
  for(const n in g.attributes){const a=g.attributes[n];let b;if(a.isInterleavedBufferAttribute){const d=a.data;let c=D.get(d);if(!c){const A=new(type(d))(d.stride*3);c=d.isInstancedInterleavedBuffer?new THREE.InstancedInterleavedBuffer(A,d.stride,d.meshPerAttribute):new THREE.InterleavedBuffer(A,d.stride);D.set(d,c)}b=new THREE.InterleavedBufferAttribute(c,a.itemSize,a.offset,a.normalized)}
    else{const A=new(type(a))(a.itemSize*3);b=a.isInstancedBufferAttribute?new THREE.InstancedBufferAttribute(A,a.itemSize,a.normalized,a.meshPerAttribute):new THREE.BufferAttribute(A,a.itemSize,a.normalized);if(a.gpuType)b.gpuType=a.gpuType}q.setAttribute(n,b)}
  q.setIndex([0,1,2]);q.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1);return q}
function twin(o,m){const g=small(o.geometry);let q;
  if(o.isInstancedMesh){q=new THREE.InstancedMesh(g,m,1);if(o.instanceColor)q.instanceColor=new THREE.InstancedBufferAttribute(new(type(o.instanceColor))(o.instanceColor.itemSize),o.instanceColor.itemSize,o.instanceColor.normalized)}
  else if(o.isBatchedMesh){q=new THREE.BatchedMesh(1,3,3,m);q.geometry=g;q._geometryInitialized=true;q._multiDrawStarts=new Int32Array(1);q._multiDrawCounts=new Int32Array([3]);q._multiDrawCount=1;q.onBeforeRender=q.onBeforeShadow=()=>{};for(const k of['_matricesTexture','_indirectTexture','_colorsTexture'])q[k]=o[k]}
  else q=o.isPoints?new THREE.Points(g,m):o.isLineSegments?new THREE.LineSegments(g,m):o.isLine?new THREE.Line(g,m):new THREE.Mesh(g,m);
  q.castShadow=casts(o,m);q.receiveShadow=o.receiveShadow;if(o.customDepthMaterial)q.customDepthMaterial=o.customDepthMaterial;q.frustumCulled=false;q.matrixAutoUpdate=false;return q}
const drop=q=>{q.geometry.dispose();if(q.isInstancedMesh)q.dispose()}; // (a crowd's lists belong to the real one)
const MET=new Set(),DONE=new Set(),HELD=new Set(),KEPT=[];let SEEN=new WeakSet();
// the set of effects has changed, and with it every shader: let go of the old ones that nothing uses any more
export function afresh(r){MET.clear();DONE.clear();SEEN=new WeakSet();for(const q of KEPT)drop(q);KEPT.length=0;const P=r.info.programs;for(const pg of HELD)if(--pg.usedTimes<=0){const i=P.indexOf(pg);if(i>=0){P[i]=P[P.length-1];P.pop()}pg.destroy()}HELD.clear()}
// Apple's graphics layer keeps 96 finished shaders and throws the 32 least recently used away when there is one more: use all that a ride needs once,
// in one picture, so that only those of the start page and the map can be the ones to go
export function refresh(r,scene,cam,target){if(KEPT.length&&!r.getContext().isContextLost()){paint(r,scene,cam,target,KEPT);sunAgain()}}
const keep=q=>{KEPT.push(q);const f=()=>{q.material.removeEventListener('dispose',f);const i=KEPT.indexOf(q);if(i>=0){KEPT.splice(i,1);drop(q)}};q.material.addEventListener('dispose',f)};
// everything under these objects, shown or not, that has not come up before
export const gather=(...roots)=>look(roots,false);
// the same, but passes over things it has looked at before, so that it can be asked again and again
export const news=root=>look([root],true);
function look(roots,quick){const L=[];for(const r of roots)r.traverse(o=>{if(!drawn(o)||!o.material||!o.geometry?.attributes.position||quick&&SEEN.has(o))return;SEEN.add(o);const f0=cls(o)+'|'+layout(o.geometry)+'|';for(const m of[o.material].flat()){if(!m||!m.visible&&!m.userData.later)continue;const f=f0+depth(o,m),k=m.id+'|'+m.side+m.transparent+'|'+f;if(MET.has(k))continue;MET.add(k);L.push({o,m,f})}});return L}
// done when the graphics chip is; asking it makes the page wait while a shader is being finished: the answer is how long that was
const idle=(g,ms,first=0)=>new Promise(ok=>{const s=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0),t=performance.now();let w=0;g.flush();const f=()=>{const a=performance.now(),d=!s||g.isContextLost()||g.getSyncParameter(s,g.SYNC_STATUS)===g.SIGNALED,b=performance.now();w=Math.max(w,b-a);if(d||b-t>ms){g.deleteSync(s);ok(w)}else setTimeout(f,4)};setTimeout(f,first)});let calm=0;
// Takes the list from the front. n: how many at a time; say(share): progress; limit: milliseconds after which the rest is left for the ride;
// stop(): true to leave the rest of the list for later; rest: at least so many milliseconds of peace after each drawing, more on a slow device
export async function prepare(r,scene,cam,target,L,{n=3,say,limit=30000,stop,rest=0}={}){const g=r.getContext(),t0=performance.now(),wait=ms=>new Promise(ok=>setTimeout(ok,ms));let made=0;const all=L.length;
  for(let i=0;L.length;i+=n){/* no graphics any more: nobody must wait for the rest */if(g.isContextLost()){L.length=0;break}if(performance.now()-t0>limit||stop?.())break;say?.(1-L.length/all);
    const Q=L.splice(0,n).map(x=>{const q=twin(x.o,x.m);q.f=x.f;return q}),old=r.getRenderTarget(),P=r.properties;r.setRenderTarget(target);
    try{r.compile({traverse(f){for(const q of Q){f(q);q.pg=P.get(q.material).currentProgram?.id}},traverseVisible(){}},cam,scene)}catch(e){console.warn('kinds',e)}r.setRenderTarget(old);
    // until they are finished. One whose material was thrown away meanwhile (the camera went somewhere else) has no shader any more and is left out;
    // the library's own way of waiting stops for good when that happens
    for(const t=performance.now();performance.now()-t<8000&&!Q.every(q=>{const pg=P.get(q.material).currentProgram;return!pg||pg.isReady()});)await wait(10);
    // a finished shader stays, also while nothing near the camera uses it: else it would have to be made again later
    for(const q of Q){const pg=P.get(q.material).currentProgram;if(pg&&!HELD.has(pg)){HELD.add(pg);pg.usedTimes++}}
    // several materials often share one shader: then one drawing does for all of them
    const N=Q.filter(q=>{const m=q.material;if(!P.get(m).currentProgram){drop(q);return false}const k=[q.pg,m.transparent?m.blending+'.'+m.premultipliedAlpha+'.'+m.blendSrc+'.'+m.blendDst:'-',m.colorWrite,q.f,q.castShadow&&m.alphaTest>0&&!q.customDepthMaterial?m.id:''].join('|');if(DONE.has(k)){drop(q);return false}DONE.add(k);return true});
    if(N.length){made+=N.length;paint(r,scene,cam,target,N);if(!rest)await idle(g,4000);else{calm=Math.max(rest,calm);const w=await idle(g,4000,calm);calm=Math.min(700,w>12?calm+w:calm*.85)}N.forEach(keep)}else if(rest)await wait(16);else if(i%(n*8)===0)await wait(0)}
  if(made)sunAgain();return made}
// only these few triangles, but with the lights, the fog and the shadow maps of the real scene
function paint(r,scene,cam,target,N){const box=new THREE.Group(),C=scene.children,V=C.map(o=>o.visible),W=N.map(q=>q.material.visible),old=r.getRenderTarget(),bg=scene.background;box.children=N;for(const q of N){q.parent=box;q.material.visible=true}box.matrixAutoUpdate=false;for(const o of C)if(!o.isLight)o.visible=false;C.push(box);scene.background=null;
  try{const s=SUN.lights[0]?.shadow;if(s)s.needsUpdate=true;r.setRenderTarget(target);r.render(scene,cam)}catch(e){console.warn('kinds',e)}finally{sunDone();C.pop();C.forEach((o,i)=>{o.visible=V[i]});scene.background=bg;r.setRenderTarget(old);N.forEach((q,i)=>{q.parent=null;q.material.visible=W[i]})}}
