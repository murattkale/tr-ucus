// Akıcılık denetimi: kare aralıklarının ortancasına bakıp görüntü ölçeğini (k: .5-1) ve ayrıntı kademesini (0-2) ayarlar.
export class Tempo {
  constructor(apply) { this.apply = apply; this.reset(); }
  reset() { this.k = 1; this.kademe = 0; this.w = []; this.t = 0; this.bad = 0; this.good = 0; this.hold = 2; this.block = 0; this.hedef = 17.5; this.apply(1, 0); }
  // dt: kare aralığı (sn)
  tick(dt) { if (dt <= 0 || dt > .4) return; this.w.push(dt * 1000); this.t += dt; this.block -= dt; if (this.t < 1) return; const w = this.w.sort((a, b) => a - b), m = w[w.length >> 1]; this.ms = m; this.w = []; this.t = 0; if (this.hold-- > 0) return; // ölçek değişiminden sonraki saniyeler sayılmaz
    if (m > this.hedef * 1.16) { this.good = 0; if (++this.bad >= 2) this.down(m); } else { this.bad = 0; if (++this.good >= 25 && this.block < 0 && (this.k < 1 || this.kademe)) this.up(); } }
  down(m) { this.bad = 0; if (this.deneme) { this.deneme = false; this.block = 180; } // en alta inildiği hâlde 60 tutmuyorsa ya ekran 30'la sınırlı (düşük güç modu) ya cihaz zayıf: sabit 30 kareye en yüksek netlikle otur
    if (this.k <= .52 && this.hedef < 30 && m > 25) { this.hedef = 33.4; this.k = 1; this.kademe = 0; this.hold = 1; return this.apply(1, 0); }
    if (this.k > .52) this.k = Math.max(.5, this.k * (m > 28 ? .78 : .88)); else if (this.kademe < 2) this.kademe++; else return; this.hold = 1; this.apply(this.k, this.kademe); }
  up() { this.good = 0; this.deneme = true; if (this.kademe) this.kademe--; else this.k = Math.min(1, this.k * 1.13); this.hold = 1; this.apply(this.k, this.kademe); }
}
