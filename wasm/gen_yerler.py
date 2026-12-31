#!/usr/bin/env python3
"""Semt adları ve ilçe sınırları: python3 -I wasm/gen_yerler.py <klasör> public/yerler.json
Klasörde Overpass çıktıları: *.place.json (place düğümleri, `out`), *.ilce.json (admin_level=6 ilişkileri, `out geom`). Veri ODbL."""
import json, sys, math, glob, re
K = 111190
def simp(p, tol):
    if len(p) < 3: return p
    (a, b), kx = p[0], K * math.cos(math.radians(p[0][0])); X = lambda q: ((q[1] - b) * kx, (q[0] - a) * K); ex, ey = X(p[-1]); L = math.hypot(ex, ey); best = (0, 0)
    for i in range(1, len(p) - 1):
        x, y = X(p[i]); h = abs(x * ey - y * ex) / L if L > 1 else math.hypot(x, y)
        if h > best[0]: best = (h, i)
    return [p[0], p[-1]] if best[0] < tol else simp(p[:best[1] + 1], tol)[:-1] + simp(p[best[1]:], tol)
sys.setrecursionlimit(9999)
tr = lambda s: re.match(r"^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9 .'’()/-]+$", s)
def halka(ways):
    ways = [w[:] for w in ways if len(w) > 1]; R = []
    while ways:
        r = ways.pop()
        while r[0] != r[-1]:
            for i, w in enumerate(ways):
                if w[0] == r[-1]: r += w[1:]; ways.pop(i); break
                if w[-1] == r[-1]: r += w[::-1][1:]; ways.pop(i); break
            else: break
        if r[0] == r[-1] and len(r) > 3: R.append(r)
    return R
def ic(r, la, lo):
    k = False
    for (a, b), (c, d) in zip(r, r[1:]):
        if (a > la) != (c > la) and lo < (d - b) * (la - a) / (c - a) + b: k = not k
    return k
I = {}
for f in sorted(glob.glob(sys.argv[1] + '/*.ilce.json')):
    for e in json.load(open(f))['elements']:
        ad = e['tags'].get('name', '')
        if not tr(ad) or e['tags'].get('place'): continue
        I[e['id']] = (re.sub(' Merkez$', '', ad), halka([[(round(p['lat'], 7), round(p['lon'], 7)) for p in m['geometry']] for m in e['members'] if m['type'] == 'way' and m.get('role') in ('outer', '') and m.get('geometry')]))
I = [x for x in I.values() if x[1]]; T = dict(city=0, town=0, suburb=1, quarter=1, neighbourhood=2, village=3, island=1)
EK = [('Sultanahmet', 41.0062, 28.9765), ('Büyükada', 40.8745, 29.1290), ('Kınalıada', 40.9095, 29.0530), ('Burgazada', 40.8805, 29.0690)]
N = {e['id']: (e['tags'].get('name:tr') or e['tags']['name'], e['lat'], e['lon'], T[e['tags']['place']]) for f in sorted(glob.glob(sys.argv[1] + '/*.place.json')) for e in json.load(open(f))['elements']}
yer, gor = [], []
for ad, la, lo, t in [(a, b, c, 1) for a, b, c in EK] + sorted(N.values(), key=lambda x: (x[3], x[0])):
    ad = re.sub(r' (Merkez|Mahallesi|Mh\.?)$', '', ad.strip())
    if not tr(ad) or any(g[0] == ad and math.hypot(g[1] - la, (g[2] - lo) * .76) * K < 2500 for g in gor): continue
    i = next((j for j, (_, R) in enumerate(I) if any(ic(r, la, lo) for r in R)), -1)
    if i < 0: continue  # Türkiye sınırı dışındakiler ve çekilmeyen ilçeler
    gor.append((ad, la, lo)); yer.append([ad, round(la, 4), round(lo, 4), t, i])
out = dict(ilce=[[ad, [[round(v, 4) for q in simp(r[:len(r) // 2 + 1], 70)[:-1] + simp(r[len(r) // 2:], 70) for v in q] for r in R]] for ad, R in I], yer=yer)
s = json.dumps(out, ensure_ascii=False, separators=(',', ':')); open(sys.argv[2], 'w').write(s); print(len(I), 'ilçe', len(yer), 'yer', len(s) // 1024, 'KB')
