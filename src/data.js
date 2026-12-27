// Pistler: OurAirports (kamu malı). Yükseklikler deniz seviyesinden feet.
export const AIRPORTS = [
  { id: 'LTBA', name: 'Atatürk', geoid: 37, rw: { a: { n: '05', lat: 40.965616, lon: 28.809922, ft: 93 }, b: { n: '23', lat: 40.977798, lon: 28.836201, ft: 90 }, w: 60 } },
  { id: 'LTFJ', name: 'Sabiha Gökçen', geoid: 37, rw: { a: { n: '06L', lat: 40.8927, lon: 29.2934, ft: 293 }, b: { n: '24R', lat: 40.9044, lon: 29.325001, ft: 304 }, w: 45 } },
  { id: 'LTFM', name: 'İstanbul', geoid: 37, rw: { a: { n: '16R', lat: 41.29859924, lon: 28.70675087, ft: 218 }, b: { n: '34L', lat: 41.26483917, lon: 28.70741081, ft: 325 }, w: 60 } },
];
export const STARTS = [
  { id: 'ltba05', label: 'Atatürk, pist 05', sub: 'Kalkış, şehre doğru', ap: 'LTBA', end: 'a' },
  { id: 'ltfj06', label: 'Sabiha Gökçen, pist 06L', sub: 'Kalkış, Anadolu yakası', ap: 'LTFJ', end: 'a' },
  { id: 'bogaz', label: 'Boğaz üzerinde', sub: 'Havada, köprülere doğru', air: { lat: 41.018, lon: 29.0045, ft: 1200, hdg: 40, kt: 100 } },
  { id: 'yarimada', label: 'Tarihi Yarımada', sub: 'Ayasofya, Sultanahmet, Galata', air: { lat: 40.9945, lon: 28.9775, ft: 900, hdg: 5, kt: 95 } },
  { id: 'son23', label: 'Atatürk 23 son yaklaşma', sub: 'İniş çalışması, 3 deniz mili', ap: 'LTBA', end: 'b', finalNm: 3 },
];
const R = 6371008.8, D = Math.PI / 180;
export const M2FT = 3.280839895;
export function bearing(a, b) { const f = D * b.lat, e = D * a.lat, l = D * (b.lon - a.lon); return (Math.atan2(Math.sin(l) * Math.cos(f), Math.cos(e) * Math.sin(f) - Math.sin(e) * Math.cos(f) * Math.cos(l)) / D + 360) % 360; }
export function offset(p, hdg, m) { return { lat: p.lat + m * Math.cos(hdg * D) / R / D, lon: p.lon + m * Math.sin(hdg * D) / (R * Math.cos(p.lat * D)) / D }; }
// Pist eksenine göre konum: s boyuna, t enine (metre)
for (const ap of AIRPORTS) { const { a, b } = ap.rw; const k = Math.cos((a.lat + b.lat) / 2 * D) * R * D, dx = (b.lon - a.lon) * k, dy = (b.lat - a.lat) * R * D; ap.len = Math.hypot(dx, dy); ap.ux = dx / ap.len; ap.uy = dy / ap.len; ap.k = k; ap.hdg = bearing(a, b); }
export function onRunway(ap, lat, lon) { const x = (lon - ap.rw.a.lon) * ap.k, y = (lat - ap.rw.a.lat) * R * D; return { s: x * ap.ux + y * ap.uy, t: x * ap.uy - y * ap.ux }; }
export const planeAt = (ap, s) => (ap.rw.a.ft + (ap.rw.b.ft - ap.rw.a.ft) * Math.min(1, Math.max(0, s / ap.len))) / M2FT;
// Pist çevresini gerçek eşik yüksekliklerine oturtur
export function flatten(lat, lon, h, drop = 0) {
  for (const ap of AIRPORTS) {
    if (Math.abs(lat - ap.rw.a.lat) > .07 || Math.abs(lon - ap.rw.a.lon) > .08) continue;
    const { s, t } = onRunway(ap, lat, lon), d = Math.hypot(Math.max(0, -s, s - ap.len) * .7, Math.max(0, Math.abs(t)));
    if (d < 600) { const w = d < 220 ? 1 : 1 - (d - 220) / 380, k = w * w * (3 - 2 * w); return h * (1 - k) + (planeAt(ap, s) - drop) * k; }
  }
  return h;
}
