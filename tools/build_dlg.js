const fs=require('fs');global.window=global;const R='/home/claude/ruscha-bemalol/data/';['levels','audio','a1','a2','dict/A1','dict/A2'].forEach(f=>require(R+f+'.js'));
const out={};const miss={};let lines=0;
for(const lv of ['A1','A2']){out[lv]={};let c;
 for(const l of fs.readFileSync('dl_'+lv.toLowerCase()+'.txt','utf8').split('\n')){if(!l.trim())continue;
  if(l[0]=='@'){const [n,t,a,b]=l.slice(1).split('|');c=out[lv][n]={t,a,b,x:[]};continue}
  const i=l.indexOf(' = ');if(i<0)throw l;c.x.push([l.slice(0,i).trim(),l.slice(i+3).trim()]);lines++}
 for(const d of RD.lv[lv].days){if(!d.r!=!!out[lv][d.n])console.log('BAD day',lv,d.n)}
 for(const n in out[lv]){const d=out[lv][n];if(d.x.length!=6)console.log('len',lv,n,d.x.length);
  for(const [ru] of d.x)for(const m of ru.match(/[А-Яа-яЁё]+(?:-[А-Яа-яЁё]+)*/g)){const k=m.toLowerCase().replace(/ё/g,'е');const D=RD.dict[lv];const f=D.F[k]||(k.includes('-')&&D.F[k.split('-')[0]]);const uz=f&&(f[1]||D.L[f[0]][1]);if(!uz){(miss[lv+':'+k]=miss[lv+':'+k]||[]).push(n+(f?'(en:'+D.L[f[0]][2]+')':''))}}}}
fs.writeFileSync(R+'dlg.js','window.RD=window.RD||{};RD.dl='+JSON.stringify(out)+';\n');
console.log('lines',lines);console.log(Object.entries(miss).map(([k,v])=>k+' '+v[0]).join('; '));
const gx={};for(const l of fs.readFileSync('gx.txt','utf8').split('\n')){if(!l)continue;const [k,a,u]=l.split('=');gx[k]=[a,u]}
fs.appendFileSync(R+'dlg.js','RD.gx='+JSON.stringify(gx)+';\n');
console.log('STILL MISSING',Object.keys(miss).map(k=>k.split(':')[1]).filter(k=>!gx[k]));
