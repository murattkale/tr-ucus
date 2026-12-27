// Gerçek arazi: AWS Terrain Tiles (terrarium). Hem görüntü hem fizik aynı veriyi kullanır.
import { flatten } from './data.js';
const Z = 13, N = 256, cache = new Map();
const url = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
function load(z, x, y) {
  const k = `${z}/${x}/${y}`; let e = cache.get(k);
  if (e) { cache.delete(k); cache.set(k, e); return e; }
  e = { data: null };
  e.p = (async () => {
    for (let t = 0; t < 3; t++) try {
      const r = await fetch(url(z, x, y)); if (!r.ok) throw 0;
      const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const c = document.createElement('canvas'); c.width = c.height = N;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
      const d = g.getImageData(0, 0, N, N).data, f = new Float32Array(N * N);
      for (let i = 0; i < f.length; i++) f[i] = Math.max(0, d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768);
      c.width = 0; return e.data = f;
    } catch { await new Promise(r => setTimeout(r, 600 * (t + 1))); }
    cache.delete(k); return null;
  })();
  cache.set(k, e); if (cache.size > 160) cache.delete(cache.keys().next().value);
  return e;
}
function bil(f, px, py) {
  px = Math.min(N - 1, Math.max(0, px - .5)); py = Math.min(N - 1, Math.max(0, py - .5));
  const x = Math.min(N - 2, px | 0), y = Math.min(N - 2, py | 0), u = px - x, v = py - y, i = y * N + x;
  return (f[i] * (1 - u) + f[i + 1] * u) * (1 - v) + (f[i + N] * (1 - u) + f[i + N + 1] * u) * v;
}
const mx = (lon, z) => (lon + 180) / 360 * 2 ** z, my = (lat, z) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z;
const lonOf = (x, z) => x / 2 ** z * 360 - 180, latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI;
export { mx, my, lonOf, latOf };
export async function heightmap(x, y, level, n) {
  if (level > 15) return undefined;
  const z = Math.min(level, Z), s = 2 ** (level - z), f = await load(z, Math.floor(x / s), Math.floor(y / s)).p, out = new Float32Array(n * n);
  if (!f) return out;
  const ox = (x / s) % 1, oy = (y / s) % 1;
  for (let j = 0; j < n; j++) { const v = j / (n - 1), lat = latOf(y + v, level);
    for (let i = 0; i < n; i++) { const u = i / (n - 1), h = bil(f, (ox + u / s) * N, (oy + v / s) * N);
      out[j * n + i] = level >= 10 ? flatten(lat, lonOf(x + u, level), h, .6) : h; } }
  return out;
}
export function heightAt(lat, lon) { // metre; veri henüz yoksa null
  const x = mx(lon, Z), y = my(lat, Z), f = load(Z, x | 0, y | 0).data;
  return f ? flatten(lat, lon, bil(f, (x % 1) * N, (y % 1) * N)) : null;
}
export async function prefetch(lat, lon) { const x = mx(lon, Z) | 0, y = my(lat, Z) | 0, a = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) a.push(load(Z, x + i, y + j).p); await Promise.all(a); }
