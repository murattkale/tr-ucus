// Akıcılık denetimi: sanal ekran kartlarıyla (piksel yükü -> kare süresi)
import { Tempo } from '../src/tempo.js'; let kotu = 0; const ok = (n, v, x = '') => { console.log(v ? 'TAMAM ' : 'HATA  ', n, x); if (!v) kotu++; };
const run = (yuk, sn, taban = 16.67) => { let k = 1, d = 0, n = 0; const t = new Tempo((a, b) => { if (a !== k || b !== d) n++; k = a; d = b; }); let s = 0, ms = 0, son = []; while (s < sn) { const g = yuk(k, d, s); ms = Math.max(1, Math.ceil(g / taban - .02)) * taban; t.tick(ms / 1000); s += ms / 1000; if (s > sn - 10) son.push(ms); } return { k, d, n, ms: son.reduce((a, b) => a + b) / son.length, t }; };
let r = run(k => 3 + 10 * k * k, 120); ok('hızlı cihaz: ölçek tam kalır', r.k === 1 && r.n === 0);
r = run(k => 4 + 22 * k * k, 200); ok('orta cihaz: 60 kareye iner', r.ms < 18 && r.k > .6, `ölçek ${r.k.toFixed(2)}, ${r.ms.toFixed(1)} ms, ${r.n} değişim`); ok('sürekli değişmez', r.n < 9, r.n);
r = run((k, d) => (8 + 60 * k * k) * (1 - d * .2), 120); ok('zayıf cihaz: sabit 30 kare', r.ms < 34 && r.k > .5 && r.k < .8, `ölçek ${r.k.toFixed(2)}, ${r.ms.toFixed(1)} ms`); r = run((k, d) => (15 + 90 * k * k) * (1 - d * .2), 150); ok('çok zayıf cihaz: ayrıntı da azalır', r.d > 0 && r.ms < 34, `ölçek ${r.k.toFixed(2)}, kademe ${r.d}, ${r.ms.toFixed(1)} ms`);
r = run(() => 8, 60, 33.33); ok('düşük güç modu: çözünürlük boşuna düşmez', r.k === 1, `hedef ${r.t.hedef.toFixed(1)}`);
r = run((k, d, s) => (s < 40 ? 30 : 11) * k * k, 300); ok('yük geçince geri yükselir', r.k > .95, r.k.toFixed(2));
process.exit(kotu ? 1 : 0);
