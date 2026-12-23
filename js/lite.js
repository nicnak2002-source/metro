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
// Hands the memory of a big list back straight away. Left to the browser's next clean-up, several hundred megabytes of leftovers pile up first.
export const free=a=>{try{const b=a&&(a.buffer||a);if(b?.byteLength&&b.transfer)b.transfer(0)}catch{}};
// A packed file, unpacked piece by piece, so that there are never two full copies of it. take(piece, how far, how much in all); a piece is gone afterwards.
export async function unpack(url,take){const r=await fetch(url);if(!r.ok)throw new Error(String(url).split('/').pop()+' '+r.status);const z=new Uint8Array(await r.arrayBuffer());
  /* some hosts unpack it on the way */if(z[0]!==31||z[1]!==139){take(z,0,z.length);free(z);return}
  const n=new DataView(z.buffer).getUint32(z.length-4,true),d=new DecompressionStream('gzip'),w=d.writable.getWriter(),q=d.readable.getReader(),fed=(async()=>{for(let i=0;i<z.length;i+=131072)await w.write(z.subarray(i,i+131072));await w.close()})();fed.catch(()=>{});
  let at=0;for(;;){const{done,value}=await q.read();if(done)break;take(value,at,n);at+=value.length;free(value)}await fed;free(z);if(at!==n)throw new Error(String(url).split('/').pop()+' is not complete')}
// the same into one list
export async function whole(url){let o;await unpack(url,(p,at,n)=>{o??=new Uint8Array(n);o.set(p,at)});return o}
// after the graphics card has its copy, the one in ordinary memory can go
export const drop=t=>{t.onUpdate=()=>{t.onUpdate=null;const d=t.source.data;if(d&&d.data){free(d.data);d.data=null}};return t};
// The same for a picture that is painted once and never again: a sign, a poster. An empty canvas gives its memory back at once.
export const still=t=>{if(lite)t.onUpdate=()=>{t.onUpdate=null;const c=t.source.data;if(c?.getContext)c.width=c.height=0};return t};
// a list goes when the last of those that share its memory has been sent. own(): this one belongs to a single shape
const users=new WeakMap();export const own=a=>{users.set(a.buffer,1)};const gone=function(){const a=this.array,b=a.buffer,n=users.get(b)-1;this.was=a.constructor;this.array=null;users.set(b,n);if(n===0)free(b)};
export const slim=(g,ix=true,pos=true)=>{if(!g.boundingSphere)g.computeBoundingSphere();for(const q of[ix&&g.index,...Object.entries(g.attributes).filter(e=>pos||e[0]!=='position').map(e=>e[1])]){const a=q&&(q.isInterleavedBufferAttribute?q.data:q);if(a&&!a.isInstancedBufferAttribute&&!a.isInstancedInterleavedBuffer&&a.usage===THREE.StaticDrawUsage&&a.array&&a.onUploadCallback!==gone){const b=a.array.buffer;users.set(b,(users.get(b)||0)+1);a.onUpload(gone)}}return g};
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
  t.kin=[];t.again=()=>etcTex(file,{srgb,repeat,aniso});t.ready=turn(async()=>{let h,q,L,o,H=new Uint8Array(4),m0=0,k=0;
    await unpack(new URL('../etc/'+name+'.bin',import.meta.url),(p,_,all)=>{let i=0;
      // first the length of the header, then the header
      while(!o){const e=Math.min(H.length-m0,p.length-i);H.set(p.subarray(i,i+e),m0);m0+=e;i+=e;if(m0<H.length)return;if(m0===4){const x=new Uint8Array(4+new DataView(H.buffer).getUint32(0,true));x.set(H);H=x}else{h=JSON.parse(new TextDecoder().decode(H.subarray(4)));q=h.a?16:8;L=(all-H.length)/q;o=new Uint8Array(L*q)}}
      // then byte 0 of every block, byte 1 of every block and so on: each goes straight to its place
      while(i<p.length){const c=k/L|0,b=k-c*L,e=Math.min(L-b,p.length-i),z=i+e;for(let j=b*q+c;i<z;i++,j+=q)o[j]=p[i];k+=e}});
    let at=0,m=h.m.map(([width,height,l])=>({width,height,data:o.subarray(at,at+=l)}));const sk=Math.min(lite-1,m.length-3);if(sk>0)m=m.slice(sk);
    t.format=h.a?THREE.RGBA_ETC2_EAC_Format:THREE.RGB_ETC2_Format;t.mipmaps=m;t.image=arr?{width:m[0].width,height:m[0].height,depth:h.n}:{width:m[0].width,height:m[0].height};
    t.needsUpdate=true;await gpu.up;for(const x of t.kin){x.format=t.format;x.mipmaps=m;x.version++}for(const x of[t,...t.kin])gpu.init(x);t.sent=true;
    // the graphics chip now holds a copy for every user of these pixels
    for(const x of m)x.data=null;free(o);return t}).catch(e=>{console.warn('texture',name,e);return t});return t}
// three at a time, and straight on to the graphics chip, so they never pile up in memory
let up;export const gpu={init:null,up:new Promise(r=>up=r),start(f){this.init=f;up();setInterval(()=>this.step(),40)},
  // plain images wait in line and go to the graphics chip one by one while loading, not in the middle of a ride
  line:[],later(t){this.line.push(t)},step(){const t=this.line.shift();if(t&&t.image)try{this.init(t)}catch{}},async flush(){let n=0;while(this.line.length){this.step();if(++n%4===0)await new Promise(r=>setTimeout(r))}}};let busy=0;const wait=[];const turn=async f=>{if(busy>2)await new Promise(r=>wait.push(r));busy++;try{return await f()}finally{busy--;wait.shift()?.()}};
// a second texture over the same pixels, with its own repeat
export const etcClone=t=>{if(t.sent)return t.again();const x=t.clone();x.version=0;/* not to be sent before its pixels are here: that would make every frame fail */t.kin.push(x);x.ready=t.ready.then(()=>x);return x};
// a page that dies while it is still loading counts as cut off too
mark(true);
