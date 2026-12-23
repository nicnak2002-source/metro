// Everything you hear is synthesised live: no recordings.
let C=null,out,wet,dry,noiseB,pinkB,conv;export const A={ready:false,vol:.8,voice:true};
// Settings are passed on only when they really change: each one keeps the sound part of the browser busy for a while. And not at all while the sound is
// held up, by a phone call for example: there they would pile up without end, make the game slower and slower, and all go off at once afterwards.
const on=()=>C&&C.state==='running',LAST=new WeakMap();
const now=()=>C.currentTime,set=(p,v,t=.08)=>{if(!on())return;const l=LAST.get(p);if(l===v||l!==undefined&&v!==0&&Math.abs(v-l)<=Math.max(1e-5,Math.abs(l)*.004))return;LAST.set(p,v);p.setTargetAtTime(v,now(),t)};
export function startAudio(){
  if(C){clearTimeout(restT);restT=0;C.resume().catch(()=>{});return}
  C=new(window.AudioContext||window.webkitAudioContext)();const comp=C.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=3.5;comp.attack.value=.006;comp.release.value=.25;
  out=C.createGain();out.gain.value=A.vol;out.connect(comp);comp.connect(C.destination);
  dry=C.createGain();dry.connect(out);wet=C.createGain();wet.gain.value=1;/* how much echo there is, is set where it is sent from */conv=C.createConvolver();conv.buffer=ir(2.6,2.2);wet.connect(conv);/* and out: see echo() */
  const mk=(f)=>{const b=C.createBuffer(1,C.sampleRate*5,C.sampleRate),d=b.getChannelData(0);f(d);const n=2000;for(let i=0;i<n;i++){const k=i/n;d[d.length-n+i]=d[d.length-n+i]*(1-k)+d[i]*k}return b};
  noiseB=mk(d=>{for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1});
  pinkB=mk(d=>{let a=0,b=0,c=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;a=.99765*a+w*.099046;b=.963*b+w*.2965164;c=.57*c+w*1.0526913;d[i]=(a+b+c+w*.1848)*.16}});
  A.own=new TrainSound(1);A.other=new TrainSound(.9);A.amb=ambience();A.ready=true;
}
// What makes no sound is taken off the line, because the browser works out everything that is connected, heard or not. The echo is the costliest piece.
let ec=false,ecT=0;const echo=(k,dt=0)=>{if(k>.01){ecT=4;if(!ec){ec=true;conv.connect(out)}}else if(ec&&(ecT-=dt)<0){ec=false;conv.disconnect()}};
// back on the map there is nothing to hear: the sound rests until the next ride
let restT=0;export function rest(){if(!C)return;const o={v:0,eff:0,level:0,tunnel:0,inside:0};A.own.update(o,.1);A.other.update(o,.1);A.amb.update({...o,day:0,wind:0,rain:0},.1);clearTimeout(restT);restT=setTimeout(()=>{echo(0,9);C.suspend?.().catch(()=>{})},1500)}
// after a phone call or a look at another app the sound comes back at the latest with the next tap
// (behind another tab or app the pictures stand still, so the train must not go on humming there)
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden&&C&&on())C.suspend().catch(()=>{})});
if(typeof document!=='undefined')for(const e of['touchend','click','visibilitychange'])document.addEventListener(e,()=>{if(C&&!restT&&!document.hidden&&!on())C.resume().catch(()=>{})},true);
function ir(len,decay){const n=C.sampleRate*len|0,b=C.createBuffer(2,n,C.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);let l=0;for(let i=0;i<n;i++){const t=i/n;const w=(Math.random()*2-1)*Math.pow(1-t,decay)*Math.exp(-3.2*t);l+=(w-l)*(.55-.4*t);d[i]=l}
  for(const[ms,g]of[[11,.5],[23,.38],[37,.3],[58,.22],[83,.18]])d[(ms+c*3)*C.sampleRate/1000|0]+=g}return b}
export function setVolume(v){A.vol=v;if(!out)return;if(on())set(out.gain,v);else{out.gain.value=v;LAST.set(out.gain,v)}}
function src(buf,rate=1){const s=C.createBufferSource();s.buffer=buf;s.loop=true;s.playbackRate.value=rate;s.start(0,Math.random()*4);return s}
const filt=(type,f,q=.7)=>{const n=C.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;return n},gain=(v=0)=>{const g=C.createGain();g.gain.value=v;return g};
const chain=(...n)=>{for(let i=0;i<n.length-1;i++)n[i].connect(n[i+1]);return n.at(-1)};
class TrainSound{
  constructor(k){
    this.k=k;this.bus=gain(0);this.tone=filt('lowpass',18000,.3);this.pan=C.createStereoPanner();chain(this.bus,this.tone,this.pan);this.send=gain(0);this.send.connect(wet);this.line=false;this.off=0;
    const B=this.bus;
    // rolling: rumble, roar, hiss
    this.rum=gain();chain(src(pinkB,.45),filt('lowpass',130,.8),this.rum,B);
    this.roarF=filt('bandpass',420,.75);this.roar=gain();chain(src(pinkB,1),this.roarF,this.roar,B);
    this.hissF=filt('bandpass',2300,.6);this.hiss=gain();chain(src(noiseB,1),this.hissF,this.hiss,B);
    // corrugation tone that tracks speed
    this.corF=filt('bandpass',300,9);this.cor=gain();chain(src(pinkB,1.1),this.corF,this.cor,B);
    // traction: gear mesh, motor fundamental, inverter sidebands
    const osc=(t,f)=>{const o=C.createOscillator();o.type=t;o.frequency.value=f;o.start();return o};
    this.o={gear:osc('triangle',50),gear2:osc('sine',100),mot:osc('sawtooth',30),mot2:osc('square',60),c1:osc('sine',1050),c2:osc('sine',1050),c3:osc('triangle',2100)};this.g={};for(const n in this.o)this.g[n]=gain();
    this.tr=gain(1);const body=filt('peaking',620,1.1);body.gain.value=7;const lp=filt('lowpass',3600,.5);chain(this.o.gear,this.g.gear,this.tr);chain(this.o.gear2,this.g.gear2,this.tr);chain(this.o.mot,filt('lowpass',900,.8),this.g.mot,this.tr);chain(this.o.mot2,filt('lowpass',520,.8),this.g.mot2,this.tr);for(const n of['c1','c2','c3'])chain(this.o[n],this.g[n],this.tr);chain(this.tr,body,lp,B);
    // flange squeal: two unstable resonances
    this.sq=gain();this.sqA=filt('bandpass',2650,55);this.sqB=filt('bandpass',4120,70);this.sqA2=gain(1.0);this.sqB2=gain(.7);const n=src(noiseB,1);chain(n,this.sqA,this.sqA2,this.sq);chain(n,this.sqB,this.sqB2,this.sq);this.sq.connect(B);
    // friction brake: grind + moan
    this.brk=gain();chain(src(noiseB,.8),filt('bandpass',1450,1.6),this.brk,B);this.moan=gain();this.moF=filt('bandpass',340,14);chain(src(pinkB,1),this.moF,this.moan,B);
    // air conditioning + auxiliary converter
    this.ac=gain();chain(src(pinkB,.9),filt('bandpass',330,.5),this.ac,B);this.hum=gain();const h=osc('sawtooth',100);chain(h,filt('lowpass',340,1),this.hum,B);
    this.sqLvl=0;this.t=0;
  }
  // s:{v,eff(-1..1),curve,tunnel,inside(0..1),level,pan,braking,doors}
  update(s,dt){
    if(s.level>1e-4){this.off=0;if(!this.line){this.line=true;this.pan.connect(dry);this.pan.connect(this.send)}}else if(this.line&&(this.off+=dt)>1){this.line=false;this.pan.disconnect()}
    const v=Math.abs(s.v),r=v/22.2,tun=s.tunnel,ins=s.inside;this.t+=dt;
    set(this.bus.gain,s.level*this.k,.06);set(this.tone.frequency,ins>.5?(s.doors>.2?9000:4200+tun*1800):16000/(1+(s.dist||0)/110),.1);set(this.pan.pan,s.pan||0,.05);set(this.send.gain,tun*(ins>.5?.16:.5),.2);
    const m=Math.pow(r,1.35)*(1+tun*.9);
    set(this.rum.gain,m*1.5+.02);set(this.roarF.frequency,230+r*420);set(this.roar.gain,m*1.15);set(this.hissF.frequency,1500+r*1700);set(this.hiss.gain,Math.pow(r,1.8)*(ins>.5?.055:.17)*(1+tun*.6));
    set(this.corF.frequency,90+v*31);set(this.cor.gain,m*(.7+.4*Math.sin(this.t*.37)*Math.sin(this.t*.23+1)));
    // motors
    const e=Math.abs(s.eff),reg=s.eff<0&&v>1.1,on=(s.eff>0||reg)?e:0,lo=Math.min(1,v/1.5);
    const f=v*13.4+(s.eff>0?1.8:0),gf=v*47;const st=v<5.2?1050:v<9.5?21*f*.72:v<15?15*f*.72:9*f*.95; // asynchronous carrier, then stepped synchronous modes
    set(this.o.gear.frequency,Math.max(8,gf),.03);set(this.o.gear2.frequency,Math.max(8,gf*2.02),.03);set(this.o.mot.frequency,Math.max(5,f*2),.03);set(this.o.mot2.frequency,Math.max(5,f*4),.03);
    set(this.o.c1.frequency,Math.max(60,st-2*f),.012);set(this.o.c2.frequency,Math.max(60,st+2*f),.012);set(this.o.c3.frequency,Math.max(80,2*st+f),.012);
    const wh=lo*Math.min(1,1.25-r*.45);set(this.g.gear.gain,(.022+.060*on)*wh*Math.min(1,v/3));set(this.g.gear2.gain,(.008+.026*on)*wh*Math.min(1,v/4));set(this.g.mot.gain,.05*on*(1-r*.4));set(this.g.mot2.gain,.018*on*(1-r*.5));
    const cg=on*(v<5.2?.030:.017*(1-r*.55));set(this.g.c1.gain,cg,.05);set(this.g.c2.gain,cg*.9,.05);set(this.g.c3.gain,cg*.22,.05);set(this.tr.gain,ins>.5?1:1.25);
    // squeal builds on tight curves
    const k=Math.abs(s.curve||0),want=v>2.5&&k>1/330?Math.min(1,(k-1/330)*330)*(.35+.65*Math.max(0,Math.sin(this.t*.9)*Math.sin(this.t*2.3+k*900))):0;this.sqLvl+=(want-this.sqLvl)*Math.min(1,dt*2.4);if(want===0&&this.sqLvl<1e-3)this.sqLvl=0;set(this.sq.gain,this.sqLvl*(ins>.5?.85:2.2));if(this.sqLvl){set(this.sqA.frequency,2650+Math.sin(this.t*3.1)*38+v*9,.01);set(this.sqB.frequency,4120+Math.sin(this.t*2.2)*60,.01)}
    const fb=s.eff<0&&v<3.4&&v>.02?(1-v/3.4)*Math.min(1,e*1.6):0;set(this.brk.gain,fb*.075);set(this.moan.gain,fb*.9);set(this.moF.frequency,250+v*75);
    set(this.ac.gain,ins>.5?.10:.055);set(this.hum.gain,ins>.5?.010:.016);
  }
  thump(delay,g){if(!on())return;const t=now()+delay,o=C.createOscillator(),q=gain(0);o.type='sine';o.frequency.setValueAtTime(118,t);o.frequency.exponentialRampToValueAtTime(48,t+.07);q.gain.setValueAtTime(0,t);q.gain.linearRampToValueAtTime(g,t+.003);q.gain.exponentialRampToValueAtTime(.001,t+.12);chain(o,q,this.bus);o.start(t);o.stop(t+.14);
    const n=C.createBufferSource(),f=filt('bandpass',1700,1.1),h=gain(0);n.buffer=noiseB;h.gain.setValueAtTime(g*.5,t);h.gain.exponentialRampToValueAtTime(.001,t+.045);chain(n,f,h,this.bus);n.start(t,Math.random()*4,.06)}
  // a rail joint / points passing under every axle
  joint(v,g=1){if(v<.6)return;for(const b of[2.95,12.7,24.2,35.7,47.2,56.95])for(const a of[-.95,.95]){const near=Math.exp(-Math.abs(b-(this.listener??24))/13);this.thump((b+a)/v,.10+g*.5*near*Math.min(1,.35+v/18))}}
}
function burst(buf,t,dur,type,f0,f1,q,g,dest,att=.02){const n=C.createBufferSource(),f=filt(type,f0,q),h=gain(0);n.buffer=buf;n.loop=true;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);h.gain.setValueAtTime(0,t);h.gain.linearRampToValueAtTime(g,t+att);h.gain.setValueAtTime(g,t+dur*.6);h.gain.exponentialRampToValueAtTime(.0008,t+dur);chain(n,f,h,dest);n.start(t,Math.random()*3,dur+.05)}
function tone(t,f,dur,g,dest,type='sine',f1=f){const o=C.createOscillator(),h=gain(0);o.type=type;o.frequency.setValueAtTime(f,t);if(f1!==f)o.frequency.linearRampToValueAtTime(f1,t+dur);h.gain.setValueAtTime(0,t);h.gain.linearRampToValueAtTime(g,t+.008);h.gain.setValueAtTime(g,t+Math.max(.01,dur-.03));h.gain.linearRampToValueAtTime(0,t+dur);chain(o,h,dest);o.start(t);o.stop(t+dur+.02)}
const fx=(lvl,tun)=>{echo(tun);const b=gain(lvl);b.connect(dry);const s=gain(tun*.5);b.connect(s);s.connect(wet);return b};
export const S={
  doorOpen(l=1,tun=0){if(!on())return;const b=fx(l,tun),t=now();tone(t,1046,.13,.10,b,'triangle');tone(t+.17,1318,.2,.10,b,'triangle');burst(noiseB,t+.35,.22,'highpass',2600,1500,.5,.10,b,.008); // pneumatic unlatch
    burst(pinkB,t+.5,1.5,'bandpass',520,820,1.4,.42,b,.12);tone(t+.5,148,1.45,.045,b,'sawtooth',232);burst(pinkB,t+1.93,.13,'lowpass',420,120,.8,1.1,b,.004)},
  doorClose(l=1,tun=0){if(!on())return;const b=fx(l,tun),t=now();for(let i=0;i<9;i++){tone(t+i*.21,1865,.105,.085,b,'square');tone(t+i*.21,932,.105,.05,b,'sine')} // closing alarm
    const u=t+1.95;burst(pinkB,u,1.6,'bandpass',860,480,1.4,.46,b,.1);tone(u,236,1.55,.05,b,'sawtooth',140);burst(pinkB,u+1.55,.16,'lowpass',520,90,.9,1.9,b,.003);burst(noiseB,u+1.57,.05,'bandpass',2300,1500,1,.35,b,.002);burst(noiseB,u+1.75,.28,'highpass',3000,1900,.5,.07,b,.01);tone(u+1.72,72,.06,.4,b)},
  step(l=1,tun=0){if(!on())return;const b=fx(l,tun);tone(now(),190,.5,.03,b,'sawtooth',260);burst(pinkB,now(),.5,'bandpass',900,700,2,.12,b)},
  stopSigh(l=1,tun=0){if(!on())return;const b=fx(l,tun),t=now();burst(noiseB,t,.95,'bandpass',3400,1300,.7,.15,b,.012);burst(pinkB,t,.25,'lowpass',160,50,1,.9,b,.01)},
  release(l=1,tun=0){if(!on())return;const b=fx(l,tun),t=now();burst(noiseB,t,.4,'highpass',2400,3800,.6,.07,b,.01);tone(t+.05,58,.3,.18,b,'sine',44)},
  horn(tun=0){if(!on())return;const b=fx(.55,Math.max(.25,tun)),t=now();for(const[f,g]of[[370,.18],[466,.15],[740,.06],[932,.045]]){tone(t,f*.985,.75,g,b,'sawtooth',f)}},
  beep(f=1400,d=.09,g=.06){if(!on())return;tone(now(),f,d,g,dry,'square')},
  chime(){if(!on())return;const t=now();tone(t,784,.34,.08,dry,'sine');tone(t+.24,1047,.5,.08,dry,'sine')},
  click(){if(!on())return;burst(noiseB,now(),.03,'bandpass',2600,1900,1.4,.35,dry,.001)},
  trip(){if(!on())return;const t=now();for(let i=0;i<5;i++)tone(t+i*.16,i&1?880:660,.13,.11,dry,'square')},
};
function ambience(){const g=gain(0),w=gain(0),city=gain(0);chain(src(pinkB,.6),filt('bandpass',300,.4),w,g);chain(src(pinkB,.35),filt('lowpass',190,.5),city,g);g.connect(dry);const st=gain(0);chain(src(pinkB,.8),filt('bandpass',240,.6),st,dry);const hall=gain(0);chain(st,hall,wet);let bt=0,pt=0;
  return{update(o,dt){echo(o.tunnel,dt);set(g.gain,o.level*(1-o.tunnel),.25);set(w.gain,.16+.12*o.wind,.6);set(city.gain,.3);set(st.gain,o.tunnel*.10*(1-o.inside),.3);bt-=dt;if(bt<0&&o.level>.3&&o.tunnel<.2&&o.day>.4){bt=1.5+Math.random()*7;const p=C.createStereoPanner();p.pan.value=Math.random()*1.6-.8;p.connect(dry);const n=2+Math.random()*5|0,f=2900+Math.random()*1900;let t=now();for(let i=0;i<n;i++){tone(t,f*(1+Math.random()*.12),.05+Math.random()*.08,.012*o.level,p,'sine',f*(.86+Math.random()*.3));t+=.09+Math.random()*.12}}
    pt-=dt;if(o.rain>0&&pt<0){pt=.4}if(o.rain||_r)set(rainG.gain,o.rain*(o.inside>.5?.05:.12)*(1-o.tunnel),.4)}}}
let _r;const rainG={get gain(){if(!_r){_r=gain(0);chain(src(noiseB,1),filt('bandpass',4200,.35),_r,dry)}return _r.gain}};
// ---- announcements (the browser's own British voice) ----
let voice=null;export function pickVoice(){if(!window.speechSynthesis)return;const L=speechSynthesis.getVoices().filter(v=>/en[-_]GB/i.test(v.lang));voice=L.find(v=>/female|serena|kate|sonia|libby|hazel|martha|google uk english female/i.test(v.name))||L[0]||null}
if(typeof window!=='undefined'&&window.speechSynthesis){pickVoice();speechSynthesis.onvoiceschanged=pickVoice}
export const say=(text,chime=true)=>{if(!C||!A.voice||!window.speechSynthesis)return;if(chime)S.chime();setTimeout(()=>{try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);if(voice)u.voice=voice;u.lang='en-GB';u.rate=.96;u.volume=Math.min(1,A.vol*1.1);speechSynthesis.speak(u)}catch{}},chime?750:0)};
