import {build,ready} from './cells_core.js';
onmessage=async e=>{const{id,job,opt,back}=e.data;let m,t=[];try{await ready;const o=build(job,opt);m={id,o};t=[o.I.buffer,o.ball.buffer,o.R.buffer,o.E.buffer]}catch(x){m={id,err:String(x&&x.stack||x)}}
  if(back){m.job=job;t.push(job.P.buffer,job.I.buffer,...job.A.map(a=>a.a.buffer))}postMessage(m,t)};
