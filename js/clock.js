// The clock for moving pictures. A screen shows its pictures at an even beat, but the page gets its turn now a little sooner, now a little later.
// Moved by the measured gaps, a train trembles. So the time of a picture is that of the beat, and only leans gently towards the measured time.
let beat=1e3/60,pulse=0,turn=0,gaps=[],every=0,now=0,wall=Date.now()-performance.now();
const SCREENS=[240,165,144,120,100,90,75,60,50].map(f=>1e3/f);
export const beatMs=()=>beat;
// how often the page gets its turn at the moment (ms, 0: not known yet), measured again after anew()
export const turnMs=()=>every,anew=()=>{every=0;gaps=[]};
// T: when the page got its turn (ms). Answers with the time of the beat
export function even(T){
  const d=T-turn;turn=T;if(!(d>0&&d<400&&T-pulse<400)){gaps=[];return pulse=T} // the first picture, or back after a break
  gaps.push(d);if(gaps.length>=48){const q=every=gaps.sort((a,b)=>a-b)[24],r=q/beat;
    // a screen with another beat; a multiple of the known one only means that pictures are left out
    if(q<21&&Math.abs(r-Math.round(r))>.12&&gaps.filter(x=>Math.abs(x-q)<q*.12).length>23)beat=SCREENS.find(x=>Math.abs(q-x)<x*.06)??Math.max(4,q);gaps=[]}
  const t=pulse+Math.max(1,Math.round((T-pulse)/beat))*beat,e=T-t;return pulse=e<-Math.max(20,beat*1.5)?Math.max(pulse+1,T):t+e*.1}
// the time of day: that of the beat while a picture is being made, otherwise the device's own. wall follows a corrected clock, and jumps after a sleep
export const wallNow=()=>now?now+wall:Date.now();
export function begin(t,real){const w=Date.now()-real,e=w-wall;wall=Math.abs(e)>400?w:wall+e*.002;now=t}
export const end=()=>{now=0};
