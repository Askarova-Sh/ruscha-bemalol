# /tmp/miss.json dagi so'z shakllarini lemma orqali tarjima qiladi -> tools/gx_auto.txt; topilmaganlarini chiqaradi
import json,subprocess,re,os
import pymorphy3
T=os.path.dirname(os.path.abspath(__file__))+'/'
js='global.window=global;const R="%s../data/";["a1","a2","b1","dict/A1","dict/A2","dict/B1","dict/B2","dict/C1"].forEach(f=>require(R+f+".js"));const o=[];for(const l of ["B1","A2","A1"])RD.lv[l].words.forEach(w=>o.push([w.ru,w.a,w.uz]));for(const l of ["B1","A2","A1","B2","C1"])RD.dict[l].L.forEach(x=>x[1]&&o.push([x[0],x[0],x[1]]));for(const k in RD.gx)o.push([RD.gx[k][0],RD.gx[k][0],RD.gx[k][1],1]);console.log(JSON.stringify(o))'%T
n=lambda s:s.lower().replace('́','').replace('ё','е')
M={}
for r in json.loads(subprocess.check_output(['node','-e',js])):
    if ' ' in r[0]: continue
    M.setdefault(n(r[0]),(r[1],r[2]))
m=pymorphy3.MorphAnalyzer();out=[];left=[]
for w in json.load(open('/tmp/miss.json')):
    if len(w)<4: continue
    g=None
    for p in m.parse(w)[:3]:
        if p.score<.15: continue
        for lem in (p.normal_form,) + ((p.inflect({'nomn','masc','sing'}).word,) if 'PRTF' in p.tag and p.inflect({'nomn','masc','sing'}) else ()):
            if n(lem) in M: g=M[n(lem)]
        if g: break
    if g: out.append(f'{w}={g[0]}={g[1]}')
    else: left.append(w)
old=open(T+'gx_auto.txt',encoding='utf8').read() if os.path.exists(T+'gx_auto.txt') else ''
open(T+'gx_auto.txt','w',encoding='utf8').write(old+'\n'.join(out)+'\n')
print('auto',len(out));print('\n'.join(out));print('LEFT',len(left),' '.join(left))
