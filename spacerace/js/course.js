// Space Race: the courses. Each one is a list of stretches of road (length,
// turn, climb, roll, kind of road) and a function that sets things along it.
// Everything is laid out from a seed, so every player in a room gets the same
// rocks in the same places. To add a planet: copy one, change the numbers,
// the colours and what's on the road.
import { Track } from './track.js';
import { clamp, lerp, smooth, rng, TAU } from './util.js';

const PI = Math.PI, arc = (len, R) => -len / R * 180 / PI; // the climb that follows a planet round

// Mercury to Venus: quicksilver, then the sun's pale gold, then Venus's amber.
const M_ORBIT = 1630, V_ORBIT = 2750;
// Lanes: cages hung in open space that you can fly into or leave alone. fast = boost
// rings with rocks in the way; rich = purple rocks. x, y is where, sw how much it weaves.
const LANE_R = 11, fast = (a, b, x, y, sw = 5) => ({ a, b, x, y, sw, k: 'fast', R: LANE_R }), rich = (a, b, x, y, sw = 7) => ({ a, b, x, y, sw, k: 'rich', R: LANE_R });
export const laneAt = (q, s) => { const u = clamp((s - q.a) / (q.b - q.a), 0, 1), e = Math.min(1, u * 5, (1 - u) * 5), w = u * (q.b - q.a) / 105; return [q.x + Math.sin(w) * q.sw * e, q.y + Math.sin(w * 0.73 + 1) * q.sw * 0.7 * e]; };
export const COURSES = {
  mercury: {
    id: 'mercury', from: 'Mercury', to: 'Venus', rivals: true, finish: 24900, launch: 1420,
    planetA: { name: 'mercury', R: 1500, orbit: M_ORBIT }, planetB: { name: 'venus', R: 2600, orbit: V_ORBIT },
    // the colour of the lines, by how far along you are
    pal: [[0, '#86aed0'], [3300, '#3fa4d8'], [5600, '#36b0c8'], [7400, '#48b8b0'], [8700, '#f0a848'], [11600, '#f2a04a'], [13000, '#d07a4c'], [16200, '#c46a50'], [16700, '#4a8cff'], [20200, '#4a9cff'], [21000, '#f2a84a'], [27000, '#f4ac48']],
    segs: [
      { len: 1420, pitch: arc(1420, M_ORBIT), kind: 'orbit', zone: 'orbit', even: true },
      { len: 980, pitch: 44, yaw: 10, kind: 'open' },
      { len: 1300, yaw: -34, pitch: 8, kind: 'open', zone: 'junk' },
      { len: 900, yaw: 62, kind: 'pike', zone: 'pike' },
      { len: 900, yaw: -84, pitch: 22, kind: 'pike' },
      { len: 800, pitch: -58, kind: 'pike' },
      { len: 1100, yaw: 92, pitch: 26, kind: 'pike' },
      { len: 1400, yaw: -30, kind: 'open', zone: 'xing' },
      { len: 900, yaw: 58, roll: 24, kind: 'half', zone: 'sun' },
      { len: 1000, yaw: -84, pitch: -14, roll: -44, kind: 'half' },
      { len: 900, yaw: 40, pitch: 16, roll: 20, kind: 'half' },
      { len: 1300, yaw: 26, pitch: -10, kind: 'open', zone: 'comets' },
      { len: 1700, yaw: -46, pitch: 18, kind: 'open', zone: 'belt' },
      { len: 900, yaw: -52, pitch: 30, kind: 'cave', zone: 'cave' },
      { len: 900, yaw: 78, pitch: -46, kind: 'cave' },
      { len: 700, yaw: -16, kind: 'open' },
      { len: 1300, yaw: 116, roll: 150, kind: 'warp', zone: 'warp' },
      { len: 1300, yaw: -128, pitch: 52, roll: -190, kind: 'warp' },
      { len: 1100, pitch: -66, yaw: 24, roll: 40, kind: 'warp' },
      { len: 1900, yaw: -14, pitch: -6, kind: 'open', zone: 'approach' },
      { len: 2700, pitch: arc(2700, V_ORBIT), kind: 'orbit', zone: 'arrive', even: true },
    ],
    signs: [[900, 'VENUS 25 MILLION MILES'], [2950, 'FASTEN SEAT BELTS'], [3560, 'MERCURY TURNPIKE'], [7420, 'ALIEN CROSSING'], [8560, 'SUNSIDE PARKWAY'], [11500, 'BEWARE OF COMETS'], [12900, 'FALLING ROCKS. RISING ROCKS.'], [16300, 'NEXT EXIT: WARP'], [20700, 'WELCOME TO VENUS'], [21900, 'NO STOPPING. NO STANDING.']],
    lanes: [fast(2250, 2850, -36, 12), rich(2650, 3200, 34, -14), rich(7700, 8300, 30, 27), fast(11960, 12600, -32, -24), fast(13060, 13880, 32, 24), rich(13480, 14100, -34, -20), fast(21340, 22000, -36, 14), rich(21800, 22440, 33, -17), fast(23300, 24000, 32, 10, 4)],
    lay: layMercury,
  },
  zoozve: {
    id: 'zoozve', from: 'Venus', to: 'Zoozve', rivals: false, finish: 7150, launch: 0,
    planetA: { name: 'venus', R: 2600, orbit: 5200, far: true }, planetB: { name: 'zoozve', R: 420, orbit: 640, far: true },
    pal: [[0, '#f0a460'], [1500, '#d890a0'], [3200, '#b884d8'], [5200, '#b884d8'], [7600, '#f0a078']],
    segs: [
      { len: 1500, yaw: 30, pitch: 10, kind: 'open', zone: 'z0' },
      { len: 700, yaw: -50, pitch: -20, kind: 'cave', zone: 'z1' },
      { len: 800, yaw: 70, kind: 'cave' },
      { len: 1700, yaw: -90, pitch: 30, kind: 'open', zone: 'z2' },
      { len: 800, yaw: 60, roll: 120, kind: 'cave', zone: 'z3' },
      { len: 700, pitch: 50, kind: 'cave' },
      { len: 1400, yaw: -30, pitch: -20, kind: 'open' },
    ],
    signs: [[700, 'ZOOZVE: POPULATION ?'], [6300, 'COME BACK SOON']],
    lanes: [rich(3480, 4200, -36, 12), fast(600, 1080, 34, -12)],
    lay: layZoozve,
  },
};
export function makeTrack(id) { const C = COURSES[id], T = new Track(C); T.C = C; return T; }

// ------------------------------------------------------------------ putting things on the road
const FIXED = new Set(['alien', 'guard', 'zebra', 'comet']), SOLID = new Set(['ast', 'sat', 'giant', 'spire']), GOODS = new Set(['rock', 'ammo', 'cell', 'letter', 'ring']);
class Layer {
  constructor(track, seed) { this.T = track; this.R = rng(seed); this.o = []; this.lanes = track.C.lanes || []; }
  // places in open space are written for a road 42 across and stretched to fit the real one
  put(t, s, x, y, r, e = {}) {
    const F = this.T.at(s); if (F.T < 0.5 && e.a === undefined && !e.raw && !FIXED.has(t)) { const k = F.R / 42; x *= k; y *= k; }
    if (!e.raw && SOLID.has(t)) for (const q of this.lanes) if (s > q.a - 40 && s < q.b + 40) { const [lx, ly] = laneAt(q, s); if (Math.hypot(x - lx, y - ly) < q.R + r + 3) return null; }
    const o = { t, s, x, y, r, hp: 1, pts: 0, big: false, ...e }; this.o.push(o); return o;
  }
  // on the wall of a tunnel: angle a round it (0 = the floor), h above the surface
  wall(t, s, a, h, r, e) { const R = this.T.at(s).R - h; return this.put(t, s, Math.sin(a) * R, -Math.cos(a) * R, r, { a, h, ...e }); }
  rocks(s0, n, gap, f) { for (let i = 0; i < n; i++) { const s = s0 + i * gap, q = f(i, i / Math.max(1, n - 1)); if (q.a !== undefined) this.wall('rock', s, q.a, q.h ?? 1.6, 1.1); else this.put('rock', s, q.x, q.y, 1.1); } }
  field(s0, s1, gap, f) { for (let s = s0; s < s1; s += gap * (0.7 + 0.6 * this.R()) * (this.T.at(s).T < 0.5 ? 0.66 : 1)) f(s); } // open space is big, so more of everything
  inLane(q) { // what a lane has in it
    const R = this.R, at = (t, s, r, e = {}, a = 0, d = 0) => { const [x, y] = laneAt(q, s); return this.put(t, s, x + Math.sin(a) * d, y - Math.cos(a) * d, r, { ...e, raw: 1 }); };
    if (q.k === 'fast') { for (let s = q.a + 50; s < q.b - 60; s += 200) at('ring', s, 9); for (let s = q.a + 130; s < q.b - 60; s += 100) { const big = R() < 0.4; const a = R() * TAU, o = this.ast(s, 0, 0, 0, 1), [x, y] = laneAt(q, s); o.x = x + Math.sin(a) * 4.5; o.y = y - Math.cos(a) * 4.5; o.r = big ? 4 : 2.8; o.hp = big ? 2 : 1; o.dx = o.dy = 0.6; } }
    else { for (let s = q.a + 30, i = 0; s < q.b - 40; s += 15, i++) at('rock', s, 1.1, {}, i * 0.42, 5.5); at(R() < 0.5 ? 'cell' : 'ammo', q.b - 25, 1.7); for (let s = q.a + 150; s < q.b - 80; s += 170) { const [x, y] = laneAt(q, s), o = this.ast(s, 0, 0, 0, 1); o.x = x; o.y = y; o.dx = o.dy = 0.5; } }
  }
  ast(s, x, y, size, raw) { // size 0 small, 1 medium: both can be blasted
    const R = this.R, r = size ? R.range(4.2, 6.6) : R.range(1.8, 3); return this.put('ast', s, x, y, r, { hp: size ? 2 : 1, pts: size ? 60 : 25, v: R.int(0, 2), ax: R.range(-1, 1), ay: R.range(-1, 1), sp: R.range(0.2, 1.1), dx: R.range(-2, 2), dy: R.range(-2, 2), drop: size ? 3 : 1, ...(raw ? { raw } : {}) });
  }
  giant(s, x, y, r) { const R = this.R; return this.put('giant', s, x, y, r, { big: true, hp: 1e9, v: R.int(0, 1), ax: R.range(-1, 1), ay: R.range(-1, 1), sp: R.range(0.03, 0.1) }); }
  // a wall across the tunnel in eight wedges: 0 open, 1 glass (blast it or burst through), 2 solid
  gate(s, pat, e = {}) { return this.put('gate', s, 0, 0, 0, { pat: pat.slice(), pts: 15, ...e }); }
  done() {
    for (const q of this.lanes) this.inLane(q);
    // the way into a highway is kept clear, with a line of rocks down the middle to follow in
    for (const m of this.T.mouths) { this.o = this.o.filter(o => o && !(SOLID.has(o.t) && o.s + o.r > m - 260 && o.s < m + 200)); for (let d = -240; d <= 60; d += 25) this.put('rock', m + d, 0, -3, 1.1, { raw: 1 }); }
    const big = this.o.filter(g => g.t === 'giant'); for (const o of this.o) if (GOODS.has(o.t)) for (const g of big) { const d = Math.hypot(o.x - g.x, o.y - g.y) || 1, w = Math.sqrt(Math.max(0, (g.r + 6) ** 2 - (o.s - g.s) ** 2)); if (d < w) { o.x = g.x + (o.x - g.x) / d * w; o.y = g.y + (o.y - g.y) / d * w; } } // nothing worth having is buried in a rock
    this.o = this.o.filter(Boolean); this.o.sort((a, b) => a.s - b.s); this.o.forEach((o, i) => { o.id = i; }); return this.o; }
}
const ROUND = (n, a = 0) => Array.from({ length: n }, (_, i) => a + i / n * TAU);
function pad(L, s, a) { L.wall('pad', s, a, 0.2, 3.6); }

function layMercury(track, seed) {
  const L = new Layer(track, seed), R = L.R;
  // ---- orbit: a gentle start. A line of rocks each side and a few dead satellites
  L.rocks(300, 10, 30, (i, u) => ({ x: -14 + Math.sin(u * PI) * 8, y: 0 })); L.rocks(300, 10, 30, (i, u) => ({ x: 14 - Math.sin(u * PI) * 8, y: 0 }));
  L.rocks(820, 12, 26, (i, u) => ({ x: Math.sin(u * TAU) * 12, y: -4 + Math.cos(u * TAU) * 5 }));
  [[700, 3, 6], [980, -18, 2], [1120, 17, -6]].forEach(([s, x, y]) => L.put('sat', s, x, y, 3.2, { hp: 1, pts: 40, ax: 0.3, ay: 1, sp: 0.5, drop: 2 }));
  L.put('launch', 1420, 0, 0, 0);
  // ---- scrapyard drift: junk and small rocks, wide gaps
  L.field(2050, 3250, 46, s => { const a = R() * TAU, d = 6 + R() * 28; R() < 0.3 ? L.put('sat', s, Math.cos(a) * d, Math.sin(a) * d * 0.8, 3.2, { hp: 1, pts: 40, ax: R(), ay: R(), sp: 0.4 + R(), drop: 2 }) : L.ast(s, Math.cos(a) * d, Math.sin(a) * d * 0.8, R() < 0.3 ? 1 : 0); });
  L.put('ring', 1980, 0, 2, 9); L.put('ring', 2620, -12, -5, 9); L.put('ammo', 2760, 14, 8, 1.6);
  L.rocks(2140, 12, 26, (i, u) => ({ x: Math.sin(u * 5) * 16, y: Math.cos(u * 4) * 8 })); L.rocks(2900, 14, 24, (i, u) => ({ x: lerp(-20, 0, u), y: lerp(10, 0, u) }));
  // ---- the turnpike: traffic, glass gates, a turning bar or two
  const P = 3700;
  pad(L, P + 260, 0); pad(L, P + 260, PI * 0.66); pad(L, P + 260, -PI * 0.66);
  L.rocks(P + 210, 16, 22, (i, u) => ({ a: lerp(0, 2.4, u) })); L.rocks(P + 210, 16, 22, (i, u) => ({ a: lerp(0, -2.4, u) }));
  L.gate(P + 620, [1, 1, 1, 1, 1, 1, 1, 1]); L.rocks(P + 660, 8, 20, () => ({ a: 0 }));
  L.field(P + 300, P + 3500, 150, s => { const a = R() * TAU; L.wall('car', s, a, 1.9, 2.4, { a, hp: 1, pts: 80, vs: 105 + R() * 25, drop: 3, v: R.int(0, 1), lo: P + 60, hi: P + 3600 }); });
  L.gate(P + 1010, [0, 1, 2, 1, 0, 1, 2, 1]); L.put('arm', P + 1330, 0, 0, 0, { w: 0.55, hp: 2, pts: 120, ph: 0 });
  [1220, 1240].forEach(d => pad(L, P + d, PI)); L.rocks(P + 1420, 24, 18, (i, u) => ({ a: u * TAU })); L.wall('ammo', P + 1640, PI / 2, 2, 1.6);
  L.gate(P + 1900, [2, 1, 0, 0, 2, 1, 0, 0]); L.gate(P + 2060, [0, 0, 2, 1, 0, 0, 2, 1]);
  ROUND(3, PI / 3).forEach(a => pad(L, P + 2250, a)); L.put('arm', P + 2500, 0, 0, 0, { w: -0.75, hp: 2, pts: 120, ph: 1 }); L.put('arm', P + 2620, 0, 0, 0, { w: 0.75, hp: 2, pts: 120, ph: 2 });
  L.rocks(P + 2700, 20, 18, (i, u) => ({ a: PI + Math.sin(u * TAU) * 1.4 })); L.wall('cell', P + 2860, 0, 2, 1.7);
  L.gate(P + 3050, [1, 2, 1, 1, 2, 1, 1, 2]); L.rocks(P + 3200, 20, 18, (i, u) => ({ a: -u * TAU }));
  // ---- the alien crossing: a zebra crossing in space, with a lollipop lady
  const X = 7950; L.put('zebra', X, 0, -6, 0);
  for (let i = 0; i < 14; i++) { const d = i % 2 ? 1 : -1; L.put('alien', X + (d > 0 ? 7 : -7), 0, -5, 2.2, { hp: 1e9, walk: 13 * d, ph: i * 9.3, span: 92, v: i % 3 }); }
  L.put('guard', X - 16, 24, -5, 2.4, { hp: 1e9 }); L.put('xend', X + 20, 0, 0, 0);
  L.rocks(7480, 12, 24, (i, u) => ({ x: -18 + u * 18, y: lerp(0, 13, u) })); L.rocks(7800, 14, 22, (i, u) => ({ x: Math.sin(u * 3) * 10, y: 13 + Math.sin(u * PI) * 4 }));
  L.put('ring', 7640, 16, 2, 9); L.field(8130, 8560, 56, s => L.ast(s, R.range(-28, 28), R.range(-18, 18), R() < 0.3 ? 1 : 0)); L.put('ammo', 8300, 0, 8, 1.6);
  // ---- the parkway beside the sun: flares bend over the road, one side then the other
  const S = 8780;
  L.rocks(S + 210, 12, 22, (i, u) => ({ a: Math.sin(u * 7) * 0.9 })); pad(L, S + 260, 0);
  [420, 640, 860, 1100, 1260, 1420, 1680, 1880, 2080, 2300].forEach((d, i) => L.put('flare', S + d, 0, 0, 0, { side: i % 2 ? 1 : -1, big: true, hp: 1e9, ph: i }));
  [500, 740, 980, 1180, 1340, 1560, 1780, 1980, 2180].forEach((d, i) => L.rocks(S + d, 6, 16, () => ({ a: i % 2 ? 0.8 : -0.8 })));
  [300, 940, 1540, 2400].forEach((d, i) => pad(L, S + d, i % 2 ? 0.9 : -0.9)); L.wall('cell', S + 1480, 0, 6, 1.7); L.wall('ammo', S + 2230, 0, 6, 1.6);
  // ---- comet alley, with freighters crossing
  const C = 11580;
  L.field(C + 200, C + 1240, 130, s => L.put('comet', s, 0, 0, 4.2, { hp: 3, pts: 300, an: R() * TAU, per: R.range(4.5, 7), ph: R() * 7, sp: 1, drop: 6, off: R.range(-34, 34) }));
  for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) L.put('haul', C + 440 + k * 210, 0, [-7, 9, 22, 1][k], 9, { big: true, hp: 1e9, walk: (k % 2 ? -1 : 1) * (24 + k * 3), ph: i * 62 + k * 21, span: 262, v: i ? 1 : 0 });
  L.rocks(C + 260, 12, 24, (i, u) => ({ x: Math.cos(u * 6) * 18, y: Math.sin(u * 6) * 12 })); L.rocks(C + 960, 12, 22, (i, u) => ({ x: lerp(18, -10, u), y: -6 })); L.put('ring', C + 820, -14, 0, 9);
  // ---- the big rocks: some you can blast, some you go round
  const B = 12900;
  [[120, -26, 6, 20], [330, 24, -12, 22], [520, -8, 26, 20], [700, 2, -26, 24], [880, -30, -4, 22], [1040, 28, 14, 24], [1230, -14, -20, 20], [1390, 16, 26, 20], [215, 5, -5, 17], [440, -7, 3, 19], [610, 20, 7, 16], [800, 7, 5, 18], [960, -9, -17, 17], [1150, 5, 13, 19], [1300, -4, 2, 14]].forEach(q => L.giant(B + q[0], q[1], q[2], q[3]));
  L.field(B + 80, B + 1500, 30, s => { const x = R.range(-34, 34), y = R.range(-28, 28); if (!L.o.some(g => g.t === 'giant' && Math.abs(g.s - s) < g.r + 8 && Math.hypot(g.x - x, g.y - y) < g.r + 8)) L.ast(s, x, y, R() < 0.5 ? 1 : 0); });
  L.rocks(B + 200, 10, 24, (i, u) => ({ x: 2, y: 6 - u * 6 })); L.rocks(B + 760, 10, 24, (i, u) => ({ x: lerp(0, 8, u), y: 4 })); L.rocks(B + 1480, 8, 24, (i, u) => ({ x: lerp(-8, 0, u), y: 0 })); L.put('ammo', B + 620, 12, 4, 1.6); L.put('cell', B + 1130, -4, 4, 1.7);
  // ---- through the hollow rock: teeth from the walls, seams of purple
  const H = 14650;
  L.field(H + 200, H + 1750, 92, s => { const a = R() * TAU; L.wall('tooth', s, a, 3.2, 3.6, { a, hp: 2, pts: 50, drop: 3, sc: R.range(0.85, 1.3) }); });
  L.rocks(H + 120, 30, 18, (i, u) => ({ a: Math.sin(u * 9) * 2 })); L.rocks(H + 800, 30, 18, (i, u) => ({ a: PI + u * TAU })); L.rocks(H + 1450, 20, 16, (i, u) => ({ a: u * -4 }));
  L.gate(H + 1000, [1, 1, 1, 1, 1, 1, 1, 1], { rock: 1 }); [400, 1200].forEach((d, i) => pad(L, H + d, i ? 2 : -1)); L.wall('ammo', H + 1100, 0, 2, 1.6);
  // ---- a breath, then warp: nothing but speed, pads and a few turning bars
  L.rocks(16560, 14, 24, (i, u) => ({ x: Math.sin(u * 6) * 10, y: Math.cos(u * 6) * 10 })); L.put('ring', 16800, 0, 0, 9); L.field(16560, 17000, 60, s => L.ast(s, R.range(-30, 30), R.range(-24, 24), 0));
  const W = 17180;
  for (let d = 120; d < 3600; d += 290) { const a = d * 0.011; pad(L, W + d, a); pad(L, W + d, a + PI); L.rocks(W + d + 40, 9, 20, i => ({ a: a + i * 0.16 })); }
  [900, 1500, 2150, 2800].forEach((d, i) => L.put('arm', W + d, 0, 0, 0, { w: i % 2 ? 0.5 : -0.5, hp: 2, pts: 120, ph: i })); L.gate(W + 1800, [0, 1, 0, 1, 0, 1, 0, 1]); L.gate(W + 3100, [1, 0, 1, 0, 1, 0, 1, 0]); L.wall('ammo', W + 2450, 1, 2, 1.6);
  // ---- Venus: the morning rush, then a last run round the planet
  const A = 20900;
  L.field(A + 200, A + 1700, 60, s => R() < 0.5 ? L.ast(s, R.range(-32, 32), R.range(-26, 26), R() < 0.35 ? 1 : 0) : L.put('sat', s, R.range(-30, 30), R.range(-22, 22), 3.2, { hp: 1, pts: 40, ax: R(), ay: R(), sp: 0.5, drop: 2 }));
  for (let i = 0; i < 5; i++) L.put('haul', A + 900, 0, -3, 9, { big: true, hp: 1e9, walk: 20, ph: i * 62, span: 310, v: i ? 1 : 0 });
  L.rocks(A + 300, 14, 24, (i, u) => ({ x: lerp(20, -16, u), y: 10 * Math.sin(u * PI) })); L.put('ring', A + 640, -14, 4, 9); L.rocks(A + 1050, 16, 24, (i, u) => ({ x: Math.sin(u * 6) * 18, y: 4 })); L.put('cell', A + 1180, 10, 4, 1.7); L.put('ammo', A + 1420, -8, 0, 1.6);
  // ---- more to go after, away from the middle: each trail ends in something worth the trip
  for (const [s, x0, y0, x1, y1, end] of [[1900, 0, 4, 26, 18, 'ring'], [3000, -4, -6, -24, -12, 'cell'], [8040, -6, 8, -30, -16, 'ammo'], [11760, 4, 0, 30, 20, 'ring'], [12300, 20, 8, 4, -24, 'cell'], [13640, 4, -4, -6, 28, 'ammo'], [21060, 0, 0, 26, 24, 'ring'], [22150, -4, 6, -26, -18, 'ammo'], [23040, 0, -4, -24, 12, 'ring']]) { L.rocks(s, 12, 22, (i, u) => ({ x: lerp(x0, x1, smooth(u)), y: lerp(y0, y1, smooth(u)) })); L.put(end, s + 290, x1, y1, end === 'ring' ? 9 : 1.7); }
  const E = 22800; L.put('ring', E + 260, 10, 0, 9); L.put('ring', E + 760, -12, 3, 9); L.put('ring', E + 1260, 6, -3, 9);
  for (let k = 0; k < 4; k++) L.rocks(E + 200 + k * 420, 12, 24, (i, u) => ({ x: (k % 2 ? 1 : -1) * Math.sin(u * PI) * 20, y: Math.cos(u * 4 + k) * 7 }));
  L.field(E + 300, E + 1700, 110, s => L.ast(s, R.range(-28, 28), R.range(-22, 22), R() < 0.3 ? 1 : 0));
  L.put('finish', 24900, 0, 0, 0);
  // ---- Z O O Z V E, one letter at a time: find all six to open the side trip
  [[1060, -2, -10, 'Z'], [P + 1180, null, 2.2, 'O'], [7870, -16, 16, 'O'], [S + 1620, null, 0, 'Z', 9], [B + 960, 6, -14, 'V'], [W + 2000, null, 1.2, 'E']].forEach(([s, x, y, ch, h], i) => x === null ? L.wall('letter', s, y, h || 2.2, 2.4, { ch, i }) : L.put('letter', s, x, y, 2.6, { ch, i }));
  return L.done();
}

function layZoozve(track, seed) {
  const L = new Layer(track, seed), R = L.R;
  L.rocks(250, 16, 26, (i, u) => ({ x: Math.sin(u * 7) * 14, y: Math.cos(u * 5) * 8 })); L.put('ring', 500, 0, 4, 9); L.rocks(800, 20, 24, (i, u) => ({ x: Math.cos(u * 9) * 16, y: Math.sin(u * 9) * 12 }));
  L.field(300, 1400, 52, s => L.ast(s, R.range(-30, 30), R.range(-24, 24), R() < 0.4 ? 1 : 0)); L.put('ammo', 1000, 0, 0, 1.6);
  for (const [a, b] of [[1700, 2950], [4900, 6050]]) { L.field(a, b, 84, s => { const an = R() * TAU; L.wall('tooth', s, an, 3.2, 3.6, { a: an, hp: 2, pts: 50, drop: 5, sc: R.range(0.85, 1.3) }); }); for (let s = a; s < b - 200; s += 320) { const p = R() * TAU, d = R() < 0.5 ? 1 : -1; L.rocks(s, 16, 17, (i, u) => ({ a: p + d * u * 3 })); } pad(L, a + 300, 1); pad(L, a + 800, -1); }
  L.gate(2400, [1, 1, 1, 1, 1, 1, 1, 1], { rock: 1 }); L.gate(5500, [1, 1, 1, 1, 1, 1, 1, 1], { rock: 1 });
  // the crystal heart: big purple spires to shatter, hung in the dark
  L.field(3250, 4650, 44, s => { const a = R() * TAU, d = 8 + R() * 24; L.put('spire', s, Math.cos(a) * d, Math.sin(a) * d * 0.8, 4.6, { hp: 2, pts: 50, drop: 7, ax: R() * 3, ay: R() * 3, sp: 0.15 + R() * 0.2, sc: R.range(0.8, 1.35) }); });
  for (let k = 0; k < 4; k++) L.rocks(3300 + k * 340, 14, 22, (i, u) => ({ x: Math.cos(u * 6 + k) * 20, y: Math.sin(u * 6 + k) * 15 })); L.put('ring', 3900, 8, 0, 9); L.put('cell', 4200, -10, 4, 1.7); L.put('ammo', 3600, 10, -6, 1.6);
  for (let k = 0; k < 3; k++) L.rocks(6280 + k * 270, 11, 22, (i, u) => ({ x: (k % 2 ? 1 : -1) * 16 * Math.sin(u * PI), y: 6 * Math.cos(u * 4) })); L.put('ring', 6600, 0, 0, 9);
  L.put('finish', 7150, 0, 0, 0);
  return L.done();
}
// colour along the way, as [r, g, b]
export function paletteAt(C, s, out) { const P = C.pal; let i = 0; while (i < P.length - 2 && P[i + 1][0] < s) i++; const a = P[i], b = P[i + 1], u = clamp((s - a[0]) / (b[0] - a[0]), 0, 1); return out.set(a[1]).lerp(_t.set(b[1]), u); }
import { THREE } from './gfx.js';
const _t = new THREE.Color();
