// Reusable track components: sleepers, clips, loose ballast, masts and cantilevers, palisade, troughs, tunnel fittings.
import * as THREE from 'three';
import {light} from './lite.js';
import {B2,G2,Pool,Pair,skins,C,fil,rng,packed} from './stations_kit.js';
export const G=1.435,RX=G/2+.036,SP=.65; // rail centre offset, sleeper pitch
// BS 113A flat-bottom section, right half from head centre to foot (rail top at 0, 158.75 mm deep)
const H113=[[0,.0008],[.012,.0004],[.022,-.0012],[.0295,-.0045],[.0335,-.0095],[.0352,-.016],[.0345,-.032],[.0325,-.0365],[.0115,-.0455],[.0102,-.052],[.0100,-.095],[.0118,-.110],[.019,-.119],[.050,-.1335],[.0675,-.1405],[.0695,-.143],[.0695,-.1525]];
export const railProf=o=>[...H113.slice(1).reverse().map(([x,y])=>[o-x,y]),...H113.map(([x,y])=>[o+x,y])];
const headI=i=>{const n=H113.length-1;return Math.abs(i-n)<=3};
// rail body + bright running band; frames f, side s
export function rail(B,U,s,F){const K=skins(),pr=railProf(s*RX),n=(pr.length-1)/2;const w=[1.05,.95,.85],top=[.62,.55,.5];
  B.m(K['rail'+U]).swp(pr,F,{crease:33,su:1,cols:pr.map((p,i)=>headI(i)?top:p[1]>-.05?[.9,.8,.72]:p[1]<-.12?[.75,.62,.52]:w)});
  // running band sits a hair proud; worn towards the gauge corner
  const g=-s,b=[[-.0295,-.0042],[-.0215,-.0009],[-.011,.0007],[.004,.0011],[.017,.0002],[.0255,-.0021]].map(([x,y])=>[s*RX+x*g*-1,y+.0006]);if(s<0)b.reverse();if(b[0][0]>b[5][0])b.reverse();const br=[.80,.81,.82],d=[.30,.25,.22];B.m(K['head'+U]).swp(b,F,{crease:60,cols:b.map((p,i)=>i===0||i===5?d:br)})}
// F27-style prestressed sleeper, 2.5 m x 285 mm, dished centre and canted seats
export function sleeperT(lo=light){const B=new B2(),K=skins();const st0=[[-1.25,.004],[-1.235,.018],[-1.05,.03],[-.98,.045],[-.55,.045],[-.42,.03],[0,.012],[.42,.03],[.55,.045],[.98,.045],[1.05,.03],[1.235,.018],[1.25,.004]];const st=lo?[0,3,6,9,12].map(i=>st0[i]):st0,sl=st.length-1;
  // cross-section swept along x: local frame right = -z
  const F=st.map(([x])=>({x,y:0,z:0,rx:0,rz:-1,s:x}));const h=st.map(q=>q[1]);
  B.m(K.slp).swp((f,j)=>{const t=-.197+h[j],e=j===0||j===sl?.012:0;return lo?[[-.1425+e,-.34],[-.1425+e,t-.075],[-.105+e,t],[.105-e,t],[.1425-e,t-.075],[.1425-e,-.34]]:[[-.1425+e,-.34],[-.1425+e,t-.075],[-.108+e,t-.007],[-.1+e,t],[.1-e,t],[.108-e,t-.007],[.1425-e,t-.075],[.1425-e,-.34]]},F.reverse().map((f,i)=>({...f,s:i*.2})),{crease:30,colf:(j)=>{const a=Math.abs(st[sl-j][0]);return a>.5&&a<1.02?[.74,.60,.48]:a<.4?[.70,.64,.58]:[.84,.80,.74]}});
  const g=B.m(K.slp);for(const s of[-1,1]){const x=s*1.25,k=g.count;g.col=[.8,.76,.7];const y=-.193;const Q=[[x,-.34,.13],[x,-.34,-.13],[x,y-.075,-.13],[x,y-.004,-.09],[x,y-.004,.09],[x,y-.075,.13]];for(const q of Q)g.v(q,[s,0,0],[q[2],q[1]]);for(let i=1;i<5;i++)s>0?g.i.push(k,k+i,k+i+1):g.i.push(k,k+i+1,k+i)}
  return B}
// Pandrol e-clips, shoulders, pads and insulators: the full set for one sleeper
export function clipT(){const B=new B2(),K=skins();for(const s of[-1,1]){const cx=s*RX;B.c(K.matt,[.03,.03,.035]).rb(cx-.073,-.1595,-.075,cx+.073,-.1515,.075,.002);
    for(const e of[-1,1]){const M=new THREE.Matrix4().makeScale(e,1,e).setPosition(cx,0,0);let g=B.c(K.rail,[.62,.55,.5]),k=g.count;g.rb(.085,-.165,-.034,.135,-.112,.034,.006);g.xform(k,M);
      g=B.c(K.matt,[.16,.15,.13]);k=g.count;g.rb(.052,-.146,-.05,.083,-.130,.05,.003);g.xform(k,M);
      g=B.c(K.metal,[.17,.10,.065]);k=g.count;g.tube([[.112,-.122,.062],[.112,-.122,-.05],[.108,-.118,-.074],[.092,-.108,-.082],[.074,-.104,-.068],[.066,-.108,-.03],[.064,-.121,.004],[.068,-.116,.036],[.082,-.1,.056],[.104,-.094,.05],[.126,-.1,.026],[.132,-.108,-.004]],.0088,6);g.xform(k,M)}}
  return B}
// one sleeper bay of loose stones: half-buried convex lumps over crib and shoulder
export function stonesT(part){const B=new B2(),K=skins(),gg=B.m(K.stone),off=new G2(),R=rng(91);let g=gg;const pal=[[.185,.163,.140],[.118,.108,.098],[.245,.212,.175],[.165,.122,.088],[.092,.088,.088],[.265,.238,.21],[.21,.145,.10],[.135,.128,.124]];
  const one=(x,z,y,r)=>{g=part==null||(x<-.72?0:x>.72?2:1)===part?gg:off;const n=5+(R()*2|0),a0=R()*6.28,h=r*(.55+R()*.5),lo=[],hi=[],tx=(R()-.5)*r*.5,tz=(R()-.5)*r*.5,ti=(R()-.5)*.7,tj=(R()-.5)*.7,q=.65+R()*.5;const c=pal[R()*8|0],k=.75+R()*.55;g.col=c.map(v=>v*k);
    for(let i=0;i<n;i++){const a=a0+i/n*6.283+(R()-.5)*.6,b=r*(.85+R()*.35),t=b*(.45+R()*.32);lo.push([x+Math.cos(a)*b,y-r*.4,z+Math.sin(a)*b*q]);hi.push([x+tx+Math.cos(a)*t,y+h+Math.cos(a)*t*ti+Math.sin(a)*t*tj,z+tz+Math.sin(a)*t*q])}
    for(let i=0;i<n;i++){const j=(i+1)%n;g.quad(lo[j],lo[i],hi[i],hi[j])}const p=g.count,e=(a,b)=>[b[0]-a[0],b[1]-a[1],b[2]-a[2]],u=e(hi[0],hi[1]),v=e(hi[0],hi[n>>1]);let N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...N)||1;N=N.map(w=>w/l*(N[1]<0?-1:1));for(const w of hi)g.v(w,N,[w[0],w[2]]);for(let i=1;i<n-1;i++)g.i.push(p,p+i+1,p+i)};
  for(let i=0;i<250;i++){const x=(R()*2-1)*1.27,ax=Math.abs(x);const z=.155+R()*(SP-.31);if(Math.abs(ax-RX)<.085)continue;one(x,z,-.196+(R()-.5)*.012,.013+R()*.014)}
  for(let i=0;i<190;i++){const s=R()<.5?-1:1,x=1.27+R()*.75;one(s*x,R()*SP,-.2-Math.max(0,x-1.72)*.42+(R()-.5)*.012,.014+R()*.015)}
  for(let i=0;i<9;i++)one((R()*2-1)*1.2,R()*.12-.06,-.157,.009+R()*.007);
  return B}
// concrete trough lids, 1 m
export function lidT(){const B=new B2(),K=skins();B.c(K.slp,[.86,.84,.79]).rb(-.13,-.02,-.492,.13,.035,.492,.01,1);const g=B.c(K.matt,[.03,.03,.03]);for(const z of[-.35,.35])g.quad([-.02,.0355,z+.06],[.02,.0355,z+.06],[.02,.0355,z-.06],[-.02,.0355,z-.06]);return B}
// grass and weed tufts
export function weedT(seed,n=30,h=.32){return()=>{const B=new B2(),g=B.m(skins().leaf),R=rng(seed);for(let i=0;i<n;i++){const a=R()*6.283,r=R()*.1,x=Math.cos(a)*r,z=Math.sin(a)*r,H=h*(.4+R()*.8),b=H*(.25+R()*.9),w=.004+R()*.005,ca=Math.cos(a),sa=Math.sin(a),d=R();g.col=d<.45?[.12,.145,.045]:d<.8?[.24,.20,.085]:[.35,.28,.15];const P=t=>[x+ca*b*t*t,H*t*(1-.28*t*t),z+sa*b*t*t],N=[ca*-.4,.85,sa*-.4],W=t=>w*(1-t*.9);const L=[0,.38,.72,1].map(t=>{const p=P(t),q=W(t);return[[p[0]-sa*q,p[1],p[2]+ca*q],[p[0]+sa*q,p[1],p[2]-ca*q]]});for(let k=0;k<3;k++)g.quad(L[k][0],L[k][1],L[k+1][1],L[k+1][0],{n:N})}return B}}
// 2.75 m panel of W-section palisade with angle rails and an I-post, 1.8 m high; z along the fence
export function paliT(lo=false){const B=new B2(),K=skins(),g=B.c(K.pale,[.098,.106,.108]);
  // W-section pale: two ridges, a central valley, triple-pointed top splayed slightly outwards
  const W=[[0,-.034],[.013,-.027],[.013,-.012],[.001,-.005],[.001,.005],[.013,.012],[.013,.027],[0,.034]],TP=[1.70,1.775,1.70,1.76,1.76,1.70,1.775,1.70],SH=[0,.6,1,.85];
  for(let i=0;i<17;i++){const z=-1.375+.08+i*.162;for(const d of[0,1]){for(let k=0;k<(lo?3:7);k++){const a=lo?W[[0,2,5][k]]:W[k],b=lo?W[[2,5,7][k]]:W[k+1],o=d?-.0025:0,w=SH[i*7%4]*.012+1;g.col=[.112,.128,.137].map(v=>v*w*(.8+(i*5%7)*.055));const A=[a[0]+o,.05,z+a[1]],E=[b[0]+o,.05,z+b[1]],D=[b[0]+o,TP[k+1],z+b[1]],Q=[a[0]+o,TP[k],z+a[1]];d?g.quad(A,E,D,Q):g.quad(E,A,Q,D)}}}
  for(const y of[.36,1.40]){g.col=[.13,.148,.158];g.box(-.012,y,-1.375,-.004,y+.052,1.375);g.box(-.056,y+.046,-1.375,-.004,y+.053,1.375);g.col=[.05,.045,.04];if(!lo)for(let i=0;i<17;i++)g.box(-.019,y+.018,-1.375+.072+i*.162,-.011,y+.034,-1.375+.088+i*.162)}g.col=[.115,.13,.14];
  g.box(-.11,-.1,1.33,-.104,1.75,1.42);g.box(-.02,-.1,1.33,-.014,1.75,1.42);g.box(-.105,-.1,1.372,-.019,1.75,1.378);return B}
// ribbed insulator along +x from the origin, length L
function insul(g,p,q,r,n=6){const a=new THREE.Vector3(...p),b=new THREE.Vector3(...q),L=a.distanceTo(b),k=g.count,P=[[.012,0]];for(let i=0;i<n;i++){const y=.03+(L-.06)*i/n,d=(L-.06)/n;P.push([.022,y],[r,y+d*.35],[r*.96,y+d*.5],[.024,y+d*.7])}P.push([.022,L-.02],[.012,L]);g.lathe(P,10);g.xform(k,new THREE.Matrix4().compose(a,new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize()),new THREE.Vector3(1,1,1)))}
// mast and cantilever at +X (mirror for the other side); st = stagger of the contact wire, y0 = foot level
const mc={};export const WIRE=4.62,CATH=5.72;
export function mastT(X,st,y0,kind=0){const key=[X.toFixed(2),st,y0.toFixed(1),kind].join();return mc[key]??=packed((()=>{const B=new B2(),K=skins(),g=B.c(K.metal,'galv');
    if(kind===1){for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]])g.tube([[X+a*.16,y0,b*.16],[X+a*.11,7.0,b*.11]],.022,4);for(let i=0;i<13;i++){const y=y0+.2+i*(6.6-y0)/13,y2=y+(6.6-y0)/13,w=(q)=>.16-.05*(q-y0)/(7-y0);for(const[a,b]of[[0,1],[1,0]])for(const s of[-1,1]){const u=w(y),v=w(y2),e=i&1?1:-1;g.tube([a?[X+s*u,y,-e*u]:[X-e*u,y,s*u],a?[X+s*v,y2,e*v]:[X+e*v,y2,s*v]],.011,4,{caps:false})}}}
    else{const w=.102,t=.006,f=.012;g.prism([[X-w,w],[X-w,w-f],[X-t,w-f],[X-t,-w+f],[X-w,-w+f],[X-w,-w],[X+w,-w],[X+w,-w+f],[X+t,-w+f],[X+t,w-f],[X+w,w-f],[X+w,w]],y0+.02,7.05);g.rb(X-.19,y0,-.19,X+.19,y0+.03,.19,.004);for(const a of[-.145,.145])for(const b of[-.145,.145])g.cyl([X+a,y0,b],[X+a,y0+.085,b],.013,6)}
    B.c(K.con,[.9,.88,.84]).rb(X-.33,y0-1.2,-.33,X+.33,y0-.004,.33,.03);
    const m=B.c(K.metal,'zinc'),Y=X-.12;m.rb(Y-.03,6.22,-.1,Y+.02,6.42,.1,.006);m.rb(Y-.03,4.88,-.1,Y+.02,5.08,.1,.006);
    m.tube([[Y-.5,6.26,0],[.1,5.93,0],[-.12,5.90,0]],.021,7);m.tube([[Y-.46,5.18,0],[.32,5.86,0]],.027,7); // tie and strut
    const jx=.32+(Y-.78)*.52,jy=5.86-.68*.52;m.tube([[jx,jy,0],[-.75*Math.sign(st||1)*(st>0?1:1),5.28,0]],.019,6);m.tube([[.3,5.84,0],[.3,5.33,0]],.006,4);
    const ax=st>0?-.62:.78;m.tube([[ax,5.28,0],[ax,5.1,0]],.012,5);m.tube([[ax,5.12,0],[(ax+st)/2,4.93,0],[st+(ax>st?.05:-.05),WIRE+.05,0]],.011,5); // steady arm
    m.rb(st-.014,WIRE-.004,-.035,st+.014,WIRE+.05,.035,.004);m.rb(-.03,CATH-.02,-.05,.03,5.93,.05,.006);
    const p=B.c(K.coat,'porc');insul(p,[Y+.0,6.31,0],[Y-.5,6.26,0],.062);insul(p,[Y+.0,4.97,0],[Y-.46,5.18,0],.062);
    B.c(K.coat,'white').rb(X-.09,2.05,.104,X+.09,2.3,.109,.002);const d=B.c(K.coat,'black');for(let i=0;i<3;i++)d.box(X-.05,2.24-i*.075,.109,X+.05,2.275-i*.075,.1105);
    return B})())}
// balance-weight tensioner fitted to a mast at +X
export function weightT(X,y0){const k='w'+X.toFixed(2)+y0.toFixed(1);return mc[k]??=packed((()=>{const B=new B2(),K=skins(),m=B.c(K.metal,'zinc'),x=X+.34;for(let i=0;i<13;i++)B.c(K.con,i%4?[.62,.6,.56]:[.55,.53,.5]).cyl([x,1.0+i*.092,0],[x,1.086+i*.092,0],.17,18);m.cyl([x,.94,0],[x,5.3,0],.01,6);for(const z of[-.21,.21])m.cyl([x,y0,z],[x,5.1,z],.016,6);m.rb(X,5.08,-.25,x+.05,5.13,.25,.006);const k2=m.count;m.lathe([[.05,-.03],[.21,-.03],[.23,-.018],[.19,0],[.23,.018],[.21,.03],[.05,.03]],22);m.xform(k2,new THREE.Matrix4().makeRotationX(Math.PI/2).setPosition(x-.21,5.45,0));m.rb(X-.02,5.41,-.06,x-.2,5.49,-.04,.005);return B})())}
// ---- tunnel fittings ----
export function brkT(){const B=new B2(),K=skins(),g=B.c(K.metalU,[.20,.185,.17]);g.rb(-.012,-.42,-.02,.002,.42,.02,.003);for(let i=0;i<5;i++){const y=-.36+i*.155;g.rb(-.15,y-.012,-.016,0,y,.016,.003);g.rb(-.15,y,-.016,-.142,y+.03,.016,.002)}return B}
export function fixT(){const B=new B2(),K=skins();for(const s of[-1,1]){const x=s*RX;B.c(K.slpU,[.62,.58,.52]).rb(x-.24,-.30,-.15,x+.24,-.172,.15,.02,1);B.c(K.matt,[.03,.03,.03]).rb(x-.17,-.173,-.09,x+.17,-.162,.09,.003);B.c(K.railU,[.6,.5,.45]).rb(x-.15,-.163,-.075,x+.15,-.1525,.075,.004);
    for(const e of[-1,1]){const g=B.c(K.metalU,[.13,.085,.06]);g.cyl([x+e*.118,-.16,-.045*e],[x+e*.118,-.112,-.045*e],.014,6);const k=g.count;g.tube([[.112,-.122,.05],[.112,-.122,-.05],[.092,-.108,-.078],[.066,-.108,-.03],[.066,-.119,.02],[.09,-.1,.05],[.126,-.103,.02]],.0085,5);g.xform(k,new THREE.Matrix4().makeScale(e,1,e).setPosition(x,0,0))}}return B}
export function lampT(){const B=new B2(),K=skins();B.c(K.mattU,[.22,.22,.22]).rb(-.055,-.05,-.62,0,.05,.62,.012);const g=B.m(K.ledW);g.box(-.062,-.034,-.58,-.0555,.034,.58);return B}
export function busT(){const B=new B2(),K=skins();const g=B.c(K.metalU,'zinc');g.tube([[-.42,5.0-.86,0],[-.42,4.02,0]],.014,6);g.tube([[.42,4.14,0],[.42,4.02,0]],.014,6);g.rb(-.5,4.0,-.03,.5,4.04,.03,.005);insul(B.c(K.coatU,'porc'),[0,4.0,0],[0,3.82,0],.055,4);g.rb(-.05,3.79,-.05,.05,3.83,.05,.005);return B}
// lineside location cabinet
export function cabT(){const B=new B2(),K=skins();const g=B.c(K.coat,[.34,.36,.36]);g.rb(-.3,0,-.5,.3,1.5,.5,.015,2);g.rb(-.35,1.5,-.55,.35,1.56,.55,.02,2);B.c(K.con,'con').rb(-.4,-.6,-.6,.4,.02,.6,.02);const d=B.c(K.matt,[.05,.05,.05]);for(const z of[-.24,.24]){d.box(.3,.75,z-.015+(z>0?-.18:.18),.315,.9,z+.015+(z>0?-.18:.18));for(let i=0;i<5;i++)d.box(.3,.12+i*.035,z-.12,.3035,.135+i*.035,z+.12)}d.box(.2995,.05,-.004,.3025,1.46,.004);B.c(K.coat,'yel').quad([.302,1.15,.34],[.302,1.15,.2],[.302,1.29,.2],[.302,1.29,.34]);return B}
// two-aspect LED signal on a post; aspects are separate glow meshes added by the caller
export const pools={};
export function initPools(){const T=[0,.65,1];
  pools.clip=new Pool(clipT,24,420,{t:T,n:'clip',rings:[[5,2],[10,4]]});pools.stone=new Pair(...[0,1,2].map(q=>new Pool(()=>stonesT(q),11.5,260,{t:T,n:'stone',rings:[[5,2],[8,2]]})));pools.lid=new Pool(lidT,55,640,{n:'lid'});
  pools.weedA=new Pool(weedT(5,34,.36),55,900,{t:T,n:'weedA'});pools.weedB=new Pool(weedT(17,22,.17),40,900,{t:T,n:'weedB'});pools.pali=light?new Pool(paliT,78,360,{t:[.42,.42,.42],n:'pali'}):new Pair(new Pool(()=>paliT(),24,120,{t:[1,1,1],n:'pali',cast:true,step:2}),new Pool(()=>paliT(true),78,360,{t:[1,1,1],n:'palif',cast:true,step:2,min:24}));
  pools.brk=new Pool(brkT,60,420,{n:'brk'});pools.fix=new Pool(fixT,30,360,{t:T,n:'fix',rings:[[6,2],[12,3]]})}
