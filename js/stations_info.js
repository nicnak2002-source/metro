// What makes each station itself. k: kit (her heritage, std 1980 Metro, mod 2002 and later, ug underground, spc one-off)
// can: canopy (rf ridge-and-furrow glass on cast iron, awn building awning, deco 1930s, vault, big, deck), bld: platforms with buildings
// fb: footbridge [position 0..1, style], pal: enamel colours, floor: slab | asph | block, sg: sign style (y yellow / w white / k dark)
// src: d = described in a source found for this project, m = general knowledge, not checked against photographs, c = class default
const S=(k,pal,o={})=>({k,pal,floor:'asph',sg:'y',src:'c',bld:'',...o});
const W='#f1f0ea';
export const INFO={
  TYN:S('her',['#e9dfc4','#5d1a1c','#24483a'],{can:'rf',bld:'both',back:8.2,floor:'slab',sg:'w',fb:[.60,'iron'],src:'d',len:78,cols:2}),
  WTL:S('her',['#ece3cb','#234a5c','#7d2a25'],{can:'rf',bld:'both',back:6.8,floor:'slab',sg:'w',src:'d',len:70}),
  CUL:S('her',['#efe6cf','#7a2320','#e9dfc4'],{can:'awn',bld:'both',back:5.6,floor:'slab',sg:'w',fb:[.8,'wood'],src:'d',len:38}),
  MSN:S('her',['#ece4d0','#1f4d46','#8c2b28'],{can:'rf',bld:'both',back:6.4,floor:'slab',sg:'w',glassArt:true,src:'d',len:56}),
  WMN:S('spc',['#ece6d6','#2f6d86','#b23a2e'],{can:'deco',bld:'both',back:5.4,floor:'slab',sg:'w',glassArt:true,src:'d',len:30,fb:[.78,'conc']}),
  NSH:S('std',[W,'#c8472f','#27485e'],{cut:true,fb:[.5,'conc'],src:'d'}),
  BYK:S('std',[W,'#7e2f2a','#d9a13b'],{src:'m',floor:'block'}),CRD:S('std',[W,'#4b7d9a','#e0b64a']),WKG:S('std',[W,'#5a8f6a','#d98e3a']),WSD:S('std',[W,'#a8322c','#e7c873'],{src:'m',cut:true}),
  HDR:S('std',[W,'#b5542f','#5c6b45']),HOW:S('std',[W,'#3a6e8c','#c9d3d6']),PCM:S('std',[W,'#4f6b8a','#dfae4e']),MWL:S('std',[W,'#6aa16b','#e9d06a']),
  SMR:S('std',[W,'#4a8a7c','#e6b93e']),NPK:S('mod',['#eef1f1','#2a6fa0','#8fb7cc'],{lift:true,fb:[.42,'steel'],src:'m',floor:'block'}),PMV:S('std',[W,'#8a4c7b','#d9c2d2']),
  BTN:S('her',['#e8dfc6','#2c4c3f','#8d2f28'],{can:'awn',bld:'in',floor:'slab',sg:'y',fb:[.72,'iron'],src:'m',len:26,stone:true}),FLE:S('std',[W,'#c1762b','#3c5a6d'],{fb:[.5,'conc'],src:'m'}),LBN:S('std',[W,'#3f7fa6','#f0c94a'],{fb:[.6,'conc'],src:'m'}),
  SGF:S('her',['#e9e0c9','#24443a','#7d2723'],{can:'awn',bld:'in',floor:'slab',sg:'y',fb:[.7,'iron'],src:'m',len:30}),ILF:S('std',[W,'#4f8a5b','#e8c65a']),WJS:S('her',['#ebe2cc','#6d2422','#2b4a40'],{can:'awn',bld:'in',floor:'slab',sg:'y',src:'d',len:28}),
  GST:S('std',[W,'#a83a32','#c9c4b4'],{src:'m'}),FEL:S('std',[W,'#3c7f86','#e2b33f']),HTH:S('std',[W,'#2f5f86','#d6dde0'],{can:'deck',src:'m',floor:'block'}),PLW:S('std',[W,'#7f9f4a','#e9e0b4']),
  HEB:S('std',[W,'#31708f','#e9c14b']),JAR:S('std',[W,'#8b3f5d','#d8c9a0']),BDE:S('std',[W,'#5b6f9a','#cdb064']),SMD:S('mod',['#eef0ee','#5a9c8f','#c6dbd5'],{src:'m'}),TDK:S('std',[W,'#3d6a57','#dfb04a']),CHI:S('std',[W,'#c05a34','#2c4f66']),
  SSS:S('mod',['#eceff0','#1f6f8c','#f3c21a'],{can:'big',src:'d',floor:'block',sg:'k'}),APT:S('spc',['#f3f4f2','#2b6cab','#d7dde0'],{can:'vault',src:'m',floor:'block',sg:'k'}),CAL:S('std',[W,'#6b9a55','#e7cf77']),BFT:S('std',[W,'#a9663a','#d8cdb0']),KSP:S('mod',['#eef0ee','#7a5a9a','#d7cfe2'],{src:'m'}),
  FAW:S('std',[W,'#5c8f9f','#e6c35c']),WBR:S('std',[W,'#c0563b','#e5dcc0']),RGC:S('std',[W,'#2f7b6d','#e0c152'],{can:'deck',src:'m',floor:'block'}),
  FGT:S('mod',['#edf0ef','#7da7b8','#d9b24a'],{src:'d'}),BYW:S('mod',['#edf0ef','#8aa07a','#dcd6b8'],{src:'d'}),EBO:S('her',['#e8dfc8','#29463a','#7a2a25'],{can:'awn',bld:'in',floor:'slab',sg:'y',src:'m',len:22,fb:[.7,'steel']}),
  SBN:S('mod',['#edf0ef','#5f9fb9','#e6d3a0'],{src:'d'}),SFC:S('mod',['#edf0ef','#b9372f','#e9e5da'],{src:'d'}),MSP:S('mod',['#edf0ef','#4d7f9e','#c9d6d9'],{src:'d'}),UNI:S('mod',['#edf0ef','#6f5b95','#d2cadf'],{src:'d'}),
  MLF:S('mod',['#edf0ef','#a86b45','#ddcfb4'],{src:'d'}),PAL:S('mod',['#edf0ef','#4f8590','#c4d6d3'],{src:'d'}),SHL:S('mod',['#edf0ef','#7d9a5c','#dde0bf'],{src:'d'}),
  HAY:S('ug',['#f4f3ee','#e9a9a0','#a9c9dc','#efd98f','#b6d3b0','#cbb4d6'],{src:'d',sg:'w',mode:'hoops'}),MTS:S('ug',['#f3f1ea','#f3c21a','#2a2c2e'],{src:'d',sg:'w',mode:'name'}),MTW:S('ug',['#f3f1ea','#f3c21a','#2a2c2e'],{src:'d',sg:'w',mode:'name'}),
  CEN:S('ug',['#f2f5f6','#9cc7dd','#5f9dbd'],{src:'d',sg:'w',mode:'field'}),GHD:S('ug',['#f3f1ea','#f3c21a','#2d6e52'],{src:'c',sg:'w',mode:'name'}),JES:S('ug',['#f6f4ee','#d8402f','#2563a8','#f0bd1e','#1d1e21','#2f8f58'],{src:'d',sg:'w',mode:'shapes'}),
  MAN:S('ug',['#f3efe2','#f3c21a','#8a4a2c'],{src:'c',sg:'w',mode:'name'}),SJM:S('ug',['#f4f4f2','#17181b','#c9ccce'],{src:'c',sg:'w',mode:'stripes'}),PLI:S('ug',['#edf1f2','#3f8aa3','#bcd6da'],{src:'m',sg:'k',mode:'field'}),SUN:S('ug',['#eef0f0','#d9dee0','#4a4f54'],{src:'m',sg:'k',mode:'glass'}),
};
