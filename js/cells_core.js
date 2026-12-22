// Cuts a large model into cells and works out simpler versions of each cell, every one no further from the original than a
// given distance. The drawing code (cells.js) then picks, cell by cell, the simplest version whose error is smaller than a
// pixel. Runs in a background worker; no graphics library in here.
import {MeshoptSimplifier as MS} from '../vendor/meshopt_simplifier.js';
export const ready=MS.ready;
export const ERRS=[0,.0015,.003,.006,.012,.025,.05,.1,.2];
// P: positions. A: what else a corner carries (normal, colour, picture position): {a: list, s: numbers per corner, n: how many
// of them count, k: scale to 0..1, w: weight}. I: index list. errs: allowed distance from the original per version, in metres
export function build({P,A=[],I},{max=5000,min=.6,errs=ERRS}={}){
  const n=I.length/3|0,nv=P.length/3,Q=new Float32Array(n*3);for(let t=0;t<n;t++){const a=I[t*3]*3,b=I[t*3+1]*3,c=I[t*3+2]*3;for(let q=0;q<3;q++)Q[t*3+q]=(P[a+q]+P[b+q]+P[c+q])/3}
  // cells: divide at the middle of the longest side until small enough
  const O=new Uint32Array(n);for(let i=0;i<n;i++)O[i]=i;const lf=[],st=[[0,n]];
  while(st.length){const[a,b]=st.pop();if(b-a<=max){lf.push([a,b]);continue}const l=[1e9,1e9,1e9],h=[-1e9,-1e9,-1e9],m=[0,0,0];for(let i=a;i<b;i++)for(let q=0;q<3;q++){const v=Q[O[i]*3+q];if(v<l[q])l[q]=v;if(v>h[q])h[q]=v;m[q]+=v}
    const e=[0,1,2].map(q=>h[q]-l[q]),x=e[0]>=e[1]&&e[0]>=e[2]?0:e[1]>=e[2]?1:2,v=m[x]/(b-a);if(e[x]<min){lf.push([a,b]);continue}
    let i=a,j=b-1;while(i<=j){while(i<=j&&Q[O[i]*3+x]<v)i++;while(i<=j&&Q[O[j]*3+x]>=v)j--;if(i<j){const t=O[i];O[i]=O[j];O[j]=t;i++;j--}}if(i===a||i===b){lf.push([a,b]);continue}st.push([a,i],[i,b])}
  const L=errs.length,nc=lf.length,ball=new Float32Array(nc*4),out=errs.map(()=>[]),loc=new Int32Array(nv).fill(-1),W=A.flatMap(q=>Array(q.n).fill(q.w)),AT=W.length;
  lf.forEach(([a,b],ci)=>{const T=O.subarray(a,b).sort(),m=T.length,J=new Uint32Array(m*3),G=[];for(let t=0;t<m;t++)for(let q=0;q<3;q++){const v=I[T[t]*3+q];let k=loc[v];if(k<0){k=loc[v]=G.length;G.push(v)}J[t*3+q]=k}
    const k=G.length,p=new Float32Array(k*3),at=new Float32Array(k*AT);let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;for(let i=0;i<k;i++){const v=G[i];loc[v]=-1;const x=p[i*3]=P[v*3],y=p[i*3+1]=P[v*3+1],z=p[i*3+2]=P[v*3+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;let o=i*AT;for(const q of A){const e=v*q.s;for(let c=0;c<q.n;c++)at[o++]=q.a[e+c]*q.k}}
    const cx=(x0+x1)/2,cy=(y0+y1)/2,cz=(z0+z1)/2;let r=0;for(let i=0;i<k;i++){const d=(p[i*3]-cx)**2+(p[i*3+1]-cy)**2+(p[i*3+2]-cz)**2;if(d>r)r=d}ball.set([cx,cy,cz,Math.sqrt(r)],ci*4);
    let cur=J;errs.forEach((e,li)=>{if(e>0&&cur.length>24){const[s]=MS.simplifyWithAttributes(cur,p,3,at,AT,W,null,0,e,['ErrorAbsolute','Prune','Permissive']);if(s.length<cur.length*.85)cur=s}
      const g=new Uint32Array(cur.length);for(let i=0;i<g.length;i++)g[i]=G[cur[i]];g.same=li>0&&out[li-1][ci].src===cur;g.src=cur;out[li].push(g)})});
  // versions one after another, cells in the same order in each, so that neighbours at the same detail go out in one piece
  let tot=0;for(const l of out)for(const g of l)if(!g.same)tot+=g.length;const X=nv>65535?new Uint32Array(tot):new Uint16Array(tot),R=new Uint32Array(nc*L*2);let to=0;
  for(let li=0;li<L;li++)for(let ci=0;ci<nc;ci++){const g=out[li][ci],w=(ci*L+li)*2;if(g.same){R[w]=R[w-2];R[w+1]=R[w-1]}else{X.set(g,to);R[w]=to;R[w+1]=g.length;to+=g.length}}
  return{I:X,ball,R,E:Float32Array.from(errs),n:nc}}
