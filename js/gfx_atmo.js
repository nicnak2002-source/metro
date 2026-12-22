// Physically based sky: Rayleigh, Mie and ozone single scattering with a multiple-scattering term, raymarched clouds
// stored in a direction map that is refreshed a few tiles per frame, sun, moon, stars and city glow.
import * as THREE from 'three';
import {light} from './lite.js';
import {RT,GU,HOOKS,DAY} from './gfx_shared.js';
const V3=THREE.Vector3;
export const S0=11.5; // sunlight above the atmosphere, in scene units
const ATM=`const float RG=6360e3,RA=6460e3;const vec3 BR=vec3(5.802,13.558,33.1)*1e-6,BO=vec3(.65,1.881,.085)*1e-6;uniform float haze;
vec2 sph(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 dens(float h){return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25e3)/15e3));}
vec3 ext(vec3 q){return BR*q.x+vec3(4.4e-6*haze)*q.y+BO*q.z;}
vec3 trans(vec3 p,vec3 l){float r=length(p),mu=dot(p,l)/r,hor=-sqrt(max(0.,1.-RG*RG/(r*r)));float vis=smoothstep(-.006,.012,mu-hor);if(vis<=0.)return vec3(0.);float L=sph(p,l,RA).y,t=0.;vec3 o=vec3(0.);for(int i=0;i<10;i++){float a=float(i)/10.,b=float(i+1)/10.;a*=a;b*=b;vec3 q=p+l*L*mix(a,b,.5);o+=ext(dens(max(0.,length(q)-RG)))*L*(b-a);}return exp(-o)*vis;}
`;
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const LUTF=ATM+`varying vec2 vUv;uniform float se;uniform float S;
void main(){float az=vUv.x*3.14159265,v=vUv.y*2.-1.,el=v*abs(v)*1.5707963;vec3 d=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),l=vec3(0.,sin(se),cos(se)),o=vec3(0.,RG+80.,0.);
  float L=sph(o,d,RA).y;vec2 g=sph(o,d,RG);bool gr=g.x>0.&&g.x<1e8;if(gr)L=g.x;float mu=dot(d,l),pr=.0596831*(1.+mu*mu),gg=.80,pm=.0795775*mix(pow((1.-gg*gg),1.)/pow(1.+gg*gg-2.*gg*mu,1.5),1.,.12);
  vec3 T=vec3(1.),c=vec3(0.);for(int i=0;i<36;i++){float a=float(i)/36.,b=float(i+1)/36.;a*=a;b*=b;float t=L*mix(a,b,.5),ds=L*(b-a);vec3 p=o+d*t;float h=max(0.,length(p)-RG);vec3 q=dens(h),e=ext(q),ts=trans(p,l);vec3 sr=BR*q.x;float sm=3.996e-6*haze*q.y;
    float su=dot(p/length(p),l);vec3 up=normalize(p),lm=normalize(l+up*max(0.,.16-su));vec3 ms=trans(p,lm)*smoothstep(-.16,.22,su)*vec3(.088,.10,.112);
    vec3 s=(sr*pr+vec3(sm*pm))*ts+(sr+vec3(sm))*ms*.32;vec3 st=exp(-e*ds);c+=T*s*(1.-st)/max(e,vec3(1e-12));T*=st;}
  if(gr){vec3 n=normalize(o+d*L);c+=T*trans(n*(RG+5.),l)*max(0.,dot(n,l))*vec3(.13,.13,.115)/3.14159;}
  gl_FragColor=vec4(c*S,1.);}`;
export const SKYFN=`uniform sampler2D tL;uniform vec3 sun;
vec3 sky0(vec3 d){float el=asin(clamp(d.y,-1.,1.))/1.5707963,v=sign(el)*sqrt(abs(el))*.5+.5;vec2 s=normalize(sun.xz+vec2(1e-6)),h=normalize(d.xz+vec2(1e-6));float a=acos(clamp(dot(s,h),-1.,1.))/3.14159265;return texture2D(tL,vec2(mix(.5/64.,1.-.5/64.,a),v)).rgb;}`;
const NOISE=`varying vec2 vUv;uniform float z;
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float wor(vec3 p,float f){p*=f;vec3 i=floor(p),q=fract(p);float m=1.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){vec3 o=vec3(x,y,k),r=o+h3(mod(i+o,f)+f*3.1)-q;m=min(m,dot(r,r));}return 1.-sqrt(m);}
float g1(vec3 i,vec3 q,vec3 o,float f){return dot(h3(mod(i+o,f)+f*7.7)*2.-1.,q-o);}
float per(vec3 p,float f){p*=f;vec3 i=floor(p),q=fract(p),u=q*q*q*(q*(q*6.-15.)+10.);
  return mix(mix(mix(g1(i,q,vec3(0,0,0),f),g1(i,q,vec3(1,0,0),f),u.x),mix(g1(i,q,vec3(0,1,0),f),g1(i,q,vec3(1,1,0),f),u.x),u.y),mix(mix(g1(i,q,vec3(0,0,1),f),g1(i,q,vec3(1,0,1),f),u.x),mix(g1(i,q,vec3(0,1,1),f),g1(i,q,vec3(1,1,1),f),u.x),u.y),u.z);}
void main(){vec3 p=vec3(vUv,z);float pf=0.,a=.5;for(float f=4.;f<40.;f*=2.){pf+=a*per(p,f);a*=.55;}pf=clamp(pf*1.05+.5,0.,1.);
  float w1=wor(p,4.)*.625+wor(p,8.)*.25+wor(p,16.)*.125,w2=wor(p,8.)*.625+wor(p,16.)*.25+wor(p,32.)*.125,w3=wor(p,16.)*.7+wor(p,32.)*.3;
  gl_FragColor=vec4(clamp((pf-(1.-w1)*.42)/(1.-(1.-w1)*.42)*1.25,0.,1.),w2,w3,pf);}`;
// direction map: x azimuth, y sqrt(elevation)
const DMAP=`const float CR=6360e3;vec3 mapDir(vec2 u){float a=(u.x-.5)*6.2831853,e=u.y*u.y*1.5707963;return vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e));}
vec2 dirMap(vec3 d){return vec2(atan(d.x,-d.z)*.15915494+.5,sqrt(asin(clamp(d.y,0.,1.))/1.5707963));}`;
const CLOUD=`precision highp sampler3D;varying vec2 vUv;uniform sampler3D tN;${SKYFN}${DMAP}
uniform float cov,time,night;uniform vec3 sunC,amb,moon,moonC,city,ovc;uniform vec2 org;
const float H0=1050.,H1=2350.;
float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float cdens(vec3 p,float h,bool det){vec3 q=vec3(p.xz+org,p.y).xzy;vec4 n=texture(tN,q*vec3(1./3300.,1./5200.,1./3300.));float big=texture(tN,vec3(q.x/16000.,.37,q.z/16000.)).a;
  float cv=clamp(cov*1.02+(big-.5)*.9,0.,1.);float g=smoothstep(0.,.10,h)*smoothstep(1.,.30,h*mix(1.5,1.,cv));float b=clamp((n.r*g-(1.-cv))/max(cv,.05),0.,1.);if(b<=0.||!det)return b*.8;
  vec4 m=texture(tN,q/820.);vec4 m2=texture(tN,q/270.);m.b=mix(m.b,m2.g,.6);float e=mix(1.-m.g,m.g,clamp(h*5.,0.,1.))*.7+m.b*.3;return clamp((b-(1.-e)*.58)/(1.-(1.-e)*.58),0.,1.);}
float hg(float m,float g){return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
void main(){vec3 d=mapDir(vUv);d.y=max(d.y,.002);d=normalize(d);vec3 o=vec3(0.,CR+60.,0.);float B=dot(o,d);
  float t0=-B+sqrt(B*B-dot(o,o)+(CR+H0)*(CR+H0)),t1=-B+sqrt(B*B-dot(o,o)+(CR+H1)*(CR+H1));t1=min(t1,t0+9000.);
  vec3 L=vec3(0.);float T=1.,ig=hash(gl_FragCoord.xy);vec3 sk=sky0(vec3(d.x,max(d.y,.02),d.z));float dist=t0;float ov=smoothstep(.74,.93,cov);
  if(ov<1.){float mu=dot(d,sun),mm=dot(d,moon);float ph=min(mix(hg(mu,.58),hg(mu,-.15),.5),.16)+.022,pm=mix(hg(mm,.7),.08,.4);float ds=(t1-t0)/44.,wd=0.,ws=1e-4;
    for(int i=0;i<44;i++){float t=t0+(float(i)+ig)*ds;vec3 p=o+d*t;float r=length(p),h=(r-CR-H0)/(H1-H0);vec3 q=vec3(d.x*t,h*(H1-H0),d.z*t);float k=cdens(q,h,true);if(k>.003){
      float od=0.,st=55.;vec3 lq=q;vec3 ld=sun.y>-.03?normalize(sun+vec3(0,.04,0)):moon;for(int j=0;j<6;j++){lq+=ld*st;float lh=lq.y/(H1-H0);if(lh>1.||lh<0.)break;od+=cdens(lq,lh,j<2)*st;st*=1.7;}
      float s=.034*k,tau=od*.034;float be=(exp(-tau)+.32*exp(-tau*.28)+.10*exp(-tau*.07))*mix(1.,1.-exp(-tau*1.6-k*2.5),.35);
      vec3 li=sunC*be*ph*2.3+moonC*be*pm*2.3+amb*(.30+.70*h)+city*(1.-h*.8);float a=exp(-s*ds);L+=T*(1.-a)*li;wd+=t*T*(1.-a);ws+=T*(1.-a);T*=a;if(T<.01)break;}}
    dist=wd/ws;T=clamp((T-.01)/.99,0.,1.);}
  float ha=exp(-dist/42000.);L=L*ha+sk*(1.-ha)*(1.-T);
  // high thin cirrus in clear and broken skies
  {float tc=-B+sqrt(B*B-dot(o,o)+(CR+8500.)*(CR+8500.));vec2 q=(d.xz*tc+org*.4)/26000.;vec2 w=vec2(texture(tN,vec3(q*.7,.13)).a,texture(tN,vec3(q*.7,.63)).a)-.5;float f=texture(tN,vec3(q*vec2(1.1,1.7)+w*.9,.2)).a*.65+texture(tN,vec3(q*vec2(3.6,5.)+w*1.9,.7)).a*.35;float a=smoothstep(.50,.82,f)*.24*(1.-ov)*exp(-tc/90000.);float mu=dot(d,sun);L+=T*a*(sunC*(.05+.35*min(hg(mu,.5),.3))+amb*.9+city*.3);T*=1.-a;}
  if(ov>0.){vec2 q=d.xz/(d.y+.055)*1.25+org/3000.;float n=texture(tN,vec3(q*.085,.3)).a*.55+texture(tN,vec3(q*.23,.6)).a*.3+texture(tN,vec3(q*.61,.1)).a*.15;float fd=smoothstep(.0,.22,d.y);
    float w=(n-.5)*mix(1.1,1.7,smoothstep(.95,1.,cov));vec3 c=ovc*(1.+2.*d.y)/3.*(1.+w*fd);float mu=max(0.,dot(d,sun));c*=1.+.35*pow(mu,6.)*(1.-smoothstep(.96,1.,cov));c+=city*1.3*(1.-.45*d.y)*(1.+w);L=mix(L,c,ov);T=mix(T,0.,ov);}
  gl_FragColor=vec4(L,T);}`;
const DOME=`precision highp sampler3D;varying vec3 vD;uniform sampler3D tN;uniform float gain,env,xf,night,time;uniform vec3 moon,moonC,city,sunC,gnd,sunP;uniform sampler2D tC0,tC1;uniform vec4 m0,m1;uniform vec2 wnd;uniform float cov;
#define cv cov
${SKYFN}${DMAP}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
vec4 bic(sampler2D t,vec2 u){vec2 s=vec2(textureSize(t,0)),p=u*s-.5,i=floor(p),f=p-i;vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3;vec2 g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0+.0)/s,b=(i+1.5+w3/g1)/s;a+=vec2(0.);
  return (texture(t,vec2(a.x,a.y))*g0.x+texture(t,vec2(b.x,a.y))*g1.x)*g0.y+(texture(t,vec2(a.x,b.y))*g0.x+texture(t,vec2(b.x,b.y))*g1.x)*g1.y;}
vec4 cl(sampler2D t,vec3 d,vec4 m){vec2 p=d.xz/max(d.y,.03)*1500.+m.xy;vec3 q=normalize(vec3(p.x,1500.,p.y));q=mix(d,q,smoothstep(.02,.07,d.y));return bic(t,dirMap(normalize(q)));}
void main(){vec3 d=normalize(vD);vec3 u=vec3(d.x,max(d.y,0.),d.z);vec3 c=sky0(normalize(u+vec3(0,.004,0)));float up=max(d.y,0.);
  float mu=dot(d,sun);
  c+=city*vec3(1.25,1.,.85)*(1.6*exp(-up*7.)+.28)+vec3(.0013,.0021,.0040)*night;
  if(env<.5){float r=length(cross(d,sun))+step(mu,0.);c+=sunP*(smoothstep(.00505,.0044,r)*900.*(1.-.55*pow(clamp(r/.00465,0.,1.),2.4)));
    vec3 mr=normalize(cross(vec3(0,1,0),moon)),mup=cross(moon,mr);vec2 q=vec2(dot(d,mr),dot(d,mup))/.0052;float q2=dot(q,q);if(dot(d,moon)>0.&&q2<1.25){float z=sqrt(max(0.,1.-min(q2,1.)));vec3 n=normalize(-moon*z+mr*q.x+mup*q.y);float lit=smoothstep(-.02,.12,dot(n,sun));float al=.55+.6*vn(q*2.3+7.)*vn(q*1.1+3.)+.25*(vn(q*7.)-.5);c+=moonC*26.*al*(lit+.01)*smoothstep(1.12,.9,q2);}
    c+=moonC*.05*pow(max(0.,dot(d,moon)),420.);
    if(night>0.&&d.y>0.){vec3 a=abs(d);vec2 f=(a.x>a.y&&a.x>a.z?d.yz/a.x:a.y>a.z?d.xz/a.y:d.xy/a.z)*95.;vec2 i=floor(f);float r2=h2(i+7.3);if(r2>.955){vec2 o=vec2(h2(i+1.7),h2(i+5.1))*.7+.15;float m=pow((r2-.955)/.045,7.);float s=exp(-dot(f-i-o,f-i-o)*max(260.,420.-m*200.));c+=mix(vec3(1.,.82,.62),vec3(.75,.86,1.),h2(i+2.2))*s*(.05+m*.55)*night*smoothstep(.03,.4,d.y);}}}
  if(d.y>0.){vec2 fp=(d.xz/max(d.y,.03)*1500.+wnd);float fa=smoothstep(.04,.22,d.y);vec3 n1=texture(tN,vec3(fp/900.,.21)).gba,n2=texture(tN,vec3(fp/260.,.63)).gba;vec3 wd=normalize(d+vec3(n1.x-.5,0.,n2.x-.5)*.020*fa+vec3(n2.y-.5,0.,n1.y-.5)*.012*fa);
    vec4 k=mix(cl(tC0,wd,m0),cl(tC1,wd,m1),xf);{float a=1.-k.a,na=clamp(a-(1.-(n1.y*.6+n2.y*.4))*1.3*a*(1.-a)*fa*step(cv,.8),0.,1.);k.rgb*=(na/max(a,1e-3))*mix(1.,.86+.28*(n1.y*.5+n2.x*.5),fa*step(cv,.8));k.a=1.-na;}c=c*k.a+k.rgb;}
  else{vec4 k=mix(bic(tC0,dirMap(vec3(d.x,.006,d.z))),bic(tC1,dirMap(vec3(d.x,.006,d.z))),xf);c=c*k.a+k.rgb;c=mix(c,gnd,smoothstep(0.,-.10,d.y));}
  gl_FragColor=vec4(max(c,0.)*gain,1.);}`;
const HZ=`varying vec2 vUv;uniform sampler2D tC0,tC1;uniform float xf;uniform vec3 city;${SKYFN}${DMAP}
void main(){vec3 s=vec3(0.);float a=(vUv.x-.5)*6.2831853;for(int i=0;i<8;i++){float e=.012+float(i)*.016;vec3 d=vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e));vec4 k=vec4(0.);for(int j=-2;j<=2;j++){vec2 u=dirMap(d)+vec2(float(j)*.008,0.);k+=mix(texture2D(tC0,u),texture2D(tC1,u),xf)*.2;}s+=(sky0(d)+city*1.7)*k.a+k.rgb;}gl_FragColor=vec4(s/8.,1.);}`;
// the same transmittance on the CPU, for the colour of direct sunlight
export function sunTrans(se,haze){const RG=6360e3,RA=6460e3,BR=[5.802e-6,13.558e-6,33.1e-6],BO=[.65e-6,1.881e-6,.085e-6],s=Math.sin(se),c=Math.cos(se),r=RG+80,b=r*s,L=-b+Math.sqrt(b*b-r*r+RA*RA),o=[0,0,0];const hor=-Math.sqrt(1-RG*RG/r/r),v=Math.min(1,Math.max(0,(s-hor+.006)/.018)),vis=v*v*(3-2*v);for(let i=0;i<24;i++){let A=(i/24)**2,B=((i+1)/24)**2;const t=L*(A+B)/2,x=c*t,y=r+s*t,h=Math.max(0,Math.hypot(x,y)-RG),ds=L*(B-A);for(let k=0;k<3;k++)o[k]+=(BR[k]*Math.exp(-h/8e3)+4.4e-6*haze*Math.exp(-h/1200)+BO[k]*Math.max(0,1-Math.abs(h-25e3)/15e3))*ds}return o.map(x=>Math.exp(-x)*vis)}
export function moonAt(ms){const r=Math.PI/180,d=ms/864e5+2440587.5-2451545,L=(218.316+13.176396*d)*r,M=(134.963+13.064993*d)*r,F=(93.272+13.22935*d)*r,l=L+6.289*r*Math.sin(M),b=5.128*r*Math.sin(F),e=23.439*r,ra=Math.atan2(Math.sin(l)*Math.cos(e)-Math.tan(b)*Math.sin(e),Math.cos(l)),dec=Math.asin(Math.sin(b)*Math.cos(e)+Math.cos(b)*Math.sin(e)*Math.sin(l)),gm=(18.697374558+24.06570982441908*d)%24,H=(gm*15-1.613)*r-ra,la=54.974*r,el=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(H)),az=Math.atan2(-Math.sin(H),Math.tan(dec)*Math.cos(la)-Math.sin(la)*Math.cos(H));return new V3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el))}
const ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const CW=light?1024:2048,CH=light?256:512,TX=16,TY=4;
export class Atmosphere{
  constructor(r,u){this.r=r;const v=()=>({value:new V3()});Object.assign(this,{cam:new THREE.OrthographicCamera(-1,1,1,-1,0,1),q:new THREE.Mesh(new THREE.PlaneGeometry(2,2)),sc:new THREE.Scene()});this.q.frustumCulled=false;this.sc.add(this.q);
    const M=(f,un)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:f,uniforms:un,depthTest:false,depthWrite:false});
    this.lut=new THREE.WebGLRenderTarget(64,192,{type:THREE.HalfFloatType,depthBuffer:false});this.n3=null;
    const co={type:THREE.HalfFloatType,depthBuffer:false,wrapS:THREE.RepeatWrapping};this.c=[0,1].map(()=>new THREE.WebGLRenderTarget(CW,CH,co));this.off=[0,1].map(()=>({x:0,z:0,t:0}));
    this.s={sun:u.sun,cov:u.cov,time:u.time,tL:{value:this.lut.texture},haze:{value:1.6},se:{value:0},S:{value:S0},tN:{value:null},moon:v(),moonC:v(),city:v(),sunC:v(),sunP:v(),amb:v(),ovc:v(),gnd:v(),org:{value:new THREE.Vector2()},night:{value:0},tC0:{value:this.c[0].texture},tC1:{value:this.c[1].texture},m0:{value:new THREE.Vector4()},m1:{value:new THREE.Vector4()},xf:{value:1},gain:u.gain,env:{value:0},hz:u.hz,wnd:{value:new THREE.Vector2()}};
    this.lm=M(LUTF,this.s);this.cm=M(CLOUD,this.s);this.hm=M(HZ,this.s);this.dome=DOME;this.tile=0;this.cur=0;this.fade=1;this.pos={x:0,z:0};this.sunCol=new THREE.Color();this.sunE=0;HOOKS.push((cam,t)=>this.tick(cam,t))}
  pass(m,t,layer){const r=this.r,o=r.getRenderTarget(),a=r.autoClear,sh=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;r.autoClear=false;this.q.material=m;r.setRenderTarget(t,layer||0);r.render(this.sc,this.cam);r.setRenderTarget(o);r.autoClear=a;r.shadowMap.autoUpdate=sh}
  noise(){const N=64;this.n3=new THREE.WebGL3DRenderTarget(N,N,N,{depthBuffer:false});const x=this.n3.texture;x.wrapS=x.wrapT=x.wrapR=THREE.RepeatWrapping;x.minFilter=x.magFilter=THREE.LinearFilter;const m=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:NOISE,uniforms:{z:{value:0}},depthTest:false,depthWrite:false});for(let i=0;i<N;i++){m.uniforms.z.value=(i+.5)/N;this.pass(m,this.n3,i)}m.dispose();this.s.tN.value=x}
  wind(t){return[t*7.5,-t*3.5]}
  begin(i){const t=this.s.time.value,w=this.wind(t),o=this.off[i];o.x=this.pos.x+w[0];o.z=this.pos.z+w[1];this.s.org.value.set(o.x%1e6,o.z%1e6)}
  tiles(i,n){const c=this.c[i];for(let k=0;k<n&&this.tile<TX*TY;k++,this.tile++){const j=(this.tile*29)%(TX*TY),x=j%TX,y=j/TX|0;c.viewport.set(x*CW/TX,y*CH/TY,CW/TX,CH/TY);
      this.sub(x/TX,y/TY,1/TX,1/TY);this.pass(this.cm,c)}this.sub(0,0,1,1)}
  sub(x,y,w,h){const u=this.q.geometry.attributes.uv;u.setXY(0,x,y+h);u.setXY(1,x+w,y+h);u.setXY(2,x,y);u.setXY(3,x+w,y);u.needsUpdate=true}
  // sun, weather or date moved: refresh everything that depends on it. jump = also redraw the clouds now
  light(ms){const s=this.s,sd=s.sun.value,cov=s.cov.value,se=Math.asin(sd.y);if(!this.n3)this.noise();s.haze.value=cov>.97?3.2:cov>.8?2.4:cov>.3?1.7:1.1;s.se.value=se;const T=sunTrans(se,s.haze.value),n=1-ss(-.15,-.035,sd.y);s.night.value=n;
    const up=Math.max(0,sd.y),day=ss(-.12,.10,sd.y);this.pass(this.lm,this.lut);
    s.sunP.value.set(...T).multiplyScalar(S0);const Th=sunTrans(se+.022,s.haze.value*.75);s.sunC.value.set(...Th).multiplyScalar(S0);
    const br=.012*ss(-.14,.02,sd.y)+.16*Math.pow(up,.62);s.amb.value.set(.90,.97,1.06).multiplyScalar(br*S0*.55);
    const oe=S0*(cov>.97?.052:.088)*(.10*ss(-.13,.05,sd.y)+Math.pow(up,.85)*1.75);s.ovc.value.set(.97,1,1.045).multiplyScalar(oe);
    const m=moonAt(ms);s.moon.value.copy(m);const ph=(1-m.dot(sd))/2;const tm=sunTrans(Math.asin(m.y),1.4);s.moonC.value.set(...tm).multiplyScalar(.030*ph*ph*(1-.9*day));
    s.city.value.set(1,.83,.68).multiplyScalar(.0055*(1-ss(-.10,.03,sd.y))*(1+cov*.5));
    const cl=1-ss(.45,.95,cov);const mx=Math.max(...T,1e-4);this.sunCol.setRGB(...T.map(x=>mx*Math.pow(x/mx,.82)));this.sunE=S0*mx;this.sunCol.multiplyScalar(1/mx);
    DAY.c=T.map((x,i)=>x*S0*cl+[.8,.94,1.16][i]*br*S0*2.4);DAY.w=.64*ss(.0,.15,sd.y);
    const e=T.map((x,i)=>(x*S0*up*(.15+.85*cl)+[.8,.94,1.16][i]*br*S0*1.6)*(cov>.9?.45:1)*.16/Math.PI);s.gnd.value.set(e[0]*1.02,e[1],e[2]*.86).addScaledVector(s.city.value,.8);
    const jump=!this.last||this.last.cov!==cov||Math.abs(this.last.se-se)>.05;if(jump){this.last={cov,se};this.cur=0;this.tile=0;this.begin(0);this.tiles(0,1e3);this.tile=0;this.fade=1;this.set()}else this.last.se=se;this.pass(this.hm,RT.hz);GU.gfSun.value.set(sd.x,sd.y,sd.z,0)}
  set(){const s=this.s,w=this.wind(s.time.value),a=this.cur,b=this.fade<1?1-a:a,f=(o,m)=>m.value.set(this.pos.x+w[0]-o.x,this.pos.z+w[1]-o.z,0,0);s.tC0.value=this.c[a].texture;s.tC1.value=this.c[b].texture;f(this.off[a],s.m0);f(this.off[b],s.m1);s.xf.value=this.fade;s.wnd.value.set((this.pos.x+w[0])%23400,(this.pos.z+w[1])%23400)}
  // each frame: draw one tile of the next cloud map, then cross-fade to it
  tick(cam){if(!this.last)return;this.pos.x=cam.position.x;this.pos.z=cam.position.z;GU.gfA.value.w=cam.position.y;
    // a jump to another place: paint the clouds afresh, because the old picture would be stretched over the whole distance
    {const w=this.wind(this.s.time.value),o=this.off[this.cur];if(Math.hypot(this.pos.x+w[0]-o.x,this.pos.z+w[1]-o.z)>1200){this.cur=0;this.tile=0;this.begin(0);this.tiles(0,1e3);this.tile=0;this.fade=1;this.set();this.pass(this.hm,RT.hz);return}}
    if(this.fade<1){this.fade=Math.min(1,this.fade+1/70);if(this.fade>=1)this.cur=1-this.cur;this.set();if(this.fade>=1)this.pass(this.hm,RT.hz);return}
    if(globalThis.G?.tier<2&&(this.odd=!this.odd))return this.set();if(this.tile===0)this.begin(1-this.cur);this.tiles(1-this.cur,1);if(this.tile>=TX*TY){this.tile=0;this.fade=0}this.set()}
}
