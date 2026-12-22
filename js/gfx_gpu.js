// Cost meter. window.GPU: ms per stage from GPU timer queries where the browser has them, pixels filled and draws per stage, frame time.
export class Meter{
  constructor(r){this.r=r;const g=this.g=r.getContext();this.x=g.getExtension('EXT_disjoint_timer_query_webgl2');this.wait=[];this.free=[];this.f=0;this.over=0;this.dt=0;this.n=0;this.acc=0;this.o=globalThis.GPU={timer:!!this.x,gpu:null,post:null,ms:{},pixels:{},draws:{},frame:0,fps:0,tier:null,size:[0,0]}}
  begin(name){this.end();this.name=name;if(!this.on)return;this.o.pixels[name]=0;this.o.draws[name]=0;if(!this.x)return;const q=this.free.pop()||this.g.createQuery();this.g.beginQuery(this.x.TIME_ELAPSED_EXT,q);this.q=q}
  add(px,d=1){if(this.on&&this.name){this.o.pixels[this.name]+=px;this.o.draws[this.name]+=d}}
  end(){if(this.q){this.g.endQuery(this.x.TIME_ELAPSED_EXT);this.wait.push([this.name,this.q]);this.q=null}this.name=null}
  // every eighth frame is measured, and only once the last measurement has been read back
  start(w,h){this.on=this.f++%8===0&&!this.wait.length;const o=this.o;o.size=[w,h];o.tier=globalThis.G?.tier??null;const t=performance.now();if(this.t){const d=t-this.t;if(d<250)o.frame=o.frame?o.frame*.95+d*.05:d;o.fps=o.frame?Math.round(1000/o.frame):0}this.t=t}
  read(){if(!this.wait.length)return;const g=this.g,l=this.wait[this.wait.length-1][1];if(!g.getQueryParameter(l,g.QUERY_RESULT_AVAILABLE))return;const bad=g.getParameter(this.x.GPU_DISJOINT_EXT),s={};for(const[n,q]of this.wait){if(!bad)s[n]=(s[n]||0)+g.getQueryParameter(q,g.QUERY_RESULT)/1e6;this.free.push(q)}this.wait=[];if(bad)return;const o=this.o;let a=0,p=0;for(const n in s){o.ms[n]=o.ms[n]==null?s[n]:o.ms[n]*.8+s[n]*.2}for(const n in o.ms)if(!(n in s))delete o.ms[n];for(const n in o.ms){a+=o.ms[n];if(n!=='scene')p+=o.ms[n]}o.gpu=a;o.post=p}
  // true when the picture should step down a tier: call once per displayed frame with its duration in seconds
  slow(dt){if(dt>.25){this.n=this.acc=0;return false}this.n++;this.acc+=dt;if(this.n<120)return false;const f=this.acc/this.n,g=this.o.gpu;this.n=this.acc=0;const bad=f>.030||(g!=null&&g>17.5&&f>.0185);this.over=bad?this.over+1:0;if(this.over<2)return false;this.over=0;this.o.ms={};this.o.gpu=null;return true}
}
