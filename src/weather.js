// Hava durumu: MET Norway (CC BY 4.0) canlı verisi ya da hazır ayarlar.
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
// low/mid/high: bulutluluk 0..1, base/top: metre (deniz seviyesi), vis: metre, rain: mm/sa
export const PRESETS = {
  acik: { ad: 'Açık', low: .06, mid: .05, high: .25, base: 1300, top: 1700, vis: 45000, rain: 0, wind: 5, dir: 30, temp: 20, press: 1018 },
  parcali: { ad: 'Parçalı bulutlu', low: .38, mid: .15, high: .3, base: 1000, top: 1900, vis: 35000, rain: 0, wind: 10, dir: 30, temp: 18, press: 1015 },
  kapali: { ad: 'Kapalı', low: .97, mid: .8, high: 0, base: 650, top: 1300, vis: 14000, rain: 0, wind: 12, dir: 20, temp: 11, press: 1010 },
  yagmur: { ad: 'Yağmurlu', low: .98, mid: 1, high: 0, base: 480, top: 1700, vis: 7000, rain: 3, wind: 16, dir: 200, temp: 10, press: 1004 },
  firtina: { ad: 'Fırtınalı', low: .96, mid: 1, high: 0, base: 600, top: 3400, vis: 6000, rain: 9, wind: 25, dir: 210, temp: 14, press: 998, storm: true },
  sis: { ad: 'Sisli', low: 0, mid: 0, high: .2, base: 1300, top: 1700, vis: 900, rain: 0, wind: 2, dir: 40, temp: 8, press: 1020, fogH: 90 },
};
export function derive(d, next = {}) { // met.no ayrıntılarından uçuş havası
  const g = (k, v) => d[k] ?? v, t = g('air_temperature', 15), td = g('dew_point_temperature', t - 6), rh = g('relative_humidity', 60), rain = next.details?.precipitation_amount ?? 0, sym = next.summary?.symbol_code ?? '', storm = /thunder/.test(sym), fog = g('fog_area_fraction', 0) / 100;
  const low = g('cloud_area_fraction_low', 0) / 100, mid = g('cloud_area_fraction_medium', 0) / 100, high = g('cloud_area_fraction_high', 0) / 100, base = cl(125 * (t - td), 180, 2600);
  let vis = 45000 * (1 - .9 * cl((rh - 55) / 45, 0, 1) ** 1.5); vis /= 1 + rain * 1.1; if (fog > .5) vis = 700; else if (fog > .1) vis = Math.min(vis, 3000);
  return { ad: 'Canlı', live: true, low, mid, high, base, top: base + (storm ? 2600 : low > .85 ? 700 : 450 + 900 * low), vis: Math.max(500, vis), rain, snow: rain > 0 && t < 1.2, storm, wind: g('wind_speed', 0) * 1.94384, dir: g('wind_from_direction', 0), temp: t, press: g('air_pressure_at_sea_level', 1013), fogH: fog > .5 ? 120 : undefined };
}
const cache = new Map();
export async function live(lat, lon) {
  const k = lat.toFixed(1) + ',' + lon.toFixed(1), c = cache.get(k); if (c && c.t > Date.now()) return c.w;
  const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}`, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw Error('hava ' + r.status);
  const s = (await r.json()).properties.timeseries, now = Date.now(), i = Math.max(0, s.findLastIndex(x => Date.parse(x.time) <= now)), a = s[i], b = s[i + 1] ?? a, u = cl((now - Date.parse(a.time)) / (Date.parse(b.time) - Date.parse(a.time) || 1), 0, 1), A = a.data.instant.details, B = b.data.instant.details, d = {};
  for (const q in A) { let v = (B[q] ?? A[q]) - A[q]; if (q === 'wind_from_direction') v = (v + 540) % 360 - 180; d[q] = A[q] + v * u; }
  const w = derive(d, a.data.next_1_hours ?? a.data.next_6_hours); w.dir = (w.dir + 360) % 360; w.at = a.time; cache.set(k, { t: now + 20 * 6e4, w }); return w;
}
const YON = ['kuzey', 'kuzeydoğu', 'doğu', 'güneydoğu', 'güney', 'güneybatı', 'batı', 'kuzeybatı'];
export function text(w) {
  const sky = w.vis < 1500 ? 'sis' : w.storm ? 'gök gürültülü sağanak' : w.snow ? 'kar' : w.rain > .1 ? (w.rain > 2.5 ? 'kuvvetli yağmur' : 'yağmur') : w.low > .85 || w.mid > .85 ? 'kapalı' : w.low > .5 ? 'çok bulutlu' : w.low > .15 || w.mid > .3 ? 'parçalı bulutlu' : 'açık';
  return `${sky}, ${Math.round(w.temp)}°C, rüzgâr ${YON[Math.round(w.dir / 45) % 8]} ${Math.round(w.wind)} kt, görüş ${w.vis >= 10000 ? '10 km üstü' : (w.vis / 1000).toFixed(w.vis < 3000 ? 1 : 0) + ' km'}${w.low > .5 ? `, bulut tavanı ${Math.round(w.base * 3.2808 / 100) * 100} ft` : ''}`;
}
// Yükseklikle artan ve sağa dönen rüzgâr (sürtünme tabakası)
export function windAt(w, agl) { const h = Math.max(3, agl), f = h < 600 ? Math.min(1.7, (h / 10) ** .13) : 1.7; return { kt: w.wind * f, dir: (w.dir + 25 * cl(h / 700, 0, 1)) % 360 }; }
