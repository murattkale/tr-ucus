# TR Uçuş
Tarayıcıda çalışan uçuş simülatörü: Cessna 172, F-16 ve yolcu uçağı. Fizik: JSBSim (WebAssembly). Görüntü: CesiumJS.

- `npm install && npm run dev`: geliştirme. `npm run build`: yayın dosyaları `dist/` klasörüne yazılır.
- `npm test`: uçuş el kitabı ve senaryo testleri. `tests/browser.mjs`, `tests/tilt.mjs`: tarayıcı testleri (önce `npm run preview -- --port 5198`).
- Eğerek kontrol için adres **https** olmalı.
- Google 3B: menüye anahtar yazılır ya da derlemede `VITE_GOOGLE_KEY` verilir. Anahtar tarayıcıda görünür; Google Cloud'da site adresiyle ve günlük kotayla sınırlandırılmalıdır.
- Uçak: `wasm/gen_c172.py` (fizik), `wasm/gen_model.py` (3B). Motor: `wasm/build.sh`.
- Simge yapılar: `src/bridges.js` (köprüler, Çamlıca Kulesi) ve `wasm/gen_landmarks.py` ile OSM'den üretilen `public/landmarks.json` (camiler, Galata Kulesi, Kız Kulesi). `wasm/gen_extra.py` surları, su kemerlerini ve vapur hatlarını `public/extra.json` dosyasına yazar. İki veri dosyası da ODbL lisanslıdır (© OpenStreetMap katkıcıları).
- Anadolu yapıları (Anıtkabir, Atakule, Ankara ve Bodrum kaleleri, İzmir Saat Kulesi, Yivli Minare, Uçhisar ve şehir camileri): `wasm/gen_iller.py`, aynı `landmarks.json` dosyasına ekler. Uçhisar'ın biçimi temsilidir; Kocatepe Camii'nin taban çizgisi OSM'den değil, yayımlanmış ölçülerden kuruldu.
- Oyun: `src/gorev.js` (on görev, yıldızlar, keşif defteri). Kayıtlar yalnızca tarayıcıda tutulur.
- Semt ve rota: `src/yerler.js` (bulunulan semt, yer arama), `src/rota.js` (hedefe ok yolu, otopilotla izleme). Veri `public/yerler.json`, `wasm/gen_yerler.py` ile OSM'den üretilir (ODbL). Semt adı en yakın semt merkezinden, ilçe adı gerçek sınırdan bulunur.
- Uçaklar: `src/ucaklar.js` (Cessna 172, F-16, 737 sınıfı yolcu uçağı; hız, kamera, kumanda sınırları). Jet uçuş modelleri `wasm/gen_jet.py`, 3B gövde ve boya `wasm/gen_jet_model.py` ile üretilir. Bilgisayarlı kumanda `src/sim.js` içindeki `jet()`, cam kokpit ve HUD `src/jetgosterge.js`. Görevler Cessna ile uçulur.
- Akıcılık: `src/mesh.js` ve `src/pack.js` (şehri sıkıştırıp doğrudan çizer), `src/tempo.js` (kareyi izleyip ayrıntıyı ayarlar).
- Uçak ve meydan ayrıntıları: `src/isik.js` (uçak ışıkları, iniş farı), `src/duman.js` (teker dumanı), `src/havaalani.js` (kontrol kuleleri, ILS donanımı).
- Hava: `src/weather.js` (MET Norway canlı verisi ve hazır ayarlar), `src/sky.js` (hacimsel bulut, sis, yağmur, kar, şimşek), `src/gl.js` (gürültü dokusu, deniz).
- Dünya: `src/city.worker.js` (binalar, ağaçlar, yollar, peri bacaları), `src/world.js` (pistler, ışıklar), `src/traffic.js` (vapur, gemi, uçak, martı, balon), `src/nav.js` (harita, ILS).
- Görünüm: `src/mat.js` (cephe, kiremit, taş, ağaç, pist ve zemin gölgelendiricileri). Dokuları `python3 wasm/gen_tex.py <önbellek> public/tex` üretir; uçak modeli `python3 wasm/gen_model.py public/c172.glb wasm/boya.jpg` ile kurulur. Ultra görüntü ayarında gerçek gölge ve ortam gölgesi açılır, telefonda varsayılan Yüksek ayarında kapalıdır.
- Temsili olanlar: araçlar, gemiler, yolcu uçakları, balonlar, ağaçlar, peri bacaları ve etiketi olmayan binaların yükseklikleri. Gerçek zamanlı trafik değildir. ILS göstergesi pist geometrisinden hesaplanır.

## Kaynaklar ve lisanslar

- Zemin, çatı ve taş dokuları: [Poly Haven](https://polyhaven.com) fotoğraflarından türetildi (CC0). Bina cepheleri, ağaçlar ve uçak boyası bu projede çizildi.
JSBSim (LGPL-2.1, https://github.com/JSBSim-Team/jsbsim, değiştirilmedi; köprü ve derleme betiği `wasm/` içinde), CesiumJS (Apache-2.0), Mapbox vector-tile ve pbf (BSD-3), earcut (ISC), arazi: Mapzen/AWS Terrain Tiles, uydu: Sentinel-2 cloudless 2016 / EOX, harita: OpenStreetMap (ODbL), OpenMapTiles, OpenFreeMap, pistler: OurAirports (kamu malı), hava: MET Norway (CC BY 4.0).
Yalnızca eğlence ve eğitim içindir; gerçek uçuş eğitimi veya seyrüsefer için kullanılamaz.
