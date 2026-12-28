import createModule from './jsbsim.js'; import { FDM_FILES, mountFdm } from './fdm-files.js'; import { M2FT } from './data.js';
export const DT = 1 / 120; const D = 57.29578, cl = (x, a, b) => Math.min(b, Math.max(a, x));
let M;
export async function initFdm(read) { M = await createModule({ print() {}, printErr() {} }); const f = {}; await Promise.all(FDM_FILES.map(async p => f[p] = await read(p))); mountFdm(M.FS, f); }
export class Sim {
  constructor(o) { // o: {lat,lon,hdg,ground(m)|ft,kt,flap,wind,gust,assist}
    this.assist = o.assist; this.s = new M.Sim(); if (!this.s.load('c172tr', DT)) throw Error('Uçuş modeli yüklenemedi');
    const s = this.s, terr = (o.groundM ?? 0) * M2FT, air = o.ft !== undefined; this.running = true; this.acc = 0; this.ap = null; this.ei = 0; this.trim = 0; this.eleI = 0;
    s.set('ic/lat-geod-deg', o.lat); s.set('ic/long-gc-deg', o.lon); s.set('ic/terrain-elevation-ft', terr);
    air ? s.set('ic/h-sl-ft', o.ft) : s.set('ic/h-agl-ft', 4.75); s.set('ic/psi-true-deg', o.hdg); const hw = (o.wind?.kt ?? 0) * Math.cos(((o.wind?.dir ?? 0) - o.hdg) / D); s.set('ic/vc-kts', air ? Math.max(45, o.kt - hw) : 0); /* gösterge hızı rüzgârla birlikte o.kt olur */ s.set('ic/gamma-deg', o.gamma ?? 0); if (!air) s.set('ic/theta-deg', 1.2);
    this.in = { pitch: 0, roll: 0, yaw: 0, thr: air ? o.thr ?? .65 : 0, flap: o.flap ?? 0, brake: !air, mix: 1, trim: 0 }; s.set('fcs/flap-cmd-norm', this.in.flap / 30);
    s.set('simulation/randomseed', o.seed ?? 1 + Math.floor(Math.random() * 1e6)); if (!s.runIC()) throw Error('Başlangıç durumu kurulamadı');
    this.gust = o.gust ?? 0; if (o.temp !== undefined) { s.set('atmosphere/delta-T', (o.temp - 15) * 1.8); s.set('atmosphere/P-sl-psf', o.press * 2.08854); } this.wind(o.wind ?? { dir: 0, kt: 0 }, o.gust ?? 0); s.set('fcs/mixture-cmd-norm', 1); s.set('fcs/throttle-cmd-norm', this.in.thr); s.set('propulsion/magneto_cmd', 3); s.startEngine(); s.set('fcs/flap-pos-deg', this.in.flap);
    this.st = this.read(); this.prev = this.st; if (air) { this.tgtPitch = this.st.theta; }
  }
  get(p) { return this.s.get(p); }
  wind(w, turb) { const v = w.kt * 1.68781, r = (w.dir + 180) / D; this.s.set('atmosphere/wind-north-fps', v * Math.cos(r)); this.s.set('atmosphere/wind-east-fps', v * Math.sin(r));
    this.s.set('atmosphere/turb-type', turb ? 3 : 0); this.s.set('atmosphere/turbulence/milspec/windspeed_at_20ft_AGL-fps', w.kt * 1.688); this.s.set('atmosphere/turbulence/milspec/severity', turb); }
  read() { const g = p => this.s.get(p); return { lat: g('position/lat-geod-deg'), lon: g('position/long-gc-deg'), m: g('position/h-sl-ft') / M2FT, phi: g('attitude/phi-rad') * D, theta: g('attitude/theta-rad') * D, psi: g('attitude/psi-rad') * D }; }
  info() { const g = p => this.s.get(p); return { ias: g('velocities/vc-kts'), gs: g('velocities/vg-fps') / 1.68781, alt: g('position/h-sl-ft'), agl: g('position/h-agl-ft'), vs: g('velocities/h-dot-fps') * 60, rpm: g('propulsion/engine/propeller-rpm'), alpha: g('aero/alpha-deg'), beta: g('aero/beta-deg'), r: g('velocities/psidot-rad_sec') * D, ny: -g('accelerations/a-pilot-y-ft_sec2') / 32.17, nz: -g('accelerations/Nz') , wow: !!(g('gear/unit[1]/WOW') || g('gear/unit[2]/WOW')), hard: [3, 4, 5, 6, 7, 8, 9].some(i => g(`gear/unit[${i}]/WOW`)), nose: !!g('gear/unit[0]/WOW'), flap: g('fcs/flap-pos-deg'), fuel: g('propulsion/total-fuel-lbs') / 6, de: g('fcs/elevator-pos-rad'), da: g('fcs/aileron-pos-rad'), dr: g('fcs/rudder-pos-rad'), eng: !!g('propulsion/engine/set-running') }; }
  control() {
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
