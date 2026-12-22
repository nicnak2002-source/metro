// Off-thread tile generation and texture atlas decoding.
import {buildTile,Buf} from './world_gen.js';
const xfer=(o,L=new Set())=>{for(const k in o){const v=o[k];if(ArrayBuffer.isView(v))L.add(v.buffer);else if(v&&typeof v==='object')xfer(v,L)}return L};
// a small copy of the ground cover for placing grass, so the full pictures need not stay in memory: share that grows, length
const cover=({A,B,S,S2})=>{const K=new Uint8Array(S2*S2*2),f=S/S2;for(let j=0;j<S2;j++)for(let i=0;i<S2;i++){const q=j*S2+i,b=q*4,a=(Math.floor((j+.5)*f)*S+Math.floor((i+.5)*f))*4;if(A[a]/32-4<2.3||B[b+3]/64-1.5<.1)continue;K[q*2]=Math.max(1,255-Math.max(B[b],B[b+1]*.8));K[q*2+1]=B[b+2]}return K};
// road markings near the train are drawn from a sharp map. Far tiles use one of half the size, and the sharp one waits, packed.
const pipe=async(a,s)=>new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(s)).arrayBuffer());
const squash=a=>pipe(a,new CompressionStream('deflate-raw')),half=(A,S)=>{const H=S/2,a=new Uint32Array(A.buffer,A.byteOffset,S*S),o=new Uint32Array(H*H);for(let j=0;j<H;j++)for(let i=0;i<H;i++)o[j*H+i]=a[j*2*S+i*2];return new Uint8Array(o.buffer)};
onmessage=async e=>{const m=e.data;try{
  if(m.k==='tile'){const o=buildTile(m.i,m.j,m.sec,m.lod);o.K=cover(o);if(m.lean&&o.S>512)try{o.Z=await squash(o.A);if(m.lean>1){o.A=half(o.A,o.S);o.S/=2}}catch{o.Z=null}postMessage({id:m.id,o},[...xfer(o)])}
  else if(m.k==='map'){let A=await pipe(m.z,new DecompressionStream('deflate-raw')),S=m.S;if(m.half){A=half(A,S);S/=2}postMessage({id:m.id,o:{A,S}},[A.buffer])}
  else if(m.k==='land'){const L=await import('./world_land.js');const o=L.build(m.a);postMessage({id:m.id,o},[...xfer(o)])}
  else if(m.k==='tex'){const b=await createImageBitmap(await (await fetch(m.url)).blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),S=m.S,n=m.n,c=new OffscreenCanvas(S,S),g=c.getContext('2d',{willReadFrequently:true}),out=new Uint8Array(S*S*4*n),q=b.width/m.cols;g.imageSmoothingQuality='high';for(let i=0;i<n;i++){g.clearRect(0,0,S,S);g.drawImage(b,(i%m.cols)*q,Math.floor(i/m.cols)*q,q,q,0,0,S,S);out.set(g.getImageData(0,0,S,S).data,i*S*S*4)}postMessage({id:m.id,o:out},[out.buffer])}
}catch(x){postMessage({id:m.id,err:String(x&&x.stack||x)})}};
