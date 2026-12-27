import { AIRPORTS, M2FT, bearing, offset, planeAt, onRunway } from './data.js';
import { heightmap, heightAt, mx, my, lonOf, latOf } from './elevation.js';
import { bridges, hitBridge } from './bridges.js';
const C = window.Cesium, D = Math.PI / 180;
const worker = new Worker(new URL('./city.worker.js', import.meta.url), { type: 'module' }); let seq = 0; const wait = new Map();
worker.onmessage = e => { if (e.data.err) console.warn('karo', e.data.err); wait.get(e.data.id)?.(e.data.r); wait.delete(e.data.id); };
worker.onerror = e => { console.error('Şehir işçisi çalışmadı: ' + e.message); wait.forEach(r => r(null)); wait.clear(); };
const ask = m => new Promise(r => { const id = ++seq; wait.set(id, r); worker.postMessage({ ...m, id }); });

const VS = `in vec3 position3DHigh; in vec3 position3DLow; in vec3 normal; in vec2 st; in vec4 color; in float batchId;
out vec3 v_n; out vec2 v_st; out vec4 v_c; out vec3 v_p;
void main(){ vec4 p=czm_computePosition(); v_p=(czm_modelViewRelativeToEye*p).xyz; v_n=czm_normal*normal; v_st=st; v_c=color; gl_Position=czm_modelViewProjectionRelativeToEye*p; }`;
const FS = `in vec3 v_n; in vec2 v_st; in vec4 v_c; in vec3 v_p; uniform float u_day; uniform vec3 u_haze; uniform float u_vis;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){ vec3 n=normalize(v_n); float d=length(v_p); vec3 c=v_c.rgb; vec3 em=vec3(0.);
 if(v_st.y>-50.){ vec2 g=vec2(v_st.x/3.2,v_st.y/3.0); vec2 f=fract(g); vec2 id=floor(g); float aa=clamp(fwidth(g.x)+fwidth(g.y),0.,1.);
  float w=smoothstep(.22,.27,f.x)*smoothstep(.78,.73,f.x)*smoothstep(.28,.33,f.y)*smoothstep(.82,.77,f.y)*step(0.,v_st.y);
  w=mix(w,.26,smoothstep(.35,.9,aa)); c=mix(c,vec3(.17,.21,.25),w*.8); c*=mix(.75,1.,smoothstep(0.,5.,v_st.y));
  em=vec3(1.,.72,.38)*w*step(.62,h(id+floor(v_c.rg*50.)))*(1.-u_day)*.75; }
 if(v_st.y<-250.) em=vec3(.95,.20,.16)*(1.-u_day)*.95; else if(v_st.y<-150.) em=c*vec3(1.,.74,.44)*(1.-u_day)*.95*(.65+.35*n.z*-1.+.2);
 float l=max(dot(n,czm_lightDirectionEC),0.); vec3 up=normalize(czm_viewRotation*normalize(czm_viewerPositionWC)); float sky=.5+.5*dot(n,up);
 c*=mix(.035,1.,u_day)*(l*.72*vec3(1.05,1.,.92)+sky*.42*vec3(.86,.94,1.08)); c+=em; float k=1.-exp(-d*3.0/u_vis); out_FragColor=vec4(mix(c,u_haze,k),1.); }`;

function runwayTexture(ap) {
  const L = ap.len, W = ap.rw.w, c = document.createElement('canvas'); c.width = 256; c.height = 4096; const g = c.getContext('2d'), sx = 256 / W, sy = 4096 / L;
  g.fillStyle = '#4a4a4b'; g.fillRect(0, 0, 256, 4096);
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '20,20,20' : '130,130,130'},.10)`; g.fillRect(Math.random() * 256, Math.random() * 4096, 2 + Math.random() * 5, 8 + Math.random() * 60); }
  g.fillStyle = '#ecece6'; const R = (x, y, w, h) => g.fillRect((x + W / 2) * sx, y * sy, w * sx, h * sy);
  R(-W / 2 + 1, 0, .9, L); R(W / 2 - 1.9, 0, .9, L); for (let y = 90; y < L - 90; y += 50) R(-.45, y, .9, 30);
  const end = (flip, name) => { g.save(); if (flip) { g.translate(256, 4096); g.rotate(Math.PI); } // y=0: eşik
    for (let i = 0; i < 6; i++) { R(2.5 + i * 3.6, 6, 1.8, 30); R(-4.3 - i * 3.6, 6, 1.8, 30); } R(-12, 400, 6, 45); R(6, 400, 6, 45); for (const y of [150, 300]) { R(-13, y, 3, 22); R(10, y, 3, 22); }
    g.fillStyle = 'rgba(15,15,15,.35)'; g.fillRect(256 * .36, 280 * sy, 256 * .28, 420 * sy); g.fillStyle = '#ecece6';
    g.save(); g.translate(128, 66 * sy); g.scale(sx, -sy); g.scale(-1, 1); g.rotate(0); g.scale(1, 1.6); g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.scale(-1, 1); g.fillText(name.slice(0, 2), 0, 5); g.restore(); g.restore(); };
  end(false, ap.rw.a.n); end(true, ap.rw.b.n); return c; }

const lodOf = d => d < 1.25 ? 0 : d < 2.2 ? 1 : 2;
export class World {
  constructor(viewer, { googleKey, lite }) { this.v = viewer; this.s = viewer.scene; this.lite = lite; this.key = googleKey; this.tiles = new Map(); this.busy = 0; this.geoid = 0; this.papi = []; }
  async init() {
    const { s } = this, g = s.globe;
    if (this.key) {
      this.google = await C.Cesium3DTileset.fromUrl('https://tile.googleapis.com/v1/3dtiles/root.json?key=' + encodeURIComponent(this.key), { showCreditsOnScreen: true, maximumScreenSpaceError: this.lite ? 24 : 16, cacheBytes: 256 * 2 ** 20, maximumCacheOverflowBytes: 128 * 2 ** 20 });
      s.primitives.add(this.google); g.show = false; this.geoid = AIRPORTS[0].geoid; 
    } else {
      const merc = new C.WebMercatorTilingScheme();
      s.terrainProvider = new C.CustomHeightmapTerrainProvider({ width: 33, height: 33, tilingScheme: merc, callback: (x, y, l) => heightmap(x, y, l, 33), credit: new C.Credit('Arazi: Mapzen / AWS Terrain Tiles (SRTM, EU-DEM)', true) });
      this.v.imageryLayers.addImageryProvider(new C.UrlTemplateImageryProvider({ url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg', maximumLevel: 14, credit: new C.Credit('Sentinel-2 cloudless 2016, EOX (Copernicus Sentinel verisi 2016)', true) }));
      this.blank = Object.assign(document.createElement('canvas'), { width: 4, height: 4 });
      const errorEvent = new C.Event(); errorEvent.addEventListener(e => { if (e.timesRetried < 3) e.retry = new Promise(r => setTimeout(() => r(true), 3000 * (e.timesRetried + 1))); });
      this.v.imageryLayers.addImageryProvider({ tileWidth: 512, tileHeight: 512, maximumLevel: 16, minimumLevel: 0, tilingScheme: merc, rectangle: C.Rectangle.fromDegrees(25.5, 35.8, 45, 42.3), hasAlphaChannel: true, errorEvent, credit: new C.Credit('© OpenStreetMap, OpenMapTiles, OpenFreeMap', true), getTileCredits: () => undefined, pickFeatures: () => undefined, requestImage: (x, y, z) => z < 14 ? Promise.resolve(this.blank) : ask({ t: 'p', x, y, z }).then(r => { if (!r) throw Error('harita karosu alınamadı'); return r; }) });
      g.maximumScreenSpaceError = this.lite ? 2.6 : 1.9; g.tileCacheSize = this.lite ? 80 : 160;
      this.mat = new C.Appearance({ closed: false, translucent: false, renderState: { depthTest: { enabled: true }, depthMask: true, cull: { enabled: false } }, vertexShaderSource: VS, fragmentShaderSource: FS });
      this.mat.uniforms = { u_day: 1, u_haze: new C.Cartesian3(.7, .78, .86), u_vis: 40000 };
    }
    for (const ap of AIRPORTS) this.runway(ap);
    if (!this.google) for (const b of bridges()) this.mesh(b, b.lat, b.lon), this.beacons(b);
  }
  beacons(b) { const L = (this.bc ??= [])[this.bc.length] = this.s.primitives.add(new C.PointPrimitiveCollection()); for (const [la, lo, m] of b.tops) L.add({ position: this.pos(la, lo, m), color: C.Color.RED, pixelSize: 5, scaleByDistance: new C.NearFarScalar(500, 1.2, 15000, .5) }); }
  setAir(day, haze, vis) { this.day = day; this.bc?.forEach(b => b.show = day < .6); const L = this.v.imageryLayers; for (let i = 0; i < L.length; i++) L.get(i).brightness = .10 + .90 * day; this.s.globe.baseColor = new C.Color(.36 * (.1 + .9 * day), .38 * (.1 + .9 * day), .31 * (.1 + .9 * day)); const u = this.mat?.uniforms; if (u) { u.u_day = day; u.u_haze = new C.Cartesian3(haze.red, haze.green, haze.blue); u.u_vis = vis; } }
  // Deniz seviyesine göre metre -> sahne konumu
  pos(lat, lon, m, out) { return C.Cartesian3.fromDegrees(lon, lat, m + this.geoid, undefined, out); }
  runway(ap) {
    const { a, b, w } = ap.rw, P = [], S = [], I = [], n = 24, up = .12; const o = this.pos(a.lat, a.lon, 0), M = C.Transforms.eastNorthUpToFixedFrame(o), inv = C.Matrix4.inverseTransformation(M, new C.Matrix4()), t = new C.Cartesian3();
    for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { const p = offset({ lat: a.lat + (b.lat - a.lat) * i / n, lon: a.lon + (b.lon - a.lon) * i / n }, ap.hdg + 90, e * w / 2); this.pos(p.lat, p.lon, planeAt(ap, ap.len * i / n) + up, t); C.Matrix4.multiplyByPoint(inv, t, t); P.push(t.x, t.y, t.z); S.push(e < 0 ? 0 : 1, 1 - i / n); }
    for (let i = 0; i < n; i++) { const v = i * 2; I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); }
    const geo = new C.Geometry({ attributes: { position: new C.GeometryAttribute({ componentDatatype: C.ComponentDatatype.DOUBLE, componentsPerAttribute: 3, values: new Float64Array(P) }), normal: new C.GeometryAttribute({ componentDatatype: C.ComponentDatatype.FLOAT, componentsPerAttribute: 3, values: new Float32Array(P.map((_, i) => i % 3 === 2 ? 1 : 0)) }), st: new C.GeometryAttribute({ componentDatatype: C.ComponentDatatype.FLOAT, componentsPerAttribute: 2, values: new Float32Array(S) }) }, indices: new Uint16Array(I), primitiveType: C.PrimitiveType.TRIANGLES, boundingSphere: C.BoundingSphere.fromVertices(P) });
    const pr = this.s.primitives.add(new C.Primitive({ asynchronous: false, compressVertices: false, modelMatrix: M, geometryInstances: new C.GeometryInstance({ geometry: geo }), appearance: new C.MaterialAppearance({ faceForward: true, translucent: false, material: new C.Material({ fabric: { type: 'Image', uniforms: { image: runwayTexture(ap) } } }), renderState: { depthTest: { enabled: true }, polygonOffset: { enabled: true, factor: -4, units: -4 }, cull: { enabled: false } } }) }));
    const L = this.s.primitives.add(new C.PointPrimitiveCollection()); const add = (p, m, col, px) => L.add({ position: this.pos(p.lat, p.lon, m), color: C.Color.fromCssColorString(col), pixelSize: px, scaleByDistance: new C.NearFarScalar(200, 1.2, 9000, .35) });
    for (let s = 0; s <= ap.len; s += 60) for (const e of [-1, 1]) add(offset(offset(a, ap.hdg, s), ap.hdg + 90, e * (w / 2 + 2)), planeAt(ap, s) + .5, '#fff2cf', 4);
    for (let i = -8; i <= 8; i++) for (const [q, s, f] of [[a, -2, 1], [b, ap.len + 2, -1]]) add(offset(offset(a, ap.hdg, s), ap.hdg + 90, i * w / 17), planeAt(ap, s) + .4, i % 2 ? '#38ff6a' : '#ff3b30', 4);
    for (const [s, hd, f] of [[300, ap.hdg, 1], [ap.len - 300, ap.hdg + 180, -1]]) for (let i = 0; i < 4; i++) { const p = offset(offset(a, ap.hdg, s), hd - 90, w / 2 + 15 + i * 9); this.papi.push({ pt: add(p, planeAt(ap, s) + .6, '#ffffff', 8), lat: p.lat, lon: p.lon, m: planeAt(ap, s), hd, lim: [3.5, 3.17, 2.83, 2.5][3 - i], red: null }); }
    (this.lights ??= []).push(L); (this.rwPrims ??= []).push(pr);
  }
  // Google verisinde elipsoit-deniz seviyesi farkını pistin kendisinden ölçer
  async calibrate(ap) { if (!this.google) return; try { const pts = [.2, .35, .5, .65, .8].map(k => C.Cartographic.fromDegrees(ap.rw.a.lon + (ap.rw.b.lon - ap.rw.a.lon) * k, ap.rw.a.lat + (ap.rw.b.lat - ap.rw.a.lat) * k));
      this.rwPrims.concat(this.lights).forEach(p => p.show = false); const r = await Promise.race([this.s.sampleHeightMostDetailed(pts), new Promise((_, n) => setTimeout(n, 20000))]);
      const e = r.map((c, i) => c.height - planeAt(ap, ap.len * [.2, .35, .5, .65, .8][i])).filter(Number.isFinite).sort((x, y) => x - y), m = e[e.length >> 1];
      if (Math.abs(m - ap.geoid) < 15) { this.geoid = m + .25; for (const p of this.rwPrims.concat(this.lights)) this.s.primitives.remove(p); this.rwPrims = []; this.lights = []; this.papi = []; AIRPORTS.forEach(x => this.runway(x)); }
    } catch (e) { console.warn('kot ölçümü yapılamadı', e); } finally { this.rwPrims.concat(this.lights).forEach(p => p.show = true); } }
  ground(lat, lon) { // {m, water, rw}; Google'da çatılar da dahildir
    for (const ap of AIRPORTS) { const { s, t } = onRunway(ap, lat, lon); if (s > -80 && s < ap.len + 80 && Math.abs(t) < ap.rw.w / 2 + 40) return { m: planeAt(ap, s), rw: Math.abs(t) < ap.rw.w / 2 && s > 0 && s < ap.len ? ap : null, water: false }; }
    if (this.google) { const h = this.google.getHeight(C.Cartographic.fromDegrees(lon, lat, 0, this._c ??= new C.Cartographic()), this.s); if (h === undefined) return null; const m = h - this.geoid; return { m, water: m < .8 }; }
    const m = heightAt(lat, lon); return m === null ? null : { m, water: m < .3 };
  }
  hitBuilding(lat, lon, m) { if (this.google) return false; const hb = hitBridge(lat, lon, m); if (hb) return hb; const x = mx(lon, 14) | 0, y = my(lat, 14) | 0, t = this.tiles.get(x + '/' + y); if (!t?.foot) return false; const e = (lon - t.lon) * D * 6378137 * Math.cos(t.lat * D), n = (lat - t.lat) * D * 6378137, f = t.foot; for (let i = 0; i < f.length; i += 5) if (e > f[i] - 2 && n > f[i + 1] - 2 && e < f[i + 2] + 2 && n < f[i + 3] + 2 && m < f[i + 4]) return true; return false; }
  update(lat, lon, m) {
    for (const p of this.papi) { const dy = (lat - p.lat) * D * 6378137, dx = (lon - p.lon) * D * 6378137 * Math.cos(lat * D), d = Math.hypot(dx, dy), red = Math.atan2(m - p.m, d) / D < p.lim, vis = Math.cos(Math.atan2(-dx, -dy) - p.hd * D) > .3; if (vis !== p.vis) p.pt.show = p.vis = vis; if (red !== p.red) { p.red = red; p.pt.color = red ? C.Color.fromCssColorString('#ff2418') : C.Color.WHITE; } }
    if (this.google) return; const X = mx(lon, 14), Y = my(lat, 14), R = 3, need = [];
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const x = (X | 0) + i, y = (Y | 0) + j, d = Math.hypot(x + .5 - X, y + .5 - Y); const T = this.tiles.get(x + '/' + y); if (d < R + .3 && (!T || (T.done && (T.lod > lodOf(d + .25) || T.again && performance.now() > T.again)))) need.push([d, x, y]); }
    this.more = need.length > 2; need.sort((a, b) => a[0] - b[0]); for (const [, x, y] of need) { if (this.busy > 2) break; this.build(x, y, lodOf(Math.hypot(x + .5 - X, y + .5 - Y))); }
    for (const [k, t] of this.tiles) if (Math.hypot(t.x + .5 - X, t.y + .5 - Y) > R + 1.6 && t.done) { if (t.prim) this.s.primitives.remove(t.prim); this.tiles.delete(k); }
  }
  mesh(r, lat, lon) { const A = (T, c, v, z) => new C.GeometryAttribute({ componentDatatype: C.ComponentDatatype[T], componentsPerAttribute: c, values: v, normalize: z });
    const geometry = new C.Geometry({ attributes: { position: A('DOUBLE', 3, r.pos), normal: A('FLOAT', 3, r.nor), st: A('FLOAT', 2, r.st), color: A('UNSIGNED_BYTE', 4, r.col, true) }, indices: r.idx, primitiveType: C.PrimitiveType.TRIANGLES, boundingSphere: C.BoundingSphere.fromVertices(r.pos) });
    return this.s.primitives.add(new C.Primitive({ asynchronous: false, compressVertices: false, allowPicking: false, modelMatrix: C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(lon, lat, 0)), geometryInstances: new C.GeometryInstance({ geometry }), appearance: this.mat })); }
  async build(x, y, lod) {
    const old = this.tiles.get(x + '/' + y), t = { x, y, lod, lat: latOf(y + .5, 14), lon: lonOf(x + .5, 14) }; this.tiles.set(x + '/' + y, t); this.busy++;
    try { const n = 33, d = await heightmap(x, y, 14, n), r = await ask({ t: 'b', x, y, lod, elev: { n, d } }); if (!r || r.part) t.again = r?.part ? performance.now() + 6000 : 0; if (r?.pos) { t.foot = r.foot; t.n = r.pos.length / 3; t.prim = this.mesh(r, t.lat, t.lon); }
    } catch (e) { console.warn('bina karosu', e); } finally { if (old?.prim) this.s.primitives.remove(old.prim); t.done = true; this.busy--; } }
}
