// Space Race: every sound is made on the spot with Web Audio: engines, blasters,
// bumps, and the music. /shared/steady-sound.js keeps it alive on iPhone and iPad.
import { clamp, rnd } from './util.js';
import { Band, uses, want } from './music.js';
import { SONGS } from './songs.js';
let ctx = null, master, sfx, mus, mwet, conv, wet, noise, live = 0;
export const prefs = { sound: true, music: true };
const UA = navigator.userAgent, LIGHT = /iP(hone|ad|od)|Android/.test(UA) || (/Macintosh/.test(UA) && 'ontouchend' in document), MAX = LIGHT ? 44 : 90;
function init() {
  if (ctx) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { ctx = new AC(); } catch (e) { return; }
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2;
  master = ctx.createGain(); sfx = ctx.createGain(); mus = ctx.createGain(); wet = ctx.createGain(); conv = ctx.createConvolver(); wet.gain.value = 0.22;
  const n = Math.floor(ctx.sampleRate * 1.1), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } conv.buffer = b;
  mwet = ctx.createGain(); mwet.connect(wet); sfx.connect(master); mus.connect(master); wet.connect(conv); const wo = ctx.createGain(); wo.gain.value = 0.9; conv.connect(wo); wo.connect(master); const trim = ctx.createGain(); trim.gain.value = 0.82; master.connect(comp); comp.connect(trim); trim.connect(ctx.destination);
  const m = ctx.sampleRate * 2; noise = ctx.createBuffer(1, m, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < m; i++) d[i] = Math.random() * 2 - 1; setPrefs({});
}
['touchend', 'pointerup', 'click', 'keydown'].forEach(e => document.addEventListener(e, () => { init(); if (ctx && ctx.state !== 'running' && !held) ctx.resume().catch(() => {}); }, { capture: true, passive: true }));
let held = false; export function suspend(on) { held = on; if (ctx) (on ? ctx.suspend() : ctx.resume()).catch(() => {}); }
export function setPrefs(o) { Object.assign(prefs, o); if (!ctx) return; master.gain.setTargetAtTime(prefs.sound ? 0.9 : 0, ctx.currentTime, 0.04); for (const [g, v] of [[mus, 0.5], [mwet, 0.5]]) g.gain.setTargetAtTime(prefs.music ? v : 0, ctx.currentTime, 0.1); }
const ok = () => ctx && ctx.state === 'running' && live < MAX;
export const audioInfo = () => ({ state: ctx ? ctx.state : 'none', live, t: ctx ? ctx.currentTime : 0 });
// one voice: a shaped tone or a shaped hiss
function out(vol, pan, echo, dest) { const g = ctx.createGain(); let e = g; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); e = p; } e.connect(dest || sfx); if (echo) { const s = ctx.createGain(); s.gain.value = echo; e.connect(s); s.connect(wet); } g.gain.value = vol; return g; }
function run(src, t, d) { live++; src.onended = () => { live--; }; src.start(t); src.stop(t + d + 0.03); }
function tone(f0, f1, d, o = {}) { if (!ok()) return; const t = ctx.currentTime + (o.at || 0), s = ctx.createOscillator(), g = out(0, o.pan, o.echo ?? 0.3, o.dest), v = o.vol ?? 0.2; s.type = o.type || 'sine'; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d * (o.bend ?? 1)); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0008, t + d); let e = s; if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); f.frequency.exponentialRampToValueAtTime(o.lp1 || o.lp, t + d); f.Q.value = o.q || 1; s.connect(f); e = f; } e.connect(g); run(s, t, d); }
function hiss(f0, f1, d, o = {}) { if (!ok()) return; const t = ctx.currentTime + (o.at || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = out(0, o.pan, o.echo ?? 0.3, o.dest); s.buffer = noise; s.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q ?? 0.8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.vol ?? 0.2, t + (o.a ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(f); f.connect(g); live++; s.onended = () => { live--; }; s.start(t, Math.random()); s.stop(t + d + 0.03); }
export const S = {
  panel(on) { tone(on ? 1900 : 2300, 900, 0.03, { type: 'square', vol: 0.07, lp: 5000 }); tone(on ? 330 : 220, on ? 110 : 440, on ? 0.5 : 0.3, { type: 'sine', vol: 0.09 }); }, // a good solid switch, then the lights go down
  ui() { tone(520, 780, 0.06, { type: 'square', vol: 0.05, lp: 2400 }); }, back() { tone(520, 330, 0.08, { type: 'square', vol: 0.05, lp: 1800 }); }, no() { tone(170, 130, 0.16, { type: 'square', vol: 0.09, lp: 900 }); },
  buy() { [392, 523, 659, 784].forEach((f, i) => tone(f, f, 0.16, { at: i * 0.06, type: 'triangle', vol: 0.15 })); hiss(2400, 700, 0.3, { vol: 0.08 }); S.ratchet(); },
  ratchet() { for (let i = 0; i < 6; i++) hiss(3200, 1800, 0.03, { at: i * 0.055, vol: 0.16, q: 3 }); }, clank() { tone(820, 760, 0.25, { type: 'triangle', vol: 0.14 }); tone(1310, 1240, 0.18, { vol: 0.08 }); hiss(2600, 900, 0.07, { vol: 0.22 }); }, pour() { for (let i = 0; i < 3; i++) tone(rnd(190, 320), rnd(320, 520), 0.09, { at: i * 0.07, vol: 0.09 }); }, squeak() { tone(900, 1700, 0.11, { vol: 0.05, type: 'triangle' }); }, puff() { hiss(900, 2400, 0.16, { vol: 0.16 }); },
  count(n) { tone(330, 330, 0.34, { type: 'square', vol: 0.13, lp: 1700 }); tone(165, 165, 0.34, { type: 'sawtooth', vol: 0.1, lp: 800 }); }, go() { tone(660, 660, 0.8, { type: 'square', vol: 0.13, lp: 2600 }); tone(330, 330, 0.8, { type: 'sawtooth', vol: 0.12, lp: 1400 }); hiss(300, 3000, 0.9, { vol: 0.2, a: 0.1 }); },
  // ten of these a second, so each is short, soft-edged and never quite the same pitch
  laser(v = 1, pan = 0) { const k = rnd(0.94, 1.06); tone(1750 * k, 190, 0.1, { type: 'sawtooth', vol: 0.1 * v, lp: 4200, lp1: 500, bend: 0.7, echo: 0.22, pan }); tone(420 * k, 70, 0.07, { type: 'triangle', vol: 0.13 * v, echo: 0, pan }); },
  grab() { tone(1568, 1568, 0.03, { type: 'square', vol: 0.028, lp: 3600, echo: 0 }); tone(2093, 2093, 0.045, { type: 'square', vol: 0.03, lp: 4200, at: 0.035, echo: 0 }); },
  seek(u) { tone(880 + 330 * u, 880 + 330 * u, 0.05, { type: 'square', vol: 0.045, lp: 3000, echo: 0.1 }); }, locked() { for (let i = 0; i < 3; i++) tone(1397, 1397, 0.055, { type: 'square', vol: 0.06, lp: 3400, at: i * 0.07, echo: 0.2 }); },
  rev() { tone(70, 210, 0.16, { type: 'sawtooth', vol: 0.2, lp: 900 }); tone(210, 80, 0.3, { type: 'sawtooth', vol: 0.18, lp: 900, at: 0.15 }); }, charged() { tone(660, 990, 0.07, { type: 'triangle', vol: 0.06, echo: 0.1 }); },
  boost(v = 1) { tone(95, 30, 0.5, { vol: 0.6 * v, echo: 0.2 }); tone(75, 300, 0.55, { type: 'sawtooth', vol: 0.24 * v, lp: 700, lp1: 3600, a: 0.01 }); hiss(260, 4200, 0.22, { vol: 0.5 * v, a: 0.01 }); hiss(3600, 500, 1.0, { vol: 0.26 * v, at: 0.16, a: 0.03, type: 'lowpass' }); },
  tink(v = 1) { tone(rnd(1700, 2200), 1500, 0.1, { type: 'triangle', vol: 0.07 * v }); }, empty() { hiss(1500, 1200, 0.03, { vol: 0.2, q: 4 }); tone(140, 120, 0.07, { type: 'square', vol: 0.08, lp: 700 }); },
  boom(z, v, pan) { tone(150 - z * 50, 26, 0.45 + z * 0.65, { vol: 0.5 * v, pan, echo: 0.5 }); hiss(1500 - z * 600, 90, 0.4 + z * 0.8, { type: 'lowpass', vol: 0.5 * v, pan, echo: 0.6 }); if (z > 0.35) for (let i = 0; i < 4; i++) hiss(rnd(1600, 3600), 900, 0.06, { at: 0.08 + i * rnd(0.04, 0.09), vol: 0.07 * v, q: 3 }); },
  glass(v = 1) { hiss(6500, 2500, 0.28, { vol: 0.24 * v, type: 'highpass' }); for (let i = 0; i < 7; i++) tone(rnd(1900, 5200), rnd(1800, 4600), rnd(0.08, 0.3), { at: i * 0.024, vol: 0.05 * v, type: 'triangle' }); },
  bump(p, metal, pan) { tone(120, 42, 0.16 + p * 0.16, { vol: 0.3 + 0.35 * p, pan }); hiss(900, 160, 0.12 + p * 0.12, { type: 'lowpass', vol: 0.3 * p + 0.1, pan }); if (metal) { tone(rnd(380, 460), 330, 0.2, { type: 'triangle', vol: 0.12 * p + 0.03, pan }); tone(rnd(1000, 1300), 900, 0.1, { type: 'square', vol: 0.04 * p, pan, lp: 2600 }); } },
  sizzle() { hiss(3000, 800, 0.5, { vol: 0.3 }); }, whoosh() { hiss(300, 1600, 0.16, { vol: 0.24, a: 0.07 }); hiss(1600, 200, 0.3, { at: 0.13, vol: 0.2 }); },
  rock(n) { const st = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; const f = 587 * Math.pow(2, st[Math.min(n, 10)] / 12); tone(f, f, 0.12, { type: 'triangle', vol: 0.13 }); tone(f * 2, f * 2, 0.2, { vol: 0.06, at: 0.02 }); },
  pad(ring) { tone(180, 720, 0.4, { type: 'sawtooth', vol: 0.14, lp: 900, lp1: 4200, q: 4 }); hiss(400, 3200, 0.5, { vol: 0.24, a: 0.05 }); if (ring) tone(880, 1320, 0.3, { type: 'triangle', vol: 0.1 }); },
  launch() { tone(60, 190, 1.5, { type: 'sawtooth', vol: 0.34, lp: 400, lp1: 2600, a: 0.05 }); hiss(150, 2600, 1.8, { type: 'lowpass', vol: 0.55, a: 0.12 }); tone(110, 30, 0.9, { vol: 0.5 }); },
  missile(v = 1) { hiss(700, 3400, 0.7, { vol: 0.3 * v, a: 0.03 }); tone(130, 420, 0.5, { type: 'sawtooth', vol: 0.12 * v, lp: 1400 }); }, warn() { tone(980, 980, 0.07, { type: 'square', vol: 0.09, lp: 3000 }); tone(740, 740, 0.07, { type: 'square', vol: 0.09, lp: 3000, at: 0.09 }); },
  pickup() { [660, 880, 1320].forEach((f, i) => tone(f, f, 0.14, { at: i * 0.05, type: 'square', vol: 0.07, lp: 3000 })); }, letter() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f * 1.01, 0.4, { at: i * 0.07, type: 'triangle', vol: 0.13, echo: 0.8 })); },
  honk(v = 1) { for (const f of [311, 392]) { tone(f, f, 0.13, { type: 'sawtooth', vol: 0.09 * v, lp: 1700 }); tone(f, f, 0.3, { type: 'sawtooth', vol: 0.09 * v, lp: 1700, at: 0.18 }); } }, boink() { tone(210, 640, 0.13, { vol: 0.3 }); tone(640, 260, 0.2, { vol: 0.24, at: 0.12 }); },
  place(up) { (up ? [523, 784] : [392, 294]).forEach((f, i) => tone(f, f, 0.15, { at: i * 0.08, type: 'square', vol: 0.07, lp: 2400 })); },
  finish(win) { (win ? [523, 659, 784, 1047, 784, 1047, 1319] : [523, 587, 659, 784]).forEach((f, i) => { tone(f, f, 0.32, { at: i * 0.13, type: 'square', vol: 0.1, lp: 3000 }); tone(f / 2, f / 2, 0.32, { at: i * 0.13, type: 'sawtooth', vol: 0.08, lp: 1200 }); }); },
};
// ------------------------------------------------------------------ the engine: a deep hum that climbs, wind over it, a shudder in tunnels
export class Engine {
  constructor(base = 1) { this.b = base; this.on = false; }
  start() { if (!ctx || this.on) return; const t = ctx.currentTime, g = this.g = ctx.createGain(); g.gain.value = 0; g.connect(sfx); this.o = [['sawtooth', 1], ['sawtooth', 1.007], ['square', 0.5], ['triangle', 2.01]].map(([ty, k], i) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = ty; o.frequency.value = 55 * k; v.gain.value = [0.3, 0.3, 0.24, 0.1][i]; o.connect(v); o.start(t); return { o, v, k }; }); this.f = ctx.createBiquadFilter(); this.f.type = 'lowpass'; this.f.Q.value = 2.4; this.o.forEach(x => x.v.connect(this.f)); this.f.connect(g); this.n = ctx.createBufferSource(); this.n.buffer = noise; this.n.loop = true; this.nf = ctx.createBiquadFilter(); this.nf.type = 'bandpass'; this.nf.Q.value = 0.6; this.ng = ctx.createGain(); this.ng.gain.value = 0; this.n.connect(this.nf); this.nf.connect(this.ng); this.ng.connect(sfx); this.n.start(t); this.w = ctx.createGain(); this.w.gain.value = 0; g.connect(this.w); this.w.connect(wet); this.on = true; this.at = 0; }
  set(v, boost, tube, lift = 0) { if (!this.on) { if (ctx && ctx.state === 'running') this.start(); else return; } const n = performance.now(); if (n - this.at < 50) return; this.at = n; const t = ctx.currentTime, k = clamp(v / 300, 0, 1.3), f = (44 + 82 * k + (boost ? 20 : 0) + lift * 4) * this.b; this.o.forEach(x => x.o.frequency.setTargetAtTime(f * x.k, t, 0.06)); this.f.frequency.setTargetAtTime(240 + 1300 * k + (boost ? 1500 : 0), t, 0.08); this.g.gain.setTargetAtTime(0.1 + 0.1 * k + (boost ? 0.07 : 0), t, 0.08); this.nf.frequency.setTargetAtTime(400 + 2100 * k, t, 0.1); this.ng.gain.setTargetAtTime(0.02 + 0.12 * k * k + (boost ? 0.1 : 0), t, 0.1); this.w.gain.setTargetAtTime(tube ? 0.7 : 0.08, t, 0.15); }
  stop() { if (!this.on) return; this.on = false; const t = ctx.currentTime; this.g.gain.setTargetAtTime(0, t, 0.1); this.ng.gain.setTargetAtTime(0, t, 0.1); this.o.forEach(x => x.o.stop(t + 0.7)); this.n.stop(t + 0.7); }
}
// ------------------------------------------------------------------ the music: written in songs.js, played by music.js
let band = null, song = null, warm = false;
const Bd = () => { if (!band && ctx) { band = new Band(ctx, mus, mwet, LIGHT); if (song) band.play(song); band.heat = heat; if (spot) { band.cue(spot); } } return band; }; let heat = 0.5, spot = null;
export function play(name) { song = name; spot = null; if (Bd()) band.play(name); if (!warm) { warm = true; want(uses(SONGS[name])); setTimeout(() => want(['race', 'shop', 'win'].flatMap(k => uses(SONGS[k]))), 1500); } }
export function scene(name) { spot = name; if (Bd()) band.go(name); } // at the next bar line
export function cue(name, at) { spot = name; if (Bd()) band.cue(name, at); } // this instant
export function setHeat(h) { heat = h; if (band) band.heat = h; }
export const musicInfo = () => (band ? { song: band.name, scene: band.sName, step: band.step, live: band.live, heat: band.H, on: !!band.song } : null);
export function musicTick() { if (!ctx || ctx.state !== 'running' || !Bd()) return; if (!prefs.music || !prefs.sound) { band.next = 0; return; } band.tick(); }
