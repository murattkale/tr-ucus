#!/usr/bin/env python3
"""OSM verisinden simge yapıları üretir: python3 -I wasm/gen_landmarks.py cami.json parca.json camiler_iliski.json public/landmarks.json
Girdiler Overpass çıktısı (camiler+minareler, building:part, cami ilişkileri `out geom`). Veri: © OpenStreetMap (ODbL).
Grup: o=[enlem,boylam], x=dışlanan çevreler, p=parçalar. Parça: r (çevre) veya q (daire x,y,r,n) + f=[[ölçek,z,renk],...]; m = minare. Uzunluklar desimetre."""
import json,math,sys,re
C,P,K=(json.load(open(f))['elements'] for f in sys.argv[1:4]); C=K+C
if any('lat' in str(e.get('geometry'))[:9] and 39.8<e['geometry'][0]['lat']<40 for e in C):  # Kocatepe: OSM çıktısında taban izi yok; yön çevresindeki platformdan (20°), ölçüler yayımlanmış değerler
    _a=math.radians(20); C.append(dict(type='way',id=-1,tags=dict(name='Kocatepe Camii'),geometry=[dict(lat=39.91665+(x*math.sin(_a)+y*math.cos(_a))/111190,lon=32.8607+(x*math.cos(_a)-y*math.sin(_a))/85380) for x,y in((-32,-33.5),(32,-33.5),(32,33.5),(-32,33.5))]))
STONE,LEAD,MINAR,PINK,WHITE,RED,GREY=0,1,2,3,4,5,6
num=lambda s,d=None:(lambda m:float(m[0]) if m else d)(re.search(r'\d+(\.\d+)?',str(s or '')))
def geom(e):
    if e.get('geometry'): return e['geometry']
    seg=[[(q['lat'],q['lon']) for q in m['geometry'] if q] for m in e.get('members',[]) if m.get('role') in('outer','outline','') and m.get('geometry')]
    if not seg: return None
    best=[]
    while seg:                                       # parçaları uç uca ekle, en büyük halkayı al
        r=seg.pop(0); go=True
        while go and r[0]!=r[-1]:
            go=False
            for i,t in enumerate(seg):
                if t[0]==r[-1]: r+=t[1:]
                elif t[-1]==r[-1]: r+=t[-2::-1]
                else: continue
                seg.pop(i); go=True; break
        sz=(max(q[0] for q in r)-min(q[0] for q in r))*(max(q[1] for q in r)-min(q[1] for q in r))
        if not best or sz>best[0]: best=(sz,r)
    return [dict(lat=a,lon=b) for a,b in best[1]]
def outline(e):
    g=[(q['lat'],q['lon']) for q in geom(e) or [] if q]; return g[:-1] if len(g)>1 and g[0]==g[-1] else g
def area_c(r):
    a=cx=cy=0
    for (y0,x0),(y1,x1) in zip(r,r[1:]+r[:1]):
        ox,oy=r[0][1],r[0][0]; k=(x0-ox)*(y1-oy)-(x1-ox)*(y0-oy); a+=k; cx+=(x0+x1-2*ox)*k; cy+=(y0+y1-2*oy)*k
    return (r[0][0]+cy/(3*a),r[0][1]+cx/(3*a)) if a else r[0]
def inside(p,r):
    c=False
    for a,b in zip(r,r[-1:]+r[:-1]):
        if (a[0]>p[0])!=(b[0]>p[0]) and p[1]<(b[1]-a[1])*(p[0]-a[0])/(b[0]-a[0])+a[1]: c=not c
    return c
class G:
    def __init__(s,o): s.o=o; s.k=math.cos(math.radians(o[0]))*111320; s.x=[]; s.p=[]
    def xy(s,p): return ((p[1]-s.o[1])*s.k,(p[0]-s.o[0])*111190)
    def ex(s,r): s.x.append([round(v*10) for p in r for v in s.xy(p)])
    def ring(s,r,f): s.p.append(dict(r=[round(v*10) for p in r for v in p],f=[[round(a,3),round(z*10),c] for a,z,c in f]))
    def circ(s,x,y,r,n,f): s.p.append(dict(q=[round(x*10),round(y*10),round(r*10),n],f=[[round(a,3),round(z*10),c] for a,z,c in f]))
    def mina(s,x,y,h,c=MINAR): s.p.append(dict(m=[round(x*10),round(y*10),round(h*10),c]))
    def box(s,cx,cy,w,d,u,z0,z1,c=STONE,roof=LEAD):
        ux,uy=u; pts=[(cx+ux*a*w/2-uy*b*d/2,cy+uy*a*w/2+ux*b*d/2) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))]; s.ring(pts,[[1,z0,c],[1,z1,c],[0,z1+.6,roof]])
    def dome(s,x,y,r,z0,h,n=16,c=LEAD,drum=0,dc=STONE):
        f=[[1,z0,dc],[1,z0+drum,dc]] if drum else []; s.circ(x,y,r,n,f+[[math.cos(t),z0+drum+(h-drum)*math.sin(t),c] for t in [k*math.pi/10 for k in range(6)]])
    def out(s): return dict(o=[round(s.o[0],6),round(s.o[1],6)],x=s.x,p=s.p)
def rect(pts):
    best=None
    for a,b in zip(pts,pts[1:]+pts[:1]):
        l=math.hypot(b[0]-a[0],b[1]-a[1])
        if l<2: continue
        u=((b[0]-a[0])/l,(b[1]-a[1])/l); X=[p[0]*u[0]+p[1]*u[1] for p in pts]; Y=[-p[0]*u[1]+p[1]*u[0] for p in pts]; w,h=max(X)-min(X),max(Y)-min(Y)
        if not best or w*h<best[0]: mx,my=(max(X)+min(X))/2,(max(Y)+min(Y))/2; best=(w*h,u,w,h,(mx*u[0]-my*u[1],mx*u[1]+my*u[0]))
    return best
isM=lambda e:'minaret' in (e['tags'].get('man_made'),e['tags'].get('tower:type'))
MIN=[]
for e in C:
    if isM(e): r=outline(e); MIN.append(((area_c(r) if len(r)>2 else (e['lat'],e['lon'])) if r or 'lat' in e else None,num(e['tags'].get('height'),0)))
MIN=[m for m in MIN if m[0]]; used=set(); out=[]; names={}
# ölçüler (m): ana kubbe yarıçapı, kubbe tepesi, ana mekân eni/boyu, yarım kubbe sayısı, minare yükseklikleri
BIG={1564032:(13.25,53,59,58,2,(72,56)),1661399:(13,44,56,56,4,(55,)),7574356:(8.75,36,41,41,4,(52,)),7656706:(9.5,37,42,42,4,(55,)),7534888:(17,72,95,95,4,(107,)),7328115:(12.2,32,26,26,0,(50,)),7318379:(10,37,28,26,0,(38,)),333931123:(5.7,24,28,24,2,(40,)),18161438:(12.7,43,29,29,0,(52,)),12342892:(8.4,44,40,40,2,(48,)),498861735:(6,28,16,16,0,(36,)),-1:(12.75,48.5,64,67,4,(88,)),501323477:(13.5,49,60,60,4,(72,))}
PART=[(area_c(outline(p)),p) for p in P if len(outline(p))>2]
seen=[]
for e in C:
    if isM(e): continue
    r=outline(e)
    if len(r)<4: continue
    o=area_c(r)
    if any(abs(o[0]-q[0])<8e-5 and abs(o[1]-q[1])<8e-5 for q in seen): continue
    seen.append(o); g=G(o); pts=[g.xy(p) for p in r]; A,u,w,h,c=rect(pts) or (0,)*5; name=e['tags'].get('name','')
    if A<60 or (A>40000 and e['id'] not in BIG): continue
    g.ex(r); inn=[p for q,p in PART if inside(q,r)]; mins=[(i,m) for i,m in enumerate(MIN) if i not in used and math.hypot(*g.xy(m[0]))<max(w,h)/2+22]
    big=BIG.get(e['id'])
    if e['id']==18055570: inn=[p for q,p in PART if math.hypot(*g.xy(q))<90]; scale=lambda z:z if z<=12 else 12+(z-12)*.62
    else: scale=lambda z:z
    if e['id']==18055570 or (name.startswith('Ayasofya') and len(inn)>20):
        SA=e['id']==18055570; W1=STONE if SA else PINK
        for p in inn:
            t=p['tags']; rr=outline(p); top=num(t.get('height'),12); lo=num(t.get('min_height'),0); rh=num(t.get('roof:height'),0); s=t.get('roof:shape'); q=[g.xy(v) for v in rr]
            if not t.get('height'): top=14
            thin='minaret' in str(t) or (not SA and max(math.hypot(a[0]-q[0][0],a[1]-q[0][1]) for a in q)<9 and top>60)
            if thin: ct=g.xy(area_c(rr)); g.mina(ct[0],ct[1],top,PINK if not SA and ct[1]<-20 and ct[0]>0 else MINAR); continue
            top,lo,rh=scale(top),scale(lo),scale(top)-scale(top-rh)
            if s in('dome','onion') and not rh: rh=(top-lo)*.96
            if s in('dome','onion'): wall=top-rh; f=[[1,lo,W1],[1,wall,W1]]+[[math.cos(k*math.pi/10),wall+rh*math.sin(k*math.pi/10),LEAD] for k in range(6)]
            elif s=='pyramidal': f=[[1,lo,W1],[1,top-rh,W1],[.45,top,LEAD]]
            else: f=[[1,lo,W1],[1,top-.1,W1],[0,top,LEAD]]
            g.ring(q,f)
        for i,_ in mins: used.add(i)
        names[name]=len(g.p); out.append(g.out()); continue
    if big:
        R,T,W,H,half,MH=big; tall=sorted(mins,key=lambda m:-m[1][1])[:4]
        cc=c
        if e['id']==7534888 and len(tall)==4: q=[g.xy(m[1][0]) for m in tall]; cc=(sum(a[0] for a in q)/4,sum(a[1] for a in q)/4)
        if max(w,h)>1.35*max(W,H):  # avlu da çevreye dahil
            L=(u if w>h else (-u[1],u[0])); g.box(c[0],c[1],w,h,u,0,min(9,T*.2))
            if cc==c:
                qx=1 if (L[0]*.75-L[1]*.66)>0 else -1; sh=(max(w,h)-H)/2*qx; cc=(c[0]+L[0]*sh,c[1]+L[1]*sh)   # kıble: güneydoğu
        hb=T-R*1.0-R*.35; g.box(cc[0],cc[1],W,H,u,0,hb*.62); g.box(cc[0],cc[1],R*2.9,R*2.9,u,0,hb*.86); g.box(cc[0],cc[1],R*2.15,R*2.15,u,0,hb)
        g.dome(cc[0],cc[1],R,hb,R*1.35,24,drum=R*.32)
        dirs=[u,(-u[0],-u[1]),(-u[1],u[0]),(u[1],-u[0])]
        if half==2: dirs=sorted(dirs,key=lambda d:-abs(d[0]*.75-d[1]*.66))[:2]
        for d in dirs[:half]: g.dome(cc[0]+d[0]*R*1.05,cc[1]+d[1]*R*1.05,R*.95,hb*.72,R*.95,20)
        for a in(-1,1):
            for b in(-1,1): g.dome(cc[0]+(u[0]*a-u[1]*b)*R*1.75,cc[1]+(u[1]*a+u[0]*b)*R*1.75,R*.42,hb*.62,R*.5,12)
        if not mins:
            for a,b in (((-1,-1),(-1,1),(1,-1),(1,1)) if e['id']<0 or e['id']==501323477 else ((-1,-1),(-1,1))): g.mina(cc[0]+(u[0]*a*W-u[1]*b*H)*.52,cc[1]+(u[1]*a*W+u[0]*b*H)*.52,MH[0] if e['id'] in(-1,501323477) else T*1.35)
        names[name]=[round(v,5) for v in o]+[round(w),round(h),len(mins),[round(v) for v in cc]]
    else:
        S=min(w,h); B=max(4.5,min(13,num(e['tags'].get('height'),0) or 3.2+.32*math.sqrt(A))); g.ring(pts,[[1,0,STONE],[1,B,STONE]]); g.p[-1]['k']=1
        R=min(S*.36,13); g.dome(c[0],c[1],R,B,R*1.05,16 if R>5 else 12,drum=R*.22)
        if not mins:
            v=(-u[1],u[0]); a=1 if u[0]-u[1]<0 else -1; g.mina(c[0]+u[0]*a*(w/2-1)+v[0]*(h/2+.6),c[1]+u[1]*a*(w/2-1)+v[1]*(h/2+.6),max(17,min(42,12+1.05*math.sqrt(A))))
    for i,m in mins:
        used.add(i); x,y=g.xy(m[0]); d=(max(big[5]) if big else 0) or max(20,min(50,14+1.1*math.sqrt(A))); g.mina(x,y,(72 if e['id']==1564032 and math.hypot(x-cc[0],y-cc[1])<48 else m[1]) or d)
    out.append(g.out())
def loft(lat,lon,parts,exr):
    g=G((lat,lon)); g.x.append([round(exr*10*f(k*math.pi/4)) for k in range(8) for f in(math.cos,math.sin)])
    for x,y,r,n,f in parts: g.circ(x,y,r,n,f)
    out.append(g.out())
# Galata Kulesi: 62,59 m, dış çap 16,45 m, konik çatı
loft(41.025634,28.974213,[(0,0,8.25,28,[[1.02,0,STONE],[1,40,STONE],[1.07,41,STONE],[1.07,42,STONE],[.97,42.1,STONE],[.97,47,STONE],[1.1,47.6,WHITE],[1.1,48.6,WHITE],[.88,48.7,STONE],[.88,51.6,STONE],[.97,51.7,LEAD],[.05,62.6,LEAD],[.02,66,LEAD]])],11)
# Kız Kulesi: OSM parça yükseklikleri
loft(41.02109,29.00408,[(0,0,21,16,[[1,-3,STONE],[1,2.2,STONE],[0,2.3,STONE]]),(-1,5,6,4,[[1.3,2,WHITE],[1.3,9,WHITE],[0,12,RED]]),(5,3.5,5.5,4,[[1.2,2,WHITE],[1.2,8,WHITE],[0,11,RED]]),(1,-3.5,4.3,8,[[1,2,WHITE],[1,17,WHITE],[1.15,17.1,GREY],[1.15,18,GREY],[.75,18.1,WHITE],[.75,22,WHITE],[.8,22,LEAD],[.55,24.5,LEAD],[.03,26,LEAD],[.02,31,GREY]])],24)
json.dump(out,open(sys.argv[4],'w'),separators=(',',':'),ensure_ascii=False); print(len(out),'grup;',len(MIN),'minare,',len(used),'eşlendi'); print(names)
