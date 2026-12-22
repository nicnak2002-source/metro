// Network model: smoothed real track centrelines, the four directional service paths, stations and speed limits.
export const NET={pts:null,chains:null,routes:{},names:null,ug:null,stationXZ:{}};
export const LINE={Y:{name:'Yellow',color:'#ffd200',ink:'#1a1a1a'},G:{name:'Green',color:'#00a651',ink:'#fff'}};
export class Path{
  constructor(key,raw,pts){
    this.key=key;this.line=key[0];this.dir=key.slice(1);const ids=raw.ids,n=ids.length;this.n=n;
    this.x=new Float64Array(n);this.y=new Float64Array(n);this.z=new Float64Array(n);this.f=new Uint8Array(n);this.s=new Float64Array(n);
    for(let i=0;i<n;i++){const p=pts[ids[i]];this.x[i]=p[0];this.y[i]=p[1];this.z[i]=p[2];this.f[i]=p[3];if(i)this.s[i]=this.s[i-1]+Math.hypot(p[0]-this.x[i-1],p[2]-this.z[i-1])}
    this.len=this.s[n-1];this.st=raw.st;this.v=raw.v;this.kap=new Float32Array(n);
    for(let i=1;i<n-1;i++){const a=Math.atan2(this.z[i]-this.z[i-1],this.x[i]-this.x[i-1]),b=Math.atan2(this.z[i+1]-this.z[i],this.x[i+1]-this.x[i]);let d=b-a;d=Math.atan2(Math.sin(d),Math.cos(d));this.kap[i]=d/((this.s[i+1]-this.s[i-1])/2+.01)}
    this.st.forEach((t,i)=>{t.i=i;t.name=NET.names[t.c]});
  }
  idx(s){let a=0,b=this.n-1;if(s<=0)return 0;if(s>=this.len)return b-1;while(b-a>1){const m=(a+b)>>1;this.s[m]<=s?a=m:b=m}return a}
  // position on the centreline; o is {x,y,z}; h is heading unit vector
  at(s,o={}){
    let i=this.idx(s);const d=this.s[i+1]-this.s[i],t=(s-this.s[i])/d; // extrapolates beyond both ends
    o.x=this.x[i]+(this.x[i+1]-this.x[i])*t;o.y=this.y[i]+(this.y[i+1]-this.y[i])*t;o.z=this.z[i]+(this.z[i+1]-this.z[i])*t;o.i=i;
    return o}
  dirAt(s,o={}){const a=this.at(s-1.5,{}),b=this.at(s+1.5,{}),L=Math.hypot(b.x-a.x,b.z-a.z);o.x=(b.x-a.x)/L;o.z=(b.z-a.z)/L;o.g=(b.y-a.y)/L;return o}
  flag(s){return this.f[this.idx(s)]}
  curve(s){const i=this.idx(s),t=(s-this.s[i])/(this.s[i+1]-this.s[i]);return this.kap[i]*(1-t)+this.kap[i+1]*t}
  limit(s){let v=80,V=this.v;let a=0,b=V.length;while(b-a>1){const m=(a+b)>>1;V[m][0]<=s?a=m:b=m}return V[a][1]}
  nextLimit(s){for(const v of this.v)if(v[0]>s)return v;return null}
  project(x,z,hint,lo,hi){let best=1e18,bs=0;const a=lo!=null?Math.max(0,this.idx(lo)):hint==null?0:Math.max(0,this.idx(hint-600)),b=hi!=null?Math.min(this.n-1,this.idx(hi)+1):hint==null?this.n-1:Math.min(this.n-1,this.idx(hint+600)+1);
    for(let i=a;i<b;i++){const dx=this.x[i+1]-this.x[i],dz=this.z[i+1]-this.z[i],L=dx*dx+dz*dz;let t=((x-this.x[i])*dx+(z-this.z[i])*dz)/L;t=t<0?0:t>1?1:t;const ex=this.x[i]+dx*t-x,ez=this.z[i]+dz*t-z,d=ex*ex+ez*ez;if(d<best){best=d;bs=this.s[i]+(this.s[i+1]-this.s[i])*t}}
    return{s:bs,d:Math.sqrt(best)}}
}
export async function loadNet(){
  const r=await (await fetch('data/network.json')).json();
  NET.pts=r.pts;NET.chains=r.chains;NET.names=r.names;NET.ug=new Set(r.ug);NET.origin=r.origin;
  for(const k in r.routes)NET.routes[k]=new Path(k,r.routes[k],r.pts);
  NET.raw=r.routes;const acc={};
  for(const p of Object.values(NET.routes))for(const t of p.st){const a=p.at((t.a+t.b)/2);(acc[t.c]??=[]).push([a.x,a.z,a.y])}
  for(const c in acc){const L=acc[c],n=L.length;NET.stationXZ[c]=[0,1,2].map(k=>L.reduce((s,q)=>s+q[k],0)/n)}
  return NET;
}
export const kmh=v=>v*3.6;
