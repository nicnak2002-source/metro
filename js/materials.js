// Shared PBR materials. "space" picks which environment map lights a material: sky, train interior, or station.
import * as THREE from 'three';
import {etc,etcTex,etcClone,gpu} from './lite.js';
const L=new THREE.TextureLoader(),cache={};export const loads=[];
export const U={night:{value:0},wet:{value:0},time:{value:0},lampOn:{value:0}};
function T(f,srgb){return cache[f]??=etc?(()=>{const t=etcTex(f,{srgb,repeat:true});loads.push(t.ready);return t})():(()=>{let res;const pr=new Promise(r=>res=r);loads.push(pr);const t=L.load('tex/'+f,()=>{gpu.later(t);res()},undefined,()=>res());t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t})()}
const spaces={ext:new Set(),int:new Set(),stn:new Set()};
// materials made after setEnv ran (train passengers, late stations) must still get the current light: adding to a space applies it
const envNow={},lit=(m,e)=>{m.envMap=e.tex;m.envMapIntensity=e.k*(m.userData.envK??1)};
for(const n in spaces){const S=spaces[n],add=S.add;S.add=m=>{if(envNow[n]&&!S.has(m)){lit(m,envNow[n]);m.needsUpdate=true}return add.call(S,m)}}
export function setEnv(space,tex,k=1){const e=envNow[space]={tex,k};for(const m of spaces[space])lit(m,e)}
export function pbr(tex,size,o={},space='ext'){
  const{ns=1,envK,ground,window:win,...r}=o;const s=1/size,m=new THREE.MeshStandardMaterial({vertexColors:true,...r});
  if(tex){const c=T(tex+'_c.jpg',true),n=T(tex+'_n.jpg'),q=T(tex+'_r.jpg');const mk=(t)=>{const k=t.uuid+s;return cache[k]??=(()=>{const x=etc?etcClone(t):t.clone();x.repeat.set(s,s);if(etc){loads.push(x.ready);return x}loads.push(new Promise(r=>{const f=()=>t.image?(x.version++,r()):setTimeout(f,30);f()}));return x})()};
    m.map=mk(c);m.normalMap=mk(n);m.roughnessMap=mk(q);m.aoMap=m.roughnessMap;m.normalScale.set(ns,ns);m.roughness=r.roughness??1}
  if(envK!=null)m.userData.envK=envK;spaces[space].add(m);
  if(ground||win){m.onBeforeCompile=sh=>{sh.uniforms.uNight=U.night;sh.uniforms.uWet=U.wet;
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uNight,uWet;float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}');
    if(ground)sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,roughnessFactor*.32,uWet);diffuseColor.rgb*=1.-.35*uWet;');
    if(win)sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {vec2 cell=floor(vRoughnessMapUv*vec2(${win[0].toFixed(1)},${win[1].toFixed(1)}));float r=hh(cell+floor(vec2(vColor.r*200.+.5)));float g=texture2D(roughnessMap,vRoughnessMapUv).b;
      vec3 lc=mix(vec3(1.,.62,.3),vec3(.95,.9,.8),hh(cell+7.));totalEmissiveRadiance+=g*step(${(win[2]??.55).toFixed(2)},r)*uNight*lc*(.12+.9*pow(hh(cell+3.),2.))*.42;}`)};
    m.customProgramCacheKey=()=>'g'+(ground?1:0)+(win||'')}
  return m}
export function plain(color,rough=.5,metal=0,o={},space='ext'){const{envK,phys,...r}=o;const m=new(phys?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial)({color,roughness:rough,metalness:metal,vertexColors:true,...r});if(envK!=null)m.userData.envK=envK;spaces[space].add(m);return m}
export function glass(color,o={},space='ext'){const m=new THREE.MeshPhysicalMaterial({color,roughness:.03,metalness:0,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide,specularIntensity:1,...o});m.forceSinglePass=true;m.userData.order=5;m.userData.noCast=true;spaces[space].add(m);return m}
export function glow(color,k=1){const m=new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(k),toneMapped:true});m.userData.noCast=true;return m}
export const register=(m,space)=>{const s=spaces[space];s.add(m);if(m.transparent&&m.side===THREE.DoubleSide)m.forceSinglePass=true;const off=()=>{s.delete(m);m.removeEventListener('dispose',off)};m.addEventListener('dispose',off);return m};
export const texture=T;
let M=null;
export function mats(){return M??=(()=>{const w={ground:true};return{
  ballast:pbr('ballast',1.7,{ns:1.2,...w}),concrete:pbr('concrete',3,w),concreteD:pbr('concrete',3,{color:'#8c8a86',...w}),asphalt:pbr('asphalt',2,w),brick:pbr('brick',1.4,{}),slabs:pbr('slabs',1.8,w),tactile:pbr('tactile',.8,w),
  segments:pbr('segments',4.8,{ns:1},'stn'),conT:pbr('concrete',4,{color:'#9c9994'},'stn'),terrazzo:pbr('terrazzo',1.2,{},'stn'),tactileU:pbr('tactile',.8,{},'stn'),enamel:pbr('enamel',2,{ns:.35},'stn'),slab:pbr('concrete',4,{color:'#77746f'},'stn'),
  steel:plain('#8b9094',.42,.85),galv:plain('#9aa0a3',.55,.7),rail:plain('#5b4a40',.75,.4),railTop:plain('#c9ccce',.18,1),railU:plain('#4c423b',.75,.4,{},'stn'),railTopU:plain('#c9ccce',.18,1,{},'stn'),black:plain('#15171a',.5,.1),blackU:plain('#15171a',.5,.1,{},'stn'),yellow:plain('#ffc800',.35,0),yellowU:plain('#ffc800',.35,0,{},'stn'),white:plain('#e9eae8',.45,0),paint:plain('#ffffff',.5,0),paintU:plain('#ffffff',.45,0,{},'stn'),steelU:plain('#a9adb0',.32,.9,{},'stn'),
  wood:plain('#6b4d33',.75,0),glassS:glass('#4a5753',{opacity:.12}),sleeper:pbr('concrete',2.6,{color:'#b9b4aa',...w}),wire:plain('#3b2a20',.6,.6),
}})()}
