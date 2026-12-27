const $ = i => document.getElementById(i), cl = (x, a, b) => Math.min(b, Math.max(a, x)), curve = x => Math.sign(x) * (Math.abs(x) * .45 + Math.abs(x) ** 2.4 * .55);
// iPhone yatayken açı 0/180 bildirilirse tutuş yönü yerçekiminden bulunur
const angle = X => { let a = window.orientation ?? screen.orientation?.angle ?? 0; if (/iPhone/.test(navigator.userAgent) && innerWidth > innerHeight && a % 180 === 0) a = X >= 0 ? 90 : 270; return a; };
export class Controls {
  constructor() { this.mode = 'stick'; this.x = this.y = this.yaw = 0; this.keys = {}; this.neutral = null; this.sens = 1;
    const drag = (el, fn, end) => { let id = null; el.addEventListener('pointerdown', e => { id = e.pointerId; el.setPointerCapture(id); fn(e, el.getBoundingClientRect()); e.preventDefault(); }); el.addEventListener('pointermove', e => e.pointerId === id && fn(e, el.getBoundingClientRect())); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => { if (e.pointerId === id) { id = null; end?.(); } }); };
    drag($('stick'), (e, r) => { let x = (e.clientX - r.left - r.width / 2) / (r.width * .38), y = (e.clientY - r.top - r.height / 2) / (r.height * .38); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.x = x; this.y = y; }, () => this.x = this.y = 0);
    drag($('rudder'), (e, r) => this.yaw = cl((e.clientX - r.left - r.width / 2) / (r.width * .42), -1, 1), () => this.yaw = 0);
    drag($('throttle'), (e, r) => this.onThr?.(cl(1 - (e.clientY - r.top - 18) / (r.height - 36), 0, 1)));
    addEventListener('keydown', e => { if (e.target.matches('input,select')) return; this.keys[e.code] = 1; this.onKey?.(e.code); if (/Arrow|Space/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => this.keys[e.code] = 0); addEventListener('blur', () => this.keys = {});
    this.ori = e => { if (e.beta === null) return; const d = Math.PI / 180, b = e.beta * d, g = e.gamma * d, X = -Math.cos(b) * Math.sin(g), Y = Math.sin(b), Z = Math.cos(b) * Math.cos(g), a = angle(X) * d; this.g = { x: X * Math.cos(a) - Y * Math.sin(a), y: X * Math.sin(a) + Y * Math.cos(a), z: Z }; if (!this.neutral) this.center(); };
  }
  async enableTilt() { try { const E = window.DeviceOrientationEvent; if (!E) return false; if (E.requestPermission && await E.requestPermission() !== 'granted') return false; removeEventListener('deviceorientation', this.ori); addEventListener('deviceorientation', this.ori); for (let i = 0; i < 15 && !this.g; i++) await new Promise(r => setTimeout(r, 100)); return !!this.g; } catch { return false; } }
  center() { if (this.g) this.neutral = Math.atan2(this.g.y, this.g.z); }
  read(dt) { let r = 0, p = 0, y = this.yaw; const k = this.keys;
    if (this.mode === 'tilt' && this.g) { const roll = -Math.atan2(this.g.x, Math.hypot(this.g.y, this.g.z)); let q = Math.atan2(this.g.y, this.g.z) - this.neutral; q = Math.atan2(Math.sin(q), Math.cos(q)); const dz = v => Math.sign(v) * Math.max(0, Math.abs(v) - .02); r = cl(dz(roll) / .62 * this.sens, -1, 1); p = cl(dz(q) / .42 * this.sens, -1, 1); }
    else { r = this.x; p = this.y; }
    const to = (n, v) => this[n] = (this[n] ?? 0) + cl(v - (this[n] ?? 0), -3 * dt, 3 * dt); const kr = to('kr', (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0)), kp = to('kp', (k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0)), ky = to('ky', (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)); r += kr * .7; p += kp * .7; y += ky;
    const gp = navigator.getGamepads?.()[0]; if (gp) { const z = v => Math.abs(v) < .08 ? 0 : v; r += z(gp.axes[0] ?? 0); p += z(gp.axes[1] ?? 0); y += z(gp.axes[2] ?? 0); const d = (gp.buttons[7]?.value ?? 0) - (gp.buttons[6]?.value ?? 0); if (Math.abs(d) > .1) this.onThrDelta?.(d * dt * .6); }
    return { roll: curve(cl(r, -1, 1)), pitch: curve(cl(p, -1, 1)), yaw: curve(cl(y, -1, 1)) }; }
  draw() { const s = $('knob').style; s.transform = `translate(${this.x * 38}px,${this.y * 38}px)`; $('rknob').style.transform = `translateX(${this.yaw * 52}px)`; }
}
