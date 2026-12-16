import os,re
P=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
ids=sorted(f[:-4] for d,_,fs in os.walk(P+'audio') for f in fs if re.fullmatch(r'[0-9a-f]{8}\.mp3',f))
old=set(re.search('"(.*)"',open(P+'data/audio.js').read()).group(1).split(','))
open(P+'data/audio.js','w').write('window.RD=window.RD||{};RD.au="'+','.join(ids)+'";\n')
print(len(ids),'new',len(set(ids)-old),'lost',len(old-set(ids)))
