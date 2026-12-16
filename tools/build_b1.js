// tools/b1_*.txt → data/b1.js  (node tools/build_b1.js)
const fs=require('fs'),path=require('path');global.window=global;const R=path.join(__dirname,'../data/');
['levels','a1','a2','dlg','dict/A1','dict/A2','dict/B1','dict/B2','dict/C1'].forEach(f=>require(R+f+'.js'));
const TOPICS=["Вид chuqurroq: infinitiv, taqiq, tajriba, hikoya","Faol sifatdoshlar: читающий, пришедший, интересующийся","Majhul sifatdoshlar: написанный, построен, строится","Ravishdosh: читая, прочитав, не думая","Harakat fe'llari ko'chma ma'noda: идёт, ведёт, несёт, везёт","Murakkab qo'shma gaplar: пока не, прежде чем, то что, кто… тот","Ilmiy uslub va predloglar: вследствие, в ходе, согласно, изучение","Shaxssiz gaplar: мне не спится, говорят, пришлось, некогда","So'z yasalishi: доброта, фонарщик, столик, переделать","Uslub va munozara: по-моему, отчасти, ведь, с уважением"];
const L={words:[],days:[],topics:[],total:70},dl={};let cur,sec,txt,part,warn=[];
const old=new Set([...RD.lv.A1.words,...RD.lv.A2.words].map(w=>w.ru.toLowerCase()));const seen=new Set();
const files=fs.readdirSync(__dirname).filter(f=>/^b1_\d+\.txt$/.test(f)).sort((a,b)=>parseInt(a.slice(3))-parseInt(b.slice(3)));
files.forEach((f,ti)=>{const T={id:ti,t:TOPICS[ti],parts:[]};L.topics.push(T);const first=L.days.length;
 for(const raw of fs.readFileSync(path.join(__dirname,f),'utf8').split('\n')){const l=raw.trimEnd();if(!l.trim())continue;
  if(l[0]=='@'){const [k,t,goal]=l.slice(1).split('|');const n=L.days.length+1;cur={n,k:+k,t,goal,w:[],g:[ti,T.parts.length],s:null,l:null,tr:[],p:[],new:1};L.days.push(cur);continue}
  const m=l.match(/^#(GT|[WGESLTPD])(?: (.*))?$/);
  if(m){sec=m[1];if(sec=='GT'){part={t:m[2],h:'',ex:[]};T.parts.push(part)}if(sec=='S'||sec=='L'){txt={t:m[2],x:[],q:[]};cur[sec.toLowerCase()]=txt}if(sec=='D'){const [t,a,b]=m[2].split('|');dl[cur.n]={t,a,b,x:[]}}continue}
  if(sec=='W'){const [ru,a,uz,en]=l.split('=');if(!en)throw l;if(old.has(ru)||seen.has(ru))warn.push('dup '+cur.n+' '+ru);seen.add(ru);const id=L.words.length;L.words.push({id,ru,a,uz,en,d:cur.n});cur.w.push(id)}
  else if(sec=='G')part.h+=(part.h?'\n':'')+l;
  else if(sec=='E'){const i=l.indexOf('#');const [q,...o]=l.slice(0,i).split('|');part.ex.push({q,o,a:0,h:l.slice(i+1)})}
  else if(sec=='S'||sec=='L'){if(l[0]=='?'){const [q,...o]=l.slice(1).split('|');txt.q.push({q,o,a:0})}else txt.x.push(l)}
  else if(sec=='T')cur.tr.push(l.split('='));else if(sec=='P')cur.p.push(l.split('='));
  else if(sec=='D'){const i=l.indexOf(' = ');dl[cur.n].x.push([l.slice(0,i),l.slice(i+3)])}}
 const b=L.days.slice(first);b.forEach(d=>{d.s.x=d.s.x.join('\n');d.l.x=d.l.x.join('\n');
  const P=T.parts[d.g[1]];const bad=[d.w.length==20,d.tr.length==10,d.p.length==4,d.s.q.length==5,d.l.q.length==5,P.ex.length==5,dl[d.n].x.length==6,[...d.s.q,...d.l.q,...P.ex].every(q=>q.o.length==3&&new Set(q.o).size==3),[...d.tr,...d.p].every(x=>x.length==2)];if(bad.includes(false))warn.push('SHAPE '+d.n+' '+bad)});
 const n=L.days.length+1;L.days.push({n,r:1,t:`Takrorlash: ${b[0].n}–${b[b.length-1].n}-darslar`,goal:"Oxirgi 6 ta darsning so'zlari, grammatikasi va tarjimasini mustahkamlash.",b:b.map(d=>d.n),w:b.flatMap(d=>d.w),g:[ti,-1],tr:Array.from({length:10},(_,i)=>b[i%b.length].tr[(i*3+1)%10])});
});
const TOK=/[А-Яа-яЁё́]+(?:-[А-Яа-яЁё́]+)*/g,norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/́/g,'');
const gx={};const rd=f=>fs.existsSync(path.join(__dirname,f))?fs.readFileSync(path.join(__dirname,f),'utf8'):'';for(const l of (rd('gx_auto.txt')+'\n'+rd('gx_b1.txt')).split('\n')){if(!l)continue;const [k,a,u]=l.split('=');gx[norm(k)]=[a,u]}
const get=(D,k)=>{const f=D.F[k];if(!f)return;const e=D.L[f[0]];const uz=f[1]||e[1];return uz?[e[0],uz,e[2]]:null};
L.words.forEach(w=>{const k=norm(w.ru);if(!/ /.test(k)&&!gx[k])gx[k]=[w.a,w.uz,w.en]});
const body=L.days.filter(d=>!d.r).flatMap(d=>[d.s.t,d.l.t,d.s.x,d.l.x,...d.p.map(x=>x[0]),...d.tr.map(x=>x[1]),...dl[d.n].x.map(x=>x[0])]).join(' ')+L.topics.flatMap(t=>t.parts.map(p=>p.h)).join(' ');
const miss=[];for(const k of new Set((body.match(TOK)||[]).map(norm))){if(get(RD.dict.B1,k)||gx[k])continue;const base=k.split('-')[0];let g;for(const v of ['A1','A2','B2','C1'])if(!g)g=get(RD.dict[v],k);if(!g&&RD.gx[k])g=RD.gx[k];if(!g&&k.includes('-'))g=get(RD.dict.B1,base)||get(RD.dict.A1,base);if(g)gx[k]=g;else{let en;for(const v of ['B1','A1','A2','B2','C1']){const f=RD.dict[v].F[k];if(f&&!en)en=RD.dict[v].L[f[0]]}miss.push(en?k+'<'+en[0]+':'+en[2]+'>':k);}}
fs.writeFileSync(R+'b1.js','window.RD=window.RD||{};RD.lv=RD.lv||{};RD.lv.B1='+JSON.stringify(L)+';\nRD.dl=RD.dl||{};RD.dl.B1='+JSON.stringify(dl)+';\nRD.gx=Object.assign(RD.gx||{},'+JSON.stringify(gx)+');\n');
const wc=s=>s.split(/\s+/).length;console.log('days',L.days.length,'words',L.words.length,L.days.filter(d=>!d.r).map(d=>wc(d.s.x)+'/'+wc(d.l.x)).join(' '));console.log(warn.join('\n'));fs.writeFileSync('/tmp/miss.json',JSON.stringify(miss.map(x=>x.split('<')[0])));console.log('miss',miss.length,miss.join(' '));
