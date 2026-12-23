// Road and foot bridges: decks, beams, parapets, abutments and piers.
import * as THREE from 'three';
import {archMat,archGeo} from './world_mat.js';
import {Buf} from './world_gen.js';
import {slim} from './lite.js';
export function buildDecks(scene,OV,near,ground){const cells=new Map(),get=(x,z)=>{const k=Math.floor(x/800)+','+Math.floor(z/800);let c=cells.get(k);if(!c){c={b:new Buf(),x:Math.floor(x/800)*800,z:Math.floor(z/800)*800};cells.set(k,c)}return c};
  const deck=(c,w,p,ya,yb,rail)=>{const n=p.length/2,o=get(p[0],p[1]),A=o.b,W=w/2+(c<=8?1.9:.35);let L=0;const F=[];for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1);let tx=p[b*2]-p[a*2],tz=p[b*2+1]-p[a*2+1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;if(i)L+=Math.hypot(p[i*2]-p[i*2-2],p[i*2+1]-p[i*2-1]);F.push({x:p[i*2]-o.x,z:p[i*2+1]-o.z,tx,tz,s:L})}
    const foot=c>=10,sd=Math.abs(p[0]*7+p[1]*3|0)%100,brick=!foot&&sd<38,steel=!brick&&sd<62;F.forEach(f=>f.y=ya+(yb-ya)*f.s/Math.max(L,.1)+(foot?0:Math.sin(Math.PI*f.s/Math.max(L,.1))*.25));
    const P=(f,x,y)=>[f.x-f.tz*x,f.y+y,f.z+f.tx*x],strip=(x0,y0,x1,y1)=>{for(let i=0;i<n-1;i++){const a=F[i],b=F[i+1],w2=Math.hypot(x1-x0,y1-y0);A.quad(P(a,x0,y0),P(b,x0,y0),P(b,x1,y1),P(a,x1,y1),0,0,[[a.s,0],[b.s,0],[b.s,w2],[a.s,w2]])}};
    const ph=brick?1.25:1.1,cw=w/2;
    A.set(15,0,0,0).tint(150,150,152);strip(cw,.0,-cw,.0);if(!foot){A.set(9,0,0,0).tint(205,202,196);strip(W,.12,cw+.13,.12);strip(-cw-.13,.12,-W,.12);A.tint(225,222,214);strip(cw+.13,.12,cw,.12);strip(cw,.12,cw,.0);strip(-cw,.12,-cw-.13,.12);strip(-cw,.0,-cw,.12);A.set(7,0,0,0).tint(214,212,204);if(c<=6)for(let i=0;i<n-1;i++){const a=F[i],b=F[i+1],l=b.s-a.s;for(let s=0;s<l-1;s+=6){const f=(t)=>({x:a.x+(b.x-a.x)*t/l,y:a.y+(b.y-a.y)*t/l,z:a.z+(b.z-a.z)*t/l,tx:a.tx,tz:a.tz});const q=f(s),r=f(Math.min(l,s+2.4));A.quad(P(q,.05,.012),P(r,.05,.012),P(r,-.05,.012),P(q,-.05,.012))}}}
    // edge beams
    const lay=brick?0:steel?10:9,tc=brick?[235,220,212]:steel?[92,112,104]:[200,196,186];const dp=foot?.45:steel?1.05:.9;A.set(lay,0,sd,0).tint(...tc);if(steel||foot&&sd>50)A.set(7,0,sd,0);strip(-W-.12,-dp,-W-.12,.1);strip(W+.12,.1,W+.12,-dp);A.set(9,0,0,0).tint(150,147,142);strip(-W-.12,-dp,W+.12,-dp);
    if(steel)for(const s of[-1,1]){A.set(7,0,0,0).tint(...tc);const x=s*(W+.12);strip(s>0?x+.16:x,-dp+.03,s>0?x:x-.16,-dp+.03);strip(s>0?x:x-.16,-dp,s>0?x+.16:x,-dp);for(let i=0;i<n-1;i++){const a=F[i],b=F[i+1],l=b.s-a.s;for(let q=.8;q<l;q+=1.6){const t=q/l,f={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t};A.box(f.x-a.tz*(x+s*.07),f.z+a.tx*(x+s*.07),a.tx,a.tz,.025,.14,f.y-dp,f.y+.05,'nsew')}}}
    // parapets
    for(const s of[-1,1]){if(brick){A.set(0,0,sd,0).tint(235,220,212);const xi=s*W,xo=s*(W+.33);s>0?(strip(xi,ph,xi,.1),strip(xo,.1,xo,ph)):(strip(xi,.1,xi,ph),strip(xo,ph,xo,.1));A.set(5,0,sd,0).tint(220,210,196);s>0?strip(xo+.05,ph,xi-.05,ph):strip(xi+.05,ph,xo-.05,ph);s>0?strip(xo+.05,ph-.1,xo+.05,ph):strip(xo-.05,ph,xo-.05,ph-.1)}
      else{A.set(7,0,0,0).tint(...(foot?[70,84,92]:[150,154,156]));const x=s*(W-.03);for(const y of foot?[.35,.6,.85,1.12]:[.45,.75,1.05])A.tube(F.map(f=>P(f,x,y)),y>1?.045:.022,5);for(let i=0;i<n-1;i++){const a=F[i],b=F[i+1],l=b.s-a.s;for(let q=.3;q<l;q+=2){const t=q/l,f={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,tx:a.tx,tz:a.tz};A.tube([P(f,x,0),P(f,x,1.1)],.035,5)}}}}
    // abutments with wing walls, piers under long decks
    for(const[f,k]of[[F[0],-1],[F[n-1],1]]){A.set(brick||sd%3?0:9,0,sd,0).tint(...(brick||sd%3?[228,214,206]:[190,186,178]));A.box(f.x+f.tx*k*.6,f.z+f.tz*k*.6,-f.tz,f.tx,W*2+.7,1.4,f.y-9.5,f.y-.05,'nsew')}
    if(!rail&&L>28){const m=Math.round(L/22);for(let q=1;q<m;q++){const s=L*q/m;let i=0;while(i<n-2&&F[i+1].s<s)i++;const a=F[i],b=F[i+1],t=(s-a.s)/(b.s-a.s||1),x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=a.y+(b.y-a.y)*t,g=ground(x+o.x,z+o.z);if(y-g<4.6)continue;A.set(9,0,sd,0).tint(205,202,194);A.box(x,z,-a.tz,a.tx,W*2-.6,1.1,y-dp-1,y-dp,'nsewb');for(const e of w>7?[-W*.62,W*.62]:[0])A.tube([[x-a.tz*e,g-1,z+a.tx*e],[x-a.tz*e,y-dp-.9,z+a.tx*e]],.55,14)}}};
  for(const[c,ry,w,p]of OV.over){const n=p.length/2;if(n<2||near(p[0],p[1])||near(p[2*n-2],p[2*n-1]))continue;deck(c,w,p,ry+5.75,ry+5.75,true)}
  for(const[c,w,ya0,yb0,p]of OV.decks||[]){const n=p.length/2;if(n<2||near(p[0],p[1])||near(p[2*n-2],p[2*n-1]))continue;deck(c,w,p,ya0+.12,yb0+.12,false)}
  const all=[];for(const o of cells.values()){const g=o.b.out();if(!g)continue;const m=new THREE.Mesh(slim(archGeo(g),false,false),archMat(g.h));m.position.set(o.x,0,o.z);m.matrixAutoUpdate=false;m.updateMatrix();m.updateMatrixWorld(true);m.castShadow=m.receiveShadow=true;scene.add(m);all.push(m)}return all
  return null}
