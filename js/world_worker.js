// Off-thread tile generation and texture atlas decoding.
import {buildTile,Buf} from './world_gen.js';
const xfer=(o,L=new Set())=>{for(const k in o){const v=o[k];if(ArrayBuffer.isView(v))L.add(v.buffer);else if(v&&typeof v==='object')xfer(v,L)}return L};
onmessage=async e=>{const m=e.data;try{
  if(m.k==='tile'){const o=buildTile(m.i,m.j,m.sec,m.lod);postMessage({id:m.id,o},[...xfer(o)])}
  else if(m.k==='land'){const L=await import('./world_land.js');const o=L.build(m.a);postMessage({id:m.id,o},[...xfer(o)])}
  else if(m.k==='tex'){const b=await createImageBitmap(await (await fetch(m.url)).blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),S=m.S,n=m.n,c=new OffscreenCanvas(S,S),g=c.getContext('2d',{willReadFrequently:true}),out=new Uint8Array(S*S*4*n),q=b.width/m.cols;g.imageSmoothingQuality='high';for(let i=0;i<n;i++){g.clearRect(0,0,S,S);g.drawImage(b,(i%m.cols)*q,Math.floor(i/m.cols)*q,q,q,0,0,S,S);out.set(g.getImageData(0,0,S,S).data,i*S*S*4)}postMessage({id:m.id,o:out},[out.buffer])}
}catch(x){postMessage({id:m.id,err:String(x&&x.stack||x)})}};
