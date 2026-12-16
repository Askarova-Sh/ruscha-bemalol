import json,subprocess,wave,re,os,io,sys
from piper import PiperVoice
P='/home/claude/ruscha-bemalol/'
js='global.window=global;const R="%sdata/";["a1","a2","dlg","b1"].forEach(f=>require(R+f+".js"));const o=[];let L;for(const l of ["A1","A2","B1"]){RD.lv[l].days.forEach(d=>d.tr.forEach(x=>o.push(x[1])));if(l=="B1"){L=RD.lv.B1;L.words.forEach(w=>o.push(w.ru));L.days.filter(d=>!d.r).forEach(d=>{d.p.forEach(x=>o.push(x[0]));[d.s,d.l].forEach(T=>{o.push(T.t+".");T.x.split("\\n").forEach(p=>p.split(/(?<=[.!?…])\\s+/).filter(Boolean).forEach(x=>o.push(x)))})})}for(const n in RD.dl[l])RD.dl[l][n].x.forEach(x=>o.push(x[0]))}const w=new Set();o.forEach(t=>(t.match(/[А-Яа-яЁё]+(?:-[А-Яа-яЁё]+)*/g)||[]).forEach(x=>w.add(x)));console.log(JSON.stringify(o.concat([...w])))'%P
T=json.loads(subprocess.check_output(['node','-e',js]))
norm=lambda t:re.sub(r'\s+',' ',re.sub('[«»„“"́]','',t)).strip()
def h(t):
    x=0x811c9dc5
    for c in norm(t).lower().replace('ё','е'):x=((x^ord(c))*0x01000193)&0xffffffff
    return '%08x'%x
todo={}
for t in T:
    k=h(t)
    if not os.path.exists(f'{P}audio/{k[:2]}/{k}.mp3'): todo.setdefault(k,norm(t))
part=int(sys.argv[1]);print(len(T),'todo',len(todo),flush=True)
v=PiperVoice.load('/tmp/pv/irina/ru-irinia-medium.onnx')
for i,(k,t) in enumerate(sorted(todo.items())):
    if i%2!=part: continue
    b=io.BytesIO()
    with wave.open(b,'wb') as w: v.synthesize_wav(t,w)
    os.makedirs(f'{P}audio/{k[:2]}',exist_ok=True)
    subprocess.run(['ffmpeg','-v','error','-y','-i','-','-ac','1','-ar','22050','-b:a','24k',f'{P}audio/{k[:2]}/{k}.mp3'],input=b.getvalue(),check=True)
print('done',part)
