import createModule from './jsbsim.js'; import { FDM_FILES, mountFdm } from './fdm-files.js'; import { M2FT } from './data.js'; import { UCAKLAR } from './ucaklar.js';
export const DT = 1 / 120; const D = 57.29578, cl = (x, a, b) => Math.min(b, Math.max(a, x));
let M;
export async function initFdm(read) { M = await createModule({ print() {}, printErr() {} }); const f = {}; await Promise.all(FDM_FILES.map(async p => f[p] = await read(p))); mountFdm(M.FS, f); }
export class Sim {
  constructor(o) { // o: {lat,lon,hdg,ground(m)|ft,kt,flap,wind,gust,assist}
    const u = this.u = o.ucak ?? UCAKLAR[0]; this.assist = o.assist; this.s = new M.Sim(); if (!this.s.load(u.fdm, DT)) throw Error('Uçuş modeli yüklenemedi');
    const s = this.s, terr = (o.groundM ?? 0) * M2FT, air = o.ft !== undefined; this.running = true; this.acc = 0; this.ap = null; this.ei = 0; this.trim = 0; this.eleI = 0;
    s.set('ic/lat-geod-deg', o.lat); s.set('ic/long-gc-deg', o.lon); s.set('ic/terrain-elevation-ft', terr);
    air ? s.set('ic/h-sl-ft', o.ft) : s.set('ic/h-agl-ft', u.yer); s.set('ic/psi-true-deg', o.hdg); const hw = (o.wind?.kt ?? 0) * Math.cos(((o.wind?.dir ?? 0) - o.hdg) / D); s.set('ic/vc-kts', air ? Math.max(45, o.kt - hw) : 0); /* gösterge hızı rüzgârla birlikte o.kt olur */ s.set('ic/gamma-deg', o.gamma ?? 0); if (!air) s.set('ic/theta-deg', u.tetaYer); else if (u.jet) s.set('ic/alpha-deg', o.alfa ?? 3); if (u.jet) { const t = !air || o.takim ? 1 : 0; s.set('gear/gear-cmd-norm', t); s.set('gear/gear-pos-norm', t); }
    this.in = { pitch: 0, roll: 0, yaw: 0, thr: air ? o.thr ?? .65 : 0, flap: o.flap ?? 0, brake: !air, mix: 1, trim: 0, takim: !air || !!o.takim, hfren: false }; s.set('fcs/flap-cmd-norm', this.in.flap / 30);
    s.set('simulation/randomseed', o.seed ?? 1 + Math.floor(Math.random() * 1e6)); if (!s.runIC()) throw Error('Başlangıç durumu kurulamadı');
    this.gust = o.gust ?? 0; if (o.temp !== undefined) { s.set('atmosphere/delta-T', (o.temp - 15) * 1.8); s.set('atmosphere/P-sl-psf', o.press * 2.08854); } this.wind(o.wind ?? { dir: 0, kt: 0 }, o.gust ?? 0); s.set('fcs/mixture-cmd-norm', 1); s.set('fcs/throttle-cmd-norm', this.in.thr); s.set('propulsion/magneto_cmd', 3); s.startEngine(); s.set('fcs/flap-pos-deg', this.in.flap);
    this.st = this.read(); this.prev = this.st; if (air) { this.tgtPitch = this.st.theta; } if (u.jet) { s.set('propulsion/fuel_freeze', this.assist === 'gercek' ? 0 : 1); this.gamT = o.gamma ?? 0; this.hf = 0; }
  }
  get(p) { return this.s.get(p); }
  wind(w, turb) { const v = w.kt * 1.68781, r = (w.dir + 180) / D; this.s.set('atmosphere/wind-north-fps', v * Math.cos(r)); this.s.set('atmosphere/wind-east-fps', v * Math.sin(r));
    this.s.set('atmosphere/turb-type', turb ? 3 : 0); this.s.set('atmosphere/turbulence/milspec/windspeed_at_20ft_AGL-fps', w.kt * 1.688); this.s.set('atmosphere/turbulence/milspec/severity', turb); }
  read() { const g = p => this.s.get(p); return { lat: g('position/lat-geod-deg'), lon: g('position/long-gc-deg'), m: g('position/h-sl-ft') / M2FT, phi: g('attitude/phi-rad') * D, theta: g('attitude/theta-rad') * D, psi: g('attitude/psi-rad') * D }; }
  info() { const g = p => this.s.get(p); return { ias: g('velocities/vc-kts'), gs: g('velocities/vg-fps') / 1.68781, hiz: Math.hypot(g('velocities/vg-fps'), g('velocities/h-dot-fps')) * 1.09728, alt: g('position/h-sl-ft'), agl: g('position/h-agl-ft'), vs: g('velocities/h-dot-fps') * 60, rpm: this.u.jet ? g('propulsion/engine/n1') * 25 : g('propulsion/engine/propeller-rpm'), n1: this.u.jet ? g('propulsion/engine/n1') : 0, ab: this.u.ab ? cl(g('fcs/throttle-pos-norm') - 1, 0, 1) * (g('propulsion/engine/n2') > 96) : 0, jet: !!this.u.jet, mach: g('velocities/mach'), g: g('accelerations/Nz'), takim: this.u.jet ? g('gear/gear-pos-norm') : 1, hfren: this.u.jet ? g('fcs/speedbrake-pos-norm') : 0, alpha: g('aero/alpha-deg'), beta: g('aero/beta-deg'), r: g('velocities/psidot-rad_sec') * D, ny: -g('accelerations/a-pilot-y-ft_sec2') / 32.17, nz: -g('accelerations/Nz') , wow: !!(g('gear/unit[1]/WOW') || g('gear/unit[2]/WOW')), hard: [3, 4, 5, 6, 7, 8, 9].some(i => g(`gear/unit[${i}]/WOW`)), nose: !!g('gear/unit[0]/WOW'), flap: g('fcs/flap-pos-deg'), fuel: g('propulsion/total-fuel-lbs') / 6, de: g('fcs/elevator-pos-rad'), da: g('fcs/aileron-pos-rad'), dr: g('fcs/rudder-pos-rad'), eng: !!g('propulsion/engine/set-running') }; }
  // Jetlerde bilgisayarlı kumanda: levye yatış hızı ve g ister; hücum açısı ve g sınırı korunur
  jet() {
    const s = this.s, i = this.in, u = this.u, g = p => s.get(p), phi = g('attitude/phi-rad'), th = g('attitude/theta-rad') * D, p = g('velocities/p-rad_sec') * D, q = g('velocities/q-rad_sec') * D, r = g('velocities/r-rad_sec') * D, vc = g('velocities/vc-kts'), V = Math.max(60, g('velocities/vt-fps')), al = g('aero/alpha-deg'), be = g('aero/beta-deg'), hd = g('velocities/h-dot-fps'), wow = g('gear/unit[1]/WOW') || g('gear/unit[2]/WOW'), easy = this.assist === 'kolay' || this.ap;
    const G = 32.17, gam = Math.asin(cl(hd / V, -1, 1)) * D, qs = cl((u.ref / Math.max(vc, 60)) ** 2, .12, 6), nz = g('accelerations/Nz'); this.nzf = (this.nzf ?? 1) + (nz - (this.nzf ?? 1)) * .15; let pc, qc;
    if (easy && !wow) { let bank = i.roll * u.yatis; if (this.ap) { const e = ((this.ap.hdg - g('attitude/psi-rad') * D + 540) % 360) - 180, L = Math.min(u.apYatis, Math.max(8, vc * .16)); bank = cl(e * 1.6, -L, L); } pc = cl((bank - phi * D) * 2.2, -u.pmax, u.pmax); } else pc = i.roll * u.pmax * cl(vc / u.ref + .3, .4, 1);
    if (wow) { this.gamT = Math.max(0, gam); const T = u.tetaKalk; qc = i.pitch > .03 ? Math.min(i.pitch * 5, (T - th) * 1.5) : i.pitch * 5 - th * .8; if (vc < 60) this.ei = 0; }
    else { let n; const cg = Math.cos(gam / D), cp = Math.cos(phi);
      if (easy) { const gL = u.gam * cl((vc - u.kon * .85) / (u.kon * .35), 0, 1); /* hız azalınca tırmanış açısı sınırlanır */ if (this.ap) { const lim = Math.min(u.gam, 14); this.gamT = cl((this.ap.alt - g('position/h-sl-ft')) * .10 * G / V * 1.2 * D / 20, -Math.min(lim, 7), lim) ; if (vc < u.kon) this.gamT = Math.min(this.gamT, 1); } else { this.gamT = cl(this.gamT + i.pitch * u.gamHiz * DT, Math.max(-u.gam, gam - 8), Math.min(gL, gam + 8)); }
        const gd = cl((this.gamT - gam) * 1.1 + (this.ap || (i.pitch > 0 && gam > gL) ? 0 : i.pitch * u.gamHiz), -30, 30) / D; n = (cg + V * gd / G) / Math.max(.2, cp); }
      else n = cg * cp + (i.pitch > 0 ? i.pitch * (u.g[1] - 1) : i.pitch * (1 - u.g[0]));
      n = cl(n, u.g[0], u.g[1]); qc = (G / V * (n - cg * cp) + (n - this.nzf) * .06 * Math.min(1, 900 / V)) * D;
      const aM = u.alfa; qc = Math.min(qc, (aM - al) * 1.8); qc = Math.max(qc, (-8 - al) * 1.8); }
    const eq = qc - q; this.ei = cl(this.ei + eq * u.kiq * qs * DT, -1, 1); const de = cl(-(eq * u.kq * qs + this.ei), -1, 1); const ep = pc - p; this.ai = wow ? 0 : cl((this.ai ?? 0) + ep * u.kp * .5 * qs * DT, -.3, .3); const da = cl(ep * u.kp * qs + this.ai, -1, 1);
    const psid = g('velocities/psidot-rad_sec') * D; let dr; if (!wow) dr = cl(i.yaw * .6 + (be * .05 - (r - Math.cos(phi) * Math.cos(th / D) * psid) * .02) * Math.min(1.5, qs), -1, 1); else dr = cl(i.yaw * cl(90 / Math.max(vc, 1), .15, 1) + (Math.abs(i.yaw) < .05 && this.rwHdg !== undefined ? cl((((this.rwHdg - g('attitude/psi-rad') * D + 540) % 360) - 180) * .1, -.4, .4) : 0) - r * .03, -1, 1);
    s.set('fcs/aileron-cmd-norm', da); s.set('fcs/elevator-cmd-norm', de); s.set('fcs/rudder-cmd-norm', dr); s.set('fcs/steer-cmd-norm', dr);
    const t = u.ab ? (i.thr <= .8 ? i.thr / .8 : 1 + (i.thr - .8) / .2) : i.thr * cl(Math.min((u.vmo - vc) * .06, (u.mmo - g('velocities/mach')) * 25), .0, 1); for (let k = 0; k < u.motor; k++) s.set(`fcs/throttle-cmd-norm[${k}]`, this.motorYok ? 0 : t);
    if (wow && vc > 60 && i.thr < .1) this.hf = 1; else if (!wow || i.thr > .2) this.hf = 0; // inişte frenler kendiliğinden açılır
    s.set('fcs/speedbrake-cmd-norm', i.hfren || this.hf ? 1 : 0); s.set('gear/gear-cmd-norm', i.takim || wow ? 1 : 0); s.set('fcs/flap-cmd-norm', u.otoFlap ? (g('gear/gear-pos-norm') > .5 && vc < 300 ? 20 / 30 : 0) : i.flap / 30);
    const b = i.brake || (this.hf && i.thr < .05 && vc < 130 && this.assist === 'kolay') ? 1 : 0; s.set('fcs/left-brake-cmd-norm', b); s.set('fcs/right-brake-cmd-norm', b);
  }
  control() {
    if (this.u.jet) return this.jet();
    const s = this.s, i = this.in, phi = s.get('attitude/phi-rad') * D, th = s.get('attitude/theta-rad') * D, p = s.get('velocities/p-rad_sec'), q = s.get('velocities/q-rad_sec') * D, r = s.get('velocities/r-rad_sec'), v = s.get('velocities/vc-kts'), wow = s.get('gear/unit[1]/WOW') || s.get('gear/unit[2]/WOW');
    let da = i.roll, de = -i.pitch, dr = i.yaw; const easy = this.assist === 'kolay', qs = cl((80 / Math.max(v, 45)) ** 2, .4, 2.2);
    if (this.ap && !wow) { // otopilot: yön ve irtifa tutma
      let e = ((this.ap.hdg - s.get('attitude/psi-rad') * D + 540) % 360) - 180; const bank = cl(e * 1.2, -20, 20); da = cl((bank - phi) * .03 * qs - p * .5, -1, 1);
      const vsT = cl((this.ap.alt - s.get('position/h-sl-ft')) * .12, -8.5, v > 68 ? 8.5 : 0), ve = vsT - s.get('velocities/h-dot-fps'); this.api = cl((this.api ?? th) + ve * DT * .10, -8, 11); const t = cl(this.api + ve * .25, -9, 12); this.ei = cl(this.ei + (t - th) * DT * .04, -.8, .8); de = cl(-((t - th) * .05 + this.ei) + q * .03, -1, 1);
    } else if (easy && !wow && v > 35) { // kolay: levye yatış ve yunuslama açısı ister
      da = cl((i.roll * 40 - phi) * .035 * qs - p * .5, -1, 1);
      this.tgtPitch = cl((this.tgtPitch ?? th) + (Math.abs(i.pitch) > .04 ? i.pitch * 9 * DT : 0), Math.max(-14, th - 3), Math.min(16, th + 3)); let t = this.tgtPitch; const a = s.get('aero/alpha-deg'); if (a > 11) t -= (a - 11) * 1.6;
      this.ei = cl(this.ei + (t - th) * DT * .16, -.8, .8); de = cl(-((t - th) * .12 * qs + this.ei + i.pitch * .22) + q * .045 * qs, -1, 1);
    } else { this.tgtPitch = th; this.ei = i.trim ? -i.trim * .35 : cl(this.ei * .999, -.4, .4); this.api = undefined; }
    if (this.assist !== 'gercek') { // otomatik dümen
      if (!wow) dr = cl(i.yaw + s.get('aero/beta-rad') * 4 - (r - s.get('velocities/psidot-rad_sec')) * .4, -1, 1);
      else dr = cl(i.yaw + (Math.abs(i.yaw) < .05 && this.rwHdg !== undefined ? cl((((this.rwHdg - s.get('attitude/psi-rad') * D + 540) % 360) - 180) * .12, -.5, .5) - r * 1.2 : 0), -1, 1); }
    s.set('fcs/aileron-cmd-norm', da); s.set('fcs/elevator-cmd-norm', de); s.set('fcs/rudder-cmd-norm', dr); s.set('fcs/pitch-trim-cmd-norm', -i.trim * .35);
    s.set('fcs/steer-cmd-norm', dr); s.set('fcs/throttle-cmd-norm', i.thr); s.set('fcs/mixture-cmd-norm', this.assist === 'gercek' ? i.mix : 1); s.set('fcs/flap-cmd-norm', i.flap / 30);
    const b = i.brake ? 1 : 0; s.set('fcs/left-brake-cmd-norm', b); s.set('fcs/right-brake-cmd-norm', b);
  }
  ground(m) { this.s.set('position/terrain-elevation-asl-ft', m * M2FT); }
  step(dt) { this.acc = Math.min(this.acc + dt, .12); this.td = 0; while (this.acc >= DT) { this.control(); const vs = this.s.get('velocities/h-dot-fps'), w = this.w; this.prev = this.st; if (!this.s.run(1)) throw Error('Fizik motoru durdu'); this.st = this.read(); this.w = !!(this.s.get('gear/unit[1]/WOW') || this.s.get('gear/unit[2]/WOW')); if (this.w && w === false && !this.td) this.td = vs * 60; this.acc -= DT; }
    const k = this.acc / DT, a = this.prev, b = this.st, o = {}; for (const n of ['lat', 'lon', 'm', 'theta']) o[n] = a[n] + (b[n] - a[n]) * k; for (const n of ['phi', 'psi']) o[n] = a[n] + ((b[n] - a[n] + 540) % 360 - 180) * k; return o; }
  free() { this.s.delete(); }
}
