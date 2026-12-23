# Run from the same work folder as voice.py, after it; needs hf/proj/a (fonts, sprites, gsap).
# `--base` also re-cuts the footage. Then: hyperframes render hf/proj
# Voice timing + clip list -> base video and HyperFrames composition.
import json,re,subprocess,sys,html
from concurrent.futures import ThreadPoolExecutor
R='/home/user/seasons-beatings/'; P='hf/proj/'
sys.path.insert(0,'.')
E=json.load(open('vo/edl.json')); ST=E['starts']; ids=list(ST); TOT=round(E['total']*30)/30
script={x['id']:x['say'] for x in json.load(open(R+'scripts/video/script.json'))}
LEAD=.16
beg={k:(0 if i==0 else round((ST[k]-LEAD)*30)/30) for i,k in enumerate(ids)}
end={k:(beg[ids[i+1]] if i+1<len(ids) else TOT) for i,k in enumerate(ids)}
W={k:[w for w in E['words'] if w['id']==k] for k in ids}
def at(k,word,n=0): return [w for w in W[k] if re.sub(r'\W','',w['w']).lower()==word][n]['s']
cutmike=at('open','follow')-.12
CL={'open':[(.4,.4+cutmike),(6.95,6.95+end['open']-cutmike)],
'pitch':[(140.0,141.0),(183.0,184.0),(53.0,54.0),(29.3,30.7),(102.2,103.6)],
'r1':[(12.9,20.3)],'r2':[(34.0,40.2)],'r3':[(48.7,58.7)],'r4':[(72.4,77.2)],'r5':[(86.4,93.0)],'r6':[(104.0,110.6)],
'r7':[(120.3,122.0),(124.1,127.5)],'r8':[(139.4,140.8),(142.9,146.35)],'r9':[(158.3,159.6),(161.3,164.8)],
'r10':[(181.4,182.6),(183.9,187.5)],'r11':[(198.9,201.2),(204.4,207.1)],'r12':[(216.9,219.4),(221.6,226.35)],
'hug':[(226.4,230.6)],'score':[(231.5,235.0),(241.0,248.0)],'outro':[(226.4,235.0)]}
if True:
    a=at('score','twelve') if any(w['w'].lower()=='twelve' for w in W['score']) else at('score','12')
seg=[]; M={}
for k in ids:
    D=end[k]-beg[k]
    if k=='score': ds=[a-.15-beg[k],end[k]-(a-.15)]
    elif k=='pitch':
        p1=[w['s'] for w in W[k] if re.sub(r'\W','',w['w']).lower() in('one','12','twelve')]; ea=at('pitch','each')-.12
        ds=[p1[1]-.1-beg[k],p1[2]-p1[1],ea-p1[2]+.1,(end[k]-ea)/2,(end[k]-ea)/2]; print('pitch',[round(d,2) for d in ds])
    elif k=='open': ds=[cutmike,D-cutmike]
    else:
        tot=sum(q-p for p,q in CL[k]); ds=[(q-p)*D/tot for p,q in CL[k]]
    t=beg[k]; M[k]=[]
    for (p,q),d in zip(CL[k],ds):
        t2=round((t+d)*30)/30; seg.append((p,q,round((t2-t)*30))); M[k].append((p,q,t,t2)); 
        if not .8<(q-p)/(t2-t)<1.25: print('speed',k,round((q-p)/(t2-t),2))
        t=t2
def T(k,s):
    for p,q,t,u in M[k]:
        if s<=q: return round(t+max(0,s-p)*(u-t)/(q-p),3)
    return end[k]
if '--base' in sys.argv:
    def job(i):
        p,q,n=seg[i]; sp=(q-p)/(n/30)
        subprocess.run(['ffmpeg','-v','error','-y','-ss',str(p),'-t',str(q-p+.2),'-i','take1.mkv','-vf',f'setpts=(PTS-STARTPTS)/{sp},fps=30,tpad=stop_mode=clone:stop_duration=1,format=yuv420p','-frames:v',str(n),'-c:v','libx264','-preset','veryfast','-crf','12','-g','15',f'vo/s{i}.mp4'],check=True)
    with ThreadPoolExecutor(3) as ex: list(ex.map(job,range(len(seg))))
    open('vo/l.txt','w').write('\n'.join(f"file 's{i}.mp4'" for i in range(len(seg))))
    subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i','vo/l.txt','-c','copy','-movflags','+faststart',P+'a/base.mp4'],check=True)
    subprocess.run(['cp','vo/final.wav',P+'a/voice.wav'],check=True)
# captions: script spelling on the spoken timing
caps=[]
for k in ids:
    ws=[dict(w) for w in W[k]]; toks=script[k].replace('S.A.N.T.A.','Santa').split(); out=[]
    i=0
    for tk in toks:
        n=re.sub(r'\W','',tk).lower(); w=ws[min(i,len(ws)-1)]; sp=re.sub(r'\W','',w['w']).lower()
        e=w['e']
        if n=='fivepacks' and sp=='five': i+=1; e=ws[i]['e']
        if n=='errr' : i+=1; e=ws[i]['e']
        out.append((tk,w['s'],e)); i+=1
    if i!=len(ws): print('CAPTION COUNT',k,i,len(ws))
    ph=[];cur=[]
    for o in out:
        cur.append(o); L=sum(len(c[0])+1 for c in cur)
        if (re.search(r'[.?!]$',o[0]) and not o[0].endswith('..')) or o[0].endswith('...') or (o[0].endswith(',') and L>16): ph.append(cur);cur=[]
    if cur: ph.append(cur)
    for p in ph:
        L=len(' '.join(c[0] for c in p)); parts=[p]
        if L>54:
            best=min(range(2,len(p)-1),key=lambda j:abs(len(' '.join(c[0] for c in p[:j]))-L/2)-(12 if p[j-1][0][-1]==',' else 0)+(20 if p[j-1][0].lower() in('the','a','an','has','in','of','twelve','and','was','is','one') else 0)); parts=[p[:best],p[best:]]
        for q in parts: caps.append([k,q[0][1]-.06,q[-1][2]+.12,' '.join(c[0] for c in q)])
for a_,b_ in zip(caps,caps[1:]):
    if b_[1]-a_[2]<.5: a_[2]=b_[1]
caps=[c for c in caps if not(c[0]=='outro' and c[1]<at('outro','you')-.2)]
# --- composition
DOORS=dict(re.findall(r'round: (\d+),\s+door: "([^"]+)"',open(R+'src/ui/lessons.ts').read()))
API={1:('Frank N. Checkpoint','DURABLE STEPS','step.run()'),2:('Cole Hardstop','FAIL FAST','NonRetriableError'),3:('Don Delegato','INVOKE','step.invoke()'),4:('Flurry the Listener','WAIT FOR EVENT','step.waitForEvent()'),5:('Snooze Bruise','SLEEP + CANCEL','step.sleepUntil()\n+ cancelOn'),6:('Mutex Twins','CONCUR-RENCY KEYS','concurrency:\n{ key, limit }'),7:('Turbo Dasher','THROTTLING','throttle:\n{ limit, period }'),8:('Mash Kraken','DEBOUNCE','debounce:\n{ key, period }'),9:('Copycat Carl','FAN-OUT','step.sendEvent()'),10:('King Queue','PRIORITY','priority: { run }'),11:('Batch Cassidy','BATCHING','batchEvents:\n{ maxSize, timeout }'),12:('S.A.N.T.A.','AGENT EVALS','group.experiment()\n+ step.score()')}
els=[];js=[]
FULL=(0,0,1920,1080);WIN=(30,30,1450,853)
def cam(k,x,y,w,win): 
    s=win[2]/w; return f'{{x:{-x*s:.2f},y:{-y*s:.2f},scale:{s:.5f}}}'
def setcam(t,c,win): js.append(f'tl.set("#cam",{cam(0,*c,win)},{t:.3f});')
def tocam(t,c,win,d=.55,ease='power3.inOut'): js.append(f'tl.to("#cam",{{...{cam(0,*c,win)},duration:{d:.3f},ease:"{ease}"}},{t:.3f});')
def win(t,w): js.append(f'tl.set("#win",{{left:{w[0]},top:{w[1]},width:{w[2]},height:{w[3]}}},{t:.3f});')
n=0
def hl(t1,t2,x,y,w,h,parent=True):
    global n; n+=1
    els.append(('cam',f'<div class="hl{" lo" if w in (118,136) else ""}" id="h{n}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px"></div>'))
    js.append(f'tl.set("#h{n}",{{autoAlpha:1}},{t1:.3f});tl.from("#h{n}",{{scale:1.4,duration:.22,ease:"back.out(2)"}},{t1:.3f});tl.set("#h{n}",{{autoAlpha:0}},{t2:.3f});')
D=(6,84,868);A=(4,164,740);A7=(4,164,740);C=(130,164,740)
b=beg
# open
setcam(0,(0,0,1280),FULL); tocam(.05,(90,30,1100),FULL,cutmike-.1,'sine.inOut')
setcam(cutmike,(6,96,860),FULL); tocam(cutmike+.5,(60,150,520),FULL,1.0)
tm=at('open','mike'); els.append(('fx','<div id="mike"><b>MIKE RETRY</b><span>our protagonist</span></div>')); 
js.append(f'tl.set("#mike",{{autoAlpha:1}},{tm-.1:.3f});tl.from("#mike",{{x:80,scale:.7,duration:.3,ease:"back.out(2)"}},{tm-.1:.3f});tl.set("#mike",{{autoAlpha:0}},{b["pitch"]:.3f});')
tocam(at('open','12')-.2 if any(w['w']=='12' for w in W['open']) else at('open','twelve')-.2,(6,96,860),FULL,.7)
js.append(f'tl.to("#mike",{{autoAlpha:0,duration:.2}},{at("open","through"):.3f});')
# pitch
setcam(b['pitch'],(6,96,860),FULL)
for i,(p,q,t,u) in enumerate(M['pitch']): setcam(t,(6,96,860),FULL); tocam(t+.01,(46,100,780),FULL,u-t-.02,'none')
js.append('')
for i,(lab,word,idx) in enumerate((('1 PUNCH','punch',0),('1 WORKFLOW','one',1),('12 OPPONENTS','12',0))):
    try: t=at('pitch',word,idx)
    except IndexError: t=at('pitch','twelve')
    els.append(('fx',f'<div class="count" id="c{i}" style="left:{90+i*600}px">{lab}</div>'))
    js.append(f'tl.set("#c{i}",{{autoAlpha:1}},{t-.05:.3f});tl.from("#c{i}",{{y:40,scale:1.4,duration:.25,ease:"back.out(2)"}},{t-.05:.3f});tl.set("#c{i}",{{autoAlpha:0}},{M["pitch"][3][2]:.3f});')
win(0,FULL);win(b['r1'],WIN);win(b['hug'],FULL);win(b['score'],WIN)
def rnd(k,moves,hls):
    setcam(b[k],D,WIN)
    for s,c,*r in moves: tocam(T(k,s),c,WIN,*r)
    for s,e,*r in hls: hl(T(k,s),min(T(k,e),end[k]),*r)
ROW1,ROW2=526,556
rnd('r1',[(15.2,A),(18.1,D)],[(15.45,18.15,174,ROW2,162,34),(18.9,20.3,752,460,118,128)])
rnd('r2',[(35.0,A),(38.2,D)],[(35.4,38.4,222,ROW1,148,34)])
rnd('r3',[(50.9,A7),(56.8,D)],[(54.7,55.7,174,ROW2,318,34),(55.8,56.7,584,ROW2,80,34),(57.4,58.7,752,460,118,128)])
rnd('r4',[(72.6,A),(74.8,D)],[(75.7,77.2,734,460,136,128)])
rnd('r5',[(86.7,C),(90.2,D)],[(87.2,90.2,752,460,118,128),(91.2,93.0,174,538,166,34)])
rnd('r6',[(104.5,A),(108.8,D)],[(105.0,108.9,174,ROW2,52,34)])
rnd('r7',[(120.8,(4,164,740))],[(124.2,127.5,174,ROW2,455,34)])
rnd('r8',[(139.6,A),(145.0,D)],[(143.85,145.1,174,ROW2,120,34)])
rnd('r9',[(158.4,A),(163.1,D)],[(158.65,159.6,346,ROW2,88,34),(161.5,163.2,346,ROW2,112,34)])
rnd('r10',[(181.5,(4,164,740))],[(181.65,182.55,549,ROW1,78,34),(184.6,187.5,270,ROW1,78,34)])
rnd('r11',[(199.1,A),(206.3,D)],[(205.1,206.35,174,ROW2,178,34)])
rnd('r12',[(221.7,A),(223.8,(330,96,440),1.9,'sine.inOut')],[(222.0,223.7,174,ROW1,102,34)])
setcam(b['hug'],(6,96,860),FULL); tocam(b['hug']+.2,(46,92,620),FULL,.9); tocam(b["hug"]+1.15,(44,96,590),FULL,end['hug']-b['hug']-1.2,'sine.inOut')
setcam(b['score'],(6,206,868),WIN); hl(at('score','answer')-.3,M['score'][0][3],14,608,858,90); setcam(M['score'][1][2],(6,10,868),WIN)
# side panel
def side(i,k,big,top,name,prim,api,door):
    size=38 if max(len(x) for x in prim.replace('-','- ').split())<=9 else 34
    if prim.startswith('CONCUR'): prim='CONCURRENCY KEYS';size=27
    pips=''.join(f'<i class="{"on" if j<i else "now" if j==i else ""}"></i>' for j in range(1,13))
    els.append(('body',f'<div class="side" id="s{i}"><div class="rd">{top}</div><div class="num">{big}</div><div class="nm">{name}</div><hr><div class="pr" style="font-size:{size}px">{prim}</div><div class="api">{html.escape(api)}</div><div class="door">{html.escape(door)}</div><div class="pips">{pips}</div></div>'))
    js.append(f'tl.set("#s{i}",{{autoAlpha:1}},{b[k]:.3f});tl.from("#s{i} .num",{{scale:1.8,duration:.28,ease:"back.out(2)"}},{b[k]+.05:.3f});tl.from("#s{i} .pr,#s{i} .api,#s{i} .door",{{x:50,opacity:0,duration:.3,stagger:.08,ease:"power3.out"}},{b[k]+.12:.3f});tl.set("#s{i}",{{autoAlpha:0}},{end[k]:.3f});')
for i in range(1,13): side(i,f'r{i}',str(i),'ROUND',*API[i],'“'+DOORS[str(i)]+'”')
side(13,'score','12','OF 12','primitives observed','THE RECEIPT','step.score()','Open “Proof” on any row for its run IDs.')
# wipes
for i,k in enumerate(ids[1:]):
    t=b[k]; els.append(('fx',f'<div class="wipe" id="w{i}"></div>'))
    js.append(f'tl.set("#w{i}",{{autoAlpha:1}},{t-.17:.3f});tl.fromTo("#w{i}",{{x:-2900}},{{x:2300,duration:.36,ease:"none"}},{t-.17:.3f});tl.set("#w{i}",{{autoAlpha:0}},{t+.2:.3f});')
# captions
for i,(k,s,e,tx) in enumerate(caps):
    els.append(('fx',f'<div class="cap" id="k{i}"><span>{html.escape(tx)}</span></div>')); js.append(f'tl.set("#k{i}",{{autoAlpha:1}},{max(0,s):.3f});tl.set("#k{i}",{{autoAlpha:0}},{e:.3f});')
# end card
o=b['outro']; go=at('outro','go'); er=at('outro','or') if any(re.sub(r'\W','',w['w'])=='or' for w in W['outro']) else go+1.4; gv=at('outro','give'); hg=at('outro','hug')
js.append(f'''tl.set("#end",{{autoAlpha:1}},{o:.3f});tl.from("#logo",{{scale:1.25,opacity:0,duration:.35,ease:"back.out(1.6)"}},{o+.12:.3f});
tl.from("#cta",{{y:40,opacity:0,duration:.25,ease:"power3.out"}},{go-.08:.3f});
tl.from("#strike",{{scaleX:0,duration:.45,ease:"power2.inOut"}},{er:.3f});tl.to("#cta .x",{{opacity:.45,duration:.3}},{er+.2:.3f});
tl.fromTo("#hand",{{clipPath:"inset(-20% 100% -20% 0%)"}},{{clipPath:"inset(-20% 0% -20% 0%)",duration:{max(.5,hg-gv+.35):.3f},ease:"none"}},{gv-.12:.3f});
tl.set("#before",{{autoAlpha:0}},{hg:.3f});tl.set("#after",{{autoAlpha:1}},{hg:.3f});tl.from("#after",{{scale:.8,duration:.35,ease:"back.out(2.5)",transformOrigin:"50% 100%"}},{hg:.3f});
tl.from("#url",{{y:30,opacity:0,duration:.3}},{hg+.35:.3f});tl.from("#dis",{{opacity:0,duration:.3}},{hg+.6:.3f});
tl.to("#before .mk",{{x:26,duration:.09,yoyo:true,repeat:1}},{go+.55:.3f});''')
hearts='';import random;rg=random.Random(7)
for i in range(9):
    x=rg.randint(-230,230);hearts+=f'<div class="heart" id="e{i}" style="left:{960+x-20}px;top:{rg.randint(560,700)}px">♥</div>'
    js.append(f'tl.fromTo("#e{i}",{{autoAlpha:1,y:0}},{{y:-{rg.randint(150,300)},duration:{rg.uniform(1.6,2.6):.2f},ease:"sine.out",immediateRender:false}},{hg+.1+i*.16:.3f});tl.to("#e{i}",{{autoAlpha:0,duration:.3}},{hg+1.7+i*.16:.3f});')
snow=''
for i in range(70):
    z=rg.choice((4,6,8));snow+=f'<div class="sn" id="n{i}" style="left:{rg.randint(0,1915)}px;top:-10px;width:{z}px;height:{z}px"></div>'
    v=rg.uniform(1100,1600);d=TOT-o;y0=rg.randint(0,1080);js.append(f'tl.fromTo("#n{i}",{{y:{y0-1080}}},{{y:{y0+z*8*d:.0f},x:{rg.randint(-60,60)},duration:{d:.3f},ease:"none"}},{o:.3f});')
g=lambda p:'\n'.join(e for q,e in els if q==p)
F=lambda n,f:f"@font-face{{font-family:'{n}';src:url(a/{f}-normal.woff2) format('woff2')}}"
doc=f'''<!DOCTYPE html><html><head><meta charset="utf-8"><title>Season's Beatings</title><script src="a/gsap.min.js"></script><style>
{F('PS','press-start-2p-latin-400')}{F('J20','jersey-20-latin-400')}{F('PM','ibm-plex-mono-latin-500')}{F('MK','permanent-marker-latin-400')}
*{{box-sizing:border-box;margin:0}}body{{background:#0b0e1f;width:1920px;height:1080px;overflow:hidden}}
#root{{position:relative;width:1920px;height:1080px;overflow:hidden;background:#0d1322;color:#f5e6cb;font-family:J20;font-synthesis:none}}
#win{{position:absolute;overflow:hidden;background:#0b0e1f}}#wb{{position:absolute;left:24px;top:24px;width:1462px;height:865px;border:6px solid #4b627d}}
#cam{{position:absolute;left:0;top:0;width:1280px;height:720px;transform-origin:0 0}}#cam video{{position:absolute;left:0;top:0;width:1280px;height:720px}}
.hl{{position:absolute;visibility:hidden;border:3px solid #f5c66a;box-shadow:0 0 0 2px #0b0e1f,0 0 0 1600px rgba(5,8,20,.34);z-index:3}}.lo{{box-shadow:0 0 0 2px #0b0e1f,0 0 0 1600px rgba(5,8,20,.12)}}
.side{{position:absolute;visibility:hidden;left:1514px;top:24px;width:382px;height:865px;background:#1b273b;border:6px solid #4b627d;padding:30px 26px}}
.rd{{font:22px PS;color:#65dde5}}.num{{font:120px/1.15 PS;color:#f5c66a;text-shadow:7px 7px 0 #b93646;margin:22px 0 14px;transform-origin:0 50%;letter-spacing:-8px}}
.nm{{font-size:42px;line-height:1}}.side hr{{border:0;height:6px;background:#b93646;margin:24px 0}}.pr{{font-family:PS;line-height:1.35;color:#fff;letter-spacing:-3px}}
.api{{font:500 23px/1.35 PM;color:#65dde5;background:#0b0e1f;padding:12px 14px;margin-top:20px;white-space:pre-wrap}}.door{{font-size:33px;line-height:1.08;color:#dceaf2;margin-top:24px}}
.pips{{position:absolute;left:26px;bottom:28px;display:flex;gap:7px}}.pips i{{width:20px;height:20px;background:#3a4d68}}.pips .on{{background:#3a9a7c}}.pips .now{{background:#f5c66a}}
.cap{{position:absolute;visibility:hidden;left:60px;width:1800px;top:926px;height:120px;text-align:center;z-index:6;display:flex;align-items:center;justify-content:center}}.cap span{{font-size:66px;line-height:1;color:#fff;background:rgba(11,14,31,.86);padding:12px 30px 16px}}
.wipe{{position:absolute;visibility:hidden;left:0;top:-60px;width:2500px;height:1200px;z-index:8;transform:skewX(-14deg);background:linear-gradient(90deg,#f5c66a 0 4%,#b93646 4% 96%,#f5c66a 96%)}}
.count{{position:absolute;visibility:hidden;top:786px;width:560px;text-align:center;font:38px PS;letter-spacing:-2px;color:#f5c66a;text-shadow:5px 5px 0 #b93646;background:#0b0e1f;border:5px solid #f5c66a;padding:22px 0;z-index:5}}
#mike{{position:absolute;visibility:hidden;left:1130px;top:300px;background:#0b0e1f;border:6px solid #f5c66a;padding:24px 34px;z-index:5}}#mike b{{display:block;font:46px PS;color:#f5c66a;letter-spacing:-2px}}#mike span{{font-size:48px}}
#end{{position:absolute;inset:0;visibility:hidden;z-index:4;background:#0b0e1f;overflow:hidden}}.px{{position:absolute;image-rendering:pixelated}}
#shade{{position:absolute;inset:0;background:linear-gradient(rgba(11,14,31,.9) 0 42%,rgba(11,14,31,.35) 62%,rgba(11,14,31,.75) 88%)}}
#logo{{position:absolute;top:62px;width:1920px;text-align:center;font:92px PS;color:#f5c66a;text-shadow:8px 8px 0 #b93646;letter-spacing:-4px}}
#cta{{position:absolute;top:246px;left:0;width:1920px;text-align:center;font:58px PS;color:#fff;letter-spacing:-3px;white-space:nowrap}}.x{{position:relative;display:inline-block}}
#stw{{position:absolute;left:0;top:246px;width:1920px;text-align:center;font:58px PS;letter-spacing:-3px;white-space:nowrap}}#stw .g{{visibility:hidden}}#stw .r{{position:relative;display:inline-block}}#stw .r em{{visibility:hidden;font-style:normal}}
#strike{{position:absolute;left:-14px;right:-14px;top:22px;height:13px;background:#f16b85;transform:rotate(-1.6deg);transform-origin:0 50%}}
#hand{{position:absolute;left:860px;top:322px;width:640px;font:104px/1.2 MK;color:#a9ed72;transform:rotate(-4deg);padding-left:16px}}
#url{{position:absolute;left:0;width:1920px;top:838px;text-align:center}}#url span{{display:inline-block;font:36px PS;letter-spacing:-2px;background:#b93646;border:5px solid #f5c66a;padding:20px 28px;color:#fff}}
#dis{{position:absolute;left:0;width:1920px;top:1040px;text-align:center;font:500 20px PM;color:#a9bccf}}
.heart{{position:absolute;visibility:hidden;font-size:54px;color:#f16b85}}.sn{{position:absolute;background:#dceaf2;opacity:.6}}#after{{visibility:hidden}}
</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="{TOT:.3f}" data-width="1920" data-height="1080" data-fps="30">
<div id="wb"></div>{g('body')}<div id="win"><div id="cam"><video id="v" class="clip" data-start="0" data-duration="{TOT:.3f}" data-track-index="0" src="a/base.mp4" muted playsinline></video>{g('cam')}</div></div>
<div id="end"><img class="px" src="a/santa-back.png" style="left:-1200px;top:-72px;width:4320px;height:1152px"><img class="px" src="a/santa-ring.png" style="left:-1200px;top:-72px;width:4320px;height:1152px"><div id="shade"></div>{snow}
<div id="before"><img class="px mk" src="a/mike-idle.png" style="left:620px;top:452px;width:384px;height:384px"><img class="px" src="a/santa.png" style="left:900px;top:404px;width:384px;height:384px"></div>
<img id="after" class="px" src="a/hug.png" style="left:736px;top:376px;width:448px;height:448px">{hearts}
<div id="logo">SEASON'S BEATINGS</div><div id="cta">GO <span class="x">THROW THE PUNCH.</span></div><div id="stw"><span class="g">GO </span><span class="r"><em>THROW THE PUNCH.</em><div id="strike"></div></span></div><div id="hand">give a hug.</div>
<div id="url"><span>seasons-beatings-eta.vercel.app</span></div><div id="dis">Independent hackathon entry, not an official Inngest product</div></div>
{g('fx')}<audio id="vo" data-start="0" data-duration="{TOT:.3f}" data-track-index="1" data-volume="1" src="a/voice.wav"></audio>
<script>window.__timelines=window.__timelines||{{}};const tl=gsap.timeline({{paused:true}});
{chr(10).join(js)}
window.__timelines["main"]=tl;</script></div></body></html>'''
open(P+'index.html','w').write(doc)
print(TOT,len(caps),{k:round(v,2) for k,v in beg.items()}); print('\n'.join(f'{c[1]:.2f} {c[3]}' for c in caps))
