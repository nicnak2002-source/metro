// A 2 km mask, re-centred as the camera moves, marking the railway corridor. The streamed photographic city is cut away
// inside it so the detailed track and stations show; our own ground is cut away outside it while the city is on.
import * as THREE from 'three';
import {NET} from './net.js';
const S=1024,W=2048;let cv,g,cx=1e9,cz=1e9,segs=null;
// use: the photographic city is on. Until then our ground is drawn without the test, which would stop the graphics chip from skipping hidden ground
export const COR={use:false,tex:{value:null},box:{value:new THREE.Vector4(0,0,W,W)},on:{value:0}};
const HALF=9; // metres kept either side of each running line
export function corridor(x,z,extra=[]){
  if(!cv){cv=document.createElement('canvas');cv.width=cv.height=S;g=cv.getContext('2d',{willReadFrequently:false});COR.tex.value=new THREE.CanvasTexture(cv);COR.tex.value.flipY=false;COR.tex.value.generateMipmaps=false;COR.tex.value.minFilter=THREE.LinearFilter}
  if(Math.hypot(x-cx,z-cz)<350)return;cx=Math.round(x);cz=Math.round(z);COR.box.value.set(cx-W/2,cz-W/2,W,W);
  g.setTransform(1,0,0,1,0,0);g.fillStyle='#000';g.fillRect(0,0,S,S);const k=S/W;g.setTransform(k,0,0,k,-(cx-W/2)*k,-(cz-W/2)*k);g.strokeStyle=g.fillStyle='#fff';g.lineCap='butt';g.lineJoin='round';g.lineWidth=HALF*2;
  for(const c of NET.chains){g.beginPath();let on=false;for(const id of c){const p=NET.pts[id];if(Math.abs(p[0]-cx)>W/2+60||Math.abs(p[2]-cz)>W/2+60||(p[3]&1)){on=false;continue}on?g.lineTo(p[0],p[2]):g.moveTo(p[0],p[2]);on=true}g.stroke()}
  for(const q of extra){g.beginPath();q.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fill()}
  COR.tex.value.needsUpdate=true}
// Patch a material: keep='in' draws only inside the corridor (when on), keep='out' only outside
export function corridorClip(m,keep){const prev=m.onBeforeCompile,key=m.customProgramCacheKey?.bind(m);m.onBeforeCompile=(s,r)=>{prev?.call(m,s,r);if(keep==='in'&&!COR.use)return;s.uniforms.corT=COR.tex;s.uniforms.corB=COR.box;s.uniforms.corOn=COR.on;
    s.vertexShader='varying vec2 vCor;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 q_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq_=instanceMatrix*q_;\n#endif\n#ifdef USE_BATCHING\nq_=batchingMatrix*q_;\n#endif\nvCor=(modelMatrix*q_).xz;}');
    s.fragmentShader='varying vec2 vCor;uniform sampler2D corT;uniform vec4 corB;uniform float corOn;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>\nif(corOn>.5){float c_=texture2D(corT,(vCor-corB.xy)/corB.zw).r;if(c_${keep==='in'?'<':'>'}.5)discard;}`)};
  m.customProgramCacheKey=()=>(key?key():'')+'|cor'+keep+(keep==='in'&&!COR.use?0:1);return m}
