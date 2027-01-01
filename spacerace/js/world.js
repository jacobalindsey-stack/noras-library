// Space Race: building what you see along a course: the planets, the sun and
// stars, every kind of highway, the signs, and the shape of each thing on it.
import { THREE, V, U, MAT, Poly, Flock, Lines, dimmed, dispose } from './gfx.js';
import { KINDS, newFrame } from './track.js';
import { paletteAt } from './course.js';
import { clamp, lerp, rng, TAU, smooth } from './util.js';
import { writeOn, textWidth } from './font.js';
import { STAGES } from './names.js';

export const PURPLE = '#b06cff', ORANGE = '#ff9a3c';
const PI = Math.PI;

// ------------------------------------------------------------------ planets, far away in a picture of their own
function planet(name, R) {
  const p = new Poly(), r = rng(name.length * 77), g = new THREE.Group();
  const at = (la, lo, k = 1) => V(Math.cos(la) * Math.cos(lo) * R * k, Math.sin(la) * R * k, Math.cos(la) * Math.sin(lo) * R * k);
  if (name === 'zoozve') { p.fillK = 0.17; p.ball(R, 3, '#b48ad8', { flat: 0.72, bump: v => { const u = v.clone().normalize(); return 1 + 0.16 * Math.sin(u.x * 5 + 1) * Math.cos(u.y * 4) + 0.1 * Math.sin(u.z * 9 + u.x * 4) + (u.x > 0.2 ? 0.22 * (u.x - 0.2) : 0); } }); }
  else {
    const venus = name === 'venus', nA = 24, nO = 48, col = venus ? '#e8b052' : '#93a6b4'; p.fillK = venus ? 0.2 : 0.13;
    const band = venus ? i => 0.13 + 0.12 * (0.5 + 0.5 * Math.sin(i * 1.9)) + 0.03 * (i % 3) : () => 0.12;
    for (let i = 0; i < nA; i++) for (let j = 0; j < nO; j++) { const a0 = -PI / 2 + i / nA * PI, a1 = -PI / 2 + (i + 1) / nA * PI, b0 = j / nO * TAU, b1 = (j + 1) / nO * TAU, q = [at(a0, b0), at(a0, b1), at(a1, b1), at(a1, b0)].filter((v, n, arr) => arr.findIndex(z => z.distanceTo(v) < 1) === n); p.out(q, V(), col, { k: band(i) * (venus ? 1 : 0.8 + r() * 0.5), w: venus ? 0.55 : 0.6 }); }
    if (venus) { // cloud bands that wander
      for (let k = 0; k < 20; k++) { const la = -1.3 + k * 0.137, n = 90, ph = r() * 9, am = 0.02 + r() * 0.035, pts = []; for (let i = 0; i <= n; i++) { const lo = i / n * TAU; pts.push(at(la + Math.sin(lo * 3 + ph) * am + Math.sin(lo * 7 + ph * 2) * am * 0.4, lo, 1.004)); } p.path(pts, k % 3 ? '#f2c878' : '#ffe2a8', k % 3 ? 1 : 1.6); }
    } else for (let k = 0; k < 230; k++) { // craters: a rim, sometimes an inner ring, sometimes bright rays
      const la = Math.asin(r() * 2 - 1), lo = r() * TAU, c = at(la, lo, 1.003), n = c.clone().normalize(), x = V(-n.z, 0, n.x).normalize(), y = V().crossVectors(n, x), rad = R * (0.008 + Math.pow(r(), 3) * 0.085), m = rad > R * 0.04 ? 16 : 9, cir = q => Array.from({ length: m }, (_, i) => c.clone().addScaledVector(x, Math.cos(i / m * TAU) * q).addScaledVector(y, Math.sin(i / m * TAU) * q).normalize().multiplyScalar(R * 1.003));
      p.path(cir(rad), '#b8c8d2', rad > R * 0.04 ? 1.4 : 0.9, true); if (rad > R * 0.035) p.path(cir(rad * 0.72), '#7f909c', 0.8, true); if (rad > R * 0.06) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r(), q = d => c.clone().addScaledVector(x, Math.cos(a) * d).addScaledVector(y, Math.sin(a) * d).normalize().multiplyScalar(R * 1.003); p.wire(q(rad * 1.15), q(rad * (1.6 + r())), '#7f909c', 0.8); }
    }
  }
  g.add(p.mesh({ fillMat: MAT.farFill, lineMat: MAT.farLine, crease: 0.99999 })); g.R = R; return g;
}
function sun(R) {
  const p = new Poly(); p.fillK = 0.42; p.ball(R, 3, '#ffb54a', { w: 0.9 });
  const g = new THREE.Group(), m = p.mesh({ fillMat: MAT.newFill({ far: true, amb: 1, dim: U.uFarDim }), lineMat: MAT.newLine({ far: true, near: 6000, dim: U.uFarDim }) }); g.add(m); g.ball = m; g.R = R; return g;
}
function stars() {
  const r = rng(99), n = 1500, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const z = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - z * z), b = Math.pow(r(), 3) * 0.85 + 0.12; pos.set([q * Math.cos(a) * 3e4, z * 3e4, q * Math.sin(a) * 3e4], i * 3); const w = r(); col.set([b * (w > 0.8 ? 1 : 0.85), b * 0.9, b * (w < 0.3 ? 0.8 : 1)], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.3, sizeAttenuation: false, vertexColors: true, depthWrite: false })); m.frustumCulled = false; return m;
}

// ------------------------------------------------------------------ the shapes of things on the road
const rocky = (seed, amt) => { const r = rng(seed), k = [r() * 9, r() * 9, r() * 9]; return v => { const u = v.clone().normalize(); return 1 + amt * (Math.sin(u.x * 3.1 + k[0]) * Math.cos(u.y * 2.7 + k[1]) + 0.6 * Math.sin(u.z * 5.3 + k[2] + u.x * 2)); }; };
export const SHAPES = {
  ast0: [() => { const p = new Poly(); p.fillK = 0.16; return p.ball(1, 1, '#ffffff', { bump: rocky(3, 0.16), w: 0.9 }); }, 120],
  ast1: [() => { const p = new Poly(); p.fillK = 0.16; return p.ball(1, 1, '#ffffff', { bump: rocky(8, 0.2), flat: 0.8, w: 0.9 }); }, 120],
  ast2: [() => { const p = new Poly(); p.fillK = 0.16; return p.ball(1, 1, '#ffffff', { bump: rocky(21, 0.24), w: 0.9 }); }, 120],
  giant0: [() => { const p = new Poly(); p.fillK = 0.12; return p.ball(1, 2, '#ffffff', { bump: rocky(5, 0.13) }); }, 8],
  giant1: [() => { const p = new Poly(); p.fillK = 0.12; return p.ball(1, 2, '#ffffff', { bump: rocky(14, 0.16), flat: 0.85 }); }, 8],
  // a purple space rock: two pyramids, base to base
  rock: [() => { const p = new Poly(); p.fillK = 0.5; const r = Array.from({ length: 5 }, (_, i) => V(Math.cos(i / 5 * TAU) * 0.72, 0, Math.sin(i / 5 * TAU) * 0.72)); for (let i = 0; i < 5; i++) { p.out([r[i], r[(i + 1) % 5], V(0, 1.1, 0)], V(), PURPLE); p.out([r[i], r[(i + 1) % 5], V(0, -1.1, 0)], V(), PURPLE); } return p; }, 260],
  spire: [() => { const p = new Poly(); p.fillK = 0.34; const r = rng(4); for (let k = 0; k < 6; k++) { const t = 0.4 + r() * 0.5, h = 0.6 + r() * 0.5; p.at(0, 0, 0, r() * 6, r() * 6, 0); p.loft([[0, 1, 2, 3, 4].map(i => V(Math.cos(i / 5 * TAU) * 0.16 * t, 0, Math.sin(i / 5 * TAU) * 0.16 * t)), [0, 1, 2, 3, 4].map(i => V(Math.cos(i / 5 * TAU) * 0.26 * t, h * 0.7, Math.sin(i / 5 * TAU) * 0.26 * t)), [0, 1, 2, 3, 4].map(i => V(Math.cos(i / 5 * TAU) * 0.01, h * 1.15, Math.sin(i / 5 * TAU) * 0.01))], PURPLE); } return p.home(); }, 40],
  tooth: [() => { const p = new Poly(); p.fillK = 0.16; const s = (r, y, o) => Array.from({ length: 6 }, (_, i) => V(Math.cos(i / 6 * TAU + o) * r, y, Math.sin(i / 6 * TAU + o) * r * 0.85)); return p.loft([s(2.3, -3.4, 0), s(1.5, -0.6, 0.2), s(0.85, 2, 0.1), s(0.05, 4, 0)], '#ffffff'); }, 40],
  sat: [() => { const p = new Poly(); p.fillK = 0.16; p.at(0, 0, 0, PI / 2).cyl(0.8, 0.8, 2.2, 8, '#ffffff').home(); for (const s of [-1, 1]) { p.at(s * 2.3, 0, 0).box(2.4, 0.08, 1.3, '#ffffff', { k: 0.22 }).home(); for (let i = -1; i <= 1; i++) p.wire([s * 2.3 + i * 0.6, 0.06, -0.65], [s * 2.3 + i * 0.6, 0.06, 0.65], '#ffffff', 0.7); } p.at(0, 0, 1.5, PI / 2).cyl(0.2, 0.9, 0.5, 8, '#ffffff').home(); return p.wire([0, 0.8, 0], [0, 2.2, -0.4], '#ffffff', 0.9); }, 40],
  // traffic on the turnpike: a taxi and a little delivery van
  car0: [() => { const p = new Poly(), c = '#ffffff'; p.fillK = 0.16; p.box(2.6, 0.9, 5, c).at(0, 0.85, -0.3).box(2.2, 0.8, 2.6, c, { taper: 0.9 }).at(0, 1.45, -0.2).box(1.1, 0.34, 0.5, ORANGE, { k: 0.8 }).home(); for (const x of [-1.05, 1.05]) for (const z of [-1.5, 1.5]) p.at(x, -0.66, z).cyl(0.5, 0.5, 0.2, 8, c).home(); p.wire([-1, 0.1, -2.55], [1, 0.1, -2.55], '#ff5a4a', 2.4); return p; }, 20],
  car1: [() => { const p = new Poly(), c = '#ffffff'; p.fillK = 0.16; p.at(0, 0.7, -0.5).box(2.7, 2.6, 3.8, c).at(0, 0, 2.1).box(2.5, 1.3, 1.4, c, { taper: 0.8 }).home(); writeOn(p, 'PIZZA', V(0, 1, -2.45), V(-1, 0, 0), V(0, 1, 0), 0.62, ORANGE, 1.1); p.wire([-1.1, -0.3, -2.45], [1.1, -0.3, -2.45], '#ff5a4a', 2.4); for (const x of [-1.05, 1.05]) for (const z of [-1.6, 1.7]) p.at(x, -0.8, z).cyl(0.5, 0.5, 0.2, 8, c).home(); return p; }, 20],
  // a freighter crossing: a tug, then its boxes
  haul0: [() => { const p = new Poly(), c = '#ffffff'; p.fillK = 0.14; p.box(20, 11, 11, c, { taper: 0.94 }).at(13, 1, 0, 0, PI / 2).box(8, 7, 9, c, { taper: 0.6 }).home(); p.at(15, 3.4, 0).box(2.4, 1.4, 4.6, ORANGE, { k: 0.7 }).home(); for (const z of [-3, 3]) p.at(-11.4, 0, z, 0, 0, PI / 2).cyl(2.6, 1.8, 3, 8, c).home(); return p; }, 6],
  haul1: [() => { const p = new Poly(), c = '#ffffff'; p.fillK = 0.14; p.box(34, 14, 13, c); for (let i = -3; i <= 3; i++) for (const z of [-6.55, 6.55]) p.wire([i * 4.6, -7, z], [i * 4.6, 7, z], c, 0.8); p.wire([17, 0, 0], [29, 0, 0], c, 1.6); for (const z of [-6.7, 6.7]) writeOn(p, 'THIS SIDE UP', V(0, -3.6, z), V(Math.sign(z), 0, 0), V(0, -1, 0), 2, ORANGE, 1.2); return p; }, 12],
  comet: [() => { const p = new Poly(); p.fillK = 0.55; return p.ball(1, 1, '#e8f6ff', { bump: rocky(9, 0.14) }); }, 10],
  // three kinds of pedestrian
  alien0: [() => alien('#a8f0b8', 0), 8], alien1: [() => alien('#9ce8d8', 1), 8], alien2: [() => alien('#c8f0a0', 2), 8],
  guard: [() => { const p = alien('#a8f0b8', 3); p.at(1.5, 1.9, 0, PI / 2).cyl(0.95, 0.95, 0.1, 8, '#ff6a5a', { k: 0.5 }).home(); p.wire([1.5, -0.6, 0], [1.5, 1, 0], '#ffffff', 1.5); return writeOn(p, 'STOP', V(1.5, 1.9, -0.08), V(-1, 0, 0), V(0, 1, 0), 0.42, '#ffffff', 1); }, 1],
  pad: [() => { const p = new Poly(); p.fillK = 0.45; for (let i = 0; i < 3; i++) { const z = (i - 1) * 2.6; p.face([[-2.3, 0, z - 1.2], [0, 0, z + 0.6], [2.3, 0, z - 1.2], [2.3, 0, z - 0.1], [0, 0, z + 1.7], [-2.3, 0, z - 0.1]], ORANGE); } return p; }, 40],
  ring: [() => { const p = new Poly(); p.fillK = 0.3; const q = (r, z) => Array.from({ length: 8 }, (_, i) => V(Math.cos((i + 0.5) / 8 * TAU) * r, Math.sin((i + 0.5) / 8 * TAU) * r, z)), a = q(9, -0.6), b = q(9, 0.6), c = q(10.2, 0); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; p.face([a[i], a[j], b[j], b[i]], ORANGE); p.face([a[i], a[j], c[j], c[i]], ORANGE); p.face([b[i], b[j], c[j], c[i]], ORANGE); } return p; }, 10],
  ammo: [() => { const p = new Poly(); p.fillK = 0.3; p.at(0, 0, 0, 0.5).lathe([[-1.3, 0.4], [0.5, 0.4], [1.4, 0.03]], 6, '#ffffff'); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; p.face([[Math.cos(a) * 0.4, Math.sin(a) * 0.4, -0.5], [Math.cos(a) * 1, Math.sin(a) * 1, -1.5], [Math.cos(a) * 0.4, Math.sin(a) * 0.4, -1.3]], ORANGE); } p.home(); return p.path(Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * TAU) * 2.1, Math.sin(i / 12 * TAU) * 2.1, 0]), ORANGE, 1, true); }, 8],
  cell: [() => { const p = new Poly(); p.fillK = 0.5; p.cyl(0.7, 0.7, 1.8, 6, '#7ff0e0'); p.at(0, 1.05, 0).cyl(0.35, 0.35, 0.3, 6, '#ffffff').home(); return p.path(Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * TAU) * 2, Math.sin(i / 12 * TAU) * 2, 0]), '#7ff0e0', 1, true); }, 6],
  missile: [() => { const p = new Poly(); p.fillK = 0.3; p.lathe([[-0.9, 0.16], [0.6, 0.18], [1.1, 0.02]], 6, '#ffffff'); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; p.face([[Math.cos(a) * 0.16, Math.sin(a) * 0.16, -0.4], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, -1], [Math.cos(a) * 0.16, Math.sin(a) * 0.16, -0.9]], ORANGE); } return p; }, 10],
  shard: [() => { const p = new Poly(); p.fillK = 0.22; return p.ball(1, 0, '#ffffff', { bump: rocky(2, 0.35) }); }, 220],
  glass: [() => { const p = new Poly(); p.fillK = 0.2; return p.out([[-1, -0.7, 0], [1.1, -0.5, 0], [0.1, 1, 0]], V(0, 0, -1), '#d8f4ff'); }, 200],
  box: [() => { const p = new Poly(); p.fillK = 0.2; return p.box(1, 1, 1, '#ffffff'); }, 40],
  // an eighth of a gate: glass you can see through, or a solid shutter with hazard stripes (made for a tunnel 15 across)
  paneG: [() => { const p = new Poly(), A = PI / 8, q = (a, r, z = 0) => V(Math.sin(a) * r, -Math.cos(a) * r, z); p.w = 1; p.path([q(-A, 1.6), q(-A, 14.8), q(A, 14.8), q(A, 1.6)], '#bfe6ff', 1.3, true); for (let i = 1; i < 5; i++) p.wire(q(-A + i * A * 0.4, 14.6), q(-A + i * A * 0.4 + 0.12, 14.6 - i * 2.2), '#bfe6ff', 0.6); p.path([q(-A * 0.5, 9), q(0, 11.5), q(A * 0.5, 9)], ORANGE, 1.1); return p; }, 64],
  paneS: [() => { const p = new Poly(), A = PI / 8, q = (a, r, z) => V(Math.sin(a) * r, -Math.cos(a) * r, z); p.fillK = 0.16; p.loft([[q(-A, 1.6, -0.4), q(A, 1.6, -0.4), q(A, 14.8, -0.4), q(-A, 14.8, -0.4)], [q(-A, 1.6, 0.4), q(A, 1.6, 0.4), q(A, 14.8, 0.4), q(-A, 14.8, 0.4)]], '#ffffff'); for (let i = 0; i < 4; i++) { const r = 4 + i * 2.8; p.face([q(-A * 0.86, r, -0.45), q(A * 0.86, r + 1.3, -0.45), q(A * 0.86, r + 2.3, -0.45), q(-A * 0.86, r + 1, -0.45)], ORANGE, { k: 0.55, w: 0.7 }); } return p; }, 40],
  arm: [() => { const p = new Poly(); p.fillK = 0.2; p.box(1.7, 29.4, 1.7, '#ffffff'); p.at(0, 0, 0, PI / 2).cyl(2.4, 2.4, 2.6, 8, ORANGE, { k: 0.5 }).home(); for (let i = -4; i <= 4; i++) if (i) p.face([[-0.86, i * 3.1 - 0.7, -0.9], [0.86, i * 3.1, -0.9], [0.86, i * 3.1 + 0.9, -0.9], [-0.86, i * 3.1 + 0.2, -0.9]], ORANGE, { k: 0.6, w: 0.7 }); return p; }, 8],
  bubble: [() => { const p = new Poly(), c = '#bff4ff'; for (const [x, y] of [[0, 1], [1, 0], [0.7, 0.7], [-0.7, 0.7]]) p.path(Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU; return [Math.cos(a) * 2.4 * x, Math.sin(a) * 2.4, Math.cos(a) * 2.4 * y]; }), c, 0.7, true); return p; }, 6],
};
'ZOVE'.split('').forEach(ch => { SHAPES['L' + ch] = [() => { const p = new Poly(); p.w = 1; writeOn(p, ch, V(0, 0, 0.3), V(-1, 0, 0), V(0, 1, 0), 3.2, '#d8b4ff', 2); writeOn(p, ch, V(0, 0, -0.3), V(-1, 0, 0), V(0, 1, 0), 3.2, PURPLE, 1.4); return p.path(Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) / 8 * TAU) * 3, Math.sin((i + 0.5) / 8 * TAU) * 3, 0]), PURPLE, 1, true); }, 3]; });
function alien(c, kind) {
  const p = new Poly(); p.fillK = 0.24; p.at(0, -0.3, 0).lathe([[-0.45, 0.6, 1], [0.45, 0.6, 1]], 7, c).home(); p.at(0, 1.35, 0).ball(0.95, 1, c, { flat: 0.82 }).home();
  for (const s of [-1, 1]) { p.at(s * 0.36, 1.45, -0.84).ball(0.2, 0, '#ffffff', { k: 0.9 }).at(s * 0.36, 1.45, 0.84).ball(0.2, 0, '#ffffff', { k: 0.9 }).home(); p.wire([s * 0.3, 2, 0], [s * 0.62, 2.9, 0], c, 1); p.at(s * 0.62, 3, 0).ball(0.16, 0, c, { k: 0.9 }).home(); p.wire([s * 0.28, -1.2, 0], [s * 0.34, -1.9, 0.1], c, 1.4); p.wire([s * 0.55, 0.1, 0], [s * 1.1, -0.35 + (kind === 3 && s > 0 ? 0.2 : 0), 0.1], c, 1.4); }
  if (kind === 0) p.at(-1.2, -0.9, 0.1).box(0.9, 0.7, 0.3, '#ffffff').home(); // off to work
  if (kind === 1) { p.wire([1.1, -0.35, 0.1], [1.1, 2.6, 0.1], '#ffffff', 1); p.at(1.1, 2.7, 0.1).cyl(1.3, 0.05, 0.6, 8, '#ffffff').home(); } // an umbrella, in space
  if (kind === 2) { p.at(0, 2.05, 0).cyl(0.5, 0.4, 0.5, 7, '#ffffff').home().wire([-0.75, 1.85, 0], [0.75, 1.85, 0], '#ffffff', 1.4); } // a good hat
  if (kind === 3) p.at(0, 2.02, 0).cyl(0.72, 0.5, 0.36, 7, ORANGE, { k: 0.5 }).home();
  return p;
}

// ------------------------------------------------------------------ the world for one course
export class World {
  constructor(track) {
    const C = this.C = track.C, T = this.T = track; this.scene = new THREE.Scene(); this.far = new THREE.Scene(); this.chunks = []; this.F = newFrame();
    this.camFar = new THREE.PerspectiveCamera(70, 1, 20, 90000);
    this.stars = stars(); this.far.add(this.stars); this.farLines = new Lines(this.far, 420, { far: true });
    // the planets: the one you leave is tucked under the start, the one you're going to waits under the finish
    const F = newFrame(), setP = (q, s) => { T.at(s, F); const g = planet(q.name, q.R); g.position.copy(F.P).addScaledVector(F.u, -q.orbit); this.far.add(g); return g; };
    if (C.id === 'mercury') { this.pA = setP(C.planetA, 0); this.arr = T.zones.find(z => z.key === 'arrive').s; this.pB = setP(C.planetB, this.arr); }
    else { this.pA = planet('venus', C.planetA.R); T.at(2600, F); this.pA.position.copy(F.P).addScaledVector(F.r, -7600).addScaledVector(F.u, -3600).addScaledVector(F.t, 6000); this.far.add(this.pA); this.pB = planet('zoozve', 900); T.at(1500, F); this.pB.position.copy(F.P).addScaledVector(F.t, 760); this.far.add(this.pB); }
    this.sun = sun(C.id === 'mercury' ? 2700 : 900); const sz = T.zones.find(z => z.key === 'sun'); T.at(sz ? sz.s + 1500 : 3000, F); this.sun.position.copy(F.P).addScaledVector(F.r, sz ? 9600 : 30000).addScaledVector(F.u, 1500).addScaledVector(F.t, sz ? 3500 : 0); this.far.add(this.sun);
    T.at(0, F); U.uSun.value.copy(this.sun.position).sub(F.P).normalize();
    this.road(); this.signs();
    this.flocks = {}; for (const k in SHAPES) this.flocks[k] = new Flock(this.scene, SHAPES[k][0](), SHAPES[k][1]);
    this.lines = new Lines(this.scene, 3200); this.pal = new THREE.Color(); this.t = 0;
  }
  piece(poly, s0, s1) { const g = poly.mesh({ crease: 0.99 }); g.children.forEach(m => m.geometry.computeBoundingSphere()); g.userData = { s0, s1 }; g.matrixAutoUpdate = false; this.scene.add(g); this.chunks.push(g); return g; }
  // ---- the road
  road() {
    const T = this.T, C = this.C, F = newFrame(), c = new THREE.Color(), q = (F_, a, r) => V().copy(F_.P).addScaledVector(F_.r, Math.sin(a) * r).addScaledVector(F_.u, -Math.cos(a) * r), R = rng(7);
    const hex = (s, k = 1) => '#' + paletteAt(C, s, c).multiplyScalar(k).getHexString();
    for (const run of T.runs()) {
      const k = run.kind, st = k === 'cave' ? 22 : k === 'warp' ? 32 : 24, a0 = run.a, a1 = Math.min(run.b + 4, T.L - 1);
      if (k === 'open' || k === 'orbit') { this.lane(run, hex); continue; }
      const n = Math.round((a1 - a0) / st), step = (a1 - a0) / n, NS = k === 'pike' ? 16 : k === 'half' ? 13 : k === 'cave' ? 11 : 12, per = 8;
      const lim = k === 'half' ? 1.75 : PI, ang = j => (k === 'half' ? -lim + 2 * lim * j / (NS - 1) : j / NS * TAU + (k === 'pike' ? PI / 16 : 0));
      const rr = {}, rad = (i, j) => { if (k !== 'cave') return F.R + 0.1; const id = i + ',' + (j % NS); return rr[id] ?? (rr[id] = F.R * (1.0 + Math.pow(R(), 1.6) * 0.42)); };
      let prev = null, poly = new Poly(), cs = a0;
      for (let i = 0; i <= n; i++) {
        const s = a0 + i * step; T.at(s, F); const Rg = Array.from({ length: NS }, (_, j) => q(F, ang(j), rad(i, j))), col = hex(s), lo = hex(s, 0.62), J = k === 'half' ? NS - 1 : NS;
        if (prev) for (let j = 0; j < J; j++) {
          const j2 = (j + 1) % NS, quad = [prev[j], prev[j2], Rg[j2], Rg[j]], floor = k === 'half' ? j > 2 && j < 9 : false;
          if (k === 'pike') {
            const win = Math.floor(i / 5) % 4 === 2 && (j % 4 === 1 || j % 4 === 2), lamp = j % 4 === 3 && i % 2 === 0;
            if (!win) poly.face(quad, lamp ? '#ffffff' : col, { line: false, k: lamp ? 0.2 : 0.05 + 0.05 * ((i + j) % 2) + R() * 0.03, fill: undefined });
            else if (i % 5 === 1) poly.wire(quad[0], quad[2], lo, 0.5);
          } else if (k === 'half') poly.face(quad, col, { line: false, k: floor ? 0.06 + 0.035 * (i % 2) : 0.1 + R() * 0.04 });
          else if (k === 'cave') { const kk = 0.06 + R() * 0.11, d = R() < 0.5; if (d) { poly.face([quad[0], quad[1], quad[2]], col, { k: kk, w: 0.7 }); poly.face([quad[0], quad[2], quad[3]], col, { k: kk * 0.7, w: 0.7 }); } else { poly.face([quad[0], quad[1], quad[3]], col, { k: kk, w: 0.7 }); poly.face([quad[1], quad[2], quad[3]], col, { k: kk * 0.7, w: 0.7 }); } }
          else poly.face(quad, col, { line: false, k: 0.018 + 0.03 * ((i + j) % 2) });
        }
        // the lines: rings across, rails along
        if (k === 'pike') { const big = i % 8 === 0; poly.path(Rg, big ? col : lo, big ? 2.1 : 0.75, true); if (prev) for (let j = 0; j < NS; j++) { const rail = j % 4 === 3 || j % 4 === 0; poly.wire(prev[j], Rg[j], rail ? col : lo, rail ? 1.25 : 0.5); } }
        if (k === 'half') { poly.path(Rg, i % 4 ? lo : col, i % 4 ? 0.7 : 1.3); if (prev) for (let j = 0; j < NS; j++) { const rim = j === 0 || j === NS - 1, mid = j === 6; if (mid && i % 2) continue; poly.wire(prev[j], Rg[j], rim ? '#fff0cc' : mid ? ORANGE : lo, rim ? 2.6 : mid ? 1.8 : 0.5); } if (i % 8 === 4) { const t = [Rg[0]]; for (let m = 1; m < 10; m++) t.push(q(F, -lim - (TAU - 2 * lim) * m / 10, F.R + 2)); t.push(Rg[NS - 1]); poly.path(t, col, 1.6); } }
        if (k === 'warp') { poly.path(Rg, i % 3 ? lo : col, i % 3 ? 0.8 : 2.2, true); if (prev) for (let m = 0; m < 4; m++) { const A = s * 0.011 + m * PI / 2, B = (s - step) * 0.011 + m * PI / 2; poly.wire(q(T.at(s - step, this.F), B, F.R), q(T.at(s, F), A, F.R), m % 2 ? '#ffffff' : col, 1.9); } }
        if (k === 'cave' && R() < 0.5) { const j = Math.floor(R() * NS), base = Rg[j], inn = V().copy(F.P).sub(base).normalize(), sd = V().crossVectors(inn, F.t); for (let m = 0; m < 3; m++) { const h = 1.6 + R() * 2.2, o = (m - 1) * 1.1, tip = base.clone().addScaledVector(inn, h).addScaledVector(sd, o * 1.5), e = [-0.5, 0.5].map(z => base.clone().addScaledVector(sd, o + z).addScaledVector(inn, -0.4)), f = base.clone().addScaledVector(F.t, 0.8).addScaledVector(sd, o).addScaledVector(inn, -0.4); poly.face([e[0], e[1], tip], PURPLE, { k: 0.5 }); poly.face([e[1], f, tip], PURPLE, { k: 0.35 }); poly.face([f, e[0], tip], PURPLE, { k: 0.4 }); } }
        prev = Rg;
        if (i && (i % per === 0 || i === n)) { this.piece(poly, cs, s); poly = new Poly(); cs = s; }
      }
      this.mouth(a0, 1, k, hex(a0)); this.mouth(a1, -1, k, hex(a1));
    }
  }
  // the doorway at each end of a highway
  mouth(s, dir, k, col) {
    const T = this.T, F = T.at(s, newFrame()), p = new Poly(), P = (a, r, z) => V().copy(F.P).addScaledVector(F.r, Math.sin(a) * r).addScaledVector(F.u, -Math.cos(a) * r).addScaledVector(F.t, z * dir);
    if (k === 'cave') { const R = rng(s), n = 11, rings = [[F.R * 1.02, 0], [32, -16], [62, -14], [104, 34], [120, 120]].map(([r, z], m) => Array.from({ length: n }, (_, j) => P(j / n * TAU, r * (m ? 0.85 + R() * 0.35 : 1.25), z + (m ? R() * 16 : 0)))); p.fillK = 0.12; for (let m = 0; m < 4; m++) for (let j = 0; j < n; j++) { const j2 = (j + 1) % n, a = rings[m][j], b = rings[m][j2], c = rings[m + 1][j2], d = rings[m + 1][j]; p.face([a, b, c], col, { k: 0.07 + R() * 0.09, keep: true }); p.face([a, c, d], col, { k: 0.07 + R() * 0.09, keep: true }); } }
    else { // a funnel of hoops, then a heavy octagon
      const n = k === 'half' ? 13 : 16, lim = k === 'half' ? 1.75 : PI, arc = (r, z) => Array.from({ length: n }, (_, j) => P(k === 'half' ? -lim + 2 * lim * j / (n - 1) : j / n * TAU, r, z)), cl = k !== 'half';
      const A = arc(F.R + 0.2, 0), B = arc(F.R + 3, -1), D = arc(F.R + 3, 7), E = arc(F.R + 0.2, 7); p.fillK = 0.22;
      for (let j = 0; j < n - (cl ? 0 : 1); j++) { const i = (j + 1) % n; p.face([A[j], A[i], B[i], B[j]], col, { k: 0.3 }); p.face([B[j], B[i], D[i], D[j]], col); p.face([D[j], D[i], E[i], E[j]], col); }
      if (dir > 0) for (let m = 1; m <= 5; m++) { const sm = s - m * 46; if (sm < 0) break; const G = T.at(sm, this.F), r = G.R + 2; p.path(Array.from({ length: n }, (_, j) => { const a = cl ? j / n * TAU : -lim + 2 * lim * j / (n - 1); return V().copy(G.P).addScaledVector(G.r, Math.sin(a) * r).addScaledVector(G.u, -Math.cos(a) * r); }), m % 2 ? ORANGE : col, 1.5 - m * 0.16, cl); }
    }
    this.piece(p, s - 240, s + 20);
  }
  // open space: a lane of dashes either side to steer by, and a wide hoop now and then
  lane(run, hex) {
    const T = this.T, F = newFrame(), at = (x, y) => V().copy(F.P).addScaledVector(F.r, x).addScaledVector(F.u, y);
    let p = new Poly(), cs = run.a, i = 0;
    for (let s = run.a; s < run.b; s += 48, i++) {
      const c = hex(s), lo = hex(s, 0.6); T.at(s, F); const w = Math.min(20, F.R * 0.5), y = -Math.min(13, F.R * 0.36), A = [at(-w, y), at(w, y)]; T.at(s + 20, F); const B = [at(-w, y), at(w, y)];
      p.wire(A[0], B[0], c, 1.4); p.wire(A[1], B[1], c, 1.4);
      if (i % 2 === 0) { const m0 = V().addVectors(A[0], A[1]).multiplyScalar(0.5), m1 = V().addVectors(B[0], B[1]).multiplyScalar(0.5); p.wire(m0, m1, lo, 0.9); }
      if (i % 10 === 5 && run.kind !== 'orbit') { const r = F.R + 4; p.path(Array.from({ length: 6 }, (_, j) => at(Math.cos(j / 6 * TAU) * r, Math.sin(j / 6 * TAU) * r)), lo, 0.9, true); }
      if (i % 6 === 5) { this.piece(p, cs, s + 48); p = new Poly(); cs = s + 48; }
    }
    if (p.wires.length) this.piece(p, cs, run.b);
  }
  // the crossing's stripes, the burn hoops and the chequered finish
  marks() {
    const T = this.T, C = this.C, at = (F, x, y, z = 0) => V().copy(F.P).addScaledVector(F.r, x).addScaledVector(F.u, y).addScaledVector(F.t, z);
    if (C.id === 'mercury') {
      const F = T.at(7950, newFrame()), p = new Poly(); p.fillK = 0.34; for (let i = -6; i <= 6; i++) p.face([at(F, i * 7 - 1.9, -8.4, -15), at(F, i * 7 + 1.9, -8.4, -15), at(F, i * 7 + 1.9, -8.4, 15), at(F, i * 7 - 1.9, -8.4, 15)], '#ffffff');
      for (const x of [-38, 38]) { p.wire(at(F, x, -8, -18), at(F, x, 16, -18), '#ffffff', 1.4); const c = at(F, x, 19, -18), q = (a, r) => V().copy(c).addScaledVector(F.r, Math.cos(a) * r).addScaledVector(F.u, Math.sin(a) * r); p.face([0, 1, 2, 3].map(i => q(i * PI / 2, 6.4)), ORANGE, { k: 0.16, w: 1.4 }); writeOn(p, 'XING', at(F, x, 18.6, -18.3), F.r, F.u, 1.9, ORANGE, 1.4); }
      this.piece(p, 7930, 7970);
    }
    for (const s of [C.launch, C.finish]) { if (!s) continue; const fin = s === C.finish, F = T.at(s, newFrame()), p = new Poly(), n = 16, P = (i, r, z) => at(F, Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r, z); p.fillK = 0.3;
      for (let i = 0; i < n; i++) for (let k = 0; k < (fin ? 3 : 1); k++) { const r0 = 30 + k * 2.6, r1 = r0 + 2.4, on = (i + k) % 2 === 0; p.face([P(i, r0, 0), P(i + 1, r0, 0), P(i + 1, r1, 0), P(i, r1, 0)], fin ? '#ffffff' : ORANGE, { k: on ? 0.75 : 0.06, w: 0.8 }); }
      for (const m of [1, 2, 3]) p.path(Array.from({ length: n }, (_, i) => P(i, 30 - m * 1.3, -m * 30)), fin ? '#ffffff' : ORANGE, 1.5 - m * 0.25, true);
      writeOn(p, fin ? 'FINISH' : 'ESCAPE BURN', at(F, 0, 25.5, -1), F.r, F.u, 4.2, fin ? '#ffffff' : ORANGE, 2); this.piece(p, s - 110, s + 10); }
  }
  signs() {
    this.marks();
    this.C.signs.forEach(([s, txt], n) => {
      const F = this.T.at(s, newFrame()), h = 4.4, w = textWidth(txt) * h / 6, tube = F.T > 0.5, y = tube ? F.R + 9 : Math.min(24, F.R * 0.6) + 4, c = V().copy(F.P).addScaledVector(F.u, y), p = new Poly(), hw = w / 2 + 3, back = V().copy(F.t);
      const q = (x, yy, z) => V().copy(c).addScaledVector(F.r, x).addScaledVector(F.u, yy).addScaledVector(F.t, z); p.fillK = 0.07;
      p.loft([[q(-hw, -4, 0), q(hw, -4, 0), q(hw, 4, 0), q(-hw, 4, 0)], [q(-hw, -4, 1.2), q(hw, -4, 1.2), q(hw, 4, 1.2), q(-hw, 4, 1.2)]], '#ffffff');
      writeOn(p, txt, q(0, 0, -0.15), F.r, F.u, h, ORANGE, 1.7);
      for (const x of [-hw * 0.7, hw * 0.7]) { p.at().home(); const a = q(x, 4, 0.6), b = q(x, 8, 0.6); p.wire(a, b, '#ffffff', 1); p.wire(q(x - 2.4, 8, 0.6), q(x + 2.4, 8, 0.6), ORANGE, 1.6); }
      this.piece(p, s - 60, s + 10);
    });
  }
  // ---- every frame
  update(dt, cam, s, v) {
    this.t += dt; const C = this.C, CF = this.camFar;
    for (const g of this.chunks) g.visible = g.userData.s1 > s - 130 && g.userData.s0 < s + 1150;
    CF.position.copy(cam.position); CF.quaternion.copy(cam.quaternion); CF.fov = cam.fov; CF.aspect = cam.aspect; CF.updateProjectionMatrix(); this.stars.position.copy(cam.position);
    // the planet behind shrinks a little faster than it should; the one ahead starts as a small bright dot
    if (this.arr) { const a = clamp((s - 1500) / 9000, 0, 1); this.pA.scale.setScalar(lerp(1, 0.35, a)); const d = smooth((s - 3000) / (this.arr - 3400)); this.pB.scale.setScalar(lerp(0.16, 1, d * d)); this.pA.visible = s < 15000; }
    this.pB.rotation.y += dt * 0.004; if (this.arr) this.pA.rotation.y += dt * 0.003; else this.pB.visible = s < 1150 || s > 6500;
    this.sun.ball.rotation.y += dt * 0.03; this.corona();
    const k = this.T.at(Math.max(0, s), this.F).kind; this.hush = lerp(this.hush ?? 1, k === 'cave' ? 0 : k === 'warp' ? 0.25 : 1, 1 - Math.exp(-3 * dt));
    this.far.visible = this.hush > 0.03; U.uFarDim.value = this.hush; this.stars.material.color.setScalar(this.hush);
  }
  corona() { // tongues of light round the edge of the sun
    const L = this.farLines, S = this.sun.position, R = this.sun.R, t = this.t; L.begin();
    const d = V().subVectors(this.camFar.position, S).normalize(), x = V(d.z, 0, -d.x).normalize(), y = V().crossVectors(d, x), c = new THREE.Color('#ffcf80');
    const P = (a, r) => V().copy(S).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r);
    for (let i = 0; i < 96; i++) { const a = i / 96 * TAU, h = 1.05 + 0.1 * Math.abs(Math.sin(i * 2.4 + t * 0.5)) + 0.07 * Math.sin(i * 5.1 - t * 0.8); L.vv(P(a, R * 1.03), P(a + 0.01, R * h), c, 0.5, 1.1); }
    for (let m = 0; m < 5; m++) { const a = m * 1.3 + 0.4, w = 0.1 + 0.03 * m, H = 0.26 + 0.07 * Math.sin(t * 0.6 + m * 2); let pr = null; for (let i = 0; i <= 14; i++) { const u = i / 14, q = P(a + (u - 0.5) * 2 * w, R * (1.01 + H * Math.sin(u * PI))); if (pr) L.vv(pr, q, c, 0.9, 1.5); pr = q; } }
    L.end();
  }
  layers(cam) { return this.far.visible ? [{ scene: this.far, camera: this.camFar }, { scene: this.scene, camera: cam }] : [{ scene: this.scene, camera: cam }]; }
  free() { dispose(this.scene); dispose(this.far); }
}
