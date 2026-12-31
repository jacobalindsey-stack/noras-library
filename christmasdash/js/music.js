// Christmas Dash: the soundtrack. Old carols (all from before 1900, free for
// anyone to play) arranged on the spot: celesta and glockenspiel melodies,
// plucked strings, a soft bass, warm pads and sleigh bells. The music changes
// with what's happening: it gets hushed and tense when a child stirs.
import { A, ok } from './audio.js';

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(n) { if (n === 'r') return null; const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); let v = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); return v + (parseInt(m[3], 10) + 1) * 12; }
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function seq(str) { return str.trim().split(/\s+/).map(tok => { const [n, d] = tok.split(':'); return [midi(n), parseFloat(d || '1')]; }); }
// chord symbols to midi roots + quality
const CH = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], sus: [0, 5, 7] };
function chords(str) { return str.trim().split(/\s+/).map(tok => { const [c, d] = tok.split(':'); const m = /^([A-G][#b]?)(.*)$/.exec(c); return { root: midi(m[1] + '3') % 12, q: CH[m[2]] || CH[''], beats: parseFloat(d || '4') }; }); }

// ------------------------------------------------------------------ songs
export const SONGS = {
  // Deck the Halls (Welsh, 1700s): the title screen
  deck: {
    bpm: 112, swing: 0, lead: 'celesta', bells: false, loopBars: 8, pad: 0.6,
    melody: seq(`D5:1.5 C5:0.5 B4 A4 G4 A4 B4 G4 A4:0.5 B4:0.5 C5:0.5 A4:0.5 B4:1.5 A4:0.5 G4 F#4 G4:2
                 D5:1.5 C5:0.5 B4 A4 G4 A4 B4 G4 A4:0.5 B4:0.5 C5:0.5 A4:0.5 B4:1.5 A4:0.5 G4 F#4 G4:2`),
    harmony: chords('G:4 G:2 D7:2 G:2 D:2 G:2 D7:2 G:4 G:2 D7:2 G:2 D:2 G:2 D7:1 G:1'),
  },
  // Jingle Bells (1857): flying over the first town
  jingle: {
    bpm: 126, lead: 'glock', bells: true, pad: 0.5, bass: 'walk',
    melody: seq(`B4 B4 B4:2 B4 B4 B4:2 B4 D5 G4:1.5 A4:0.5 B4:4
                 C5 C5 C5:1.5 C5:0.5 C5 B4 B4 B4:0.5 B4:0.5 B4 A4 A4 B4 A4:2 D5:2
                 B4 B4 B4:2 B4 B4 B4:2 B4 D5 G4:1.5 A4:0.5 B4:4
                 C5 C5 C5:1.5 C5:0.5 C5 B4 B4 B4:0.5 B4:0.5 D5 D5 C5 A4 G4:4`),
    harmony: chords('G:4 G:4 G:4 G:4 C:4 G:4 A7:4 D7:4 G:4 G:4 G:4 G:4 C:4 G:4 D7:4 G:4'),
  },
  // Good King Wenceslas (tune from 1582, words 1853): flying, towns two and three
  wenceslas: {
    bpm: 116, lead: 'celesta', bells: true, pad: 0.55, bass: 'walk',
    melody: seq(`G4 G4 G4 A4 G4 G4 D4:2 E4 D4 E4 F#4 G4:2 G4:2
                 G4 G4 G4 A4 G4 G4 D4:2 E4 D4 E4 F#4 G4:2 G4:2
                 D5 C5 B4 A4 B4 A4 G4:2 E4 D4 E4 F#4 G4:2 G4:2
                 D4 D4 E4 F#4 G4 G4 A4:2 D5 C5 B4 A4 G4:2 C5:2 G4:4`),
    harmony: chords('G:4 G:2 D:2 C:2 D:2 G:4 G:4 G:2 D:2 C:2 D:2 G:4 D:2 G:2 D:2 G:2 C:2 D:2 G:4 G:2 C:2 D:4 G:2 D:2 C:2 G:2 G:4'),
  },
  // Carol of the Bells (Shchedryk, 1914): sneaking in a house. Quiet plucked
  // ostinato over a falling bass; the tension layer swells when a child stirs.
  sneak: {
    bpm: 92, beatsPerBar: 3, lead: 'pizz', bells: false, pad: 0.35, bass: 'pedal', sneaky: true,
    melody: seq(`Bb4 A4:0.5 Bb4:0.5 G4 Bb4 A4:0.5 Bb4:0.5 G4 Bb4 A4:0.5 Bb4:0.5 G4 Bb4 A4:0.5 Bb4:0.5 G4
                 Bb4 A4:0.5 Bb4:0.5 G4 Bb4 A4:0.5 Bb4:0.5 G4 Bb4 A4:0.5 Bb4:0.5 G4 Bb4 A4:0.5 Bb4:0.5 G4
                 D5 C5:0.5 D5:0.5 Bb4 D5 C5:0.5 D5:0.5 Bb4 D5 C5:0.5 D5:0.5 Bb4 D5 C5:0.5 D5:0.5 Bb4
                 Bb4 A4:0.5 Bb4:0.5 G4 Bb4 A4:0.5 Bb4:0.5 G4 Bb4 A4:0.5 Bb4:0.5 G4 Bb4 A4:0.5 Bb4:0.5 G4`),
    harmony: chords('Gm:3 F:3 Eb:3 D:3 Gm:3 F:3 Eb:3 D:3 Gm:3 F:3 Eb:3 D:3 Gm:3 F:3 Eb:3 D:3'),
  },
  // We Wish You a Merry Christmas (English, 1500s): the town tree lights up, results
  wish: {
    bpm: 138, beatsPerBar: 3, lead: 'glock', bells: true, pad: 0.5, pickup: 1, once: true,
    melody: seq(`D4 G4 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 E4 E4 E4 A4 A4:0.5 B4:0.5 A4:0.5 G4:0.5 F#4 D4 D4
                 B4 B4:0.5 C5:0.5 B4:0.5 A4:0.5 G4 E4 D4:0.5 D4:0.5 E4 A4 F#4 G4:3`),
    harmony: chords('G:3 C:3 A:3 D:3 B:3 Em:3 C:1.5 D7:1.5 G:3'),
  },
  // Nos Galan, "New Year's Eve": the Welsh tune (1700s) that Deck the Halls was later sung to, at a gallop.
  // Mrs. Claus's Midnight Run, down through the silver forest
  nosgalan: {
    bpm: 178, lead: 'glock', bells: true, pad: 0.45, bass: 'walk',
    melody: seq(`D4:1.5 C4:0.5 B3 A3 G3 A3 B3 G3 A3:0.5 B3:0.5 C4:0.5 A3:0.5 B3:1.5 A3:0.5 G3 F#3 G3:2
                 D4:1.5 C4:0.5 B3 A3 G3 A3 B3 G3 A3:0.5 B3:0.5 C4:0.5 A3:0.5 B3:1.5 A3:0.5 G3 F#3 G3:2
                 A3:1.5 B3:0.5 C4 A3 B3:1.5 C4:0.5 D4 A3 B3:0.5 C#4:0.5 D4 E4:0.5 F#4:0.5 G4 F#4 E4 D4:2
                 D4:1.5 C4:0.5 B3 A3 G3 A3 B3 G3 E4:0.5 E4:0.5 E4:0.5 E4:0.5 D4:1.5 C4:0.5 B3 A3 G3:2`),
    harmony: chords('G:4 G:2 G:2 D7:2 G:2 D7:2 G:2 G:4 G:2 G:2 D7:2 G:2 D7:2 G:2 D7:4 G:2 D:2 G:2 Em:2 A7:2 D7:2 G:4 G:2 G:2 C:2 G:2 D7:2 G:2'),
  },
  // The Blue Danube (Johann Strauss II, 1866), the waltz the New Year comes in on: riding the northern lights
  danube: {
    bpm: 186, beatsPerBar: 3, lead: 'celesta', bells: false, pad: 0.75, bass: 'waltz', pickup: 1,
    melody: seq(`D4 D4 F#4 A4 A4 A5 A5 r F#5 F#5 r r D4 D4 F#4 A4 A4 A5 A5 r G5 G5 r r C#4
                 C#4 E4 B4 B4 B5 B5 r G5 G5 r r C#4 C#4 E4 B4 B4 B5 B5 r F#5 F#5 r r D4
                 D4 F#4 A4 D5 D6 D6 r A5 A5 r r D4 D4 F#4 A4 D5 D6 D6 r B5 B5 r r E4
                 E4 G4 B4 B4:3 r G#4 A4 F#5:3 F#5 D4 F#4 F#4:2 E4 B4:2 A4 D4:2`),
    harmony: chords('D:12 D:6 A7:6 A7:12 A7:6 D:6 D:12 D:6 G:6 Em:6 A7:3 D:3 D:3 Em:3 A7:3 D:3'),
  },
  // the Infernal Galop from Orpheus in the Underworld (Jacques Offenbach, 1858), everybody's favourite
  // can-can: down the bottle, through the clock and off the mountain
  galop: {
    bpm: 150, lead: 'glock', bells: true, pad: 0.4, bass: 'walk',
    melody: seq(`C4:2 D4:0.5 F4:0.5 E4:0.5 D4:0.5 G4 G4 G4:0.5 A4:0.5 E4:0.5 F4:0.5 D4 D4 D4:0.5 F4:0.5 E4:0.5 D4:0.5 C4:0.5 C5:0.5 B4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:0.5 D4:0.5
                 C4:2 D4:0.5 F4:0.5 E4:0.5 D4:0.5 G4 G4 G4:0.5 A4:0.5 E4:0.5 F4:0.5 D4 D4 D4:0.5 F4:0.5 E4:0.5 D4:0.5 C4:0.5 G4:0.5 D4:0.5 E4:0.5 C4 r`),
    harmony: chords('C:2 G7:2 C:2 C:2 G7:2 G7:2 C:2 G7:2 C:2 G7:2 C:2 C:2 G7:2 G7:2 C:1 G7:1 C:2'),
  },
  // Auld Lang Syne (Scottish; Robert Burns's words, 1788, this tune 1799): midnight
  auld: {
    bpm: 104, lead: 'glock', bells: true, pad: 0.8, pickup: 1,
    melody: seq(`D4 G4:1.5 G4:0.5 G4 B4 A4:1.5 G4:0.5 A4 B4 G4:1.5 G4:0.5 B4 D5 E5:3 E5
                 D5:1.5 B4:0.5 B4 G4 A4:1.5 G4:0.5 A4 B4 G4:1.5 E4:0.5 E4 D4 G4:3 E5
                 D5:1.5 B4:0.5 B4 G4 A4:1.5 G4:0.5 A4 E5 D5:1.5 B4:0.5 B4 D5 E5:3 G5
                 D5:1.5 B4:0.5 B4 G4 A4:1.5 G4:0.5 A4 B4 G4:1.5 E4:0.5 E4 D4 G4:3`),
    harmony: chords('G:4 D7:4 G:4 C:4 G:4 D7:4 Em:2 D7:2 G:4 G:4 D7:4 G:4 C:4 G:4 D7:4 Em:2 D7:2 G:4'),
  },
  // Silent Night (1818): the end of the night
  silent: {
    bpm: 84, beatsPerBar: 3, lead: 'musicbox', bells: false, pad: 0.7,
    melody: seq(`G4:1.5 A4:0.5 G4 E4:3 G4:1.5 A4:0.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3
                 A4:2 A4 C5:1.5 B4:0.5 A4 G4:1.5 A4:0.5 G4 E4:3 A4:2 A4 C5:1.5 B4:0.5 A4 G4:1.5 A4:0.5 G4 E4:3
                 D5:2 D5 F5:1.5 D5:0.5 B4 C5:3 E5:3 C5:1.5 G4:0.5 E4 G4:1.5 F4:0.5 D4 C4:6`),
    harmony: chords('C:6 C:6 G:6 C:6 F:6 C:6 F:6 C:6 G:6 C:6 C:3 G7:3 C:6'),
  },
};

// ------------------------------------------------------------------ instruments
function adsr(g, t, a, peak, d, sus, rel, len) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sus), t + a + d);
  g.gain.setValueAtTime(Math.max(0.0001, peak * sus), t + Math.max(a + d, len));
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + d, len) + rel);
  return t + Math.max(a + d, len) + rel;
}
function osc(ctx, type, f, t, end, dest, detune = 0) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune; o.connect(dest); o.onended = () => o.disconnect(); o.start(t); o.stop(end + 0.05); return o; }
const INST = {
  celesta(ctx, dest, f, t, len, v) {
    const g = ctx.createGain(); const end = adsr(g, t, 0.003, 0.16 * v, 0.25, 0.25, 0.9, len * 0.6); g.connect(dest);
    osc(ctx, 'sine', f, t, end, g); const g2 = ctx.createGain(); adsr(g2, t, 0.002, 0.05 * v, 0.08, 0.01, 0.1, 0.05); g2.connect(dest); osc(ctx, 'sine', f * 4, t, t + 0.3, g2);
    const g3 = ctx.createGain(); adsr(g3, t, 0.002, 0.04 * v, 0.3, 0.1, 0.5, 0.1); g3.connect(dest); osc(ctx, 'sine', f * 2, t, end, g3);
  },
  glock(ctx, dest, f, t, len, v) {
    f *= 2; const g = ctx.createGain(); const end = adsr(g, t, 0.002, 0.12 * v, 0.4, 0.2, 1.2, len * 0.4); g.connect(dest);
    osc(ctx, 'sine', f, t, end, g); const g2 = ctx.createGain(); adsr(g2, t, 0.001, 0.04 * v, 0.2, 0.05, 0.3, 0.05); g2.connect(dest); osc(ctx, 'sine', f * 2.76, t, t + 0.6, g2);
  },
  musicbox(ctx, dest, f, t, len, v) {
    f *= 2; const g = ctx.createGain(); const end = adsr(g, t, 0.002, 0.11 * v, 0.6, 0.15, 1.4, 0.1); g.connect(dest);
    osc(ctx, 'sine', f, t, end, g); osc(ctx, 'sine', f * 1.002, t, end, g); const g2 = ctx.createGain(); adsr(g2, t, 0.001, 0.035 * v, 0.1, 0.01, 0.1, 0.02); g2.connect(dest); osc(ctx, 'sine', f * 5.4, t, t + 0.3, g2);
  },
  pizz(ctx, dest, f, t, len, v) {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.25); lp.Q.value = 2;
    const g = ctx.createGain(); const end = adsr(g, t, 0.004, 0.2 * v, 0.18, 0.08, 0.25, 0.05); lp.connect(g); g.connect(dest);
    osc(ctx, 'sawtooth', f, t, end, lp); osc(ctx, 'triangle', f * 0.5, t, end, lp);
  },
  bass(ctx, dest, f, t, len, v) {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = ctx.createGain(); const end = adsr(g, t, 0.01, 0.22 * v, 0.2, 0.55, 0.15, len * 0.85); lp.connect(g); g.connect(dest);
    osc(ctx, 'triangle', f, t, end, lp); osc(ctx, 'sine', f, t, end, g);
  },
  pad(ctx, dest, f, t, len, v) {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.5;
    const g = ctx.createGain(); const end = adsr(g, t, Math.min(0.6, len * 0.3), 0.045 * v, 0.3, 0.85, 0.8, len); lp.connect(g); g.connect(dest);
    osc(ctx, 'sawtooth', f, t, end, lp, -8); osc(ctx, 'sawtooth', f, t, end, lp, 9);
  },
  trem(ctx, dest, f, t, len, v) { // nervous string tremolo for the tension layer
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600;
    const am = ctx.createGain(); am.gain.value = 0.5; const lfo = ctx.createOscillator(); lfo.frequency.value = 11; const lg = ctx.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(am.gain);
    const g = ctx.createGain(); const end = adsr(g, t, 0.2, 0.05 * v, 0.2, 0.9, 0.4, len); lp.connect(am); am.connect(g); g.connect(dest);
    osc(ctx, 'sawtooth', f, t, end, lp, -5); osc(ctx, 'sawtooth', f, t, end, lp, 6); lfo.start(t); lfo.stop(end + 0.05);
  },
  shaker(ctx, dest, noiseBuf, t, v) { // sleigh bells on the beat
    for (let i = 0; i < 3; i++) {
      const tt = t + i * 0.012, o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 3000 + Math.random() * 2600;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.03 * v, tt + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.12);
      o.connect(g); g.connect(dest); o.start(tt); o.stop(tt + 0.15);
    }
  },
};

// ------------------------------------------------------------------ player
let M = null; // current song state
let busG = null, revSend = null, mainG = null, tensG = null;
const state = { song: null, tension: 0, duck: 1, key: 0, tempo: 1 };
function buses() {
  const ctx = A.ctx; if (busG && busG.context === ctx) return;
  busG = ctx.createGain(); busG.gain.value = 1; busG.connect(A.mus);
  revSend = ctx.createGain(); revSend.gain.value = 0.35; busG.connect(revSend); revSend.connect(A.revIn);
  mainG = ctx.createGain(); mainG.gain.value = 1; mainG.connect(busG);
  tensG = ctx.createGain(); tensG.gain.value = 0; tensG.connect(busG);
}
export function playSong(name, o = {}) {
  if (state.song === name && !o.restart) return;
  state.song = name; M = null;
  if (o.key != null) state.key = o.key;
  if (!A.ctx) return;
  buses();
  if (mainG) { const t = A.ctx.currentTime; mainG.gain.cancelScheduledValues(t); mainG.gain.setValueAtTime(0.0001, t); mainG.gain.exponentialRampToValueAtTime(1, t + (o.fade ?? 0.6)); }
}
export function stopSong(fade = 0.6) { state.song = null; M = null; if (mainG && A.ctx) mainG.gain.setTargetAtTime(0.0001, A.ctx.currentTime, fade / 3); }
export function setTension(v) {
  // the tense strings only play while something is tense; when a child first
  // stirs they come in at once for the rest of the chord
  if (v > 0.01 && state.tension <= 0.01 && M && M.curChord && A.ctx && tensG && M.ctx === A.ctx) {
    const now = A.ctx.currentTime, left = M.chordEnd - now;
    if (left > 0.25) { const c = M.curChord, root = 48 + c.root + state.key; INST.trem(A.ctx, tensG, hz(root + 12 + c.q[1]), now, left, 1); INST.trem(A.ctx, tensG, hz(root + 24), now, left, 0.8); }
  }
  state.tension = v; if (tensG && A.ctx) tensG.gain.setTargetAtTime(v * 0.9, A.ctx.currentTime, 0.4);
}
export function setDuck(v) { state.duck = v; if (mainG && A.ctx) mainG.gain.setTargetAtTime(Math.max(0.0001, v), A.ctx.currentTime, 0.3); }
export function setKey(semi) { state.key = semi; }
export function setTempo(k) { state.tempo = k; }
export function current() { return state.song; }

export function musicTick() {
  if (!ok() || !state.song) return;
  const ctx = A.ctx; buses();
  const song = SONGS[state.song]; if (!song) return;
  const bpb = song.beatsPerBar || 4;
  if (M && M.ctx !== ctx) M = null; // the sound was rebuilt: start the tune again on the new clock
  if (!M) {
    M = { ctx, t: ctx.currentTime + 0.12, mi: 0, beat: 0, hi: 0, hBeat: 0, harmLeft: 0, curChord: null, songBeats: song.melody.reduce((a, n) => a + n[1], 0), totalBeat: -(song.pickup || 0), bassStep: 0, done: false };
    M.melT = M.t; M.harT = M.t + (song.pickup || 0) * 60 / song.bpm; M.beatT = M.harT;
  }
  const spb = () => 60 / (song.bpm * state.tempo);
  // after a hitch (a house loading, the iPad busy) skip ahead instead of
  // playing every missed note at once
  const lag = ctx.currentTime + 0.03 - Math.min(M.done ? Infinity : M.melT, M.harT);
  if (lag > 0.15) { if (!M.done) M.melT += lag; M.harT += lag; if (M.chordEnd) M.chordEnd += lag; }
  const ahead = ctx.currentTime + 0.25;
  const key = state.key;
  // melody
  while (!M.done && M.melT < ahead) {
    const [n, d] = song.melody[M.mi];
    const len = d * spb();
    if (n != null) {
      const v = song.sneaky ? 0.7 + 0.3 * Math.random() : 0.9 + Math.random() * 0.15;
      INST[song.lead](ctx, mainG, hz(n + key), M.melT, len, v);
      if (song.sneaky && Math.random() < 0.3) INST.celesta(ctx, mainG, hz(n + key + 12), M.melT, len, 0.25);
    }
    M.melT += len; M.mi++;
    if (M.mi >= song.melody.length) { if (song.once) { M.done = true; } else { M.mi = 0; } }
  }
  // harmony: pad, bass, sleigh bells, tension
  while (M.harT < ahead) {
    if (M.harmLeft <= 0) {
      if (M.done && song.once && M.hi >= song.harmony.length) { state.song = null; M = null; return; }
      const c = song.harmony[M.hi % song.harmony.length]; M.hi++;
      M.curChord = c; M.harmLeft = c.beats; M.chordStart = M.harT;
      const len = c.beats * spb(); M.chordEnd = M.harT + len;
      const root = 48 + c.root + key;
      if (song.pad) c.q.forEach(iv => INST.pad(ctx, mainG, hz(root + 12 + iv), M.harT, len, song.pad));
      if (state.tension > 0.01) { INST.trem(ctx, tensG, hz(root + 12 + c.q[1]), M.harT, len, 1); INST.trem(ctx, tensG, hz(root + 24), M.harT, len, 0.8); }
      M.bassStep = 0;
      if (M.hi >= song.harmony.length && !song.once) M.hi = 0;
    }
    // one beat
    const c = M.curChord, root = 36 + c.root + key;
    if (song.bass === 'walk') { const steps = [0, c.q[2], c.q[1], c.q[2]]; INST.bass(ctx, mainG, hz(root + steps[M.bassStep % 4]), M.harT, spb(), 1); }
    else if (song.bass === 'waltz') { // oom-pah-pah: the bass on one, the strings on two and three
      if (M.bassStep % 3 === 0) INST.bass(ctx, mainG, hz(root), M.harT, spb() * 1.4, 1);
      else for (const iv of [c.q[1], c.q[2]]) INST.pizz(ctx, mainG, hz(root + 24 + iv), M.harT, spb() * 0.5, 0.4);
    }
    else if (song.bass === 'pedal') { if (M.bassStep === 0) INST.bass(ctx, mainG, hz(root), M.harT, c.beats * spb(), 0.8); }
    else if (M.bassStep % 2 === 0) INST.bass(ctx, mainG, hz(root), M.harT, spb() * 2, 0.9);
    if (song.bells) { INST.shaker(ctx, mainG, null, M.harT, M.bassStep % 2 ? 0.7 : 1); INST.shaker(ctx, mainG, null, M.harT + spb() / 2, 0.45); }
    M.bassStep++; M.harmLeft -= 1; M.harT += spb();
  }
}
