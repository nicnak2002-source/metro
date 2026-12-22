// Google Photorealistic 3D Tiles: the real city as photographed from the air, streamed while you play with the player's own key.
// Nothing is stored. Google's attribution is always shown while tiles are on screen.
import * as THREE from 'three';
import {NET} from './net.js';
import {osgb,wgs} from './osgb.js';
import {COR,corridor,corridorClip} from './corridor.js';
let T=null,lib=null,scene=null,renderer=null,dy=-50.2,cal=0,plug=null,err='';const tint={value:new THREE.Color(1,1,1)},AT=[];
export const city={on:false,get ready(){if(!T||!T.visibleTiles.size)return false;if(T.loadProgress>.6)T.seen=true;return !!T.seen},get error(){return err}};
export async function startCity(sc,r,key){
  stopCity();err='';scene=sc;renderer=r;lib??=await import('../vendor/tiles3d.min.js');const{TilesRenderer,GoogleCloudAuthPlugin,GLTFExtensionsPlugin,TileCompressionPlugin,TilesFadePlugin,UnloadTilesPlugin,DRACOLoader}=lib;
  T=new TilesRenderer();T.registerPlugin(plug=new GoogleCloudAuthPlugin({apiToken:key,autoRefreshToken:true}));const dl=new DRACOLoader().setDecoderPath('vendor/draco/');T.registerPlugin(new GLTFExtensionsPlugin({dracoLoader:dl}));T.registerPlugin(new TileCompressionPlugin());T.registerPlugin(new UnloadTilesPlugin());T.registerPlugin(new TilesFadePlugin());
  T.errorTarget=12;T.lruCache.maxBytesSize=9e8;T.group.matrixAutoUpdate=false;
  T.addEventListener('load-model',({scene:m})=>m.traverse(o=>{if(!o.isMesh)return;const a=o.material,b=new THREE.MeshBasicMaterial({map:a.map,fog:true});if(b.map){b.map.anisotropy=8}const f=b.onBeforeCompile;b.onBeforeCompile=(s,q)=>{f?.call(b,s,q);s.uniforms.cT=tint;s.fragmentShader='uniform vec3 cT;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=cT;')};corridorClip(b,'out');a.dispose();o.material=b;o.receiveShadow=false}));
  T.addEventListener('load-error',e=>{err=String(e.error?.message||e.error||'could not load')});
  scene.add(T.group);city.on=true;cal=0}
export function stopCity(){if(T){scene.remove(T.group);T.dispose();T=null}city.on=false;COR.on.value=0}
const F=new THREE.Matrix4(),A=new THREE.Matrix4(),ray=new THREE.Raycaster();let last=[1e9,1e9];
function anchor(x,z){ // re-seat the globe under the player so earth curvature and grid convergence stay negligible
  const E=x+NET.origin[0],N=NET.origin[1]-z,[la,lo]=wgs(E,N),[e1,n1]=osgb(la+.001,lo),[e0,n0]=osgb(la,lo),r=Math.PI/180;const c=Math.atan2(e1-e0,n1-n0);
  lib.WGS84_ELLIPSOID.getEastNorthUpFrame(la*r,lo*r,0,F);F.invert(); // ECEF -> E,N,U
  const cs=Math.cos(c),sn=Math.sin(c);A.set(cs,sn,0,x, 0,0,1,dy, sn,-cs,0,z, 0,0,0,1);T.group.matrix.multiplyMatrices(A,F);T.group.updateMatrixWorld(true)}
export function updateCity(cam,ground,day,exterior=true){if(!T)return;const p=cam.position;
  if(Math.hypot(p.x-last[0],p.z-last[1])>150){last=[p.x,p.z];anchor(p.x,p.z)}corridor(p.x,p.z);
  tint.value.setRGB(.012+day*1.0,.014+day*1.0,.022+day*1.0);T.group.visible=exterior;T.setCamera(cam);T.setResolutionFromRenderer(cam,renderer);T.update();COR.on.value=city.ready?1:0;
  if(cal<6&&city.ready&&(cal+=.02)%1<.02){const d=[];for(let i=0;i<12;i++){const a=i*.524,x=p.x+Math.cos(a)*60,z=p.z+Math.sin(a)*60;ray.set(new THREE.Vector3(x,900,z),new THREE.Vector3(0,-1,0));ray.firstHitOnly=true;const h=ray.intersectObject(T.group,true);if(h.length)d.push(h[0].point.y-ground(x,z))}
    if(d.length>5){d.sort((a,b)=>a-b);const m=d[Math.floor(d.length*.3)];if(Math.abs(m)<30){dy-=m;anchor(p.x,p.z)}}}}
export function cityCredit(){if(!T)return'';AT.length=0;plug.getAttributions(AT);return AT.map(a=>a.value).filter(Boolean).join('; ')}
