// OpenStreetMap vektör karosunu bina geometrisine ve harita çizimine çevirir.
import PbfReader from 'pbf'; import { VectorTile } from '@mapbox/vector-tile'; import earcut from 'earcut'; import { Cars } from './cars.js';
const N = Math.PI, latOf = (y, z) => Math.atan(Math.sinh(N * (1 - 2 * y / 2 ** z)));
// --- simge yapılar ve camiler (public/landmarks.json) ---
let marks; const TX = lon => (lon + 180) / 360 * 16384, TY = lat => (1 - Math.asinh(Math.tan(lat * N / 180)) / N) / 2 * 16384;
const loadMarks = () => marks ??= fetch(new URL(/* @vite-ignore */ '../landmarks.json', self.location.href)).then(r => { if (!r.ok) throw Error('simge yapılar ' + r.status); return r.json(); }).then(a => { const m = new Map(); for (const g of a) { g.tx = TX(g.o[1]); g.ty = TY(g.o[0]); const k = (g.tx | 0) + '/' + (g.ty | 0); m.has(k) ? m.get(k).push(g) : m.set(k, [g]); } return m; }).catch(e => { marks = undefined; console.warn(e.message); return new Map(); });
const CLR = [[206, 196, 178], [112, 122, 132], [226, 220, 207], [198, 146, 122], [236, 234, 228], [150, 66, 48], [90, 92, 96]].map(c => [...c, 255]);
const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const circle = (x, y, r, n) => { const o = []; for (let i = 0; i < n; i++) o.push(x + r * Math.cos(i / n * 2 * N), y + r * Math.sin(i / n * 2 * N)); return o; };
const minaret = h => { const b = h * .16, s = h * .8, B = z => [[.72, z - .8, 2], [1.12, z, 2], [1.12, z + 1.1, 2], [.66, z + 1.2, 2]]; return [[1.35, -4, 0], [1.35, b * .7, 0], [.78, b, 2], ...(h > 42 ? B(h * .42) : []), ...B(h * .62), [.6, s, 2], [.74, s, 1], [.03, h * .97, 1], [.03, h, 1]]; };
let tpl; const raw = new Map();
const FAIL = {}; // sunucuya ulaşılamadı: boş karodan (null) farklı
async function tile(x, y) {
  const k = x + '/' + y; if (!raw.has(k)) { raw.set(k, (async () => {
    for (let t = 0; t < 4; t++) try {
      tpl ??= fetch('https://tiles.openfreemap.org/planet').then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => j.tiles[0]);
      const r = await fetch((await tpl).replace('{z}', 14).replace('{x}', x).replace('{y}', y), { signal: AbortSignal.timeout(12000) });
      if (r.status === 404 || r.status === 204) return null; if (!r.ok) throw 0;
      const d = new Uint8Array(await r.arrayBuffer()); return d.length ? new VectorTile(new PbfReader(d)) : null;
    } catch { tpl = undefined; await new Promise(r => setTimeout(r, 500 * 2 ** t)); }
    raw.delete(k); return FAIL; })());
    if (raw.size > 90) raw.delete(raw.keys().next().value); }
  return raw.get(k);
}
// neredeyse aynı doğru üzerindeki köşeleri atar
const simp = (r, tol) => { for (let i = 0; i < r.length && r.length > 4;) { const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length], l = Math.hypot(c.x - a.x, c.y - a.y) || 1; if (Math.abs((c.x - a.x) * (a.y - b.y) - (a.x - b.x) * (c.y - a.y)) / l < tol) r.splice(i, 1); else i++; } };
const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j].x - r[i].x) * (r[i].y + r[j].y); return a / 2; };
async function buildings(x, y, elev, lod) {
  const got = await tile(x, y), part = got === FAIL, vt = part ? null : got, all = await loadMarks(), mine = all.get(x + '/' + y) ?? [], L = vt?.layers.building ?? { length: 0, extent: 4096 }; if (!vt && !mine.length) return part ? { part } : null;
  const E = L.extent, latc = latOf(y + .5, 14), size = 2 * N * 6378137 / 2 ** 14 * Math.cos(latc), k = size / E;
  const P = [], Nn = [], S = [], C = [], I = [], F = [], cc = elev.n;
  const h0 = (px, py) => { const u = Math.min(cc - 1.001, Math.max(0, px / E * (cc - 1))), v = Math.min(cc - 1.001, Math.max(0, py / E * (cc - 1))), i = u | 0, j = v | 0, a = u - i, b = v - j, d = elev.d; return (d[j * cc + i] * (1 - a) + d[j * cc + i + 1] * a) * (1 - b) + (d[(j + 1) * cc + i] * (1 - a) + d[(j + 1) * cc + i + 1] * a) * b; };
  const put = (px, py, z, nx, ny, nz, s, t, c) => { P.push((px - E / 2) * k, (E / 2 - py) * k, z); Nn.push(nx, ny, nz); S.push(s, t); C.push(c[0], c[1], c[2], c[3]); return P.length / 3 - 1; };
  // komşu karolardaki yapılar da taşabilir: dışlama çevreleri
  const ex = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const g of all.get((x + i) + '/' + (y + j)) ?? []) { const cx = (g.tx - x) * E, cy = (g.ty - y) * E; for (const r of g.x) { let R = 0; for (let q = 0; q < r.length; q += 2) R = Math.max(R, Math.hypot(r[q], r[q + 1])); ex.push([cx, cy, R / 10 / k, r]); } }
  const pal = [[214, 196, 170], [226, 214, 196], [200, 178, 158], [222, 204, 160], [190, 186, 180], [206, 168, 146], [234, 230, 222], [178, 160, 146]];
  for (let q = 0; q < L.length; q++) {
    const f = L.feature(q); if (f.type !== 3 || f.properties.hide_3d) continue;
    const rings = f.loadGeometry(); let polys = [];
    for (const r of rings) { if (r.length > 1 && r[0].x === r.at(-1).x && r[0].y === r.at(-1).y) r.pop(); simp(r, [.6, 2.5, 4][lod] / k); if (r.length < 3) continue; if (area(r) > 0 || !polys.length) polys.push([r]); else polys.at(-1).push(r); }
    for (const po of polys) {
      const o = po[0]; let mX = 0, mY = 0; for (const p of o) { mX += p.x; mY += p.y; } mX /= o.length; mY /= o.length;
      if (mX < 0 || mY < 0 || mX >= E || mY >= E) continue;                       // komşu karoda çizilecek
      if (ex.some(([cx, cy, R, r]) => Math.hypot(mX - cx, mY - cy) < R && inRing((mX - cx) * k * 10, (cy - mY) * k * 10, r))) continue; const A = Math.abs(area(o)) * k * k; if (A < [20, 80, 130][lod]) continue;
      const rnd = Math.abs(Math.sin(mX * 12.9898 + mY * 78.233) * 43758.5453) % 1;
      let H = +f.properties.render_height || 0; const known = H > 0 && H !== 5; if (!known) H = A < 60 ? 4 : A > 3000 ? 11 : 9 + Math.floor(rnd * 4) * 3; // yükseklik OSM'de yoksa tahmin
      const base = h0(mX, mY), z0 = base - 6 + (+f.properties.render_min_height ? 6 + +f.properties.render_min_height : 0), z1 = base + H, col = [...pal[(rnd * 97 | 0) % pal.length], 255];
      const flat = []; const holes = []; let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
      if (lod) po.length = 1; po.forEach((r, ri) => { if (ri) holes.push(flat.length / 2); let run = 0; const ccw = area(r) < 0 === !ri;
        for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], dx = (b.x - a.x) * k, dy = (a.y - b.y) * k, l = Math.hypot(dx, dy); flat.push(a.x, a.y);
          if (!ri) { bx0 = Math.min(bx0, a.x); by0 = Math.min(by0, a.y); bx1 = Math.max(bx1, a.x); by1 = Math.max(by1, a.y); }
          if (l < .05) continue; const s = area(r) > 0 === !ri ? -1 : 1, nx = s * -dy / l * -1, ny = s * dx / l * -1;
          const v = put(a.x, a.y, z0, nx, ny, 0, run, z0 - base, col); put(b.x, b.y, z0, nx, ny, 0, run + l, z0 - base, col); put(b.x, b.y, z1, nx, ny, 0, run + l, H, col); put(a.x, a.y, z1, nx, ny, 0, run, H, col);
          I.push(v, v + 1, v + 2, v, v + 2, v + 3); run += l; } });
      const hip = !lod && o.length === 4 && po.length === 1 && A > 45 && A < 700 && H < 26 && rnd < .72;
      if (hip) { const q = o.map(p => [p.x, p.y]), l01 = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), l12 = Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]); if (l01 < l12) q.push(q.shift()); const M = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], sh = Math.min(l01, l12), lo = Math.max(l01, l12), t = Math.min(.48, .5 * sh / lo), e0 = M(q[0], q[3], .5), e1 = M(q[1], q[2], .5), r0 = M(e0, e1, t), r1 = M(e0, e1, 1 - t), rh = sh * k * .5 * .42, cc = [150 + rnd * 40, 78 + rnd * 26, 56 + rnd * 18, 255];
        const face = (...v) => { const w = v.map(([p, z]) => [(p[0] - E / 2) * k, (E / 2 - p[1]) * k, z]), a = w[0], b = w[1], c = w[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [u[1] * y[2] - u[2] * y[1], u[2] * y[0] - u[0] * y[2], u[0] * y[1] - u[1] * y[0]]; const l = Math.hypot(...n) * (n[2] < 0 ? -1 : 1) || 1; n = n.map(x => x / l); const i0 = v.map(([p, z]) => put(p[0], p[1], z, n[0], n[1], n[2], 0, -100, cc)); for (let i = 1; i + 1 < i0.length; i++) I.push(i0[0], i0[i], i0[i + 1]); };
        face([q[0], z1], [q[1], z1], [r1, z1 + rh], [r0, z1 + rh]); face([q[2], z1], [q[3], z1], [r0, z1 + rh], [r1, z1 + rh]); face([q[1], z1], [q[2], z1], [r1, z1 + rh]); face([q[3], z1], [q[0], z1], [r0, z1 + rh]); }
      const roof = H < 20 && A < 900 && rnd < .6 ? [168, 92, 66, 255] : [150 + rnd * 40, 148 + rnd * 40, 142 + rnd * 40, 255], v0 = P.length / 3;
      if (!hip) { for (let i = 0; i < flat.length; i += 2) put(flat[i], flat[i + 1], z1, 0, 0, 1, 0, -100, roof); for (const i of earcut(flat, holes)) I.push(v0 + i); }
      if (!lod && !hip && A > 160 && known !== undefined && rnd > .35) { const s = Math.min(3.2, Math.sqrt(A) * .16) / k, hz = z1 + 2.6, c2 = roof.map((v, i) => i < 3 ? v * .82 : v), V = [[-s, -s], [s, -s], [s, s], [-s, s]]; for (let i = 0; i < 4; i++) { const a = V[i], b = V[(i + 1) % 4], nx = [0, 1, 0, -1][i], ny = [1, 0, -1, 0][i], v = put(mX + a[0], mY + a[1], z1, nx, ny, 0, 0, -100, c2); put(mX + b[0], mY + b[1], z1, nx, ny, 0, 0, -100, c2); put(mX + b[0], mY + b[1], hz, nx, ny, 0, 0, -100, c2); put(mX + a[0], mY + a[1], hz, nx, ny, 0, 0, -100, c2); I.push(v, v + 1, v + 2, v, v + 2, v + 3); } const v = P.length / 3; for (const a of V) put(mX + a[0], mY + a[1], hz, 0, 0, 1, 0, -100, c2); I.push(v, v + 1, v + 2, v, v + 2, v + 3); }
      F.push((bx0 - E / 2) * k, (E / 2 - by1) * k, (bx1 - E / 2) * k, (E / 2 - by0) * k, z1);
    } }
  for (const g of mine) { const gx = (g.tx - x - .5) * E * k, gy = (.5 - (g.ty - y)) * E * k, base = h0((g.tx - x) * E, (g.ty - y) * E);
    for (const p of g.p) { const ring = (p.r ?? (p.m ? circle(p.m[0], p.m[1], Math.min(24, 11 + p.m[2] / 60), lod ? 6 : 10) : circle(p.q[0], p.q[1], p.q[2], lod ? Math.min(12, p.q[3]) : p.q[3]))).map(v => v / 10), f = p.m ? minaret(p.m[2] / 10) : p.f.map(a => [a[0], a[1] / 10, a[2]]), n = ring.length / 2; if (p.m) f.forEach(a => { if (a[2] === 2) a[2] = p.m[3]; });
      let cx = 0, cy = 0, ar = 0; for (let i = 0, j = n - 1; i < n; j = i++) { cx += ring[i * 2] / n; cy += ring[i * 2 + 1] / n; ar += ring[j * 2] * ring[i * 2 + 1] - ring[i * 2] * ring[j * 2 + 1]; } const sg = ar > 0 ? 1 : -1, round = n > 8 || !!p.m; let zt = -99, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const pt = (i, a) => [cx + (ring[(i % n) * 2] - cx) * a, cy + (ring[(i % n) * 2 + 1] - cy) * a];
      if (f[0][1] === 0) f[0][1] = -5; // eğimli arazide temel
      for (let q = 0; q + 1 < f.length; q++) { const [a, za, ca] = f[q], [b, zb, cb] = f[q + 1], C2 = CLR[a === b || Math.abs(a - b) < .2 ? cb : cb]; zt = Math.max(zt, za, zb); if (a === b && za === zb) continue;
        for (let i = 0; i < n; i++) { const A0 = pt(i, a), A1 = pt(i + 1, a), B1 = pt(i + 1, b), B0 = pt(i, b), ex_ = A1[0] - A0[0] || B1[0] - B0[0], ey = A1[1] - A0[1] || B1[1] - B0[1], el = Math.hypot(ex_, ey) || 1; let nx = sg * ey / el, ny = -sg * ex_ / el; const ap = Math.abs((A0[0] - cx) * nx + (A0[1] - cy) * ny), bp = Math.abs((B0[0] - cx) * nx + (B0[1] - cy) * ny), dz = zb - za, dr = ap - bp, l = Math.hypot(dz, dr) || 1; let nz = dr / l, h = dz / l;
          const nn = j => { if (!round) return [nx * h, ny * h]; const v = pt(j, 1), d = Math.hypot(v[0] - cx, v[1] - cy) || 1; return [(v[0] - cx) / d * h, (v[1] - cy) / d * h]; }, n0 = nn(i), n1 = nn(i + 1), V = (P_, z, m) => { P.push(gx + P_[0], gy + P_[1], base + z); Nn.push(m[0], m[1], nz); S.push(0, -200); C.push(...C2); return P.length / 3 - 1; };
          const v = V(A0, za, n0); V(A1, za, n1); V(B1, zb, n1); V(B0, zb, n0); I.push(v, v + 1, v + 2, v, v + 2, v + 3); } }
      const w0 = Math.max(...f.map(a => a[0])); for (let i = 0; i < n; i++) { const v = pt(i, p.m ? 1 : Math.min(w0, 1)); x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
      if (p.k) { const v0 = P.length / 3; for (let i = 0; i < n; i++) { P.push(gx + ring[i * 2], gy + ring[i * 2 + 1], base + zt); Nn.push(0, 0, 1); S.push(0, -200); C.push(...CLR[1]); } for (const i of earcut(ring)) I.push(v0 + i); }
      F.push(gx + x0, gy + y0, gx + x1, gy + y1, base + zt); } }
  // ağaçlar: orman, park ve mezarlıklarda ızgara üzerinde serpiştirilir
  const tree = (px, py, h, r, cone, q) => { const z = h0(px, py), x0 = (px - E / 2) * k, y0 = (E / 2 - py) * k, c = cone ? [30 + q * 18, 52 + q * 20, 30 + q * 10] : [52 + q * 34, 76 + q * 34, 34 + q * 16], v = P.length / 3, m = cone ? .18 : .52, a0 = q * 6; const n = 5; P.push(x0, y0, z + h); Nn.push(0, 0, 1); S.push(0, -100); C.push(...c, 255); for (let i = 0; i < n; i++) { const a = a0 + i / n * 2 * N; P.push(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r, z + h * m); Nn.push(Math.cos(a) * .9, Math.sin(a) * .9, .43); S.push(0, -100); C.push(c[0] * .9, c[1] * .9, c[2] * .9, 255); } P.push(x0, y0, z - .5); Nn.push(0, 0, -1); S.push(0, -100); C.push(c[0] * .5, c[1] * .5, c[2] * .5, 255); for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(v, v + 1 + i, v + 1 + j, v + n + 1, v + 1 + j, v + 1 + i); } };
  const MN = 256, wet = new Uint8Array(MN * MN); // su ve bina maskesi: ağaç dikilmez
  const mask = (rs) => { for (let j = 0; j < MN; j++) { const yy = (j + .5) * E / MN, xs = []; for (const r of rs) for (let a = 0, b = r.length - 1; a < r.length; b = a++) if (r[a].y > yy !== r[b].y > yy) xs.push(r[a].x + (yy - r[a].y) / (r[b].y - r[a].y) * (r[b].x - r[a].x)); xs.sort((a, b) => a - b); for (let q = 0; q + 1 < xs.length; q += 2) for (let i = Math.max(0, Math.floor(xs[q] / E * MN)); i < Math.min(MN, Math.ceil(xs[q + 1] / E * MN)); i++) wet[j * MN + i] = 1; } };
  if (lod < 2 && vt) { const W = vt.layers.water; if (W) for (let i = 0; i < W.length; i++) { const f = W.feature(i); if (f.type === 3) mask(f.loadGeometry()); } for (let q = 0; q < F.length; q += 5) for (let j = Math.max(0, (.5 - F[q + 3] / size) * MN | 0); j <= Math.min(MN - 1, (.5 - F[q + 1] / size) * MN | 0); j++) for (let i = Math.max(0, (F[q] / size + .5) * MN | 0); i <= Math.min(MN - 1, (F[q + 2] / size + .5) * MN | 0); i++) wet[j * MN + i] = 1; }
  if (lod < 2 && vt) for (const [name, pick] of [['landcover', p => p.class === 'wood' ? [15, 0] : p.subclass === 'park' || p.subclass === 'garden' ? [26, 1] : null], ['park', () => [30, 1]], ['landuse', p => p.class === 'cemetery' ? [15, 2] : null]]) { const Lc = vt.layers[name]; if (!Lc) continue; for (let i = 0; i < Lc.length; i++) { const f = Lc.feature(i), t = f.type === 3 && pick(f.properties); if (!t) continue; const st = t[0] * (lod ? 1.9 : 1) / k, rs = f.loadGeometry(); let y0 = E, y1 = 0; for (const r of rs) for (const p of r) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } y0 = Math.max(0, Math.ceil(y0 / st) * st); y1 = Math.min(E, y1);
      for (let yy = y0; yy < y1; yy += st) { const xs = []; for (const r of rs) for (let a = 0, b = r.length - 1; a < r.length; b = a++) if (r[a].y > yy !== r[b].y > yy) xs.push(r[a].x + (yy - r[a].y) / (r[b].y - r[a].y) * (r[b].x - r[a].x)); xs.sort((a, b) => a - b); for (let q = 0; q + 1 < xs.length; q += 2) for (let xx = Math.max(0, Math.ceil(xs[q] / st) * st); xx < Math.min(E, xs[q + 1]); xx += st) { const w = Math.abs(Math.sin(xx * 3.17 + yy * 7.31) * 4375.85) % 1, w2 = (w * 97) % 1, px = xx + (w - .5) * st * .9, py = yy + (w2 - .5) * st * .9; if (px < 0 || py < 0 || px >= E || py >= E) continue; if (wet[(py / E * MN | 0) * MN + (px / E * MN | 0)]) continue; if (P.length > 9e5) break; const cone = t[1] === 2 ? w < .8 : w < .22, big = lod ? 1.45 : 1; tree(px, py, (cone ? 10 + w2 * 7 : 6.5 + w2 * 6) , (cone ? 1.7 : 3.4 + w2 * 2) * big, cone, w2); } } } }
  // deniz, göl ve dereler
  let water = null; const Lw = vt?.layers.water; if (Lw) { const wp = [], wi = []; for (let i = 0; i < Lw.length; i++) { const f = Lw.feature(i); if (f.type !== 3 || f.properties.brunnel === 'tunnel') continue; let po = []; const flush = () => { if (!po.length) return; const fl = [], ho = []; po.forEach((r, ri) => { if (ri) ho.push(fl.length / 2); for (const p of r) fl.push(p.x <= 0 ? p.x - 6 : p.x >= E ? p.x + 6 : p.x, p.y <= 0 ? p.y - 6 : p.y >= E ? p.y + 6 : p.y); }); const sea = f.properties.class === 'ocean'; let zm = 1e9; if (!sea) for (let j = 0; j < fl.length; j += 2) zm = Math.min(zm, h0(fl[j], fl[j + 1])); const v0 = wp.length / 3; for (let j = 0; j < fl.length; j += 2) { const X = (fl[j] - E / 2) * k, Y = (E / 2 - fl[j + 1]) * k; wp.push(X, Y, (sea ? .22 : zm + .35) - (X * X + Y * Y) / 12742017); } for (const q of earcut(fl, ho)) wi.push(v0 + q); po = []; };
      for (const r of f.loadGeometry()) { if (r.length > 1 && r[0].x === r.at(-1).x && r[0].y === r.at(-1).y) r.pop(); if (r.length < 3) continue; if (area(r) > 0) flush(); po.push(r); } flush(); } if (wi.length) water = { pos: new Float64Array(wp), idx: new Uint32Array(wi) }; }
  // ana yollarda trafik
  let cars = null; const Lt = vt?.layers.transportation; if (Lt && lod < 2) { const G = new Cars(), T = { motorway: [70, 25, 6], trunk: [60, 20, 5], primary: [55, 13, 3.4], secondary: [70, 11, 3], tertiary: [110, 9, 2.4], ...(lod ? {} : { minor: [260, 6, 1.6] }) }; for (let i = 0; i < Lt.length; i++) { const f = Lt.feature(i), p = f.properties, t = T[p.class]; if (!t || f.type !== 2 || p.brunnel === 'tunnel' || (p.brunnel === 'bridge' && 'motorway trunk'.includes(p.class))) continue; if (G.P.length > 5e5) break; for (const r of f.loadGeometry()) { let l = r.filter(q => q.x >= 0 && q.y >= 0 && q.x <= E && q.y <= E); if (l.length < 2) continue; if (l.length > 4) { const e = l.at(-1); simp(l, 1.5 / k); if (l.at(-1) !== e) l.push(e); } l = l.map(q => [(q.x - E / 2) * k, (E / 2 - q.y) * k, h0(q.x, q.y) + .3]); if (+p.oneway === 1) { G.add(l, t[0] * .75, t[1], t[2] * -.45); if (t[1] > 15) G.add(l, t[0], t[1] * .8, t[2] * .5); } else { G.add(l, t[0], t[1], t[2] * .8); G.add(l.slice().reverse(), t[0], t[1], t[2] * .8); } } } cars = G.out(); }
  if (!I.length && !water && !cars) return part ? { part } : null;
  return { part, water, cars, pos: new Float64Array(P), nor: new Float32Array(Nn), st: new Float32Array(S), col: new Uint8Array(C), idx: new Uint32Array(I), foot: new Float32Array(F) };
}
async function paint(x, y, level, sun) {
  const night = sun[2] > .5;
  const s = 2 ** (level - 14), vt = await tile(Math.floor(x / s), Math.floor(y / s)); if (vt === FAIL) return null; const W = 512, c = new OffscreenCanvas(W, W), g = c.getContext('2d'); g.translate(0, W); g.scale(1, -1); // WebGL, ImageBitmap'i çevirmez
  if (vt) { const ox = ((x / s) % 1) * s * W, oy = ((y / s) % 1) * s * W, m = W * s / 2 ** 14 / (2445.98 * Math.cos(latOf(y / s, 14)) / 2 ** 14);
    const draw = (name, fn) => { const L = vt.layers[name]; if (!L) return; const e = W * s / L.extent; for (let i = 0; i < L.length; i++) { const f = L.feature(i), st = fn(f.properties, f.type); if (!st) continue; g.beginPath();
      for (const r of f.loadGeometry()) { r.forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](p.x * e - ox, p.y * e - oy)); if (f.type === 3) g.closePath(); }
      if (st.d) { g.setLineDash(st.d.map(v => v * m)); } if (st.f) { g.fillStyle = st.f; g.fill('evenodd'); } if (st.w) { g.strokeStyle = st.c; g.lineWidth = Math.max(.8, st.w * m); g.lineJoin = g.lineCap = 'round'; g.stroke(); } if (st.d) g.setLineDash([]); } };
    if (!night) draw('landcover', p => p.class === 'wood' ? { f: 'rgba(38,58,28,.45)' } : p.class === 'grass' ? { f: 'rgba(74,92,48,.45)' } : p.class === 'sand' ? { f: 'rgba(200,184,146,.7)' } : null);
    if (!night) { draw('park', () => ({ f: 'rgba(52,76,36,.25)' })); draw('landuse', p => p.class === 'pitch' || p.class === 'stadium' ? { f: 'rgba(70,112,52,.8)' } : p.class === 'cemetery' ? { f: 'rgba(58,74,44,.5)' } : null); }
    draw('water', () => ({ f: night ? 'rgba(4,7,11,1)' : 'rgba(27,49,64,.85)' }));
    draw('aeroway', (p, t) => p.class === 'apron' && t === 3 ? { f: 'rgba(140,140,136,.9)' } : p.class === 'taxiway' && t === 2 ? { c: 'rgba(96,96,95,.95)', w: 20 } : null);
    const w = { motorway: 13, trunk: 12, primary: 10, secondary: 8, tertiary: 7, minor: 5, service: 3 };
    const road = (p, t) => t === 2 && w[p.class] && p.brunnel !== 'tunnel' && !(p.brunnel === 'bridge' && w[p.class] > 11);
    if (night) { draw('transportation', (p, t) => road(p, t) ? { c: w[p.class] > 7 ? 'rgba(255,168,84,.34)' : 'rgba(255,190,120,.17)', w: w[p.class] * 2.6 } : null); draw('transportation', (p, t) => road(p, t) ? { c: w[p.class] > 7 ? 'rgba(255,196,120,.85)' : 'rgba(255,206,150,.45)', w: w[p.class] * (w[p.class] > 7 ? 1 : .8), d: [7, w[p.class] > 7 ? 24 : 32] } : null); }
    else { draw('transportation', (p, t) => road(p, t) ? { c: w[p.class] > 9 ? 'rgba(84,84,87,.97)' : 'rgba(104,103,101,.9)', w: w[p.class] } : null);
      if (level >= 15) draw('transportation', (p, t) => road(p, t) && w[p.class] > 7 ? { c: 'rgba(222,222,214,.75)', w: .6, d: [5, 9] } : null); if (level >= 15) draw('aeroway', (p, t) => p.class === 'taxiway' && t === 2 ? { c: 'rgba(226,190,60,.8)', w: .8 } : null);
      draw('building', () => level >= 15 ? { f: 'rgba(120,112,102,.6)' } : null);
      if (level >= 14 && (sun[0] || sun[1])) { const L = vt.layers.building, e = W * s / (L?.extent ?? 4096); if (L) { g.fillStyle = 'rgba(14,20,34,.42)'; g.beginPath(); for (let i = 0; i < L.length; i++) { const f = L.feature(i); if (f.type !== 3 || f.properties.hide_3d) continue; let H = Math.min(180, +f.properties.render_height || 9); if (H === 5) H = 11; const dx = sun[0] * H * m, dy = -sun[1] * H * m; // komşu kenarları güneşin tersine süpür
            for (const r of f.loadGeometry()) { const q = r.map(p => [p.x * e - ox, p.y * e - oy]); if (!q.some(p => p[0] > -60 && p[1] > -60 && p[0] < W + 60 && p[1] < W + 60)) continue; for (let a = 0; a + 1 < q.length; a++) { const A = q[a], B = q[a + 1], cr = (B[0] - A[0]) * dy - (B[1] - A[1]) * dx, [U, V] = cr > 0 ? [A, B] : [B, A]; g.moveTo(U[0], U[1]); g.lineTo(V[0], V[1]); g.lineTo(V[0] + dx, V[1] + dy); g.lineTo(U[0] + dx, U[1] + dy); g.closePath(); } } } g.fill('nonzero'); } } } }
  return c.transferToImageBitmap();
}
onmessage = async ({ data: d }) => { try {
  if (d.t === 'b') { const r = await buildings(d.x, d.y, d.elev, d.lod); postMessage({ id: d.id, r }, r?.pos ? [r, r.water, r.cars].flatMap(o => o ? Object.values(o).filter(ArrayBuffer.isView).map(a => a.buffer) : []) : []); }
  else { const r = await paint(d.x, d.y, d.z, d.sun ?? [0, 0, 0]); postMessage({ id: d.id, r }, r ? [r] : []); }
} catch (e) { postMessage({ id: d.id, r: null, err: String(e) }); } };
