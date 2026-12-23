// Real solar position for Newcastle, physically based sky with volumetric clouds, and image-based lighting for every space.
import * as THREE from 'three';
import {Atmosphere} from './gfx_atmo.js';
import {HOOKS,ORD} from './gfx_shared.js';
import {sunShadows} from './gfx_sun.js';
export const LAT=54.974,LON=-1.613;let lastMs=Date.now();
export function sunAt(ms){lastMs=ms;const r=Math.PI/180,d=ms/864e5+2440587.5-2451545,g=(357.529+.98560028*d)*r,q=280.459+.98564736*d,L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*r,e=(23.439-.00000036*d)*r,ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L)),gmst=(18.697374558+24.06570982441908*d)%24,H=(gmst*15+LON)*r-ra,la=LAT*r;
  const el=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(H)),az=Math.atan2(-Math.sin(H),Math.tan(dec)*Math.cos(la)-Math.sin(la)*Math.cos(H));return{el,az,dir:new THREE.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el))}}
// deterministic noise for the light rigs
const rnd=s=>()=>(s=(s*16807)%2147483647)/2147483647;
// the twelve triangles of a block whose corners are numbered x + 2y + 4z
const BOX=[5,1,3,5,3,7,0,4,6,0,6,2,6,7,3,6,3,2,0,1,5,0,5,4,4,5,7,4,7,6,1,0,2,1,2,3];
export class SkyDome{
  constructor(renderer){this.r=renderer;this.u={sun:{value:new THREE.Vector3(0,1,0)},cov:{value:.45},time:{value:0},gain:{value:1},hz:{value:.7}};const A=this.atm=new Atmosphere(renderer,this.u);
    const m=new THREE.ShaderMaterial({uniforms:A.s,vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=p.xyww;}',fragmentShader:A.dome,side:THREE.BackSide,depthWrite:false,depthTest:true});
    this.mesh=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),m);this.mesh.frustumCulled=false;this.mesh.renderOrder=ORD.sky;this.scene=new THREE.Scene();this.clone=new THREE.Mesh(this.mesh.geometry,m);this.clone.frustumCulled=false;this.scene.add(this.clone);this.pm=new THREE.PMREMGenerator(renderer);this.R=renderer;this.rts={};HOOKS.push((cam,t,scene)=>scene&&sunShadows(scene,cam,this))}
  // direct sunlight that matches the sky: {color, k} for the DirectionalLight
  get light(){const c=this.u.cov.value,o=c>.97?.0:c>.8?.03:c>.3?.86:1;return{color:this.atm.sunCol,k:this.atm.sunE*o}}
  // a finished light map no longer needs its depth buffer
  flat(t){const R=this.R,p=R.properties.get(t),d=p.__webglDepthbuffer;if(d&&!Array.isArray(d)){const g=R.getContext(),o=R.getRenderTarget();R.setRenderTarget(t);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,null);R.setRenderTarget(o);g.deleteRenderbuffer(d);p.__webglDepthbuffer=undefined}return t}
  env(){this.atm.light(lastMs);this.atm.s.env.value=1;const o=this.rts.sky;this.rts.sky=this.flat(this.pm.fromScene(this.scene,0,.1,10));this.atm.s.env.value=0;o?.dispose();return this.rts.sky.texture}
  // all the blocks of a light rig are one shape, drawn with two materials that stay: nothing has to be compiled when the light changes during a ride
  rig(name,blur,near,far,fn){const s=new THREE.Scene(),o=this.rts[name],P=[],C=[],I=[],k0=new THREE.Color(),back=this.mB??=new THREE.MeshBasicMaterial({side:THREE.BackSide}),front=this.mF??=new THREE.MeshBasicMaterial({vertexColors:true});
    const bx=(w,h,d,x,y,z,c,k=1)=>{const n=P.length/3;k0.set(c).multiplyScalar(k);for(let i=0;i<8;i++){P.push(x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2);C.push(k0.r,k0.g,k0.b)}for(const i of BOX)I.push(n+i);return{}};fn(s,bx);
    for(const q of s.children){back.color.copy(q.material.color);q.material=back}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);s.add(new THREE.Mesh(g,front));
    this.rts[name]=this.flat(this.pm.fromScene(s,blur,near,far));o?.dispose();for(const q of s.children)q.geometry.dispose();return this.rts[name].texture}
  // saloon: two LED strips in a pale ceiling, window band with sky above and ground below, dark seats, speckled floor
  cabin(day,col,name='int'){const R=rnd(77);return this.rig(name,.012,.05,60,(s,bx)=>{const wall=.20+day*.16,L=15,Q=.8-.43*day,b0=bx;bx=(w,h,d,x,y,z,c,k=1)=>b0(w,h,d,x,y,z,c,k*Q);
    const room=new THREE.Mesh(new THREE.BoxGeometry(2.66,2.3,L*2),new THREE.MeshBasicMaterial({color:new THREE.Color('#8d8f90').multiplyScalar(wall*2.5*Q),side:THREE.BackSide}));s.add(room);
    bx(2.6,.05,L*2,0,-1.12,0,'#5c5f62',.55+day*.45);bx(2.6,.03,L*2,0,1.12,0,'#dcdcd8',.50+day*.12);bx(.62,.02,L*2,0,1.10,0,'#24262a',.8);
    for(const x of[-.68,.68]){bx(.11,.02,L*2-.4,x,1.09,0,'#fff4e6',13);bx(.34,.015,L*2-.4,x,1.10,0,'#f3f0ea',.95)}
    const sk=new THREE.Color(col),q=.25+.9*day;for(const x of[-1.3,1.3]){for(let z=-L+1;z<=L-1;z+=2.4){const w=1.75+(R()-.5)*.1;
        bx(.02,.50,w,x,.50,z,'#'+sk.getHexString(),day*1.25+.004);bx(.02,.34,w,x,.08,z,'#8a8f86',day*.50+.003);bx(.03,.05,w,x*.995,.77,z,'#17191b',.5);
        bx(.40,.62,1.5,x*.80,-.52,z+.1,'#3a3f45',.75+day*.35);bx(.05,.34,.6,x*.98,.95,z+(R()-.5),['#d8a900','#14506b','#e8e6e0'][R()*3|0],.35*q+.1)}
      for(let z=-L+2.2;z<L;z+=4.8){bx(.03,1.9,.035,x*.62,0,z,'#ffc400',.30+.22*day)}}
    for(let i=0;i<14;i++){const z=(R()<.5?-1:1)*(1.6+R()*11);bx(.34,1.1+R()*.3,.3,(R()-.5)*1.7,-.35,z,['#2b3546','#3c2f2c','#4d5054','#26352d','#54414f'][R()*5|0],.32+day*.18)}
    for(const z of[-L,L])bx(2.6,2.2,.05,0,0,z,'#5a5d60',.35)})}
  // running tunnel: dark lining, one bulkhead lamp every 20 m with its pool on the wall, wet invert, cable runs
  tunnel(){if(this.rts.tun)return this.rts.tun.texture;const R=rnd(5);return this.rig('tun',.02,.05,120,(s,bx)=>{s.add(new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,110,24,1,true).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:'#1d1b18',side:THREE.BackSide})));bx(4.4,.1,110,0,-1.7,0,'#110f0d');for(const x of[-2.35,2.35])for(let k=0;k<4;k++)bx(.05,.05,110,x,-.3+k*.16,0,'#0b0b0b');
    for(let z=-50;z<=50;z+=20){bx(.12,.12,1.15,-2.15,1.35,z,'#fff0d6',20);for(let i=0;i<5;i++){const m=bx(.02,1.1+i*.55,1.6+i*1.1,-2.45-i*.012,1.1,z,'#6b5a45',1.15/(1+i*1.1));m.renderOrder=-i}bx(1.2,.02,3.2,-1.4,-1.62,z,'#3a3026',.55);bx(.02,1.3,3,2.5,.6,z,'#2a251e',.9)}
    for(let i=0;i<10;i++)bx(.1,.25,.4,(R()<.5?-1:1)*2.3,R()*1.6-.6,(R()-.5)*60,'#2d2c2a',.6)})}
  // deep-level platform: two continuous light lines, pale enamel wall with colour panels, dark track bed, polished floor
  hall(){if(this.rts.hall)return this.rts.hall.texture;const R=rnd(9);return this.rig('hall',.008,.05,140,(s,bx)=>{s.add(new THREE.Mesh(new THREE.BoxGeometry(8.2,5,110),new THREE.MeshBasicMaterial({color:new THREE.Color('#6f6d69').multiplyScalar(.85),side:THREE.BackSide})));
    bx(4.6,.1,110,1.8,-1.66,0,'#8a867e',.72);bx(3.4,.1,110,-2.4,-2.4,0,'#1f1c19',.8);bx(8,.05,110,0,2.42,0,'#9b9993',.62);
    for(const x of[-4,4])for(let z=-54;z<54;z+=1.8){const c=R();bx(.05,2.7,1.78,x,-.15,z,c<.80?'#c9c7bf':['#e07a10','#1f58a8','#1f7a3c','#c9281e','#e8b400'][R()*5|0],.52+R()*.06);}
    for(const x of[-.6,2.6]){bx(.18,.05,106,x,2.2,0,'#fff3e0',15);bx(.7,.03,106,x,2.32,0,'#e6e1d6',.95)}
    for(let i=0;i<12;i++)bx(.4,1.65,.32,1.6+R()*1.8,-.8,(R()<.5?-1:1)*(2.5+R()*30),['#23272e','#3a2c2a','#2c3a33'][R()*3|0],.5);bx(1.6,.35,.12,1.8,1.6,9,'#100d08',1);bx(1.2,.2,.02,1.8,1.6,8.9,'#ff9a10',1.2)})}
}
