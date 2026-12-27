#!/usr/bin/env python3
"""Vapur hatları, surlar, su kemerleri: python3 -I wasm/gen_extra.py ek.json public/extra.json  (Overpass `out tags geom`)"""
import json,sys,math
K=111190; out=dict(ferry=[],wall=[])
def simp(p,tol):
    if len(p)<3: return p
    (a,b),(c,d)=p[0],p[-1]; kx=K*math.cos(math.radians(a)); X=lambda q:((q[1]-b)*kx,(q[0]-a)*K); ex,ey=X(p[-1]); L=math.hypot(ex,ey); best=(0,0)
    for i in range(1,len(p)-1):
        x,y=X(p[i]); h=abs(x*ey-y*ex)/L if L>1 else math.hypot(x,y)
        if h>best[0]: best=(h,i)
    return [p[0],p[-1]] if best[0]<tol else simp(p[:best[1]+1],tol)[:-1]+simp(p[best[1]:],tol)
seen=set()
for e in json.load(open(sys.argv[1]))['elements']:
    t=e['tags']; g=[(q['lat'],q['lon']) for q in e.get('geometry') or [] if q]; n=t.get('name','')
    if len(g)<2: continue
    Lm=sum(math.hypot((b[0]-a[0])*K,(b[1]-a[1])*84000) for a,b in zip(g,g[1:]))
    if t.get('route')=='ferry' and all(40.85<a<41.2 and 28.85<b<29.2 for a,b in g) and Lm>1200:
        s=simp(g,15); key=(round(s[0][0],3),round(s[0][1],3),round(s[-1][0],3),round(s[-1][1],3))
        if key in seen or key[2:]+key[:2] in seen: continue
        seen.add(key); out['ferry'].append([round(v,5) for q in s for v in q])
    kind=1 if t.get('historic')=='aqueduct' or t.get('bridge')=='aqueduct' else 0 if t.get('barrier')=='city_wall' or t.get('historic')=='citywalls' else None
    if kind is not None:
        if kind==1 and g[0]==g[-1]:                      # çevre çokgeninden eksen: iki uzak ucun arasındaki yarı
            m=max(range(len(g)),key=lambda i:math.hypot((g[i][0]-g[0][0])*K,(g[i][1]-g[0][1])*84000)); o=max(range(len(g)),key=lambda i:math.hypot((g[i][0]-g[m][0])*K,(g[i][1]-g[m][1])*84000)); a,b=sorted((m,o)); g=g[a:b+1]
        h=t.get('height','').split('-')[0].replace('m','').strip(); H=float(h) if h.replace('.','').isdigit() else (24 if kind else 11 if g[0][1]<28.945 else 9)
        s=simp(g,2.5); out['wall'].append([kind,H]+[round(v,6) for q in s for v in q])
json.dump(out,open(sys.argv[2],'w'),separators=(',',':')); print(len(out['ferry']),'hat',len(out['wall']),'sur')
