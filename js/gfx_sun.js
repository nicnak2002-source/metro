// Sun shadows in three nested maps around the camera, penumbra that widens with distance from the caster,
// plus short screen-space contact shadows. Works on the scene's own DirectionalLight; no calls needed elsewhere.
import {lite} from './lite.js';
import * as THREE from 'three';
import {HOOKS} from './gfx_shared.js';
const C=THREE.ShaderChunk,NB=lite?5:7,NF=lite?9:16;
// headlight: dipped-beam falloff, no burnt-out ballast right in front of the train, soft cone edge
{const a='light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );',s=C.lights_pars_begin;if(!s.includes(a))console.warn('gfx: headlight patch did not apply');C.lights_pars_begin=s.replace(a,a+'\n\t\t\tlight.color *= .34 * sqrt( spotAttenuation ) * lightDistance * lightDistance / ( lightDistance * lightDistance + 45. );')}
C.shadowmap_pars_fragment+=`
#ifndef GF_A
#define GF_A
uniform highp vec4 gfA;
#endif
#if NUM_DIR_LIGHT_SHADOWS > 0
float gfIgn(float k){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+gfA.y+k));}
float gfPcss(sampler2D m,vec2 size,float bias,float rad,vec3 c,vec2 g){
  c.z+=bias-(abs(g.x)+abs(g.y))*.75/size.x;if(c.z>=1.)return 1.;float a=gfIgn(0.)*6.2831853,px=1./size.x;vec2 r=vec2(cos(a),sin(a));mat2 M=mat2(r.x,r.y,-r.y,r.x);
  if(rad<=0.){float s=0.;for(int i=0;i<4;i++){float f=(float(i)+.5)*.7853982*2.;vec2 o=M*vec2(cos(f),sin(f))*px*1.1;s+=step(c.z+min(0.,dot(o,g)),unpackRGBAToDepth(texture2D(m,c.xy+o)));}return s*.25;}
  float w=clamp(rad*.10,2.*px,.03),b=0.,n=0.;for(int i=0;i<${NB};i++){float t=sqrt((float(i)+.5)/${NB}.),f=float(i)*2.3999632;vec2 o=M*vec2(cos(f),sin(f))*t*w;float d=unpackRGBAToDepth(texture2D(m,c.xy+o));if(d<c.z+min(0.,dot(o,g))-1e-5){b+=d;n+=1.;}}
  if(n<.5)return 1.;w=clamp((c.z-b/n)*rad,1.1*px,.03);float s=0.;for(int i=0;i<${NF};i++){float t=sqrt((float(i)+.5)/${NF}.),f=float(i)*2.3999632+1.;vec2 o=M*vec2(cos(f),sin(f))*t*w;s+=step(c.z+min(0.,dot(o,g)),unpackRGBAToDepth(texture2D(m,c.xy+o)));}return s/${NF}.;}
// depth slope of the receiving plane across the map, so wide kernels do not shadow the surface itself
vec2 gfSlope(vec3 x,vec3 y){float d=x.x*y.y-x.y*y.x;vec2 g=vec2(y.y*x.z-x.y*y.z,x.x*y.z-y.x*x.z)/(abs(d)<1e-14?1e-14:d);return clamp(g,-3.,3.);}
#ifdef GF_SSR
float gfContact(vec3 P,vec3 L,vec3 N){float z=-P.z;P+=N*(.006+.0022*z);if(gfA.x<.5||z>45.)return 1.;mat4 M=gfPS;if(all(lessThan(abs((gfCar*vec4(P,1.)).xyz),gfB.xyz)))M=gfPM;float len=min(.10+.014*z,.6);vec4 a=M*vec4(P,1.),b=M*vec4(P+L*len,1.);if(a.w<.05||b.w<.05)return 1.;
  float ig=gfIgn(.37);for(int i=0;i<9;i++){vec4 q=mix(a,b,(float(i)+.25+ig)/9.5);vec2 u=q.xy/q.w*.5+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 1.;float dz=q.w-texture2D(gfD,u).r;if(dz>.012+.0022*z&&dz<len*.55+.03)return smoothstep(30.,45.,z);}return 1.;}
#endif
#endif
`;
// lamps that are switched off, or too far away to reach this point, are not worked out at all
function dark(s){let n=0;for(const[k,f]of[['point','PointLight'],['spot','SpotLight']]){const a=`get${f}Info( ${k}Light, geometryPosition, directLight );`,b='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<0)continue;s=s.slice(0,i)+`if( dot( ${k}Light.color, vec3( 1. ) ) > 0. ){ `+s.slice(i,j)+'if( directLight.visible ) '+b+' }'+s.slice(j+b.length);n++}if(n<2)console.warn('gfx: lamp patch did not apply');return s}
// the first (smallest) map that contains the point lights it; a noisy border hides the change of map
{const f='#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )',s=C.lights_fragment_begin,i=s.indexOf(f),j=s.indexOf('#if ( NUM_RECT_AREA_LIGHTS');if(i<0||j<0)console.warn('gfx: cascade patch did not apply');else
C.lights_fragment_begin=dark(s.slice(0,i))+`#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	bool gfDone=dot(directionalLights[0].color,vec3(1.))<=0.;vec3 gfN0=normalize(cross(dFdx(geometryPosition),dFdy(geometryPosition)));
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;vec3 gfC3,gfX,gfY;float gfEd=.985-.05*gfIgn(.71);
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		gfX=dFdx(vDirectionalShadowCoord[ i ].xyz);gfY=dFdy(vDirectionalShadowCoord[ i ].xyz);
		if(!gfDone){gfC3=vDirectionalShadowCoord[ i ].xyz/vDirectionalShadowCoord[ i ].w;bool gfIn=max(abs(gfC3.x*2.-1.),abs(gfC3.y*2.-1.))<gfEd;
		if(gfIn||UNROLLED_LOOP_INDEX==NUM_DIR_LIGHTS-1){gfDone=true;directionalLight = directionalLights[ i ];getDirectionalLightInfo( directionalLight, directLight );directionalLightShadow = directionalLightShadows[ i ];
		if(gfIn&&receiveShadow&&dot(geometryNormal,directLight.direction)>-.2){directLight.color*=gfPcss( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, gfC3, gfSlope(gfX,gfY) );
		#ifdef GF_SSR
		directLight.color*=gfContact(geometryPosition,directLight.direction,gfN0);
		#endif
		}
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );}}
		#else
		if(!gfDone){gfDone=true;directionalLight = directionalLights[ i ];getDirectionalLightInfo( directionalLight, directLight );RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );}
		#endif
	}
	#pragma unroll_loop_end
#endif
`+s.slice(j)}
// half width of each map in metres, per quality tier, and how often it is redrawn
const T=[[[45,1024,1]],lite?[[22,1536,1],[110,1536,5]]:[[22,2048,1],[110,2048,3]],[[14,2048,1],[58,2048,2],[300,2048,16]]];
export const SUN={lights:[],on:false};
const V=new THREE.Vector3(),W=new THREE.Vector3(),M=new THREE.Matrix4(),Z=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
let n=0,key='',far=[],mid=[],off=[];
// small and interior meshes stay out of the wide maps, where they would be under a texel or hidden by the bodyshell
function sort(scene,sky){far=[];mid=[];const it=sky?.rts?.int?.texture;scene.traverse(o=>{if(!o.isMesh||!o.castShadow)return;const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();const e=o.matrixWorld.elements,r=g.boundingSphere.radius*Math.hypot(e[0],e[1],e[2]),m=Array.isArray(o.material)?o.material[0]:o.material,ins=it&&m?.envMap===it;if(r<1.6||ins)far.push(o);if(r<.55||ins)mid.push(o)})}
// three.js uses one depth material for everything solid, and works out its shader again each time a repeated thing follows a single one or the other way
// round, with or without a picture and seen from one side or both, whichever comes first. A material for each sort of thing keeps to one shader, without pictures.
const DEP={},none={get:()=>null,set(){}};
function solidDepth(o){const m=Array.isArray(o.material)?o.material[0]:o.material;if(!m||m.displacementMap||m.alphaTest>0&&(m.map||m.alphaMap))return undefined;const k=(m.shadowSide??[1,0,2][m.side])+(o.isInstancedMesh?o.instanceColor?'ic':'i':o.isBatchedMesh?o._colorsTexture?'bc':'b':'o');
  return DEP[k]??=Object.defineProperties(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),{map:none,alphaMap:none,alphaTest:{get:()=>0,set(){}}})}
Object.defineProperty(THREE.Mesh.prototype,'customDepthMaterial',{configurable:true,get(){return this._depth??solidDepth(this)},set(v){this._depth=v}});
// the maps were used for something else: draw both again
export const sunAgain=()=>{n=0};
export function sunDone(){for(const o of off)o.castShadow=true;off=[]}
// the depth used while drawing a shadow map is of no use afterwards: three.js clears needsUpdate at the moment the map is finished and still in place
let GLC=null;export const sunGL=g=>{GLC=g};
function frugal(s){let v=s.needsUpdate;Object.defineProperty(s,'needsUpdate',{configurable:true,get:()=>v,set(x){if(v&&!x&&GLC&&s.map)GLC.invalidateFramebuffer(GLC.FRAMEBUFFER,[GLC.DEPTH_ATTACHMENT]);v=x}})}
function filter(l,i){const s=l.shadow;if(s.gfI===i)return;if(!Object.getOwnPropertyDescriptor(s,'needsUpdate')?.get)frugal(s);s.gfI=i;const f=Object.getPrototypeOf(s).updateMatrices;s.updateMatrices=function(x){sunDone();const L=s.gfI===2?far:s.gfI===1?mid:null;if(L)for(const o of L)if(o.castShadow){o.castShadow=false;off.push(o)}return f.call(this,x)}}

export function sunShadows(scene,cam,sky){const sun=scene.children.find(o=>o.isDirectionalLight&&!o.userData.gfx);if(!sun)return;const G=globalThis.G||{},t=T[G.tier??2],L=SUN.lights;
  if(sky){const l=sky.light,k=sun.userData.k;const r=k>0?Math.min(1,sun.intensity/k):1;sun.color.copy(l.color);sun.intensity=l.k*r;sun.userData.k=l.k;if(sun.intensity<.01)sun.intensity=0}
  const kk=t.length+':'+sun.uuid;if(kk!==key){key=kk;for(const l of L.slice(1)){scene.remove(l,l.target);l.shadow.dispose();l.dispose()}L.length=0;L.push(sun);for(let i=1;i<t.length;i++){const l=new THREE.DirectionalLight('#fff',1);l.userData.gfx=true;l.castShadow=true;scene.add(l,l.target);L.push(l)}n=0}
  // underground the sun stays in place at zero: taking it away would make the graphics engine rebuild every material mid-ride
  const was=SUN.on;SUN.on=sun.intensity>.01;const back=SUN.on&&!was;W.copy(sky?sky.u.sun.value:G.sun?.dir||V.copy(sun.position).sub(sun.target.position)).normalize();cam.getWorldDirection(Z);const soft=.0093*(sky&&sky.u.cov.value>.7?4:1.25);
  M.lookAt(W,V.set(0,0,0),UP);const X=new THREE.Vector3().setFromMatrixColumn(M,0),Y=new THREE.Vector3().setFromMatrixColumn(M,1);
  if(n%16===3||n<2)sort(scene,sky);
  L.forEach((l,i)=>{filter(l,i);const[h,sz,ev]=t[i],s=l.shadow,D=i===2?1100:i===1||t.length===1?520:260;if(i){l.color.copy(sun.color);l.intensity=sun.intensity}
    if(s.mapSize.x!==sz){s.mapSize.set(sz,sz);s.map?.dispose();s.map=null}const c=s.camera;if(c.right!==h||c.far!==D){Object.assign(c,{left:-h,right:h,top:h,bottom:-h,near:1,far:D});c.updateProjectionMatrix()}
    const tx=2*h/sz;s.bias=-(.05+tx*.9)/D;s.normalBias=.012+tx*.55;s.radius=t.length>1?D*soft/(2*h):0;s.autoUpdate=false;const due=SUN.on&&(n%ev===(i===2?3:i)%ev||n<2||back||!s.map)||!l.userData.c;
    if(due){s.needsUpdate=true;V.copy(cam.position).addScaledVector(Z,h*.62);const a=Math.round(V.dot(X)/tx)*tx,b=Math.round(V.dot(Y)/tx)*tx,d=V.dot(W);V.set(0,0,0).addScaledVector(X,a).addScaledVector(Y,b).addScaledVector(W,d);l.userData.c=V.clone();l.userData.D=D}
    // direction must stay exact, so target and light always move together; a map drawn earlier keeps its own matrix
    l.target.position.copy(l.userData.c);l.position.copy(l.userData.c).addScaledVector(W,D*.62);l.updateMatrixWorld();l.target.updateMatrixWorld()});n++}
