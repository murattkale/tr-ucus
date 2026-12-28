#!/usr/bin/env python3
"""Görüntü dokularını üretir: python3 wasm/gen_tex.py <önbellek klasörü> public/tex
Fotoğraf kaynakları Poly Haven (CC0). Cephe ve ağaç görselleri burada çizilir."""
import sys,os,math,random,urllib.request
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
SRC,OUT=sys.argv[1],sys.argv[2]; os.makedirs(SRC,exist_ok=True); os.makedirs(OUT,exist_ok=True); random.seed(7); np.random.seed(7)
def ph(n,size=1024):
    f=os.path.join(SRC,n+'.jpg')
    if not os.path.exists(f):
        q=urllib.request.Request(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{n}/{n}_diff_1k.jpg',headers={'User-Agent':'texture-builder'}); open(f,'wb').write(urllib.request.urlopen(q,timeout=60).read())
    return Image.open(f).convert('RGB').resize((size,size),Image.LANCZOS)
def blurwrap(a,r):   # döşenebilir bulanıklık
    n=a.shape[0]; k=np.exp(-.5*(np.fft.fftfreq(n)[:,None]**2+np.fft.fftfreq(a.shape[1])[None,:]**2)*(2*math.pi*r)**2); return np.real(np.fft.ifft2(np.fft.fft2(a)*k))
def lum(n,size,std,hp):
    a=np.asarray(ph(n,size)).astype(float)@[.3,.59,.11]; a=a-blurwrap(a,hp); a=a/a.std()*std; return np.clip(128+a-a.mean(),0,255)
def save(a,n,q=88): (a if isinstance(a,Image.Image) else Image.fromarray(np.uint8(np.clip(a,0,255)))).save(os.path.join(OUT,n),quality=q,subsampling=0,optimize=True)
def zemin():
    save(np.dstack([lum('leafy_grass',1024,40,60),lum('brown_mud_dry',1024,38,60),lum('asphalt_04',1024,26,40)]),'ince.jpg',84)
    save(np.dstack([lum('aerial_grass_rock',1024,40,140),lum('aerial_ground_rock',1024,38,140),lum('aerial_asphalt_01',1024,34,140)]),'genis.jpg',84)
    save(ph('clay_roof_tiles_02',1024).resize((512,512),Image.LANCZOS),'kiremit.jpg'); save(ph('large_sandstone_blocks_01',1024).resize((512,512),Image.LANCZOS),'tas.jpg')
# ---- cephe atlası: 4x4 hücre, hücre 4 açıklık x 4 kat ----
CELL=512; S=2; B=CELL*S//4                     # bir açıklık/kat pikseli (çizim ölçeğinde)
class Cep:
    def __init__(s): s.c=Image.new('RGB',(CELL*S,)*2,(236,236,236)); s.m=Image.new('L',(CELL*S,)*2,255); s.d=ImageDraw.Draw(s.c); s.k=ImageDraw.Draw(s.m)
    def r(s,x,y,w,h,c,m=128):                  # x,y: açıklık içi 0..1 (y alttan), piksel tamsayı
        q=[x*B,CELL*S-(y+h)*B,(x+w)*B-1,CELL*S-y*B-1]; s.d.rectangle(q,fill=tuple(int(v) for v in c)); s.k.rectangle(q,fill=m)
    def wall(s,x,y,w,h,g): s.r(x,y,w,h,(g,g,g),255)
    def shade(s,x,y,w,h,g):                    # yarı saydam gölge
        q=[int(x*B),int(CELL*S-(y+h)*B),int((x+w)*B),int(CELL*S-y*B)]; z=s.c.crop(q); s.c.paste(Image.blend(z,Image.new('RGB',z.size,(0,0,0)),g),q[:2])
    def glass(s,x,y,w,h):
        t=random.random(); a=(34,44,54) if t<.55 else (62,72,80); n=12
        for i in range(n): f=i/n; s.r(x,y+h*f,w,h/n+.004,[v*(.75+.7*f) for v in a],0)
        if random.random()<.55:                # tül/perde
            u=random.choice([(214,208,196),(190,182,168),(226,224,218),(170,150,130)]); ww=w*random.uniform(.25,.95); s.r(x,y+h*.04,ww,h*.92,[v*.62 for v in u],40)
            for i in range(int(ww*40)): s.shade(x+i/40,y+h*.04,.008,h*.92,.18)
        if random.random()<.2: s.r(x,y+h*random.uniform(.4,.8),w,h*.2,(196,190,176),90)
    def win(s,x,y,w,h,fr=(238,238,234),sash=2,sill=True,t=.018,surround=0):
        if surround: s.wall(x-surround,y-surround,w+2*surround,h+2.2*surround,252)
        s.shade(x-.012,y-.05,w+.024,.05,.22); s.r(x,y,w,h,fr)
        pw=(w-t*(sash+1))/sash
        for i in range(sash): s.glass(x+t+i*(pw+t),y+t,pw,h-2*t)
        s.shade(x,y+h-.035,w,.035,.55); s.shade(x,y,.014,h,.3)
        if sill: s.wall(x-.03,y-.035,w+.06,.035,250)
    def ac(s,x,y): s.shade(x,y-.05,.22,.05,.35); s.r(x,y,.22,.15,(222,222,216)); s.r(x+.02,y+.02,.12,.11,(120,122,122)); s.shade(x+.05,y+.045,.06,.06,.4)
    def rail(s,x,y,w,h,c=(58,58,60),gap=.035):
        s.r(x,y+h-.02,w,.02,c)
        for i in range(int(w/gap)+1): s.r(min(x+i*gap,x+w-.008),y,.008,h,c)
    def balcony(s,b,f,w=.86,solid=None):
        x=b+(1-w)/2; s.shade(x,f+.02,w,.88,.38); s.r(x+.08,f+.06,.34,.76,(236,236,232)); s.glass(x+.1,f+.08,.3,.72); s.r(x+.47,f+.30,.3,.5,(236,236,232)); s.glass(x+.49,f+.32,.26,.46)
        s.shade(x,f+.80,w,.1,.35)
        if random.random()<.35:
            for i in range(5): s.r(x+.1+i*.12,f+.40+random.uniform(-.02,.02),.09,.20,random.choice([(200,60,50),(60,90,150),(235,235,230),(90,140,110),(230,190,90)]))
        s.wall(x-.02,f-.02,w+.04,.07,226); s.shade(x-.02,f-.08,w+.04,.06,.42)
        if solid: s.wall(x-.02,f+.05,w+.04,.27,solid); s.shade(x-.02,f+.30,w+.04,.02,.2)
        else: s.rail(x-.01,f+.05,w+.02,.28)
def cephe(t):
    s=Cep(); R=random.random
    for f in range(4):
        for b in range(4):
            if t==0:
                s.wall(b,f,1,.035,214); s.win(b+.2,f+.26,.60,.50)
                if R()<.35: s.ac(b+.4,f+.05)
            elif t==1:
                if b%2==0: s.balcony(b,f)
                else:
                    s.win(b+.22,f+.27,.56,.48)
                    if R()<.3: s.ac(b+.3,f+.05)
            elif t==2:
                s.wall(b,f,1,.24,206); s.wall(b,f+.24,1,.02,190); s.win(b+.08,f+.30,.84,.46,(200,196,186),3)
                for i in range(12): s.shade(b+i/12,f,.004,.24,.12)
            elif t==3:
                s.wall(b,f+.0,1,.04,250); s.win(b+.28,f+.08,.44,.74,(242,242,238),2,False,surround=.03)
                q=random.choice([(84,104,96),(104,84,66),(96,104,116)])
                for x in(.13,.75): 
                    s.r(b+x,f+.08,.12,.74,q)
                    for i in range(18): s.shade(b+x+.01,f+.10+i*.04,.10,.012,.35)
                s.rail(b+.24,f+.06,.52,.24,(40,40,42))
            elif t==4:
                s.wall(b,f,.5,.99,232); s.wall(b+.5,f,.5,.99,216); s.win(b+.10,f+.12,.80,.68,(64,66,70),2,False); s.wall(b,f-.005,1,.012,170); s.wall(b+.497,f,.006,1,180)
            elif t==5:  # Pera/Galata taş bina
                s.wall(b-.03,f,.08,1,250); s.wall(b+.95,f,.05,1,250); s.shade(b+.05,f,.012,1,.25)
                s.win(b+.29,f+.18,.42,.60,(120,96,74) if t else 0,2,True,surround=.05); s.wall(b+.21,f+.83,.58,.045,255); s.shade(b+.21,f+.80,.58,.03,.4); s.wall(b+.45,f+.80,.10,.10,255)
                s.wall(b,f-.01,1,.06,252); s.shade(b,f-.035,1,.028,.38); s.shade(b,f+.05,1,.012,.2)
                for i in range(3): s.shade(b+.05,f+.08+i*.045,.9,.006,.14)
            elif t==6:  # ahşap ev
                for i in range(22): s.wall(b,f+i/22,1,1/22,228+int(R()*16)); s.shade(b,f+i/22,1,.010,.34)
                for x in(.10,.56): s.win(b+x,f+.16,.32,.66,(246,244,238),1,True,.03,.035); s.r(b+x+.03,f+.48,.26,.022,(246,244,238))
                s.wall(b,f-.01,1,.05,255); s.wall(b-.02,f,.045,1,252)
            elif t==7:  # toplu konut
                s.wall(b,f,1,.02,196); s.wall(b+.0,f,.14,1,196) if b%2==0 else None
                if b in(1,2): s.balcony(b,f,.8,226)
                else: s.win(b+.27,f+.30,.46,.42)
            elif t==8:  # şerit pencereli ofis
                s.wall(b,f,1,.36,222); s.r(b,f+.36,1,.50,(70,72,76))
                for i in range(3): s.glass(b+.012+i*.33,f+.38,.31,.46)
                s.shade(b,f+.82,1,.04,.45); s.wall(b,f+.355,1,.02,246)
            elif t in(9,10):  # cam giydirme
                k=(150,156,160) if t==9 else (58,62,68); s.r(b,f,1,1,k)
                for i in range(2):
                    for j,(y,h) in enumerate(((.02,.24),(.28,.70))):
                        g=R(); a=((70,98,116) if t==9 else (36,48,62)); n=8
                        for q in range(n): s.r(b+.012+i*.5,f+y+h*q/n,.476,h/n+.003,[v*(.8+.35*g)*(1 if j else .75)*(.9+.25*q/n) for v in a],0 if j else 60)
            elif t==11: # sanayi
                for i in range(20): s.wall(b+i/20,f,.026,1,240); s.wall(b+i/20+.026,f,.024,1,214)
                if f in(1,3): s.r(b+.02,f+.55,.96,.26,(80,84,88)); [s.glass(b+.03+i*.24,f+.57,.22,.22) for i in range(4)]
            elif t==12: # kamu binası, taş kaplama
                for i in range(4):
                    s.wall(b,f+i*.25,1,.245,234+int(R()*14)); s.shade(b,f+i*.25,1,.007,.25); s.shade(b+(.5 if i%2 else 0),f+i*.25,.006,.25,.25)
                s.win(b+.24,f+.18,.52,.62,(96,84,72),2,True,surround=.035)
            elif t==13: # otel
                s.wall(b,f,1,.05,250); s.wall(b,f,.05,1,250); s.shade(b+.05,f+.05,.95,.95,.10); s.win(b+.13,f+.07,.80,.78,(70,68,66),2,False); s.shade(b+.05,f+.90,.95,.10,.3); s.rail(b+.06,f+.06,.92,.24,(150,154,158),.12); 
            elif t==14: # dükkân katı
                col=random.choice([(168,34,30),(24,70,130),(20,104,70),(214,150,24),(46,46,50),(120,40,96),(232,232,226),(200,84,24)])
                s.r(b,f,1,1,(120,116,110)); s.r(b+.04,f+.02,.92,.62,(56,56,60)); s.glass(b+.06,f+.10,.54,.52); s.glass(b+.64,f+.04,.29,.58)
                for i in range(9): s.r(b+.08+R()*.46,f+.12+R()*.18,.05,.03+R()*.12,random.choice([(210,180,140),(190,70,60),(230,220,200),(90,130,160),(220,190,60)]),90)
                s.r(b+.02,f+.68,.96,.22,col); w=.86; x=b+.10
                while x<b+w: h=random.uniform(.03,.06); s.r(x,f+.75,h,.08,(246,244,236) if sum(col)<520 else (40,40,46)); x+=h+.016
                if R()<.5:
                    for i in range(10): s.r(b+.02+i*.096,f+.58,.096,.12,col if i%2 else (240,238,230))
                    s.shade(b+.02,f+.52,.96,.06,.5)
                s.wall(b,f+.92,1,.08,240)
            else:       # konut girişi ve garaj
                s.wall(b,f,1,.30,196)
                if (b+f)%4==1: s.r(b+.25,f+.0,.5,.80,(74,60,50)); s.glass(b+.29,f+.06,.19,.68); s.glass(b+.52,f+.06,.19,.68); s.wall(b+.18,f+.82,.64,.07,250); s.shade(b+.18,f+.76,.64,.06,.4)
                elif (b+f)%4==3:
                    s.r(b+.08,f,.84,.76,(150,152,154)); [s.shade(b+.08,f+i*.08,.84,.012,.3) for i in range(9)]
                else: s.win(b+.24,f+.36,.52,.42); [s.r(b+.24+i*.058,f+.36,.010,.42,(60,60,62)) for i in range(10)]
                s.wall(b,f+.95,1,.05,244)
    # akıntı lekeleri ve sıva dokusu
    a=np.asarray(s.c).astype(float); n=a.shape[0]; g=np.random.rand(n,n); streak=blurwrap(np.repeat(np.random.rand(1,n),n,0)*.0+g,1)*0
    z=np.random.rand(n//8,n); z=np.repeat(z,8,0); z=blurwrap(z,3); z=(z-z.mean())/z.std(); y=np.random.rand(n,n); y=blurwrap(y,18); y=(y-y.mean())/y.std(); fine=(g-.5)
    amp=0.35 if t in(9,10,8) else 1; a=a*(1+(z*.012+y*.022+fine*.05)*amp)[...,None]
    return Image.fromarray(np.uint8(np.clip(a,0,255))).resize((CELL,)*2,Image.LANCZOS),s.m.resize((CELL,)*2,Image.LANCZOS)
def cepheler():
    A=Image.new('RGB',(2048,2048)); M=Image.new('L',(2048,2048))
    for t in range(16): c,m=cephe(t); p=(t%4*CELL,t//4*CELL); A.paste(c,p); M.paste(m,p)
    save(A,'cephe.jpg',86); M.save(os.path.join(OUT,'maske.jpg'),quality=84,optimize=True)
# ---- ağaç görselleri: 4 tür yan yana, RGB + saydamlık ayrı ----
def agac(t,W=512):
    rng=np.random.default_rng(20+t); im=Image.new('RGBA',(W,W),(0,0,0,0)); d=ImageDraw.Draw(im); L=[]
    base=[(70,84,42),(42,58,36),(54,74,40),(92,98,66)][t]
    d.polygon([(W*.47,W),(W*.53,W),(W*.515,W*.5),(W*.485,W*.5)],fill=(78,64,50,255))
    for i in range(9 if t!=1 else 0):
        a=rng.uniform(-1.1,1.1); l=rng.uniform(.2,.38)*W; y=rng.uniform(.62,.76)*W; d.line([(W*.5,y),(W*.5+math.sin(a)*l,y-math.cos(a)*l)],fill=(70,58,46,255),width=int(rng.uniform(3,8)))
    cl=[]
    for i in range({0:80,1:90,2:60,3:70}[t]):
        if t==1: v=rng.uniform(0,1); x=.5+rng.normal()*.045*(1-v**1.6)*1.5; y=.95-v*.90; r=.030+.060*(1-v)**.6*min(1,v*8+.4)
        elif t==2: a=rng.uniform(0,2*math.pi); q=rng.uniform(0,1)**.5; x=.5+math.cos(a)*q*.40; y=.27+math.sin(a)*q*.13; r=rng.uniform(.035,.08)
        else: a=rng.uniform(0,2*math.pi); q=rng.uniform(0,1)**.5; x=.5+math.cos(a)*q*(.36 if t==0 else .38); y=(.38 if t==0 else .46)+math.sin(a)*q*(.29 if t==0 else .24); r=rng.uniform(.035,.10)
        cl.append((x,y,r))
    cl.sort(key=lambda c:-c[1]) ; n=15000 if t!=1 else 9000
    for j,(x,y,r) in enumerate(cl):                    # kümeler: altı koyu, üstü açık
        m=int(n/len(cl)); a=rng.uniform(0,2*math.pi,m); q=rng.uniform(0,1,m)**.5; X=(x+np.cos(a)*q*r)*W; Y=(y+np.sin(a)*q*r*.85)*W; o=np.argsort(-Y)
        for k in o:
            s=((y*W+r*W-Y[k])/(2*r*W)); h=.50+.55*s+rng.uniform(-.26,.30); g=1.12-(y-.1)*.55; e=rng.uniform(1.5,3.6) if t!=1 else rng.uniform(1.3,2.8); u=rng.uniform(-8,8); w=rng.uniform(0,math.pi); c,z=math.cos(w)*e*1.5,math.sin(w)*e*1.5
            col=tuple(int(np.clip((v+u*(1 if i<2 else .5))*h*g,0,255)) for i,v in enumerate(base)); d.polygon([(X[k]-c,Y[k]-z),(X[k]+z*.5,Y[k]-c*.5),(X[k]+c,Y[k]+z),(X[k]-z*.5,Y[k]+c*.5)],fill=col+(255,))
    return im
def agaclar():
    W=512; A=np.zeros((W,W*4,4),float)
    for t in range(4): A[:,t*W:(t+1)*W]=np.asarray(agac(t,W)).astype(float)
    al=A[...,3]/255; rgb=A[...,:3]*al[...,None]; # saydam yere yaprak rengi yay (kenar halesi olmasın)
    for t in range(4):
        q=slice(t*W,(t+1)*W); w=np.array(Image.fromarray(np.uint8(al[:,q]*255)).filter(ImageFilter.GaussianBlur(14))).astype(float)/255+1e-3; F=np.dstack([np.array(Image.fromarray(np.uint8(rgb[:,q,i])).filter(ImageFilter.GaussianBlur(14))).astype(float)/w for i in range(3)]); a=al[:,q,None]; rgb[:,q]=rgb[:,q]*1+F*(1-a)
    save(rgb,'agac.jpg',88); Image.fromarray(np.uint8(al*255)).save(os.path.join(OUT,'agac_a.jpg'),quality=86)
def boya():   # uçak boyası: 2048², ölçüler inç (gen_model.py UV ile aynı)
    from PIL import ImageFont
    q=2; im=Image.new('RGB',(2048*q,2048*q),(236,236,233)); d=ImageDraw.Draw(im); rng=random.Random(3); F=lambda px:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',int(px*q)); lac=(18,42,96); kir=(186,30,38); cz=(150,152,154)
    def yan(right):
        oy=0 if right else 785; k=2048/300; X=lambda x:(1-(x+50)/300 if right else (x+50)/300)*2048*q; Y=lambda z:((95-z)/115*785+oy)*q
        P=lambda pts,c:d.polygon([(X(a),Y(b)) for a,b in pts],fill=c); Ln=lambda pts,c=cz,w=1.3:d.line([(X(a),Y(b)) for a,b in pts],fill=c,width=int(w*q))
        P([(-50,-20),(250,-20),(250,17),(130,20),(60,14),(-50,16)],lac); P([(-50,17),(60,15.4),(130,21.6),(250,19),(250,21),(130,24),(60,18),(-50,19.4)],kir)   # alt gövde lacivert, kırmızı şerit
        P([(110,47),(150,46.5),(205,49),(262,96),(300,96),(300,30),(215,36),(170,37)],lac); P([(100,46.5),(150,45),(208,48),(258,96),(263,96),(212,46),(152,43),(104,44.4)],kir)
        for x in(-29,-10,14,48.5,82,100,125,150,175,198): Ln([(x,-20),(x,54)])
        for z in(8,26,41): Ln([(-38,z),(210,z-(0 if z<30 else 0))],cz,1)
        for z in(9.5,24.5,42.5):
            for i in range(170): x=-37+i*1.45; d.ellipse([X(x)-1.1*q,Y(z)-1.1*q,X(x)+1.1*q,Y(z)+1.1*q],fill=(176,178,180))
        for x in(-27.5,-8.5,15.5,83.5,101.5,126.5,151.5,176.5):
            for i in range(34): z=4+i*1.4; d.ellipse([X(x)-1.1*q,Y(z)-1.1*q,X(x)+1.1*q,Y(z)+1.1*q],fill=(176,178,180))
        Ln([(18,60),(16,24),(20,9),(46,9),(49,24),(49,60),(18,60)],(70,72,76),2.2); d.rectangle([min(X(41),X(46)),Y(31),max(X(41),X(46)),Y(29.4)],fill=(60,62,66))   # kapı
        for i in range(7): Ln([(-24+i*2.2,30),(-23+i*2.2,36)],(60,62,66),2)   # motor havalandırması
        t='TC-UCS'; f=F(88); w=d.textlength(t,font=f); d.text((X(122)-w/2,Y(41.5)),t,font=f,fill=lac)
        a,b=sorted((X(222),X(242))); d.rectangle([a,Y(76),b,Y(62.6)],fill=(227,10,23)); h=Y(62.6)-Y(76); cx=a+h*.52 if True else 0; cy=(Y(76)+Y(62.6))/2; r=h*.25; d.ellipse([cx-r,cy-r,cx+r,cy+r],fill='white'); d.ellipse([cx-r*.62,cy-r*.8,cx+r*.98,cy+r*.8],fill=(227,10,23))
        sx,sy,sr=cx+h*.36,cy,h*.125; d.polygon([(sx+sr*(1 if i%2==0 else .4)*math.cos(math.pi+i*math.pi/5),sy+sr*(1 if i%2==0 else .4)*math.sin(math.pi+i*math.pi/5)) for i in range(10)],fill='white')
    yan(True); yan(False)
    KX=lambda y:(y+220)/440*2048*q; KY=lambda x:(1570+(x-24)*4.65)*q
    for s in(-1,1):
        for y in [22,46,70,98,124,150,176,203]:
            d.line([(KX(s*y),KY(24)),(KX(s*y),KY(92))],fill=cz,width=int(1.3*q))
            for i in range(46): x=26+i*1.4; d.ellipse([KX(s*(y+1.6))-q,KY(x)-q,KX(s*(y+1.6))+q,KY(x)+q],fill=(172,174,176))
        for x in(34,45,60,72):
            d.line([(KX(s*20),KY(x)),(KX(s*216),KY(x+3))],fill=(186,188,190),width=q)
            for i in range(130): y=22+i*1.48; d.ellipse([KX(s*y)-q,KY(x+1.2+(y-20)*.015)-q,KX(s*y)+q,KY(x+1.2+(y-20)*.015)+q],fill=(178,180,182))
        d.ellipse([KX(s*62)-9*q,KY(48)-9*q,KX(s*62)+9*q,KY(48)+9*q],fill=(150,152,154),outline=(90,92,94),width=2*q); d.rectangle(sorted([KX(s*204),KX(s*220)])[:1]+[KY(20)]+sorted([KX(s*204),KX(s*220)])[1:]+[KY(96)],fill=lac); d.rectangle(sorted([KX(s*200.5),KX(s*204)])[:1]+[KY(20)]+sorted([KX(s*200.5),KX(s*204)])[1:]+[KY(96)],fill=kir)
    t='TC-UCS'; f=F(120); w=d.textlength(t,font=f); L=Image.new('L',(int(w)+8,int(150*q)),0); ImageDraw.Draw(L).text((0,0),t,font=f,fill=255); im.paste(lac,(int(KX(-140)-w/2),int(KY(38))),L)
    d.rectangle([KX(-21),KY(24),KX(21),KY(92)],fill=(228,228,226))
    HX=lambda y:(y+70)*2.63*q; HY=lambda x:(1892+(x-201)*2.6)*q
    for y in(-60,-40,-20,-5,5,20,40,60): d.line([(HX(y),HY(201)),(HX(y),HY(258))],fill=cz,width=q)
    for s in(-1,1): d.rectangle(sorted([HX(s*62),HX(s*70)])[:1]+[HY(200)]+sorted([HX(s*62),HX(s*70)])[1:]+[HY(260)],fill=lac)
    a=np.asarray(im.resize((2048,2048),Image.LANCZOS)).astype(float); y=np.random.rand(2048,2048); m=blurwrap(y,26); m=(m-m.mean())/m.std(); st=blurwrap(y,3); st=(st-st.mean())/st.std(); a*=(1+m*.012+st*.006)[...,None]
    save(a,os.path.join('..','..','wasm','boya.jpg'),90)
W=sys.argv[3:] or ['zemin','cepheler','agaclar','boya']
for f in W: globals()[f]()
