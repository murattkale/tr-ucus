// OpenStreetMap vektör karosunu bina geometrisine ve harita çizimine çevirir.
import PbfReader from 'pbf'; import { VectorTile } from '@mapbox/vector-tile'; import earcut from 'earcut';
const N = Math.PI, latOf = (y, z) => Math.atan(Math.sinh(N * (1 - 2 * y / 2 ** z)));
let tpl; const raw = new Map();
async function tile(x, y) {
  const k = x + '/' + y; if (!raw.has(k)) { raw.set(k, (async () => {
    tpl ??= fetch('https://tiles.openfreemap.org/planet').then(r => r.json()).then(j => j.tiles[0]);
    const r = await fetch((await tpl).replace('{z}', 14).replace('{x}', x).replace('{y}', y));
    return r.ok ? new VectorTile(new PbfReader(new Uint8Array(await r.arrayBuffer()))) : null; })().catch(() => { raw.delete(k); tpl = undefined; return null; }));
    if (raw.size > 90) raw.delete(raw.keys().next().value); }
  return raw.get(k);
}
// neredeyse aynı doğru üzerindeki köşeleri atar
const simp = (r, tol) => { for (let i = 0; i < r.length && r.length > 4;) { const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length], l = Math.hypot(c.x - a.x, c.y - a.y) || 1; if (Math.abs((c.x - a.x) * (a.y - b.y) - (a.x - b.x) * (c.y - a.y)) / l < tol) r.splice(i, 1); else i++; } };
const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j].x - r[i].x) * (r[i].y + r[j].y); return a / 2; };
async function buildings(x, y, elev, lod) {
  const vt = await tile(x, y), L = vt?.layers.building; if (!L) return null;
  const E = L.extent, latc = latOf(y + .5, 14), size = 2 * N * 6378137 / 2 ** 14 * Math.cos(latc), k = size / E;
  const P = [], Nn = [], S = [], C = [], I = [], F = [], cc = elev.n;
  const h0 = (px, py) => { const u = Math.min(cc - 1.001, Math.max(0, px / E * (cc - 1))), v = Math.min(cc - 1.001, Math.max(0, py / E * (cc - 1))), i = u | 0, j = v | 0, a = u - i, b = v - j, d = elev.d; return (d[j * cc + i] * (1 - a) + d[j * cc + i + 1] * a) * (1 - b) + (d[(j + 1) * cc + i] * (1 - a) + d[(j + 1) * cc + i + 1] * a) * b; };
  const put = (px, py, z, nx, ny, nz, s, t, c) => { P.push((px - E / 2) * k, (E / 2 - py) * k, z); Nn.push(nx, ny, nz); S.push(s, t); C.push(c[0], c[1], c[2], c[3]); return P.length / 3 - 1; };
  const pal = [[214, 196, 170], [226, 214, 196], [200, 178, 158], [222, 204, 160], [190, 186, 180], [206, 168, 146], [234, 230, 222], [178, 160, 146]];
  for (let q = 0; q < L.length; q++) {
    const f = L.feature(q); if (f.type !== 3 || f.properties.hide_3d) continue;
    const rings = f.loadGeometry(); let polys = [];
    for (const r of rings) { if (r.length > 1 && r[0].x === r.at(-1).x && r[0].y === r.at(-1).y) r.pop(); simp(r, (lod ? 2 : .5) / k); if (r.length < 3) continue; if (area(r) > 0 || !polys.length) polys.push([r]); else polys.at(-1).push(r); }
    for (const po of polys) {
      const o = po[0]; let mX = 0, mY = 0; for (const p of o) { mX += p.x; mY += p.y; } mX /= o.length; mY /= o.length;
      if (mX < 0 || mY < 0 || mX >= E || mY >= E) continue;                       // komşu karoda çizilecek
      const A = Math.abs(area(o)) * k * k; if (A < (lod ? 60 : 20)) continue;
      const rnd = Math.abs(Math.sin(mX * 12.9898 + mY * 78.233) * 43758.5453) % 1;
      let H = +f.properties.render_height || 0; const known = H > 0 && H !== 5; if (!known) H = A < 60 ? 4 : A > 3000 ? 11 : 9 + Math.floor(rnd * 4) * 3; // yükseklik OSM'de yoksa tahmin
      const base = h0(mX, mY), z0 = base - 6 + (+f.properties.render_min_height ? 6 + +f.properties.render_min_height : 0), z1 = base + H, col = [...pal[(rnd * 97 | 0) % pal.length], 255];
      const flat = []; const holes = []; let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
      po.forEach((r, ri) => { if (ri) holes.push(flat.length / 2); let run = 0; const ccw = area(r) < 0 === !ri;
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
  if (!I.length) return null;
  return { pos: new Float64Array(P), nor: new Float32Array(Nn), st: new Float32Array(S), col: new Uint8Array(C), idx: new Uint32Array(I), foot: new Float32Array(F) };
}
async function paint(x, y, level) {
  const s = 2 ** (level - 14), vt = await tile(Math.floor(x / s), Math.floor(y / s)), W = 512, c = new OffscreenCanvas(W, W), g = c.getContext('2d'); g.translate(0, W); g.scale(1, -1); // WebGL, ImageBitmap'i çevirmez
  if (vt) { const ox = ((x / s) % 1) * s * W, oy = ((y / s) % 1) * s * W, m = W * s / 2 ** 14 / (2445.98 * Math.cos(latOf(y / s, 14)) / 2 ** 14);
    const draw = (name, fn) => { const L = vt.layers[name]; if (!L) return; const e = W * s / L.extent; for (let i = 0; i < L.length; i++) { const f = L.feature(i), st = fn(f.properties, f.type); if (!st) continue; g.beginPath();
      for (const r of f.loadGeometry()) { r.forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](p.x * e - ox, p.y * e - oy)); if (f.type === 3) g.closePath(); }
      if (st.f) { g.fillStyle = st.f; g.fill('evenodd'); } if (st.w) { g.strokeStyle = st.c; g.lineWidth = Math.max(.8, st.w * m); g.lineJoin = g.lineCap = 'round'; g.stroke(); } } };
    draw('landcover', p => p.class === 'wood' ? { f: 'rgba(38,58,28,.45)' } : p.class === 'grass' ? { f: 'rgba(74,92,48,.45)' } : p.class === 'sand' ? { f: 'rgba(200,184,146,.7)' } : null);
    draw('park', () => ({ f: 'rgba(52,76,36,.25)' }));
    draw('water', () => ({ f: 'rgba(27,49,64,.85)' }));
    draw('aeroway', (p, t) => p.class === 'apron' && t === 3 ? { f: 'rgba(140,140,136,.9)' } : p.class === 'taxiway' && t === 2 ? { c: 'rgba(96,96,95,.95)', w: 20 } : null);
    const w = { motorway: 13, trunk: 12, primary: 10, secondary: 8, tertiary: 7, minor: 5, service: 3 };
    draw('transportation', (p, t) => t === 2 && w[p.class] && p.brunnel !== 'tunnel' ? { c: w[p.class] > 9 ? 'rgba(92,92,94,.95)' : 'rgba(112,110,107,.85)', w: w[p.class] } : null);
    draw('building', () => level >= 15 ? { f: 'rgba(120,112,102,.6)' } : null); }
  return c.transferToImageBitmap();
}
onmessage = async ({ data: d }) => { try {
  if (d.t === 'b') { const r = await buildings(d.x, d.y, d.elev, d.lod); postMessage({ id: d.id, r }, r ? [r.pos.buffer, r.nor.buffer, r.st.buffer, r.col.buffer, r.idx.buffer, r.foot.buffer] : []); }
  else { const r = await paint(d.x, d.y, d.z); postMessage({ id: d.id, r }, [r]); }
} catch (e) { postMessage({ id: d.id, r: null, err: String(e) }); } };
