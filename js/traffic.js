// Timetabled service + physics, with optional fusion of the live Nexus feed.
import {NET} from './net.js';
export const TRAIN_LEN=59.9;
// first/last departures (minutes after midnight) from each terminus. dow: 0=Mon-Fri 1=Sat 2=Sun
const SPAN={Gin:[[325,1447],[331,1447],[371,1447]],Gout:[[364,1431],[364,1431],[424,1431]],Yout:[[344,1439],[345,1439],[405,1439]],Yin:[[362,1420],[388,1420],[428,1420]]};
export const ACC=1.0,DEC=.95,DWELL=26;
const headway=(m,dow)=>dow===2?15:(m<370||m>=1110)?15:12;
export const PROFILE={};
// run-time profile for one path: arrays of (time, position, speed) for a nominal run
function profile(p){
  const ds=5,n=Math.floor(p.len/ds)+1,v=new Float64Array(n),stops=p.st.map(t=>t.s);
  const lim=i=>{let m=80;for(const d of[0,-20,-40,-60]){m=Math.min(m,p.limit(Math.max(0,i*ds+d)))}return m/3.6*.95};
  for(let i=0;i<n;i++)v[i]=lim(i);
  for(const s of stops){v[Math.min(n-1,Math.round(s/ds))]=0}
  for(let i=1;i<n;i++){const a=v[i-1]<11?ACC:ACC*11/v[i-1];v[i]=Math.min(v[i],Math.sqrt(v[i-1]**2+2*a*ds))}
  for(let i=n-2;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]**2+2*DEC*.82*ds));
  const T=new Float64Array(n);let k=0,t=0;const arr=[],dep=[];const S=stops.map(s=>Math.min(n-1,Math.round(s/ds)));
  t=0;let si=0;
  for(let i=0;i<n;i++){
    if(i)t+=ds/Math.max(.9,(v[i]+v[i-1])/2);
    T[i]=t;
    if(si<S.length&&i===S[si]){arr[si]=t;const dw=si===S.length-1?0:(['MTS','CEN','HAY','SGF','HTH','MTW','SUN'].includes(p.st[si].c)?34:DWELL);t+=dw;dep[si]=t;si++}
  }
  const t0=dep[0];return{T,v,ds,n,arr:arr.map(a=>a-t0),dep:dep.map(a=>a-t0),t0,run:arr[arr.length-1]-t0};
}
export function initTraffic(){for(const k in NET.routes)PROFILE[k]=profile(NET.routes[k])}
export function stateAt(k,t){ // t = seconds since departure from origin
  const P=PROFILE[k],p=NET.routes[k],st=p.st;let i=0;
  if(t<=0)return{s:st[0].s,v:0,at:0,dwell:t};
  let a=0,b=st.length-1;while(b-a>1){const m=(a+b)>>1;P.dep[m]<=t?a=m:b=m}
  i=a;if(t>=P.arr[i+1])return{s:st[i+1].s,v:0,at:i+1,dwell:t-P.arr[i+1],next:i+1};
  const i0=Math.round(st[i].s/P.ds),i1=Math.round(st[i+1].s/P.ds),tt=t+P.t0;let lo=i0,hi=i1;
  const T=j=>j===i0?P.dep[i]+P.t0:P.T[j];
  while(hi-lo>1){const m=(lo+hi)>>1;T(m)<=tt?lo=m:hi=m}
  const f=(tt-T(lo))/(T(hi)-T(lo)),v0=P.v[lo],v1=P.v[hi],v=Math.max(.3,v0+(v1-v0)*f);
  let s=(lo+f)*P.ds;if(lo===i0)s=st[i].s+f*f*(hi*P.ds-st[i].s);if(hi===i1)s=lo*P.ds+(1-(1-f)*(1-f))*(st[i+1].s-lo*P.ds);
  return{s,v,at:-1,next:i+1,from:i};
}
const timeAt=(P,s)=>{const f=Math.max(0,Math.min(P.n-1.001,s/P.ds)),i=Math.floor(f);return P.T[i]+(P.T[i+1]-P.T[i])*(f-i)-P.t0};
export const dowOf=d=>{const x=d.getDay();return x===0?2:x===6?1:0};
// Newcastle wall clock, whatever the viewer's time zone
const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23'});
// (the slow look-up in the calendar once per quarter of an hour: the clocks never change in between)
const OFF=new Map();function ahead(ms){const k=Math.floor(ms/9e5);let a=OFF.get(k);if(a===undefined){const o={};for(const p of fmt.formatToParts(ms))o[p.type]=+p.value;a=Date.UTC(o.year,o.month-1,o.day,o.hour,o.minute,o.second)-Math.floor(ms/1000)*1000;if(OFF.size>40)OFF.clear();OFF.set(k,a)}return a}
export function localClock(ms){const d=new Date(Math.floor(ms/1000)*1000+ahead(ms)),h=d.getUTCHours(),m=d.getUTCMinutes(),s=d.getUTCSeconds()+(ms%1000)/1000,day=d.getUTCDay();return{h,m,s,sec:h*3600+m*60+s,dow:day===0?2:day===6?1:0,date:{year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),hour:h,minute:m,second:d.getUTCSeconds()}}}
const depCache={};
function departures(k,dow){const key=k+dow;if(depCache[key])return depCache[key];const[a,b]=SPAN[k][dow],o=[];let t=a,n=0;while(t<=b){o.push({t:t*60,n:n++});t+=headway(t,dow)}return depCache[key]=o}
const KN={Gin:0,Gout:1,Yin:2,Yout:3};
export class Traffic{
  constructor(){this.trains=new Map();this.live={on:false,ok:false,trains:[],t:0};this.unit=new Map()}
  // Timetable trains running at `ms`
  scheduled(ms){
    const c=localClock(ms),out=[];
    for(const k in NET.routes)for(const back of[0,1]){
      const dow=back?localClock(ms-864e5).dow:c.dow;
      for(const d of departures(k,dow)){
        const t=c.sec+back*86400-d.t;if(t<-150||t>PROFILE[k].run+120)continue;
        const odd=k.endsWith('in')?0:1,trn=(k[0]==='G'?100:120)+((d.n*2+odd)%20)+1;
        out.push({id:`${k}-${dow}${back}-${d.n}`,k,t,trn:String(trn),n:d.n,unit:555001+((d.n*4+KN[k]*11+c.date.day*3)%46),src:'timetable'});
      }}
    return out}
  update(ms,dt){
    const seen=new Set(),live=this.live.on&&this.live.ok;
    const add=(d,st)=>{let t=this.trains.get(d.id);if(!t){t={id:d.id,load:.25+((d.unit*7919)%100)/100*.6};this.trains.set(d.id,t)}
      if(!t.player){Object.assign(t,d);t.s=st.s;t.v=st.v;t.at=st.at;t.next=st.next??st.at;t.dwell=st.dwell}seen.add(d.id);return t};
    if(live)for(const L of this.live.trains){const e=this.liveState(L,ms,dt);if(e)add(e.d,e.st)}
    else for(const d of this.scheduled(ms)){add(d,stateAt(d.k,d.t))}
    // Someone is on board a train that has dropped out of its source (feed lost, or live data just arrived): run it on to its terminus
    const w=this.trains.get(this.riding);if(w&&!seen.has(w.id)&&!w.player&&w.t<PROFILE[w.k].run+20){const t=w.t+dt;add({id:w.id,k:w.k,t},stateAt(w.k,t));this.liveT?.set(w.id,{k:w.k,t,r:1})}
    for(const[id,t]of this.trains)if(!seen.has(id)&&!t.player)this.trains.delete(id);
  }
  // Live trains: snap the reported coordinates to the track, run the nominal profile forward from there,
  // and never pass a station the feed has not confirmed. Corrections are eased in, not jumped.
  liveState(L,ms,dt){
    const p=NET.routes[L.k],P=PROFILE[L.k];if(!p)return null;const n=p.st.length-1,age=Math.max(0,(ms-L.time)/1000);
    let at=null;if(L.x!=null){const S=i=>p.st[Math.max(0,Math.min(n,i))].s,q=L.st<0?p.project(L.x,L.z):p.project(L.x,L.z,null,S(L.ev==='APPROACHING'?L.st-1:L.st)-250,S(L.ev==='DEPARTED'?L.st+1:L.st)+250);if(q.d<160)at=q.s}
    if(L.st<0&&at==null)return null;let next,t;
    if(L.ev==='ARRIVED'){t=L.st===0?-20:Math.min(P.arr[L.st]+age,Math.max(P.arr[L.st]+3,P.dep[L.st]-6));if(L.st===n)t=P.arr[n]+age}
    else{next=L.st<0?p.st.findIndex(q=>q.s>at):L.ev==='DEPARTED'?Math.min(n,L.st+1):L.st;if(next<1)t=-20;else{const lo=P.dep[next-1],hi=P.arr[next]+.9;let b=lo;if(at!=null&&at>p.st[next-1].s+30)b=Math.max(lo,Math.min(hi,timeAt(P,at)));t=Math.min(hi,b+age)}}
    this.liveT??=new Map();const m=this.liveT.get(L.id);let tt=t,rate=1;
    if(m&&m.k===L.k&&Math.abs(m.t-t)<(this.riding===L.id?420:150)){const e=t-(m.t+dt);rate=m.r+(Math.max(0,Math.min(1.8,1+e/12))-m.r)*Math.min(1,dt*.8);if(t<=m.t+.02&&t-m.t>-1.2)rate=0;const s0=stateAt(L.k,m.t+dt);if(s0.v>4)rate=Math.min(rate,Math.max(1,p.limit(s0.s)/3.6/s0.v));tt=m.t+dt*rate}
    this.liveT.set(L.id,{k:L.k,t:tt,r:rate});const st=stateAt(L.k,tt);st.v*=rate;
    return{d:{id:L.id,k:L.k,t:tt,trn:L.trn,unit:555001+(+L.trn*7)%46,src:'live',dest:L.dest},st}}
  // next arrivals at a station
  board(code,ms){
    const o=[];for(const t of this.trains.values()){const p=NET.routes[t.k];if(t.player)continue;const j=p.st.findIndex(x=>x.c===code);if(j<0||j===p.st.length-1)continue;const eta=PROFILE[t.k].arr[j]-t.t;if(eta>-30&&eta<2400)o.push({t,eta:Math.max(0,eta),dest:destOf(t),k:t.k})}
    return o.sort((a,b)=>a.eta-b.eta)}
}
export const destOf=t=>(t.src==='live'&&t.dest)||NET.routes[t.k].st.at(-1).name;
export {profile};
