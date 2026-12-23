// Stadler Class 555 five-car unit. Geometry and baked light come from data/train.bin (tools/train_bake.py);
// this file unpacks it, owns the materials and moves the cars, doors, wheels, pantograph and driver's handle.
// Local frame per car: +x right, +y up from rail head, -z towards the front of the car.
import * as THREE from 'three';
import {slim,lite,light,etc,etcClone} from './lite.js';
import {canvas,ctex} from './geo.js';
import {pbr,glow,register,U,texture} from './materials.js';
import {buildPeople,peoplePair,alignGrips} from './people.js';import {lampLit} from './stations_kit.js';
import {refine,attach,attachMany,seen,VIEW} from './cells.js';
export const CARS=[12.7,11.5,11.5,11.5,12.7],LEN=59.9,FLOOR=.96,DOOR_W=1.4,SEAT_Y=.445;
export const mat={};
// ---- packed meshes: 16-bit positions, octahedral normals and baked colour planes, all delta coded and gzipped ----
const PACK=await(async()=>{
  const r=await fetch(new URL(light?'../data/train_lite.bin':'../data/train.bin',import.meta.url));if(!r.ok)throw new Error('train.bin '+r.status);
  const b=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),n=new Uint32Array(b,0,1)[0];
  return{h:JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),b,o:4+n}})();
function geom(g){
  const{b,o}=PACK,n=g.n,q=new Uint16Array(b,o+g.p,n*3),P=new Float32Array(n*3);
  for(let c=0;c<3;c++){let v=0;const k=g.sc[c]/65535,l=g.lo[c];for(let i=0;i<n;i++){v=(v+q[c*n+i])&65535;P[i*3+c]=l+v*k}}
  const oc=new Int16Array(b,o+g.o,n*2),N=new Int16Array(n*4);{let x=0,y=0;for(let i=0;i<n;i++){x+=oc[i];y+=oc[n+i];let a=x/2047,c=y/2047,z=1-Math.abs(a)-Math.abs(c);if(z<0){const t=a;a=(1-Math.abs(c))*(t>=0?1:-1);c=(1-Math.abs(t))*(c>=0?1:-1)}const l=32767/Math.hypot(a,c,z);N[i*4]=a*l;N[i*4+1]=c*l;N[i*4+2]=z*l}}
  const cp=new Uint8Array(b,o+g.c,n*8),C=new Uint8Array(n*4),B=new Uint8Array(n*4);for(let c=0;c<8;c++){let v=0;const A=c<4?C:B,k=c&3;for(let i=0;i<n;i++){v=(v+cp[c*n+i])&255;A[i*4+k]=v}}
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(N,4,true));G.setAttribute('tc',new THREE.BufferAttribute(C,4,true));G.setAttribute('tb',new THREE.BufferAttribute(B,4,true));
  if(g.u!=null){const u=new Uint16Array(b,o+g.u,n*2),V=new Float32Array(n*2);for(let c=0;c<2;c++){let v=0;for(let i=0;i<n;i++){v=(v+u[c*n+i])&65535;V[i*2+c]=g.ul[c]+v*g.us[c]/65535}}G.setAttribute('uv',new THREE.BufferAttribute(V,2))}
  const big=n>65535,c=new(big?Uint32Array:Uint16Array)(b,o+g.i,g.t*3),I=new(big?Uint32Array:Uint16Array)(g.t*3+(g.sn||0));let hw=0;for(let i=0;i<c.length;i++){const v=hw-c[i];I[i]=v;if(v===hw)hw++}
  if(g.sn){const e=new Int32Array(b,o+g.s,g.sn);let v=0;for(let i=0;i<g.sn;i++){v+=e[i];I[g.t*3+i]=v}G.setDrawRange(0,g.t*3);G.userData.sh=[g.t*3,g.sn]}
  G.setIndex(new THREE.BufferAttribute(I,1));return slim(G)}
const memo={};const part=name=>{if(!memo[name]){memo[name]=Object.entries(PACK.h.g[name].m).map(([m,g])=>[m,geom(g)]);}return memo[name]};
// the packed file can go once the first train has been put together
export const unpacked=()=>{PACK.b=null};
// simpler versions of the larger parts: how finely each is divided so that only what is in the picture is drawn
const CUT={iu:{max:2500,min:.4},paint:{max:3500,min:1},xu:{max:3500,min:1}},BIG=900,many=g=>{if(g.index.count>BIG||g.userData.wait){refine(g,{max:1e9,errs:[0,.0015,.003,.006,.012,.025,.05,.1]});return true}return false};
// ---- shading: albedo, roughness and metalness per vertex, baked lamp light (r) and sky openness (g) ----
export const T={led:{value:1},day:{value:new THREE.Color(1,1,1)},night:U.night,wet:U.wet,grime:{value:null}};
const HEAD=`varying vec4 vTC,vTB;varying vec3 vP,vPN;`;
const BOX=`uniform mat4 modelMatrix;
vec3 getIBLIrradiance(const in vec3 n){vec3 w=inverseTransformDirection(n,viewMatrix);return PI*textureCubeUV(envMap,envMapRotation*w,1.).rgb*envMapIntensity;}
vec3 getIBLRadiance(const in vec3 v,const in vec3 n,const in float r){vec3 q=normalize(mix(reflect(-v,n),n,r*r));q=inverseTransformDirection(q,viewMatrix);q=vec3(dot(modelMatrix[0].xyz,q),dot(modelMatrix[1].xyz,q),dot(modelMatrix[2].xyz,q));
 vec3 c=vP-vec3(0.,2.05,0.),h=vec3(1.3,1.09,6.9),t=(sign(q)*h-c)/(q+vec3(1e-5));float k=max(.02,min(t.x,min(t.y,t.z)));q=normalize(c+q*k);return textureCubeUV(envMap,envMapRotation*q,r).rgb*envMapIntensity;}`;
function shade(m,kind,o={}){
  m.vertexColors=false;const S=!o.livery&&!o.glass&&kind==='ext',fam=o.livery?'P':o.glass?'G':o.wear?'W':S?'S':'',uK={value:new THREE.Vector4(o.cab?1:0,o.dirt?o.dirtK??.62:0,o.dirt>1?1:0,o.lit?1:0)},uGa={value:o.glass||0},uGl={value:new THREE.Color(o.tint||'#0a1210')};
  m.onBeforeCompile=s=>{s.uniforms.uK=uK;
    s.uniforms.uLed=T.led;s.uniforms.uDay=T.day;s.uniforms.uGr=T.grime;s.uniforms.uNight=T.night;s.uniforms.uWet=T.wet;
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nattribute vec4 tc,tb;${HEAD}`).replace('#include <begin_vertex>',`#include <begin_vertex>
      vTC=tc;vTB=tb;vP=position;vPN=normal;
      #ifdef USE_INSTANCING
      vP=(instanceMatrix*vec4(position,1.)).xyz;
      #endif`);
    let f=s.fragmentShader.replace('#include <common>',`#include <common>\n${HEAD}uniform float uLed,uNight,uWet;uniform vec3 uDay;uniform sampler2D uGr;uniform vec4 uK;float tRough,tCoat;
      vec3 lin(vec3 c){return pow(c,vec3(2.2));}float st(float d){float w=fwidth(d)*.75+1e-6;return smoothstep(-w,w,d);}`);
    f=f.replace('#include <color_fragment>',`vec4 kc=vTC;tCoat=step(vTC.a,.5);`+(o.livery?`
      if(vTB.b>.5){vec3 G=lin(vec3(.735,.752,.765)),K=vec3(.0035),Y=vec3(.92,.555,.010);float y=vP.y,z=vP.z;vec3 c=mix(lin(vec3(.17,.18,.19)),Y,st(y-.62));c=mix(c,G,st(y-.655));
        if(uK.x>.5){float e=z-(-2.6+(y-.28)*1.077);c=mix(c,K,st(.47-e)*st(e-.27)*st(y-.655));c=mix(c,Y,st(-e)*st(y-.62));}
        c=mix(c,K,st(y-1.585));c=mix(c,Y,st(y-2.805));float top=uK.x>.5?mix(3.115,3.30,smoothstep(-3.6,-5.1,z)):3.115;
        c=mix(c,lin(vec3(.53,.55,.57)),st(y-top));kc.rgb=pow(c,vec3(1./2.2));}`:'')+`
      diffuseColor.rgb*=pow(kc.rgb,vec3(2.2));tRough=vTC.a;`+(o.livery||S?`
      if(uK.y>0.){vec2 q=abs(vPN.y)>.7?vP.xz*.35:vec2(vP.z+vP.x*sign(vP.z),vP.y)*vec2(.45,.3);float n=texture2D(uGr,q).r,n2=texture2D(uGr,vec2(vP.z*1.9+vP.x*.7,vP.y*.11)).g,lo=smoothstep(1.25,.35,vP.y),ro=smoothstep(3.2,3.42,vP.y);
       float d=lo*(.16+.5*n*n)+.10*n2*n2*smoothstep(1.7,.6,vP.y)+ro*(.18+.35*n)+.035*n;d=mix(d,.30+.45*n+.2*lo,uK.z);d*=1.-.4*uWet;
       diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.105,.078,.055),vec3(.055,.052,.05),ro),clamp(d*uK.y,0.,.85));tRough=mix(tRough,.85,clamp(d*1.1,0.,.8));tCoat*=1.-clamp(d*1.1,0.,.85);}`:''));
    if(!m.roughnessMap)f=f.replace('#include <roughnessmap_fragment>','float roughnessFactor=roughness*tRough;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vTB.a;');
    f=f.replace('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_begin>').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=tCoat;\n#endif');
    if(o.livery)f=f.replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
      {vec2 q=(abs(vPN.y)>.7?vP.xz:vec2(vP.z+vP.x*sign(vP.z),vP.y))*2.6;vec2 e=(texture2D(uGr,q).rg-.5)*.010+(texture2D(uGr,q*.05).rg-.5)*.007;clearcoatNormal=normalize(clearcoatNormal+vec3(e,0.));normal=normalize(normal+vec3(e*.5,0.));}`);
    if(o.wear)f=f.replace('float roughnessFactor=roughness*tRough;',`float roughnessFactor;{vec2 q=abs(vPN.y)>.6?vP.xz:abs(vPN.z)>.6?vP.xy:vP.zy;float n=texture2D(uGr,q*.8).r,m=texture2D(uGr,q*3.1).g;roughnessFactor=clamp(tRough*(.78+.38*n+.10*m),.04,1.);diffuseColor.rgb*=.95+.08*n;float hd=step(vTB.a,.3)*step(.3,dot(kc.rgb,vec3(.33)));float sc=smoothstep(.70,.92,texture2D(uGr,vec2(q.x*2.3,q.y*.35)+.37).g)*smoothstep(1.9,1.0,vP.y)+smoothstep(.74,.95,texture2D(uGr,q*vec2(.22,9.)+.6).r)*.10;diffuseColor.rgb*=1.-hd*.26*sc-hd*.10*smoothstep(1.25,.98,vP.y);roughnessFactor=min(1.,roughnessFactor+hd*.18*sc);}`);
    if(kind==='int')f=f.replace('#include <envmap_physical_pars_fragment>',`#ifdef USE_ENVMAP\n${BOX}\n#endif`).replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
      {vec3 L=uLed*(vTB.r*vTB.r*4.5+.07)*vec3(1.,.955,.89)+uDay*vTB.g*vTB.g*1.5;
      #if defined(USE_ENVMAP)&&defined(STANDARD)
      iblIrradiance=PI*L;irradiance*=vTB.g*vTB.g;radiance*=clamp(dot(L,vec3(.8))+.12,0.,1.15);
      #ifdef USE_CLEARCOAT
      clearcoatRadiance*=clamp(dot(L,vec3(.8))+.12,0.,1.15);
      #endif
      #endif
      }`);
    else f=f.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
      {float a=vTB.g*vTB.g;irradiance*=a;float sa=clamp(a*2.2-.05,0.,1.);
      #if defined(USE_ENVMAP)&&defined(STANDARD)
      iblIrradiance*=a;radiance*=sa;
      #ifdef USE_CLEARCOAT
      clearcoatRadiance*=sa;
      #endif
      #endif
      }`);
    if(o.glass)f=f.replace('#include <opaque_fragment>',`{float c=saturate(dot(normal,geometryViewDir));float F=.06+.94*pow(1.-c,5.);vec3 sp=radianceG*F+reflectedLight.directSpecular*2.;float a=clamp(uGa/max(.35,c)*.6+F*.9,0.,1.);gl_FragColor=vec4(sp+uGl*a*(1.-F),a);}`).replace('#include <premultiplied_alpha_fragment>','').replace('#include <common>','#include <common>\nvec3 radianceG;uniform vec3 uGl;uniform float uGa;').replace('#include <lights_fragment_end>','radianceG=radiance;\n#include <lights_fragment_end>');
    if(S)f=f.replace('#include <opaque_fragment>',`if(uK.w>0.){float w=smoothstep(1.7,1.9,vP.y)*smoothstep(2.7,2.5,vP.y);outgoingLight+=vec3(1.,.9,.74)*w*uNight*.55;}\n#include <opaque_fragment>`);
    if(o.glass){s.uniforms.uGl=uGl;s.uniforms.uGa=uGa}
    s.fragmentShader=f};
  m.customProgramCacheKey=()=>'tr5'+kind+fam;m.userData.kind=kind;return register(m,kind)}
const std=o=>new THREE.MeshStandardMaterial({color:'#fff',roughness:1,metalness:1,...o});
const pane=(kind,a,tint,ord)=>{const m=shade(std({roughness:1,transparent:true,depthWrite:false,premultipliedAlpha:true}),kind,{glass:a,tint});m.userData.order=ord;m.userData.noCast=true;return m};
function tex(f,srgb){if(etc)return etcClone(texture(f,srgb));const t=texture(f,srgb).clone();t.wrapS=t.wrapT=THREE.RepeatWrapping;const s=texture(f,srgb);const w=()=>s.image?(t.image=s.image,t.needsUpdate=true):setTimeout(w,30);w();return t}
function grimeTex(){const n=256,a=new Uint8Array(n*n*4);let r=7;const R=()=>(r=(r*16807)%2147483647)/2147483647;const oct=[8,16,32,64,128].map(k=>({k,v:Float32Array.from({length:k*k*2},R)}));
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)for(let c=0;c<2;c++){let s=0,w=0,A=1;for(const{k,v}of oct){const fx=x/n*k,fy=y/n*k,x0=fx|0,y0=fy|0,u=fx-x0,t=fy-y0,g=(i,j)=>v[((j%k)*k+i%k)*2+c],a1=u*u*(3-2*u),b1=t*t*(3-2*t);s+=A*((g(x0,y0)*(1-a1)+g(x0+1,y0)*a1)*(1-b1)+(g(x0,y0+1)*(1-a1)+g(x0+1,y0+1)*a1)*b1);w+=A;A*=.62}a[(y*n+x)*4+c]=Math.max(0,Math.min(1,(s/w-.5)*2.4+.5))*255;a[(y*n+x)*4+3]=255}
  const t=new THREE.DataTexture(a,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
function initMats(){
  T.grime.value=grimeTex();
  const phys=o=>new THREE.MeshPhysicalMaterial({color:'#fff',roughness:1,metalness:1,clearcoat:1,clearcoatRoughness:.05,...o});
  const paint=cab=>{const m=phys();return shade(m,'ext',{livery:1,dirt:1,cab:cab?1:0})};
  Object.assign(mat,{paintC:paint(true),paint:paint(false),xu:shade(std(),'ext',{dirt:1,dirtK:.7}),bog:shade(std(),'ext',{dirt:2,dirtK:.8}),iu:shade(std(),'int',{wear:1}),
    glass:pane('ext',.34,'#0b100f',6),gws:pane('ext',.14,'#0a0f0f',7),glassL:pane('ext',.04,'#0c0f10',7),glassI:pane('int',.30,'#070b0a',5),gwsI:pane('int',.05,'#070b0a',5),glassS:pane('int',.05,'#16231f',4),
    glassX:shade(std({}),'ext',{lit:1}),blind:null,
    strip:glow('#fff3e4',3.2),btn:glow('#35ff8a',1.5),btnO:glow('#ff8a1c',1.2),btnR:glow('#ff2a18',1.4),head:glow('#f4f8ff',9),head2:glow('#f4f8ff',5),drl:glow('#ffffff',3),tail:glow('#ff1408',4),
  });
  mat.lampOff=shade(std(),'ext');mat.blind=new THREE.MeshStandardMaterial({color:'#101214',roughness:.9,transparent:true,opacity:.86,side:THREE.DoubleSide});mat.blind.userData.noCast=true;register(mat.blind,'int');
  const fl=pbr('floor',1,{ns:.5,roughness:.9},'int');mat.floor=shade(fl,'int');
  mat.moq=shade(std({map:tex('train_moq_c.webp',true),normalMap:tex('train_moq_n.webp'),metalness:0}),'int');mat.moq.normalScale.set(.7,.7);
  mat.sign=shade(std({map:tex('train_signs.webp',true),roughness:.9}),'int');
  const ad=canvas(1024,1536,g=>{const A=[['#0b4f6c','#fff','Coast & back','Whitley Bay in 35 minutes'],['#ffc700','#14161a','Pop card','Tap in. Tap out. Pay less.'],['#7a1f3d','#fff','Mind the step','It moves out to meet the platform'],['#1f5b3a','#fff','Quiet, please','Keep the noise down'],['#e8e3d6','#17303f','Night class','Learn something new this winter'],['#23303f','#ffc700','Lost something?','Ask at any staffed station']];A.forEach(([c,k,a,b],i)=>{const y=(5-i)*256;g.fillStyle=c;g.fillRect(0,y,1024,256);g.globalAlpha=.14;g.fillStyle=k;for(let j=0;j<3;j++){g.beginPath();g.arc(880-j*40,y+128+j*30,150-j*38,0,7);g.fill()}g.globalAlpha=1;g.font='700 104px Rokkitt, serif';g.fillText(a,48,y+122);g.font='500 46px Barlow, sans-serif';g.fillText(b,52,y+196)})});
  mat.ads=shade(std({map:ctex(ad),metalness:0}),'int');
}
// ---- live displays ----
function displays(){
  const mk=(w,h,k=1.3)=>{const c=canvas(w,h,g=>{g.fillStyle='#000';g.fillRect(0,0,w,h)}),t=ctex(c),m=new THREE.MeshBasicMaterial({map:t});m.color.setScalar(k);m.userData.noCast=true;return{c,g:c.getContext('2d'),t,m}};
  return{info:mk(1024,182),route:mk(2048,176,.8),hmi:mk(640,400),hmi2:mk(640,400),cctv:mk(640,400),destF:mk(1152,120,2.4),destR:mk(1152,120,2.4)}}
export let D=null;let TPL=null;
// shadows are drawn from a coarse index list over the same points
const coarse=o=>{const s=o.geometry.userData.sh;if(!s)return o;const g=o.geometry,n=s[0];o.onBeforeShadow=()=>g.setDrawRange(s[0],s[1]);o.onAfterShadow=()=>g.setDrawRange(0,n);return o};
const NOSHADOW=new Set(['sign','ads','floor','strip']),INT=new Set(['iu','floor','moq','sign','ads','route','info','hmi','hmi2','cctv','strip','glassI','glassS','gwsI','blind','btn','btnR']);
function meshes(name,pick,end,out){const G=new THREE.Group();for(const[k,g]of part(name)){if(!pick(k))continue;
    let m=k==='paint'?(name.startsWith('cab')?mat.paintC:mat.paint):k==='dest'?(end==='rear'?D.destR.m:D.destF.m):D[k]?D[k].m:mat[k];
    if(end==='rear'&&(k==='head'||k==='head2'||k==='drl'))m=mat.lampOff;if(end==='front'&&k==='tail')m=mat.lampOff;
    if(name.endsWith('0')&&(k==='glass'||k==='gws'))m=mat.glassX;
    const o=new THREE.Mesh(g,m);o.castShadow=!m.transparent&&!m.userData.noCast&&!NOSHADOW.has(k)&&!(light&&INT.has(k));o.receiveShadow=true;o.matrixAutoUpdate=false;o.userData.shared=true;if(m.userData.order&&m.transparent)o.renderOrder=m.userData.order;
    if(!m.transparent&&(g.userData.wait||g.index.count>BIG*3)){refine(g,CUT[k]||{max:4000,min:1});g.userData.sh=null;attach(o,out||1);if(INT.has(k))o.userData.sf=2}else coarse(o);G.add(o)}return G}
function init(){initMats();D=displays();TPL={}}
const lodSet=(L,o,d)=>{L.addLevel(o,d,.06)},d0=c=>c.doors[0];
export class Train{
  constructor(full=true){
    if(!TPL)init();this.full=full;this.group=new THREE.Group();this.group.name='train';this.cars=[];this.doorT=[0,0];this.dist=0;this.spin=0;
    const near=full?1:.5;
    [['cab','front'],['mid'],['panto'],['mid'],['cab','rear']].forEach(([k,end],i)=>{
      const c=new THREE.Group();c.matrixAutoUpdate=false;this.group.add(c);const h=PACK.h.g[k+2],cab=k==='cab';
      const X=new THREE.LOD(),I=new THREE.LOD(),ex=q=>!INT.has(q)||q==='btn',it=q=>INT.has(q)&&q!=='btn';
      lodSet(X,meshes(k+2,ex,end,full?1:1.6),0);lodSet(X,meshes(k+0,()=>true,end),full?120:75);
      lodSet(I,meshes(k+2,it,end,full?1:2.5),0);lodSet(I,new THREE.Group(),full?120:75);
      X.matrixAutoUpdate=I.matrixAutoUpdate=false;c.add(X,I);
      const car={g:c,len:CARS[i],flip:i===4,i,src:{seats:h.seats.map(([x,z,s])=>({x,z,s})),stand:h.stand},doors:cab?[3.5]:[-2.9,2.9]};this.cars.push(car);
      // door leaves: one symmetrical leaf, turned round for the left-hand side
      car.ps=[];for(const d of car.doors)for(const s of[1,-1])for(const e of[1,-1])car.ps.push({d,s,e});car.leaf=[];car.step=[];
      const dl=new THREE.LOD();dl.matrixAutoUpdate=false;const lb=cab?[0,1.95,d0(car),2.7]:[0,1.95,0,5];for(const[q,ds]of[[2,0],[0,full?120:75]]){const g=new THREE.Group();for(const[n,geo]of part('leaf'+q)){const m=n==='xu'?mat.paint:q===0&&n==='glass'?mat.glassX:mat[n];if(q===0&&n==='iu')continue;const im=new THREE.InstancedMesh(geo,m,car.ps.length);im.castShadow=!m.transparent&&n!=='iu';im.receiveShadow=true;im.boundingSphere=new THREE.Sphere(new THREE.Vector3(lb[0],lb[1],lb[2]),lb[3]);im.userData.shared=true;if(!m.transparent&&many(geo))attachMany(im,{fine:full?1:1.6});if(m.userData.order&&m.transparent)im.renderOrder=m.userData.order;g.add(im);car.leaf.push(im)}lodSet(dl,g,ds)}c.add(dl);
      const sg=part('step')[0][1],sm=new THREE.InstancedMesh(sg,mat.xu,car.doors.length*2);sm.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.9,cab?3.5:0),cab?1.9:3.9);sm.receiveShadow=true;sm.userData.shared=true;if(many(sg))attachMany(sm,{fine:full?1:1.6});c.add(sm);car.step=sm;
      if(k==='panto'){const P=new THREE.Group();P.position.set(0,3.62,1.35);const mk=n=>{const G=new THREE.Group();for(const[,g]of part(n)){const m=new THREE.Mesh(g,mat.xu);m.castShadow=true;m.userData.shared=true;G.add(m)}P.add(G);return G};car.panto={P,lo:mk('p_lo'),hi:mk('p_hi'),hd:mk('p_hd')};c.add(P)}
      if(end==='front'&&full){const l=PACK.h.g.lever;const m=new THREE.Mesh(part('lever')[0][1],mat.iu);m.position.set(...l.at);m.userData.shared=true;c.add(m);this.lever=m}
    });
    this.ends=[0];CARS.reduce((a,l)=>{this.ends.push(a+l);return a+l},0);this.tmp=[{},{}];this.centre=new THREE.Vector3();
    // bogies: one under each cab, four shared between cars; wheelsets turn with the distance run
    this.bogieS=[2.95,CARS[0],CARS[0]+11.5,CARS[0]+23,CARS[0]+34.5,LEN-2.95];this.bog=[];this.wh=[];this.run=new THREE.LOD();
    for(const[q,d]of[[2,0]]){const g=new THREE.Group();for(const[n,cnt,arr]of[['bogie'+q,6,this.bog],['wheel'+q,12,this.wh]])for(const[k,geo]of part(n)){const im=new THREE.InstancedMesh(geo,mat.bog,cnt);im.castShadow=!light;im.receiveShadow=true;im.frustumCulled=false;im.userData.shared=true;g.add(im);im.onBeforeRender=()=>{im.count=this.vis*cnt/6};if(many(geo))attachMany(im,{near:()=>this.nr,fine:full?1:1.6});const b=im.onBeforeShadow;im.onBeforeShadow=function(...q){b?.apply(this,q);im.count=cnt};arr.push(im)}lodSet(this.run,g,d)}
    lodSet(this.run,new THREE.Group(),lite?110:260);this.group.add(this.run);
    this.setDoors(0,0,true);this.setPanto(4.6);
  }
  setPanto(h){const p=this.cars[2].panto,y=Math.max(.35,h-3.62),l1=1.35,l2=1.5;const a=Math.asin(Math.min(.95,y*.5/l1)),b=Math.asin(Math.min(.95,(y-l1*Math.sin(a))/l2));p.lo.rotation.x=a;p.hi.position.set(0,l1*Math.sin(a),-l1*Math.cos(a));p.hi.rotation.x=-b;p.hd.position.set(0,y,-l1*Math.cos(a)+l2*Math.cos(b))}
  // open fraction for each side: [right,left] relative to the direction of travel
  setDoors(r,l,force){if(!force&&r===this.doorT[0]&&l===this.doorT[1])return;this.doorT=[r,l];const M=new THREE.Matrix4();
    for(const c of this.cars){const f=s=>(s>0)!==c.flip?r:l;c.ps.forEach((p,j)=>{const t=f(p.s),out=Math.min(1,t/.18)*.065,sl=Math.max(0,(t-.12)/.88),e=sl*sl*(3-2*sl)*.69,z=p.e>0?p.d+e:p.d-.7-e;if(p.s>0)M.makeTranslation(out,0,z);else M.makeRotationY(Math.PI).setPosition(-out,0,z+.7);for(const im of c.leaf)im.setMatrixAt(j,M)});for(const im of c.leaf)im.instanceMatrix.needsUpdate=true;
      let j=0;for(const d of c.doors)for(const s of[1,-1]){const x=(1.318+Math.min(1,f(s)/.16)*.125)*s;if(s>0)M.makeTranslation(x,0,d);else M.makeRotationY(Math.PI).setPosition(x,0,d);c.step.setMatrixAt(j++,M)}c.step.instanceMatrix.needsUpdate=true}}
  // place along a path; s is the front of the train
  place(path,s,dir=1,roll=0){
    const[a,b]=this.tmp;const set=(m,x,y,z,fx,fy,fz,rl)=>{ // forward f
      const l=Math.hypot(fx,fy,fz);fx/=l;fy/=l;fz/=l;let rx=-fz,rz=fx;const h=Math.hypot(rx,rz);rx/=h;rz/=h;const ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy;const c=Math.cos(rl),sn=Math.sin(rl);
      m.set(rx*c+ux*sn,ux*c-rx*sn,-fx,x, uy*sn,uy*c,-fy,y, rz*c+uz*sn,uz*c-rz*sn,-fz,z, 0,0,0,1)};
    this.cars.forEach((c,i)=>{const s0=s-this.ends[i],s1=s-this.ends[i+1];path.at(i===0?s0-2.95:s0,a);path.at(i===4?s1+2.95:s1,b);let fx=a.x-b.x,fy=a.y-b.y,fz=a.z-b.z;const L=Math.hypot(fx,fy,fz);fx/=L;fy/=L;fz/=L;
      const ex=i===0?a.x+fx*2.95:a.x,ey=i===0?a.y+fy*2.95:a.y,ez=i===0?a.z+fz*2.95:a.z;const cx=ex-fx*c.len/2,cy=ey-fy*c.len/2,cz=ez-fz*c.len/2;
      const k=path.curve(s-(this.ends[i]+this.ends[i+1])/2),rl=roll*(.8+.2*Math.sin(i*2.1))+Math.max(-.05,Math.min(.05,-k*3.5));
      if(c.flip)set(c.g.matrix,cx,cy,cz,-fx,-fy,-fz,-rl);else set(c.g.matrix,cx,cy,cz,fx,fy,fz,rl);c.g.matrixWorldNeedsUpdate=true;if(i===2)this.centre.set(cx,cy,cz)});
    const M=PM,W=PW;if(this.ls!=null)this.spin=(this.spin+(s-this.ls)/.36)%(Math.PI*2);this.ls=s;W.makeRotationX(-this.spin);W.setPosition(0,.36,0);
    // instance matrices are kept relative to the train's centre so the detail switch measures distance properly
    const o=this.centre;this.run.position.copy(o);
    let nr=1e9;const L=this.bogieS.map(bs=>{path.at(s-bs,a);const v=seen(a.x,a.y,a.z,3.2);if(v)nr=Math.min(nr,Math.hypot(a.x-VIEW.x,a.y-VIEW.y,a.z-VIEW.z)-1.6);return[bs,v?0:1]}).sort((p,q)=>p[1]-q[1]);this.vis=L.filter(q=>!q[1]).length;this.nr=nr;
    L.forEach(([bs],j)=>{path.at(s-bs,a);path.dirAt(s-bs,b);set(M,a.x-o.x,a.y-o.y,a.z-o.z,b.x,b.g,b.z,0);for(const im of this.bog)im.setMatrixAt(j,M);for(const[k,z]of[[0,-1.05],[1,1.05]]){PT.makeTranslation(0,0,z).multiply(W).premultiply(M);for(const im of this.wh)im.setMatrixAt(j*2+k,PT)}});
    for(const im of this.bog)im.instanceMatrix.needsUpdate=true;for(const im of this.wh)im.instanceMatrix.needsUpdate=true;
    daylight();if(this.driver)this.driver.visible=!(window.G?.view==='cab'&&window.G.focus?.actor?.tm===this);if(this.lever){const f=window.G?.focus,h=f?.actor?.tm===this&&f.drv?(f.drv.em?-1.1:f.drv.h||0):0;this.lh=(this.lh||0)+(h-(this.lh||0))*.25;this.lever.rotation.x=-this.lh*.62}}
  populate(load,seed=1){
    if(!this.full)return;this.people?.forEach(p=>{p.parent?.remove(p);p.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.dispose?.()}})});this.people=[];const m=TPL.pm??=peoplePair(m=>lampLit(register(m,'int'),true));let r=seed;const R=()=>(r=(r*16807)%2147483647)/2147483647;for(let i=0;i<4;i++)R();
    for(const c of this.cars){const L=[];c.src.seats.forEach((p,i)=>{if(this.reserved&&this.reserved.car===c.i&&this.reserved.seat===i)return;if(R()<Math.min(.92,load*1.05))L.push({pose:R()<.36?'phone':'sit',x:p.x-p.s*.27,y:FLOOR,z:p.z,ry:p.s>0?-Math.PI/2:Math.PI/2,seed:1+Math.floor(R()*1e5)})});
      c.src.stand.forEach(p=>{if(R()<Math.max(0,load-.42)*1.1)L.push({pose:R()<.55?'hold':'stand',x:p[0]+(R()-.5)*.1,y:FLOOR,z:p[1]+(R()-.5)*.16,ry:R()*6.28,seed:1+Math.floor(R()*1e5)})});
      // hands close on the real strap loops and door poles: same layout as tools/train_int.py
      {const cb=c.i===0||c.i===4,za=cb?-3.68:-5.5,zb=cb?6.1:5.5,st=[],po=[];for(let z=za+.95;z<zb-.7;z+=.93)if(!c.doors.some(d=>Math.abs(d-z)<.4))st.push([-.5,z],[.5,z]);
        for(const d of c.doors)for(let k=0;k<3;k++){const a=k*2.0944+.5;po.push([Math.cos(a)*.085,d+Math.sin(a)*.085])}alignGrips(L,st,po)}
      if(L.length){const g=buildPeople(L,m,!light);c.g.add(g);this.people.push(g)}}
    // the driver, hidden while the player looks out of this cab
    const d=buildPeople([{pose:'lap',x:0,y:FLOOR+.02,z:-4.14,ry:Math.PI,seed:seed*13+5}],m,!light);this.cars[0].g.add(d);this.people.push(d);this.driver=d}
  dispose(){this.group.parent?.remove(this.group);this.people?.forEach(p=>p.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.dispose?.()}}))}
}
const PM=new THREE.Matrix4(),PW=new THREE.Matrix4(),PT=new THREE.Matrix4();
// Daylight entering the saloon follows the sky and fades in tunnels
function daylight(){const G=window.G;if(!G)return;const n=U.night.value,t=G.tun||0,el=G.sun?Math.max(0,Math.sin(G.sun.el)):.4,k=(1-n)*(1-t)*(.55+.9*Math.sqrt(el));const w=Math.max(0,1-el*5)*(1-n);T.day.value.setRGB(k*(1+.25*w),k,k*(1.06-.25*w));T.led.value=1}
// ---- display painters ----
const F=(g,s)=>g.font=s;
export function drawDest(front,text){for(const[d,t]of[[D.destF,text],[D.destR,text]]){const g=d.g,W=d.c.width,H=d.c.height;g.fillStyle='#040302';g.fillRect(0,0,W,H);g.fillStyle='#ffb21a';F(g,'600 104px "Barlow Condensed", sans-serif');g.textBaseline='middle';g.textAlign='center';const w=g.measureText(t).width;g.save();g.translate(W/2,H/2+5);g.scale(Math.min(1.15,(W-40)/w),1);g.fillText(t,0,0);g.restore();g.fillStyle='rgba(4,3,2,.72)';for(let x=0;x<W;x+=5)g.fillRect(x,0,1.5,H);for(let y=0;y<H;y+=5)g.fillRect(0,y,W,1.5);d.t.needsUpdate=true}}
export function drawInfo(a,b,color){const d=D.info,g=d.g,W=d.c.width,H=d.c.height;g.fillStyle='#0b0d10';g.fillRect(0,0,W,H);g.fillStyle=color;g.fillRect(0,0,20,H);g.textBaseline='alphabetic';g.textAlign='left';g.fillStyle='#aeb6bd';F(g,'500 42px Barlow, sans-serif');g.fillText(a,54,58);g.fillStyle='#fff';F(g,'600 88px Barlow, sans-serif');const w=g.measureText(b).width;g.save();g.translate(54,146);g.scale(Math.min(1,(W-80)/w),1);g.fillText(b,0,0);g.restore();d.t.needsUpdate=true}
export function drawRoute(st,cur,color){const d=D.route,g=d.g,W=d.c.width,H=d.c.height;g.fillStyle='#f4f4f1';g.fillRect(0,0,W,H);const n=st.length,x=i=>50+(W-130)*i/(n-1);g.strokeStyle=color;g.lineWidth=16;g.beginPath();g.moveTo(x(0),136);g.lineTo(x(n-1),136);g.stroke();
  st.forEach((s,i)=>{g.fillStyle=i<cur?'#a9adb0':'#fff';g.strokeStyle='#15171a';g.lineWidth=5;g.beginPath();g.arc(x(i),136,i===cur?15:9,0,7);g.fill();g.stroke();if(i===cur){g.fillStyle='#d3222a';g.beginPath();g.arc(x(i),136,8,0,7);g.fill()}g.save();g.translate(x(i)+2,112);g.rotate(-.62);g.fillStyle=i<cur?'#8b8f93':'#15171a';F(g,(i===cur?'600 ':'500 ')+'23px Barlow, sans-serif');g.fillText(s.name.replace(' Interchange',''),0,0);g.restore()});d.t.needsUpdate=true}
