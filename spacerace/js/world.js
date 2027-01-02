// Space Race: building what you see along a course: the planets, the sun and
// stars, every kind of highway, the signs, and the shape of each thing on it.
import { THREE, V, U, Poly, Flock, Lines, Glows, MAT, dispose } from './gfx.js';
import { newFrame } from './track.js';
import { laneAt, paletteAt } from './course.js';
import { clamp, lerp, rng, TAU, smooth } from './util.js';
import { writeOn, textWidth } from './font.js';
import { SHAPES, shape, PURPLE, ORANGE, sky, planet, sun, mixc, ramp, fbm } from './shapes.js';
export { PURPLE, ORANGE };
const PI = Math.PI;

const _v = V();
// ------------------------------------------------------------------ the world for one course
export class World {
  constructor(track) {
    const C = this.C = track.C, T = this.T = track; this.scene = new THREE.Scene(); this.far = new THREE.Scene(); this.chunks = []; this.F = newFrame();
    this.camFar = new THREE.PerspectiveCamera(70, 1, 20, 90000);
    this.stars = sky(); this.far.add(this.stars); this.farLines = new Lines(this.far, 420, { far: true });
    // the planets: the one you leave is tucked under the start, the one you're going to waits under the finish
    const F = newFrame(), setP = (q, s) => { T.at(s, F); const g = planet(q.name, q.R); g.position.copy(F.P).addScaledVector(F.u, -q.orbit); this.far.add(g); return g; };
    if (C.id === 'mercury') { this.pA = setP(C.planetA, 0); this.arr = T.zones.find(z => z.key === 'arrive').s; this.pB = setP(C.planetB, this.arr); }
    else { this.pA = planet('venus', C.planetA.R); T.at(2600, F); this.pA.position.copy(F.P).addScaledVector(F.r, -7600).addScaledVector(F.u, -3600).addScaledVector(F.t, 6000); this.far.add(this.pA); this.pB = planet('zoozve', 900); T.at(1500, F); this.pB.position.copy(F.P).addScaledVector(F.t, 760); this.far.add(this.pB); }
    this.sun = sun(C.id === 'mercury' ? 2700 : 900); const sz = T.zones.find(z => z.key === 'sun'); T.at(sz ? sz.s + 1500 : 3000, F); this.sun.position.copy(F.P).addScaledVector(F.r, sz ? 9600 : 30000).addScaledVector(F.u, 1500).addScaledVector(F.t, sz ? 3500 : 0); this.far.add(this.sun);
    T.at(0, F); U.uSun.value.copy(this.sun.position).sub(F.P).normalize();
    this.road(); this.signs(); (C.lanes || []).forEach(q => this.cage(q));
    this.flocks = {}; for (const k in SHAPES) { const m = /^(ast|giant|sat|car|haul|tooth)/.test(k) ? 'calm' : k === 'buoy' ? 'scene' : ''; this.flocks[k] = new Flock(this.scene, shape(k), SHAPES[k][1], m ? { fillMat: MAT[m + 'Fill'], lineMat: MAT[m + 'Line'] } : {}); }
    this.lines = new Lines(this.scene, 3200); this.over = new Lines(this.scene, 160, { over: true }); this.glows = new Glows(this.scene, 260); this.pal = new THREE.Color(); this.t = 0;
  }
  // look: 'scene' sits back, 'half' sits back a little, '' is bright
  piece(poly, s0, s1, look = 'scene') { const g = poly.mesh({ crease: 0.99, ...(look ? { fillMat: MAT[look + 'Fill'], lineMat: MAT[look + 'Line'] } : {}) }); g.userData = { s0, s1 }; g.matrixAutoUpdate = false; this.scene.add(g); this.chunks.push(g); return g; }
  // ---- the road
  // one wall panel: a frame, and a plate set into it (d > 0 sunk, d < 0 raised), all facing the middle of the road
  panel(p, q, mid, c, o) {
    const cen = V(); q.forEach(v => cen.add(v)); cen.multiplyScalar(1 / q.length); const inn = V().subVectors(mid, cen).normalize(), u = o.in ?? 0.16, f = q.map(v => V().copy(v).lerp(cen, u).addScaledVector(inn, -(o.d ?? 0.3)));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; p.into([q[i], q[j], f[j], f[i]], mid, o.rim || c, { k: o.kr ?? 0.2, line: false }); }
    p.into(f, mid, c, { k: o.k, g: o.g, e: o.e, w: 0.5, line: o.line ?? true }); return f;
  }
  // a beam between two points, standing up towards the middle
  beam(p, a, b, mid, w, h, c, o) { const d = V().subVectors(b, a).normalize(), up = V().subVectors(mid, a); up.addScaledVector(d, -up.dot(d)).normalize(); const sd = V().crossVectors(d, up), e = (v, x, y) => V().copy(v).addScaledVector(sd, x).addScaledVector(up, y); p.loft([a, b].map(v => [e(v, -w, 0), e(v, w, 0), e(v, w * 0.7, h), e(v, -w * 0.7, h)]), c, { open0: true, open1: true, w: 0.7, ...o }); }
  road() {
    const T = this.T, C = this.C, F = newFrame(), c = new THREE.Color(), q = (F_, a, r) => V().copy(F_.P).addScaledVector(F_.r, Math.sin(a) * r).addScaledVector(F_.u, -Math.cos(a) * r), R = rng(7);
    const hex = (s, k = 1) => '#' + paletteAt(C, s, c).multiplyScalar(k).getHexString();
    for (const run of T.runs()) {
      const k = run.kind, st = k === 'cave' ? 12 : k === 'warp' ? 24 : 20, a0 = run.a, a1 = Math.min(run.b + 4, T.L - 1);
      if (k === 'open' || k === 'orbit') { this.lane(run, hex); continue; }
      const n = Math.round((a1 - a0) / st), step = (a1 - a0) / n, NS = k === 'pike' ? 16 : k === 'half' ? 15 : k === 'cave' ? 20 : 16, per = k === 'cave' ? 14 : 9;
      const lim = k === 'half' ? 1.75 : PI, ang = j => (k === 'half' ? -lim + 2 * lim * j / (NS - 1) : j / NS * TAU + (k === 'pike' ? PI / 16 : 0));
      const rad = (i, j) => { if (k !== 'cave') return F.R + 0.1; const a = (j % NS) / NS * TAU, x = Math.cos(a) * 1.7, y = Math.sin(a) * 1.7, z = i * 0.34; return F.R * (1.0 + 0.62 * Math.pow(fbm(x + 9, y + 9, z), 1.5) + 0.1 * fbm(x * 4, y * 4 + 5, z * 3)); };
      let prev = null, pm = null, poly = new Poly(), cs = a0; poly.gloss = 0.14;
      for (let i = 0; i <= n; i++) {
        const s = a0 + i * step; T.at(s, F); const mid = V().copy(F.P), Rg = Array.from({ length: NS }, (_, j) => q(F, ang(j), rad(i, j))), col = hex(s), J = k === 'half' ? NS - 1 : NS, deep = mixc(col, '#10243c', 0.5), pale = mixc(col, '#ffffff', 0.45);
        if (prev) { const m = V().addVectors(mid, pm).multiplyScalar(0.5); for (let j = 0; j < J; j++) {
          const j2 = (j + 1) % NS, quad = [prev[j], prev[j2], Rg[j2], Rg[j]];
          if (k === 'pike') {
            const win = Math.floor(i / 5) % 4 === 2 && (j % 4 === 1 || j % 4 === 2), lamp = j % 4 === 3;
            if (win) { if (i % 5 === 1) poly.wire(quad[0], quad[2], deep, 0.6); }
            else if (lamp) { if (i % 2) this.panel(poly, quad, m, '#f2fbff', { k: 0.92, e: 1, in: 0.3, d: 0.1, rim: '#8fa8c0', kr: 0.3 }); else this.panel(poly, quad, m, '#ff9a3c', { k: 0.16, in: 0.34, d: 0.5, rim: '#8fa8c0', kr: 0.3 }); }
            else if (i % 8 === 3 && j % 4 === 1) { const f = this.panel(poly, quad, m, '#101c2c', { k: 0.08, in: 0.14, d: 0.7, rim: pale, kr: 0.22 }); for (let z = 1; z < 6; z++) { const u = z / 6; this.beam(poly, V().copy(f[0]).lerp(f[3], u), V().copy(f[1]).lerp(f[2], u), m, 0.35, 0.5, pale, { k: 0.24, w: 0.4 }); } } // a vent
            else { const v = R(), stripe = i % 8 === 5; this.panel(poly, quad, m, stripe ? (j % 2 ? ORANGE : '#f4ecd8') : v < 0.2 ? pale : v < 0.5 ? deep : col, { k: stripe ? 0.34 : 0.13 + R() * 0.07, in: 0.07 + 0.05 * (v > 0.7), d: v > 0.7 ? -0.35 : 0.3, rim: deep, kr: 0.12 }); if (v > 0.86) { const e = V().copy(quad[0]).lerp(quad[2], 0.5), z = V().subVectors(m, e).normalize(); poly.M = new THREE.Matrix4().compose(e.addScaledVector(z, 0.4), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), z), V(1, 1, 1)); poly.box(1.8, 0.7, 1.8, pale, { k: 0.26, w: 0.6 }); poly.at().home(); } }
          } else if (k === 'half') {
            const floor = j > 3 && j < 10, lane = j === 6 || j === 7;
            if (floor) poly.into(quad, m, lane ? '#6a5a64' : '#54485a', { k: 0.12 + 0.03 * ((i + j) % 2), line: false, g: 0.35 }); else { const v = R(); this.panel(poly, quad, m, j === 3 || j === 10 ? (i % 2 ? '#f0dcb8' : '#d84a30') : v < 0.25 ? '#f6d8a0' : v < 0.5 ? '#c8683c' : col, { k: j === 3 || j === 10 ? 0.34 : 0.17 + R() * 0.07, in: 0.06, d: 0.3, rim: '#8a4a34', kr: 0.16 }); }
          } else if (k === 'cave') {
            const cf = v => { const w = fbm(v.x * 0.05, v.y * 0.05, v.z * 0.05), g = fbm(v.x * 0.16 + 3, v.y * 0.16, v.z * 0.16), d = clamp((v.distanceTo(mid) / F.R - 1) * 2.1, 0, 1); return mixc(ramp(['#7a3a2c', '#c06a40', '#e0a060', '#9c5a6a', '#5a4a72'], w * 1.7 - 0.35), d > 0.5 ? '#2a1a2c' : '#ffd8a0', Math.abs(d - 0.5) * 0.8 + (g - 0.5) * 0.4); };
            const kk = 0.15 + R() * 0.07, d = R() < 0.5; for (const t of d ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) poly.into(t.map(z => quad[z]), m, col, { k: kk, cf, sm: 'facet', w: 0.6, g: 0.04 });
          } else { const glow = (i + j * 3) % 8 === 0; this.panel(poly, quad, m, glow ? (j % 4 ? '#7fe0ff' : '#ffffff') : ramp(['#123a9c', '#1f6ae0', '#26b0e8', '#1c4cc0'], (Math.sin(s * 0.012 + j * PI / 8) + 1) / 2), { k: glow ? 0.9 : 0.15 + 0.06 * ((i + j) % 2), e: glow ? 1 : 0.15, in: glow ? 0.34 : 0.05, d: glow ? 0.1 : 0.25, rim: '#0c2460', kr: 0.16, line: false }); }
        } }
        // the structure: ribs across, rails along
        if (k === 'pike') {
          const big = i % 8 === 0; if (big) { for (let j = 0; j < NS; j++) this.beam(poly, Rg[j], Rg[(j + 1) % NS], mid, 0.9, 1.0, pale, { k: 0.28 }); for (let j = 3; j < NS; j += 4) poly.path([Rg[j], Rg[(j + 1) % NS]], '#ffffff', 2); } else poly.path(Rg, deep, 0.6, true);
          if (prev) for (let j = 0; j < NS; j++) if (j % 4 === 3 || j % 4 === 0) this.beam(poly, prev[j], Rg[j], mid, 0.28, 0.5, col, { k: 0.34, w: 1 });
        }
        if (k === 'half') {
          if (i % 4 === 0) for (let j = 0; j < NS - 1; j++) { if (j > 3 && j < 10) continue; this.beam(poly, Rg[j], Rg[j + 1], mid, 0.5, 0.6, '#f6d8a0', { k: 0.3 }); }
          if (prev) { for (const j of [0, NS - 1]) { this.beam(poly, prev[j], Rg[j], mid, 0.7, 1.3, '#ffe4b0', { k: 0.4, w: 1.2 }); } poly.wire(V().copy(prev[7]).lerp(pm, 0.008), V().copy(Rg[7]).lerp(mid, 0.008), i % 2 ? '#fff4dc' : '#5a4a50', i % 2 ? 2.2 : 0.4); for (const j of [4, 10]) this.beam(poly, prev[j], Rg[j], mid, 0.2, 0.24, ORANGE, { k: 0.8, w: 1.1 }); }
          if (i % 8 === 4) { const t = [Rg[0]]; for (let m = 1; m < 16; m++) t.push(q(F, -lim - (TAU - 2 * lim) * m / 16, F.R + 2)); t.push(Rg[NS - 1]); for (let m = 0; m < t.length - 1; m++) this.beam(poly, t[m], t[m + 1], mid, 0.7, -1, '#f4ecd8', { k: 0.4, w: 1 }); for (const m of [5, 8, 11]) { const e = t[m]; poly.at(e.x, e.y, e.z).ball(0.9, 1, '#fff0c8', { k: 0.95 }).home(); } }
        }
        if (k === 'warp') { if (i % 3 === 0) for (let j = 0; j < NS; j++) this.beam(poly, Rg[j], Rg[(j + 1) % NS], mid, 0.35, 0.5, '#bfe8ff', { k: 0.9, w: 1.5 }); if (prev) for (let m = 0; m < 4; m++) { const A = s * 0.011 + m * PI / 2, B = (s - step) * 0.011 + m * PI / 2; this.beam(poly, q(T.at(s - step, this.F), B, F.R - 0.3), q(T.at(s, F), A, F.R - 0.3), mid, 0.3, 0.3, m % 2 ? '#ffffff' : '#5ad0ff', { k: 0.95, w: 1.6 }); } }
        if (k === 'cave') {
          if (R() < 0.3) { const j = Math.floor(R() * NS), base = Rg[j], inn = V().copy(F.P).sub(base).normalize(), sd = V().crossVectors(inn, F.t); for (let m = 0; m < 4; m++) { const h = 1.4 + R() * 2.6, o = (m - 1.5) * 1.0, r0 = 0.34 + R() * 0.22, lean = V().copy(inn).addScaledVector(sd, o * 0.34).normalize(), ring = (z, r) => Array.from({ length: 6 }, (_, e) => base.clone().addScaledVector(sd, o + Math.cos(e / 6 * TAU) * r).addScaledVector(F.t, Math.sin(e / 6 * TAU) * r + (m % 2)).addScaledVector(lean, z)); poly.loft([ring(-0.6, r0 * 0.8), ring(h * 0.7, r0), ring(h, 0.02)], m % 2 ? PURPLE : '#c890ff', { k: 0.5, e: 0.35, g: 0.9, w: 0.8 }); } }
          if (i && i % 16 === 0) { const a = R() * TAU, e = q(F, a, F.R * 1.02); poly.at(e.x, e.y, e.z).ball(0.8, 2, '#ffd890', { k: 0.95, w: 0.6 }).home(); } // a lamp on the rock
        }
        prev = Rg; pm = mid;
        if (i && (i % per === 0 || i === n)) { this.piece(poly, cs, s); poly = new Poly(); poly.gloss = 0.14; cs = s; }
      }
      this.mouth(a0, 1, k, hex(a0)); this.mouth(a1, -1, k, hex(a1));
    }
  }
  // the doorway at each end of a highway
  mouth(s, dir, k, col) {
    const T = this.T, F = T.at(s, newFrame()), p = new Poly(), P = (a, r, z) => V().copy(F.P).addScaledVector(F.r, Math.sin(a) * r).addScaledVector(F.u, -Math.cos(a) * r).addScaledVector(F.t, z * dir); p.gloss = 0.25;
    if (k === 'cave') { // a mountain of a rock with a hole through it
      const R = rng(s), n = 30, big = F.R - 18, prof = [[F.R * 1.05 - big, 2], [24, -10], [31, -17], [40, -19], [52, -16], [66, -8], [80, 6], [94, 26], [106, 56], [114, 92], [116, 130]], rings = prof.map(([r, z], m) => Array.from({ length: n }, (_, j) => { const a = j / n * TAU, w = fbm(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2 + 5, m * 0.5 + s), f = fbm(Math.cos(a) * 7, Math.sin(a) * 7 + 4, m * 1.3); return P(a, big + r * (m ? 0.78 + w * 0.42 + f * 0.14 : 1.12), z + (m ? (w - 0.5) * 26 + (f - 0.5) * 9 : 0)); })), mid = P(0, 0, 90);
      const cf = v => { const w = fbm(v.x * 0.03, v.y * 0.03, v.z * 0.03), g = fbm(v.x * 0.11, v.y * 0.11, v.z * 0.11); return mixc(ramp(['#5a2c24', '#a85a3c', '#d89458', '#8a5664'], w * 1.8 - 0.4), g > 0.5 ? '#f4d0a0' : '#2c1c28', Math.abs(g - 0.5) * 1.3); };
      for (let m = 0; m < prof.length - 1; m++) for (let j = 0; j < n; j++) { const j2 = (j + 1) % n, a = rings[m][j], b = rings[m][j2], c = rings[m + 1][j2], d = rings[m + 1][j], o = { k: 0.24 + R() * 0.06, cf, sm: true, g: 0.04, w: 0.8 }; p.out([a, b, c], mid, '#f0b080', o); p.out([a, c, d], mid, '#f0b080', o); }
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, c = P(a, F.R + 2.2, -6); p.at(c.x, c.y, c.z).ball(1, 2, '#ffd890', { k: 0.95, w: 0.6 }).home(); }
    } else { // a funnel of hoops, then a great machined collar with lamps
      const half = k === 'half', n = half ? 25 : 32, lim = half ? 1.75 : PI, an = j => (half ? -lim + 2 * lim * j / (n - 1) : j / n * TAU), arc = (r, z) => Array.from({ length: n }, (_, j) => P(an(j), r, z)), cl = !half, deep = mixc(col, '#10243c', 0.5), mid = P(0, 0, 4);
      const rings = [[F.R + 0.2, 0], [F.R + 1.2, -1.6], [F.R + 3.4, -1.6], [F.R + 4.2, 0], [F.R + 4.2, 3], [F.R + 3.4, 3.6], [F.R + 3.4, 8], [F.R + 0.2, 8]].map(([r, z]) => arc(r, z)), tone = ['#f4ecd8', col, deep, col, '#f4ecd8', deep, deep];
      for (let m = 0; m < 7; m++) for (let j = 0; j < n - (cl ? 0 : 1); j++) { const i = (j + 1) % n, cen = V().addVectors(rings[0][j], rings[6][j]).multiplyScalar(0.5); p.out([rings[m][j], rings[m][i], rings[m + 1][i], rings[m + 1][j]], cen, tone[m], { k: 0.34, sm: true, w: 0.9 }); }
      for (let j = 0; j < n; j += 2) { const a = an(j), c = P(a, F.R + 2.3, -1.9); p.M = new THREE.Matrix4().makeBasis(P(a + PI / 2, 1, 0).sub(F.P), P(a, 1, 0).sub(F.P), F.t.clone()).setPosition(c); p.box(1.5, 1.1, 0.7, j % 4 ? '#8fa0b4' : '#fff0c8', { k: j % 4 ? 0.3 : 0.95, w: 0.6 }); p.home(); }
      if (dir > 0) for (let m = 1; m <= 6; m++) { const sm = s - m * 48; if (sm < 0) break; const G = T.at(sm, this.F), r = G.R + 2, h = Array.from({ length: n }, (_, j) => { const a = an(j); return V().copy(G.P).addScaledVector(G.r, Math.sin(a) * r).addScaledVector(G.u, -Math.cos(a) * r); }), gm = V().copy(G.P); for (let j = 0; j < n - (cl ? 0 : 1); j++) this.beam(p, h[j], h[(j + 1) % n], gm, 0.8, 0.7, m % 2 ? ORANGE : col, { k: j % 4 === 0 ? 0.95 : 0.4, w: 1.1 }); }
    }
    this.piece(p, s - 300, s + 20, 'half');
  }
  // open space: lit rails either side to steer by, a marker light on a float, and a wide hoop now and then
  lane(run, hex) {
    const T = this.T, F = newFrame(), at = (x, y) => V().copy(F.P).addScaledVector(F.r, x).addScaledVector(F.u, y), E = this.buoys || (this.buoys = []);
    let p = new Poly(), cs = run.a, i = 0; p.gloss = 0.3;
    for (let s = run.a; s < run.b; s += 48, i++) {
      const c = hex(s), lo = hex(s, 0.6); T.at(s, F); const w = Math.min(20, F.R * 0.5), y = -Math.min(13, F.R * 0.36), up = V().copy(F.P).addScaledVector(F.u, 400), A = [at(-w, y), at(w, y)], m0 = at(0, y); T.at(s + 20, F); const B = [at(-w, y), at(w, y)], m1 = at(0, y);
      for (const k of [0, 1]) this.beam(p, A[k], B[k], up, 0.34, 0.3, c, { k: 0.62, w: 1.1, open0: false, open1: false });
      if (i % 2 === 0) p.wire(m0, m1, lo, 0.9); T.at(s + 34, F); E.push({ s: s + 34, x: -w, y }, { s: s + 34, x: w, y });
      if (i % 10 === 5 && run.kind !== 'orbit') { const r = F.R + 4, h = Array.from({ length: 12 }, (_, j) => at(Math.cos(j / 12 * TAU) * r, Math.sin(j / 12 * TAU) * r)), gm = V().copy(F.P); for (let j = 0; j < 12; j++) { this.beam(p, h[j], h[(j + 1) % 12], gm, 0.8, 0.8, j % 3 ? c : '#f4ecd8', { k: 0.32, w: 0.9 }); if (j % 3 === 0) { const e = h[j]; p.at(e.x, e.y, e.z).ball(1.3, 2, '#fff0c8', { k: 0.95, w: 0.6 }).home(); } } }
      if (i % 6 === 5) { this.piece(p, cs, s + 48); p = new Poly(); p.gloss = 0.3; cs = s + 48; }
    }
    if (p.faces.length) this.piece(p, cs, run.b);
  }
  // a lane: a cage of hoops and rails, half plated so you can see what's in it, with a lit collar and its name over the mouth
  cage(q) {
    const T = this.T, F = newFrame(), N = 12, col = q.k === 'fast' ? ORANGE : PURPLE, soft = q.k === 'fast' ? '#ffd8a0' : '#dcb8ff', n = Math.round((q.b - q.a) / 17), st = (q.b - q.a) / n; let p = new Poly(), prev = null, pm = null, cs = q.a; p.gloss = 0.3;
    const ring = (s, r) => { T.at(s, F); const [x, y] = laneAt(q, s), at = (a, d, z = 0) => V().copy(F.P).addScaledVector(F.r, x + Math.sin(a) * d).addScaledVector(F.u, y - Math.cos(a) * d).addScaledVector(F.t, z); return { m: at(0, 0), at, v: Array.from({ length: N }, (_, j) => at((j + 0.5) / N * TAU, r)) }; };
    for (let i = 0; i <= n; i++) {
      const s = q.a + i * st, g = ring(s, q.R + 0.4), big = i % 4 === 0; for (let j = 0; j < N; j++) this.beam(p, g.v[j], g.v[(j + 1) % N], g.m, big ? 0.5 : 0.25, big ? 0.6 : 0.3, big ? '#f4ecd8' : col, { k: big ? 0.36 : 0.6, w: big ? 1.1 : 0.8 });
      if (prev) for (let j = 0; j < N; j++) { if (j % 3 === 0) this.beam(p, prev[j], g.v[j], g.m, 0.26, 0.36, col, { k: 0.8, w: 1.2 }); if (j % 3 === 1 && (i + j) % 3 !== 0) this.panel(p, [prev[j], prev[(j + 1) % N], g.v[(j + 1) % N], g.v[j]], V().addVectors(g.m, pm).multiplyScalar(0.5), soft, { k: 0.15, in: 0.1, d: 0.25, rim: col, kr: 0.3 }); }
      prev = g.v; pm = g.m; if (i && (i % 9 === 0 || i === n)) { this.piece(p, cs, s, 'cage'); p = new Poly(); p.gloss = 0.3; cs = s; }
    }
    p = new Poly(); p.gloss = 0.3; const g = ring(q.a, q.R), M = 24, P = (j, r, z) => g.at(j / M * TAU, r, z); for (let j = 0; j < M; j++) p.loft([[P(j, q.R, 0), P(j + 1, q.R, 0), P(j + 1, q.R + 2.6, -1.6), P(j, q.R + 2.6, -1.6)], [P(j, q.R, 2.4), P(j + 1, q.R, 2.4), P(j + 1, q.R + 2.6, 2.4), P(j, q.R + 2.6, 2.4)]], j % 2 ? col : '#f4ecd8', { k: j % 2 ? 0.85 : 0.4, w: 0.9 });
    for (const m of [1, 2, 3, 4]) { const h = ring(Math.max(0, q.a - m * 34), q.R + m * 1.6); p.path(h.v, m % 2 ? col : soft, 2 - m * 0.3, true); }
    writeOn(p, q.k === 'fast' ? 'EXPRESS' : 'ROCKS', g.at(PI, q.R + 7, -1), F.r, F.u, 5, col, 2.4); this.piece(p, q.a - 150, q.a + 10, '');
  }
  // the crossing's stripes, the burn hoops and the chequered finish
  marks() {
    const T = this.T, C = this.C, at = (F, x, y, z = 0) => V().copy(F.P).addScaledVector(F.r, x).addScaledVector(F.u, y).addScaledVector(F.t, z);
    if (C.id === 'mercury') {
      const F = T.at(7950, newFrame()), p = new Poly(); p.fillK = 0.34; for (let i = -6; i <= 6; i++) p.loft([[at(F, i * 7 - 1.9, -8.4, -15), at(F, i * 7 + 1.9, -8.4, -15), at(F, i * 7 + 1.9, -9, -15), at(F, i * 7 - 1.9, -9, -15)], [at(F, i * 7 - 1.9, -8.4, 15), at(F, i * 7 + 1.9, -8.4, 15), at(F, i * 7 + 1.9, -9, 15), at(F, i * 7 - 1.9, -9, 15)]], '#ffffff', { k: 0.5 }); p.loft([[at(F, -49, -9, -17), at(F, 49, -9, -17), at(F, 49, -9.8, -17), at(F, -49, -9.8, -17)], [at(F, -49, -9, 17), at(F, 49, -9, 17), at(F, 49, -9.8, 17), at(F, -49, -9.8, 17)]], '#3f8c94', { k: 0.16 });
      for (const x of [-38, 38]) { p.loft([-8, 14].map(y => [at(F, x - 0.4, y, -18.4), at(F, x + 0.4, y, -18.4), at(F, x + 0.4, y, -17.6), at(F, x - 0.4, y, -17.6)]), '#dfe8f4', { k: 0.4, w: 0.9 }); const c = at(F, x, 19, -18), q = (a, r) => V().copy(c).addScaledVector(F.r, Math.cos(a) * r).addScaledVector(F.u, Math.sin(a) * r); p.face([0, 1, 2, 3].map(i => q(i * PI / 2, 6.4)), '#ffc030', { k: 0.5, w: 1.4 }); writeOn(p, 'XING', at(F, x, 18.6, -18.3), F.r, F.u, 1.9, '#20242c', 1.8); }
      this.piece(p, 7930, 7970, '');
    }
    for (const s of [C.launch, C.finish]) { if (!s) continue; const fin = s === C.finish, F = T.at(s, newFrame()), p = new Poly(), n = 32, P = (i, r, z) => at(F, Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r, z); p.fillK = 0.3;
      for (let i = 0; i < n; i++) for (let k = 0; k < (fin ? 3 : 1); k++) { const r0 = 30 + k * 2.6, r1 = r0 + 2.4, on = (i + k) % 2 === 0; p.loft([[P(i, r0, 0), P(i + 1, r0, 0), P(i + 1, r1, 0), P(i, r1, 0)], [P(i, r0, 2.4), P(i + 1, r0, 2.4), P(i + 1, r1, 2.4), P(i, r1, 2.4)]], fin ? (on ? '#ffffff' : '#20242c') : on ? ORANGE : '#f4ecd8', { k: on ? 0.75 : fin ? 0.06 : 0.4, w: 0.8 }); }
      for (const m of [1, 2, 3]) p.path(Array.from({ length: n }, (_, i) => P(i, 30 - m * 1.3, -m * 30)), fin ? '#ffffff' : ORANGE, 1.5 - m * 0.25, true);
      writeOn(p, fin ? 'FINISH' : 'ESCAPE BURN', at(F, 0, 25.5, -1), F.r, F.u, 4.2, fin ? '#ffffff' : ORANGE, 2); this.piece(p, s - 110, s + 10, ''); }
  }
  signs() {
    this.marks();
    this.C.signs.forEach(([s, txt], n) => {
      const F = this.T.at(s, newFrame()), h = 4.4, w = textWidth(txt) * h / 6, tube = F.T > 0.5, y = tube ? F.R + 9 : Math.min(24, F.R * 0.6) + 4, c = V().copy(F.P).addScaledVector(F.u, y), p = new Poly(), hw = w / 2 + 3, back = V().copy(F.t);
      const q = (x, yy, z) => V().copy(c).addScaledVector(F.r, x).addScaledVector(F.u, yy).addScaledVector(F.t, z); p.gloss = 0.3;
      const slab = (x0, x1, y0, y1, z0, z1, col, o) => p.loft([[q(x0, y0, z0), q(x1, y0, z0), q(x1, y1, z0), q(x0, y1, z0)], [q(x0, y0, z1), q(x1, y0, z1), q(x1, y1, z1), q(x0, y1, z1)]], col, o);
      slab(-hw, hw, -4, 4, 0, 1, '#14705c', { k: 0.34 }); slab(-hw - 0.5, hw + 0.5, 4, 4.7, -0.3, 1.3, '#f4ecd8', { k: 0.5, w: 0.8 }); slab(-hw - 0.5, hw + 0.5, -4.7, -4, -0.3, 1.3, '#f4ecd8', { k: 0.5, w: 0.8 }); for (const x of [-1, 1]) slab(x * hw - 0.5, x * hw + 0.5, -4.7, 4.7, -0.3, 1.3, '#f4ecd8', { k: 0.5, w: 0.8 });
      p.path([q(-hw + 1.2, -3, -0.1), q(hw - 1.2, -3, -0.1), q(hw - 1.2, 3, -0.1), q(-hw + 1.2, 3, -0.1)], '#dff8ec', 0.9, true); writeOn(p, txt, q(0, 0, -0.2), F.r, F.u, h, '#ffb45a', 1.9);
      for (let x = -hw + 4; x < hw - 2; x += 8) { slab(x - 0.2, x + 0.2, 4.6, 6.4, -0.2, 0.2, '#8fa0b4', { k: 0.3, w: 0.5 }); slab(x - 1.4, x + 1.4, 6, 6.6, -2, -0.2, '#fff0c8', { k: 0.95, w: 0.7 }); } for (const x of [-hw * 0.7, hw * 0.7]) { slab(x - 0.6, x + 0.6, -5, 9, 1.3, 2.4, '#8fa0b4', { k: 0.3, w: 0.8 }); slab(x - 2.4, x + 2.4, 9, 10, 0.6, 3, ORANGE, { k: 0.8 }); }
      this.piece(p, s - 60, s + 10, 'half');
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
    this.far.visible = this.hush > 0.03; { const show = k === 'orbit' ? (this.arr && s > this.arr - 400 ? 0.34 : 0.8) : k === 'half' ? 0.55 : 0.42; this.bow = lerp(this.bow ?? show, show, 1 - Math.exp(-1.2 * dt)); } // planets and the sun are for looking at where there's little to dodge; elsewhere they step back
    U.uFarDim.value = this.hush * this.bow; this.stars.dim(this.hush * lerp(0.62, 0.9, this.bow)); this.mood(dt, s, k);
  }
  // the light of each stretch: what the sun, the shade and the distance are coloured
  mood(dt, s, k) {
    const c = paletteAt(this.C, s + 120, this.pal), in_ = k === 'cave' ? 1 : k === 'pike' ? 0.7 : k === 'warp' ? 0.85 : k === 'half' ? 0.12 : 0, e = 1 - Math.exp(-2.5 * dt), T = clamp(this.F.T, 0, 1), half = k === 'half'; this.inn = lerp(this.inn ?? in_, in_, e); const n = this.inn, near = this.C.id === 'mercury' ? clamp(1 - Math.abs(s - 10200) / 2600, 0, 1) : 0;
    _v.set(1.0 + near * 0.1, 0.93 - near * 0.03, 0.82 - near * 0.2).multiplyScalar(1 - 0.5 * n); U.uKeyC.value.copy(_v);
    U.uFillC.value.set(0.2, 0.31, 0.5).multiplyScalar(1 - 0.35 * n); U.uAmbC.value.set(lerp(0.3, 0.3 + c.r * 0.42, 0.3 + 0.7 * n), lerp(0.33, 0.3 + c.g * 0.42, 0.3 + 0.7 * n), lerp(0.42, 0.3 + c.b * 0.42, 0.3 + 0.7 * n));
    { const y = c.r * 0.3 + c.g * 0.59 + c.b * 0.11, k2 = 0.5; U.uTone.value.set(lerp(1, c.r / y, k2), lerp(1, c.g / y, k2), lerp(1, c.b / y, k2)); U.uQuiet.value.set(0.82, lerp(0.62, k === 'cave' ? 0.78 : 0.56, n) * (1 - 0.3 * (this.night || 0))); } // one colour for the scenery
    U.uHaze.value.set(c.r, c.g, c.b).multiplyScalar(half ? 0.16 : 0.2 * T); U.uBand.value.set((-s * 0.021) % 1, lerp(U.uBand.value.y, k === 'cave' ? 0.12 : T > 0.5 ? 1 : 0, e));
  }
  corona() { // tongues of light round the edge of the sun
    const L = this.farLines, S = this.sun.position, R = this.sun.R, t = this.t; L.begin();
    const d = V().subVectors(this.camFar.position, S).normalize(), x = V(d.z, 0, -d.x).normalize(), y = V().crossVectors(d, x), c = new THREE.Color('#8a6a48');
    const P = (a, r) => V().copy(S).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r);
    for (let i = 0; i < 96; i++) { const a = i / 96 * TAU, h = 1.05 + 0.1 * Math.abs(Math.sin(i * 2.4 + t * 0.5)) + 0.07 * Math.sin(i * 5.1 - t * 0.8); L.vv(P(a, R * 1.03), P(a + 0.01, R * h), c, 0.5, 1.1); }
    for (let m = 0; m < 5; m++) { const a = m * 1.3 + 0.4, w = 0.1 + 0.03 * m, H = 0.26 + 0.07 * Math.sin(t * 0.6 + m * 2); let pr = null; for (let i = 0; i <= 14; i++) { const u = i / 14, q = P(a + (u - 0.5) * 2 * w, R * (1.01 + H * Math.sin(u * PI))); if (pr) L.vv(pr, q, c, 0.9, 1.5); pr = q; } }
    L.end();
  }
  layers(cam) { return this.far.visible ? [{ scene: this.far, camera: this.camFar }, { scene: this.scene, camera: cam }] : [{ scene: this.scene, camera: cam }]; }
  free() { dispose(this.scene); dispose(this.far); }
}
