// Uçuş modelini 172P uçuş el kitabı değerleriyle karşılaştırır (2400 lb, deniz seviyesi, ISA).
import fs from 'node:fs';
import createModule from '../src/jsbsim.js';
import { FDM_FILES, mountFdm } from '../src/fdm-files.js';
const M = await createModule({ print() {}, printErr: s => process.env.V && console.error(s) });
mountFdm(M.FS, Object.fromEntries(FDM_FILES.map(f => [f, fs.readFileSync(new URL('../public/fdm/' + f, import.meta.url), 'utf8')])));
const DT = 1 / 120, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function make({ h = 3000, kt = 80, flap = 0, thr = 1, ground = false, terrain = 0 }) {
  const s = new M.Sim(); if (!s.load('c172tr', DT)) throw Error('model yüklenmedi');
  s.set('ic/lat-geod-deg', 41); s.set('ic/long-gc-deg', 28.8); s.set('ic/terrain-elevation-ft', terrain);
  if (ground) s.set('ic/h-agl-ft', 4.9); else { s.set('ic/h-sl-ft', h); }
  s.set('ic/vc-kts', ground ? 0 : kt); s.set('ic/gamma-deg', 0); s.set('ic/psi-true-deg', 50);
  s.set('fcs/flap-cmd-norm', flap / 30);
  if (!s.runIC()) throw Error('IC');
  s.set('fcs/mixture-cmd-norm', 1); s.set('fcs/throttle-cmd-norm', thr); s.set('propulsion/magneto_cmd', 3); s.startEngine();
  return s;
}
const G = (s, p) => s.get(p), D = 57.29578;
// basit otopilot: yatış sıfır, hız / irtifa / yunuslama tutma
function fly(s, sec, mode, target, cb) {
  s.I ??= 0;
  for (let i = 0; i < sec * 120; i++) {
    const phi = G(s, 'attitude/phi-rad'), p = G(s, 'velocities/p-rad_sec'), th = G(s, 'attitude/theta-rad') * D, q = G(s, 'velocities/q-rad_sec') * D;
    s.set('fcs/aileron-cmd-norm', clamp(-2 * phi - .6 * p, -1, 1));
    s.set('fcs/rudder-cmd-norm', clamp(4 * G(s, 'aero/beta-rad') - 1.5 * G(s, 'velocities/r-rad_sec'), -1, 1));
    let t = target;
    if (mode === 'speed') { const e = G(s, 'velocities/vc-kts') - target; s.J = clamp((s.J ?? 5) + e * DT * .25, -15, 20); t = clamp(s.J + e * .8 - .0 , -15, 20); }
    if (mode === 'alt') { const e = target - G(s, 'position/h-sl-ft'); s.J = clamp((s.J ?? 2) + e * DT * .01, -8, 14); t = clamp(s.J + e * .05 - G(s, 'velocities/h-dot-fps') * .15, -10, 14); }
    const e = t - th; s.I = clamp(s.I + e * DT * .05, -1, 1);
    s.set('fcs/elevator-cmd-norm', clamp(-(e * .06 + s.I) + q * .03, -1, 1));
    if (!s.run(1)) throw Error('fizik durdu');
    if (cb?.(i * DT)) return i * DT;
  }
}
const rows = []; let bad = 0;
const check = (n, v, lo, hi, poh) => { const ok = v >= lo && v <= hi; bad += !ok; rows.push({ ölçüm: n, model: +v.toFixed(1), 'el kitabı': poh, sonuç: ok ? 'TAMAM' : 'SAPMA' }); };

{ const s = make({ h: 1000, kt: 115 }); console.log('ağırlık', G(s, 'inertia/weight-lbs').toFixed(0), 'cg-x', G(s, 'inertia/cg-x-in').toFixed(1));
  fly(s, 100, 'alt', 1000); check('Azami düz uçuş hızı 1000 ft (KTAS)', G(s, 'velocities/vtrue-kts'), 119, 127, 123); check('  devir (RPM)', G(s, 'propulsion/engine/propeller-rpm'), 2580, 2780, 2700); }
{ const s = make({ h: 500, kt: 76 }); fly(s, 40, 'speed', 76); let h0 = G(s, 'position/h-sl-ft'); fly(s, 20, 'speed', 76);
  check('Tırmanma 76 kt (ft/dk)', (G(s, 'position/h-sl-ft') - h0) * 3, 630, 770, 700); }
{ const s = make({ h: 4000, kt: 65, thr: 0 }); fly(s, 40, 'speed', 65); const h0 = G(s, 'position/h-sl-ft'); let d = 0; fly(s, 40, 'speed', 65, () => { d += G(s, 'velocities/vtrue-fps') * DT; });
  check('Süzülüş oranı 65 kt', d / (h0 - G(s, 'position/h-sl-ft')), 8, 10.5, 9.1); }
for (const [flap, lo, hi, poh] of [[0, 48, 54, 51], [30, 43, 49, 46]]) {
  const s = make({ h: 4000, kt: 65, thr: 0, flap }); fly(s, 12, 'speed', 62); let min = 999, th = G(s, 'attitude/theta-rad') * D, maxA = 0;
  fly(s, 60, 'alt', G(s, 'position/h-sl-ft'), () => { min = Math.min(min, G(s, 'velocities/vc-kts')); maxA = Math.max(maxA, G(s, 'aero/alpha-deg')); return maxA > 18; });
  check(`Stall hızı flap ${flap} (KCAS)`, min, lo, hi, poh); }
{ const s = make({ ground: true, thr: 0 }); s.set('fcs/left-brake-cmd-norm', 1); s.set('fcs/right-brake-cmd-norm', 1); fly(s, 4, 'pitch', 0); s.set('fcs/throttle-cmd-norm', 1); fly(s, 4, 'pitch', 0);
  check('Yerde sabit tam gaz (RPM)', G(s, 'propulsion/engine/propeller-rpm'), 2280, 2440, '2300-2420');
  s.set('fcs/left-brake-cmd-norm', 0); s.set('fcs/right-brake-cmd-norm', 0); let d = 0; s.I = 0;
  const lift = t => { d += G(s, 'velocities/vg-fps') * DT; return G(s, 'position/h-agl-ft') > 8 && !G(s, 'gear/unit[1]/WOW'); };
  let T = 0; while (T < 60) { const v = G(s, 'velocities/vc-kts'); T += .1; if (fly(s, .1, 'pitch', v > 50 ? 9 : 1, lift) !== undefined) break; }
  check('Kalkış koşusu (ft)', d, 750, 1080, 890); }
{ const s = make({ ground: true, thr: 0 }); s.set('fcs/left-brake-cmd-norm', 1); s.set('fcs/right-brake-cmd-norm', 1); fly(s, 10, 'pitch', 0);
  check('Rölanti (RPM)', G(s, 'propulsion/engine/propeller-rpm'), 500, 850, '600-800'); check('  park halinde kayma (kt)', G(s, 'velocities/vg-fps'), 0, .1, 0); }
console.table(rows); console.log(bad ? `${bad} sapma` : 'Hepsi el kitabı aralığında'); process.exitCode = bad ? 1 : 0;
