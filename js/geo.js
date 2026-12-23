// Small mesh builder: collect primitives per material, bake to merged BufferGeometries.
import * as THREE from 'three';
import {still} from './lite.js';
export class Geo{
  constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.i=[];this.col=[1,1,1]}
  color(c){if(typeof c==='string'){const k=new THREE.Color(c);this.col=[k.r,k.g,k.b]}else this.col=c;return this}
  v(p,n,u){this.p.push(p[0],p[1],p[2]);this.n.push(n[0],n[1],n[2]);this.u.push(u[0],u[1]);this.c.push(...this.col);return this.p.length/3-1}
  // quad a,b,c,d counter-clockwise seen from the front; uv in metres*s unless given
  quad(a,b,c,d,o={}){
    let n=o.n;if(!n){const e=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];const l=Math.hypot(...n)||1;n=n.map(v=>v/l)}
    let uv=o.uv;if(!uv){const s=o.s||1,w=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*s,h=Math.hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2])*s,x=o.u0||0,y=o.v0||0;uv=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]}
    const N=o.ns||[n,n,n,n],k=this.v(a,N[0],uv[0]);this.v(b,N[1],uv[1]);this.v(c,N[2],uv[2]);this.v(d,N[3],uv[3]);this.i.push(k,k+1,k+2,k,k+2,k+3);return this}
  box(x0,y0,z0,x1,y1,z1,o={}){
    const f=o.faces||'nsewtb',q=(a,b,c,d)=>this.quad(a,b,c,d,o);
    if(f.includes('e'))q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]);
    if(f.includes('w'))q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]);
    if(f.includes('s'))q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]);
    if(f.includes('n'))q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]);
    if(f.includes('t'))q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]);
    if(f.includes('b'))q([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]);
    return this}
  // rounded box: chamfered + smooth normals
  rbox(x0,y0,z0,x1,y1,z1,r=.02,seg=2){
    const cx=(x0+x1)/2,cy=(y0+y1)/2,cz=(z0+z1)/2,hx=(x1-x0)/2,hy=(y1-y0)/2,hz=(z1-z0)/2;r=Math.min(r,hx,hy,hz);const N=seg*2+1;
    const ax=(h)=>{const a=[];for(let i=0;i<=seg;i++)a.push([-(h-r),-Math.cos(i/seg*Math.PI/2)]);const b=a.map(([p,q])=>[-p,-q]).reverse();return[...a,...b]};
    const face=(m)=>{const A=ax(m[3]),B=ax(m[4]),base=this.p.length/3;for(const[pb,sb]of B)for(const[pa,sa]of A){
        let d=[sa,sb,Math.sqrt(Math.max(0,1-Math.min(1,sa*sa+sb*sb)))];if(sa*sa+sb*sb>1){const l=Math.hypot(sa,sb);d=[sa/l,sb/l,0]}
        const L=[pa+d[0]*r,pb+d[1]*r,m[5]-r+d[2]*r];const P=[0,0,0],Q=[0,0,0];P[m[0]]=L[0]*m[6];P[m[1]]=L[1]*m[7];P[m[2]]=L[2]*m[8];Q[m[0]]=d[0]*m[6];Q[m[1]]=d[1]*m[7];Q[m[2]]=d[2]*m[8];
        this.v([P[0]+cx,P[1]+cy,P[2]+cz],Q,[L[0],L[1]])}
      const w=A.length;for(let j=0;j<B.length-1;j++)for(let i=0;i<w-1;i++){const a=base+j*w+i;this.i.push(a,a+1,a+w+1,a,a+w+1,a+w)}};
    face([0,1,2,hx,hy,hz,1,1,1]);face([0,1,2,hx,hy,hz,-1,1,-1]);face([2,1,0,hz,hy,hx,-1,1,1]);face([2,1,0,hz,hy,hx,1,1,-1]);face([0,2,1,hx,hz,hy,1,-1,1]);face([0,2,1,hx,hz,hy,1,1,-1]);return this}
  // tube along points
  tube(pts,r,seg=8,o={}){
    const P=pts.map(p=>new THREE.Vector3(...p));const base=this.p.length/3;let L=0;const N=new THREE.Vector3(),B=new THREE.Vector3(),T=new THREE.Vector3();
    const t0=P[1].clone().sub(P[0]).normalize();N.set(Math.abs(t0.y)<.9?0:1,Math.abs(t0.y)<.9?1:0,0);N.sub(t0.clone().multiplyScalar(N.dot(t0))).normalize();
    P.forEach((p,i)=>{T.copy(P[Math.min(i+1,P.length-1)]).sub(P[Math.max(0,i-1)]).normalize();N.sub(T.clone().multiplyScalar(N.dot(T))).normalize();B.crossVectors(T,N);if(i)L+=p.distanceTo(P[i-1]);
      const rr=typeof r==='function'?r(i/(P.length-1)):r;
      for(let k=0;k<=seg;k++){const a=k/seg*Math.PI*2,c=Math.cos(a),s=Math.sin(a),n=[N.x*c+B.x*s,N.y*c+B.y*s,N.z*c+B.z*s];this.v([p.x+n[0]*rr,p.y+n[1]*rr,p.z+n[2]*rr],n,[k/seg*rr*6.28,L])}
      if(i)for(let k=0;k<seg;k++){const a=base+(i-1)*(seg+1)+k,b=a+seg+1;this.i.push(a,a+1,b+1,a,b+1,b)}});
    if(o.caps!==false)for(const e of[0,P.length-1]){const c=P[e],d=(e?1:-1),t=P[e?e:1].clone().sub(P[e?e-1:0]).normalize().multiplyScalar(d).toArray(),m=this.v(c.toArray(),t,[0,0]);const rr=typeof r==='function'?r(e?1:0):r;for(let k=0;k<seg;k++){const q=j=>{const x=base+e*(seg+1)+j;return this.v([this.p[x*3],this.p[x*3+1],this.p[x*3+2]],t,[0,0])};const a=q(k),b=q(k+1);d>0?this.i.push(m,a,b):this.i.push(m,b,a)}}
    return this}
  cyl(a,b,r,seg=16,r2=r){return this.tube([a,b],t=>r+(r2-r)*t,seg)}
  // extrude an open 2D profile [[x,y]...] along frames [{p,rx,rz}] ; profile left->right with outward normal to its left-hand... flip with o.flip
  sweep(prof,frames,o={}){
    const n=prof.length,base=this.p.length/3,PN=[];let pl=[0];for(let i=1;i<n;i++)pl.push(pl[i-1]+Math.hypot(prof[i][0]-prof[i-1][0],prof[i][1]-prof[i-1][1]));
    const sg=o.flip?-1:1;
    const pushV=(f,x,y,nx,ny,u,col)=>{if(col)this.col=col;this.v([f.x+f.rx*x,f.y+y,f.z+f.rz*x],[f.rx*nx*sg,ny*sg,f.rz*nx*sg],[u*(o.su||1),f.s*(o.sv||1)])};
    // flat shaded across profile unless o.smooth
    if(o.smooth){for(let i=0;i<n;i++){const a=prof[Math.max(0,i-1)],b=prof[Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;PN.push([-dy/l,dx/l])}
      frames.forEach((f,j)=>{for(let i=0;i<n;i++)pushV(f,prof[i][0],prof[i][1],PN[i][0],PN[i][1],pl[i],o.colf&&o.colf(j,i));if(j)for(let i=0;i<n-1;i++){const a=base+(j-1)*n+i,b=a+n;o.flip?this.i.push(a,b+1,a+1,a,b,b+1):this.i.push(a,a+1,b+1,a,b+1,b)}})}
    else for(let i=0;i<n-1;i++){const dx=prof[i+1][0]-prof[i][0],dy=prof[i+1][1]-prof[i][1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l,b0=this.p.length/3;
      frames.forEach((f,j)=>{pushV(f,prof[i][0],prof[i][1],nx,ny,pl[i],o.colf&&o.colf(j,i));pushV(f,prof[i+1][0],prof[i+1][1],nx,ny,pl[i+1],o.colf&&o.colf(j,i+1));if(j){const a=b0+(j-1)*2,b=a+2;o.flip?this.i.push(a,b+1,a+1,a,b,b+1):this.i.push(a,a+1,b+1,a,b+1,b)}})}
    return this}
  xform(from,m){const v=new THREE.Vector3(),nm=new THREE.Matrix3().getNormalMatrix(m);for(let i=from;i<this.p.length/3;i++){v.set(this.p[i*3],this.p[i*3+1],this.p[i*3+2]).applyMatrix4(m);this.p[i*3]=v.x;this.p[i*3+1]=v.y;this.p[i*3+2]=v.z;v.set(this.n[i*3],this.n[i*3+1],this.n[i*3+2]).applyMatrix3(nm).normalize();this.n[i*3]=v.x;this.n[i*3+1]=v.y;this.n[i*3+2]=v.z}return this}
  get count(){return this.p.length/3}
  build(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.count>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));g.computeBoundingSphere();return g}
}
export class Builder{
  constructor(){this.g=new Map()}
  m(mat){let g=this.g.get(mat);if(!g)this.g.set(mat,g=new Geo());g.col=[1,1,1];return g}
  build(o={}){const G=new THREE.Group();for(const[m,g]of this.g){if(!g.i.length)continue;const me=new THREE.Mesh(g.build(),m);me.castShadow=o.cast!==false&&!m.transparent&&!m.userData.noCast;me.receiveShadow=o.recv!==false;me.matrixAutoUpdate=false;if(m.userData.order)me.renderOrder=m.userData.order;G.add(me)}G.matrixAutoUpdate=o.auto??true;return G}
}
export const disposeGroup=G=>G.traverse(o=>{if(o.isMesh){if(!o.userData.shared)o.geometry.dispose();if(o.isInstancedMesh||o.isBatchedMesh)o.dispose()}});
export function canvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c}
// painted once and never again, so on phones and tablets the canvas is let go as soon as the graphics chip has it
export const stex=(c,o)=>still(ctex(c,o));
export function ctex(c,o={}){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;Object.assign(t,o);return t}
