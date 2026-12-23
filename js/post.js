// HDR pipeline: MSAA scene -> horizon-based ambient occlusion on indirect light -> temporal anti-aliasing with
// rigid-body reprojection of the trains -> bloom -> automatic exposure, white balance and a film-like tone curve.
import * as THREE from 'three';
import {light} from './lite.js';
import {frameView,seen} from './cells.js';
import {RT,GU,HOOKS,DAY} from './gfx_shared.js';
import {SUN,sunDone,sunGL} from './gfx_sun.js';
import {Meter} from './gfx_gpu.js';
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',NC=10;
const Mx=()=>new THREE.Matrix4(),halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
const LIN=`uniform float near,far;float lz(float d){return near*far/(far-d*(far-near));}`;
export class Post{
  constructor(r){this.r=r;sunGL(r.getContext());this.q={ao:true,bloom:true,msaa:4};this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.quad.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.quad);const M=(f,u,o={})=>{const U={};for(const k in u)U[k]={value:u[k]};return new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:f,uniforms:U,depthTest:false,depthWrite:false,...o})},V3=()=>new THREE.Vector3(),V2=()=>new THREE.Vector2(),V4=()=>new THREE.Vector4();
    this.lin=M(`uniform highp sampler2D tD;${LIN}void main(){ivec2 p=ivec2(gl_FragCoord.xy)*2,m=textureSize(tD,0)-1;float a=texelFetch(tD,min(p,m),0).x,b=texelFetch(tD,min(p+ivec2(1,1),m),0).x;gl_FragColor=vec4(lz(min(a,b)));}`,{tD:null,near:.1,far:1});
    this.ao=M(`varying vec2 vUv;uniform highp sampler2D tL;uniform vec4 pr;uniform vec2 res;uniform float fr,ns,nt;
      vec3 P(ivec2 c){c=clamp(c,ivec2(0),ivec2(res)-1);float z=texelFetch(tL,c,0).x;vec2 n=(vec2(c)+.5)/res*2.-1.;return vec3((n+pr.zw)*pr.xy*z,-z);}
      float inb(ivec2 c){return c.x>=0&&c.y>=0&&c.x<int(res.x)&&c.y<int(res.y)?1.:0.;}
      void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec3 p=P(c);float z=-p.z;if(z>900.){gl_FragColor=vec4(1.);return;}
        vec3 r=P(c+ivec2(1,0)),l=P(c-ivec2(1,0)),u=P(c+ivec2(0,1)),b=P(c-ivec2(0,1)),r2=P(c+ivec2(2,0)),l2=P(c-ivec2(2,0)),u2=P(c+ivec2(0,2)),b2=P(c-ivec2(0,2));
        vec3 dx=inb(c+ivec2(2,0))>0.&&(inb(c-ivec2(2,0))<1.||abs(2./r.z-1./r2.z-1./p.z)<abs(2./l.z-1./l2.z-1./p.z))?r-p:p-l,dy=inb(c+ivec2(0,2))>0.&&(inb(c-ivec2(0,2))<1.||abs(2./u.z-1./u2.z-1./p.z)<abs(2./b.z-1./b2.z-1./p.z))?u-p:p-b;vec3 n=normalize(cross(dx,dy)),v=normalize(-p);
        float R=clamp(z*.16,.45,2.6),sr=min(R/(z*pr.y)*.5*res.y,res.y*.20);if(sr<1.2){gl_FragColor=vec4(1.);return;}
        float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588238,vec2(.06711056,.00583715)))),i2=fract(dot(vec2(c),vec2(.7548777,.5698403))+fr*.618034);float V=0.;
        for(float s=0.;s<ns;s++){float ph=(s+ig)*3.14159265/ns;vec2 o=vec2(cos(ph),sin(ph));vec3 dv=vec3(o,0.),od=dv-v*dot(dv,v),ax=cross(od,v);float al=length(ax);ax/=max(al,1e-5);vec3 pn=n-ax*dot(n,ax);float pl=length(pn);float cn=clamp(dot(pn,v)/max(pl,1e-5),-1.,1.),g=sign(dot(od,pn))*acos(cn);
          vec2 h=vec2(cos(g+1.5707963),cos(g-1.5707963));vec2 h0=h;
          for(float t=0.;t<nt;t++){float f=(t+i2)/nt;f=f*f*sr+1.1;ivec2 e=ivec2(round(o*f));
            vec3 a=P(c+e)-p,q=P(c-e)-p;float la=length(a)+1e-5,lq=length(q)+1e-5;float wa=smoothstep(R,R*.35,la)*inb(c+e),wq=smoothstep(R,R*.35,lq)*inb(c-e);
            float ca=mix(h0.x,dot(a,v)/la,wa),cq=mix(h0.y,dot(q,v)/lq,wq);h.x=ca>h.x?ca:mix(h.x,max(ca,h0.x),.12);h.y=cq>h.y?cq:mix(h.y,max(cq,h0.y),.12);}
          float a=-acos(clamp(h.y,-1.,1.)),bb=acos(clamp(h.x,-1.,1.));a=g+max(a-g,-1.5707963);bb=g+min(bb-g,1.5707963);
          V+=pl*.25*((cn+2.*a*sin(g)-cos(2.*a-g))+(cn+2.*bb*sin(g)-cos(2.*bb-g)));}
        V=clamp(V/ns,0.,1.);gl_FragColor=vec4(mix(V,1.,smoothstep(250.,900.,z)));}`,{tL:null,pr:V4(),res:V2(),fr:0,ns:2,nt:5});
    this.aob=M(`varying vec2 vUv;uniform sampler2D tA;uniform highp sampler2D tL;uniform vec2 px;void main(){float z=texture2D(tL,vUv).x,s=0.,w=0.;float zx=dFdx(z),zy=dFdy(z);for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){vec2 o=vec2(x,y);float zz=texture2D(tL,vUv+o*px).x,k=exp(-abs(zz-z-clamp(dot(o,vec2(zx,zy)),-.03*z,.03*z))/(z*.006+.01))*exp(-dot(o,o)*.12);s+=texture2D(tA,vUv+o*px).x*k;w+=k;}gl_FragColor=vec4(s/max(w,1e-4));}`,{tA:null,tL:null,px:V2()});
    this.comp=M(`varying vec2 vUv;uniform sampler2D t,tA,tV;uniform float vo;uniform highp sampler2D tD,tL;uniform vec2 ar;${LIN}
      void main(){vec4 c=texture2D(t,vUv);float d=texture2D(tD,vUv).x;c.rgb=min(max(c.rgb,0.),vec3(400.));if(any(isnan(c)))c=vec4(0.,0.,0.,1.);
        if(d<1.){float z=lz(d);vec2 p=vUv*ar-.5,i=floor(p),f=p-i;float s=0.,w=0.;for(int k=0;k<4;k++){vec2 o=vec2(k&1,k>>1),q=(i+o+.5)/ar;float b=mix(1.-f.x,f.x,o.x)*mix(1.-f.y,f.y,o.y)+.02,g=b/(abs(texture2D(tL,q).x-z)/z+.004);s+=texture2D(tA,q).x*g;w+=g;}
          float a=s/w;a=mix(a,a*a,.25);float iw=clamp(1.-c.a,0.,1.);c.rgb*=mix(1.,a,iw);}
        if(vo>.5){vec2 q=1.1/vec2(textureSize(tV,0));vec3 v=texture2D(tV,vUv).rgb*4.;v+=(texture2D(tV,vUv+vec2(q.x,0.)).rgb+texture2D(tV,vUv-vec2(q.x,0.)).rgb+texture2D(tV,vUv+vec2(0.,q.y)).rgb+texture2D(tV,vUv-vec2(0.,q.y)).rgb)*2.;v+=texture2D(tV,vUv+q).rgb+texture2D(tV,vUv-q).rgb+texture2D(tV,vUv+q*vec2(1.,-1.)).rgb+texture2D(tV,vUv+q*vec2(-1.,1.)).rgb;c.rgb+=v/16.;}gl_FragColor=vec4(c.rgb,1.);}`,{tV:null,vo:0,t:null,tA:null,tD:null,tL:null,ar:V2(),near:.1,far:1});
    // light scattered by haze: sun shafts through the shadow maps, and the headlight cone. Quarter resolution, denoised by the temporal pass
    this.vol=M(`#include <packing>
      varying vec2 vUv;uniform highp sampler2D tL;uniform sampler2D s0,s1,s2;uniform mat4 m0,m1,m2,iP,cW;uniform vec3 cp,sd,sc,lp,ld,lc;uniform float fr,ds,dl,ns,hs;
      float sh(vec3 w){vec3 a=(m0*vec4(w,1.)).xyz;if(ns>.5&&max(abs(a.x*2.-1.),abs(a.y*2.-1.))<.98)return a.z>1.?1.:step(a.z-.0006,unpackRGBAToDepth(texture2D(s0,a.xy)));a=(m1*vec4(w,1.)).xyz;if(ns>1.5&&max(abs(a.x*2.-1.),abs(a.y*2.-1.))<.98)return a.z>1.?1.:step(a.z-.0008,unpackRGBAToDepth(texture2D(s1,a.xy)));a=(m2*vec4(w,1.)).xyz;if(ns>2.5&&max(abs(a.x*2.-1.),abs(a.y*2.-1.))<.98)return a.z>1.?1.:step(a.z-.001,unpackRGBAToDepth(texture2D(s2,a.xy)));return 1.;}
      float hg(float m,float g){return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
      void main(){vec4 q=iP*vec4(vUv*2.-1.,1.,1.);vec3 v=normalize(q.xyz/q.w),w=mat3(cW)*v;float z=texture2D(tL,vUv).x/max(-v.z,.05),D=min(z,160.),ig=fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588238,vec2(.06711056,.00583715)))),p=mix(hg(dot(w,sd),.62),.05,.35);vec3 c=vec3(0.);
        if(ds>0.){float a=0.;for(int i=0;i<16;i++){float t0=float(i)/16.,t1=float(i+1)/16.,t=mix(t0*t0,t1*t1,ig)*D;a+=sh(cp+w*t)*(t1*t1-t0*t0)*D*exp(-t*ds);}c+=sc*p*a*ds;}
        if(dl>0.){vec3 o=cp-lp;float b=dot(o,w);float tc=clamp(-b,0.,D);float a=0.,L=min(D,90.);float dq=max(length(o+w*-b),.35),A=atan(b/dq),B=atan((L+b)/dq);for(int i=0;i<12;i++){float th=mix(A,B,(float(i)+ig)/12.),t=dq*tan(th)-b,pd=dq/((B-A)*(dq*dq+(t+b)*(t+b)));vec3 r=cp+w*t-lp;float d=length(r),k=dot(r/d,ld);a+=smoothstep(hs,mix(hs,1.,.95),k)/((d*d+6.)*max(pd,1e-5))*(.3+.7*pow(max(0.,dot(w,-ld)),2.));}c+=lc*a/12.*dl;}
        gl_FragColor=vec4(min(c,vec3(8.)),1.);}`,{tL:null,s0:null,s1:null,s2:null,m0:Mx(),m1:Mx(),m2:Mx(),iP:Mx(),cW:Mx(),cp:V3(),sd:V3(),sc:V3(),lp:V3(),ld:V3(),lc:V3(),fr:0,ds:0,dl:0,ns:0,hs:.94});
    // temporal resolve. A pixel whose 3D position lies in a car's box moves with that car; everything else is the fixed world.
    this.taa=M(`varying vec2 vUv;uniform sampler2D t,tH;uniform highp sampler2D tD;uniform vec2 res,jit;uniform mat4 re,bM[${NC}],bR[${NC}];uniform vec3 bS[${NC}];uniform int nc;uniform float ex,keep;
      vec3 tm(vec3 c){c*=ex;return c/(1.+max(c.r,max(c.g,c.b)));}vec3 it(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),2e-3)/ex;}
      vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),c.r*.5-c.b*.5,-.25*c.r+.5*c.g-.25*c.b);}vec3 cy(vec3 c){float a=c.x-c.z;return vec3(a+c.y,c.x+c.z,a-c.y);}
      vec3 hist(vec2 u){vec2 p=u*res,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,a=(c-1.)/res,b=(c+w2/w12)/res,d=(c+2.)/res;
        vec4 s=vec4(texture2D(tH,vec2(b.x,a.y)).rgb,1.)*w12.x*w0.y+vec4(texture2D(tH,vec2(a.x,b.y)).rgb,1.)*w0.x*w12.y+vec4(texture2D(tH,b).rgb,1.)*w12.x*w12.y+vec4(texture2D(tH,vec2(d.x,b.y)).rgb,1.)*w3.x*w12.y+vec4(texture2D(tH,vec2(b.x,d.y)).rgb,1.)*w12.x*w3.y;return max(s.rgb/s.w,vec3(0.));}
      void main(){ivec2 ip=ivec2(gl_FragCoord.xy),mx=ivec2(res)-1;float dm=2.;ivec2 dp=ip;vec3 m1=vec3(0.),m2=vec3(0.),mn=vec3(9.),mxc=vec3(-9.),cur=vec3(0.);float cw=0.;
        for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ivec2 q=clamp(ip+ivec2(x,y),ivec2(0),mx);vec3 c=yc(tm(texelFetch(t,q,0).rgb));float d=texelFetch(tD,q,0).x;if(d<dm){dm=d;dp=q;}m1+=c;m2+=c*c;mn=min(mn,c);mxc=max(mxc,c);
          vec2 o=vec2(x,y)+jit*res;float w=exp(-2.2*dot(o,o));cur+=c*w;cw+=w;}
        cur/=cw;vec3 fall=cur;if(keep<.001){gl_FragColor=vec4(it(cy(fall)),1.);return;}
        vec4 n=vec4((vec2(dp)+.5)/res*2.-1.,dm*2.-1.,1.);mat4 M=re;
        if(dm<1.)for(int i=0;i<nc;i++){vec4 b=bM[i]*n;b.xyz/=b.w;b.y-=bS[i].y;if(abs(b.x)<bS[i].x&&abs(b.y)<bS[i].y&&abs(b.z)<bS[i].z){M=bR[i];break;}}
        vec4 h=M*n;vec2 pu=h.xy/h.w*.5+.5,vel=pu-((vec2(dp)+.5)/res-jit);vec2 hu=vUv+vel;
        if(h.w<=0.||any(lessThan(hu,vec2(0.)))||any(greaterThan(hu,vec2(1.)))){gl_FragColor=vec4(it(cy(m1/9.*.5+cur*.5)),1.);return;}
        float sp=length(vel*res);vec3 mu=m1/9.,sd=sqrt(max(m2/9.-mu*mu,0.));float g=mix(1.6,.95,clamp(sp/12.,0.,1.));vec3 a=max(mn,mu-g*sd),b=min(mxc,mu+g*sd);a=min(a,cur);b=max(b,cur);
        vec3 H=yc(tm(hist(hu))),e=.5*(b-a)+1e-4,ce=.5*(a+b),v=H-ce,un=abs(v/e);float k=max(un.x,max(un.y,un.z));vec3 Hc=k>1.?ce+v/k:H;
        float al=mix(.085,.24,clamp(sp/24.,0.,1.));al=mix(al,.30,clamp((k-1.)*.10,0.,1.)*step(1.,sp));al=1.-(1.-al)*keep;
        gl_FragColor=vec4(it(max(cy(mix(Hc,cur,al)),0.)),1.);}`,{t:null,tH:null,tD:null,res:V2(),jit:V2(),re:Mx(),bM:Array.from({length:NC},Mx),bR:Array.from({length:NC},Mx),bS:Array.from({length:NC},()=>new THREE.Vector3()),nc:0,ex:1,keep:0});
    this.copy=M(`varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=vec4(max(texture2D(t,vUv).rgb,0.),1.);}`,{t:null});
    this.lum=M(`varying vec2 vUv;uniform sampler2D t;uniform float ex;void main(){vec3 c=max(textureLod(t,vUv,3.).rgb,0.);float mx=max(c.r,max(c.g,c.b)),mi=min(c.r,min(c.g,c.b)),l=dot(c,vec3(.2126,.7152,.0722));vec2 q=vUv-vec2(.5,.45);float w=exp(-dot(q,q)*3.2);float s=1.-(mx-mi)/(mx+1e-4);s*=s;w*=1.+.9*smoothstep(.7,3.,l*ex);
      gl_FragColor=vec4(clamp(log2(l+1e-4),-11.,4.)*w,w,clamp(log2((c.r+1e-4)/(c.g+1e-4)),-1.5,1.5)*w*s,clamp(log2((c.b+1e-4)/(c.g+1e-4)),-1.5,1.5)*w*s);}`,{t:null,ex:1});
    this.exp=M(`uniform sampler2D tM,tP;uniform float ex,dt,snap;void main(){vec4 m=textureLod(tM,vec2(.5),9.);vec4 p=texture2D(tP,vec2(.5));float L=m.x/m.y;vec2 cb=m.zw/m.y;
      float lx=log2(ex),e=lx+clamp((log2(.215)-(L+lx))*.55,-2.4,mix(1.15,2.2,1.-smoothstep(-6.5,-4.2,L)));vec3 tg=vec3(e,cb);if(snap>.5||any(isnan(p))){gl_FragColor=vec4(tg,1.);return;}
      float k=1.-exp(-dt*(tg.x<p.x?2.6:1.3));gl_FragColor=vec4(mix(p.x,tg.x,k),mix(p.yz,tg.yz,1.-exp(-dt*.8)),1.);}`,{tM:null,tP:null,ex:1,dt:0,snap:1});
    this.down=M(`varying vec2 vUv;uniform sampler2D t,tE;uniform vec2 px;uniform float first;void main(){vec3 c=vec3(0.);float W=0.;float e=exp2(texture2D(tE,vec2(.5)).x);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec3 s=texture2D(t,vUv+vec2(x,y)*px).rgb;float w=(x==0?2.:1.)*(y==0?2.:1.);if(first>.5){s=min(s*e,vec3(26.));float l=max(s.r,max(s.g,s.b));s*=smoothstep(2.5,14.,l);w/=1.+l*.12;}c+=s*w;W+=w;}gl_FragColor=vec4(c/(first>.5?W:16.),1.);}`,{t:null,tE:null,px:V2(),first:0});
    this.up=M(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(t,vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(c/16.*k,1.);}`,{t:null,px:V2(),k:.75},{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,transparent:true});
    this.fin=M(`varying vec2 vUv;uniform sampler2D t,tB,tB2,tE;uniform vec2 res;uniform float ex,bl,time,aa,sharp,awb,asp;uniform vec3 tint;
      // Uchimura curve: straight mid-tones, short toe, soft shoulder
      vec3 curve(vec3 x){const float P=1.,a=1.02,m=.20,l=.30,c=1.22,b=0.;const float l0=(P-m)*l/a,S0=m+l0,S1=m+a*l0,C2=a*P/(P-S1);vec3 w0=1.-smoothstep(vec3(0.),vec3(m),x),w2=step(vec3(m+l0),x),w1=1.-w0-w2;return (m*pow(max(x,1e-6)/m,vec3(c))+b)*w0+(m+a*(x-m))*w1+(P-(P-S1)*exp(-C2*(x-S0)/P))*w2;}
      vec3 film(vec3 v){const mat3 A=mat3(.856627,.137319,.111898,.0951212,.761242,.0767994,.0482516,.101439,.811302),B=mat3(1.1271,-.1413298,-.1413298,-.1106066,1.1578237,-.1106066,-.0164939,-.0164939,1.2519364);
        v=mix(v,A*v,.86);v=curve(v);v=mix(v,B*v,.82);return clamp(v,0.,1.);}
      vec3 oetf(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
      float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      vec3 F(vec2 o){vec3 c=texture2D(t,vUv+o/res).rgb;return c/(1.+max(c.r,max(c.g,c.b))*ex);}float L(vec3 c){return dot(c,vec3(.3,.6,.1));}
      void main(){vec3 E=texture2D(tE,vec2(.5)).xyz;float e=exp2(E.x);vec3 c=F(vec2(0.));vec3 n=F(vec2(0,1)),s=F(vec2(0,-1)),w=F(vec2(-1,0)),r=F(vec2(1,0));
        if(aa>.5){float lc=L(c),ln=L(n),ls=L(s),lw=L(w),lr=L(r),a=min(lc,min(min(ln,ls),min(lw,lr))),b=max(lc,max(max(ln,ls),max(lw,lr)));if(b-a>max(.02,b*.10)){vec2 d=vec2(ls-ln,lw-lr);d=vec2(-(ln-ls),lr-lw).xy;d=vec2(ln-ls,-(lr-lw));d/=max(abs(d.x),abs(d.y))+1e-4;d=d*min(1.,8.);vec3 p=.5*(F(d*.33)+F(-d*.33)),q=.5*p+.25*(F(d*1.2)+F(-d*1.2));float lq=L(q);c=lq<a||lq>b?p:q;}}
        else if(sharp>0.){vec3 mn=min(c,min(min(n,s),min(w,r))),mx=max(c,max(max(n,s),max(w,r)));vec3 k=c+(c*4.-n-s-w-r)*sharp;c=clamp(k,mn-(mx-mn)*.08,mx+(mx-mn)*.08);}
        c=max(c,0.);c=c/max(1.-max(c.r,max(c.g,c.b))*ex,1e-3);
        c*=e;if(bl>0.){vec3 a=texture2D(tB,vUv).rgb,b=texture2D(tB2,vUv).rgb;c+=a*bl+b*vec3(1.,.42,.22)*bl*.35;}
        vec3 wb=exp2(-vec3(min(E.y,0.)*.35+max(E.y,0.),0.,min(E.z,0.)+max(E.z,0.)*.35)*awb);wb/=dot(wb,vec3(.2126,.7152,.0722));c*=wb*tint;
        vec2 q=(vUv-.5)*vec2(asp,1.);c*=pow(1./(1.+dot(q,q)*.16),2.);
        c=film(c);
        // film stocks render foliage green more olive and less saturated than sRGB paint
        float gr=clamp((c.g-max(c.r,c.b))/(c.g+1e-3)*2.2,0.,1.);float lu=dot(c,vec3(.2126,.7152,.0722));c=mix(c,mix(vec3(lu),c,.72)*vec3(1.07,.985,.93),gr);
        c=oetf(c);float g=hs(vUv*res+fract(time*7.13)*vec2(317.,211.))+hs(vUv*res+fract(time*3.71+.5)*vec2(151.,433.))-1.;c+=g*mix(.016,.006,smoothstep(.0,.8,lu));gl_FragColor=vec4(c,1.);}`,{t:null,tB:null,tB2:null,tE:null,res:V2(),ex:1,bl:.1,time:0,aa:0,sharp:.12,awb:.3,asp:1.78,tint:new THREE.Vector3(1.012,1,.992)});
    const fl=r.extensions.has('EXT_color_buffer_float')?THREE.FloatType:THREE.HalfFloatType;RT.lin.texture.type=fl;const H={type:THREE.HalfFloatType,depthBuffer:false};this.lumT=new THREE.WebGLRenderTarget(64,64,{...H,generateMipmaps:true,minFilter:THREE.LinearMipmapNearestFilter});this.eT=[0,1].map(()=>new THREE.WebGLRenderTarget(1,1,{type:fl,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}));
    this.meter=new Meter(r);this.n=0;this.frame=0;this.ei=0;this.hi=0;this.reset=true;this.pV=Mx();this.pP=Mx();this.pos=new THREE.Vector3();this.lastT=-1;this.prevCar=new WeakMap();this.movers=null;this.w=0}
  // forget history (camera cut)
  cut(){this.reset=true}
  // main loop: if(post.slow(dt)) step the quality tier down
  slow(dt){return this.meter.slow(dt)}
  size(w,h){this.w=w;this.h=h;const H={type:THREE.HalfFloatType,depthBuffer:false};this.main?.depthTexture?.dispose();this.main?.dispose();this.main=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:this.q.msaa});this.main.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);this.main.depthTexture.minFilter=this.main.depthTexture.magFilter=THREE.NearestFilter;
    for(const k of['cT','aoT','aoB','vT'])this[k]?.dispose();this.hT?.forEach(b=>b.dispose());const hw=Math.max(2,w>>1),hh=Math.max(2,h>>1);this.cT=new THREE.WebGLRenderTarget(w,h,H);{const k=this.q.ao||this.q.msaa>0||this.q.taa;this.hT=[0,1].map(()=>new THREE.WebGLRenderTarget(k?w:2,k?h:2,H))}const A={type:THREE.UnsignedByteType,format:THREE.RedFormat,depthBuffer:false};this.aoT=new THREE.WebGLRenderTarget(hw,hh,A);this.aoB=new THREE.WebGLRenderTarget(hw,hh,A);this.vT=new THREE.WebGLRenderTarget(hw>>1,hh>>1,H);RT.half.setSize(hw,hh);RT.lin.setSize(hw,hh);
    this.bl?.forEach(b=>b.dispose());this.bl=[];let a=hw>>1,b=hh>>1;for(let i=0;i<(light?4:6);i++){this.bl.push(new THREE.WebGLRenderTarget(Math.max(2,a),Math.max(2,b),H));a>>=1;b>>=1}this.reset=true}
  pass(m,t,clear=false){const r=this.r;this.quad.material=m;this.meter.add(t?t.width*t.height:this.w*this.h);r.setRenderTarget(t);/* every pixel is about to be replaced, so the old ones need not be fetched from memory first */if(t&&!clear&&m.blending===THREE.NormalBlending&&!m.transparent){const g=r.getContext();g.invalidateFramebuffer(g.FRAMEBUFFER,[g.COLOR_ATTACHMENT0])}const ac=r.autoClear;r.autoClear=clear;r.render(this.sc,this.cam);r.autoClear=ac}
  cars(cam){const L=[],src=(typeof this.movers==='function'?this.movers():this.movers)||globalThis.pool||[],p=cam.position;for(const a of src){if(!a.t||!a.tm)continue;for(const c of a.tm.cars){const e=c.g.matrix.elements,d=(e[12]-p.x)**2+(e[13]-p.y)**2+(e[14]-p.z)**2;L.push([d,c])}}L.sort((a,b)=>a[0]-b[0]);this.all=L;return L.slice(0,NC)}
  render(scene,cam,ex,time){const r=this.r,q=this.q,taa=q.taa??(q.ao||q.msaa>0),ssr=q.ssr??(q.msaa>=4&&q.ao&&globalThis.G?.tier!==1&&globalThis.G?.tier!==0);
    const sh=r.shadowMap.autoUpdate;const dT=this.lastT<0?1:time-this.lastT;this.lastT=time;const mt=this.meter;mt.read();mt.start(this.w,this.h);cam.updateMatrixWorld();frameView(cam,this.h);mt.begin('sky');for(const f of HOOKS)f(cam,time,scene);
    const P0=cam.projectionMatrix.clone(),I0=cam.projectionMatrixInverse.clone(),V=cam.matrixWorldInverse,W=cam.matrixWorld;
    const L=this.cars(cam),near=L[0]&&this.prevCar.get(L[0][1]),mv=this.pos.distanceTo(cam.position);
    // a cut is a jump that neither the ground nor the nearest car explains
    let cut=this.reset||dT<0||dT>.45||!this.pP.elements[0]||Math.abs(this.pP.elements[5]/P0.elements[5]-1)>.12;if(!cut&&mv>3.5)cut=true;if(this.lastScene!==scene)cut=true;this.lastScene=scene;const keep=cut||!taa?0:1;
    // reprojection for the shaders that run inside the scene pass (reflections)
    const pVP=Mx().multiplyMatrices(this.pP,this.pV),A=GU.gfA.value;A.x=ssr&&!cut?1:0;A.y=(this.frame*.618034)%1;GU.gfPS.value.multiplyMatrices(pVP,W);GU.gfB.value.set(0,0,0,0);
    if(L[0]){const c=L[0][1],m=c.g.matrix,inv=m.clone().invert(),lp=cam.position.clone().applyMatrix4(inv);if(Math.abs(lp.x)<1.4&&lp.y>0&&lp.y<3.7&&Math.abs(lp.z)<c.len/2+.6){GU.gfCar.value.multiplyMatrices(inv,W);GU.gfB.value.set(1.36,3.6,40,0);const pm=this.prevCar.get(c)||m;GU.gfPM.value.copy(pVP).multiply(pm).multiply(inv).multiply(W)}}
    let jx=0,jy=0;if(taa){const i=this.frame%16+1;jx=(halton(i,2)-.5)/this.w;jy=(halton(i,3)-.5)/this.h;const e=cam.projectionMatrix.elements;e[8]-=jx*2;e[9]-=jy*2;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()}
    mt.begin('scene');r.setRenderTarget(this.main);r.render(scene,cam);sunDone();const info={calls:r.info.render.calls,tris:r.info.render.triangles};mt.add(this.w*this.h,info.calls);mt.begin('ao');r.shadowMap.autoUpdate=false;const PJ=cam.projectionMatrix.clone(),IJ=cam.projectionMatrixInverse.clone();cam.projectionMatrix.copy(P0);cam.projectionMatrixInverse.copy(I0);
    const D=this.main.depthTexture,nf=u=>{u.near.value=cam.near;u.far.value=cam.far};let src=this.main.texture;const set=(m,o)=>{for(const k in o){const u=m.uniforms[k];if(u.value?.isVector2&&Array.isArray(o[k]))u.value.set(...o[k]);else u.value=o[k]}};
    if(q.ao||ssr){set(this.lin,{tD:D});nf(this.lin.uniforms);this.pass(this.lin,RT.lin)}
    if(q.ao){const w=this.aoT.width,h=this.aoT.height,hi=ssr;this.ao.uniforms.pr.value.set(1/P0.elements[0],1/P0.elements[5],-jx*2,-jy*2);set(this.ao,{tL:RT.lin.texture,res:[w,h],fr:taa?this.frame%64:0,ns:hi?2:1,nt:hi?5:5});this.pass(this.ao,this.aoT);set(this.aob,{tA:this.aoT.texture,tL:RT.lin.texture,px:[1/w,1/h]});this.pass(this.aob,this.aoB);
      let vo=0;if(ssr){mt.begin('haze');const u=this.vol.uniforms,f=scene.fog?.density||0,T=globalThis.G?.tun||0,L=SUN.lights,on=SUN.on&&f>0&&L.length&&L.every(l=>l.shadow.map);u.ds.value=on?f*1.7+.00012:0;const sp=this.spot??=scene.children.find(o=>o.isSpotLight)||0;u.dl.value=sp&&sp.visible&&sp.intensity>.5?(.00055+f*1.1):0;
        if(u.ds.value||u.dl.value){vo=1;if(on){L.forEach((l,i)=>{u['s'+i].value=l.shadow.map.texture;u['m'+i].value.copy(l.shadow.matrix)});u.sd.value.copy(L[0].position).sub(L[0].target.position).normalize();u.sc.value.set(L[0].color.r,L[0].color.g,L[0].color.b).multiplyScalar(L[0].intensity)}u.ns.value=on?L.length:0;if(u.dl.value){u.lp.value.setFromMatrixPosition(sp.matrixWorld);u.ld.value.setFromMatrixPosition(sp.target.matrixWorld).sub(u.lp.value).normalize();u.lc.value.set(sp.color.r,sp.color.g,sp.color.b).multiplyScalar(sp.intensity);u.hs.value=Math.cos(sp.angle)}
        u.iP.value.copy(I0);u.cW.value.copy(W);u.cp.value.copy(cam.position);set(this.vol,{tL:RT.lin.texture,fr:this.frame%64});this.pass(this.vol,this.vT)}}
      mt.begin('compose');set(this.comp,{tV:this.vT.texture,vo,t:src,tA:this.aoB.texture,tD:D,tL:RT.lin.texture,ar:[w,h]});nf(this.comp.uniforms);this.pass(this.comp,this.cT);src=this.cT.texture}
    if(taa){mt.begin('taa');const u=this.taa.uniforms,iVP=Mx().multiplyMatrices(W,IJ);u.re.value.multiplyMatrices(pVP,iVP);const go=L.filter(([,c])=>{const m=c.g.matrix,p=this.prevCar.get(c),e=m.elements;return p&&!p.equals(m)&&seen(e[12],e[13]+1.7,e[14],c.len/2+2)});u.nc.value=go.length;go.forEach(([,c],i)=>{const m=c.g.matrix,inv=m.clone().invert(),p=this.prevCar.get(c);u.bM.value[i].multiplyMatrices(inv,iVP);u.bR.value[i].copy(pVP).multiply(p).multiply(u.bM.value[i]);u.bS.value[i].set(1.5,2.35,c.len/2+.25)});
      const o=this.hT[this.hi^=1];set(this.taa,{t:src,tH:this.hT[1-this.hi].texture,tD:D,res:[this.w,this.h],jit:[jx,jy],ex,keep});this.pass(this.taa,o);src=o.texture}
    for(const[,c]of this.all){let m=this.prevCar.get(c);if(!m)this.prevCar.set(c,m=Mx());m.copy(c.g.matrix)}this.pV.copy(V);this.pP.copy(P0);this.pos.copy(cam.position);
    mt.begin('exposure');set(this.copy,{t:src});this.pass(this.copy,RT.half);set(this.lum,{t:RT.half.texture,ex});this.pass(this.lum,this.lumT);const e0=this.eT[this.ei],e1=this.eT[this.ei^=1];set(this.exp,{tM:this.lumT.texture,tP:e0.texture,ex,dt:Math.max(0,dT),snap:cut||this.n<2?1:0});this.pass(this.exp,e1);
    if(q.bloom){mt.begin('bloom');let s=RT.half.texture,w=RT.half.width,h=RT.half.height;this.bl.forEach((b,i)=>{set(this.down,{t:s,tE:e1.texture,px:[1/w,1/h],first:i?0:1});this.pass(this.down,b);s=b.texture;w=b.width;h=b.height});for(let i=this.bl.length-1;i>0;i--){const b=this.bl[i];set(this.up,{t:b.texture,px:[1/b.width,1/b.height]});this.pass(this.up,this.bl[i-1])}}
    mt.begin('grade');
    {const G=globalThis.G||{},l=DAY.c[0]*.2126+DAY.c[1]*.7152+DAY.c[2]*.0722||1,ins=G.view==='saloon'||G.view==='cab',k=DAY.w*(1-(G.tun||0))*(ins?.35:1),v=DAY.c.map(x=>Math.pow(Math.max(x/l,.05),-k)),m=v[0]*.2126+v[1]*.7152+v[2]*.0722,t=this.fin.uniforms.tint.value,a=cut?1:.05;t.x+=(v[0]/m-t.x)*a;t.y+=(v[1]/m-t.y)*a;t.z+=(v[2]/m-t.z)*a}
    set(this.fin,{t:src,tB:this.bl[0].texture,tB2:this.bl[2].texture,tE:e1.texture,res:[this.w,this.h],ex,bl:q.bloom?.055:0,time:time%10,aa:taa?0:1,sharp:taa?.2:0,asp:this.w/this.h});this.pass(this.fin,null);mt.end();
    r.shadowMap.autoUpdate=sh;this.frame++;this.n++;this.reset=false;return info}
}
