// Pure geometry generation for one world tile. Runs inside a worker: no three.js, no DOM.
export const TS=400,N=51,U=20;
export const hash=(a,b=0)=>{let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
// growable vertex sink. Layout: position f32x3, normal i8x4, uv f32x2, tint u8x4, style u8x4 (layer, window style, seed, flags), dims u16x2 (cm)
// a list that is no longer needed gives its memory back at once
const free=a=>{try{a.buffer.transfer?.(0)}catch{}};
export class Buf{
  constructor(){this.cap=4096;this.n=0;this.alloc(this.cap);this.ic=8192;this.I=new Uint32Array(this.ic);this.k=0;this.t=[255,255,255,255];this.s=[0,0,0,0];this.d=[0,0];this.h=0}
  alloc(c){const o=this,g=(A,T,s)=>{const b=new T(c*s);if(A){b.set(A);free(A)}return b};o.P=g(o.P,Float32Array,3);o.Nn=g(o.Nn,Int8Array,4);o.Uv=g(o.Uv,Float32Array,2);o.T=g(o.T,Uint8Array,4);o.S=g(o.S,Uint8Array,4);o.D=g(o.D,Uint16Array,2);o.cap=c}
  v(x,y,z,nx,ny,nz,u,w){if(this.n>=this.cap)this.alloc(this.cap*2);const i=this.n++;this.P[i*3]=x;this.P[i*3+1]=y;this.P[i*3+2]=z;this.Nn[i*4]=nx*127;this.Nn[i*4+1]=ny*127;this.Nn[i*4+2]=nz*127;this.Uv[i*2]=u;this.Uv[i*2+1]=w;this.T.set(this.t,i*4);this.S.set(this.s,i*4);this.D[i*2]=this.d[0];this.D[i*2+1]=this.d[1];return i}
  tri(a,b,c){if(this.k+3>this.ic){this.ic*=2;const q=new Uint32Array(this.ic);q.set(this.I);free(this.I);this.I=q}this.I[this.k++]=a;this.I[this.k++]=b;this.I[this.k++]=c}
  set(layer,style=0,seed=0,flags=0){if(style===13)this.h=1;/* railings: a shape with holes */this.s=[layer,style,seed,flags];return this}
  tint(r,g,b,a=255){this.t=[r,g,b,a];return this}
  dim(L,H){this.d=[Math.min(65535,L*100|0),Math.min(65535,H*100|0)];return this}
  // ccw quad with metric uv along ab and ad
  quad(a,b,c,d,u0=0,v0=0,uvs){const ex=b[0]-a[0],ey=b[1]-a[1],ez=b[2]-a[2],fx=d[0]-a[0],fy=d[1]-a[1],fz=d[2]-a[2];let gx=c[0]-a[0],gy=c[1]-a[1],gz=c[2]-a[2];
    let nx=(ey+gy)*(fz+gz)-(ez+gz)*(fy+gy),ny=(ez+gz)*(fx+gx)-(ex+gx)*(fz+gz),nz=(ex+gx)*(fy+gy)-(ey+gy)*(fx+gx);const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
    let U4=uvs;if(!U4){const [tx,ty,tz,bx,by,bz]=basis(nx,ny,nz);const f=(p)=>[(p[0]-a[0])*tx+(p[1]-a[1])*ty+(p[2]-a[2])*tz+u0,(p[0]-a[0])*bx+(p[1]-a[1])*by+(p[2]-a[2])*bz+v0];U4=[[u0,v0],f(b),f(c),f(d)]}
    const i=this.v(...a,nx,ny,nz,...U4[0]);this.v(...b,nx,ny,nz,...U4[1]);this.v(...c,nx,ny,nz,...U4[2]);this.v(...d,nx,ny,nz,...U4[3]);this.tri(i,i+1,i+2);this.tri(i,i+2,i+3);return this}
  tri3(a,b,c,u0=0,v0=0){const ex=b[0]-a[0],ey=b[1]-a[1],ez=b[2]-a[2],fx=c[0]-a[0],fy=c[1]-a[1],fz=c[2]-a[2];let nx=ey*fz-ez*fy,ny=ez*fx-ex*fz,nz=ex*fy-ey*fx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const [tx,ty,tz,bx,by,bz]=basis(nx,ny,nz);const f=p=>[(p[0]-a[0])*tx+(p[1]-a[1])*ty+(p[2]-a[2])*tz+u0,(p[0]-a[0])*bx+(p[1]-a[1])*by+(p[2]-a[2])*bz+v0];
    const i=this.v(...a,nx,ny,nz,u0,v0);this.v(...b,nx,ny,nz,...f(b));this.v(...c,nx,ny,nz,...f(c));this.tri(i,i+1,i+2);return this}
  // oriented box: centre x,z ; axis (cx,cz) = local x ; sizes w (local x) d (local z) ; y0..y1 ; optional top scale
  box(x,z,ax,az,w,d,y0,y1,f='nsewt',ts=1,tz=ts){const bx=-az,bz=ax,p=(u,v,y)=>[x+ax*u+bx*v,y,z+az*u+bz*v],a=w/2,b=d/2,A=a*ts,B=b*tz;
    if(f.includes('s'))this.quad(p(-a,b,y0),p(a,b,y0),p(A,B,y1),p(-A,B,y1));if(f.includes('n'))this.quad(p(a,-b,y0),p(-a,-b,y0),p(-A,-B,y1),p(A,-B,y1));
    if(f.includes('e'))this.quad(p(a,b,y0),p(a,-b,y0),p(A,-B,y1),p(A,B,y1));if(f.includes('w'))this.quad(p(-a,-b,y0),p(-a,b,y0),p(-A,B,y1),p(-A,-B,y1));
    if(f.includes('t'))this.quad(p(-A,B,y1),p(A,B,y1),p(A,-B,y1),p(-A,-B,y1));if(f.includes('b'))this.quad(p(-a,-b,y0),p(a,-b,y0),p(a,b,y0),p(-a,b,y0));return this}
  tube(pts,r,seg=6,caps=false){let base=-1,Lg=0;const m=pts.length;for(let i=0;i<m;i++){const p=pts[i],q=pts[Math.min(m-1,i+1)],o=pts[Math.max(0,i-1)];let tx=q[0]-o[0],ty=q[1]-o[1],tz=q[2]-o[2];const l=Math.hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l;let ux=0,uy=1,uz=0;if(Math.abs(ty)>.9){ux=1;uy=0}
      let nx=uy*tz-uz*ty,ny=uz*tx-ux*tz,nz=ux*ty-uy*tx;const k=Math.hypot(nx,ny,nz);nx/=k;ny/=k;nz/=k;const bx=ty*nz-tz*ny,by=tz*nx-tx*nz,bz=tx*ny-ty*nx;const R=typeof r==='function'?r(i/(m-1)):r;if(i)Lg+=Math.hypot(p[0]-o[0],p[1]-o[1],p[2]-o[2]);const st=this.n;
      for(let s=0;s<=seg;s++){const a=s/seg*6.28318,c=Math.cos(a),e=Math.sin(a),X=nx*c+bx*e,Y=ny*c+by*e,Z=nz*c+bz*e;this.v(p[0]+X*R,p[1]+Y*R,p[2]+Z*R,X,Y,Z,s/seg*R*6.28,Lg)}
      if(i)for(let s=0;s<seg;s++){const a=base+s,b=st+s;this.tri(a,b,b+1);this.tri(a,b+1,a+1)}base=st}return this}
  out(){const c=this.n;if(!this.k)return null;const P=this.P,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<c*3;i++){const k=i%3,v=P[i];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v}const B=[0,1,2].map(k=>(lo[k]+hi[k])/2);B.push(Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2);const r={B,h:this.h,n:c,P:this.P.slice(0,c*3),N:this.Nn.slice(0,c*4),U:this.Uv.slice(0,c*2),T:this.T.slice(0,c*4),S:this.S.slice(0,c*4),D:this.D.slice(0,c*2),I:c>65535?this.I.slice(0,this.k):new Uint16Array(this.I.subarray(0,this.k))};this.k=0;for(const k of['P','Nn','Uv','T','S','D','I']){free(this[k]);this[k]=null}return r}
}
export function basis(nx,ny,nz){let tx=nz,tz=-nx;const l=Math.hypot(tx,tz);if(l<.02)return[1,0,0,0,0,-1];tx/=l;tz/=l;return[tx,0,tz,ny*tz,nz*tx-nx*tz,-ny*tx]}
// ------------------------------------------------------------------ weighted straight skeleton as emitted strips
// pts: [[x,z]] ccw in (x,z); sp: speed per edge (0 = vertical gable). cb(edge,a0,b0,b1,a1,t0,t1). Returns remaining loops if tmax stops it.
export function skeleton(pts,sp,cb,tmax=1e9){
  const n=pts.length,nx=[],nz=[];for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;nx.push(-dz/l);nz.push(dx/l)} // inward
  let loops=[{E:pts.map((_,i)=>i),V:pts.map(p=>[p[0],p[1]])}],t=0,guard=0;const done=[];
  while(loops.length&&guard++<220){
    // vertex velocities
    for(const L of loops){const m=L.E.length;L.W=L.V.map((_,i)=>{const a=L.E[(i+m-1)%m],b=L.E[i],det=nx[a]*nz[b]-nz[a]*nx[b];if(Math.abs(det)<1e-4){const s=(sp[a]+sp[b])/2;return[nx[b]*s,nz[b]*s]}return[(sp[a]*nz[b]-sp[b]*nz[a])/det,(nx[a]*sp[b]-nx[b]*sp[a])/det]})}
    let dt=tmax-t,ev=null;
    for(const L of loops){const m=L.E.length;for(let i=0;i<m;i++){const j=(i+1)%m,e=L.E[i],dx=nz[e],dz=-nx[e];const len=(L.V[j][0]-L.V[i][0])*dx+(L.V[j][1]-L.V[i][1])*dz,rate=(L.W[j][0]-L.W[i][0])*dx+(L.W[j][1]-L.W[i][1])*dz;if(rate<-1e-6){const q=Math.max(0,-len/rate);if(q<dt){dt=q;ev=null}}}
      if(m>3)for(let i=0;i<m;i++){const a=L.E[(i+m-1)%m],b=L.E[i];if(nz[a]*-nx[b]+nx[a]*nz[b]>-1e-3&&(nx[a]*nz[b]-nz[a]*nx[b])>-1e-3)continue;const V=L.V[i],W=L.W[i];
        for(let j=0;j<m;j++){if(j===i||(j+1)%m===i)continue;const e=L.E[j],p=L.V[j],d=(V[0]-p[0])*nx[e]+(V[1]-p[1])*nz[e],r=W[0]*nx[e]+W[1]*nz[e]-sp[e];if(r>-1e-6||d<-1e-4)continue;const q=Math.max(0,-d/r);if(q>=dt-1e-7)continue;const j2=(j+1)%m,X=V[0]+W[0]*q,Z=V[1]+W[1]*q,ax=p[0]+L.W[j][0]*q,az=p[1]+L.W[j][1]*q,bx=L.V[j2][0]+L.W[j2][0]*q,bz=L.V[j2][1]+L.W[j2][1]*q,dx=nz[e],dz=-nx[e];if((X-ax)*dx+(Z-az)*dz<-1e-3||(bx-X)*dx+(bz-Z)*dz<-1e-3)continue;dt=q;ev={L,i,j}}}}
    if(!(dt<1e6))return null;dt=Math.max(0,dt);
    for(const L of loops){const m=L.E.length,Q=L.V.map((v,i)=>[v[0]+L.W[i][0]*dt,v[1]+L.W[i][1]*dt]);if(dt>1e-6)for(let i=0;i<m;i++){const j=(i+1)%m;cb(L.E[i],L.V[i],L.V[j],Q[j],Q[i],t,t+dt)}L.V=Q}
    t+=dt;if(t>=tmax-1e-6)return{t,loops};
    const next=[];
    for(const L of loops){const S=[];if(ev&&ev.L===L){const m=L.E.length,{i,j}=ev,q=L.V[i];const A={E:[],V:[]},B={E:[],V:[]};for(let k=i;;k=(k+1)%m){A.E.push(L.E[k]);A.V.push(k===i?q:L.V[k]);if(k===j)break}for(let k=j;;k=(k+1)%m){B.E.push(L.E[k]);B.V.push(k===j?q:L.V[k]);if((k+1)%m===i)break}S.push(A,B)}else S.push(L);
      for(const M of S){let ch=true;while(ch&&M.E.length>2){ch=false;const m=M.E.length;for(let i=0;i<m;i++){const j=(i+1)%m,e=M.E[i],len=(M.V[j][0]-M.V[i][0])*nz[e]-(M.V[j][1]-M.V[i][1])*nx[e];if(len<2e-3){M.E.splice(i,1);M.V.splice(j,1);if(j===0){M.V.unshift(M.V.pop())}ch=true;break}
            const a=M.E[(i+m-1)%m];if(nx[a]*nx[e]+nz[a]*nz[e]<-.9995){ // zero-width spike along a new ridge
              const k=(i+m-1)%m,la=Math.hypot(M.V[k][0]-M.V[i][0],M.V[k][1]-M.V[i][1]),lb=Math.hypot(M.V[j][0]-M.V[i][0],M.V[j][1]-M.V[i][1]);if(la<=lb+1e-3){M.V[i]=M.V[k];M.E.splice(k,1);M.V.splice(k,1)}else{M.V[i]=M.V[j];M.E.splice(i,1);M.V.splice(j,1);if(j===0)M.V.unshift(M.V.pop())}ch=true;break}}}
        if(M.E.length>2){let A=0;for(let i=0;i<M.V.length;i++){const p=M.V[i],q=M.V[(i+1)%M.V.length];A+=p[0]*q[1]-q[0]*p[1]}if(A>1e-3)next.push({E:M.E,V:M.V})}}}
    loops=next}
  return guard<220?{t,loops:[]}:null}
// small ear clipping for flat roofs (returns index triples, ccw input)
export function earcut(P){const n=P.length,I=[...Array(n).keys()],T=[];const ar=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);let g=0;while(I.length>3&&g++<4000){let ok=false;for(let i=0;i<I.length;i++){const a=I[(i+I.length-1)%I.length],b=I[i],c=I[(i+1)%I.length];if(ar(P[a],P[b],P[c])<=1e-9)continue;let inside=false;for(const k of I)if(k!==a&&k!==b&&k!==c&&ar(P[a],P[b],P[k])>=0&&ar(P[b],P[c],P[k])>=0&&ar(P[c],P[a],P[k])>=0){inside=true;break}if(inside)continue;T.push(a,b,c);I.splice(i,1);ok=true;break}if(!ok)I.splice(0,1)}if(I.length===3)T.push(...I);return T}
export function offsetPoly(P,o){const n=P.length;return P.map((p,i)=>{const a=P[(i+n-1)%n],b=P[(i+1)%n],oa=o[(i+n-1)%n],ob=o[i];let ax=p[0]-a[0],az=p[1]-a[1],bx=b[0]-p[0],bz=b[1]-p[1];const la=Math.hypot(ax,az)||1,lb=Math.hypot(bx,bz)||1;const n1=[az/la,-ax/la],n2=[bz/lb,-bx/lb],det=n1[0]*n2[1]-n1[1]*n2[0];if(Math.abs(det)<.12)return[p[0]+n2[0]*Math.max(oa,ob),p[1]+n2[1]*Math.max(oa,ob)];return[p[0]+(oa*n2[1]-ob*n1[1])/det,p[1]+(n1[0]*ob-n2[0]*oa)/det]})}

// ------------------------------------------------------------------ palettes
const BR=[[255,255,255],[236,226,222],[255,240,228],[222,214,212],[246,232,230]];
const REND=[[250,248,240],[238,230,210],[226,214,190],[214,212,206],[244,238,226],[205,196,180]];
const DOOR=[[42,58,96],[120,28,30],[28,64,48],[30,30,32],[225,225,222],[84,30,48],[60,90,110],[150,150,148]];
const CLAD=[[190,198,204],[150,164,176],[96,120,140],[206,202,188],[120,140,126],[70,78,88],[176,60,50]];
const pick=(a,r)=>a[Math.min(a.length-1,r*a.length|0)];

export function buildTile(ti,tj,sec,lod){
  const [h,b,g,r,t,l,k]=sec;const q=[];for(let i=0;i<4;i++)q.push({a:new Buf(),d:new Buf(),f:new Buf()});
  const H=(x,z)=>{const u=Math.min(N-1.001,Math.max(0,x/8)),v=Math.min(N-1.001,Math.max(0,z/8)),a=u|0,c=v|0,f=u-a,e=v-c;return((h[c*N+a]*(1-f)+h[c*N+a+1]*f)*(1-e)+(h[(c+1)*N+a]*(1-f)+h[(c+1)*N+a+1]*f)*e)/20};
  const Q=(x,z)=>q[(x>=200?1:0)+(z>=200?2:0)];const cars=[],lamps=[],trees=[],signs=[];
  const roads=parseLines(r,1);
  for(let i=0;i<b.length;){const m=b[i];building(b,i,m);i+=10+2*m}
  function building(b,i,m){
    const kind=b[i+1]&255,roof=(b[i+1]>>8)&255,wm=b[i+2]&255,rm=(b[i+2]>>8)&255;let eH=(b[i+3]&65535)/U;const front=b[i+4]&255,nfl=(b[i+4]>>8)&255,fd=(b[i+5]&255)/10,R=((b[i+5]>>8)&255)/10,pm=b[i+6]|b[i+7]<<15,seed=b[i+8]&4095,r1=((b[i+8]>>12)&7)/7,fl=b[i+9];
    const P=[];for(let k=0;k<m;k++)P.push([b[i+10+2*k]/U,b[i+11+2*k]/U]);let cx=0,cz=0,g0=1e9,g1=-1e9;for(const p of P){cx+=p[0];cz+=p[1];const y=H(p[0],p[1]);g0=Math.min(g0,y);g1=Math.max(g1,y)}cx/=m;cz/=m;if(kind===4&&roof<3&&g1-g0<6)eH+=0;
    const y0=g0*.35+g1*.65+.12,yb=g0-.4,ye=y0+eH,B=Q(cx,cz),A=B.a,near=fl&8,mid=fl&16,sd=Math.floor(hash(seed,ti*7+3)*255),hs=(n)=>hash(Math.floor(cx*13+cz*7+ti*91+tj*57),n);
    const house=kind>=1&&kind<=6,E=[];for(let k=0;k<m;k++){const a=P[k],c=P[(k+1)%m],L=Math.hypot(c[0]-a[0],c[1]-a[1]);E.push({a,c,L,nx:(c[1]-a[1])/(L||1),nz:-(c[0]-a[0])/(L||1),party:k<30&&(pm>>k)&1})}
    // colours
    let tw=wm===10?pick(CLAD,r1):wm===7||wm===8?pick(REND,house?hs(3):r1):pick(BR,hash(seed,5));tw=tw.map(v=>Math.min(255,v*(.93+hs(1)*.1)));if(kind===1||kind===10)tw=tw.map(v=>v*(.84+.16*hash(seed,8)));const tr=.86+hs(2)*.2;const rc=[Math.min(255,235*tr),Math.min(255,235*tr),Math.min(255,235*tr)];
    const style=[0,2,1,1,1,1,2,3,8,2,4,6,5,0,0,7,10,5,9,0][kind]||0;const winS=kind===0?0:style;
    const ped=kind===13||kind===14;
    if(kind===19)return glassy();
    // ---- walls
    E.forEach((e,k)=>{if(e.L<.05)return;const fr=k===front;let st=e.party?0:winS;let flg=0;const sH=eH;if(house){if(e.L<1.9)st=0;else if(fr)flg|=1|(kind===1&&hash(seed,2)<.62?2:0)|(((seed+(kind===1?0:Math.floor(hs(6)*2)))&1)?128:0);else if(!frontal(e,E[front])&&!isRear(e,E[front])&&e.L>3&&kind!==6&&(kind===1||hs(k+9)<.45))st=0;else if(isRear(e,E[front]))flg|=4}
      let base=0;if((kind===9||kind===10&&(fl&1))&&fr&&e.L>2.6){base=Math.min(3.5,eH*.62);shopfront(e,base,hs(20+k))}
      A.set(wm,st,(sd+k*37+Math.floor(hs(4)*200))&255,flg|(kind===1||kind===10||kind===18?8:0)|(kind===12&&r1>.5?16:0)).tint(tw[0],tw[1],tw[2]).dim(e.L,eH);
      const Y0=base?y0+base:yb;wq(A,e,Y0,ye,Y0-y0)});
    // ---- roof
    let topY=ye;const pitchOf={1:kind===1?.72:kind===4?.78:.7,2:kind===2?.82:.7,3:1.9,4:.13,5:.6,6:.25};
    if(roof===0){flat(P,ye,rm)}
    else{const tn=pitchOf[roof]||.7,o=E.map(e=>0),sp=E.map(e=>1);
      const OV=ped?.12:.3;E.forEach((e,k)=>{let gable=0;if(roof===4){gable=0}else if(e.party)gable=1;else if(roof===1&&!frontal(e,E[front])&&!isRear(e,E[front]))gable=1;sp[k]=gable&&roof!==2?0:e.party?0:1;o[k]=e.party?0:sp[k]?OV:.1});
      if(roof===4||roof===1&&(kind===13||kind===18||kind===16)){ // span the short way: gables on the ends of the long axis
        let bi=0,bl=0;E.forEach((e,k)=>{if(e.L>bl){bl=e.L;bi=k}});const M=E[bi];E.forEach((e,k)=>{const d=Math.abs(e.nx*M.nx+e.nz*M.nz);sp[k]=d>.7?1:0;o[k]=sp[k]?OV:.05})}
      if(sp.filter(s=>s).length<2)sp.fill(1);
      const X=offsetPoly(P,o),parts=[];let area=0;const cap=roof===3?1.7:roof===4?40:kind===4||house?6.5:9;
      const res=skeleton(X,sp,(e,a0,b0,b1,a1,t0,t1)=>{parts.push([e,a0,b0,b1,a1,t0,t1]);area+=quadA(a0,b0,b1,a1)},cap);
      const PA=polyA(X);let left=0;if(res)for(const L of res.loops)left+=polyA(L.V);
      if(!res||Math.abs(area+left-PA)>PA*.04+.5){flat(P,ye,15)}
      else{const ey=ye-OV*tn;A.set(rm,0,sd,64).tint(rc[0],rc[1],rc[2]);if(rm===10&&ped){const c=pick(CLAD,hash(seed,9));A.tint(c[0]*.8,c[1]*.8,c[2]*.8)}
        for(const[e,a0,b0,b1,a1,t0,t1]of parts){const yA=ey+t0*tn,yB=ey+t1*tn;topY=Math.max(topY,yB);
          if(sp[e])A.quad([b0[0],yA,b0[1]],[a0[0],yA,a0[1]],[a1[0],yB,a1[1]],[b1[0],yB,b1[1]],0,0,roofUV(E[e],b0,a0,a1,b1,t0*Math.hypot(1,tn),t1*Math.hypot(1,tn)));
          else if(yB>yA+.02){const n=E[e],in_=o[e]-(.001);const w=p=>[p[0]-n.nx*in_,p[1]-n.nz*in_],q0=w(b0),q1=w(a0),q2=w(a1),q3=w(b1);const T0=A.t,S0=A.s;A.set(wm,0,sd,0).tint(tw[0],tw[1],tw[2]).dim(n.L,eH);const uu=p=>(p[0]-E[e].c[0])*n.nz*1+(p[1]-E[e].c[1])*-n.nx;A.quad([q0[0],yA,q0[1]],[q1[0],yA,q1[1]],[q2[0],yB,q2[1]],[q3[0],yB,q3[1]],0,0,[[uu(q0),yA-y0],[uu(q1),yA-y0],[uu(q2),yB-y0],[uu(q3),yB-y0]]);A.t=T0;A.s=S0;
            if(mid&&!E[e].party){const D=B.d;D.set(7,0,0,0).tint(house&&hash(seed,4)<.6?235:60,house&&hash(seed,4)<.6?235:60,house&&hash(seed,4)<.6?232:62);const e1=[a0,a1,yA,yB],e2=[b1,b0,yB,yA];for(const[p,s,yp,ys]of[e1,e2])if(Math.hypot(p[0]-s[0],p[1]-s[1])>.05)D.quad([p[0],yp-.2,p[1]],[s[0],ys-.2,s[1]],[s[0],ys+.02,s[1]],[p[0],yp+.02,p[1]])}}}
        if(left>.5){const ty=ey+res.t*tn;for(const L of res.loops)flat(L.V,ty,15,0)}
        // fascia, soffit and gutter along the eaves
        const wh=house&&hash(seed,4)<.6;E.forEach((e,k)=>{if(!sp[k]||e.L<.3||e.party)return;const a=X[k],c=X[(k+1)%m],yf=ey-.17;const D=mid?B.d:null;if(!D)return;D.set(7,0,0,0).tint(...(wh?[232,232,230]:kind===10||kind===6?[190,180,160]:[58,56,56]));D.quad([c[0],yf,c[1]],[a[0],yf,a[1]],[a[0],ey+.01,a[1]],[c[0],ey+.01,c[1]]);const wa=e.a,wc=e.c;D.quad([wa[0],yf,wa[1]],[a[0],yf,a[1]],[c[0],yf,c[1]],[wc[0],yf,wc[1]]);
          if(near&&e.L>1.5){const gt=wh?[225,225,224]:[36,36,38];D.set(7,0,0,0).tint(...gt);const ox=e.nx*.05,oz=e.nz*.05;D.tube([[a[0]+ox,ey-.05,a[1]+oz],[c[0]+ox,ey-.05,c[1]+oz]],.055,5);const s=.18/e.L,px=wa[0]+(wc[0]-wa[0])*s,pz=wa[1]+(wc[1]-wa[1])*s;D.tube([[px+e.nx*(OV+.02),ey-.1,pz+e.nz*(OV+.02)],[px+e.nx*.07,ey-.42,pz+e.nz*.07],[px+e.nx*.07,Math.min(yb+.5,y0),pz+e.nz*.07]],.036,5)}});
        // ridge tiles
        if(mid&&house){}
      }}
    if(house)houseBits();else if(kind===18||kind===10||kind===16)others();else if(roof===0&&(kind>=7&&kind<=17)&&polyA(P)>180)plant();
    if(ped)shed();
    // ---- helpers
    function roofUV(e,b0,a0,a1,b1,v0,v1){const T=[e.nz,-e.nx],f=p=>p[0]*T[0]+p[1]*T[1];return[[f(b0),v0],[f(a0),v0],[f(a1),v1],[f(b1),v1]]}
    function flat(P,y,layer,par=.45){const T=earcut(P);A.set(layer,0,sd,64).tint(rc[0],rc[1],rc[2]);const o=A.n;for(const p of P)A.v(p[0],y,p[1],0,1,0,p[0],-p[1]);for(let q=0;q<T.length;q+=3)A.tri(o+T[q],o+T[q+2],o+T[q+1]);
      if(par&&!(kind===0)){const I=offsetPoly(P,P.map(()=>-.28)),n=P.length;const cop=kind===10||kind===5?[205,196,176]:[176,176,172];for(let k=0;k<n;k++){const a=P[k],c=P[(k+1)%n],ia=I[k],ic=I[(k+1)%n];A.set(wm,0,sd,0).tint(tw[0],tw[1],tw[2]).dim(1,1);A.quad([c[0],y,c[1]],[a[0],y,a[1]],[a[0],y+par,a[1]],[c[0],y+par,c[1]]);A.quad([ia[0],y,ia[1]],[ic[0],y,ic[1]],[ic[0],y+par,ic[1]],[ia[0],y+par,ia[1]]);A.set(7,0,sd,0).tint(...cop);A.quad([c[0],y+par,c[1]],[a[0],y+par,a[1]],[ia[0],y+par,ia[1]],[ic[0],y+par,ic[1]])}}
      else if(kind===0){const D=A;D.set(7,0,0,0).tint(210,210,206);const X=offsetPoly(P,P.map(()=>.08)),n=P.length;for(let k=0;k<n;k++){const a=X[k],c=X[(k+1)%n];D.quad([c[0],y-.14,c[1]],[a[0],y-.14,a[1]],[a[0],y+.03,a[1]],[c[0],y+.03,c[1]])}}}
    function plant(){const n=1+(hs(30)*3|0),bw=Math.sqrt(polyA(P));for(let q=0;q<n;q++){const a=E[front],x=cx+(hs(31+q)-.5)*bw*.4,z=cz+(hs(41+q)-.5)*bw*.4,s=1.4+hs(51+q)*3;if(!inside(P,x,z))continue;A.set(10,0,sd,0).tint(176,180,182);A.box(x,z,a.nx,a.nz,s,s*.7,ye,ye+1.2+hs(61+q)*1.6)}if(kind===8||kind===7&&eH>14){const a=E[front];A.set(9,0,sd,0).tint(210,208,200);A.box(cx,cz,a.nx,a.nz,5,4,ye,ye+3)}}
    function shed(){if(!mid)return;const D=B.d;E.forEach((e,k)=>{if(e.L<9)return;const n=Math.min(4,e.L/9|0);if(hs(70+k)<.35)return;const c=pick([[60,90,140],[200,200,196],[70,76,82],[140,40,36]],hs(77));for(let q=0;q<n;q++){const f=(q+.5)/n,x=e.a[0]+(e.c[0]-e.a[0])*f+e.nx*.03,z=e.a[1]+(e.c[1]-e.a[1])*f+e.nz*.03,w=1.9,T=[e.nz,-e.nx],y=Math.max(y0,H(x,z)),hh=Math.min(4.2,eH-.6);D.set(10,0,0,128).tint(...c);D.quad([x-T[0]*w,y,z-T[1]*w],[x+T[0]*w,y,z+T[1]*w],[x+T[0]*w,y+hh,z+T[1]*w],[x-T[0]*w,y+hh,z-T[1]*w],0,0,[[0,-w],[0,w],[hh,w],[hh,-w]])}})}
    function others(){const ch=kind===16?0:kind===10?3:2;if(kind===16){ // tower on the end furthest from the street door
        if(polyA(P)>150&&hs(80)<.7){const e=E.reduce((a,b)=>a.L>b.L?a:b),x=e.a[0]*.86+e.c[0]*.14-e.nx*2.2,z=e.a[1]*.86+e.c[1]*.14-e.nz*2.2,th=eH*1.9+4;A.set(wm,10,sd,8).tint(...tw).dim(4.4,th);const T=[e.nz,-e.nx];for(const[nx,nz]of[[e.nx,e.nz],[-e.nx,-e.nz],[T[0],T[1]],[-T[0],-T[1]]]){const s=2.2,tx=nz,tz=-nx,mx=x+nx*s,mz=z+nz*s;wq(A,{a:[mx+tx*s,mz+tz*s],c:[mx-tx*s,mz-tz*s],L:4.4,nx,nz},yb,y0+th,yb-y0)}A.set(11,0,sd,64).tint(...rc);const o=2.3,y=y0+th;const c=[[-o,-o],[o,-o],[o,o],[-o,o]].map(([u,v])=>[x+T[0]*u+e.nx*v,y,z+T[1]*u+e.nz*v]),ap=[x,y+(hs(81)<.5?9:2.4),z];for(let q=0;q<4;q++)A.tri3(c[(q+1)%4],c[q],ap)}}
      for(let q=0;q<ch;q++){const e=E[(front+q*2+1)%m];if(e.L<2)continue;stack((e.a[0]+e.c[0])/2-e.nx*.6,(e.a[1]+e.c[1])/2-e.nz*.6,e.nx,e.nz,ye,Math.max(ye+2.2,topY+.9),wm===5?5:0,3)}}
    function stack(x,z,ax,az,ya,yt,lay,pots){A.set(lay,0,sd,0).tint(tw[0]*.85,tw[1]*.82,tw[2]*.8).dim(1,1);A.box(x,z,ax,az,.52,.34+pots*.24,ya,yt-.22,'nsew');A.box(x,z,ax,az,.64,.46+pots*.24,yt-.22,yt-.02,'nsewtb');A.set(7,0,0,0).tint(150,146,140);A.box(x,z,ax,az,.5,.32+pots*.24,yt-.02,yt+.05,'nsewt',.86);
      if(mid){const D=B.d;D.set(8,0,0,0);for(let p=0;p<pots;p++){const o=(p-(pots-1)/2)*.27,c=hs(90+p)<.7?[196,128,92]:[222,200,160];D.tint(...c);const hh=.32+hs(95+p)*.22;D.tube([[x-az*o,yt,z+ax*o],[x-az*o,yt+hh*.8,z+ax*o],[x-az*o,yt+hh,z+ax*o]],t=>t<.4?.115:t<.9?.095:.12,7)}}}
    function shopfront(e,hh,s){A.set(7,11,(s*255)|0,1).tint(255,255,255).dim(e.L,hh);wq(A,e,yb,y0+hh,yb-y0);const D=mid?B.d:A;const c=pick([[32,40,52],[120,24,28],[20,70,60],[220,214,200],[24,24,26],[36,60,110],[190,150,40]],s);D.set(7,12,(s*255)|0,0).tint(...c).dim(e.L,.62);const o=.16,T=[e.nz,-e.nx],x0=e.c[0]+e.nx*o,z0=e.c[1]+e.nz*o,x1=e.a[0]+e.nx*o,z1=e.a[1]+e.nz*o,ya=y0+hh-.72,yc=y0+hh-.06;D.quad([x0,ya,z0],[x1,ya,z1],[x1,yc,z1],[x0,yc,z0],0,0,[[0,0],[e.L,0],[e.L,.62],[0,.62]]);D.set(7,0,0,0);D.quad([e.c[0],yc+.04,e.c[1]],[x0,yc,z0],[x1,yc,z1],[e.a[0],yc+.04,e.a[1]]);D.quad([x0,ya,z0],[e.c[0],ya,e.c[1]],[e.a[0],ya,e.a[1]],[x1,ya,z1])}
    function glassy(){const bus=eH;A.set(7,0,0,0).tint(220,222,222);for(const e of E){if(e.L<.4)continue;A.set(9,0,0,0).tint(205,205,202);A.box(e.a[0]-e.nx*.3,e.a[1]-e.nz*.3,e.nx,e.nz,.22,.22,yb,ye,'nsew');A.set(7,0,0,0).tint(225,226,226);wq(A,e,ye-.25,ye+.12,0)}flat(P,ye+.02,15,0)}
    // ---- domestic detail
    function houseBits(){const e=E[front];if(e.L<2)return;const Tx=e.nz,Tz=-e.nx,L=e.L,D=mid?B.d:A;const F=(u,o)=>[e.c[0]+Tx*u+e.nx*o,e.c[1]+Tz*u+e.nz*o]; // u from the left (seen from the street), o outward
      let lo=1e9,hi=-1e9,dep=0;for(const p of P){const u=(p[0]-e.c[0])*Tx+(p[1]-e.c[1])*Tz,o=-((p[0]-e.c[0])*e.nx+(p[1]-e.c[1])*e.nz);lo=Math.min(lo,u);hi=Math.max(hi,u);dep=Math.max(dep,o)}
      const doorL=(seed+(kind===1?0:Math.floor(hs(6)*2)))&1,n=Math.max(1,Math.floor((L-.5)/(kind===1||kind===6?2.45:2.9)+.35)),cw=L/n,du=doorL?cw/2:L-cw/2;
      // chimneys
      if((kind===1||kind===2||kind===6||kind===3&&hash(seed,6)<.55||kind===5&&hash(seed,6)<.5)){let placed=0;E.forEach((g,k)=>{if(placed||k===front||g.L<3)return;const side=!frontal(g,e)&&!isRear(g,e);if(!side)return;if(g.party&&(g.nx*.83+g.nz*.55)<0&&kind===1)return;placed=1;const f=kind===2?.5:.5,x=g.a[0]+(g.c[0]-g.a[0])*f-g.nx*.36,z=g.a[1]+(g.c[1]-g.a[1])*f-g.nz*.36;stack(x,z,g.nx,g.nz,ye-.2,Math.max(topY+1.05,ye+2.2),wm===7||wm===8?0:wm>6?1:wm,kind===1?4:kind===5?2:3)})}
      // bays
      const bay=(kind===1&&fd>1.3&&hash(seed,11)<.7)||(kind===2&&hash(seed,11)<.75)||(kind===6&&hs(12)<.7);let bu=du<L/2?Math.min(L-1.35,L*.68):Math.max(1.35,L*.32);
      if(bay&&L>4.2){const two=kind===2||kind===6&&hs(13)<.5,w=1.25,o=.72,yt=y0+(two?eH-.05:2.75),q=[F(bu-w,0),F(bu-w*.62,o),F(bu+w*.62,o),F(bu+w,0)];for(let s=0;s<3;s++){const a=q[s],c=q[s+1],l=Math.hypot(c[0]-a[0],c[1]-a[1]),nx=(c[1]-a[1])/-l*-1,nz=(c[0]-a[0])/-l;const N1=[-(c[1]-a[1])/l,(c[0]-a[0])/l];const ok=N1[0]*e.nx+N1[1]*e.nz>0?N1:[-N1[0],-N1[1]];A.set(wm,14,sd,1<<3|(two?0:32)).tint(...tw).dim(l,two?eH:2.75);A.quad([a[0],yb,a[1]],[c[0],yb,c[1]],[c[0],yt,c[1]],[a[0],yt,a[1]],0,0,[[0,yb-y0],[l,yb-y0],[l,yt-y0],[0,yt-y0]])}
        const c2=[F(bu-w-.1,-.02),F(bu-w*.62-.08,o+.14),F(bu+w*.62+.08,o+.14),F(bu+w+.1,-.02)],up=two?.85:.75,tI=[F(bu-w*.5,-.02),F(bu+w*.5,-.02)];A.set(rm,0,sd,64).tint(...rc);const y=yt+.02;A.quad([c2[1][0],y,c2[1][1]],[c2[2][0],y,c2[2][1]],[tI[1][0],y+up,tI[1][1]],[tI[0][0],y+up,tI[0][1]]);A.tri3([c2[0][0],y,c2[0][1]],[c2[1][0],y,c2[1][1]],[tI[0][0],y+up,tI[0][1]]);A.tri3([c2[2][0],y,c2[2][1]],[c2[3][0],y,c2[3][1]],[tI[1][0],y+up,tI[1][1]]);if(mid){D.set(7,0,0,0).tint(232,230,226);for(let s=0;s<3;s++)D.quad([c2[s][0],y-.16,c2[s][1]],[c2[s+1][0],y-.16,c2[s+1][1]],[c2[s+1][0],y+.01,c2[s+1][1]],[c2[s][0],y+.01,c2[s][1]])}}
      // porch or canopy, step
      if(mid){const q=F(du,.45);D.set(9,0,0,0).tint(214,208,196);D.box(q[0],q[1],Tx,Tz,1.3,.9,yb,y0+.02,'nsewt');if((kind===3||kind===4||kind===5)&&hs(14)<.55){const p=F(du,.5),yy=y0+2.35;A.set(rm,0,sd,64).tint(...rc);const a=F(du-.85,.98),b1=F(du+.85,.98),c1=F(du+.85,0),d1=F(du-.85,0);A.quad([a[0],yy,a[1]],[b1[0],yy,b1[1]],[c1[0],yy+.55,c1[1]],[d1[0],yy+.55,d1[1]]);D.set(7,0,0,0).tint(236,236,234);D.quad([a[0],yy-.14,a[1]],[b1[0],yy-.14,b1[1]],[b1[0],yy+.01,b1[1]],[a[0],yy+.01,a[1]]);for(const s of[-.78,.78]){const w=F(du+s,.9);D.box(w[0],w[1],Tx,Tz,.09,.09,y0,yy-.1,'nsew')}}}
      // rear offshoot on plain rectangular terrace houses
      const rear=E.reduce((a,b)=>(b.nx*e.nx+b.nz*e.nz)<-.8&&b.L>a.L?b:a,{L:0});let off=0;
      if(kind===1&&m<=5&&R>5&&rear.L>3.6){const w=rear.L*.46,d=Math.min(4.2,R*.5),hh=eH*(hs(15)<.6?.86:.5),s=(seed&1)?1:-1,mx=(rear.a[0]+rear.c[0])/2,mz=(rear.a[1]+rear.c[1])/2,Rx=rear.nz,Rz=-rear.nx,c=(u,o)=>[mx+Rx*u+rear.nx*o,mz+Rz*u+rear.nz*o],u0=s*(rear.L/2-w-.02),u1=s*(rear.L/2-.02);off=d;const lo=Math.min(u0,u1),hi=Math.max(u0,u1),a=c(hi,0),b1=c(hi,d),b2=c(lo,d),a2=c(lo,0);
        for(const[p,q,nx,nz]of[[a,b1,Rx,Rz],[b1,b2,rear.nx,rear.nz],[b2,a2,-Rx,-Rz]]){const l=Math.hypot(q[0]-p[0],q[1]-p[1]);A.set(wm,l>1.9?2:0,(sd+91)&255,8|(nx===rear.nx?0:64&0)).tint(...tw).dim(l,hh);A.quad([q[0],yb,q[1]],[p[0],yb,p[1]],[p[0],y0+hh,p[1]],[q[0],y0+hh,q[1]].slice(),0,0,[[0,yb-y0],[l,yb-y0],[l,hh],[0,hh]])}
        const hy=y0+hh,rs=s>0?[a2,b2,b1,a]:[a,b1,b2,a2];const lowS=[c(s*(rear.L/2-w-.2),-.0),c(s*(rear.L/2-w-.2),d+.12)],hiS=[c(s*rear.L/2,0),c(s*rear.L/2,d+.12)];A.set(rm,0,sd,64).tint(...rc);const V=[[lowS[0][0],hy-.05,lowS[0][1]],[lowS[1][0],hy-.05,lowS[1][1]],[hiS[1][0],hy+w*.5,hiS[1][1]],[hiS[0][0],hy+w*.5,hiS[0][1]]];s>0?A.quad(V[1],V[0],V[3],V[2]):A.quad(V[0],V[1],V[2],V[3]);
        A.set(wm,0,sd,0).tint(...tw);const f0=c(s*(rear.L/2-w-.02),d),f1=c(s*rear.L/2,d);s>0?A.tri3([f0[0],hy,f0[1]].slice(),[f1[0],hy+w*.5,f1[1]],[f1[0],hy,f1[1]]):0;s>0?A.tri3([f0[0],hy,f0[1]],[f1[0],hy,f1[1]],[f1[0],hy+w*.5,f1[1]]):A.tri3([f1[0],hy,f1[1]],[f0[0],hy,f0[1]],[f1[0],hy+w*.5,f1[1]])}
      if(!mid)return;
      // garden and yard walls. G(u,o): o measured outward from the front line
      const gy=(x,z)=>H(x,z);const wallLine=(p,q,hh,type,cap=true)=>{const dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz);if(L<.4)return;const n=Math.max(1,Math.ceil(L/5)),ax=dx/L,az=dz/L;for(let s=0;s<n;s++){const a=s/n,b=(s+1)/n,x0=p[0]+dx*a,z0=p[1]+dz*a,x1=p[0]+dx*b,z1=p[1]+dz*b,ya=gy(x0,z0),yb=gy(x1,z1);seg(x0,z0,x1,z1,ax,az,ya,yb,hh,type,cap)}};
      const seg=(x0,z0,x1,z1,ax,az,ya,yb,hh,type,cap)=>{const w=type===1?.045:type===0?.115:.05,nx=-az*w,nz=ax*w;const Dd=B.d;if(type===0)Dd.set(wm<5?wm:0,0,sd,0).tint(tw[0]*.92,tw[1]*.9,tw[2]*.88);else Dd.set(13,0,0,32).tint(...pick([[150,110,74],[124,96,72],[96,84,74],[140,126,108]],hash(seed,31)));
        const p=(x,z,s,y)=>[x+nx*s,y,z+nz*s];Dd.quad(p(x0,z0,1,ya-.3),p(x1,z1,1,yb-.3),p(x1,z1,1,yb+hh),p(x0,z0,1,ya+hh),0,0,[[0,-.3],[5,-.3],[5,hh],[0,hh]].map(([u,v],i)=>[u?Math.hypot(x1-x0,z1-z0):0,v]));Dd.quad(p(x1,z1,-1,yb-.3),p(x0,z0,-1,ya-.3),p(x0,z0,-1,ya+hh),p(x1,z1,-1,yb+hh),0,0,[[0,-.3],[Math.hypot(x1-x0,z1-z0),-.3],[Math.hypot(x1-x0,z1-z0),hh],[0,hh]]);
        const c=type===0?1.35:1;if(type===0)Dd.set(9,0,0,0).tint(206,196,178);Dd.quad(p(x0,z0,c,ya+hh),p(x1,z1,c,yb+hh),p(x1,z1,-c,yb+hh),p(x0,z0,-c,ya+hh));if(type===1&&near){Dd.set(13,0,0,32).tint(130,110,90);Dd.box(x0,z0,ax,az,.1,.1,ya-.2,ya+hh+.06,'nsewt')}};
      const Rf=o=>-(dep+o),lft=E.some(g=>g.party&&((g.a[0]+g.c[0])/2-e.c[0])*Tx+((g.a[1]+g.c[1])/2-e.c[1])*Tz<lo+.6),yard=kind===1||kind===6,wt=yard?0:hash(seed,21)<.18?0:1,wh=yard?1.95:1.65;
      if(R>1.6){const Rr=Math.min(R,yard?9.5:15);wallLine(F(hi,Rf(-dep*.0)),F(hi,Rf(Rr)),wh,wt);if(!lft)wallLine(F(lo,Rf(Rr)),F(lo,Rf(0)),wh,wt);
        if(yard&&hi-lo>2.4){const gw=.95,gp=(seed&1)?hi-.4-gw:lo+.4;wallLine(F(gp,Rf(Rr)),F(lo,Rf(Rr)),wh,wt);wallLine(F(hi,Rf(Rr)),F(gp+gw,Rf(Rr)),wh,wt);const a=F(gp,Rf(Rr)),b2=F(gp+gw,Rf(Rr)),y=gy(...a);const c=pick(DOOR,hs(16));B.d.set(13,0,0,32).tint(...c);for(const[p,q]of[[a,b2],[b2,a]])B.d.quad([p[0],y,p[1]],[q[0],y,q[1]],[q[0],y+1.9,q[1]],[p[0],y+1.9,p[1]])}else wallLine(F(hi,Rf(Rr)),F(lo,Rf(Rr)),wh,wt);
        // wheelie bins, sheds and washing
        const bn=near?2:0;for(let q=0;q<bn;q++)bin(F(lo+.6+q*.72+hs(17)*Math.max(0,hi-lo-2.4),Rf(yard?Rr+.55:.6)),Tx,Tz,q);
        if(!yard&&Rr>6&&hs(18)<.5){const p=F(hs(19)<.5?lo+1.6:hi-1.6,Rf(Rr-1.5)),y=gy(...p);const c=pick([[120,90,60],[90,100,80],[140,120,96]],hs(22));B.d.set(13,0,0,32).tint(...c);B.d.box(p[0],p[1],Tx,Tz,2.1,1.6,y-.1,y+1.9,'nsew');B.d.set(15,0,0,64).tint(200,200,200);B.d.box(p[0],p[1],Tx,Tz,2.3,1.8,y+1.88,y+2.35,'nsewt',1,.08)}}
      if(fd>1.2){const Fd=Math.min(fd,8),ty=hash(seed,23),fh=yard?.75:.8,drive=!yard&&hi-lo>6&&Fd>4.2&&hs(24)<.7,gu=du;const gw=drive?2.9:1.05,g0_=Math.max(lo,Math.min(hi-gw,drive?(du<L/2?lo:hi-gw):gu-gw/2));
        const line=(a,b)=>{if(b-a<.3)return;if(ty<.55)wallLine(F(a,Fd),F(b,Fd),fh,0);else if(ty<.85)hedge(F(a,Fd-.35),F(b,Fd-.35),1.0+hs(25)*.7,.7);else wallLine(F(a,Fd),F(b,Fd),.95,1)};line(lo,g0_);line(g0_+gw,hi);if(ty>.2){const s=hs(26);if(s<.45)hedge(F(hi-.1,.3),F(hi-.1,Fd),.9+hs(27)*.8,.6);else wallLine(F(hi,Fd),F(hi,.1),ty<.55?fh:.95,ty<.55?0:1)}
        // path or drive
        const pa=F(g0_,Fd),pb=F(g0_+gw,Fd),pc=F(g0_+gw,.02),pd=F(g0_,.02),up=.035;B.d.set(pick([9,1,15,9],hs(28)),0,0,64).tint(...(hs(28)>.3&&hs(28)<.5?[210,180,170]:[205,200,192]));B.d.quad([pa[0],gy(...pa)+up,pa[1]],[pb[0],gy(...pb)+up,pb[1]],[pc[0],gy(...pc)+up,pc[1]],[pd[0],gy(...pd)+up,pd[1]]);if(drive&&hs(29)<.62&&Fd>4.4){const c=F(g0_+gw/2,Fd-2.5);cars.push(c[0],gy(...c)+.035,c[1],Math.atan2(e.nx,e.nz)+(hs(32)<.5?Math.PI:0),hs(33),hs(34))}}
      if(near){ // aerials, dishes, alarm boxes
        if(hs(35)<.5){const p=F(hs(36)<.5?.5:L-.5,-dep/2),y=topY;B.d.set(7,0,0,0).tint(120,122,124);B.d.tube([[p[0],y-.3,p[1]],[p[0],y+1.9,p[1]]],.018,4);B.d.tube([[p[0]-.55,y+1.8,p[1]-.3],[p[0]+.55,y+1.8,p[1]+.3]],.012,4);for(let q=-4;q<=4;q++)B.d.tube([[p[0]+q*.12+.09,y+1.8,p[1]+q*.066-.16],[p[0]+q*.12-.09,y+1.8,p[1]+q*.066+.16]],.006,3)}
        if(hs(37)<.45){const back=hs(38)<.5&&rear.L>2,g=back?rear:e,f=.12+.76*hs(39),x=g.a[0]+(g.c[0]-g.a[0])*f+g.nx*.32,z=g.a[1]+(g.c[1]-g.a[1])*f+g.nz*.32;dish(x,Math.min(ye-.6,y0+eH*.86),z)}}}
    function bin(p,ax,az,q){const y=H(p[0],p[1]),D=B.d,c=q?[46,66,120]:[44,52,46];D.set(7,0,0,0).tint(...c);D.box(p[0],p[1],ax,az,.5,.6,y+.06,y+.98,'nsew',1.12);D.box(p[0],p[1],ax,az,.62,.76,y+.98,y+1.06,'nsewt',.86)}
    function dish(x,y,z){const D=B.d,dx=.42,dz=.75,dy=.5;D.set(7,0,0,0).tint(70,72,76);const o=[],l=Math.hypot(dx,dy,dz),n=[dx/l,dy/l,dz/l],t=[n[2],0,-n[0]],tl=Math.hypot(...t),a=t.map(v=>v/tl),b=[n[1]*a[2]-n[2]*a[1],n[2]*a[0]-n[0]*a[2],n[0]*a[1]-n[1]*a[0]];const c=D.v(x-n[0]*.06,y-n[1]*.06,z-n[2]*.06,...n,0,0),c2=D.v(x-n[0]*.07,y-n[1]*.07,z-n[2]*.07,-n[0],-n[1],-n[2],0,0);const F=[],G=[];for(let q=0;q<=10;q++){const an=q/10*6.283,p=[0,1,2].map(i=>[x,y,z][i]+(a[i]*Math.cos(an)+b[i]*Math.sin(an))*.3);F.push(D.v(...p,...n,0,0));G.push(D.v(...p,-n[0],-n[1],-n[2],0,0))}for(let q=0;q<10;q++){D.tri(c,F[q],F[q+1]);D.tri(c2,G[q+1],G[q])}D.tube([[x+n[0]*.25,y+n[1]*.25-.12,z+n[2]*.25],[x-n[0]*.05,y-.24,z-n[2]*.05],[x-n[0]*.25,y-.2,z-n[2]*.3]],.014,4)}
  }
  function hedge(p,q,hh,w){const F=Q(p[0],p[1]).f,dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz);if(L<.5)return;const ax=dx/L,az=dz/L,nx=-az,nz=ax,n=Math.max(1,Math.ceil(L/1.6));const s=hash(p[0]*10|0,p[1]*10|0),tn=.8+s*.4;F.s=[0,0,s*255|0,0];F.t=[190*tn,205*tn,170*tn,255];
    const pt=(i,o,y)=>{const f=i/n,x=p[0]+dx*f+nx*o,z=p[1]+dz*f+nz*o;return[x,H(x,z)+y+(hash(i*7+(s*99|0),(o*10|0)+y*3|0)-.5)*.12,z]};
    for(let i=0;i<n;i++){const u0=i*1.6/2.4,u1=(i+1)*1.6/2.4,W=w/2;const V=[[u0,0],[u1,0],[u1,hh/2.4],[u0,hh/2.4]];F.quad(pt(i,W,-.1),pt(i+1,W,-.1),pt(i+1,W*.82,hh),pt(i,W*.82,hh),0,0,V);F.quad(pt(i+1,-W,-.1),pt(i,-W,-.1),pt(i,-W*.82,hh),pt(i+1,-W*.82,hh),0,0,V);F.quad(pt(i,W*.84,hh-.02),pt(i+1,W*.84,hh-.02),pt(i+1,-W*.84,hh-.02),pt(i,-W*.84,hh-.02),0,0,[[u0,.1],[u1,.1],[u1,.1+w/2.4],[u0,.1+w/2.4]]);
      F.quad(pt(i,W*.5,hh-.25),pt(i+1,W*.3,hh-.25),pt(i+1,W*.2,hh+.22),pt(i,W*.6,hh+.22),0,0,[[u0,.4],[u1,.4],[u1,.6],[u0,.6]]);F.quad(pt(i,-W*.5,hh-.25),pt(i+1,-W*.6,hh-.25),pt(i+1,-W*.6,hh+.18),pt(i,-W*.3,hh+.18),0,0,[[u0,.2],[u1,.2],[u1,.4],[u0,.4]])}}
  // ---- mapped barriers
  for(const[ty,P]of parseLines(l,1)){for(let i=0;i<P.length-1;i++){const a=P[i],c=P[i+1],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<.3||a[0]<-1||a[0]>TS+1||a[1]<-1||a[1]>TS+1)continue;if(ty===3){hedge(a,c,1.5,.9);continue}
      const n=Math.max(1,Math.ceil(L/6)),ax=(c[0]-a[0])/L,az=(c[1]-a[1])/L,D=Q(a[0],a[1]).d,sd=hash(a[0]|0,a[1]|0);for(let s=0;s<n;s++){const x0=a[0]+(c[0]-a[0])*s/n,z0=a[1]+(c[1]-a[1])*s/n,x1=a[0]+(c[0]-a[0])*(s+1)/n,z1=a[1]+(c[1]-a[1])*(s+1)/n,y0=H(x0,z0),y1=H(x1,z1),l=L/n;
        if(ty===1||ty===5){D.set(7,ty===5?0:13,sd*255|0,0).tint(...(sd<.4?[70,92,78]:sd<.7?[120,126,128]:[52,54,56])).dim(l,1.8);const hh=ty===5?.7:1.5+sd*.6;D.quad([x0,y0,z0],[x1,y1,z1],[x1,y1+hh,z1],[x0,y0+hh,z0],0,0,[[0,0],[l,0],[l,hh],[0,hh]]);D.quad([x1,y1,z1],[x0,y0,z0],[x0,y0+hh,z0],[x1,y1+hh,z1],0,0,[[0,0],[l,0],[l,hh],[0,hh]])}
        else{const hh=ty===4?2:1.1+sd*.8,lay=sd<.55?0:sd<.8?6:1,w=.16,nx=-az*w,nz=ax*w;D.set(lay,0,sd*255|0,0).tint(225,218,212).dim(1,1);D.quad([x0+nx,y0-.3,z0+nz],[x1+nx,y1-.3,z1+nz],[x1+nx,y1+hh,z1+nz],[x0+nx,y0+hh,z0+nz]);D.quad([x1-nx,y1-.3,z1-nz],[x0-nx,y0-.3,z0-nz],[x0-nx,y0+hh,z0-nz],[x1-nx,y1+hh,z1-nz]);D.set(9,0,0,0).tint(190,182,166);D.quad([x0+nx*1.3,y0+hh,z0+nz*1.3],[x1+nx*1.3,y1+hh,z1+nz*1.3],[x1-nx*1.3,y1+hh,z1-nz*1.3],[x0-nx*1.3,y0+hh,z0-nz*1.3])}}}}
  // ---- street furniture
  const RW=[22,18,15,13,9.5,7.5,6.6,5.6,3.8];
  for(let i=0;i<k.length;i+=5){const ty=k[i],x=k[i+1]/U,z=k[i+2]/U,an=k[i+3]/1000,w=k[i+4]/10;if(x<0||z<0||x>=TS||z>=TS)continue;const y=H(x,z),D=Q(x,z).d,ax=Math.cos(an),az=Math.sin(an);
    if(ty===1){if(hash(x|0,z|0)<.55)shelter(D,x,y,z,ax,az);else{D.set(7,0,0,0).tint(110,114,118);D.tube([[x,y,z],[x,y+2.9,z]],.035,6);D.tint(240,200,20);D.box(x+ax*.2,z+az*.2,ax,az,.36,.03,y+2.45,y+2.88)}}
    else if(ty===2&&w>4){zebra(D,x,z,ax,az,w)}
    else if(ty===3){D.set(7,0,0,0).tint(60,62,64);D.tube([[x,y,z],[x,y+3.3,z]],.055,6);D.tint(22,22,24);D.box(x,z,ax,az,.3,.24,y+2.45,y+3.35);D.set(7,0,0,16).tint(255,60,40);D.box(x+ax*.17,z+az*.17,ax,az,.02,.16,y+3.08,y+3.24,'ew')}
    else if(ty===4){D.set(7,0,0,0).tint(40,42,44);D.tube([[x,y,z],[x,y+1,z]],.07,6)}
    else if(ty===5){D.set(13,0,0,32).tint(140,104,70);D.box(x,z,ax,az,1.6,.42,y+.42,y+.47,'nsewtb');D.box(x-az*-.22,z+ax*-.22,ax,az,1.6,.05,y+.55,y+.9)}
    else if(ty===6){D.set(7,0,0,0).tint(190,24,28);D.tube([[x,y,z],[x,y+1.45,z],[x,y+1.6,z]],t=>t<.95?.24:.1,10);D.tint(20,20,20);D.tube([[x,y,z],[x,y+.25,z]],.25,10)}
    else if(ty===8){D.set(13,0,0,0).tint(110,96,84);D.tube([[x,y,z],[x,y+8.4,z]],.13,6)}
    else if(ty===9)pylon(D,x,y,z,ax,az);
    else if(ty===10){D.set(7,0,0,0).tint(214,216,214);D.tube([[x,y,z],[x,y+7,z],[x,y+7.8,z]],t=>t<.95?3.6:.2,18)}
    else if(ty===11){D.set(7,0,0,0).tint(150,154,156);D.tube([[x,y,z],[x,y+18,z]],t=>.3-t*.14,8);for(let q=0;q<3;q++){const a=q*2.1;D.box(x+Math.cos(a)*.5,z+Math.sin(a)*.5,Math.cos(a),Math.sin(a),.16,.3,y+15.6,y+17.8)}}
    else if(ty===12){if(hash(x*3|0,z*3|0)<.5)cars.push(x,y+.02,z,an+Math.PI/2,hash(x|0,z|0),hash(z|0,x|0))}
    else if(ty===13)lamps.push(x,y,z,-az,ax)}
  function zebra(D,x,z,ax,az,w){D.set(7,0,0,0).tint(236,234,226);const n=Math.round(w/1.0);for(let q=0;q<n;q++){const o=(q-(n-1)/2)*1.0,cx=x-az*o,cz=z+ax*o,P=(u,v)=>{const X=cx+ax*u-az*v,Z=cz+az*u+ax*v;return[X,H(X,Z)+.03,Z]};D.quad(P(-1.3,.26),P(1.3,.26),P(1.3,-.26),P(-1.3,-.26))}for(const s of[-1,1]){const o=s*(w/2+.7),cx=x-az*o+ax*1.7*s,cz=z+ax*o+az*1.7*s,y=H(cx,cz);D.set(7,0,0,136).tint(240,240,236);D.tube([[cx,y,cz],[cx,y+2.7,cz]],.05,6);D.set(7,0,0,16).tint(255,170,30);D.tube([[cx,y+2.68,cz],[cx,y+2.86,cz],[cx,y+3.05,cz]],t=>t<.2?.09:t<.8?.17:.06,8)}}
  function shelter(D,x,y,z,ax,az){const bx=-az,bz=ax,P=(u,v,h)=>[x+ax*u+bx*v,y+h,z+az*u+bz*v];D.set(7,0,0,0).tint(60,64,68);for(const u of[-1.7,0,1.7])D.tube([P(u,-.6,0),P(u,-.6,2.3)],.04,6);for(const u of[-1.7,1.7])D.tube([P(u,.5,0),P(u,.5,2.3)],.03,6);D.box(x-bx*.0,z-bz*.0,ax,az,3.7,1.5,y+2.3,y+2.4,'nsewtb');D.set(13,0,0,32).tint(150,60,50);D.box(x-bx*.35,z-bz*.35,ax,az,2.4,.25,y+.5,y+.55,'nsewtb');D.set(7,15,0,0).tint(150,170,172).dim(3.4,1.8);for(const s of[1,-1]){const a=P(-1.7*s,-.6,.25),b=P(1.7*s,-.6,.25),c=P(1.7*s,-.6,2.1),d=P(-1.7*s,-.6,2.1);D.quad(a,b,c,d,0,0,[[0,0],[3.4,0],[3.4,1.85],[0,1.85]])}}
  function pylon(D,x,y,z,ax,az){D.set(7,0,0,0).tint(130,134,136);const T=42,w=t=>4.2*(1-t)**1.6+.55,c=[[1,1],[1,-1],[-1,-1],[-1,1]],pt=(q,t)=>[x+(ax*c[q][0]-az*c[q][1])*w(t),y+T*t,z+(az*c[q][0]+ax*c[q][1])*w(t)];for(let s=0;s<9;s++){const a=s/9,b=(s+1)/9;for(let q=0;q<4;q++){D.tube([pt(q,a),pt(q,b)],.09,4);D.tube([pt(q,a),pt((q+1)%4,b)],.05,3);D.tube([pt((q+1)%4,a),pt(q,b)],.05,3)}}for(const h of[.62,.77,.92])D.tube([[x-ax*7,y+T*h,z-az*7],[x,y+T*(h+.03),z],[x+ax*7,y+T*h,z+az*7]],.12,4)}
  // ---- street lamps and parked cars along the streets
  for(const[c0,P]of roads){const c=c0&31,sub=c0>>5;if(c>8||c===8&&sub===2)continue;let acc=9+hash(P[0][0]|0,P[0][1]|0)*9,ac2=6;const w=RW[c];for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.1)continue;const dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L;
      if(c<=7)for(let s=acc;s<L;s+=32){const sg=(Math.round(s+a[0])&1)?1:-1,x=a[0]+dx*s-dz*(w/2+.6)*sg,z=a[1]+dz*s+dx*(w/2+.6)*sg;if(x>0&&z>0&&x<TS&&z<TS&&lamps.length<900)lamps.push(x,H(x,z),z,dz*sg,-dx*sg)}acc=((acc-L)%32+32)%32;
      if((c===6||c===5)&&L>4)for(let s=ac2;s<L-2;s+=5.9){for(const sg of[-1,1]){const x=a[0]+dx*s-dz*(w/2-1.0)*sg,z=a[1]+dz*s+dx*(w/2-1.0)*sg,h1=hash(x*2|0,z*2|0);if(h1<(sg>0?.30:.2)&&x>0&&z>0&&x<TS&&z<TS&&P.length&&i+1<P.length&&s>7*(i===0))cars.push(x,H(x,z)+.02,z,Math.atan2(-dx*sg,-dz*sg)+(h1<.05?Math.PI:0),hash(x|0,z*7|0),hash(z*3|0,x|0))}}ac2=5}}
  const pl=[];if(lod!==0)for(let i=0;i<lamps.length;i+=5){const x=lamps[i]+lamps[i+3]*1.6,z=lamps[i+2]+lamps[i+4]*1.6,R=11;for(let u=0;u<3;u++)for(let v=0;v<3;v++){const p=(a,b)=>{const X=x-R+2*R*a/3,Z=z-R+2*R*b/3;pl.push(X,H(X,Z)+.09,Z,a/3,b/3)};p(u,v+1);p(u+1,v+1);p(u+1,v);p(u,v+1);p(u+1,v);p(u,v)}}
  const out={pools:new Float32Array(pl),arch:q.map(o=>o.a.out()),det:q.map(o=>o.d.out()),fol:q.map(o=>o.f.out()),cars:new Float32Array(cars),lamps:new Float32Array(lamps)};
  // trees: x,y,z,h,kind,seed
  const T=[];for(let i=0;i<t.length;i+=3){const x=t[i]/U,z=t[i+1]/U,v=t[i+2],hh=(v&1023)/10;T.push(x,H(x,z)-.12,z,hh,v&1024?1:0,v&2048?1:0)}out.trees=new Float32Array(T);
  Object.assign(out,groundMaps(g,roads,b,[512,1024,1024][lod]||1024));return out}
const frontal=(a,f)=>a.nx*f.nx+a.nz*f.nz>.72,isRear=(a,f)=>a.nx*f.nx+a.nz*f.nz<-.72;
const quadA=(a,b,c,d)=>Math.abs((c[0]-a[0])*(d[1]-b[1])-(c[1]-a[1])*(d[0]-b[0]))/2;
export const polyA=P=>{let A=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];A+=p[0]*q[1]-q[0]*p[1]}return A/2};
const inside=(P,x,z)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>z)!==(P[j][1]>z)&&x<(P[j][0]-P[i][0])*(z-P[i][1])/(P[j][1]-P[i][1])+P[i][0])c=!c;return c};
export function wq(A,e,y0,y1,v0){A.quad([e.c[0],y0,e.c[1]],[e.a[0],y0,e.a[1]],[e.a[0],y1,e.a[1]],[e.c[0],y1,e.c[1]],0,0,[[0,v0],[e.L,v0],[e.L,v0+y1-y0],[0,v0+y1-y0]])}
function parseLines(r,hd){const R=[];for(let i=0;i<r.length;){const c=r[i],n=r[i+1],P=[];for(let k=0;k<n;k++)P.push([r[i+2+2*k]/U,r[i+3+2*k]/U]);R.push([c,P]);i+=2+2*n}return R}
// ------------------------------------------------------------------ ground control maps
// A (S x S): r = distance to carriageway edge, g = signed offset from the centre line, b = dash phase, a = marking class
// B (S2 x S2): r = hard surface, g = bare soil or gravel, b = rough vegetation, a = path distance
export function groundMaps(g,roads,b,S=1024){
  const S2=512,A=new Uint8Array(S*S*4),B=new Uint8Array(S2*S2*4);for(let i=0;i<S*S;i++){A[i*4]=255;A[i*4+1]=255}
  const pa=new Float32Array(S2*S2).fill(9);
  const W=[11,10,9,8,7,6.5,5.9,5,3.7,3.5,5,2.6,2.4,1.9,1.4,2,2,6.9],D=new Float32Array(S*S).fill(9);
  // land cover fill
  const fill=(R,f)=>{let z0=1e9,z1=-1e9;for(const P of R)for(const p of P){z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1])}const k=TS/S2;for(let j=Math.max(0,Math.ceil(z0/k-.5));j<S2&&(j+.5)*k<=z1;j++){const z=(j+.5)*k,X=[];for(const P of R)for(let i=0,q=P.length-1;i<P.length;q=i++){const a=P[i],c=P[q];if((a[1]>z)!==(c[1]>z))X.push((c[0]-a[0])*(z-a[1])/(c[1]-a[1])+a[0])}X.sort((a,b)=>a-b);for(let i=0;i+1<X.length;i+=2)for(let x=Math.max(0,Math.ceil(X[i]/k-.5)),e=Math.min(S2-1,Math.floor(X[i+1]/k-.5));x<=e;x++)f((j*S2+x)*4)}};
  for(let i=0;i<S2*S2;i++){B[i*4]=0;B[i*4+1]=20;B[i*4+2]=60;B[i*4+3]=255}
  const CL={1:[0,0,10],2:[0,10,190],3:[0,60,150],4:[0,0,0],5:[60,170,20],6:[215,20,0],7:[8,86,205],8:[42,20,20],9:[120,120,0],10:[0,120,230],11:[0,60,255],12:[0,255,0],13:[0,120,0],14:[0,200,0],16:[0,150,120]};
  for(let i=0;i<g.length;){const c=g[i],nr=g[i+1];i+=2;const R=[];for(let q=0;q<nr;q++){const n=g[i++],P=[];for(let k=0;k<n;k++,i+=2)P.push([g[i]/U,g[i+1]/U]);R.push(P)}const v=CL[c];if(v)fill(R,o=>{B[o]=v[0];B[o+1]=v[1];B[o+2]=v[2]})}
  // paved surrounds of large buildings, worn ground at houses
  for(let i=0;i<b.length;){const m=b[i],kind=b[i+1]&255,P=[];for(let k=0;k<m;k++)P.push([b[i+10+2*k]/U,b[i+11+2*k]/U]);const big=kind>=7&&kind!==16,o=big?5:kind===1?1.2:.8,X=offsetPoly(P,P.map(()=>o));fill([X],q=>{if(big){B[q]=Math.max(B[q],210)}else{B[q]=Math.max(B[q],kind===1?170:110)}});
    if(kind===1){const f=b[i+4]&255,R=((b[i+5]>>8)&255)/10,a=P[f%m],c=P[(f+1)%m],L=Math.hypot(c[0]-a[0],c[1]-a[1])||1,nx=(c[1]-a[1])/L,nz=-(c[0]-a[0])/L;let dp=0;for(const p of P)dp=Math.max(dp,-((p[0]-a[0])*nx+(p[1]-a[1])*nz));const r=dp+Math.min(R,9.5);fill([[[a[0]-nx*dp,a[1]-nz*dp],[a[0]-nx*r,a[1]-nz*r],[c[0]-nx*r,c[1]-nz*r],[c[0]-nx*dp,c[1]-nz*dp]]],q=>{B[q]=Math.max(B[q],190);B[q+2]=0})}
    i+=10+2*m}
  const k=S/TS,k2=S2/TS,rs=roads.slice().sort((a,b)=>(b[0]&31)-(a[0]&31));
  for(const[c0,P]of rs){const c=c0&31,sub=c0>>5,w=c===8&&sub===1?3.6:W[c],path=c>=10||c===9;let s=0;const mk=c<=5?255:c===6?170:c===7?0:sub===1?85:40;
    for(let i=0;i<P.length-1;i++){const a=P[i],e=P[i+1],dx=e[0]-a[0],dz=e[1]-a[1],L=Math.hypot(dx,dz);if(L<1e-3)continue;const ux=dx/L,uz=dz/L;
      if(path){const m=w/2+3.2,x0=Math.max(0,Math.floor((Math.min(a[0],e[0])-m)*k2)),x1=Math.min(S2-1,Math.ceil((Math.max(a[0],e[0])+m)*k2)),z0=Math.max(0,Math.floor((Math.min(a[1],e[1])-m)*k2)),z1=Math.min(S2-1,Math.ceil((Math.max(a[1],e[1])+m)*k2));
        for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const px=(x+.5)/k2-a[0],pz=(z+.5)/k2-a[1],t=Math.max(0,Math.min(L,px*ux+pz*uz)),d=Math.hypot(px-ux*t,pz-uz*t),o=z*S2+x;if(c===17){if(d<w){const q=o*4,f=Math.min(1,(w-d)/1.6);B[q]*=1-f;B[q+1]=Math.max(B[q+1]*(1-f*.4),f*235);B[q+2]=Math.max(B[q+2],40)}}else{const v=d-w/2;if(v<pa[o])pa[o]=v}}}
      else{const m=w/2+4.1,x0=Math.max(0,Math.floor((Math.min(a[0],e[0])-m)*k)),x1=Math.min(S-1,Math.ceil((Math.max(a[0],e[0])+m)*k)),z0=Math.max(0,Math.floor((Math.min(a[1],e[1])-m)*k)),z1=Math.min(S-1,Math.ceil((Math.max(a[1],e[1])+m)*k));
        for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const px=(x+.5)/k-a[0],pz=(z+.5)/k-a[1],al=px*ux+pz*uz,t=al<0?0:al>L?L:al,ex=px-ux*t,ez=pz-uz*t,d=Math.sqrt(ex*ex+ez*ez),v=d-w/2,o=z*S+x;if(v<D[o]-(D[o]<0?.0:0)){D[o]=v;const q=o*4,sd=(px*-uz+pz*ux);A[q]=Math.max(0,Math.min(255,(v+4)*32));A[q+1]=Math.max(0,Math.min(255,128+sd*30));const ph=((s+t)%6)/6;A[q+2]=Math.abs(ph*2-1)*255;A[q+3]=mk}}}
      s+=L}}
  for(let i=0;i<S2*S2;i++)B[i*4+3]=Math.max(0,Math.min(255,(pa[i]+1.5)*64));
  return{A,B,S,S2}}
