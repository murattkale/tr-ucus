import { AIRPORTS, PLACES, M2FT, bearing, offset, planeAt, onRunway } from './data.js';
import { heightmap, heightAt, mx, my, lonOf, latOf } from './elevation.js';
import { bridges, hitBridge, mk } from './bridges.js'; import { CAR_VS, CAR_FS } from './cars.js'; import { WATER } from './gl.js'; import { Traffic, walls } from './traffic.js';
const C = window.Cesium, D = Math.PI / 180;
const worker = new Worker(new URL('./city.worker.js', import.meta.url), { type: 'module' }); let seq = 0; const wait = new Map();
worker.onmessage = e => { if (e.data.err) console.warn('karo', e.data.err); wait.get(e.data.id)?.(e.data.r); wait.delete(e.data.id); };
worker.onerror = e => { console.error('Şehir işçisi çalışmadı: ' + e.message); wait.forEach(r => r(null)); wait.clear(); };
const ask = m => new Promise(r => { const id = ++seq; wait.set(id, r); worker.postMessage({ ...m, id }); });

const VS = `in vec3 position3DHigh; in vec3 position3DLow; in vec3 normal; in vec2 st; in vec4 color; in float batchId;
out vec3 v_n; out vec2 v_st; out vec4 v_c; out vec3 v_p;
void main(){ vec4 p=czm_computePosition(); v_p=(czm_modelViewRelativeToEye*p).xyz; v_n=czm_normal*normal; v_st=st; v_c=color; gl_Position=czm_modelViewProjectionRelativeToEye*p; }`;
const FS = `uniform sampler2D u_noise; uniform mat3 u_r; uniform vec2 u_xy; in vec3 v_n; in vec2 v_st; in vec4 v_c; in vec3 v_p; uniform float u_day; uniform vec3 u_sunC; uniform vec3 u_amb; uniform vec3 u_haze; uniform float u_t;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){ vec3 n=normalize(v_n); float d=length(v_p); vec3 c=v_c.rgb; vec3 em=vec3(0.); float nite=1.-smoothstep(.1,.55,u_day); vec3 V=-v_p/d; float cam=0.;
 if(v_st.y>-50.){ vec2 g=vec2(v_st.x/3.2,v_st.y/3.0); vec2 f=fract(g); vec2 id=floor(g); float aa=clamp(fwidth(g.x)+fwidth(g.y),0.,1.); float tip=h(floor(v_c.rg*60.));
  float x0=mix(.22,.10,step(.6,tip)),y0=mix(.30,.18,step(.8,tip)); float w=smoothstep(x0,x0+.05,f.x)*smoothstep(1.-x0,.95-x0,f.x)*smoothstep(y0,y0+.05,f.y)*smoothstep(.84,.79,f.y)*step(0.,v_st.y); float cer=smoothstep(x0-.07,x0-.03,f.x)*smoothstep(1.07-x0,1.03-x0,f.x)*smoothstep(y0-.08,y0-.04,f.y)*smoothstep(.91,.87,f.y)*step(0.,v_st.y)-w;
  float bal=step(.5,tip)*step(.55,h(vec2(id.x,3.)))*smoothstep(.0,.03,f.y)*smoothstep(.30,.27,f.y)*step(1.,id.y); float far=smoothstep(.35,.9,aa); w=mix(w,.26,far); cer=mix(cer,0.,far); bal=mix(bal,0.,far);
  float perde=h(id+17.); vec3 cm=mix(vec3(.10,.13,.17),vec3(.42,.40,.36),step(.72,perde)*.7); c*=.93+.07*h(id*1.7+3.)*(1.-far); c=mix(c,vec3(.90,.89,.86),cer*.55); c=mix(c,c*.70,bal); c=mix(c,cm,w*.85); cam=w*(1.-step(.72,perde)*.6); c*=mix(.66,1.,smoothstep(0.,7.,v_st.y));
  float lit=step(.62,h(id+floor(v_c.rg*50.))); vec3 lc=mix(vec3(1.,.70,.36),vec3(.92,.95,1.),step(.78,h(id+41.))); em=lc*w*lit*nite*.8+c*vec3(1.,.66,.34)*exp(-max(v_st.y,0.)/7.5)*nite*(.55+.6*h(floor(v_c.gb*40.))); }
 else if(v_st.y>-150.) em=c*vec3(1.,.70,.42)*nite*.05;
 if(v_st.y<-350.) { vec2 q=u_xy+(u_r*v_p).xy; float w=texture(u_noise,q/70.).g*.6+texture(u_noise,q/19.+u_t*.02).g*.4; if(w<1.-v_c.a*.72) discard; n=normalize(czm_normal*vec3(0.,0.,1.)); c=vec3(.86,.90,.92); } else if(v_st.y<-250.) em=vec3(.95,.20,.16)*nite*.95; else if(v_st.y<-150.) em=c*vec3(1.,.74,.44)*nite*.95*(.65+.35*n.z*-1.+.2);
 vec3 L=czm_lightDirectionEC; float l=max(dot(n,L),0.); vec3 up=normalize(czm_viewRotation*normalize(czm_viewerPositionWC)); float sky=.5+.5*dot(n,up);
 vec3 o=c*(u_sunC*l*.80+u_amb*(.36+.66*sky)); if(cam>0.){ float F=.05+.6*pow(1.-max(dot(n,V),0.),4.); vec3 R=reflect(-V,n); o=mix(o,u_haze*.9,F*cam); o+=u_sunC*pow(max(dot(R,L),0.),90.)*cam*1.2; } out_FragColor=vec4(o+em,1.); }`;
const WVS = `in vec3 position3DHigh; in vec3 position3DLow; in float batchId; out vec3 v_p; void main(){ vec4 p=czm_computePosition(); vec4 e=czm_modelViewRelativeToEye*p; v_p=e.xyz; e.xyz*=.9965; gl_Position=czm_projection*e; }`;
const LVS = `in vec3 position3DHigh; in vec3 position3DLow; in float batchId; out float v_a; out vec3 v_c; void main(){ vec4 p=czm_computePosition(); vec4 e=czm_modelViewRelativeToEye*p; float d=length(e.xyz); e.xyz*=.998; gl_Position=czm_projection*e; float s=1500./d; gl_PointSize=clamp(s,1.6,7.)*czm_pixelRatio; v_a=clamp(s*.9,.16,1.); float h=fract(sin(dot(position3DLow.xy,vec2(12.9898,78.233)))*43758.5453); v_c=h<.7?vec3(1.,.72,.38):vec3(1.,.90,.74); }`;
const LFS = `in float v_a; in vec3 v_c; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; out_FragColor=vec4(v_c*v_a*(1.25-r*.8),1.); }`;
const WU = 'uniform sampler2D u_noise; uniform float u_day; uniform vec3 u_sunC; uniform vec3 u_haze; uniform vec3 u_zen; uniform vec3 u_sun; uniform float u_t; uniform float u_wind; uniform mat3 u_r; uniform vec2 u_xy;\n';
const WFS = WU + 'in vec3 v_p;' + WATER + ` void main(){ vec3 e=u_r*v_p; float d=length(e); out_FragColor=vec4(deniz(u_noise,u_xy+e.xy,-e/d,d,u_t,u_wind,u_sun,u_sunC,u_haze,u_zen,u_day),1.); }`;
// Uzak deniz ve yakın zeminde ince doku
const GLOBE = WATER + `czm_material czm_getMaterial(czm_materialInput m){ czm_material o=czm_getDefaultMaterial(m); vec3 e=rr*(-m.positionToEyeEC); float d=length(e); vec2 xy=uxy.xy+e.xy;
 if(m.height<.04){ o.diffuse=deniz(nz,xy,-e/d,d,par.x,par.y,sun,sunC,haze,zen,par.z); o.alpha=smoothstep(3200.,4800.,d); if(par.z<.4) o.diffuse*=2.2; }
 else { float f=1.-smoothstep(300.,2600.,d); float g=(texture(nz,xy/61.).g-.5)*.6+(texture(nz,xy/13.).g-.5)*.4*(1.-smoothstep(100.,700.,d))+(texture(nz,xy/420.).r-.5)*.35; o.diffuse=g>0.?vec3(.70,.67,.56)*par.z:vec3(.10,.12,.07)*par.z; o.alpha=min(.38,abs(g))*f*par.w; }
 return o; }`;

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
  constructor(viewer, { googleKey, lite, sky, sun }) { this.sky = sky; this.sun = sun; this.v = viewer; this.s = viewer.scene; this.lite = lite; this.key = googleKey; this.tiles = new Map(); this.busy = 0; this.geoid = 0; this.papi = []; }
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
      this.v.imageryLayers.addImageryProvider({ tileWidth: 512, tileHeight: 512, maximumLevel: this.lite ? 16 : 17, minimumLevel: 0, tilingScheme: merc, rectangle: C.Rectangle.fromDegrees(25.5, 35.8, 45, 42.3), hasAlphaChannel: true, errorEvent, credit: new C.Credit('© OpenStreetMap, OpenMapTiles, OpenFreeMap', true), getTileCredits: () => undefined, pickFeatures: () => undefined, requestImage: (x, y, z) => z < 14 ? Promise.resolve(this.blank) : ask({ t: 'p', x, y, z, sun: this.sun }).then(r => { if (!r) throw Error('harita karosu alınamadı'); return r; }) });
      g.maximumScreenSpaceError = this.lite ? 2.6 : 1.9; g.tileCacheSize = this.lite ? 80 : 110;
      this.mat = new C.Appearance({ closed: false, translucent: false, renderState: { depthTest: { enabled: true }, depthMask: true, cull: { enabled: false } }, vertexShaderSource: VS, fragmentShaderSource: FS });
      const k = this.sky, app = (vs, fs, extra) => { const a = new C.Appearance({ closed: false, translucent: false, renderState: { depthTest: { enabled: true }, depthMask: true, cull: { enabled: false } }, vertexShaderSource: vs, fragmentShaderSource: fs }); a.uniforms = { u_day: 1, u_t: 0, u_sunC: k.sunC, u_amb: k.amb, u_haze: k.haze, ...extra }; return a; };
      this.xy = new C.Cartesian2(); this.mat = app(VS, FS, { u_noise: k.noise, u_r: k.r, u_xy: this.xy }); this.matCar = app(CAR_VS, CAR_FS); this.matLamp = app(LVS, LFS); this.matLamp.uniforms = {}; this.matSea = app(WVS, WFS, { u_noise: k.noise, u_zen: k.zen, u_sun: k.sunL, u_wind: 5, u_r: k.r, u_xy: this.xy });
      this.gm = new C.Material({ translucent: false, fabric: { uniforms: { nz: C.Material.DefaultImageId, rr: [1, 0, 0, 0, 1, 0, 0, 0, 1], uxy: { x: 0, y: 0 }, par: { x: 0, y: 0, z: 1, w: 1 }, sun: { x: 0, y: 0, z: 1 }, sunC: { x: 1, y: 1, z: 1 }, haze: { x: 1, y: 1, z: 1 }, zen: { x: 1, y: 1, z: 1 } }, source: GLOBE } }); this.gm.uniforms.nz = k.noise; g.material = this.gm;
    }
    if (!this.google) { for (const b of bridges()) { this.mesh(b, b.lat, b.lon); if (b.cars) this.mesh(b.cars, b.lat, b.lon, this.matCar); this.beacons(b); } const ex = await fetch('./extra.json').then(r => r.json()).catch(() => null); this.traffic = new Traffic(this, ex); this.extra = ex; }
  }
  beacons(b) { const L = (this.bc ??= [])[this.bc.length] = this.s.primitives.add(new C.PointPrimitiveCollection()); for (const [la, lo, m] of b.tops) L.add({ position: this.pos(la, lo, m), color: C.Color.RED, pixelSize: 5, scaleByDistance: new C.NearFarScalar(500, 1.2, 15000, .5) }); }
  setAir(day, w) { this.day = day; this.w = w; const k = this.sky; this.bc?.forEach(b => b.show = day < .6); const L = this.v.imageryLayers, br = (.07 + .93 * day) * (1 - k.ov * .15); if (L.length) { L.get(0).brightness = br; L.get(0).saturation = 1 - k.ov * .25; L.get(1).brightness = this.sun[2] ? 3.1 : br; } this.s.globe.baseColor = new C.Color(.36 * br, .38 * br, .31 * br); if (this.mat) for (const m of [this.mat, this.matCar, this.matSea]) m.uniforms.u_day = day; if (this.matSea) this.matSea.uniforms.u_wind = w.wind; }
  tick(dt) { const k = this.sky; if (!this.mat) return; const t = k.t; for (const m of [this.mat, this.matCar, this.matSea]) m.uniforms.u_t = t; const P = 98304, md = v => ((v % P) + P) % P; this.xy.x = md(k.world[0]); this.xy.y = md(k.world[1]); const u = this.gm.uniforms; u.uxy.x = this.xy.x; u.uxy.y = this.xy.y; for (let i = 0; i < 9; i++) u.rr[i] = k.r[i]; u.par.x = t; u.par.y = this.w?.wind ?? 0; u.par.z = this.day; for (const [a, b] of [['sun', k.sunL], ['sunC', k.sunC], ['haze', k.haze], ['zen', k.zen]]) { u[a].x = b.x; u[a].y = b.y; u[a].z = b.z; } this.traffic?.update(dt, t); }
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
    for (const [q, hd, ft] of [[a, ap.hdg + 180, a.ft], [b, ap.hdg, b.ft]]) for (let s = 30; s <= 720; s += 30) for (const t of s === 300 ? [-12, -8, -4, 0, 4, 8, 12] : [-1.5, 1.5]) add(offset(offset(q, hd, s), hd + 90, t), ft / 3.2808 + .8, '#fff7e0', 3.4);
    for (const [s, hd, f] of [[300, ap.hdg, 1], [ap.len - 300, ap.hdg + 180, -1]]) for (let i = 0; i < 4; i++) { const p = offset(offset(a, ap.hdg, s), hd - 90, w / 2 + 15 + i * 9); this.papi.push({ pt: add(p, planeAt(ap, s) + .6, '#ffffff', 6), lat: p.lat, lon: p.lon, m: planeAt(ap, s), hd, lim: [3.5, 3.17, 2.83, 2.5][3 - i], red: null }); }
    (this.lights ??= []).push(L); (this.rwPrims ??= []).push(pr);
  }
  // Yalnızca çevredeki pistler kurulur
  runways(lat, lon) { this.near = AIRPORTS.filter(a => Math.hypot(a.rw.a.lat - lat, a.rw.a.lon - lon) < .9); this.rebuild(); }
  rebuild() { for (const p of (this.rwPrims ?? []).concat(this.lights ?? [])) this.s.primitives.remove(p); this.rwPrims = []; this.lights = []; this.papi = []; this.near.forEach(x => this.runway(x)); this.setSocks(); }
  // Rüzgâr tulumu ve yer adları
  sock(ap) { if (!this.mat) return; const k = mk(), h = 7, sp = Math.min(1, (this.w?.wind ?? 0) / 16), dr = (1 - sp) * 1.25; k.beam([0, 0, -1], [0, 0, h], .18, .18, [235, 235, 235]); for (let i = 0; i < 5; i++) { const a = i / 5, b = (i + 1) / 5, L = 4.2, p = t => [L * t * Math.cos(dr), 0, h - L * t * Math.sin(dr)]; k.beam(p(a), p(b), 1 - a * .5, 1 - a * .5, i % 2 ? [245, 245, 240] : [230, 84, 22], -100, 1 - b * .5, 1 - b * .5); } const g = k.out(); for (const s of [330, ap.len - 330]) { const p = offset(offset(ap.rw.a, ap.hdg, s), ap.hdg + 90, ap.rw.w / 2 + 38), pr = this.mesh(g, p.lat, p.lon), q = new C.HeadingPitchRoll((((this.w?.dir ?? 0) + 180) - 90) * D, 0, 0); C.Transforms.headingPitchRollToFixedFrame(this.pos(p.lat, p.lon, planeAt(ap, s)), q, undefined, undefined, pr.modelMatrix); (this.socks ??= []).push(pr); } }
  setSocks() { this.socks?.forEach(p => this.s.primitives.remove(p)); this.socks = []; for (const ap of this.near) this.sock(ap); }
  names(on) { if (!this.lb) { this.lb = this.s.primitives.add(new C.LabelCollection({ scene: this.s })); for (const [t, la, lo, m] of PLACES) this.lb.add({ position: this.pos(la, lo, m), text: t, font: '600 15px "Avenir Next",system-ui,sans-serif', fillColor: C.Color.WHITE, outlineColor: C.Color.fromCssColorString('#0b1a26'), outlineWidth: 4, style: C.LabelStyle.FILL_AND_OUTLINE, horizontalOrigin: C.HorizontalOrigin.CENTER, verticalOrigin: C.VerticalOrigin.BOTTOM, translucencyByDistance: new C.NearFarScalar(3500, 1, 9000, 0), scaleByDistance: new C.NearFarScalar(600, 1, 9000, .7), distanceDisplayCondition: new C.DistanceDisplayCondition(60, 9000), disableDepthTestDistance: 0 }); } this.lb.show = on; }
  // Google verisinde elipsoit-deniz seviyesi farkını pistin kendisinden ölçer
  async calibrate(ap) { if (!this.google) return; try { const pts = [.2, .35, .5, .65, .8].map(k => C.Cartographic.fromDegrees(ap.rw.a.lon + (ap.rw.b.lon - ap.rw.a.lon) * k, ap.rw.a.lat + (ap.rw.b.lat - ap.rw.a.lat) * k));
      this.rwPrims.concat(this.lights).forEach(p => p.show = false); const r = await Promise.race([this.s.sampleHeightMostDetailed(pts), new Promise((_, n) => setTimeout(n, 20000))]);
      const e = r.map((c, i) => c.height - planeAt(ap, ap.len * [.2, .35, .5, .65, .8][i])).filter(Number.isFinite).sort((x, y) => x - y), m = e[e.length >> 1];
      if (Math.abs(m - ap.geoid) < 15) { this.geoid = m + .25; this.rebuild(); }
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
    for (const [k, t] of this.tiles) if (Math.hypot(t.x + .5 - X, t.y + .5 - Y) > R + 1.6 && t.done) { t.prims?.forEach(p => this.s.primitives.remove(p)); this.tiles.delete(k); }
  }
  mesh(r, lat, lon, mat = this.mat) { const A = (T, c, v, z) => new C.GeometryAttribute({ componentDatatype: C.ComponentDatatype[T], componentsPerAttribute: c, values: v, normalize: z });
    const geometry = new C.Geometry({ attributes: { position: A('DOUBLE', 3, r.pos), ...(r.nor && { normal: A('FLOAT', 3, r.nor) }), ...(r.st && { st: A('FLOAT', 2, r.st) }), ...(r.col && { color: A('UNSIGNED_BYTE', 4, r.col, true) }), ...(r.tan && { tangent: A('FLOAT', 3, r.tan), bitangent: A('FLOAT', 3, r.bit) }) }, indices: r.idx, primitiveType: r.idx ? C.PrimitiveType.TRIANGLES : C.PrimitiveType.POINTS, boundingSphere: C.BoundingSphere.fromVertices(r.pos) });
    return this.s.primitives.add(new C.Primitive({ asynchronous: false, compressVertices: false, allowPicking: false, modelMatrix: C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(lon, lat, 0)), geometryInstances: new C.GeometryInstance({ geometry }), appearance: mat })); }
  async build(x, y, lod) {
    const old = this.tiles.get(x + '/' + y), t = { x, y, lod, lat: latOf(y + .5, 14), lon: lonOf(x + .5, 14) }; this.tiles.set(x + '/' + y, t); this.busy++;
    try { const n = 33, d = await heightmap(x, y, 14, n), r = await ask({ t: 'b', x, y, lod, elev: { n, d } }); if (!r || r.part) t.again = r?.part ? performance.now() + 6000 : 0; if (r?.pos) { t.foot = r.foot; t.n = r.pos.length / 3; t.prims = []; if (r.idx.length) t.prims.push(this.mesh(r, t.lat, t.lon)); if (r.water) t.prims.push(this.mesh(r.water, t.lat, t.lon, this.matSea)); if (r.cars) t.prims.push(this.mesh(r.cars, t.lat, t.lon, this.matCar)); if (r.lamps && this.sun[2]) t.prims.push(this.mesh(r.lamps, t.lat, t.lon, this.matLamp)); }
    } catch (e) { console.warn('bina karosu', e); } finally { old?.prims?.forEach(p => this.s.primitives.remove(p)); t.done = true; this.busy--; } }
}
