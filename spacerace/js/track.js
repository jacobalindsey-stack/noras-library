// Space Race: the road through space. A course is a centre line with a frame at
// every point of it (forward t, right r, up u) that can turn, climb and roll any
// way round, and a radius: wide in open space, narrow in a tunnel. A car's place
// is s along the line and (x, y) across it. T says how much of a tunnel it is:
// 0 you fly, 1 you drive on the walls.
import { V, THREE } from './gfx.js';
import { clamp, lerp, smooth } from './util.js';

export const KINDS = {
  // vk is the pace of each kind of road: open space is for picking your way, highways are for speed
  orbit: { R: 56, T: 0, vk: 0.8 },
  open: { R: 72, T: 0, vk: 0.72 },
  pike: { R: 15, T: 1, vk: 1.1 },                 // the closed highway
  half: { R: 19, T: 1, vk: 1.12, rim: 1.75 },      // open-topped: rim = how far round the walls go
  cave: { R: 17, T: 1, vk: 0.92 },
  warp: { R: 13, T: 1, vk: 1.42 },
};
// The way into a highway is a funnel you fly down: MOUTH across where the walls begin, closing to the
// road's own size over FUN metres, and only then do the wheels go down. Everyone eases off for it.
export const MOUTH = 36, FUN = 220, EASE = 0.58;
const DS = 4, KN = Object.keys(KINDS);
export const newFrame = () => ({ P: V(), t: V(), r: V(), u: V(), R: 42, T: 0, kx: 0, ky: 0, kind: 'open', K: KINDS.open, zone: 0, vk: 1 });
export class Track {
  constructor(C) {
    const raw = []; this.zones = [];
    for (const g of C.segs) {
      const n = Math.round(g.len / DS), even = g.even; let sum = 0; const w = i => { const u = (i + 0.5) / n; return even ? 1 : smooth(u / 0.25) * smooth((1 - u) / 0.25); };
      for (let i = 0; i < n; i++) sum += w(i);
      if (g.zone) this.zones.push({ key: g.zone, s: raw.length * DS });
      const D = Math.PI / 180; for (let i = 0; i < n; i++) { const k = w(i) / sum; raw.push({ yaw: (g.yaw || 0) * D * k, pit: (g.pitch || 0) * D * k, rol: (g.roll || 0) * D * k, kind: g.kind, zone: this.zones.length - 1 }); }
    }
    raw.push({ ...raw[raw.length - 1] }); const N = this.N = raw.length; this.L = (N - 1) * DS;
    const box = (src, w) => { const o = new Float32Array(N); let s = 0; for (let i = -w; i <= w; i++) s += src[clamp(i, 0, N - 1)]; for (let i = 0; i < N; i++) { o[i] = s / (2 * w + 1); s += src[clamp(i + w + 1, 0, N - 1)] - src[clamp(i - w, 0, N - 1)]; } return o; };
    const sm = (f, w) => box(box(raw.map(f), w), w);
    const kx = sm(q => q.yaw, 6), ky = sm(q => q.pit, 6), kr = sm(q => q.rol, 6);
    const vk = raw.map(q => KINDS[q.kind].vk), tt = raw.map(q => KINDS[q.kind].T), wide = raw.map(q => KINDS[q.kind].R); this.mouths = [];
    for (let i = 1; i < N; i++) if (KINDS[raw[i].kind].T && !KINDS[raw[i - 1].kind].T) {
      this.mouths.push(i * DS); for (let j = Math.max(0, i - Math.round(300 / DS)); j < i + 120 / DS; j++) vk[j] = EASE;
      for (let j = i; j < i + FUN / DS; j++) { const d = (j - i) * DS; wide[j] = lerp(MOUTH, wide[j], smooth(d / FUN)); tt[j] = smooth((d - 50) / 120); }
    }
    // open space narrows slowly into a tunnel, like a funnel, so there's time to get back to the middle
    const lim = wide; for (let i = 1; i < N; i++) lim[i] = Math.min(lim[i], lim[i - 1] + 0.2 * DS); for (let i = N - 2; i >= 0; i--) lim[i] = Math.min(lim[i], lim[i + 1] + 0.11 * DS);
    this.RR = box(box(lim, 12), 12); this.TT = box(box(tt, 7), 7); this.VK = box(box(vk, 20), 20);
    this.KIND = raw.map(q => KN.indexOf(q.kind)); this.ZONE = raw.map(q => q.zone); this.KX = kx.map(v => v / DS); this.KY = ky.map(v => v / DS);
    for (const k of ['P', 'FT', 'FR', 'FU']) this[k] = new Float32Array(N * 3);
    const p = V(), t = V(0, 0, 1), u = V(0, 1, 0), r = V(-1, 0, 0), q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) {
      p.toArray(this.P, i * 3); t.toArray(this.FT, i * 3); r.toArray(this.FR, i * 3); u.toArray(this.FU, i * 3);
      q.setFromAxisAngle(u, kx[i]); t.applyQuaternion(q); r.applyQuaternion(q);
      q.setFromAxisAngle(r, ky[i]); t.applyQuaternion(q); u.applyQuaternion(q);
      q.setFromAxisAngle(t, kr[i]); r.applyQuaternion(q); u.applyQuaternion(q);
      t.normalize(); r.crossVectors(t, u).normalize(); u.crossVectors(r, t).normalize();
      p.addScaledVector(t, DS);
    }
    this.F = newFrame();
  }
  at(s, F = this.F) {
    const q = clamp(s / DS, 0, this.N - 1.001), i = Math.floor(q), f = q - i, j = i + 1, a = i * 3, b = j * 3;
    const L = (A, o) => o.set(lerp(A[a], A[b], f), lerp(A[a + 1], A[b + 1], f), lerp(A[a + 2], A[b + 2], f));
    L(this.P, F.P); L(this.FT, F.t); L(this.FR, F.r); L(this.FU, F.u);
    if (s < 0) F.P.addScaledVector(F.t, s); else if (s > this.L) F.P.addScaledVector(F.t, s - this.L);
    F.R = lerp(this.RR[i], this.RR[j], f); F.T = lerp(this.TT[i], this.TT[j], f); F.kx = this.KX[i]; F.ky = this.KY[i]; F.vk = lerp(this.VK[i], this.VK[j], f);
    F.kind = KN[this.KIND[f < 0.5 ? i : j]]; F.K = KINDS[F.kind]; F.zone = this.ZONE[i]; F.s = s;
    return F;
  }
  // the point (x, y) across the line at s
  pt(s, x, y, out) { const F = this.at(s); return out.copy(F.P).addScaledVector(F.r, x).addScaledVector(F.u, y); }
  zoneAt(s) { let z = this.zones[0]; for (const q of this.zones) if (q.s <= s) z = q; return z; }
  // runs of one kind of road: [{ kind, a, b }]
  runs() { const out = []; for (let i = 0; i < this.N; i++) { const k = KN[this.KIND[i]], l = out[out.length - 1]; if (l && l.kind === k) l.b = i * DS; else out.push({ kind: k, a: i * DS, b: i * DS }); } return out; }
}
