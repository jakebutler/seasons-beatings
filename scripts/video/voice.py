# Run from a work folder that holds take1.mkv and vo/ (raw.wav, iso.wav from ElevenLabs
# Voice Isolator, scribe.json word timings). Cut times are for the 2026-12-23 recording.
# Clean the voice track, cut pauses and false starts, and place each line.
import json,numpy as np,soundfile as sf,subprocess
from scipy.signal import fftconvolve,welch
R=json.load(open('/home/user/seasons-beatings/scripts/video/script.json'))
raw,sr=sf.read('vo/raw.wav'); iso,_=sf.read('vo/iso.wav')
a=raw[40*sr:44*sr]; b=iso[int(39.5*sr):int(44.5*sr)]; c=fftconvolve(b,a[::-1],'valid'); lag=np.argmax(np.abs(c))/sr-.5
print('lag',round(lag,4),'len',len(raw)/sr,len(iso)/sr)
db=lambda z:round(20*np.log10(np.sqrt((z**2).mean())+1e-12),1)
print('room raw/iso',db(raw[int(28.2*sr):int(31*sr)]),db(iso[int(28.2*sr):int(31*sr)]),'speech',db(raw[41*sr:48*sr]),db(iso[41*sr:48*sr]))
for lo,hi in ((80,250),(250,500),(500,1000),(1000,2000),(2000,4000),(4000,8000),(8000,14000)):
    o=[]
    for z in (raw,iso):
        f,P=welch(z[41*sr:60*sr],sr,nperseg=4096); o.append(round(10*np.log10(P[(f>=lo)&(f<hi)].mean()),1))
    print(lo,hi,o)
iso=np.roll(iso,-int(round(lag*sr))); iso=np.pad(iso,(0,max(0,len(raw)-len(iso))))
# a little of the original room keeps the isolated voice from sounding cut out
sf.write('vo/mix.wav',iso[:len(raw)],sr,subtype='FLOAT')
af=("highpass=f=75,equalizer=f=230:t=q:w=1.0:g=-4,equalizer=f=450:t=q:w=1.2:g=-2,"
    "equalizer=f=1500:t=q:w=0.6:g=5.5,equalizer=f=3200:t=q:w=0.8:g=4.5,highshelf=f=7500:g=3.5,deesser=i=0.4:m=0.5:f=0.5,"
    "acompressor=threshold=-28dB:ratio=3:attack=8:release=140:knee=6,"
    "acompressor=threshold=-20dB:ratio=2:attack=3:release=80")
subprocess.run(['ffmpeg','-v','error','-y','-i','vo/mix.wav','-af',af,'-ar','48000','-c:a','pcm_f32le','vo/clean.wav'],check=True)
c,sr=sf.read('vo/clean.wav')
W=[w for w in json.load(open('vo/scribe.json'))['words'] if w['type']=='word']
W=[w for w in W if w['text'] not in('Max',) and not (w['text']=='Paul')]
drops=[(19.835,20.095),(70.45,71.10)]
firsts={'open':2.72,'pitch':13.16,'r1':19.58,'r2':31.8,'r3':38.32,'r4':49.12,'r5':54.58,'r6':61.28,'r7':68.86,'r8':75.1,'r9':80.38,'r10':86.82,'r11':92.44,'r12':99.6,'hug':107.02,'score':111.64,'outro':119.08}
ids=list(firsts); st=[firsts[k] for k in ids]+[1e9]
GAP=.40; after={'r12':1.05,'hug':.8,'score':.6,'outro':2.4}; mg={'outro':.62}
out=[np.zeros(int(.35*sr))];pos=.35;res={};edl=[]
def put(a,b):
    global pos
    s=c[int(a*sr):int(b*sr)].copy();f=int(.01*sr);s[:f]*=np.linspace(0,1,f);s[-f:]*=np.linspace(1,0,f)
    out.append(s);edl.append((a,b,pos));pos+=len(s)/sr
def sil(d):
    global pos
    n=int(max(0,d)*sr);out.append(np.zeros(n));pos+=n/sr
words=[]
for i,k in enumerate(ids):
    ws=[w for w in W if st[i]-.01<=w['start']<st[i+1]-.01]; t0=pos; M=mg.get(k,.32)
    cur=ws[0]['start']-.09; mark=len(edl)
    for u,v in zip(ws,ws[1:]):
        g=v['start']-u['end']; dr=[d for d in drops if u['end']-.1<d[0]<v['start']]
        if dr: 
            put(cur,dr[0][0]); cur=dr[0][1]
            if g>.8: sil(.10)
        elif g>M+.04:
            put(cur,u['end']+.12); sil(M-.20); cur=v['start']-.08
    put(cur,ws[-1]['end']+.18)
    for w in ws:
        for a,b,p in edl[mark:]:
            if a-.02<=w['start']<b: words.append(dict(id=k,w=w['text'],s=round(p+w['start']-a,3),e=round(p+min(w['end'],b)-a,3))); break
    res[k]=round(t0+.09,3); sil(after.get(k,GAP)-.18-.09)
v=np.concatenate(out); sf.write('vo/edit.wav',v,sr,subtype='FLOAT')
json.dump({'starts':res,'words':words,'total':len(v)/sr},open('vo/edl.json','w'),indent=0); print(res,round(len(v)/sr,2),len(words),len(W))
