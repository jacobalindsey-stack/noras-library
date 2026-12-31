// Christmas Dash: every sound is made on the spot with Web Audio. Sounds in
// the world come from where they happen (3D panning, best with headphones),
// and each place has its own echo: wide night air outside, wood rooms inside.
import { VOICES, render as renderVoice } from './voice.js';
let ctx = null, master, comp, sfx, mus, amb, revIn, conv, revOut, noiseBuf, stuckSince = 0;
// iPhones, iPads and other phones get lighter sound so it never stutters:
// simple left/right panning instead of the costly 3D kind, a roomier sound
// buffer, a shorter echo and fewer sounds at once.
const UA = navigator.userAgent;
const IOS = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && 'ontouchend' in document);
export const LIGHT = IOS || /Android/.test(UA);
const MAX_LIVE = LIGHT ? 56 : 160;
let live = 0; // little sounds playing right now
const busy = () => live > MAX_LIVE;
// at most one change to a moving sound every so often (a change every frame piles up work)
const due = (o, ms) => { const n = performance.now(); if (n - (o._at || 0) < ms) return false; o._at = n; return true; };
export const prefs = { sound: true, music: true };
export const A = { get ctx() { return ctx; }, get mus() { return mus; }, get revIn() { return revIn; }, get sfx() { return sfx; } };

function init(fresh) {
  if (ctx && !fresh) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  if (fresh && ctx) { try { ctx.close(); } catch (e) {} }
  try { ctx = new AC({ latencyHint: LIGHT ? 'balanced' : 'interactive' }); } catch (e) { ctx = new AC(); }
  live = 0; lastCT = -1; still = 0; stale = false;
  // iOS stops the sound for calls, alarms, Siri and other apps: pick it up again
  ctx.onstatechange = () => { if (ctx && (ctx.state === 'interrupted' || ctx.state === 'suspended') && !document.hidden && !held) setTimeout(wake, 300); };
  comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
  master = ctx.createGain(); master.gain.value = prefs.sound ? 0.95 : 0;
  sfx = ctx.createGain(); sfx.gain.value = 1;
  amb = ctx.createGain(); amb.gain.value = 0.9;
  mus = ctx.createGain(); mus.gain.value = prefs.music ? 0.36 : 0;
  revIn = ctx.createGain(); revIn.gain.value = 1;
  conv = ctx.createConvolver(); revOut = ctx.createGain(); revOut.gain.value = 0.5;
  revIn.connect(conv); conv.connect(revOut); revOut.connect(master);
  sfx.connect(master); amb.connect(master); mus.connect(master); master.connect(comp); comp.connect(ctx.destination);
  const len = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  setReverb(curRev);
  loops.forEach(l => l.rebuild && l.rebuild());
  return true;
}
// iPhone and iPad only start sound from a finger lift or click, and the ring
// switch mutes pages unless they say they are playing media.
export function unlock() {
  if (stale && ctx) { init(true); stuckSince = 0; }
  if (!init()) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  if (ctx.state !== 'running') {
    if (stuckSince && performance.now() - stuckSince > 1200) { init(true); stuckSince = performance.now(); }
    else if (!stuckSince) stuckSince = performance.now();
    try { const p = ctx.resume(); if (p && p.then) p.then(() => { if (ctx.state === 'running') stuckSince = 0; }, () => {}); } catch (e) {}
  } else stuckSince = 0;
  try { const b = ctx.createBuffer(1, 1, 22050); const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) {}
  silentLoop();
  warmVoices();
}
let silentEl = null;
function silentLoop() {
  if (silentEl || navigator.audioSession || !/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return;
  const sr = 8000, n = sr / 2, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  silentEl = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
  silentEl.loop = true; silentEl.setAttribute('playsinline', ''); silentEl.volume = 0.01;
  silentEl.play().catch(() => { silentEl = null; });
}
['touchend', 'click', 'keydown', 'pointerup'].forEach(ev => document.addEventListener(ev, unlock, { passive: true, capture: true }));
// a watchdog: sound that iOS paused is resumed, and sound whose clock has stopped
// (it can come back from a sleep looking fine but silent) is rebuilt at the next tap
let lastCT = -1, still = 0, stale = false, held = false, hiddenAt = 0;
function wake() { if (!ctx || document.hidden || held || ctx.state === 'closed') return; try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
setInterval(() => {
  if (!ctx || document.hidden || held) return;
  if (ctx.state === 'running') {
    const t = ctx.currentTime;
    if (t === lastCT) { if (++still >= 2) stale = true; } else still = 0;
    lastCT = t;
  } else wake();
}, 1000);
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { hiddenAt = performance.now(); return; }
  // back after a long while (the iPad slept): start fresh at the next tap
  if (hiddenAt && performance.now() - hiddenAt > 30000) stale = true;
  lastCT = -1; still = 0; wake();
});
addEventListener('pageshow', () => { lastCT = -1; still = 0; wake(); });
export function suspend(on) { if (!ctx) return; held = !!on; try { on ? ctx.suspend() : ctx.resume(); } catch (e) {} }
export function soundStale() { stale = true; } // for tests: as if the iPad slept
export const soundInfo = () => ({ state: ctx ? ctx.state : 'none', live, stale, light: LIGHT, rate: ctx ? ctx.sampleRate : 0 });
export function setPrefs(o) {
  Object.assign(prefs, o); if (!ctx) return;
  master.gain.setTargetAtTime(prefs.sound ? 0.95 : 0, ctx.currentTime, 0.05);
  mus.gain.setTargetAtTime(prefs.music ? 0.36 : 0, ctx.currentTime, 0.2);
}
export const ok = () => ctx && ctx.state === 'running';
export const time = () => (ctx ? ctx.currentTime : 0);

// ------------------------------------------------------------------ echo
let curRev = { decay: 1.6, wet: 0.35, bright: 0.5, pre: 0.02 };
export function setReverb(o) {
  curRev = { ...curRev, ...o };
  if (!ctx) return;
  const sr = ctx.sampleRate, len = Math.floor(sr * Math.min(curRev.decay, LIGHT ? 1.2 : 9)), b = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0; const k = 0.15 + curRev.bright * 0.8;
    const pre = Math.floor(curRev.pre * sr);
    for (let i = 0; i < len; i++) {
      if (i < pre) { d[i] = 0; continue; }
      const t = (i - pre) / sr;
      lp += (Math.random() * 2 - 1 - lp) * k;
      d[i] = lp * Math.exp(-t * 6.9 / curRev.decay) * (i - pre < 40 ? (i - pre) / 40 : 1);
    }
    // a few early reflections, different per ear
    for (let r = 0; r < 6; r++) { const at = pre + Math.floor((0.008 + Math.random() * 0.05) * sr); if (at < len) d[at] += (Math.random() < 0.5 ? -1 : 1) * 0.5 * (1 - r / 6); }
  }
  conv.buffer = b;
  revOut.gain.setTargetAtTime(curRev.wet, ctx.currentTime, 0.3);
}

// ------------------------------------------------------------------ listener + 3D
const L = { x: 0, y: 0, z: 0 };
export function setListener(px, py, pz, fx, fy, fz, ux = 0, uy = 1, uz = 0) {
  L.x = px; L.y = py; L.z = pz;
  if (!ctx || !due(L, LIGHT ? 70 : 40)) return;
  const l = ctx.listener, t = ctx.currentTime, k = LIGHT ? 0.05 : 0.03;
  if (l.positionX) {
    l.positionX.setTargetAtTime(px, t, k); l.positionY.setTargetAtTime(py, t, k); l.positionZ.setTargetAtTime(pz, t, k);
    l.forwardX.setTargetAtTime(fx, t, k); l.forwardY.setTargetAtTime(fy, t, k); l.forwardZ.setTargetAtTime(fz, t, k);
    l.upX.setTargetAtTime(ux, t, k); l.upY.setTargetAtTime(uy, t, k); l.upZ.setTargetAtTime(uz, t, k);
  } else { try { l.setPosition(px, py, pz); l.setOrientation(fx, fy, fz, ux, uy, uz); } catch (e) {} }
}
// where a sound goes: a 3D point (with echo) or straight to the ears
function out(pos, o = {}) {
  const g = ctx.createGain(); g.gain.value = 1;
  if (pos) {
    const p = ctx.createPanner(); p.panningModel = LIGHT ? 'equalpower' : 'HRTF'; p.distanceModel = 'inverse';
    p.refDistance = o.ref || 2; p.maxDistance = 400; p.rolloffFactor = o.roll ?? 1.1;
    if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(pos[0], pos[1], pos[2]);
    g.connect(p); p.connect(o.bus || sfx);
    const send = ctx.createGain(); send.gain.value = o.wet ?? 0.6; p.connect(send); send.connect(revIn);
    g._p = p;
  } else {
    g.connect(o.bus || sfx);
    if (o.wet) { const send = ctx.createGain(); send.gain.value = o.wet; g.connect(send); send.connect(revIn); }
  }
  return g;
}
export function movePanner(node, x, y, z) {
  if (!node || !node._p || !ctx || !due(node, 60)) return; const p = node._p, t = ctx.currentTime;
  if (p.positionX) { p.positionX.setTargetAtTime(x, t, 0.05); p.positionY.setTargetAtTime(y, t, 0.05); p.positionZ.setTargetAtTime(z, t, 0.05); } else p.setPosition(x, y, z);
}

// ------------------------------------------------------------------ building blocks
function env(g, t, a, peak, dec, hold = 0) {
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  if (hold) g.gain.setValueAtTime(Math.max(0.0002, peak), t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + dec);
}
function tone(t, f, dur, type, gain, dest, a = 0.004, hold = 0) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  const g = ctx.createGain(); env(g, t, a, gain, dur, hold); o.connect(g); g.connect(dest);
  live++; o.onended = () => { live--; o.disconnect(); g.disconnect(); };
  o.start(t); o.stop(t + a + hold + dur + 0.05); return o;
}
function noise(t, dur, type, f, q, gain, dest, a = 0.003, hold = 0) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const bf = ctx.createBiquadFilter(); bf.type = type; bf.frequency.setValueAtTime(f, t); bf.Q.value = q;
  const g = ctx.createGain(); env(g, t, a, gain, dur, hold);
  s.connect(bf); bf.connect(g); g.connect(dest);
  live++; s.onended = () => { live--; s.disconnect(); bf.disconnect(); g.disconnect(); };
  s.start(t, Math.random() * 1.5); s.stop(t + a + hold + dur + 0.05);
  return { s, bf, g };
}
// a voice: a buzzy source through moving formants
// spec: { dur, f0:[[t,hz]], fm:[[t,f1,f2,f3]], amp:[[t,a]], breath, type }
function vox(t, dest, sp) {
  const o = ctx.createOscillator(); o.type = sp.type || 'sawtooth';
  sp.f0.forEach(([tt, hz], i) => i === 0 ? o.frequency.setValueAtTime(hz, t + tt) : o.frequency.linearRampToValueAtTime(hz, t + tt));
  const vib = ctx.createOscillator(); vib.frequency.value = sp.vib || 5.5; const vg = ctx.createGain(); vg.gain.value = (sp.f0[0][1]) * 0.012; vib.connect(vg); vg.connect(o.frequency);
  const src = ctx.createGain(); src.gain.value = 1; o.connect(src);
  if (sp.breath) { const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const ng = ctx.createGain(); ng.gain.value = sp.breath; n.connect(ng); ng.connect(src); n.start(t, Math.random()); n.stop(t + sp.dur + 0.1); }
  const amp = ctx.createGain(); amp.gain.value = 0.0001;
  sp.amp.forEach(([tt, a]) => amp.gain.linearRampToValueAtTime(Math.max(0.0001, a), t + tt));
  const qs = [7, 10, 12], gs = [1, 0.55, 0.25];
  for (let k = 0; k < 3; k++) {
    const bf = ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.Q.value = qs[k];
    sp.fm.forEach((row, i) => { const hz = row[k + 1] || (row[2] * 1.4); i === 0 ? bf.frequency.setValueAtTime(hz, t + row[0]) : bf.frequency.linearRampToValueAtTime(hz, t + row[0]); });
    const fg = ctx.createGain(); fg.gain.value = gs[k] * 2.2; src.connect(bf); bf.connect(fg); fg.connect(amp);
  }
  amp.connect(dest);
  o.start(t); vib.start(t); o.stop(t + sp.dur + 0.1); vib.stop(t + sp.dur + 0.1);
}
const P = (pos) => (Array.isArray(pos) ? pos : pos ? [pos.x, pos.y, pos.z] : null);

// ------------------------------------------------------------------ voices
// Santa's laugh and the children are human voices made sample by sample in
// voice.js (throat pulses with a real voice's wobble, breath, and the mouth's
// resonances), each rendered once into a buffer, a few takes of each so they
// never sound the same twice. The takes are made a little at a time after the
// first tap, so nothing stalls when a child gasps.
let vctx = null; const takes = new Map();
const HO_GAIN = 0.5, SHH_GAIN = 0.28, KID_GAIN = 0.4;
function take(name, i) {
  const v = VOICES[name], d = renderVoice(v.make(17 + i * 101), ctx.sampleRate, { seed: 7 + i * 13 });
  const b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.getChannelData(0).set(d); return b;
}
function voiceBuf(name) {
  if (vctx !== ctx) { takes.clear(); vctx = ctx; }
  let list = takes.get(name); if (!list) takes.set(name, list = []);
  if (!list.length) list.push(take(name, 0));
  return list[Math.floor(Math.random() * list.length)];
}
// fill in the other takes in the background, one every so often
let warming = false, warmed = null;
function warmVoices() {
  if (warming || !ctx || warmed === ctx) return; warming = true;
  const todo = []; Object.keys(VOICES).forEach(n => { for (let i = 0; i < VOICES[n].n; i++) todo.push([n, i]); });
  const next = () => {
    if (!ctx) { warming = false; return; }
    if (vctx !== ctx) { takes.clear(); vctx = ctx; }
    const job = todo.shift(); if (!job) { warming = false; warmed = ctx; return; }
    const [n, i] = job; let list = takes.get(n); if (!list) takes.set(n, list = []);
    if (list.length === i) list.push(take(n, i));
    setTimeout(next, 120);
  };
  setTimeout(next, 1500);
}
function say(name, t, dest, gain) {
  const s = ctx.createBufferSource(); s.buffer = voiceBuf(name);
  const g = ctx.createGain(); g.gain.value = gain; s.connect(g); g.connect(dest);
  live++; s.onended = () => { live--; s.disconnect(); g.disconnect(); };
  s.start(t);
}
export const voiceInfo = () => Object.fromEntries([...takes].map(([k, v]) => [k, v.length]));

// ------------------------------------------------------------------ the sounds
export const S = {
  // UI
  click() { if (!ok()) return; const t = ctx.currentTime; tone(t, 1046, 0.06, 'sine', 0.12, out(null)); tone(t, 2093, 0.04, 'triangle', 0.04, out(null)); },
  page() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.12, 'bandpass', 2400, 0.8, 0.12, out(null)); },
  pick(n = 0) { // candy cane: a bell that climbs with every one in a row
    if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.25 });
    const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const f = 880 * Math.pow(2, steps[Math.min(n, steps.length - 1)] / 12);
    tone(t, f, 0.35, 'sine', 0.13, d); tone(t, f * 2.76, 0.12, 'sine', 0.05, d); tone(t + 0.04, f * 1.5, 0.3, 'triangle', 0.05, d);
  },
  sparkle(pos, k = 1) { if (!ok() || busy()) return; const t = ctx.currentTime, d = out(P(pos), { wet: 0.5, ref: 4 }); [1568, 2093, 2637, 3136].forEach((f, i) => tone(t + i * 0.045, f * (0.95 + Math.random() * 0.1), 0.28, 'sine', 0.07 * k, d)); },
  chime() { if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.4 }); [784, 988, 1175, 1568].forEach((f, i) => tone(t + i * 0.09, f, 0.7, 'triangle', 0.09, d)); },
  fanfare() { if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.4 }); [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(t + i * 0.1, f, 0.55, 'triangle', 0.1, d); tone(t + i * 0.1, f * 2, 0.35, 'sine', 0.03, d); }); },
  star(i) { if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.5 }); const f = [784, 988, 1319][i] || 1319; tone(t, f, 0.6, 'triangle', 0.13, d); tone(t, f * 2, 0.4, 'sine', 0.05, d); noise(t, 0.3, 'highpass', 6000, 1, 0.05, d); },
  oops() { if (!ok()) return; const t = ctx.currentTime; const o = tone(t, 520, 0.32, 'triangle', 0.1, out(null)); o.frequency.exponentialRampToValueAtTime(260, t + 0.3); },
  newThing() { if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.5 }); [659, 784, 1047, 1319, 1568].forEach((f, i) => tone(t + i * 0.07, f, 0.5, 'sine', 0.08, d)); },
  // sleigh bells: a cluster of bright, slightly out-of-tune little bells
  jingle(pos, k = 1, n = 5) {
    if (!ok() || busy()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 3, wet: 0.35 });
    for (let i = 0; i < n; i++) {
      const tt = t + Math.random() * 0.05, f = 2200 + Math.random() * 3200;
      tone(tt, f, 0.09 + Math.random() * 0.12, 'sine', 0.05 * k, d, 0.001);
      tone(tt, f * 1.47, 0.06, 'sine', 0.025 * k, d, 0.001);
    }
    noise(t, 0.05, 'highpass', 7000, 0.7, 0.04 * k, d);
  },
  bellsTrap(pos) { if (!ok()) return; for (let i = 0; i < 7; i++) setTimeout(() => S.jingle(pos, 2.2, 7), i * 70); },
  boing(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 6 }); const o = tone(t, 180, 0.35, 'sine', 0.25, d); o.frequency.exponentialRampToValueAtTime(420, t + 0.12); o.frequency.exponentialRampToValueAtTime(220, t + 0.3); S.jingle(pos, 1.2); },
  whee() { if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.3 }); for (let i = 0; i < 10; i++) tone(t + i * 0.05, 1200 + i * 220, 0.18, 'sine', 0.05, d); noise(t, 0.7, 'bandpass', 900, 1.2, 0.12, d, 0.2); },
  boost() { if (!ok()) return; const t = ctx.currentTime, d = out(null); const n = noise(t, 0.8, 'bandpass', 400, 1.5, 0.25, d, 0.05); n.bf.frequency.exponentialRampToValueAtTime(2400, t + 0.6); },
  dash() { if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.6 }); [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => { tone(t + i * 0.05, f, 0.6, 'triangle', 0.08, d); }); S.whee(); },
  hooves(pos) { if (!ok() || busy()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 5 }); for (let i = 0; i < 8; i++) { const tt = t + i * 0.07 + Math.random() * 0.02; noise(tt, 0.06, 'lowpass', 900, 1, 0.25, d); tone(tt, 120, 0.05, 'sine', 0.2, d); } },
  snowSlide(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 6 }); const n = noise(t, 1.1, 'lowpass', 2200, 0.6, 0.3, d, 0.08, 0.2); n.bf.frequency.exponentialRampToValueAtTime(500, t + 1.2); noise(t + 1.15, 0.25, 'lowpass', 400, 1, 0.35, d); },
  whoosh() { if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.3 }); const n = noise(t, 1.0, 'bandpass', 300, 1.2, 0.5, d, 0.15, 0.2); n.bf.frequency.exponentialRampToValueAtTime(1600, t + 0.4); n.bf.frequency.exponentialRampToValueAtTime(200, t + 1.2); },
  soot(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 3 }); noise(t, 0.45, 'lowpass', 700, 0.7, 0.45, d, 0.01); tone(t, 70, 0.25, 'sine', 0.35, d); },
  // ---- footsteps and the house
  step(pos, kind = 'walk', surf = 'wood') {
    if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 2.2, wet: 0.5 });
    const k = kind === 'tip' ? 0.18 : kind === 'run' ? 1 : 0.55;
    if (surf === 'rug') { noise(t, 0.08, 'lowpass', 500, 0.7, 0.18 * k, d); return; }
    if (surf === 'tile') { noise(t, 0.05, 'bandpass', 2600, 1.5, 0.22 * k, d); tone(t, 900, 0.03, 'triangle', 0.05 * k, d); return; }
    if (surf === 'snow' || surf === 'roof') { noise(t, 0.14, 'bandpass', 1400, 0.8, 0.3 * k, d, 0.02); return; }
    noise(t, 0.07, 'bandpass', 380 + Math.random() * 80, 1.2, 0.5 * k, d); tone(t, 95 + Math.random() * 20, 0.08, 'sine', 0.35 * k, d);
  },
  creak(pos, k = 1) {
    if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 2.5, wet: 0.6 });
    const dur = 0.35 + Math.random() * 0.35, f = 110 + Math.random() * 90;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (1.25 + Math.random() * 0.4), t + dur);
    const am = ctx.createOscillator(); am.type = 'square'; am.frequency.value = 22 + Math.random() * 18; const amg = ctx.createGain(); amg.gain.value = 0.5; am.connect(amg);
    const vca = ctx.createGain(); vca.gain.value = 0.5; amg.connect(vca.gain);
    const bf = ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 700 + Math.random() * 300; bf.Q.value = 5;
    const g = ctx.createGain(); env(g, t, 0.05, 0.35 * k, dur);
    o.connect(vca); vca.connect(bf); bf.connect(g); g.connect(d);
    o.start(t); am.start(t); o.stop(t + dur + 0.1); am.stop(t + dur + 0.1);
  },
  // things bumping, falling and landing: how hard sets how loud
  impact(pos, mat = 'wood', v = 1) {
    if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 2.5, wet: 0.55 }), k = Math.min(1.6, v / 3);
    switch (mat) {
      case 'glass':
        if (v > 4.5) { S.shatter(pos); return; }
        for (let i = 0; i < 3; i++) tone(t + i * 0.01, 2400 + Math.random() * 2600, 0.3, 'sine', 0.08 * k, d, 0.001);
        noise(t, 0.04, 'highpass', 4000, 1, 0.12 * k, d); break;
      case 'ceramic':
        if (v > 5) { S.shatter(pos, true); return; }
        tone(t, 1400 + Math.random() * 600, 0.15, 'triangle', 0.1 * k, d, 0.001); noise(t, 0.05, 'bandpass', 2500, 2, 0.15 * k, d); break;
      case 'metal': { // pots and pans: long ringing partials
        const f = 300 + Math.random() * 400;
        [1, 2.31, 3.89, 5.4].forEach((m, i) => tone(t, f * m, 0.9 - i * 0.15, 'sine', 0.09 * k / (i + 1), d, 0.001));
        noise(t, 0.06, 'bandpass', 3000, 1, 0.2 * k, d); break; }
      case 'plastic': tone(t, 500 + Math.random() * 300, 0.07, 'square', 0.05 * k, d, 0.001); noise(t, 0.04, 'bandpass', 1800, 2, 0.12 * k, d); break;
      case 'marble': tone(t, 3000 + Math.random() * 1500, 0.05, 'sine', 0.06 * k, d, 0.001); noise(t, 0.02, 'highpass', 5000, 1, 0.06 * k, d); break;
      case 'soft': noise(t, 0.09, 'lowpass', 380, 0.7, 0.3 * k, d); break;
      case 'present': noise(t, 0.08, 'bandpass', 900, 1, 0.22 * k, d); tone(t, 160, 0.06, 'sine', 0.18 * k, d); break;
      default: { // wood
        const f = 160 + Math.random() * 140; const o = tone(t, f, 0.12, 'sine', 0.3 * k, d, 0.001); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.1);
        noise(t, 0.06, 'bandpass', 900 + Math.random() * 400, 1.5, 0.25 * k, d); }
    }
  },
  shatter(pos, ceramic) {
    if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 3, wet: 0.6 });
    noise(t, 0.4, 'highpass', ceramic ? 2500 : 4000, 0.7, 0.4, d); tone(t, 110, 0.15, 'sine', 0.3, d);
    for (let i = 0; i < 12; i++) tone(t + 0.02 + Math.random() * 0.4, (ceramic ? 1500 : 2500) + Math.random() * 3500, 0.15 + Math.random() * 0.25, 'sine', 0.05, d, 0.001);
  },
  potCrash(pos) { if (!ok()) return; for (let i = 0; i < 6; i++) setTimeout(() => S.impact(pos, 'metal', 6 + Math.random() * 4), i * 90 + Math.random() * 60); },
  marbles(pos, k = 1) { if (!ok() || busy()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 2 }); for (let i = 0; i < 14; i++) tone(t + Math.random() * 0.5, 2800 + Math.random() * 2400, 0.04, 'sine', 0.05 * k, d, 0.001); },
  squeak(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 3 }); const o = tone(t, 1100, 0.25, 'sine', 0.2, d, 0.01, 0.05); o.frequency.linearRampToValueAtTime(1900, t + 0.08); o.frequency.linearRampToValueAtTime(1300, t + 0.28); },
  thump(pos, k = 1) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 3 }); const o = tone(t, 140, 0.25, 'sine', 0.45 * k, d); o.frequency.exponentialRampToValueAtTime(45, t + 0.22); noise(t, 0.12, 'lowpass', 500, 0.8, 0.25 * k, d); },
  flash(pos) { // the kids' trap camera: click, whine, pop
    if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 3 });
    noise(t, 0.03, 'bandpass', 3500, 2, 0.4, d); const o = tone(t + 0.04, 2000, 0.25, 'sine', 0.06, d, 0.01); o.frequency.exponentialRampToValueAtTime(6000, t + 0.28);
    noise(t + 0.3, 0.08, 'bandpass', 1800, 1, 0.35, d); tone(t + 0.3, 200, 0.05, 'square', 0.06, d);
  },
  door(pos, open = true) { if (!ok()) return; S.creak(pos, 0.8); const t = ctx.currentTime; noise(t + (open ? 0 : 0.35), 0.08, 'lowpass', 600, 1, 0.3, out(P(pos), { ref: 3 })); },
  click3d(pos) { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.02, 'bandpass', 2500, 3, 0.3, out(P(pos), { ref: 2 })); },
  munch(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 2 }); for (let i = 0; i < 5; i++) noise(t + i * 0.13, 0.07, 'bandpass', 1800 + Math.random() * 800, 1.2, 0.2, d); },
  gulp(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 2 }); for (let i = 0; i < 3; i++) { const o = tone(t + i * 0.22, 220, 0.1, 'sine', 0.25, d, 0.01); o.frequency.exponentialRampToValueAtTime(520, t + i * 0.22 + 0.09); } },
  crunch(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 2 }); for (let i = 0; i < 3; i++) noise(t + i * 0.16, 0.1, 'bandpass', 2600, 0.9, 0.22, d); },
  rustle(pos) { if (!ok() || busy()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 2.5 }); for (let i = 0; i < 4; i++) noise(t + i * 0.08, 0.12, 'bandpass', 3000 + Math.random() * 1500, 0.8, 0.12, d); },
  // ---- voices
  // "HO ho HOOO" (now and then just "ho HOOO")
  ho(pos, k = 1) {
    if (!ok()) return; const d = out(P(pos), { ref: 4, wet: 0.45 });
    say(Math.random() < 0.2 ? 'ho2' : 'ho', ctx.currentTime + 0.02, d, HO_GAIN * k);
  },
  // Mrs. Claus, having the time of her life
  woohoo(pos, k = 1) { if (!ok()) return; say('woohoo', ctx.currentTime + 0.02, out(P(pos), { ref: 5, wet: 0.45 }), KID_GAIN * 1.05 * k); },
  giggle(pos, k = 1) { if (!ok()) return; say('giggle', ctx.currentTime + 0.02, out(P(pos), { ref: 4, wet: 0.35 }), KID_GAIN * 0.9 * k); },
  shh(pos) { if (!ok()) return; say('shh', ctx.currentTime, out(P(pos), { ref: 2, wet: 0.4 }), SHH_GAIN); },
  sneeze(pos) {
    if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 4, wet: 0.7 });
    vox(t, d, { dur: 0.35, f0: [[0, 150], [0.35, 190]], fm: [[0, 700, 1150], [0.3, 760, 1250]], amp: [[0, 0], [0.1, 0.25], [0.35, 0]], breath: 0.4 });
    vox(t + 0.5, d, { dur: 0.32, f0: [[0, 170], [0.3, 220]], fm: [[0, 720, 1200], [0.3, 780, 1300]], amp: [[0, 0], [0.1, 0.3], [0.32, 0]], breath: 0.4 });
    noise(t + 0.95, 0.35, 'bandpass', 2400, 0.6, 0.9, d, 0.005);
    vox(t + 0.98, d, { dur: 0.3, f0: [[0, 260], [0.3, 150]], fm: [[0, 320, 870], [0.3, 300, 800]], amp: [[0, 0], [0.02, 0.6], [0.3, 0]], breath: 0.6 });
  },
  // the children: stirring in their sleep, a big yawn, and a delighted gasp
  kidHmm(pos) { if (!ok()) return; say('kidHmm', ctx.currentTime, out(P(pos), { ref: 3, wet: 0.6, roll: 0.8 }), KID_GAIN * 1.15); },
  kidYawn(pos) { if (!ok()) return; say('kidYawn', ctx.currentTime, out(P(pos), { ref: 3, wet: 0.6 }), KID_GAIN * 0.75); },
  kidGasp(pos) { if (!ok()) return; say('kidGasp', ctx.currentTime, out(P(pos), { ref: 4, wet: 0.5 }), KID_GAIN * 1.1); },
  bark(pos, small = false) {
    if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 3, wet: 0.6 });
    const f = small ? 520 : 330;
    [0, 0.22].forEach(dt => {
      noise(t + dt, 0.12, 'bandpass', small ? 1800 : 1100, 1.2, 0.35, d, 0.005);
      vox(t + dt, d, { dur: 0.16, f0: [[0, f * 1.4], [0.04, f * 1.2], [0.16, f * 0.7]], fm: [[0, 650, 1300], [0.16, 450, 900]], amp: [[0, 0], [0.01, 0.6], [0.1, 0.35], [0.16, 0]], breath: 0.6 });
    });
  },
  meow(pos) {
    if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 3, wet: 0.6 }); const b = 480 + Math.random() * 120, dur = 0.5;
    vox(t, d, { dur, f0: [[0, b * 0.85], [dur * 0.35, b * 1.2], [dur, b * 0.72]], fm: [[0, 500, 2300], [dur * 0.4, 950, 1450], [dur, 560, 900]], amp: [[0, 0], [0.06, 0.4], [dur * 0.7, 0.35], [dur, 0]] });
  },
  seal(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 5, wet: 0.5 }); [0, 0.3].forEach(dt => vox(t + dt, d, { dur: 0.22, f0: [[0, 240], [0.22, 180]], fm: [[0, 500, 900], [0.22, 420, 760]], amp: [[0, 0], [0.03, 0.5], [0.22, 0]], breath: 0.5 })); },
  moo(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 6, wet: 0.5 }); vox(t, d, { dur: 1.1, f0: [[0, 120], [0.3, 150], [1.1, 110]], fm: [[0, 300, 700], [0.5, 500, 900], [1.1, 320, 700]], amp: [[0, 0], [0.15, 0.45], [0.9, 0.35], [1.1, 0]], breath: 0.15 }); },
  neigh(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 6, wet: 0.5 }); vox(t, d, { dur: 0.9, f0: [[0, 700], [0.2, 900], [0.9, 400]], fm: [[0, 800, 1600], [0.9, 600, 1200]], amp: [[0, 0], [0.05, 0.3], [0.8, 0.2], [0.9, 0]], vib: 16, breath: 0.3 }); },
  baa(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 5, wet: 0.5 }); vox(t, d, { dur: 0.7, f0: [[0, 330], [0.7, 300]], fm: [[0, 700, 1300], [0.7, 650, 1200]], amp: [[0, 0], [0.05, 0.35], [0.6, 0.25], [0.7, 0]], vib: 11 }); },
  howl(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 6, wet: 0.7 }); vox(t, d, { dur: 1.6, f0: [[0, 380], [0.5, 640], [1.6, 520]], fm: [[0, 350, 800], [1.6, 380, 850]], amp: [[0, 0], [0.3, 0.3], [1.3, 0.25], [1.6, 0]], type: 'triangle' }); },
  // Krampus: big iron cowbells on his belt, clanking far off, and a rumbly "hrrrm-hm-hm"
  krampusBells(pos) {
    if (!ok()) return; const d = out(P(pos), { ref: 30, roll: 0.5, wet: 0.85 }), t = ctx.currentTime;
    for (let i = 0; i < 6; i++) { const tt = t + i * 0.32 + Math.random() * 0.06, f = [196, 233, 175][i % 3]; [1, 1.48, 2.1, 2.9].forEach((m, j) => tone(tt, f * m, 0.9 - j * 0.15, j ? 'sine' : 'triangle', 0.09 / (j + 1), d, 0.002)); noise(tt, 0.04, 'bandpass', 1400, 2, 0.05, d); }
  },
  krampus(pos) {
    if (!ok()) return; const d = out(P(pos), { ref: 25, roll: 0.6, wet: 0.7 }), t = ctx.currentTime;
    vox(t, d, { dur: 0.9, f0: [[0, 85], [0.4, 70], [0.9, 62]], fm: [[0, 300, 650], [0.9, 280, 600]], amp: [[0, 0], [0.1, 0.4], [0.7, 0.3], [0.9, 0]], vib: 7, breath: 0.4, type: 'sawtooth' });
    [0.95, 1.2, 1.45].forEach((dt, i) => vox(t + dt, d, { dur: 0.18, f0: [[0, 110 - i * 8], [0.18, 90 - i * 8]], fm: [[0, 500, 900], [0.18, 450, 850]], amp: [[0, 0], [0.03, 0.3], [0.15, 0.2], [0.18, 0]], type: 'sawtooth' }));
    setTimeout(() => S.krampusBells(pos), 300);
  },
  bleat(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 6, wet: 0.5 }); vox(t, d, { dur: 0.6, f0: [[0, 520], [0.6, 470]], fm: [[0, 750, 1500], [0.6, 700, 1400]], amp: [[0, 0], [0.04, 0.3], [0.5, 0.22], [0.6, 0]], vib: 14 }); },
  elfHee(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 3, wet: 0.4 }); noise(t, 0.05, 'highpass', 4000, 1, 0.12, d); vox(t + 0.04, d, { dur: 0.3, f0: [[0, 760], [0.3, 980]], fm: [[0, 330, 2700, 3600], [0.3, 320, 2800, 3700]], amp: [[0, 0], [0.03, 0.3], [0.25, 0.25], [0.3, 0]], type: 'triangle' }); S.sparkle(pos, 0.7); },
  elfyCall(pos) { // "yoo-hoo!"
    if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 8, wet: 0.5, roll: 0.7 });
    vox(t, d, { dur: 0.3, f0: [[0, 620], [0.3, 700]], fm: [[0, 300, 2300], [0.12, 320, 900], [0.3, 320, 850]], amp: [[0, 0], [0.04, 0.35], [0.26, 0.3], [0.3, 0]], type: 'triangle' });
    noise(t + 0.33, 0.06, 'bandpass', 1500, 0.6, 0.12, d);
    vox(t + 0.37, d, { dur: 0.42, f0: [[0, 880], [0.42, 700]], fm: [[0, 320, 870], [0.42, 300, 820]], amp: [[0, 0], [0.04, 0.4], [0.35, 0.3], [0.42, 0]], type: 'triangle' });
    S.jingle(pos, 0.6, 3);
  },
  // the town: clock bells, foghorn
  clockBells(pos, n = 3) { if (!ok()) return; const d = out(P(pos), { ref: 25, roll: 0.6, wet: 0.8 }); const t = ctx.currentTime; for (let i = 0; i < n; i++) { const f = [523, 659, 784, 1047][i % 4]; [1, 2.4, 3.0, 4.2].forEach((m, j) => tone(t + i * 0.55, f * m * 0.5, 2.4 - j * 0.4, 'sine', 0.22 / (j + 1), d, 0.002)); } },
  bell(pos, f = 784, k = 1) { if (!ok()) return; const d = out(P(pos), { ref: 12, roll: 0.7, wet: 0.7 }); const t = ctx.currentTime; [1, 2.0, 2.76, 4.07, 5.4].forEach((m, j) => tone(t, f * m * 0.5, 2.2 - j * 0.35, 'sine', 0.25 * k / (j + 1), d, 0.002)); },
  // the great clock: one deep stroke of midnight, and a tick and a tock from the works
  strike(k = 1) { if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.8 }); [[98, 0.3, 4], [196, 0.26, 3.6], [235, 0.14, 2.6], [294, 0.1, 2.2], [392, 0.12, 2], [523, 0.05, 1.2], [784, 0.03, 0.7]].forEach(([f, g, l]) => tone(t, f, l, 'sine', g * k, d, 0.003)); noise(t, 0.05, 'bandpass', 900, 1, 0.2 * k, d, 0.001); },
  ticktock(tock, k = 1) { if (!ok() || busy()) return; const t = ctx.currentTime, d = out(null, { wet: 0.5 }); tone(t, tock ? 620 : 830, 0.07, 'triangle', 0.16 * k, d, 0.001); noise(t, 0.03, 'bandpass', tock ? 1500 : 2100, 2.5, 0.3 * k, d, 0.001); },
  // a cork out of a bottle, and the fizz after it; a clock spring going sproing
  cork() { if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.5 }); const o = tone(t, 240, 0.12, 'sine', 0.7, d, 0.001); noise(t, 0.09, 'lowpass', 1400, 1.2, 0.8, d, 0.001); const n = noise(t + 0.05, 1.8, 'highpass', 4500, 0.7, 0.16, d, 0.05); n.bf.frequency.exponentialRampToValueAtTime(7500, t + 1.6); },
  bubble(pos) { if (!ok() || busy()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 5, wet: 0.5 }), f = 500 + Math.random() * 500; for (let i = 0; i < 3; i++) tone(t + i * 0.045, f * (1 + i * 0.35), 0.07, 'sine', 0.2, d, 0.002); noise(t, 0.04, 'bandpass', 2500, 1.5, 0.25, d, 0.001); },
  sproing(pos) { if (!ok() || busy()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 6, wet: 0.5 }); for (let i = 0; i < 9; i++) tone(t + i * 0.045, (i % 2 ? 330 : 470) * (1 + i * 0.05), 0.09, 'triangle', 0.16 * (1 - i * 0.09), d, 0.002); [1175, 1568, 1976].forEach((f, i) => tone(t + 0.02 + i * 0.05, f, 0.6, 'sine', 0.05, d, 0.002)); },
  // a firework rocket leaving the ground: fssssheeew
  rocket(pos, k = 1) { if (!ok() || busy()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 14, roll: 0.8, wet: 0.5 }); const n = noise(t, 0.9, 'bandpass', 700, 1.2, 0.3 * k, d, 0.02); n.bf.frequency.exponentialRampToValueAtTime(3400, t + 0.8); for (let i = 0; i < 5; i++) tone(t + 0.1 + i * 0.13, 900 + i * 260, 0.16, 'sine', 0.03 * k, d, 0.02); },
  foghorn(pos) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 40, roll: 0.5, wet: 0.9 }); tone(t, 98, 2.2, 'sawtooth', 0.12, d, 0.3, 1.2); tone(t, 147, 2.2, 'sawtooth', 0.06, d, 0.3, 1.2); },
  treeLit(pos) { if (!ok()) return; S.fanfare(); S.sparkle(pos, 2); setTimeout(() => S.ho(null, 0.6), 500); },
  // a snow globe somewhere near: a tiny music-box twinkle you can follow by ear
  // a harp-like run for Santa's magic: up when the magic starts, down as he slips inside
  magic(pos, up = true) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { wet: 0.6, ref: 8 }); const n = [1047, 1319, 1568, 2093, 2637, 3136, 4186]; (up ? n : n.slice().reverse()).forEach((f, i) => tone(t + i * 0.055, f, 0.7, 'sine', 0.055, d, 0.003)); },
  twinkle(pos) { if (!ok() || busy()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 8, roll: 1, wet: 0.6 }); [2093, 2637, 3136].forEach((f, i) => tone(t + i * 0.08, f, 0.5, 'sine', 0.09, d, 0.002)); },
  // a reindeer comes home to the team
  reindeer(pos) { if (!ok()) return; S.hooves(pos); S.jingle(pos, 1.6, 9); setTimeout(() => S.newThing(), 300); },
  // the Christmas Star lights: a rising shimmer and a big chord
  starLit() {
    if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.8 });
    for (let i = 0; i < 16; i++) tone(t + i * 0.06, 523 * Math.pow(2, i / 8), 0.7, 'sine', 0.05, d);
    [262, 330, 392, 523, 659, 784].forEach(f => { tone(t + 1.0, f, 3.2, 'triangle', 0.07, d, 0.05, 0.6); tone(t + 1.0, f * 2, 2.4, 'sine', 0.025, d, 0.05); });
    noise(t + 0.9, 2.5, 'highpass', 7000, 0.7, 0.05, d, 0.2);
  },
  // a firework over the North Pole: a thud far off, a pop, then crackle
  firework(pos) {
    if (!ok() || busy()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 60, roll: 0.5, wet: 0.7 });
    noise(t, 0.35, 'lowpass', 300, 0.8, 0.5, d, 0.002); tone(t, 90, 0.3, 'sine', 0.4, d);
    for (let i = 0; i < 9; i++) noise(t + 0.15 + Math.random() * 0.6, 0.03, 'highpass', 3000 + Math.random() * 3000, 1, 0.16, d, 0.001);
  },
  // a sled landing in a snowdrift, or a snowman going poof
  poof(pos, k = 1) { if (!ok()) return; const t = ctx.currentTime, d = out(P(pos), { ref: 4, wet: 0.4 }); const n = noise(t, 0.5, 'lowpass', 1800, 0.7, 0.4 * k, d, 0.005); n.bf.frequency.exponentialRampToValueAtTime(300, t + 0.45); tone(t, 110, 0.18, 'sine', 0.3 * k, d); },
  // a gust in the storm
  gust() { if (!ok()) return; const t = ctx.currentTime, d = out(null, { wet: 0.4 }); const n = noise(t, 2.2, 'bandpass', 250, 0.9, 0.35, d, 0.5, 0.4); n.bf.frequency.exponentialRampToValueAtTime(900, t + 1.0); n.bf.frequency.exponentialRampToValueAtTime(220, t + 2.2); },
};

// ------------------------------------------------------------------ loops
const loops = new Set();
class Loop { constructor() { loops.add(this); } stop() { loops.delete(this); this.kill && this.kill(); } }
// wind rushing past the sleigh
export class Wind extends Loop {
  constructor() { super(); this.rebuild(); }
  rebuild() {
    if (!ctx) return; this.kill && this.kill();
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 400; bp.Q.value = 0.5;
    const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2400; hp.Q.value = 3;
    const g = ctx.createGain(); g.gain.value = 0; const g2 = ctx.createGain(); g2.gain.value = 0;
    s.connect(bp); bp.connect(g); g.connect(amb); s.connect(hp); hp.connect(g2); g2.connect(amb);
    s.start(); this.n = { s, bp, hp, g, g2 };
    this.kill = () => { try { s.stop(); } catch (e) {} };
  }
  set(speed, turn = 0) {
    // quiet at cruising speed, rising with boosts and dashes, in slow soft gusts
    if (!ctx || !this.n || !due(this, 80)) return; const t = ctx.currentTime, k = Math.min(1, speed / 50);
    const gust = 0.7 + 0.3 * Math.sin(t * 0.61) * Math.sin(t * 0.23 + 1);
    this.n.g.gain.setTargetAtTime((0.012 + k * k * 0.13) * gust, t, 0.35); this.n.bp.frequency.setTargetAtTime(220 + k * 650, t, 0.3);
    this.n.g2.gain.setTargetAtTime(Math.min(0.045, Math.abs(turn) * 0.04 + k * k * 0.012) * gust, t, 0.3); this.n.hp.frequency.setTargetAtTime(1600 + k * 1200 + Math.abs(turn) * 500, t, 0.3);
  }
  mute(on) { if (!ctx || !this.n) return; this.n.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2); this.n.g2.gain.setTargetAtTime(0, ctx.currentTime, 0.2); }
}
// a looping sound at a place: fire, ticking clock, snoring dog, sea, purr
export class Spot extends Loop {
  constructor(kind, pos, o = {}) { super(); this.kind = kind; this.pos = Array.isArray(pos) ? pos : [pos.x, pos.y, pos.z]; this.o = o; this.acc = 0; this.on = true; this.level = o.level ?? 1; this.rebuild(); }
  rebuild() {
    if (!ctx) return; this.kill && this.kill();
    this.dest = out(this.pos, { ref: this.o.ref || 2.5, bus: amb, wet: this.o.wet ?? 0.5, roll: this.o.roll });
    this.vol = ctx.createGain(); this.vol.gain.value = this.level; this.vol.connect(this.dest);
    const nodes = [];
    const K = this.kind;
    if (K === 'fire' || K === 'sea' || K === 'hum' || K === 'snore' || K === 'purr' || K === 'stream') {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass';
      f.frequency.value = { fire: 500, sea: 700, hum: 160, snore: 300, purr: 260, stream: 1800 }[K];
      const g = ctx.createGain(); g.gain.value = { fire: 0.12, sea: 0.25, hum: 0.05, snore: 0, purr: 0, stream: 0.06 }[K];
      s.connect(f); f.connect(g); g.connect(this.vol); s.start(0, Math.random());
      nodes.push(s); this.base = { f, g };
      if (K === 'hum') { const o = ctx.createOscillator(); o.frequency.value = 60; const og = ctx.createGain(); og.gain.value = 0.02; o.connect(og); og.connect(this.vol); o.start(); nodes.push(o); }
      if (K === 'purr' || K === 'snore') { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = K === 'purr' ? 26 : 70; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = K === 'purr' ? 240 : 380; const og = ctx.createGain(); og.gain.value = 0; o.connect(lp); lp.connect(og); og.connect(this.vol); o.start(); nodes.push(o); this.voice = og; this.vf = o; }
    }
    this.kill = () => nodes.forEach(n => { try { n.stop(); } catch (e) {} });
  }
  setPos(x, y, z) { this.pos = [x, y, z]; movePanner(this.dest, x, y, z); }
  setLevel(v) { this.level = v; if (this.vol && ctx) this.vol.gain.setTargetAtTime(v, ctx.currentTime, 0.15); }
  tick(dt) {
    if (!ok() || !this.vol) return;
    this.acc += dt; const t = ctx.currentTime;
    if (this.kind === 'fire' && this.acc > 0.04) { this.acc = 0; if (Math.random() < 0.45 && !busy()) noise(t, 0.015 + Math.random() * 0.03, 'bandpass', 1500 + Math.random() * 3000, 1.5, 0.12 + Math.random() * 0.25, this.vol, 0.001); if (Math.random() < 0.03) noise(t, 0.12, 'lowpass', 300, 1, 0.3, this.vol); }
    if (this.kind === 'tick' && this.acc > 1) { this.acc -= 1; this.tock = !this.tock; tone(t, this.tock ? 1900 : 2300, 0.03, 'square', 0.03, this.vol, 0.001); noise(t, 0.02, 'bandpass', 3000, 3, 0.12, this.vol); }
    if ((this.kind === 'sea' || this.kind === 'snore' || this.kind === 'purr') && !due(this, 80)) return;
    if (this.kind === 'sea') { const k = 0.18 + 0.14 * Math.sin(t * 0.5) + 0.06 * Math.sin(t * 1.3); this.base.g.gain.setTargetAtTime(k, t, 0.3); this.base.f.frequency.setTargetAtTime(500 + k * 1800, t, 0.3); }
    if (this.kind === 'snore') { const ph = (t * 0.33) % 1; const k = ph < 0.45 ? Math.sin(ph / 0.45 * Math.PI) : 0; this.voice.gain.setTargetAtTime(k * 0.16, t, 0.08); this.base.g.gain.setTargetAtTime(k * 0.08 + (ph > 0.55 && ph < 0.9 ? 0.04 : 0), t, 0.1); this.vf.frequency.setTargetAtTime(60 + k * 25, t, 0.1); }
    if (this.kind === 'purr') { const k = 0.6 + 0.4 * Math.sin(t * 3.4); this.voice.gain.setTargetAtTime(k * 0.22, t, 0.1); this.base.g.gain.setTargetAtTime(k * 0.06, t, 0.1); }
    if (this.kind === 'chimes' && this.acc > 0.3) { this.acc = 0; if (Math.random() < 0.18 && !busy()) { const f = [1568, 1760, 2093, 2349, 2637][Math.floor(Math.random() * 5)]; tone(t, f, 1.2, 'sine', 0.04, this.vol, 0.002); } }
  }
}
// sleigh bells that ring with the reindeer's stride
export class SleighBells extends Loop {
  constructor() { super(); this.acc = 0; this.rate = 0; this.pos = null; }
  set(rate, pos) { this.rate = rate; this.pos = pos; }
  tick(dt) { if (!ok() || this.rate <= 0) return; this.acc += dt * this.rate; if (this.acc >= 1) { this.acc = Math.min(1, this.acc - 1); S.jingle(this.pos, 0.45 + Math.random() * 0.2, 4); } }
}
// the sled's runners: a soft hiss on snow, a thin sing on ice, a wooden rumble in the workshop
export class Runners extends Loop {
  constructor() { super(); this.rebuild(); }
  rebuild() {
    if (!ctx) return; this.kill && this.kill();
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.7;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240;
    const g = ctx.createGain(); g.gain.value = 0; const g2 = ctx.createGain(); g2.gain.value = 0;
    s.connect(bp); bp.connect(g); g.connect(amb); s.connect(lp); lp.connect(g2); g2.connect(amb);
    s.start(); this.n = { s, bp, lp, g, g2 };
    this.kill = () => { try { s.stop(); } catch (e) {} };
  }
  set(speed, surf, air) {
    if (!ctx || !this.n || !due(this, 80)) return; const t = ctx.currentTime, k = Math.min(1, speed / 40), on = air ? 0 : 1;
    const f = surf === 'ice' ? 4200 : surf === 'wood' ? 900 : 1700;
    this.n.bp.frequency.setTargetAtTime(f * (0.8 + k * 0.4), t, 0.1); this.n.bp.Q.setTargetAtTime(surf === 'ice' ? 2.4 : 0.7, t, 0.1);
    this.n.g.gain.setTargetAtTime(on * (0.02 + k * 0.08) * (surf === 'wood' ? 0.5 : 1), t, 0.08);
    this.n.g2.gain.setTargetAtTime(on * (surf === 'wood' ? 0.22 : 0.05) * (0.3 + k), t, 0.08);
  }
  mute() { if (!ctx || !this.n) return; const t = ctx.currentTime; this.n.g.gain.setTargetAtTime(0, t, 0.1); this.n.g2.gain.setTargetAtTime(0, t, 0.1); }
}
// the giant snowball rolling down behind the sled: a deep rumble that grows as it gets close
export class Rumble extends Loop {
  constructor() { super(); this.rebuild(); }
  rebuild() {
    if (!ctx) return; this.kill && this.kill();
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140; lp.Q.value = 0.9;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 38;
    const g = ctx.createGain(); g.gain.value = 0; const og = ctx.createGain(); og.gain.value = 0;
    s.connect(lp); lp.connect(g); g.connect(amb); o.connect(og); og.connect(amb);
    s.start(); o.start(); this.n = { s, o, lp, g, og };
    this.kill = () => { try { s.stop(); o.stop(); } catch (e) {} };
  }
  set(level, size = 5) {
    if (!ctx || !this.n || !due(this, 90)) return; const t = ctx.currentTime;
    this.n.g.gain.setTargetAtTime(level * 0.55, t, 0.2); this.n.og.gain.setTargetAtTime(level * 0.25, t, 0.2);
    this.n.lp.frequency.setTargetAtTime(220 - Math.min(size, 10) * 9, t, 0.3); this.n.o.frequency.setTargetAtTime(30 + 20 / Math.max(1, size) * 4 + Math.sin(t * 7) * 3, t, 0.1);
  }
  mute() { if (!ctx || !this.n) return; const t = ctx.currentTime; this.n.g.gain.setTargetAtTime(0, t, 0.4); this.n.og.gain.setTargetAtTime(0, t, 0.4); }
}
export function tickLoops(dt) { loops.forEach(l => l.tick && l.tick(dt)); }
export function stopLoops(filter) { [...loops].forEach(l => { if (!filter || filter(l)) l.stop(); }); }
