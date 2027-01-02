// Space Race: the band. Reads songs.js and plays it a little ahead of time on the
// instruments from synth.js. How heated the race is opens the sound up and brings
// players in; a new stretch of road brings in a new scene, on the bar line, with a
// roll into it and a crash on the first beat.
import { AT, DRUMS, SR, make } from './synth.js';
import { SONGS } from './songs.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, acc = s => (s === '#' ? 1 : s === 'b' ? -1 : 0);
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], 6: [0, 4, 7, 9], 13: [0, 4, 10, 14, 21], sus4: [0, 5, 7] };
export const midi = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); if (!m) throw new Error('note ' + s); return 12 * (+m[3] + 1) + NOTE[m[1]] + acc(m[2]); };
const fold = (p, lo) => lo + ((p - lo) % 12 + 12) % 12;
function chord(s, tr) { const m = /^([A-G])([#b]?)(.*)$/.exec(s), r = (NOTE[m[1]] + acc(m[2]) + tr + 12) % 12, q = QUAL[m[3]]; if (!q) throw new Error('chord ' + s); return { root: fold(r, 28), iv: q, pcs: q.map(i => (r + i) % 12) }; }
const close = (c, lo) => [...new Set(c.pcs.map(p => fold(p, lo)))].sort((a, b) => a - b);
function tune(str, tr, oct = 0) { const out = []; let at = 0; for (const w of str.split(/[\s|]+/)) { if (!w) continue; const [n, l] = w.split(':'); if (n !== '.') out.push({ m: midi(n) + tr + oct, at, len: +l }); at += +l; } return { notes: out, len: at }; }
// turns a scene as written into one that's quick to play from
export function prepare(s) {
  const tr = s.tr || 0, n = s.ch.length, L = n * 16, at = []; s.ch.forEach(b => { const parts = b.split(' ').map(q => q.split(':')); for (const [c, l] of parts) { const k = chord(c, tr); k.pad = close(k, 55); k.arp = close(k, 57); for (let i = 0; i < +(l || 16); i++) at.push(k); } }); if (at.length !== L) throw new Error('chords ' + at.length);
  const held = (p, i) => { let l = 1; while (i + l < 16 && p[i + l] === '-') l++; return l; }, pick = (p, bar) => (Array.isArray(p) ? p[bar % p.length] : p), lead = q => { if (!q) return null; const o = { ...q, line: tune(q.n, tr, q.oct) }; if (q.under) o.low = tune(q.under, tr, 0); for (const w of [o.line, o.low]) if (w && w.len !== L) throw new Error('tune is ' + w.len + ' not ' + L); o.on = {}; o.line.notes.forEach((v, i) => { o.on[v.at] = { ...v, from: i ? o.line.notes[i - 1].m : 0 }; }); o.onL = {}; if (o.low) o.low.notes.forEach(v => { o.onL[v.at] = v; }); return o; };
  const drums = Object.entries(s.drums || {}).map(([k, p]) => { const [i, h] = k.split('>'); return { i, hot: +(h || 0), p }; }); for (const d of drums) for (const p of [].concat(d.p)) if (p.length !== 16) throw new Error('drum ' + d.i + ' ' + p.length);
  for (const q of [s.bass, s.arp, s.stab, s.riff]) if (q) for (const p of [].concat(q.p)) if (p.length !== 16) throw new Error('pattern ' + p);
  return { ...s, L, at, drums, held, pick, lead: lead(s.lead), leadB: lead(s.leadB) };
}
export const uses = song => { const u = new Set(['crash', 'drop', 'riser', 'snare', 'tom']); for (const s of Object.values(song.scenes)) { for (const k in s.drums || {}) u.add(k.split('>')[0]); for (const q of [s.bass, s.riff, s.pad, s.lead, s.leadB]) if (q) { u.add(q.i); if (q.with) u.add(q.with); } if (s.arp) u.add(s.arp.i || 'pluck'); if (s.stab) u.add(s.stab.i || 'saws'); } return [...u].flatMap(k => (AT[k] ? AT[k].map(m => [k, m]) : [[k, 0]])); };
// ------------------------------------------------------------------ the instruments, made once and kept
const raw = new Map(), asked = new Set(); let worker = null, slow = [];
try { if (typeof Worker !== 'undefined') { worker = new Worker(new URL('./synth-worker.js', import.meta.url), { type: 'module' }); worker.onmessage = e => { raw.set(e.data.k, e.data.s); }; worker.onerror = () => { worker = null; for (const k of asked) if (!raw.has(k)) slow.push(k); }; } } catch (e) { worker = null; }
export function want(list) { for (const [n, m] of list) { const k = n + (m || ''); if (asked.has(k)) continue; asked.add(k); if (worker) worker.postMessage({ k, n, m }); else slow.push(k); } }
const cook = k => { const m = /^([a-zA-Z]+)(\d*)$/.exec(k); raw.set(k, make(m[1], +m[2] || 0)); };
export class Band {
  // out: where the music goes; wet: the echoey room
  constructor(ctx, out, wet, light) { this.c = ctx; this.out = out; this.wet = wet; this.light = light; this.buf = new Map(); this.heat = 0.5; this.H = 0.5; this.next = 0; this.live = 0; this.songs = {}; }
  get(n, m) { const k = n + (m || ''); let b = this.buf.get(k); if (b) return b; const s = raw.get(k); if (!s) return null; const a = this.c.createBuffer(s.ch.length, s.ch[0].length, SR); s.ch.forEach((c, i) => a.copyToChannel(c, i)); b = { a, m, ls: s.ls, le: s.le, d: s.ch[0].length / SR }; this.buf.set(k, b); if (this.keep !== true) raw.set(k, { done: 1, ch: [] }); return b; }
  ready(name) { return uses(SONGS[name]).every(([n, m]) => raw.has(n + (m || ''))); }
  // ---- a song starts on a fresh desk, while the last one fades
  play(name) {
    if (this.name === name) return; this.name = name; this.fadeOut(0.5); this.song = null; if (!name) return; want(uses(SONGS[name])); this.pend = name;
  }
  fadeOut(d) { const k = this.desk; if (!k) return; this.desk = null; const t = this.c.currentTime; k.out.gain.cancelScheduledValues(t); k.out.gain.setTargetAtTime(0, t, d / 3); setTimeout(() => { for (const n of k.all) n.disconnect(); }, d * 1000 + 2600); }
  begin(name) {
    const c = this.c, S = SONGS[name], all = [], G = v => { const g = c.createGain(); g.gain.value = v; all.push(g); return g; }, LP = f => { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = f; q.Q.value = 0.9; all.push(q); return q; }, to = (...a) => { for (let i = 1; i < a.length; i++) a[i - 1].connect(a[i]); return a[0]; };
    if (!this.songs[name]) { const o = this.songs[name] = { ...S, sc: {} }; for (const k in S.scenes) o.sc[k] = prepare(S.scenes[k]); } this.song = this.songs[name]; this.sx = 15 / S.bpm;
    const out = G(1), room = G(1), K = { out, room, all }; out.connect(this.out); room.connect(this.wet);
    K.drum = to(G(0.92), out); K.duck = to(G(1), out); K.bassF = LP(2000); K.bass = to(G(0.5), K.bassF, K.duck); K.chordF = LP(3000); K.chord = to(G(1.15), K.chordF, K.duck); K.chordF.connect(to(G(0.3), room)); K.arp = to(G(0.4), K.duck); K.lead = to(G(0.5), out); K.lead.connect(to(G(0.3), room));
    // an echo that bounces left, right, left, three sixteenths apart
    const d1 = c.createDelay(1), d2 = c.createDelay(1), f = LP(3200), fb = G(0.42), p1 = c.createStereoPanner ? c.createStereoPanner() : G(1), p2 = c.createStereoPanner ? c.createStereoPanner() : G(1); all.push(d1, d2, p1, p2); d1.delayTime.value = d2.delayTime.value = this.sx * 3; if (p1.pan) { p1.pan.value = -0.7; p2.pan.value = 0.7; }
    K.echo = to(G(1), f, d1, p1, out); d1.connect(d2); to(d2, p2, out); to(d2, fb, d1); K.lead.connect(to(G(0.24), K.echo)); K.arp.connect(to(G(0.38), K.echo));
    this.desk = K; this.scene = this.song.sc[this.song.start]; this.sName = this.song.start; this.queued = null; this.step = 0; this.next = this.c.currentTime + 0.08; this.first = true; this.mixed = 0; this.mix(true);
  }
  // ---- moving about in a song
  go(s) { if (!this.song) { this.after = s; return; } if (!this.song.sc[s] || s === (this.queued || this.sName)) return; this.queued = s === this.sName ? null : s; }
  cue(s, at = 0) { this.after = null; if (!this.song) { this.after = s; return; } if (!this.song.sc[s]) return; this.scene = this.song.sc[s]; this.sName = s; this.queued = null; this.step = at; this.next = this.c.currentTime + 0.03; this.hit = !at; }
  mix(now) { // heat opens the filters and lifts the players who are waiting for it
    const K = this.desk, t = this.c.currentTime, h = this.H, set = (p, v) => (now ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, 0.12)); set(K.bassF.frequency, 500 + 4200 * h * h); set(K.chordF.frequency, 900 + 7500 * h * h); set(K.arp.gain, 0.28 + 0.4 * clamp((h - 0.1) / 0.6, 0, 1)); set(K.lead.gain, 0.48 + 0.12 * h); set(K.drum.gain, 0.8 + 0.16 * h);
  }
  tick(look = 0.18) {
    const c = this.c, now = c.currentTime; if (!worker && slow.length) cook(slow.shift());
    if (this.pend && this.ready(this.pend)) { this.begin(this.pend); this.pend = null; if (this.after) { const a = this.after; this.cue(a); } } if (!this.song) return;
    this.H += (this.heat - this.H) * 0.06; if (now - this.mixed > 0.1) { this.mixed = now; this.mix(); }
    if (!this.next || this.next < now - 0.3) this.next = now + 0.05; // after a hitch, skip ahead rather than catch up
    while (this.next < now + look) { this.one(this.next); this.step++; this.next += this.sx; }
  }
  // one sixteenth
  one(t0) {
    let S = this.scene, n = this.step % S.L; if (n % 16 === 0 && this.queued) { S = this.scene = this.song.sc[this.queued]; this.sName = this.queued; this.queued = null; this.step = n = 0; this.hit = true; } else if (n === 0 && this.step && S.next) { this.sName = S.next; S = this.scene = this.song.sc[S.next]; this.step = 0; }
    const q = n % 16, bar = n >> 4, sx = this.sx, h = this.H, pass = Math.floor(this.step / S.L), t = t0 + (q % 2 ? (this.song.swing || 0) * sx : 0), C = S.at[n], K = this.desk, V = { x: 1, o: 0.62, '-': 0.3 }, hu = () => 0.95 + Math.random() * 0.1;
    if (this.hit) { this.hit = false; this.drum('crash', t, 0.5); this.drum('drop', t, 0.55); }
    const rolling = this.queued && q >= 8, fill = !rolling && S.L >= 128 && bar % 8 === 7 && q >= 12;
    if (this.queued && this.rolled !== this.step - q) { if (q <= 10) { this.rolled = this.step - q; const left = (16 - q) * sx; this.drum('riser', t, 0.34, 0, Math.max(0, 1.6 - left)); } }
    for (const d of S.drums) { if (d.hot > h) continue; const v = V[S.pick(d.p, bar)[q]]; if (!v) continue; if (rolling && d.i !== 'kick' && d.i !== 'hat') continue; if (d.i === 'kick' || d.i === 'kickS') this.pump(t, v * (d.i === 'kick' ? 1 : 0.4)); this.drum(d.i, t, v * (LEVEL[d.i] || 0.5) * hu(), PAN[d.i] || 0); }
    if (rolling) { const u = (q - 8) / 8; this.drum('snare', t, 0.16 + 0.42 * u, 0, 0, 1 + u * 0.25); if (q >= 12) this.drum('tom', t, 0.5, q % 2 ? 0.4 : -0.4, 0, 1.5 - (q - 12) * 0.2); } else if (fill) this.drum('tom', t, 0.55, (q - 13.5) * 0.3, 0, 1.6 - (q - 12) * 0.22);
    // bass and riff
    for (const B of [S.bass, S.riff]) if (B) { const p = S.pick(B.p, bar), ch = p[q]; if (ch === '.' || ch === '-') continue; const third = C.iv[1], iv = { 0: 0, o: 12, 5: 7, 7: C.iv[3] === 11 ? 11 : 10, 3: third, 2: 2 }[ch], len = S.held(p, q); this.note(B.i, C.root + iv + (B === S.riff ? 12 : 0), t, sx * len * 0.94, (B.v || 1) * (q % 4 === 0 ? 1 : 0.86) * (B === S.riff ? 0.62 : 0.8) * hu(), B === S.riff ? K.chord : K.bass); }
    if (S.pad && (q === 0 || C !== S.at[n - 1])) { let l = 1; while (n + l < S.L && S.at[n + l] === C && l < 16) l++; for (const m of C.pad) this.note(S.pad.i, m, t, sx * l * 0.98, 0.2 * (S.pad.v || 1) * (S.pad.i === 'choir' ? 1.15 : 1), K.chord, { a: 0.05, r: 0.12 }); }
    if (S.stab) { const p = S.pick(S.stab.p, bar); if (p[q] === 'x') { const i = S.stab.i || 'saws', l = S.held(p, q); for (const m of C.pad) this.note(i, m + (i === 'saws' ? 0 : 0), t, sx * l * 0.9, 0.21 * (S.stab.v || 1) * hu(), K.chord, { r: 0.04 }); } }
    if (S.arp) { const p = S.pick(S.arp.p, bar), ch = p[q]; if (ch !== '.') { const i = parseInt(ch, 16), a = C.arp; this.note(S.arp.i || 'pluck', a[i % a.length] + 12 * Math.floor(i / a.length) + (S.arp.i ? 0 : 0), t, sx * 1.6, 0.5 * (S.arp.v || 1) * (q % 4 === 0 ? 1 : 0.74) * hu(), K.arp, { pan: q % 2 ? 0.35 : -0.35 }); } }
    const M = pass % 2 && S.leadB ? S.leadB : S.lead; if (M) {
      const o = M.on[n]; if (o) { const v = (M.v || 1) * 0.62, d = sx * o.len * 0.95, g = M.glide && o.from ? { from: o.from, gl: M.glide } : {}; this.note(M.i, o.m, t, d, v * (SOFTER[M.i] || 1), K.lead, { r: 0.07, ...g }); if (M.with) this.note(M.with, o.m - (M.oct || 0), t, d, v * 0.42, K.lead, { r: 0.07 }); if (M.top && h > 0.68) this.note('lead', o.m + 12, t, d, v * 0.24, K.lead, { r: 0.06, pan: 0.3 }); }
      const u = M.onL[n]; if (u) this.note('lead', u.m, t, sx * u.len * 0.9, 0.24, K.lead, { r: 0.06, pan: -0.3 });
    }
  }
  pump(t, v) { const g = this.desk.duck.gain; g.setValueAtTime(1 - 0.5 * v, t); g.linearRampToValueAtTime(1, t + 0.2); } // everything else ducks under the kick
  src(b, t) { const s = this.c.createBufferSource(); s.buffer = b.a; this.live++; s.onended = () => { this.live--; }; return s; }
  drum(n, t, v, pan = 0, off = 0, rate = 1) { const b = this.get(n, 0); if (!b || !this.desk) return; const s = this.src(b, t), g = this.c.createGain(); g.gain.value = v; s.playbackRate.value = rate; s.connect(g); this.place(g, pan, this.desk.drum); if (n === 'snare' || n === 'clap' || n === 'crash' || n === 'snap') { const w = this.c.createGain(); w.gain.value = 0.16; g.connect(w); w.connect(this.desk.room); } s.start(t, off); }
  place(g, pan, to) { if (pan && !this.light && this.c.createStereoPanner) { const p = this.c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); }
  note(n, m, t, d, v, bus, o = {}) {
    const A = AT[n]; let at = A[0]; for (const a of A) if (Math.abs(a - m) < Math.abs(at - m)) at = a; const b = this.get(n, at); if (!b) return; if (this.live > (this.light ? 72 : 120)) return;
    const s = this.src(b, t), g = this.c.createGain(), k = Math.pow(2, (m - at) / 12), r = o.r ?? 0.03; if (o.from) { s.playbackRate.setValueAtTime(Math.pow(2, (o.from - at) / 12), t); s.playbackRate.exponentialRampToValueAtTime(k, t + o.gl); } else s.playbackRate.value = k;
    if (b.ls && d * k > b.ls) { s.loop = true; s.loopStart = b.ls; s.loopEnd = b.le; } if (o.a) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + o.a); } else g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + d, r); s.connect(g); this.place(g, o.pan, bus); s.start(t); s.stop(t + d + r * 6);
  }
}
const LEVEL = { kick: 0.76, kickS: 0.74, snare: 0.62, snap: 0.55, clap: 0.46, hat: 0.27, open: 0.27, ride: 0.3, crash: 0.45, tom: 0.55, rim: 0.3, shaker: 0.27, bell: 0.3 }, PAN = { hat: 0.18, open: 0.18, ride: -0.3, shaker: -0.28, rim: 0.3, bell: 0.34 }, SOFTER = { spook: 0.55, glass: 1.1, keys: 1.1, choir: 1.1 };
