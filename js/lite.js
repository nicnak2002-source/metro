// Low-memory mode. Phones and tablets close a page that uses too much memory, which looks like the game resetting itself.
// level 0: full detail. 1: phones and tablets: sharp textures and full effects, sized to fit their memory. 2 and 3: after a ride was cut off.
import * as THREE from 'three';
// fresh names since v2.8: cut-offs before that came from a fault that is gone, so they no longer hold the detail down
const K='metro-run8',L='metro-lite4',get=k=>{try{return localStorage.getItem(k)}catch{return null}},set=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}};
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1&&/Mac|iPhone|iPad|Android/.test(navigator.userAgent);
export const pref=()=>({high:1,mid:1,low:1}[get('metro-q2')]?get('metro-q2'):'high'),setPref=q=>set('metro-q2',q);
// "Low" is the light version: simpler models and a shorter view, only ever used when somebody picks it
export const light=pref()==='low';
// a ride that never said goodbye was killed by the browser
// where it had got to, so that a cut-off can be explained
export const lastStage=get('metro-stage')||'';set('metro-stage',null);
const run=+get(K)||0,died=run>0&&Date.now()-run<9e5;set(K,null);
let lv=Math.max(light?2:touch||(navigator.deviceMemory||8)<=4?1:0,Math.min(3,+get(L)||0));if(died){set('metro-lite-was8',lv);lv=Math.min(3,lv+1);set(L,lv)}
export const lite=lv,crashed=died;
let riding=false;
export const mark=on=>{riding=on;set(K,on?Date.now():null)};
setInterval(()=>{if(riding&&!document.hidden)set(K,Date.now())},20000);
// the same for getting ready on the map, but a page that ends there may just have been closed: the next start only leaves the early work out, without a word and with all its detail
const E='metro-early';export const tired=+get(E)>Date.now()-9e5;set(E,null);let easy=false;export const hint=on=>{if(on!==easy){easy=on;set(E,on?Date.now():null)}};
addEventListener('pagehide',()=>{set(K,null);set(E,null)});document.addEventListener('visibilitychange',()=>{const v=document.hidden?null:Date.now();if(riding)set(K,v);if(easy)set(E,v)});
const born=Date.now();let said='';
export const stage=t=>{said=t;set('metro-stage',t+', '+Math.round((Date.now()-born)/1000)+' s after opening, detail '+(light?'low':'level '+lite))};stage('starting');
setInterval(()=>{if(riding&&!document.hidden)stage(said)},3000);
export const undo=()=>set(L,+get('metro-lite-was8')||null);
export const lower=()=>set(L,Math.min(3,lite+1)),clearLite=()=>set(L,null);
// after the graphics card has its copy, the one in ordinary memory can go
export const drop=t=>{t.onUpdate=()=>{t.onUpdate=null;const d=t.source.data;if(d&&d.data)d.data=null};return t};
const gone=function(){this.was=this.array.constructor;this.array=null};
export const slim=(g,ix=true,pos=true)=>{if(!g.boundingSphere)g.computeBoundingSphere();for(const q of[ix&&g.index,...Object.entries(g.attributes).filter(e=>pos||e[0]!=='position').map(e=>e[1])]){const a=q&&(q.isInterleavedBufferAttribute?q.data:q);if(a&&!a.isInstancedBufferAttribute&&!a.isInstancedInterleavedBuffer&&a.usage===THREE.StaticDrawUsage)a.onUpload(gone)}return g};
// Instanced and plain meshes need different shaders. When both share one material the renderer works its settings out again
// for every object on every frame, so instanced meshes get a twin that reads everything through to the original.
const twins=new WeakMap(),twinsC=new WeakMap();let tid=1e6;
const twin=(m,W=twins)=>{if(!m||Object.hasOwn(m,'twinOf'))return m;let t=W.get(m);if(!t){t=Object.create(m);Object.defineProperty(t,'id',{value:tid++});t.twinOf=m;W.set(m,t)}return t};
// and another for repeated things that each have a colour of their own
export const tinted=m=>twin(m,twinsC);
Object.defineProperty(THREE.InstancedMesh.prototype,'material',{configurable:true,get(){return this._mat},set(m){this._mat=Array.isArray(m)?m.map(q=>twin(q)):twin(m)}});
// Meshes that share one shape but have their own positions each keep their own link to it. Otherwise every one of them re-sends that link on every frame.
let gid=2e6;const GD=THREE.InstancedMesh.prototype.dispose;
Object.defineProperty(THREE.InstancedMesh.prototype,'geometry',{configurable:true,get(){return this._geo},set(g){const o=g&&Object.hasOwn(g,'geoOf')?g.geoOf:g;if(!o){this._geo=o;return}const M=this._gm??=new Map();let t=M.get(o);if(!t){t=Object.create(o);Object.defineProperty(t,'id',{value:gid++});t.geoOf=o;t._listeners=undefined;M.set(o,t)}this._geo=t}});
THREE.InstancedMesh.prototype.dispose=function(){GD.call(this);if(this.userData.shared&&this._gm)for(const t of this._gm.values()){t.attributes={};t.index=null;t.dispatchEvent({type:'dispose'})}return this};
if(lite){const cap=f=>/people_fabric/.test(f)?1e9:/train_signs/.test(f)?(lite>2?1024:2048):lite===1?(/world_imp_n/.test(f)?1024:/_[nr]\./.test(f)?512:2048):/people_|world_(imp|far)/.test(f)?(lite>2?512:1024):lite>2?256:512;
  const load=THREE.ImageLoader.prototype.load;THREE.ImageLoader.prototype.load=function(url,ok,pr,er){return load.call(this,url,im=>{const m=cap(url),k=Math.min(1,m/Math.max(im.width,im.height));if(k===1)return ok?.(im);const c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,0,0,c.width,c.height);im.src='data:,';ok?.(c)},pr,er)}}

// Phones and tablets get textures that stay compressed inside the graphics chip: about an eighth of the memory, and quicker to draw.
export const etc=lite>0&&typeof DecompressionStream!=='undefined'&&(()=>{try{const g=document.createElement('canvas').getContext('webgl2'),ok=!!g.getExtension('WEBGL_compressed_texture_etc');g.getExtension('WEBGL_lose_context')?.loseContext();return ok}catch{return false}})();
export function etcTex(file,{srgb,repeat,aniso=8}={}){const name=file.split('/').pop().split('.')[0],arr=/^(world_(wall|g)_|people_fabric)/.test(name),t=arr?new THREE.CompressedArrayTexture([],4,4,1,THREE.RGB_ETC2_Format):new THREE.CompressedTexture([],4,4,THREE.RGB_ETC2_Format);
  t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=aniso;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  t.kin=[];t.again=()=>etcTex(file,{srgb,repeat,aniso});t.ready=turn(async()=>{const r=await fetch(new URL('../etc/'+name+'.bin',import.meta.url));if(!r.ok)throw new Error(name+' '+r.status);let b=new Uint8Array(await r.arrayBuffer());/* some hosts unpack it on the way */if(b[0]===31&&b[1]===139)b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const n=new DataView(b.buffer).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(b.subarray(4,4+n))),q=h.a?16:8,L=(b.length-4-n)/q,o=new Uint8Array(L*q);for(let c=0;c<q;c++){let p=4+n+c*L;for(let i=c;i<o.length;i+=q)o[i]=b[p++]}
    let at=0,m=h.m.map(([width,height,l])=>({width,height,data:o.subarray(at,at+=l)}));const sk=Math.min(lite-1,m.length-3);if(sk>0)m=m.slice(sk);
    t.format=h.a?THREE.RGBA_ETC2_EAC_Format:THREE.RGB_ETC2_Format;t.mipmaps=m;t.image=arr?{width:m[0].width,height:m[0].height,depth:h.n}:{width:m[0].width,height:m[0].height};
    t.needsUpdate=true;await gpu.up;for(const x of t.kin){x.format=t.format;x.mipmaps=m;x.version++}for(const x of[t,...t.kin])gpu.init(x);t.sent=true;
    // the graphics chip now holds a copy for every user of these pixels
    for(const x of m)x.data=null;return t}).catch(e=>{console.warn('texture',name,e);return t});return t}
// three at a time, and straight on to the graphics chip, so they never pile up in memory
let up;export const gpu={init:null,up:new Promise(r=>up=r),start(f){this.init=f;up();setInterval(()=>this.step(),40)},
  // plain images wait in line and go to the graphics chip one by one while loading, not in the middle of a ride
  line:[],later(t){this.line.push(t)},step(){const t=this.line.shift();if(t&&t.image)try{this.init(t)}catch{}},async flush(){let n=0;while(this.line.length){this.step();if(++n%4===0)await new Promise(r=>setTimeout(r))}}};let busy=0;const wait=[];const turn=async f=>{if(busy>2)await new Promise(r=>wait.push(r));busy++;try{return await f()}finally{busy--;wait.shift()?.()}};
// a second texture over the same pixels, with its own repeat
export const etcClone=t=>{if(t.sent)return t.again();const x=t.clone();x.version=0;/* not to be sent before its pixels are here: that would make every frame fail */t.kin.push(x);x.ready=t.ready.then(()=>x);return x};
// a page that dies while it is still loading counts as cut off too
mark(true);
