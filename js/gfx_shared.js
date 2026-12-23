// Shared GPU state and edits to three's built-in shader chunks: aerial perspective, specular anti-aliasing,
// screen-space reflections, and the "how much of this pixel is indirect light" value that ambient occlusion needs.
import * as THREE from 'three';
const C=THREE.ShaderChunk,self=o=>{o.clone=()=>o;return o};
export const V4=(...a)=>self(new THREE.Vector4(...a)),M4=()=>self(new THREE.Matrix4());
// a render target whose texture may sit in every material's uniforms (three would otherwise refuse to clone it)
export function sharedRT(w,h,o){const r=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,type:THREE.HalfFloatType,...o});r.texture.isRenderTargetTexture=false;r.texture.version=0;self(r.texture);return r}
export const RT={half:sharedRT(2,2,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),lin:sharedRT(2,2,{type:THREE.FloatType,format:THREE.RedFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}),hz:sharedRT(128,1,{wrapS:THREE.RepeatWrapping})};
// gfA: x ssr on, y frame noise, z 1/height-scale, w camera height; gfB: car box half length, width, height, unused
export const GU={gfHz:{value:RT.hz.texture},gfSun:{value:V4(0,1,0,0)},gfA:{value:V4(0,0,1/900,0)},gfB:{value:V4()},gfC:{value:RT.half.texture},gfD:{value:RT.lin.texture},gfPS:{value:M4()},gfPM:{value:M4()},gfCar:{value:M4()}};
export const HOOKS=[];
// drawing order: solid things first (0), then shapes with holes in them from near to far, then the sky. A solid thing hides what is behind it
// before that is worked out; a shape with holes is worked out wherever nothing drawn so far hides it
export const ORD={people:1,near:2,trees:3,far:4,sky:10};
// colour of daylight for the camera's white balance, and how far to correct for it
export const DAY={c:[1,1,1],w:0};
for(const k in THREE.ShaderLib){const u=THREE.ShaderLib[k].uniforms;if(u.fogColor)for(const n of['gfHz','gfA'])u[n]=GU[n];if(u.roughness)for(const n in GU)u[n]=GU[n]}
// ---- cut-out shapes: where a whole block of pixels is clear, stop there
{const a='if ( diffuseColor.a < alphaTest ) discard;',s=C.alphatest_fragment;if(!s.includes(a))console.warn('gfx: cut-out patch did not apply');C.alphatest_fragment=s.replace(a,'float gfA0=diffuseColor.a+fwidth(diffuseColor.a);'+a+'if(gfA0<alphaTest){gl_FragColor=vec4(0.);return;}')}
// ---- aerial perspective: light scattered into the view ray takes the colour of the sky low in that direction
C.fog_pars_vertex=`#ifdef USE_FOG
varying float vFogDepth;varying vec3 vFogP;
#endif`;
C.fog_vertex=`#ifdef USE_FOG
vFogDepth=-mvPosition.z;vFogP=mvPosition.xyz*mat3(viewMatrix);
#endif`;
C.fog_pars_fragment=`#ifdef USE_FOG
uniform vec3 fogColor;varying float vFogDepth;varying vec3 vFogP;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear;uniform float fogFar;
#endif
#ifndef GF_A
#define GF_A
uniform highp vec4 gfA;
#endif
uniform sampler2D gfHz;
#endif`;
C.fog_fragment=`#ifdef USE_FOG
{
#ifdef FOG_EXP2
float gd=length(vFogP),gy=vFogP.y*gfA.z,g0=exp(-clamp(gfA.w*gfA.z,-1.,8.));
float gt=fogDensity*gd*g0*(abs(gy)>.001?(1.-exp(-gy))/gy:1.);
vec3 gT=exp(-gt*vec3(.80,.94,1.18));
#else
vec3 gT=vec3(1.-smoothstep(fogNear,fogFar,vFogDepth));float gd=1.;
#endif
vec3 gL=fogDensity>0.?texture2D(gfHz,vec2(atan(vFogP.x,-vFogP.z)*.15915494+.5,.5)).rgb:vec3(0.);
gl_FragColor.rgb=gl_FragColor.rgb*gT+gL*(1.-gT);
#ifdef OPAQUE
gl_FragColor.a=1.-(1.-gl_FragColor.a)*gT.g;
#endif
}
#endif`.replace('fogDensity>0.?','GFD>0.?');
C.fog_pars_fragment=C.fog_pars_fragment.replace('uniform float fogDensity;','uniform float fogDensity;\n#define GFD fogDensity').replace('uniform float fogNear;','uniform float fogNear;\n#define GFD 1.');
// ---- specular anti-aliasing (Tokuyoshi and Kaplanyan 2019), including the normal map
C.lights_physical_fragment=C.lights_physical_fragment.replace('material.roughness = min( material.roughness, 1.0 );',`{vec3 gx=dFdx(normal),gy=dFdy(normal);float gk=min(.5*(dot(gx,gx)+dot(gy,gy)),.18),ga=material.roughness*material.roughness;material.roughness=sqrt(sqrt(min(1.,ga*ga+gk)));}
material.roughness = min( material.roughness, 1.0 );`);
// ---- alpha of opaque pixels = 1 - share of the light that is indirect
// sun glare on paint, brick and enamel signs rolls off instead of wiping out the lettering; metal and clear glass keep theirs
C.lights_fragment_end+=`
#if defined(STANDARD)&&defined(OPAQUE)
{float gS=dot(reflectedLight.directSpecular,vec3(.2126,.7152,.0722));reflectedLight.directSpecular*=mix(1./(1.+gS*.7),1.,metalnessFactor);}
#endif
`;
C.opaque_fragment=C.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`#if defined(STANDARD)&&defined(OPAQUE)
{vec3 gI=reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular;const vec3 gW=vec3(.2126,.7152,.0722);diffuseColor.a=1.-clamp(dot(gI,gW)/max(dot(outgoingLight,gW),1e-5),0.,1.);}
#elif defined(STANDARD)&&!defined(USE_MAP)&&!defined(USE_ALPHAMAP)&&!defined(USE_TRANSMISSION)
outgoingLight+=totalSpecular*(1./max(diffuseColor.a,.03)-1.); // clear glass: its reflection is not faded by its transparency
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
// ---- reflections: march last frame's depth, read last frame's colour, else the environment map
C.envmap_physical_pars_fragment=`#ifndef GF_A
#define GF_A
uniform highp vec4 gfA;
#endif
#define GF_SSR
uniform highp vec4 gfB;uniform sampler2D gfC;uniform highp sampler2D gfD;uniform mat4 gfPS,gfPM,gfCar;
vec4 gfSSR(vec3 P,vec3 R,float rough){
  vec3 q=(gfCar*vec4(P,1.)).xyz;bool inC=all(lessThan(abs(q),gfB.xyz));mat4 M=gfPS;if(inC)M=gfPM;
  float far=mix(40.,6.,smoothstep(.1,.4,rough));if(R.z>0.)far=min(far,(-P.z-.12)/R.z);if(far<.05)return vec4(0.);
  vec4 a=M*vec4(P,1.),b=M*vec4(P+R*far,1.);if(a.w<.05||b.w<.05)return vec4(0.);
  vec3 A=vec3(a.xy/a.w*.5+.5,1./a.w),B=vec3(b.xy/b.w*.5+.5,1./b.w),D=B-A;
  vec2 e=vec2(D.x>0.?1.-A.x:-A.x,D.y>0.?1.-A.y:-A.y)/(D.xy+vec2(1e-7));float lim=min(1.,min(e.x,e.y));if(lim<=0.)return vec4(0.);
  float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+gfA.y));
  float t0=0.,t=0.,hit=0.;vec3 s;float pz=a.w;
  for(int i=0;i<18;i++){t=lim*pow((float(i)+.35+ig*.9)/18.4,1.6);s=A+D*t;float z=1./s.z,d=texture2D(gfD,s.xy).r,dz=z-d;float th=max(abs(z-pz)*1.6,.04*z+.1);
    if(dz>.012*z&&dz<th){hit=1.;break;}t0=t;pz=z;}
  if(hit<.5)return vec4(0.);
  for(int i=0;i<4;i++){float m=.5*(t0+t);s=A+D*m;if(1./s.z>texture2D(gfD,s.xy).r)t=m;else t0=m;}
  s=A+D*t;vec2 c=smoothstep(vec2(0.),vec2(.09),s.xy)*smoothstep(vec2(1.),vec2(.91),s.xy);
  vec3 k=min(textureLod(gfC,s.xy,rough*9.).rgb,vec3(12.));return vec4(k,c.x*c.y*smoothstep(.45,.25,rough)*(1.-smoothstep(.75,1.,t)));}
`+C.envmap_physical_pars_fragment.replace('return envMapColor.rgb * envMapIntensity;\n\t\t#else\n\t\t\treturn vec3( 0.0 );\n\t\t#endif\n\t}\n\t#ifdef USE_ANISO',`vec3 gE=envMapColor.rgb*envMapIntensity;
if(gfA.x>.5&&roughness<.45){vec4 gS=gfSSR(-vViewPosition,reflect(-viewDir,normal),roughness);gE=mix(gE,gS.rgb,gS.a);}
return gE;
#else
return vec3( 0.0 );
#endif
}
	#ifdef USE_ANISO`);
if(!/gfSSR\(-v/.test(C.envmap_physical_pars_fragment))console.warn('gfx: reflection patch did not apply');
