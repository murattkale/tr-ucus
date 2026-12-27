// OpenStreetMap vektör karosunu bina geometrisine ve harita çizimine çevirir.
import PbfReader from 'pbf'; import { VectorTile } from '@mapbox/vector-tile'; import earcut from 'earcut';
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
  const got = await tile(x, y), part = got === FAIL, vt = part ? null : got, all = await loadMarks(), mine = all.get(x + '/' + y) ?? [], L = vt?.layers.building ?? { length: 0, extent: 4096 }; if (!L.length && !mine.length) return part ? { part } : null;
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
      const roof = H < 20 && A < 900 && rnd < .6 ? [168, 92, 66, 255] : [150 + rnd * 40, 148 + rnd * 40, 142 + rnd * 40, 255], v0 = P.length / 3;
      for (let i = 0; i < flat.length; i += 2) put(flat[i], flat[i + 1], z1, 0, 0, 1, 0, -100, roof);
      for (const i of earcut(flat, holes)) I.push(v0 + i);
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
  if (!I.length) return part ? { part } : null;
  return { part, pos: new Float64Array(P), nor: new Float32Array(Nn), st: new Float32Array(S), col: new Uint8Array(C), idx: new Uint32Array(I), foot: new Float32Array(F) };
}
async function paint(x, y, level) {
  const s = 2 ** (level - 14), vt = await tile(Math.floor(x / s), Math.floor(y / s)); if (vt === FAIL) return null; const W = 512, c = new OffscreenCanvas(W, W), g = c.getContext('2d'); g.translate(0, W); g.scale(1, -1); // WebGL, ImageBitmap'i çevirmez
  if (vt) { const ox = ((x / s) % 1) * s * W, oy = ((y / s) % 1) * s * W, m = W * s / 2 ** 14 / (2445.98 * Math.cos(latOf(y / s, 14)) / 2 ** 14);
    const draw = (name, fn) => { const L = vt.layers[name]; if (!L) return; const e = W * s / L.extent; for (let i = 0; i < L.length; i++) { const f = L.feature(i), st = fn(f.properties, f.type); if (!st) continue; g.beginPath();
      for (const r of f.loadGeometry()) { r.forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](p.x * e - ox, p.y * e - oy)); if (f.type === 3) g.closePath(); }
      if (st.f) { g.fillStyle = st.f; g.fill('evenodd'); } if (st.w) { g.strokeStyle = st.c; g.lineWidth = Math.max(.8, st.w * m); g.lineJoin = g.lineCap = 'round'; g.stroke(); } } };
    draw('landcover', p => p.class === 'wood' ? { f: 'rgba(38,58,28,.45)' } : p.class === 'grass' ? { f: 'rgba(74,92,48,.45)' } : p.class === 'sand' ? { f: 'rgba(200,184,146,.7)' } : null);
    draw('park', () => ({ f: 'rgba(52,76,36,.25)' }));
    draw('water', () => ({ f: 'rgba(27,49,64,.85)' }));
    draw('aeroway', (p, t) => p.class === 'apron' && t === 3 ? { f: 'rgba(140,140,136,.9)' } : p.class === 'taxiway' && t === 2 ? { c: 'rgba(96,96,95,.95)', w: 20 } : null);
    const w = { motorway: 13, trunk: 12, primary: 10, secondary: 8, tertiary: 7, minor: 5, service: 3 };
    draw('transportation', (p, t) => t === 2 && w[p.class] && p.brunnel !== 'tunnel' && !(p.brunnel === 'bridge' && w[p.class] > 11) ? { c: w[p.class] > 9 ? 'rgba(92,92,94,.95)' : 'rgba(112,110,107,.85)', w: w[p.class] } : null);
    draw('building', () => level >= 15 ? { f: 'rgba(120,112,102,.6)' } : null); }
  return c.transferToImageBitmap();
}
onmessage = async ({ data: d }) => { try {
  if (d.t === 'b') { const r = await buildings(d.x, d.y, d.elev, d.lod); postMessage({ id: d.id, r }, r?.pos ? [r.pos.buffer, r.nor.buffer, r.st.buffer, r.col.buffer, r.idx.buffer, r.foot.buffer] : []); }
  else { const r = await paint(d.x, d.y, d.z); postMessage({ id: d.id, r }, r ? [r] : []); }
} catch (e) { postMessage({ id: d.id, r: null, err: String(e) }); } };
