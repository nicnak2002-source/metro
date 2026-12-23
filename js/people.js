// Passengers: CC0 MakeHuman people, dressed with cloth-simulated garments in tools/people_bake.py. One shared vertex buffer, multi-draw batches,
// three levels of detail per person (dithered swap), per-person clothing colours and a little breathing and sway in the vertex shader.
import * as THREE from 'three';
const TILE=[.8,1.2,2.2,.9,1.6,1.4,.7,1.0,.42],RF=[[2.6,9],[5,17],[8,25]];
const hex=a=>a.map(c=>parseInt(c,16));
// clothing colours by garment, then per person: accent (scarf, hat), inner top, hair (index into HP)
const TOP={puffer:hex(['17181b','1e222c','3b4033','4d1f28','5b6067','1c2b2a','8a7a62','2f4a5c','6e3a24','b0a894']),coat:hex(['8d6c48','2b2c30','1c202b','17171a','4a4d52','3d2329','2d3a33','6a6d70','a39a88','53392a','39424f','6b2f2c']),hoodie:hex(['6d7073','1d222e','191a1c','4b2028','2c4038','7f7a70','3f5872','8c8f93','5c3f56','39393d']),parka:hex(['474936','1d212b','202124','5a5344','2c3b46','7b6a4c','4a2a2c','5e6469','31413a']),quilt:hex(['1e2330','43212b','3a3f2e','6e6350','17191d','4b5a63','5b4636']),jumper:hex(['5a5d60','272d3c','6b2a30','3c4a3c'])};
TOP.pufferO=TOP.puffer;TOP.parkaO=TOP.parka;
const LEG={jeans:hex(['414b5a','2b3340','1f2125','68727f','37414f']),slim:hex(['1b1c20','262c38','414b5a','2b2c30']),chino:hex(['6e6350','252934','3a3a3a','4b4a3a']),smart:hex(['1a1b1e','2b2d32','1d2432']),jogger:hex(['2b2d30','17181a','55585c']),legging:hex(['121214','17181c'])};
const ACC=hex(['7d7f82','a3782e','5a2129','d3cabb','2a4036','2b5a63','262b39','8a5a4a','2e2e33','9a8f80']),INN=hex(['d8d6d0','8d9196','2b313f','8fa3b8','5a2a30','303236']);
const HP=hex(['17120f','2a1d15','3e2a1c','5a3d27','7a5a3a','a88a5c','c6ab78','74402a','8f8c88','c9c6c0','0e0c0b','4b4a49','4a3022']);
const HAIR=[[2,3,1,4],[2,3,12,1],[8,9,11],[9,8,9],[10,0],[0,10],[3,4,2],[0,10],[0,1],[5,6,4],[8],[0],[10,0],[7,3,7]];
import {lite,etc,etcTex,gpu} from './lite.js';
import {ORD,HOOKS} from './gfx_shared.js';
let W=null,ready=0;
const unz=async u=>{const r=await fetch(u);return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())};
function setup(j){
  const G=j.geos;let nv=0,ni=0;const info=[],by={};
  G.forEach((g,i)=>{(by[g.p]??=[]).push(i);(by[g.k]??=[]).push(i);by[g.w+'_'+g.k]=[i]});
  // low levels first, so they can be used before the detailed level has arrived
  for(const L of lite>1?[[1,2]]:[[1,2],[0]])for(let i=0;i<G.length;i++)for(const l of L){const[a,b]=G[i].l[l];info[i*3+l]={v0:nv,nv:a,start:ni,count:b,indexStart:ni,indexCount:b,vertexStart:nv,vertexCount:a,active:true,boundingBox:null,boundingSphere:new THREE.Sphere(new THREE.Vector3(G[i].c[0]/j.r,(G[i].c[1]-1)/j.r,G[i].c[2]/j.r),(G[i].r+.03)/j.r)};nv+=a;ni+=b}
  if(lite>1)for(let i=0;i<G.length;i++)info[i*3]=info[i*3+1]; // the closest level is never loaded
  const P=new THREE.InterleavedBuffer(new Int16Array(nv*4),4),N=new THREE.InterleavedBuffer(new Int8Array(nv*4),4),U=new THREE.BufferAttribute(new Uint16Array(nv*2),2,true),I=new THREE.BufferAttribute(new Uint32Array(ni),1),g=new THREE.BufferGeometry();
  const IA=THREE.InterleavedBufferAttribute;g.setAttribute('position',new IA(P,3,0,true));g.setAttribute('pid4',new IA(P,4,0,false));g.setAttribute('normal',new IA(N,3,0,true));g.setAttribute('ao4',new IA(N,4,0,true));g.setAttribute('uv',U);g.setIndex(I);g.dispose=()=>{};g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1); // fixed: the numbers are handed over to the graphics chip
  return W={G,by,info,geo:g,P,N,U,I,R:j.r}}
const un=(b,o,n)=>{const r=new Int32Array(n);for(let i=0;i<n;i++)r[i]=b[o+i]|b[o+n+i]<<8;return r};
function fill(b,lv){let o=0;const{G,info,P,N,U,I}=W,p=P.array,q=N.array,u=U.array,x=I.array;
  for(let i=0;i<G.length;i++)for(const l of lv){const f=info[i*3+l],n=f.nv,m=f.count,v=f.v0;const ix=un(b,o,m);o+=m*2;let hw=-1;for(let k=0;k<m;k++){const t=hw+1-ix[k];x[f.start+k]=v+t;if(t>hw)hw=t}
    for(let c=0;c<5;c++){const d=un(b,o,n);o+=n*2;let s=0;for(let k=0;k<n;k++){s+=(d[k]>>>1)^-(d[k]&1);if(c<3)p[(v+k)*4+c]=s*8;else u[(v+k)*2+c-3]=s*16}}
    let a=0,e=0,w=0;for(let k=0;k<n;k++){a=(a+b[o+k])<<24>>24;e=(e+b[o+n+k])<<24>>24;w=(w+b[o+2*n+k])<<24>>24;let X=a/127,Y=e/127,Z=1-Math.abs(X)-Math.abs(Y);if(Z<0){const t=X;X=(1-Math.abs(Y))*(t<0?-1:1);Y=(1-Math.abs(t))*(Y<0?-1:1)}const L=127/Math.hypot(X,Y,Z),h=(v+k)*4;q[h]=X*L;q[h+1]=Y*L;q[h+2]=Z*L;q[h+3]=Math.min(127,w*4.1);p[h+3]=b[o+3*n+k]}
    o+=n*4;
    // hair and lashes go to the end of the list: all the rest is solid and can be drawn as such
    const t=[];let ns=0;for(let k=f.start;k<f.start+m;k+=3){const d=p[x[k]*4+3]&15;if(d===4||d>11)t.push(x[k],x[k+1],x[k+2]);else{x[f.start+ns++]=x[k];x[f.start+ns++]=x[k+1];x[f.start+ns++]=x[k+2]}}x.set(t,f.start+ns);f.ns=ns}
  P.needsUpdate=N.needsUpdate=U.needsUpdate=I.needsUpdate=true;
  // nothing more to add: the graphics chip's copy is enough
  if(lite>1||lv.includes(0))for(const a of[P,N,U,I])a.onUpload(function(){this.array=new this.array.constructor(0)})}
const TX={skin:{value:null},things:{value:null},cloth:{value:null},fabric:{value:null}},UT={value:0};
const tex=(f,srgb)=>etc?etcTex('people_'+f,{srgb}).ready:new THREE.TextureLoader().loadAsync('tex/people_'+f).then(t=>{const m=t.image,z=(window.G?.tier??2)<2&&m.width>2048?.5:1;if(z<1){const c=document.createElement('canvas');c.width=m.width*z;c.height=m.height*z;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(m,0,0,c.width,c.height);t.image=c}t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=8;t.flipY=false;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return t});
export async function loadPeople(){
  const[j,b,s,t,c,f]=await Promise.all([fetch('data/people.json').then(r=>r.json()),unz('data/people_1.bin'),tex('skin.jpg',1),tex('things.webp',1),tex('cloth.webp'),tex('fabric.webp')]);
  setup(j);fill(b,[1,2]);TX.skin.value=s;TX.things.value=t;TX.cloth.value=c;
  if(etc){f.wrapS=f.wrapT=THREE.RepeatWrapping;TX.fabric.value=f}else{const n=512,NL=9,cv=document.createElement('canvas');cv.width=n;cv.height=n*NL;const x=cv.getContext('2d',{willReadFrequently:true});x.drawImage(f.image,0,0);const a=new THREE.DataArrayTexture(new Uint8Array(x.getImageData(0,0,n,n*NL).data.buffer),n,n,NL);a.wrapS=a.wrapT=THREE.RepeatWrapping;a.minFilter=THREE.LinearMipmapLinearFilter;a.magFilter=THREE.LinearFilter;a.generateMipmaps=true;a.anisotropy=8;a.needsUpdate=true;TX.fabric.value=a;f.dispose()}
  if(!etc)for(const x of[s,t,c,TX.fabric.value])gpu.later(x);
  if(lite>1)return;const hi=unz('data/people_0.bin').then(b=>{fill(b,[0]);ready=1});if(navigator.webdriver)await hi;
}
// (no "flat" varyings: see world_mat.js)
const VP=`attribute vec4 pid4,ao4;varying vec2 vU;varying vec3 vT,vL;varying float vAO,vS,vF;varying float vI;uniform float uT;
vec3 unc(float c){vec3 s=vec3(floor(c/65536.),mod(floor(c/256.),256.),mod(c,256.))/255.;return s*s*(s*.305+.682)+s*.0125;}`;
const HPG=`vec3 hp(float i){int k=int(i+.5);${HP.map((h,i)=>`if(k==${i})return unc(${h}.);`).join('')}return vec3(.03);}`;
// solid: for skin and clothes. Nothing in it can leave a hole, so the graphics chip skips every part of a person that is hidden behind another one
export const peoplePair=f=>{const c=f(peopleMaterial());c.userData.solid=f(peopleMaterial(true));return c};
function peopleMaterial(solid){
  const m=new THREE.MeshStandardMaterial({roughness:.8,metalness:0,side:THREE.DoubleSide,alphaTest:solid?0:.42,alphaToCoverage:!solid});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tSkin:TX.skin,tThing:TX.things,tCloth:TX.cloth,tFab:TX.fabric,uT:UT});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+VP+HPG).replace('#include <batching_vertex>',`#include <batching_vertex>
      vec4 iC=texelFetch(batchingColorTexture,ivec2(int(getIndirectIndex(gl_DrawID))%textureSize(batchingColorTexture,0).x,int(getIndirectIndex(gl_DrawID))/textureSize(batchingColorTexture,0).x),0);
      float md=mod(iC.a,2.),hi=mod(floor(iC.a/2.),16.),fa=mod(floor(iC.a/32.),64.),inn=floor(iC.a/2048.);`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      float pid=pid4.w;vI=pid;float id=mod(pid,16.);vU=uv;vAO=ao4.w;vF=fa;float sd=fract(dot(batchingMatrix[3].xz,vec2(12.98,78.23))*.37+iC.r*.0137);vS=sd;vL=position;
      vT=id<.5?vec3(1.):(id<1.5||(id>10.5&&id<11.5))?unc(iC.r):id<2.5?unc(iC.g):id<3.5?unc(iC.b):id<4.5?hp(hi):id<6.5?vec3(1.):id<7.5?pow(vec3(floor(inn/256.),mod(floor(inn/16.),16.),mod(inn,16.))/15.,vec3(2.2)):id<8.5?mix(vec3(.03),sd<.3?vec3(.11,.05,.03):sd<.5?vec3(.03,.04,.07):vec3(.028),.85):id<9.5?vec3(1.):id<10.5?vec3(.012):hp(hi)*.25;
      {float y=position.y*1.15+1.,ph=sd*6.283,br=sin(uT*(1.25+sd*.4)+ph),up=smoothstep(md>.5?.5:.15,md>.5?1.3:1.7,y),ch=exp(-pow((y-(md>.5?1.02:1.30))/.17,2.));
      transformed+=normal*ch*(br*.5+.5)*.0042*step(-.02,position.z+.06);transformed.y+=up*ch*0.+up*br*.0008;
      float sw=sin(uT*.53+ph*2.)+.6*sin(uT*.91+ph);transformed.x+=up*up*sw*(md>.5?.0016:.0042);transformed.z+=up*up*sin(uT*.41+ph*3.)*(md>.5?.0022:.0032);}`);
    const lp=THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;','vec3 irradiance = dotNL * directLight.color;float rawNL=dot(geometryNormal,directLight.direction);vec3 irrD=mix(irradiance,saturate((vec3(rawNL)+gWrap)/(1.+gWrap))*directLight.color,step(.001,gWrap.r));').replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );','reflectedLight.directDiffuse += irrD * BRDF_Lambert( material.diffuseColor );');
    s.fragmentShader=(solid?'#undef OPAQUE\n':'')+s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 vU;varying vec3 vT,vL;varying float vAO,vS,vF;varying float vI;uniform sampler2D tSkin,tThing,tCloth;uniform mediump sampler2DArray tFab;
      vec3 gWrap=vec3(0.);float gId,gR,gSpec=1.,gFuzz=0.;vec3 gN=vec3(0.,0.,1.),gEm=vec3(0.);const float TL[9]=float[9](${TILE.map(x=>x.toFixed(2)).join()});
      vec3 bent(vec3 N,vec3 P,vec2 uv,vec3 t){vec3 a=dFdx(P),b=dFdy(P);vec2 c=dFdx(uv),d=dFdy(uv);vec3 e=cross(b,N),f=cross(N,a),T=e*c.x+f*d.x,B=e*c.y+f*d.y;float k=max(dot(T,T),dot(B,B));k=k<=0.?0.:inversesqrt(k);return normalize(T*t.x*k-B*t.y*k+N*max(t.z,.2));}
      float lm(vec3 c){return dot(c,vec3(.3,.55,.15));}`)
      .replace('#include <lights_physical_pars_fragment>',lp)
      .replace('#include <color_fragment>',`${solid?'':'{float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(vF<31.5){if(ig>vF/31.)discard;}else if(vF<62.5){if(ig<=(vF-32.)/31.)discard;}}'}
      gId=mod(vI+.5,16.);gId=floor(gId);int ly=int(floor((vI+.5)/16.));vec2 gx=dFdx(vU),gy=dFdy(vU);vec3 col;float al=1.;gR=.85;
      if(gId<.5){col=textureGrad(tSkin,vU,gx,gy).rgb;float px=max(length(gx),length(gy))*4096.;if(px<2.6){float e=1.1/4096.,h=lm(col);vec2 g=vec2(lm(textureGrad(tSkin,vU+vec2(e,0),gx,gy).rgb)-h,lm(textureGrad(tSkin,vU+vec2(0,e),gx,gy).rgb)-h);gN=normalize(vec3(-g.x,g.y,.16*(.6+px*.4)));}
        {float D=vU.y>.8203?38.:112.;vec2 pu=vU*(2048./D)/.42;vec3 pf=texture(tFab,vec3(pu,8.)).rgb;float fr=1.-clamp(length(fwidth(pu))*1.6-.1,0.,1.);gN.xy+=(pf.xy*2.-1.)*fr*(D>50.?.55:.35);col*=1.+(pf.z-.5)*fr*.9;}
        gR=.54-clamp((lm(col)-.30)*.25,-.05,.06);gSpec=.60;gWrap=vec3(.26,.10,.06);float red=clamp((col.r-col.g*1.55)*4.,0.,1.);gR-=.12*red;}
      else if(gId<2.5||(gId>6.5&&gId<7.5)){vec3 d=textureGrad(tCloth,vU,gx,gy).rgb;vec2 fu=vU*(2048./56.)/TL[ly];vec3 f=texture(tFab,vec3(fu,float(ly))).rgb;float far=clamp(length(fwidth(fu))*2.2-.2,0.,1.);gN=vec3((d.xy*2.-1.)*1.1+(f.xy*2.-1.)*(1.-far)*.8,1.);
        float sh=d.z*2.;col=vT*sh*mix(f.z*2.,1.,.15);if(gId>1.5&&gId<2.5&&ly==0)col=mix(col,vec3(lm(col))*vec3(.95,1.,1.08),clamp((sh-1.)*.9,0.,.6));gR=ly==2?.50:ly==1?.95:.88;gFuzz=ly==2?.05:ly==0?.12:.34;gSpec=ly==2?.9:.45;}
      else if(gId<3.5||(gId>7.5&&gId<8.5)||(gId>10.5&&gId<11.5)){vec2 fu=vU*16.;vec3 f=texture(tFab,vec3(fu,float(ly))).rgb;gN=vec3((f.xy*2.-1.)*.95,1.);col=vT*f.z*2.;gR=ly==5?.46:ly==2?.5:.9;gFuzz=ly==5?.04:.34;gSpec=ly==5?.9:.4;}
      ${solid?'':`else if(gId<4.5||gId>11.5){vec4 t=textureGrad(tThing,vU,gx,gy);float px=max(length(gx),length(gy))*4096.;al=clamp((t.a*(1.+.3*log2(max(1.,px)))-.08)*1.25,0.,1.);float br=step(.73,vU.y);col=vT*mix(pow(t.r*2.,1.9)*1.05+.06,1.,br*.6)*(1.-.35*br);if(gId>11.5)col=vec3(.008,.006,.005);if(px<3.&&br<.5){float e=1./4096.,h=t.r;vec2 g=vec2(textureGrad(tThing,vU+vec2(e,0),gx,gy).r-h,textureGrad(tThing,vU+vec2(0,e),gx,gy).r-h);gN=normalize(vec3(-g.x,g.y,1.1));}gR=.50;gSpec=.25+.9*t.r*t.r;gWrap=vec3(.25);if(br>.5){gSpec=.1;gWrap=vec3(0.);}}`}
      else if(gId<5.5){col=textureGrad(tThing,vU,gx,gy).rgb;gR=.05;gWrap=vec3(.12,.08,.08);}
      else if(gId<6.5){col=textureGrad(tThing,vU,gx,gy).rgb;float px=max(length(gx),length(gy))*4096.;if(px<2.5){float e=1.4/4096.,h=lm(col);vec2 g=vec2(lm(textureGrad(tThing,vU+vec2(e,0),gx,gy).rgb)-h,lm(textureGrad(tThing,vU+vec2(0,e),gx,gy).rgb)-h);gN=normalize(vec3(-g.x,g.y,.35));}gR=.55;}
      else if(gId<9.5){vec2 p=vU*8.;p=vU;col=vec3(.01);gR=.08;float r1=floor(vS*3.99);vec2 q=vec2(p.x,p.y);float row=floor(q.y*(r1<1.?9.:5.)),h1=fract(sin(row*91.7+vS*311.)*437.5);vec3 bg=r1<2.?vec3(.86,.88,.92):vec3(.035,.04,.055);vec3 c=bg;
        if(r1<1.){float m=step(.5,h1);vec2 c2=vec2(m>.5?.68:.32,(row+.5)/9.);vec2 a=abs(q-c2)-vec2(.24*(.6+.4*fract(h1*7.)),.032);if(max(a.x,a.y)<0.)c=m>.5?vec3(.10,.38,.92):vec3(.62,.64,.68);}else{vec2 a=vec2(q.x,fract(q.y*5.));if(a.y>.10&&a.y<.72&&abs(a.x-.5)<.44){vec3 k=.5+.5*cos(6.28*(h1+vec3(0.,.33,.62))+a.x*1.4+a.y);c=mix(bg,k*k,.75);}else if(a.y>.8&&a.y<.88&&a.x<.3+.5*h1)c=mix(bg,1.-bg,.6);}
        if(q.y>.95)c=bg*.8;gEm=c*c*.85;}
      else{col=vec3(.012);gR=.26;}
      diffuseColor.rgb=col;diffuseColor.a=al;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;')
      .replace('#include <normal_fragment_maps>','normal=bent(normal,-vViewPosition,vU,gN);')
      .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.specularColor*=gSpec;material.specularF90=min(1.,gSpec*(gId>3.5&&gId<4.5?.35:.8));')
      .replace('#include <alphatest_fragment>',solid?'':'{float ha=diffuseColor.a+fwidth(diffuseColor.a);if(diffuseColor.a<.05+.3*fract(52.9829189*fract(dot(gl_FragCoord.yx,vec2(.06711056,.00583715)))))discard;if(ha<.05){gl_FragColor=vec4(0.);return;}}')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=gEm;')
      .replace('#include <aomap_fragment>',`{float a=clamp(vAO,0.,1.);if(gId>4.5&&gId<5.5)a=mix(a,1.,.6);float nv=saturate(dot(normal,normalize(vViewPosition)));vec3 ac=gId<.5?pow(vec3(a),vec3(.92,1.36,1.50)):vec3(a);ac=mix(ac,vec3(1.),.05);
      reflectedLight.indirectDiffuse*=ac;reflectedLight.indirectSpecular*=a*mix(.35,1.,a);reflectedLight.directDiffuse*=mix(ac,vec3(1.),.45);reflectedLight.directSpecular*=mix(a,1.,.35);
      if(gId>4.5&&gId<5.5){vec3 rv=reflect(-normalize(vViewPosition),normal);float cl=smoothstep(.955,.985,dot(rv,normalize(vec3(-.30,.62,.72))))+.35*smoothstep(.975,.99,dot(rv,normalize(vec3(.42,.40,.80))));reflectedLight.directSpecular+=cl*.9*(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse)/max(lm(diffuseColor.rgb),.04)*.8;}
      reflectedLight.indirectDiffuse*=1.+gFuzz*pow(1.-nv,2.5)*2.2;}`);
  };
  m.userData.crowd=true;m.customProgramCacheKey=()=>solid?'people3s':'people3';return m;
}
const rnd=s=>{let t=s*1831565813|0;t=Math.imul(t^t>>>15,1|t);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296};
const _m=new THREE.Matrix4(),_v=new THREE.Vector3(),OWN=0,OLD=32,FULL=63,FT=.28;
// what one drawing of a crowd is made of: pieces of the shared list of triangles, and the number of the person each belongs to
class List{constructor(n){const k=Math.ceil(Math.sqrt(n));this.s=new Int32Array(n);this.c=new Int32Array(n);this.i=new Uint32Array(k*k);this.t=new THREE.DataTexture(this.i,k,k,THREE.RedIntegerFormat,THREE.UnsignedIntType);this.t.needsUpdate=true;this.n=0;this.new=false}
  add(start,count,id){const n=this.n++;this.s[n]=start*4;this.c[n]=count;if(this.i[n]!==id){this.i[n]=id;this.new=true}}
  // only sent to the graphics chip again when the people in it have changed
  on(m){if(this.new){this.new=false;this.t.needsUpdate=true}m._multiDrawStarts=this.s;m._multiDrawCounts=this.c;m._multiDrawCount=this.n;m._indirectTexture=this.t}}
const _q=new THREE.Matrix4(),_d=new THREE.Vector3(),FR=new THREE.Frustum(),SP=new THREE.Sphere(),LIVE=new Set();let FN=0,RN=null;
const look=(cam,m)=>FR.setFromProjectionMatrix(_q.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(m)),sees=p=>{SP.center.set(p.bx,p.by,p.bz);SP.radius=p.br;return FR.intersectsSphere(SP)};
// before a frame starts: work out who is in view and send it, so that the picture need not be interrupted for it
HOOKS.push(cam=>{FN++;if(RN)for(const c of LIVE)if(c.seen===FN-1){c.updateWorldMatrix(true,false);c.prep(cam);for(const t of[c.L.t,c.cut.L.t,c._colorsTexture])if(t.sent!==t.version){t.sent=t.version;RN.initTexture(t)}}});
// hair, and whole people for the moment in which they change from one level of detail to another: the parts that can have holes in them
class Cut extends THREE.BatchedMesh{
  constructor(c,mat,n){super(1,3,3,mat);this.geometry=c.geometry;this._geometryInitialized=true;this._matricesTexture=c._matricesTexture;this._colorsTexture=c._colorsTexture;this.L=new List(n);this.L.on(this);this.boundingSphere=c.boundingSphere;this.receiveShadow=true;this.renderOrder=ORD.people}
  onBeforeRender(){}
  dispose(){this.L.t.dispose()}
  raycast(){}
}
class Crowd extends THREE.BatchedMesh{
  constructor(list,mat){const n=list.length;super(n*2,3,3,mat.userData.solid);this.geometry=W.geo;this._geometryInitialized=true;this._geometryInfo=W.info;this._geometryCount=W.info.length;this._initColorsTexture();
    this.P=[];const q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),C=this._colorsTexture.image.data,B=new THREE.Box3();
    list.forEach((p,i)=>{const L=W.by[p.pose]||W.by[p.pose==='pole'?'hold':'stand']||W.by.sit;const near=this.P.filter(x=>Math.hypot(x.x-p.x,x.z-p.z)<7.5),ds=x=>Math.hypot(x.x-p.x,x.z-p.z);
      // no double nearby: first another person, then another garment, then another colour
      let g=L[0],bs=1e9;const o=Math.floor(rnd(p.seed)*L.length);for(let k=0;k<L.length;k++){const c=L[(o+k)%L.length],w=W.G[c];let e=0;for(const x of near){const y=W.G[x.g],d=ds(x);if(y.w===w.w)e+=20*(1-d/9);if(y.t===w.t)e+=d<2?6:d<4.5?2.5:0}if(e<bs-.01){bs=e;g=c}}
      const a=W.G[g],s=a.s||p.pose==='hold'||p.pose==='pole'?1:.975+rnd(p.seed+9)*.05,pk=(A,k)=>A[Math.floor(rnd(p.seed+k)*A.length)];_m.compose(_v.set(p.x,p.y+s,p.z),q.setFromAxisAngle(Y,p.ry),new THREE.Vector3(s*W.R,s*W.R,s*W.R));
      const id=this.addInstance(g*3+2),ob=this.addInstance(g*3+2);this.setMatrixAt(id,_m);this.setMatrixAt(ob,_m);const tp=TOP[a.t]||TOP.coat,to=Math.floor(rnd(p.seed+1)*tp.length);let tc=tp[to],tb=1e9;for(let k=0;k<tp.length;k++){const c=tp[(to+k)%tp.length];let e=0;for(const x of near){const d=ds(x);if(d<5){const q=Math.abs((c>>16)-(x.c>>16))+Math.abs((c>>8&255)-(x.c>>8&255))+Math.abs((c&255)-(x.c&255));e+=Math.max(0,1-q/70)*(5-d)*(W.G[x.g].t===a.t?3:1);if(q<24&&W.G[x.g].t===a.t)e+=50}}if(e<tb-.01){tb=e;tc=c}}
      const inn=pk(INN,5),h=pk(HAIR[a.w],4),D=((inn>>20)<<8|((inn>>12)&15)<<4|(inn>>4)&15)*2048+h*2+(a.s?1:0);
      for(const k of[id,ob]){C[k*4]=tc;C[k*4+1]=pk(LEG[a.b]||LEG.jeans,2);C[k*4+2]=pk(ACC,3);C[k*4+3]=D+FULL*32}
      SP.copy(W.info[g*3+2].boundingSphere).applyMatrix4(_m);
      this.P.push({g,c:tc,s:a.s,h:0,x:p.x,y:p.y+1,z:p.z,id,ob,D,l:-1,o:2,t:0,d:0,bx:SP.center.x,by:SP.center.y,bz:SP.center.z,br:SP.radius});B.expandByPoint(_v)});
    this.boundingSphere=B.getBoundingSphere(new THREE.Sphere());this.boundingSphere.radius+=1.3;this.frustumCulled=true;
    this._indirectTexture.dispose();this.L=new List(n*2);this.L.on(this);this.S=new Map();this.O=[];this.at=this.seen=-1;this.cut=new Cut(this,mat,n*2);LIVE.add(this)}
  lod(cam){const T=window.G?.tier??2,[d0,d1]=RF[T],now=performance.now()/1000;UT.value=now%3600;_v.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(_m.copy(this.matrixWorld).invert());const C=this._colorsTexture.image.data;let ch=false;
    const L0=this.last,J=!L0||now-L0[3]>1||Math.hypot(_v.x-L0[0],_v.y-L0[1],_v.z-L0[2])>2.5;this.last=[_v.x,_v.y,_v.z,now];
    for(const p of this.P){if(!p.s){const q=Math.abs(p.y-_v.y)<2?Math.hypot(p.x-_v.x,p.z-_v.z):99;if(J&&q<1.25&&!p.h){p.h=1;p.t=0}else if(p.h&&(q>2.6||(J&&q>=1.25))){p.h=0;p.l=-1}if(p.h)continue}
      const d=Math.hypot(p.x-_v.x,p.y-_v.y,p.z-_v.z)*(cam.fov?cam.fov/62:1);let l=d<d0*(p.l===0?1.12:1)&&ready?0:d<d1*(p.l===1||p.l===0?1.1:1)?1:2;
      if(p.t){const k=(now-p.t)/FT;if(k>=1){p.t=0;C[p.id*4+3]=p.D+FULL*32}else{const f=Math.min(31,Math.floor(k*32));C[p.id*4+3]=p.D+f*32;C[p.ob*4+3]=p.D+(32+Math.min(30,f))*32}ch=true}
      else if(l!==p.l){if(p.l>=0&&!window.TEST){p.o=p.l;p.t=now;C[p.id*4+3]=p.D;C[p.ob*4+3]=p.D+OLD*32}p.l=l;ch=true}}
    if(ch)this._colorsTexture.needsUpdate=true}
  // who is in view, nearest first
  prep(cam){this.at=FN;this.lod(cam);look(cam,this.matrixWorld);const e=cam.matrixWorld.elements,O=this.O,A=this.L,B=this.cut.L;_d.set(-e[8],-e[9],-e[10]).transformDirection(_m.copy(this.matrixWorld).invert());O.length=A.n=B.n=0;
    for(const p of this.P)if(!p.h&&sees(p)){p.d=p.bx*_d.x+p.by*_d.y+p.bz*_d.z;O.push(p)}O.sort((a,b)=>a.d-b.d);
    for(const p of O){const f=W.info[p.g*3+p.l];if(p.t){const o=W.info[p.g*3+p.o];B.add(f.start,f.count,p.id);B.add(o.start,o.count,p.ob)}else{A.add(f.start,f.ns,p.id);if(f.count>f.ns)B.add(f.start+f.ns,f.count-f.ns,p.id)}}A.on(this);B.on(this.cut)}
  onBeforeRender(r,scene,cam){RN=r;if(this.at!==FN)this.prep(cam);this.seen=FN}
  onBeforeShadow(r,o,c,sc){let L=this.S.get(sc);if(!L)this.S.set(sc,L=new List(this.P.length));L.n=0;look(sc,this.matrixWorld);for(const p of this.P)if(!p.h&&sees(p)){const f=W.info[p.g*3+(p.l===2||lite?2:1)];/* a dot of a phone's shadow map is 3 cm wide: the simplest level is as good */L.add(f.start,f.count,p.id)}L.on(this)}
  onAfterShadow(){this.L.on(this)}
  dispose(){LIVE.delete(this);for(const L of[this.L,...this.S.values()])L.t.dispose();this._matricesTexture?.dispose();this._colorsTexture?.dispose()}
  raycast(){}
}
// list: [{pose,x,y,z,ry,seed}]  -> Group. Poses: sit, phone (seated), stand, hold (strap), pole, walk. Origin: floor under the hips, facing +z.
export function buildPeople(list,mat,shadow=true){const grp=new THREE.Group();if(!list.length||!W)return grp;const m=new Crowd(list,mat);m.castShadow=shadow;m.receiveShadow=true;grp.add(m,m.cut);return grp}
export const hipOf=()=>.54;
// where the raised hand closes round a strap loop or a pole, in the person's own space (metres; right hand, x is to the person's left)
export const GRIP={hold:[-.23,1.642,.25],pole:[-.20,1.26,.29]};
// position of a person whose hand is at (gx,gz) while facing ry
export function atGrip(pose,gx,gz,ry){const[x,,z]=GRIP[pose],c=Math.cos(ry),s=Math.sin(ry);return[gx-(x*c+z*s),gz-(-x*s+z*c)]}
// Moves standing people so that their raised hand really holds something. straps: [[x,z],...] loop centres (loops hang across the car);
// poles: [[x,z],...] upright bars, one person each. Pose 'hold' takes the nearest free strap, or a free bar, or lets go and just stands.
export function alignGrips(list,straps=[],poles=[],axis=0){const S=new Set(),Q=new Set(),B=list.filter(p=>p.pose==='stand').map(p=>[p.x,p.z]);const near=(A,p,r,u)=>{let b=-1,m=r;A.forEach((a,i)=>{const d=Math.hypot(a[0]-p.x,a[1]-p.z);if(d<m&&!u.has(i)){m=d;b=i}});return b},free=(x,z)=>B.every(b=>Math.hypot(b[0]-x,b[1]-z)>.42);
  for(const p of list){if(p.pose!=='hold'&&p.pose!=='pole')continue;let ok=0;
    for(let n=0;p.pose==='hold'&&n<4&&!ok;n++){const i=near(straps,p,1.3,S);if(i<0)break;S.add(i);const[x,z]=straps[i],ry=(x>axis?2.41:-.73)+(rnd(p.seed+3)-.5)*.3,q=atGrip('hold',x,z,ry);if(free(...q)){ok=1;p.ry=ry;[p.x,p.z]=q}}
    for(let n=0;n<3&&!ok;n++){const i=near(poles,p,1.3,Q);if(i<0)break;Q.add(i);const[x,z]=poles[i],ry=Math.atan2(x-p.x,z-p.z)+.6,q=atGrip('pole',x,z,ry);if(free(...q)){ok=1;p.pose='pole';p.ry=ry;[p.x,p.z]=q}}
    if(!ok)p.pose='stand';B.push([p.x,p.z])}
  return list}
