// Semt ve ilçe adları: bulunulan yer ve arama. Veri: OpenStreetMap (ODbL), wasm/gen_yerler.py üretir
import { AIRPORTS, PLACES } from './data.js';
const D = Math.PI / 180, uz = (a, b, c, d) => Math.hypot((a - c) * 111190, (b - d) * 111320 * Math.cos(a * D));
export const sade = s => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[’']/g, '').trim();
const icinde = (r, la, lo) => { let k = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i] > la) !== (r[j] > la) && lo < (r[j + 1] - r[i + 1]) * (la - r[i]) / (r[j] - r[i]) + r[i + 1]) k = !k; return k; };
// Boğaz ve Haliç'in kaba kutuları; kalan deniz enlemden bulunur
const SU = [['Haliç', 41.014, 28.925, 41.068, 28.978], ['İstanbul Boğazı', 41.008, 28.978, 41.225, 29.165], ['İzmir Körfezi', 38.33, 26.6, 38.52, 27.2], ['Antalya Körfezi', 36.3, 30.4, 36.95, 31.6]];
export function suAdi(la, lo) { const s = SU.find(q => la > q[1] && la < q[3] && lo > q[2] && lo < q[4]); return s ? s[0] : la > 41.2 || lo > 38 && la > 40.8 ? 'Karadeniz' : la > 40.2 && lo < 30 ? 'Marmara Denizi' : la > 36.9 && lo < 28 ? 'Ege Denizi' : la < 37 ? 'Akdeniz' : ''; }
export class Yerler {
  constructor(v) { this.ilce = v.ilce.map(([ad, R]) => ({ ad, R, k: R.reduce((b, r) => { for (let i = 0; i < r.length; i += 2) { b[0] = Math.min(b[0], r[i]); b[1] = Math.min(b[1], r[i + 1]); b[2] = Math.max(b[2], r[i]); b[3] = Math.max(b[3], r[i + 1]); } return b; }, [99, 99, -99, -99]) }));
    this.yer = v.yer.map(([ad, lat, lon, t, i]) => ({ ad, lat, lon, t, i, alt: v.ilce[i][0] }));
    const ek = (ad, lat, lon, alt, t) => ({ ad, lat, lon, t, alt }), hv = new Map(); for (const a of AIRPORTS) hv.has(a.id) || hv.set(a.id, ek(/Havaliman/.test(a.name) ? a.name : a.name + ' Havalimanı', (a.rw.a.lat + a.rw.b.lat) / 2, (a.rw.a.lon + a.rw.b.lon) / 2, a.id, -1));
    this.hepsi = [...PLACES.filter(p => !/Havaliman|Gökçen/.test(p[0])).map(p => ek(p[0], p[1], p[2], this.ilceAdi(p[1], p[2]), -1)), ...hv.values()]; const var_ = new Set(this.hepsi.map(p => sade(p.ad))); this.hepsi.push(...this.yer.filter(p => !(var_.has(sade(p.ad)) && this.hepsi.some(h => sade(h.ad) === sade(p.ad) && uz(h.lat, h.lon, p.lat, p.lon) < 3000)))); for (const p of this.hepsi) p.s = sade(p.ad); }
  ilceNo(la, lo) { return this.ilce.findIndex(q => la > q.k[0] && lo > q.k[1] && la < q.k[2] && lo < q.k[3] && q.R.some(r => icinde(r, la, lo))); }
  ilceAdi(la, lo) { const i = this.ilceNo(la, lo); return i < 0 ? '' : this.ilce[i].ad; }
  // Bulunulan yerin adı: "Cihangir, Beyoğlu". Su üstünde denizin adı
  nerede(la, lo, su) { if (su) { const a = suAdi(la, lo); if (a) return a; } const i = this.ilceNo(la, lo); let b = null, bd = 3500; for (const p of this.yer) { if (i >= 0 && p.i !== i || p.t === 0 && p.ad !== p.alt || Math.abs(p.lat - la) > .035) continue; const d = uz(la, lo, p.lat, p.lon) * (p.t === 0 ? 1.5 : 1); if (d < bd) { bd = d; b = p; } } const I = i < 0 ? b?.alt ?? '' : this.ilce[i].ad; return b && b.ad !== I ? `${b.ad}, ${I}` : I; }
  // Türkçe harf ve büyük/küçük ayrımı aranmaz; yakındaki önce gelir
  ara(m, la, lo, n = 8, menzil = 110000) { const q = sade(m), L = []; for (const p of this.hepsi) { const d = uz(la, lo, p.lat, p.lon); if (d > menzil) continue; let k; if (!q) { if (p.t !== -1 || d < 1200) continue; k = d; } else { const j = p.s.indexOf(q); if (j < 0) continue; k = (p.s === q ? 0 : j === 0 ? 3e4 : p.s[j - 1] === ' ' ? 5e4 : 12e4) + d * .5 + Math.max(0, p.t) * 6e3; } L.push([k, p, d]); } return L.sort((a, b) => a[0] - b[0]).slice(0, n).map(x => ({ ...x[1], d: x[2] })); }
}
