// Ortak gürültü dokusu ve su gölgelendiricisi
const C = window.Cesium, N = 512;
export function noiseData() {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, out = [];
  const perlin = (f, oct) => { const o = new Float32Array(N * N); let amp = 1; for (let q = 0; q < oct; q++, f *= 2, amp *= .5) { const g = new Float32Array(f * f * 2); for (let i = 0; i < f * f; i++) { const a = rnd() * 6.2832; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
      for (let y = 0; y < N; y++) { const v = y / N * f, j = v | 0, b = v - j, wb = b * b * b * (b * (b * 6 - 15) + 10), j1 = (j + 1) % f; for (let x = 0; x < N; x++) { const u = x / N * f, i = u | 0, a = u - i, wa = a * a * a * (a * (a * 6 - 15) + 10), i1 = (i + 1) % f, d = (I, J, X, Y) => { const k = (J * f + I) * 2; return g[k] * X + g[k + 1] * Y; }; const t = d(i, j, a, b) * (1 - wa) + d(i1, j, a - 1, b) * wa, z = d(i, j1, a, b - 1) * (1 - wa) + d(i1, j1, a - 1, b - 1) * wa; o[y * N + x] += amp * (t * (1 - wb) + z * wb); } } } return o; };
  const worley = f => { const p = new Float32Array(f * f * 2).map(rnd), o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * f, v = y / N * f, i = u | 0, j = v | 0; let m = 9; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const I = (i + a + f) % f, J = (j + b + f) % f, k = (J * f + I) * 2, dx = i + a + p[k] - u, dy = j + b + p[k + 1] - v, d = dx * dx + dy * dy; if (d < m) m = d; } o[y * N + x] = 1 - Math.sqrt(m); } return o; };
  const eq = a => { const id = new Uint32Array(a.length).map((_, i) => i); const S = Float32Array.from(a).sort(), o = new Float32Array(a.length); for (const i of id) { let lo = 0, hi = S.length; while (lo < hi) { const m = lo + hi >> 1; S[m] < a[i] ? lo = m + 1 : hi = m; } o[i] = lo / S.length; } return o; }; // eşit dağılım: eşik = bulutluluk oranı
  const a = perlin(5, 5), w1 = worley(11), w2 = worley(26), base = eq(a.map((v, i) => v * 1.1 + w1[i] * .75 + w2[i] * .28)), det = eq(perlin(8, 5).map((v, i) => v)), w3 = worley(20), wave = perlin(10, 5), px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = wave[y * N + (x + 1) % N] - wave[i], dy = wave[((y + 1) % N) * N + x] - wave[i]; px[i * 4] = base[i] * 255; px[i * 4 + 1] = (det[i] * .6 + w3[i] * .4) * 255; px[i * 4 + 2] = 127.5 + dx * 1500; px[i * 4 + 3] = 127.5 + dy * 1500; }
  return px;
}
export function noiseTexture(context) { const t = new C.Texture({ context, width: N, height: N, source: { arrayBufferView: noiseData(), width: N, height: N }, flipY: false }); t.generateMipmap(); t.sampler = new C.Sampler({ wrapS: C.TextureWrap.REPEAT, wrapT: C.TextureWrap.REPEAT, minificationFilter: C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR, magnificationFilter: C.TextureMagnificationFilter.LINEAR }); return t; }
// xy: dünya metresi, V: göze doğru birim (ENU)
export const WATER = `
vec3 deniz(sampler2D nz, vec2 xy, vec3 V, float dist, float t, float wind, vec3 sun, vec3 sunC, vec3 haze, vec3 zen, float day){
 vec2 w=vec2(t*1.3,t*.9); vec2 a=(texture(nz,(xy+w)/384.).ba-.5)*1.2+(texture(nz,(xy.yx-w*1.7)/96.).ba-.5)+(texture(nz,(xy+w.yx*2.)/2048.).ba-.5)*.6+(texture(nz,(xy.yx+w*.8)/27.).ba-.5)*.8*(1.-smoothstep(100.,900.,dist));
 float rough=clamp(.07+wind*.015,.08,.55), f=1./(1.+dist/1800.); vec3 n=normalize(vec3(-a*rough*(.35+.65*f),1.));
 float c=max(dot(n,V),0.03); float F=.02+.98*pow(1.-c,5.); F=F/(1.+F*mix(.45,.95,smoothstep(400.,5000.,dist)));
 vec3 R=reflect(-V,n); R.z=abs(R.z); vec3 sky=mix(haze,zen,clamp(.12+R.z*1.8,0.,1.))*.92;
 float pat=texture(nz,xy/6144.).g; vec3 deep=mix(vec3(.018,.085,.115),vec3(.030,.135,.155),pat)*(.06+.94*day);
 vec3 col=mix(deep*(.55+.45*length(sunC)/1.6),sky,F*.85);
 float s=max(dot(R,sun),0.); col+=sunC*(pow(s,320.)*2.6*f+pow(s,60.)*.55)*step(0.,sun.z);
 float cap=smoothstep(14.,30.,wind)*smoothstep(.80,.93,texture(nz,(xy+w*2.)/210.).g)*smoothstep(.55,.8,texture(nz,xy/1330.).g); col=mix(col,vec3(.85)*(.05+.95*day),cap*.7*f);
 return col; }`;
