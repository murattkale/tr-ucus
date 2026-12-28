#!/usr/bin/env python3
"""İstanbul dışındaki simge yapılar: python3 -I wasm/gen_iller.py KLASÖR public/landmarks.json
KLASÖR: Overpass çıktıları (anit, saat, bodrum, atakule, yivli, hidirlik, uchisar, ankale; `out geom tags`). Veri: © OpenStreetMap (ODbL).
Eklenen gruplar i=1 ile işaretlidir; yeniden çalıştırınca önce eskileri silinir. Parça alanları gen_landmarks.py ile aynı; d=1 penceresiz, y=1 düz yüzlü çokgen, k=1 düz çatı."""
import json,math,sys,os
S=sys.argv[1]; KIRAC,LEAD,MINAR,PINK,WHITE,RED,GREY,TRAV,KALE,TUGLA,BETON,TUF,CAM,GOLGE=range(14)
def yukle(n):
    p=os.path.join(S,n+'.json'); return {e['id']:e for e in json.load(open(p))['elements']} if os.path.exists(p) else {}
def cev(e): g=[(p['lat'],p['lon']) for p in e['geometry']]; return g[:-1] if g[0]==g[-1] else g
out=[]
class G:
    def __init__(s,o): s.o=o; s.k=math.cos(math.radians(o[0]))*111320; s.x=[]; s.p=[]
    def xy(s,p): return ((p[1]-s.o[1])*s.k,(p[0]-s.o[0])*111190)
    def ex(s,r): s.x.append([round(v*10) for p in r for v in (s.xy(p) if abs(p[0])>30 and abs(p[1])>20 else p)])
    def exc(s,x,y,r): s.x.append([round(v*10) for k in range(8) for v in (x+r*math.cos(k*math.pi/4),y+r*math.sin(k*math.pi/4))])
    def ring(s,r,f,**q): s.p.append(dict(r=[round(v*10) for p in r for v in p],f=[[round(a,3),round(z*10),c] for a,z,c in f],**q))
    def circ(s,x,y,r,n,f,**q): s.p.append(dict(q=[round(x*10),round(y*10),round(r*10),n],f=[[round(a,3),round(z*10),c] for a,z,c in f],**q))
    def box(s,cx,cy,w,dr,u,f,**q): ux,uy=u; s.ring([(cx+ux*a*w/2-uy*b*dr/2,cy+uy*a*w/2+ux*b*dr/2) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))],f,**q)
    def dome(s,x,y,r,z,h,c=LEAD,n=16): s.circ(x,y,r,n,[[math.cos(t),z+h*math.sin(t),c] for t in [k*math.pi/10 for k in range(6)]],d=1)
    def son(s): out.append(dict(o=[round(s.o[0],6),round(s.o[1],6)],x=s.x,p=s.p,i=1))
def orta(r): return (sum(p[0] for p in r)/len(r),sum(p[1] for p in r)/len(r))
def alan(r): return abs(sum(a[1]*b[0]-b[1]*a[0] for a,b in zip(r,r[1:]+r[:1])))/2
def disler(g,P,z,c,ara=3.0,kapali=True,en=.9):        # mazgal dişleri
    for a,b in zip(P,P[1:]+(P[:1] if kapali else [])):
        l=math.hypot(b[0]-a[0],b[1]-a[1])
        if l<2.2: continue
        u=((b[0]-a[0])/l,(b[1]-a[1])/l); n=max(1,round(l/ara))
        for i in range(n): t=(i+.5)/n; g.box(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,l/n*.52,en,u,[[1,z,c],[1,z+1.2,c],[0,z+1.25,c]],d=1)
def burc(r,h,c=KALE,ex=True,egim=1.04):               # kendi zemininde tek kule
    g=G(orta(r)); q=[g.xy(p) for p in r]
    if ex: g.ex(r)
    g.ring(q,[[egim+.03,-10,c],[egim,0.1,c],[1,h*.55,c],[1,h,c],[.88,h,c],[.88,h-1,c],[0,h-.9,c]],d=1); P=[(x*.94,y*.94) for x,y in q]
    if len(P)>10: st=max(1,len(P)//10); P=P[::st]
    disler(g,P,h,c); g.son()
def sur(yol,h,kal=2.6,c=KALE,ara=3.2,kapali=False):   # duvar: her parça kendi zemininde
    L=[yol[0]]
    for a,b in zip(yol,yol[1:]):
        k=math.cos(math.radians(a[0])); l=math.hypot((b[1]-a[1])*k,b[0]-a[0])*111190; n=max(1,round(l/24)); L+=[(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(1,n+1)]
    for a,b in zip(L,L[1:]):
        g=G(((a[0]+b[0])/2,(a[1]+b[1])/2)); A,B=g.xy(a),g.xy(b); l=math.hypot(B[0]-A[0],B[1]-A[1])
        if l<1.2: continue
        u=((B[0]-A[0])/l,(B[1]-A[1])/l); g.box(0,0,l+1.2,kal,u,[[1,-9,c],[1,h,c],[0,h+.05,c]],d=1); n=(-u[1]*(kal/2-.4),u[0]*(kal/2-.4)); disler(g,[(A[0]+n[0],A[1]+n[1]),(B[0]+n[0],B[1]+n[1])],h,c,ara,False,.7); g.son()
# --- Anıtkabir: OSM taban izleri ve 44 kolon; yükseklikler Mozole 21 m, revaklar 9,5 m, kuleler 15 m
A=yukle('anit')
if A:
    moz=cev(A[28241512]); g=G(orta(moz)); kol=[(e,orta([g.xy(p) for p in cev(e)])) for e in A.values() if e.get('tags',{}).get('height')=='22' and e['type']=='way']
    X=[c for _,c in kol]; best=min((a*math.pi/360 for a in range(180)),key=lambda a:(max(x*math.cos(a)+y*math.sin(a) for x,y in X)-min(x*math.cos(a)+y*math.sin(a) for x,y in X))*(max(y*math.cos(a)-x*math.sin(a) for x,y in X)-min(y*math.cos(a)-x*math.sin(a) for x,y in X))); u=(math.cos(best),math.sin(best)); a1=[x*u[0]+y*u[1] for x,y in X]; b1=[y*u[0]-x*u[1] for x,y in X]; w,h=max(a1)-min(a1),max(b1)-min(b1); ca,cb=(max(a1)+min(a1))/2,(max(b1)+min(b1))/2; c=(ca*u[0]-cb*u[1],ca*u[1]+cb*u[0]); print('mozole %.0fx%.0f m, %d kolon'%(w,h,len(kol)))
    g.ex(moz)
    for q in range(5): g.box(c[0],c[1],w+15-q*2,h+15-q*2,u,[[1,-8 if q==0 else q*.9,TRAV],[1,(q+1)*.9,TRAV],[0,(q+1)*.9+.02,TRAV]],d=1)
    for e,p in kol: g.box(p[0],p[1],2.2,2.2,u,[[1,4.4,TRAV],[1,18.6,TRAV]],d=1)
    g.box(c[0],c[1],w-10,h-10,u,[[1,4.4,GOLGE],[1,19,GOLGE]],d=1); g.box(c[0],c[1],w+3.4,h+3.4,u,[[.99,18.5,TRAV],[1,18.6,TRAV],[1,21,TRAV],[0,21.05,TRAV]],d=1); g.box(c[0],c[1],w-8,h-8,u,[[1,21,TRAV],[1,23.4,TRAV],[0,23.5,GREY]],d=1); g.son()
    for i in(28241501,28241509,28241510):
        r=cev(A[i]); g=G(orta(r)); g.ex(r); g.exc(0,0,14); g.ring([g.xy(p) for p in r],[[1,-6,TRAV],[1,9.5,TRAV]],k=1,y=1); g.son()
    for e in A.values():
        t=e.get('tags',{})
        if t.get('height')=='15' and e['type']=='way': r=cev(e); g=G(orta(r)); g.ex(r); q=[g.xy(p) for p in r]; g.ring(q,[[1,-6,TRAV],[1,10.8,TRAV],[1.07,11,TRAV],[1.07,11.5,TRAV],[.02,15,LEAD],[.01,17.5,GREY]],d=1); g.son()
    g=G((39.9251-47/111190,32.8369+32/(111320*math.cos(math.radians(39.925))))); g.circ(0,0,.35,8,[[1,-2,GREY],[.5,30,GREY]],d=1); g.son()
# --- İzmir Saat Kulesi (25 m) ve Konak Camii
A=yukle('saat')
if A:
    r=cev(A[401790576]); g=G(orta(r)); g.ex([(p[0]+(p[0]-g.o[0])*.6,p[1]+(p[1]-g.o[1])*.6) for p in r]); W=WHITE
    for q in range(4): g.circ(0,0,6.6-q*.5,16,[[1,-3 if q==0 else q*.38,W],[1,(q+1)*.38,W],[0,(q+1)*.38+.01,W]],d=1)
    g.circ(0,0,3.1,8,[[1,1.5,W],[1,5.6,W],[1.22,5.9,W],[1.22,6.5,W],[.86,6.7,W],[.80,11.4,W],[1.02,12,W],[1.02,12.8,W],[.72,13,W],[.70,17.2,W],[.98,17.7,W],[.98,18.4,W],[.60,18.6,W],[.60,20.4,W],[.70,20.6,W],[.52,22,LEAD],[.18,23.4,LEAD],[.03,24,LEAD],[.02,25,GREY]],d=1)
    for k in range(4):
        a=math.pi/4+k*math.pi/2; x,y=4.5*math.cos(a),4.5*math.sin(a)
        for j in range(6): b=j*math.pi/3; g.circ(x+1.15*math.cos(b),y+1.15*math.sin(b),.17,6,[[1,1.5,W],[1,4.3,W]],d=1)
        g.circ(x,y,1.5,12,[[1,4.2,W],[1,4.9,W],[0,4.95,W]],d=1); g.dome(x,y,1.3,4.9,1.5,LEAD,12)
    for k in range(4): a=k*math.pi/2; x,y=2.2*math.cos(a),2.2*math.sin(a); g.circ(x,y,.75,12,[[.3,15.1,GREY]]+[[1,15.1,GREY],[1,15.9,GREY]],d=1)
    g.son()
    r=cev(A[401967283]); g=G(orta(r)); g.ex(r); q=[g.xy(p) for p in r]; g.circ(0,0,5.2,8,[[1,-3,PINK],[1,5.2,PINK],[1.06,5.3,W],[1.06,5.8,W],[.86,5.9,W]],d=1); g.dome(0,0,4.4,5.8,3.6); g.p.append(dict(m=[10,60,190,WHITE])); g.son()
# --- Bodrum Kalesi: çevre duvarı ve adlı kuleler
A=yukle('bodrum')
if A:
    o=G(orta(cev(A[510792028]))); o.ex(cev(A[29094795])); o.son(); sur(cev(A[29094795])+cev(A[29094795])[:1],8.5)
    H={'Yılanlı Kule':12,'İtalyan Kulesi':20,'İngiliz Kulesi':16,'Fransız Kulesi':24,'Alman Kulesi':13,'Komutan Kulesi':11}
    for e in A.values():
        t=e.get('tags',{}); n=t.get('name','')
        if e['type']!='way' or t.get('building')!='yes' or e['id']==510792028: continue
        r=cev(e); g=G(orta(r))
        if n in H: burc(r,H[n],ex=False)
        elif math.hypot((g.o[1]-27.4293)*88700,(g.o[0]-37.0316)*111190)<78:
            q=[g.xy(p) for p in r]; h=6 if 'Camii' in n else 5; g.ring(q,[[1,-6,KALE],[1,h,KALE],[0,h+2.2,RED]],d=1)
            if 'Camii' in n: g.p.append(dict(m=[70,0,220,KALE]))
            g.son()
# --- Atakule 125 m
A=yukle('atakule')
if A:
    r=cev(A[72079962]); g=G(orta(r)); g.exc(0,0,13); B=BETON
    g.circ(0,0,5,20,[[1.05,-4,B],[1,6,B],[.94,84,B]],d=1); g.circ(0,0,11.5,28,[[.42,80,B],[.80,87,B],[.98,90.5,B],[1,91,CAM],[1,95,CAM],[1.03,95.1,B],[1.03,96.2,B],[.93,96.3,CAM],[.93,100,CAM],[.96,100.1,B],[.96,101,B],[.80,101.2,CAM],[.72,105,CAM],[.56,108.5,CAM],[.34,111,CAM],[.08,112.4,B],[.06,113,GREY],[.02,125,GREY]],d=1); g.son()
# --- Antalya: Yivli Minare 38 m, Hıdırlık Kulesi 14 m, Saat Kulesi, Kale Kapısı burcu, Hadrian Kapısı
A={**yukle('yivli'),**yukle('hidirlik')}
if A:
    r=cev(A[1063659246]); g=G(orta(r)); g.ex(r); q=[g.xy(p) for p in r]; T=TUGLA; g.ring(q,[[1,-5,KIRAC],[1,6.5,KIRAC],[.8,8.5,KIRAC],[0,8.6,KIRAC]],d=1); g.circ(0,0,2.7,8,[[1,8,T],[1,12,T],[0,12.1,T]],d=1)
    for k in range(8): a=k*math.pi/4; g.circ(1.75*math.cos(a),1.75*math.sin(a),.95,10,[[1,11.5,T],[.94,29.5,T],[0,29.8,T]],d=1)
    g.circ(0,0,2.9,20,[[.8,29,T],[1.12,30.2,KIRAC],[1.12,31.4,KIRAC],[.62,31.5,T],[.6,35,T],[.72,35.1,LEAD],[.03,38,LEAD],[.02,39,GREY]],d=1); g.son()
    r=cev(A[110321832]); g=G(orta(r)); g.ex(r); q=[g.xy(p) for p in r]; m=max(math.hypot(*p) for p in q); g.ring(q,[[1,-7,KALE],[1,7,KALE],[0,7.1,KALE]],d=1); g.circ(0,0,m*.62,28,[[1,6.8,KALE],[1,13.5,KALE],[.88,13.5,KALE],[.88,12.4,KALE],[0,12.5,KALE]],d=1); disler(g,[(m*.58*math.cos(k*math.pi/7),m*.58*math.sin(k*math.pi/7)) for k in range(14)],13.4,KALE); g.son()
    r=cev(A[431455145]); g=G(orta(r)); g.ex(r); q=[g.xy(p) for p in r]; g.ring(q,[[1,-5,KALE],[1,8,KALE],[0,8.1,KALE]],d=1); disler(g,q,8,KALE); g.box(0,0,4.4,4.4,(1,0),[[1,8,KALE],[1,13.6,KALE],[1.08,13.7,WHITE],[1.08,14.2,WHITE],[0,14.6,KALE]],d=1); g.son()
    burc(cev(A[158998672]),11)
    r=cev(A[91728341]); g=G(orta(r)); g.ex(r); q=[g.xy(p) for p in r]; a=max(((x,y),(X,Y)) and (math.hypot(X-x,Y-y),x,y,X,Y) for x,y in q for X,Y in q); u=((a[3]-a[1])/a[0],(a[4]-a[2])/a[0])
    for t in(-9.2,-4.6,0,4.6) : g.box(u[0]*(t+2.3),u[1]*(t+2.3),1.3,4.4,u,[[1,-3,WHITE],[1,6,WHITE]],d=1)
    g.box(0,0,16.4,4.8,u,[[1,6,WHITE],[1,8.2,WHITE],[0,8.3,WHITE]],d=1)
    for t in(-1,1): g.box(u[0]*t*11.4,u[1]*t*11.4,6.4,6.4,u,[[1,-4,KALE],[1,11 if t>0 else 9,KALE],[0,11.1 if t>0 else 9.1,KALE]],d=1)
    g.son()
# --- Uçhisar Kalesi: oyulmuş doğal kaya (biçim temsili, konum OSM)
A=yukle('uchisar')
if A:
    e=A[707408836]; g=G((e['lat'],e['lon'])); g.exc(0,0,34)
    def kaya(x,y,R,h,s,n=18):
        q=[(x+R*(.78+.22*math.sin(k*2.1+s)*math.cos(k*.9+s*2)+.10*math.sin(k*5.3+s))*math.cos(k/n*2*math.pi),y+R*(.78+.22*math.sin(k*1.7+s)+.08*math.cos(k*4.1))*math.sin(k/n*2*math.pi)) for k in range(n)]; g.ring(q,[[1.15,-14,TUF],[1,2,TUF],[.86,h*.3,TUF],[.80,h*.5,TUF],[.62,h*.64,TUF],[.56,h*.84,TUF],[.36,h*.95,TUF],[0,h,TUF]],d=1)
    kaya(0,0,31,34,1); kaya(20,-13,17,21,2.4); kaya(-20,11,16,19,4.1); kaya(-9,-20,13,15,5.7); kaya(13,19,12,13,.6); g.son()
# --- Ankara Kalesi: iç ve dış surlar, Akkale
A=yukle('ankale')
for e in A.values():
    t=e.get('tags',{})
    if e['type']!='way': continue
    if t.get('barrier')=='city_wall': r=[(p['lat'],p['lon']) for p in e['geometry']]; sur(r,11,3,ara=3.6)
    if t.get('name')=='Akkale': burc(cev(e),15)
# --- camiler: gen_landmarks.py ile üretilmiş ara dosya (camiler.json)
p=os.path.join(S,'camiler.json')
if os.path.exists(p):
    for g in json.load(open(p)):
        if 28.3<g['o'][1]<29.6 and g['o'][0]>40.7: continue
        if any(abs(g['o'][0]-q['o'][0])<1.2e-4 and abs(g['o'][1]-q['o'][1])<1.6e-4 for q in out): continue
        g['i']=1; out.append(g)
D=[g for g in json.load(open(sys.argv[2])) if not g.get('i')]; json.dump(D+out,open(sys.argv[2],'w'),separators=(',',':'),ensure_ascii=False); print(len(D),'+',len(out),'grup,',sum(len(g['p']) for g in out),'parça')
