// Pistler: OurAirports (kamu malı). Yükseklikler deniz seviyesinden feet.
export const AIRPORTS = [
  { id: 'LTBA', name: 'Atatürk', geoid: 37, rw: { a: { n: '05', lat: 40.965616, lon: 28.809922, ft: 93 }, b: { n: '23', lat: 40.977798, lon: 28.836201, ft: 90 }, w: 60 } },
  { id: 'LTFJ', name: 'Sabiha Gökçen', geoid: 37, rw: { a: { n: '06L', lat: 40.8927, lon: 29.2934, ft: 293 }, b: { n: '24R', lat: 40.9044, lon: 29.325001, ft: 304 }, w: 45 } },
  { id: 'LTFJ', name: 'Sabiha Gökçen', geoid: 37, rw: { a: { n: '06R', lat: 40.884846, lon: 29.302591, ft: 289 }, b: { n: '24L', lat: 40.898762, lon: 29.340384, ft: 289 }, w: 60 } },
  { id: 'LTFM', name: 'İstanbul', geoid: 37, rw: { a: { n: '16R', lat: 41.29859924, lon: 28.70675087, ft: 218 }, b: { n: '34L', lat: 41.26483917, lon: 28.70741081, ft: 325 }, w: 60 } },
  { id: 'LTFM', name: 'İstanbul', geoid: 37, rw: { a: { n: '16L', lat: 41.29859924, lon: 28.70919991, ft: 218 }, b: { n: '34R', lat: 41.2649, lon: 28.7099, ft: 325 }, w: 45 } },
  { id: 'LTFM', name: 'İstanbul', geoid: 37, rw: { a: { n: '17L', lat: 41.29882813, lon: 28.72703934, ft: 202 }, b: { n: '35R', lat: 41.26192092, lon: 28.72776031, ft: 310 }, w: 60 } },
  { id: 'LTFM', name: 'İstanbul', geoid: 37, rw: { a: { n: '17R', lat: 41.29880142, lon: 28.72450066, ft: 202 }, b: { n: '35L', lat: 41.26190186, lon: 28.72529984, ft: 310 }, w: 45 } },
  { id: 'LTFM', name: 'İstanbul', geoid: 37, rw: { a: { n: '18', lat: 41.28979874, lon: 28.75620079, ft: 221 }, b: { n: '36', lat: 41.26219941, lon: 28.75670052, ft: 309 }, w: 45 } },
  { id: 'LTAC', name: 'Esenboğa', geoid: 37, rw: { a: { n: '03R', lat: 40.11410141, lon: 32.98320007, ft: 3097 }, b: { n: '21L', lat: 40.1413002, lon: 33.00910187, ft: 3125 }, w: 60 } },
  { id: 'LTAC', name: 'Esenboğa', geoid: 37, rw: { a: { n: '03L', lat: 40.117802, lon: 32.9837, ft: 3100 }, b: { n: '21R', lat: 40.142399, lon: 33.007198, ft: 3123 }, w: 45 } },
  { id: 'LTBJ', name: 'Adnan Menderes', geoid: 38, rw: { a: { n: '16R', lat: 38.30619812, lon: 27.15060043, ft: 409 }, b: { n: '34L', lat: 38.27780151, lon: 27.15920067, ft: 366 }, w: 45 } },
  { id: 'LTAI', name: 'Antalya', geoid: 27, rw: { a: { n: '18C', lat: 36.915501, lon: 30.794701, ft: 176 }, b: { n: '36C', lat: 36.885101, lon: 30.7906, ft: 176 }, w: 45 } },
  { id: 'LTAI', name: 'Antalya', geoid: 27, rw: { a: { n: '18L', lat: 36.91139984, lon: 30.81139946, ft: 176 }, b: { n: '36R', lat: 36.88090134, lon: 30.80719948, ft: 158 }, w: 45 } },
  { id: 'LTAZ', name: 'Kapadokya', geoid: 36, rw: { a: { n: '11', lat: 38.777999, lon: 34.51929855, ft: 3080 }, b: { n: '29', lat: 38.7657013, lon: 34.54980087, ft: 3100 }, w: 45 } },
  { id: 'LTAU', name: 'Kayseri', geoid: 36, rw: { a: { n: '07', lat: 38.76720047, lon: 35.47869873, ft: 3449 }, b: { n: '25', lat: 38.77360153, lon: 35.5121994, ft: 3463 }, w: 45 } },
  { id: 'LTFE', name: 'Milas-Bodrum', geoid: 30, rw: { a: { n: '10L', lat: 37.25500107, lon: 27.64920044, ft: 9 }, b: { n: '28R', lat: 37.24729919, lon: 27.68149948, ft: 21 }, w: 45 } },
  { id: 'LTCG', name: 'Trabzon', geoid: 28, rw: { a: { n: '11', lat: 40.99950027, lon: 39.77519989, ft: 104 }, b: { n: '29', lat: 40.99060059, lon: 39.80419922, ft: 95 }, w: 45 } },
];
export const CITIES = ['İstanbul', 'Kapadokya', 'Ankara', 'İzmir', 'Antalya', 'Bodrum', 'Trabzon'];
export const STARTS = [
  { id: 'ltba05', label: 'Atatürk Havalimanı', sub: 'Pistten kalkış, şehre yakın', ap: 'LTBA', end: 'a' },
  { id: 'ltfj06', label: 'Sabiha Gökçen', sub: 'Pistten kalkış, Anadolu yakası', ap: 'LTFJ', end: 'a' },
  { id: 'ltfm34', label: 'İstanbul Havalimanı', sub: 'Pistten kalkış, Karadeniz kıyısı', ap: 'LTFM', end: 'b' },
  { id: 'bogaz', label: 'Boğaz üzerinde', sub: 'Havada, köprülere doğru', air: { lat: 41.018, lon: 29.0045, ft: 1200, hdg: 40, kt: 100 } },
  { id: 'yarimada', label: 'Tarihi Yarımada', sub: 'Ayasofya, Sultanahmet, Galata', air: { lat: 40.9945, lon: 28.9775, ft: 900, hdg: 5, kt: 95 } },
  { id: 'adalar', label: 'Adalar', sub: 'Büyükada üzerinden şehre', air: { lat: 40.853, lon: 29.105, ft: 1500, hdg: 335, kt: 100 } },
  { id: 'son23', label: 'Atatürk son yaklaşma', sub: 'İniş çalışması, 3 deniz mili', ap: 'LTBA', end: 'b', finalNm: 3 },
  { id: 'fm_son', label: 'İstanbul Havalimanı son yaklaşma', sub: 'İniş çalışması, 5 deniz mili', ap: 'LTFM', end: 'b', finalNm: 5 },
  { id: 'goreme', city: 'Kapadokya', label: 'Göreme vadileri', sub: 'Balonların arasında', air: { lat: 38.625, lon: 34.79, ft: 4700, hdg: 45, kt: 95 } },
  { id: 'ltaz', city: 'Kapadokya', label: 'Kapadokya Havalimanı', sub: 'Pistten kalkış', ap: 'LTAZ', end: 'a' },
  { id: 'erciyes', city: 'Kapadokya', label: 'Erciyes', sub: 'Dağa doğru, 3.917 metre', air: { lat: 38.69, lon: 35.40, ft: 8500, hdg: 165, kt: 100 } },
  { id: 'ankara', city: 'Ankara', label: 'Ankara merkez', sub: 'Anıtkabir, Kızılay, Kale', air: { lat: 39.905, lon: 32.82, ft: 4300, hdg: 35, kt: 100 } },
  { id: 'ltac', city: 'Ankara', label: 'Esenboğa', sub: 'Pistten kalkış', ap: 'LTAC', end: 'a' },
  { id: 'izmir', city: 'İzmir', label: 'İzmir Körfezi', sub: 'Kordon ve Konak', air: { lat: 38.41, lon: 27.09, ft: 1300, hdg: 60, kt: 100 } },
  { id: 'ltbj', city: 'İzmir', label: 'Adnan Menderes', sub: 'Pistten kalkış', ap: 'LTBJ', end: 'b' },
  { id: 'antalya', city: 'Antalya', label: 'Kaleiçi ve falezler', sub: 'Kıyı boyunca', air: { lat: 36.865, lon: 30.735, ft: 1200, hdg: 290, kt: 100 } },
  { id: 'ltai', city: 'Antalya', label: 'Antalya Havalimanı', sub: 'Pistten kalkış', ap: 'LTAI', end: 'a' },
  { id: 'bodrum', city: 'Bodrum', label: 'Bodrum Kalesi', sub: 'Koylar üzerinde', air: { lat: 37.015, lon: 27.44, ft: 1300, hdg: 330, kt: 100 } },
  { id: 'ltfe', city: 'Bodrum', label: 'Milas-Bodrum', sub: 'Pistten kalkış', ap: 'LTFE', end: 'a' },
  { id: 'trabzon', city: 'Trabzon', label: 'Trabzon kıyısı', sub: 'Dağlar ve Karadeniz', air: { lat: 41.02, lon: 39.68, ft: 1500, hdg: 130, kt: 100 } },
  { id: 'ltcg', city: 'Trabzon', label: 'Trabzon Havalimanı', sub: 'Pistten kalkış', ap: 'LTCG', end: 'a' },
];
// [ad, enlem, boylam, etiket yüksekliği (m, deniz seviyesi)]
export const PLACES = [['Ayasofya', 41.00855, 28.97995, 112], ['Sultanahmet Camii', 41.00535, 28.9768, 115], ['Topkapı Sarayı', 41.0130, 28.9840, 85], ['Süleymaniye Camii', 41.0162, 28.9639, 135], ['Galata Kulesi', 41.02563, 28.97416, 112], ['Yeni Cami', 41.0169, 28.9720, 62], ['Fatih Camii', 41.0197, 28.9498, 122], ['Kız Kulesi', 41.0211, 29.0041, 34], ['Dolmabahçe Sarayı', 41.0391, 29.0003, 42], ['Taksim', 41.0370, 28.9850, 110], ['15 Temmuz Şehitler Köprüsü', 41.0455, 29.0343, 178], ['Fatih Sultan Mehmet Köprüsü', 41.0913, 29.0612, 178], ['Yavuz Sultan Selim Köprüsü', 41.2031, 29.1118, 335], ['Ortaköy Camii', 41.0473, 29.0268, 48], ['Rumeli Hisarı', 41.0848, 29.0562, 90], ['Anadolu Hisarı', 41.0821, 29.0670, 40], ['Çamlıca Camii', 41.0344, 29.0703, 330], ['Çamlıca Kulesi', 41.01637, 29.06554, 600], ['Haydarpaşa Garı', 40.9967, 29.0190, 48], ['Kadıköy', 40.9905, 29.0250, 60], ['Levent', 41.0800, 29.0120, 330], ['Bozdoğan Kemeri', 41.0160, 28.9555, 80], ['Yedikule Hisarı', 40.9931, 28.9230, 50], ['Kapalı Çarşı', 41.0107, 28.9680, 82], ['Eyüpsultan', 41.0479, 28.9337, 60], ['Büyükada', 40.8620, 29.1230, 215], ['Heybeliada', 40.8780, 29.0920, 150], ['RAMS Park', 41.1034, 28.9910, 170], ['Tüpraş Stadyumu', 41.0392, 28.9946, 70], ['Şükrü Saracoğlu', 40.9877, 29.0370, 55], ['Beylerbeyi Sarayı', 41.0427, 29.0400, 35], ['Atatürk Havalimanı', 40.9717, 28.8231, 70], ['Sabiha Gökçen', 40.8986, 29.3092, 130], ['İstanbul Havalimanı', 41.2750, 28.7400, 150],
  ['Göreme', 38.6431, 34.8289, 1180], ['Uçhisar Kalesi', 38.6300, 34.8057, 1400], ['Ürgüp', 38.6310, 34.9120, 1150], ['Erciyes', 38.5320, 35.4470, 3960], ['Anıtkabir', 39.9251, 32.8369, 940], ['Ankara Kalesi', 39.9410, 32.8640, 1010], ['Kızılay', 39.9208, 32.8541, 930], ['Atakule', 39.8860, 32.8560, 1190], ['Konak Saat Kulesi', 38.4189, 27.1287, 40], ['Kordon', 38.4330, 27.1400, 45], ['Kadifekale', 38.4138, 27.1450, 200], ['Kaleiçi', 36.8841, 30.7056, 70], ['Düden Şelalesi', 36.8510, 30.7830, 60], ['Bodrum Kalesi', 37.0316, 27.4293, 60], ['Trabzon', 41.0050, 39.7300, 90]];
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
  let bd = 600, best; for (const ap of AIRPORTS) {
    if (Math.abs(lat - ap.rw.a.lat) > .07 || Math.abs(lon - ap.rw.a.lon) > .08) continue;
    const { s, t } = onRunway(ap, lat, lon), d = Math.hypot(Math.max(0, -s, s - ap.len) * .7, Math.max(0, Math.abs(t)));
    if (d < bd) { bd = d; best = planeAt(ap, s) - drop; }
  }
  if (best === undefined) return h; const w = bd < 220 ? 1 : 1 - (bd - 220) / 380, k = w * w * (3 - 2 * w); return h * (1 - k) + best * k;
}
