// Telefon eğme: iki yatay tutuş, sağa yatırma ve kendine çekme
import { createRequire } from 'node:module'; const { chromium } = createRequire('/')('playwright');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 844, height: 390 } }); await p.goto(process.env.URL ?? 'http://localhost:5198/#test'); await p.waitForFunction(() => window.T);
const r = await p.evaluate(async () => { const out = [], D = Math.PI / 180, c = T.ctl; c.mode = 'tilt';
  for (const ang of [90, 270]) { Object.defineProperty(screen, 'orientation', { value: { angle: ang }, configurable: true }); Object.defineProperty(window, 'orientation', { value: ang === 270 ? -90 : ang, configurable: true });
    const send = (back, roll) => { const sx = -Math.sin(roll * D), k = Math.cos(roll * D), sy = k * Math.cos(back * D), sz = k * Math.sin(back * D), a = ang * D, X = sx * Math.cos(a) + sy * Math.sin(a), Y = -sx * Math.sin(a) + sy * Math.cos(a); c.ori({ beta: Math.asin(Y) / D, gamma: Math.atan2(-X, sz) / D }); return c.read(.016); };
    c.neutral = null; const n = send(45, 0), R = send(45, 20), P = send(30, 0), F = send(60, 0); out.push([`${ang}° orta nokta`, Math.abs(n.roll) + Math.abs(n.pitch) < .01], [`${ang}° sağa eğ -> sağa yatış`, R.roll > .2 && Math.abs(R.pitch) < .1], [`${ang}° kendine çek -> burun yukarı`, P.pitch > .2], [`${ang}° ileri it -> burun aşağı`, F.pitch < -.2]); } return out; });
r.forEach(x => console.log(x[1] ? 'TAMAM ' : 'HATA  ', x[0])); 
await b.close(); process.exitCode = r.every(x => x[1]) ? 0 : 1;
