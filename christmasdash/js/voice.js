// Christmas Dash: human voices, made sample by sample. This is a small formant
// synthesizer in the style of Dennis Klatt's: a throat (glottal) pulse train
// with the little irregularities every real voice has (each pulse a touch
// early or late, louder or softer, the pitch drifting), breath noise that
// puffs with each pulse, and the resonances of the throat and mouth
// (formants), with a nose branch for m and n. A sound is a Score of keyframed
// settings; render() turns it into samples once and audio.js keeps them in an
// AudioBuffer, so playing a voice costs no more than playing a recording.
//
// Settings (each one a track of [time, value] keyframes, linear in between):
//   f0      pitch in Hz            av   voice loudness       ah  breath (h) loudness
//   br      breathiness of the voice (noise that comes with each pulse)
//   oq      how long the throat stays open in each pulse (0.4 pressed, 0.8 soft)
//   tilt    how soft the voice's top end is (Hz: 1000 muffled, 5000 bright)
//   creak   0-1, a gravelly, ragged low voice (what a laugh or a yawn ends in)
//   vib     a slow wobble of the pitch (fraction)
//   f1-f5, b1-b5   the five resonances and their widths (Hz)
//   fnp, fnz, bnp, bnz   the nose: a resonance and an anti-resonance; equal = nose shut
//   af, ff, bf   hiss (sh, s): loudness, centre and width
const TAU = Math.PI * 2;
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export class Score {
  constructor(base) { this.tr = {}; this.dur = 0; if (base) this.at(0, base); }
  at(t, o) { for (const k in o) (this.tr[k] || (this.tr[k] = [])).push([t, o[k]]); if (t > this.dur) this.dur = t; return this; }
}
const DEF = {
  f0: 120, av: 0, ah: 0, br: 0.1, oq: 0.6, tilt: 4000, creak: 0, vib: 0,
  f1: 500, f2: 1500, f3: 2500, f4: 3500, f5: 4500, b1: 80, b2: 100, b3: 150, b4: 250, b5: 300,
  fnp: 280, fnz: 280, bnp: 100, bnz: 100, af: 0, ff: 3000, bf: 800,
};
const KEYS = Object.keys(DEF);
// a track read forwards in time
function track(pts, def) {
  if (!pts || !pts.length) return () => def;
  pts = pts.slice().sort((a, b) => a[0] - b[0]);
  let i = 0; const n = pts.length;
  return t => {
    while (i < n - 1 && pts[i + 1][0] <= t) i++;
    if (t <= pts[0][0]) return pts[0][1];
    if (i >= n - 1) return pts[n - 1][1];
    const p = pts[i], q = pts[i + 1];
    return p[1] + (q[1] - p[1]) * (t - p[0]) / (q[0] - p[0]);
  };
}
// a two-pole resonance (unity gain at 0 Hz, so a chain of them keeps vowels in balance)
class Res {
  constructor() { this.a = 1; this.b = 0; this.c = 0; this.y1 = 0; this.y2 = 0; }
  set(f, bw, sr) { const r = Math.exp(-Math.PI * bw / sr); this.c = -r * r; this.b = 2 * r * Math.cos(TAU * Math.min(f, sr * 0.45) / sr); this.a = 1 - this.b - this.c; }
  run(x) { const y = this.a * x + this.b * this.y1 + this.c * this.y2; this.y2 = this.y1; this.y1 = y; return y; }
}
// the matching anti-resonance (the nose takes a notch out of an m)
class Anti {
  constructor() { this.a = 1; this.b = 0; this.c = 0; this.x1 = 0; this.x2 = 0; }
  set(f, bw, sr) { const r = Math.exp(-Math.PI * bw / sr), c = -r * r, b = 2 * r * Math.cos(TAU * Math.min(f, sr * 0.45) / sr), a = 1 - b - c; this.a = 1 / a; this.b = -b / a; this.c = -c / a; }
  run(x) { const y = this.a * x + this.b * this.x1 + this.c * this.x2; this.x2 = this.x1; this.x1 = x; return y; }
}
// a band-pass (no low end at all): hiss for sh and s, which only lives up high
class Band {
  constructor() { this.b0 = 0; this.a1 = 0; this.a2 = 0; this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0; }
  set(f, bw, sr) { const w = TAU * Math.min(f, sr * 0.45) / sr, al = Math.sin(w) * bw / (2 * f), a0 = 1 + al; this.b0 = al / a0; this.a1 = -2 * Math.cos(w) / a0; this.a2 = (1 - al) / a0; }
  run(x) { const y = this.b0 * (x - this.x2) - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}
// breath noise is this much louder than the voice for the same setting, so ah 1 and av 1 sound alike
const NOISE = 0.9, HISS = 1.6;
export function render(score, sr, o = {}) {
  const N = Math.ceil((score.dur + (o.tail ?? 0.06)) * sr), out = new Float32Array(N);
  const S = {}, P = {}; KEYS.forEach(k => { S[k] = track(score.tr[k], DEF[k]); P[k] = S[k](0); });
  const R = rng(o.seed || 1), gauss = () => (R() + R() + R() + R() - 2) * 1.732;
  const F = [new Res(), new Res(), new Res(), new Res(), new Res()], np = new Res(), nz = new Anti(), fr = new Band(), frb = new Band(), fr2 = new Band();
  const STEP = 16, sm = 1 - Math.exp(-STEP / (0.005 * sr)); // settings glide over ~5 ms, never jump
  let phase = 0.999, f0 = P.f0, amp = 0, oq = P.oq, drift = 0, alt = 1, ta = 0.5, tl = 0, nh = 0, dx = 0, dy = 0;
  for (let n = 0; n < N; n++) {
    if (n % STEP === 0) {
      const t = n / sr;
      for (let k = 0; k < KEYS.length; k++) { const key = KEYS[k]; P[key] += (S[key](t) - P[key]) * sm; }
      F[0].set(P.f1, P.b1, sr); F[1].set(P.f2, P.b2, sr); F[2].set(P.f3, P.b3, sr); F[3].set(P.f4, P.b4, sr); F[4].set(P.f5, P.b5, sr);
      np.set(P.fnp, P.bnp, sr); nz.set(P.fnz, P.bnz, sr); fr.set(P.ff, P.bf, sr); frb.set(P.ff, P.bf * 1.4, sr); fr2.set(P.ff * 1.7, P.bf * 1.8, sr);
      ta = 1 - Math.exp(-TAU * P.tilt / sr);
    }
    // a new throat pulse: each one a little early or late, louder or softer
    phase += f0 / sr;
    if (phase >= 1) {
      phase -= 1;
      const cr = Math.max(0, P.creak), t = n / sr;
      drift = drift * 0.94 + gauss() * 0.003;
      let f = P.f0 * (1 + drift + P.vib * Math.sin(TAU * 5.3 * t) + gauss() * (0.006 + cr * 0.07));
      alt = -alt;
      f0 = Math.max(28, f * (1 - cr * 0.42));
      amp = Math.max(0, P.av * (1 + gauss() * (0.045 + cr * 0.15)) * (alt > 0 ? 1 - cr * 0.45 : 1));
      oq = Math.min(0.95, Math.max(0.2, P.oq * (1 - cr * 0.4)));
    }
    const x = phase / oq, open = x < 1;
    const g = open ? (2 * x - 3 * x * x) : 0; // the flow's slope (Klatt's KLGLOTT88 pulse)
    tl += (g * amp - tl) * ta; // a soft top end
    // breath: steady for an h, and puffing with each opening for a breathy voice
    const w = gauss(); nh += (w - nh) * 0.5;
    const breath = (w - nh * 0.6) * NOISE * (P.ah + P.br * amp * (open ? 1 : 0.3));
    let v = tl + breath;
    v = nz.run(np.run(v));
    v = F[0].run(F[1].run(F[2].run(F[3].run(F[4].run(v)))));
    // hiss for sh and s, beside the voice
    if (P.af > 0.0005) { const h = gauss(); v += (frb.run(fr.run(h)) + fr2.run(h) * 0.3) * P.af * HISS; }
    // keep it centred (no thump at the start or end)
    dy = v - dx + 0.995 * dy; dx = v; out[n] = dy;
  }
  // fade the last few ms and set the loudest point to 0.9
  const fade = Math.min(N, Math.floor(sr * 0.01)); for (let i = 0; i < fade; i++) out[N - 1 - i] *= i / fade;
  let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(out[i]));
  if (pk > 0 && o.norm !== false) { const k = 0.9 / pk; for (let i = 0; i < N; i++) out[i] *= k; }
  return out;
}

// ------------------------------------------------------------------ the voices
// resonances (Hz) for each sound: a grown man's (Santa), a child's (6-9) and a grown woman's (Mrs. Claus)
const MAN = {
  o: [520, 860, 2450, 3300, 3850], u: [370, 780, 2300, 3250, 3800], a: [720, 1100, 2450, 3300, 3850],
  b: [75, 95, 130, 220, 280],
};
const KID = {
  a: [1000, 1420, 3200], ʌ: [850, 1600, 3350], ə: [700, 1650, 3300], o: [650, 1080, 3150], u: [460, 1150, 3250],
  ɪ: [540, 2600, 3550], ɛ: [760, 2350, 3450], æ: [980, 2250, 3300], m: [300, 1300, 2650],
  f45: [4400, 5300], b: [110, 140, 210, 320, 420],
};
const LADY = {
  a: [880, 1300, 2900], ʌ: [760, 1420, 2900], o: [560, 940, 2820], u: [410, 1050, 2750], i: [350, 2620, 3200], ɪ: [470, 2300, 3000],
  f45: [4000, 4850], b: [90, 115, 170, 260, 330],
};
const fm = (v, k = 1) => ({ f1: v[0] * k, f2: v[1] * k, f3: v[2] * k });
// a child of their own: a slightly bigger or smaller throat and mouth
const aKid = z => Object.fromEntries(Object.entries(KID).map(([k, v]) => [k, k === 'b' ? v : v.map(x => x * z)]));
const mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);

// Santa's laugh: "HO ho HOOO". Each ho starts with a breath through a mouth
// already round for "oh"; the voice comes in firm, hops up and slides down,
// rounding toward "oo"; the last one is longest and ends low and gravelly with
// a breath out, the way a real belly laugh runs out of air.
function santaHo(seed, o = {}) {
  const r = rng(seed), vr = (x, a = 0.08) => x * (1 + (r() - 0.5) * a);
  const k = vr(1, 0.08), F = MAN, sh = vr(0.97, 0.04);
  const s = new Score({ f0: 110, av: 0, ah: 0, br: 0.1, oq: 0.55, tilt: 3000, ...fm(F.o, sh), f4: F.o[3] * sh, f5: F.o[4] * sh, b1: F.b[0], b2: F.b[1], b3: F.b[2], b4: F.b[3], b5: F.b[4] });
  const plan = o.two ? [[0.2, 136, 104, 1], [0.42, 124, 74, 0.9]] : [[0.2, 138, 106, 1], [0.19, 128, 99, 0.85], [0.46, 122, 72, 0.95]];
  let t = 0.02;
  plan.forEach(([d, pk, end, a], i) => {
    const last = i === plan.length - 1; d = vr(d, 0.12); pk *= k * vr(1, 0.05); end *= k;
    const h = vr(0.07, 0.2), vo = t + h, oh = fm(mix(F.o, F.a, 0.15), sh), oo = fm(mix(F.o, F.u, last ? 0.75 : 0.5), sh);
    // the h
    s.at(t, { ah: 0, av: 0, b1: 300, b2: 160, ...oh });
    s.at(t + 0.02, { ah: 0.5 * a });
    // the voice comes in
    s.at(vo - 0.012, { av: 0, ah: 0.45 * a, f0: pk * 0.93, oq: 0.5, br: 0.06 });
    s.at(vo + 0.02, { av: a, ah: 0.05, b1: F.b[0], b2: F.b[1], f0: pk });
    s.at(vo + 0.035, { ...oh });
    s.at(vo + d * 0.45, { f0: pk * 0.93, av: a * 0.92 });
    if (last) {
      s.at(vo + d * 0.55, { creak: 0, oq: 0.55, br: 0.12 });
      s.at(vo + d * 0.8, { f0: end * 1.08, av: a * 0.7, br: 0.25 });
      s.at(vo + d, { f0: end, av: 0, creak: 0.85, ah: 0.16, oq: 0.45, ...oo });
      s.at(vo + d + 0.03, { creak: 0 });
      s.at(vo + d + 0.2, { ah: 0 });
      t = vo + d + 0.2;
    } else {
      s.at(vo + d - 0.03, { f0: end * 1.02, av: a * 0.8, br: 0.14, ...oo });
      s.at(vo + d + 0.02, { f0: end, av: 0, ah: 0.12 });
      s.at(vo + d + 0.06, { ah: 0, oq: 0.55 });
      t = vo + d + vr(0.05, 0.3);
    }
  });
  return s;
}
// a sleeping child stirs: a muffled "mm-hmm?" through the nose
function kidHmm(seed) {
  const r = rng(seed), vr = (x, a = 0.08) => x * (1 + (r() - 0.5) * a), p = vr(1, 0.14), K = aKid(vr(1, 0.12));
  const s = new Score({ f0: 240 * p, av: 0, ah: 0, br: 0.3, oq: 0.72, tilt: 1100, ...fm(K.m), f4: K.f45[0], f5: K.f45[1], b1: 100, b2: 320, b3: 420, b4: 450, b5: 500, fnp: 320, bnp: 90, fnz: 950, bnz: 220 });
  const q = r() < 0.5; // "mm-hm?" (up) or "mm-mm" (down)
  s.at(0.02, { ah: 0 }); s.at(0.07, { ah: 0.1 }); // a breath out of the nose
  s.at(0.1, { av: 0, f0: 228 * p });
  s.at(0.17, { av: 0.8, ah: 0.03, f0: 244 * p });
  s.at(0.3, { f0: 258 * p }); s.at(0.42, { av: 0.72, f0: 246 * p });
  // half a breath between, the lips part a little
  s.at(0.47, { av: 0.2, ah: 0.09, f1: 420, b2: 240 }); s.at(0.52, { av: 0.15 });
  s.at(0.57, { av: 0.85, ah: 0.02, f0: (q ? 246 : 250) * p, f1: 300, b2: 320 });
  s.at(0.72, { f0: (q ? 282 : 236) * p }); s.at(0.84, { av: 0.6, f0: (q ? 270 : 222) * p });
  s.at(0.95, { av: 0, f0: (q ? 250 : 210) * p, creak: 0.3 });
  s.at(1.0, { ah: 0.06, creak: 0 }); s.at(1.15, { ah: 0 });
  return s;
}
// a big yawn: a long breath in with the mouth wide, the voice catches high at
// the top and slides all the way down, "aaaah", and the lips close, "...mm"
function kidYawn(seed) {
  const r = rng(seed), vr = (x, a = 0.08) => x * (1 + (r() - 0.5) * a), p = vr(1, 0.12), T = vr(1, 0.12), K = aKid(vr(1, 0.12));
  const oral = { fnp: 300, fnz: 300, tilt: 2600 };
  const s = new Score({ f0: 460 * p, av: 0, ah: 0, br: 0.35, oq: 0.7, ...fm(K.a), f4: K.f45[0], f5: K.f45[1], b1: 230, b2: 220, b3: 260, b4: 330, b5: 420, bnp: 90, bnz: 220, ...oral });
  s.at(0.0, { ah: 0 }); s.at(0.18 * T, { ah: 0.22 }); s.at(0.46 * T, { ah: 0.4 });
  const v = 0.52 * T;
  s.at(v - 0.01, { av: 0, ah: 0.45, f0: 470 * p });
  s.at(v + 0.07, { av: 0.9, ah: 0.14, b1: 130, b2: 150, f0: 490 * p });
  s.at(v + 0.2 * T, { f0: 460 * p });
  s.at(v + 0.5 * T, { f0: 340 * p, av: 0.8, ...fm(K.ʌ) });
  s.at(v + 0.78 * T, { f0: 280 * p, av: 0.6, br: 0.45, ...fm(K.ə) });
  // the lips close: "mm"
  s.at(v + 0.86 * T, { ...fm(K.ə), fnz: 300, tilt: 2600 });
  s.at(v + 0.96 * T, { ...fm(K.m), fnz: 950, tilt: 1100, b2: 320, b3: 420, av: 0.5, f0: 262 * p });
  s.at(v + 1.12 * T, { av: 0.3, f0: 246 * p, creak: 0.4 });
  s.at(v + 1.2 * T, { av: 0, ah: 0.07, creak: 0 });
  s.at(v + 1.38 * T, { ah: 0 });
  return s;
}
// caught! a sharp little breath in ("hah!"), a delighted "Oh!" (or "Whoa!"),
// then a giggle
function kidGasp(seed) {
  const r = rng(seed), vr = (x, a = 0.08) => x * (1 + (r() - 0.5) * a), p = vr(1, 0.12), K = aKid(vr(1, 0.12));
  const s = new Score({ f0: 600 * p, av: 0, ah: 0, br: 0.2, oq: 0.6, tilt: 3600, ...fm(K.æ), f4: K.f45[0], f5: K.f45[1], b1: 260, b2: 260, b3: 300, b4: 330, b5: 420 });
  // the breath in, cut off sharp
  s.at(0.0, { ah: 0 }); s.at(0.05, { ah: 0.6 }); s.at(0.15, { ah: 0.75, av: 0 }); s.at(0.17, { av: 0.12 }); s.at(0.2, { ah: 0.7, av: 0.12 }); s.at(0.215, { ah: 0, av: 0 });
  // "Oh!" or "Whoa!"
  const w = r() < 0.5, o0 = 0.4;
  s.at(o0 - 0.02, { av: 0, f0: 430 * p, b1: K.b[0], b2: K.b[1], b3: K.b[2], ...fm(w ? K.u : K.o), br: 0.16 });
  s.at(o0 + 0.03, { av: 1, f0: 470 * p, ah: 0.04 });
  s.at(o0 + 0.12, { f0: 580 * p, ...fm(w ? mix(K.o, K.a, 0.3) : K.o) });
  s.at(o0 + 0.24, { f0: 540 * p, av: 0.9 });
  s.at(o0 + 0.36, { f0: 430 * p, av: 0.7, ...fm(w ? K.ʌ : mix(K.o, K.u, 0.5)), br: 0.3 });
  s.at(o0 + 0.42, { av: 0, ah: 0.1 }); s.at(o0 + 0.48, { ah: 0 });
  // hee-hee-hee
  let t = o0 + 0.6; const n = 3 + (r() < 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = 0.85 - i * 0.12, f = (520 - i * 22) * p, d = vr(0.075, 0.2);
    s.at(t, { ah: 0, av: 0, ...fm(K.ɪ), b1: 220 }); s.at(t + 0.02, { ah: 0.45 * a });
    s.at(t + 0.035, { av: 0, f0: f * 1.04 }); s.at(t + 0.05, { av: a, ah: 0.12, b1: 120, f0: f, br: 0.4 });
    s.at(t + 0.035 + d, { av: a * 0.7, f0: f * 0.94 }); s.at(t + 0.05 + d, { av: 0, ah: 0.08 });
    t += 0.05 + d + vr(0.06, 0.3);
  }
  s.at(t, { ah: 0 });
  return s;
}
// Santa's "shh!": a long hush through rounded lips, a finger to them
function santaShh(seed) {
  const r = rng(seed), vr = (x, a = 0.08) => x * (1 + (r() - 0.5) * a), d = vr(0.6, 0.2);
  const s = new Score({ af: 0, ff: vr(2700, 0.1), bf: 1300, ah: 0, ...fm(MAN.u), b1: 200, b2: 200 });
  s.at(0.0, { af: 0 }); s.at(0.08, { af: 0.85 }); s.at(0.2, { af: 1 }); s.at(d * 0.45, { af: 0.9, ff: 2600 }); s.at(d * 0.8, { af: 0.65, ff: 2450 }); s.at(d, { af: 0, ah: 0.02 }); s.at(d + 0.1, { ah: 0 });
  return s;
}
// Mrs. Claus going much too fast: "Woo-HOOO!" The lips open out of a w, the pitch jumps on the h and
// swoops up and over; a warm voice with a small wobble in the long note
function ladyWoohoo(seed) {
  const r = rng(seed), vr = (x, a = 0.08) => x * (1 + (r() - 0.5) * a), p = vr(1, 0.1), K = LADY, L = vr(0.62, 0.25);
  const w = [330, 700, 2500], open = mix(K.u, K.o, 0.35);
  const s = new Score({ f0: 330 * p, av: 0, ah: 0, br: 0.18, oq: 0.62, tilt: 3200, ...fm(w), f4: K.f45[0], f5: K.f45[1], b1: K.b[0], b2: K.b[1], b3: K.b[2], b4: K.b[3], b5: K.b[4] });
  s.at(0.01, { av: 0 }); s.at(0.05, { av: 0.7, f0: 345 * p }); s.at(0.11, { av: 0.95, ...fm(K.u), f0: 385 * p }); s.at(0.2, { f0: 410 * p, av: 0.9 });
  s.at(0.255, { av: 0.25, ah: 0.08 }); s.at(0.275, { av: 0, ah: 0.4, b1: 240, ...fm(K.u) }); s.at(0.335, { ah: 0.45 });
  const v = 0.35;
  s.at(v, { av: 0, f0: 520 * p }); s.at(v + 0.035, { av: 1, ah: 0.05, b1: K.b[0], f0: 560 * p, tilt: 3800, ...fm(open) });
  s.at(v + 0.14, { f0: 640 * p, vib: 0 }); s.at(v + 0.28, { vib: 0.018, f0: 625 * p, ...fm(mix(open, K.u, 0.4)) });
  s.at(v + L * 0.72, { av: 0.85, f0: 560 * p, vib: 0.022 }); s.at(v + L * 0.9, { av: 0.5, f0: 470 * p, br: 0.3, tilt: 2600, ...fm(K.u) });
  s.at(v + L, { av: 0, ah: 0.08, f0: 410 * p, vib: 0 }); s.at(v + L + 0.09, { ah: 0 });
  return s;
}
// and her giggle: "hee hee hee-hee", each one a little lower, running out of puff
function ladyGiggle(seed) {
  const r = rng(seed), vr = (x, a = 0.08) => x * (1 + (r() - 0.5) * a), p = vr(1, 0.1), K = LADY, n = 4 + (r() < 0.5 ? 1 : 0);
  const s = new Score({ f0: 470 * p, av: 0, ah: 0, br: 0.28, oq: 0.64, tilt: 2900, ...fm(K.ɪ), f4: K.f45[0], f5: K.f45[1], b1: 200, b2: K.b[1], b3: K.b[2], b4: K.b[3], b5: K.b[4] });
  let t = 0.02;
  for (let i = 0; i < n; i++) {
    const a = 1 - i * 0.13, f = (490 - i * 27) * p, d = vr(i === 0 ? 0.12 : 0.085, 0.2), m = mix(K.i, K.ɪ, 0.3 + i * 0.12);
    s.at(t, { ah: 0, av: 0, ...fm(m), b1: 210 }); s.at(t + 0.025, { ah: 0.42 * a });
    s.at(t + 0.045, { av: 0, f0: f * 1.03 }); s.at(t + 0.062, { av: a, ah: 0.08, b1: K.b[0], f0: f * 1.05 });
    s.at(t + 0.05 + d, { av: a * 0.7, f0: f * 0.92 }); s.at(t + 0.066 + d, { av: 0, ah: 0.07 });
    t += 0.066 + d + vr(0.055, 0.3);
  }
  s.at(t, { ah: 0 });
  return s;
}
export const VOICES = {
  ho: { make: s => santaHo(s), n: 4 },
  ho2: { make: s => santaHo(s, { two: true }), n: 2 },
  shh: { make: santaShh, n: 2 },
  kidHmm: { make: kidHmm, n: 2 },
  kidYawn: { make: kidYawn, n: 2 },
  kidGasp: { make: kidGasp, n: 3 },
  woohoo: { make: ladyWoohoo, n: 3 },
  giggle: { make: ladyGiggle, n: 2 },
};
