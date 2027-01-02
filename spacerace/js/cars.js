// Space Race: the cars. White, floating, wheels folded flat underneath, drawn
// as vector solids. Every upgrade is a part you can see. Local axes: +z is
// the nose, +y up, +x the driver's left.
import { THREE, Poly, V, U, MAT } from './gfx.js';
import { TAU } from './util.js';
import { PARTS } from './names.js';
import { writeOn } from './font.js';
import { alien, mixc } from './shapes.js';

const W = '#eef3ff', W2 = '#c4cede', DARK = '#76839a', ORANGE = '#ff9a3c';
// how each car drives. The differences are small on purpose, so races stay close.
export const SPECS = {
  minnow: { acc: 64, top: 207.5, grip: 1.1, mass: 0.84, boost: 64, L: 3.9, w: 2.1, h: 1.56 },
  dart: { acc: 57, top: 210, grip: 1.0, mass: 1.0, boost: 66, L: 5.0, w: 2.35, h: 1.55 },
  moose: { acc: 51, top: 212.5, grip: 0.92, mass: 1.22, boost: 68, L: 5.7, w: 2.6, h: 1.8 },
};
export const PART_KEYS = Object.keys(PARTS);
export const COST = [900, 2000, 3800];
export const stock = () => ({ engine: 0, thrust: 0, tires: 0, blast: 0, rack: 0, bumper: 0 });
export const fresh = () => ({ tire: 0, oil: 0, dents: 0, glass: 0, plugs: 0 }); // wear: 0 good, 1 needs seeing to
export const TUBES = [2, 3, 4, 6];
// the numbers a race uses, from the car, its parts and its state of repair
export function tune(id, lv = stock(), wear = fresh()) {
  const S = SPECS[id], bad = k => Math.max(0, (wear[k] || 0) - 0.5) * 2; // nothing is felt until it's half worn
  return {
    id, mass: S.mass * (1 + lv.bumper * 0.07), acc: S.acc * (1 + lv.engine * 0.07) * (1 - bad('oil') * 0.14), top: S.top + lv.thrust * 2.6 - bad('dents') * 4,
    grip: S.grip * (1 + lv.tires * 0.08) * (1 - bad('tire') * 0.1), pull: bad('tire') * 0.16, boost: S.boost + lv.thrust * 4, burst: 1.3 * (1 + lv.thrust * 0.1) * (1 - bad('plugs') * 0.25), // how long one tap of boost lasts
    rof: 0.105 - lv.blast * 0.008, power: [0.6, 0.6, 0.8, 1.05][lv.blast], lock: 0.85 - lv.rack * 0.1, tubes: TUBES[lv.rack], shove: 1 + lv.bumper * 0.16, steady: 1 - lv.bumper * 0.13, L: S.L, w: S.w,
  };
}

// ------------------------------------------------------------------ body shop
// A body is a handful of slices (floor, sill and deck half-widths and heights,
// and how much the deck is crowned), smoothed into a curved skin. `on(z, v)`
// finds a spot on that skin, so panel gaps, stripes and trim follow the metal.
// v runs 0 (middle of the floor) up the side (1-8) to 11 (middle of the deck).
const PAINT = { k: 0.44, g: 0.6, sm: true, w: 1 }, GAP = '#a9c8f4', CHROME = { k: 0.4, g: 1, w: 0.6 }, LAMPW = '#fff6e0', GLASSY = '#2a4c70', TRIM = '#2a3342';
const both = f => { f(1); f(-1); }, PI2 = Math.PI / 2, cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function skin(keys) { // keys: [z, a, b, c, y0, y1, y2, crown]
  const n = keys.length, zs = keys.map(k => k[0]);
  const at = z => { let i = 0; while (i < n - 2 && zs[i + 1] < z) i++; const t = Math.min(1, Math.max(0, (z - zs[i]) / (zs[i + 1] - zs[i]))), K = j => keys[Math.min(n - 1, Math.max(0, j))]; return [1, 2, 3, 4, 5, 6, 7].map(c => cr(K(i - 1)[c], K(i)[c], K(i + 1)[c], K(i + 2)[c], t)); };
  const half = z => { const [a, b, c, y0, y1, y2, h] = at(z), m = (p, q, r, t) => p * (1 - t) * (1 - t) + 2 * q * t * (1 - t) + r * t * t, sh = Math.min(0.09, (y2 - y1) * 0.35); // half a slice: 12 corners
    return [[0, y0], [a * 0.92, y0], [a, y0 + 0.05], [m(a, b * 1.005, b, 0.5), m(y0 + 0.05, (y0 + y1) * 0.5, y1, 0.5)], [b, y1], [m(b, b, c + sh * 0.5, 0.45), m(y1, (y1 + y2) * 0.5, y2 - sh, 0.45)], [m(b, b, c + sh * 0.5, 0.8), m(y1, (y1 + y2) * 0.5, y2 - sh, 0.8)], [c + sh * 0.4, y2 - sh], [c - sh * 0.5, y2], [c * 0.66, y2 + h * 0.55], [c * 0.33, y2 + h * 0.88], [0, y2 + h]]; };
  const on = (z, v, s = 1, off = 0.012) => { const H = half(z), i = Math.min(10, Math.floor(v)), t = v - i, x = H[i][0] + (H[i + 1][0] - H[i][0]) * t, y = H[i][1] + (H[i + 1][1] - H[i][1]) * t, dx = H[i + 1][1] - H[i][1], dy = -(H[i + 1][0] - H[i][0]), l = Math.hypot(dx, dy) || 1; return V((x + dx / l * off) * s, y + dy / l * off, z); };
  const vAt = (z, y) => { const H = half(z); for (let i = 1; i < 8; i++) if (H[i + 1][1] >= y) return i + Math.max(0, (y - H[i][1]) / (H[i + 1][1] - H[i][1] || 1)); return 8; };
  return { z0: zs[0], z1: zs[n - 1], half, on, vAt, side: (z, y, s, off) => on(z, vAt(z, y), s, off),
    build(p, M, paint) { const rings = [], seq = zs.slice(); for (let i = 0; i <= M; i++) { const u = i / M, z = zs[0] + (zs[n - 1] - zs[0]) * u; if (seq.every(q => Math.abs(q - z) > 0.05)) seq.push(z); } seq.sort((a, b) => a - b); for (const z of seq) { const H = half(z); rings.push([...H.map(([x, y]) => V(x, y, z)), ...H.slice(1, 11).reverse().map(([x, y]) => V(-x, y, z))]); } p.loft(rings, W, { ...PAINT, per: (i, j) => { const r = j < 11 ? j : 21 - j; return { ...paint(r, seq[i]) }; } }); } };
}
const gap = (p, S, pts, c = GAP, w = 0.7) => both(s => p.path(pts.map(([z, v]) => S.on(z, v, s)), c, w));
// the lit lines that draw the car: nose and tail, shoulder, waist and sill (the paint between them stays quiet)
function contour(p, S, sh = 7.5, wa = 4, n = 22) { const L = (v, w, a = S.z0, b = S.z1) => both(s => p.path(along(S, a, b, v, v, n).map(([z, u]) => S.on(z, u, s, 0.016)), W, w)); L(sh, 1.15); L(wa, 0.7); L(1.6, 0.7); for (const [z, w] of [[S.z0, 1.1], [S.z1, 1.1], [S.z0 + 0.16, 0.5], [S.z1 - 0.14, 0.5]]) both(s => p.path(Array.from({ length: 19 }, (_, i) => S.on(z, 1.6 + i / 18 * 9.4, s, 0.016)), W, w)); }
const along = (S, z0, z1, v0, v1 = v0, n = 9) => Array.from({ length: n }, (_, i) => [z0 + (z1 - z0) * i / (n - 1), v0 + (v1 - v0) * i / (n - 1)]);
// a stripe laid on the skin between two heights
function patch(p, S, z0, z1, v0, v1, c, o = {}, n = 12) { const q = z => Math.min(z1, z); both(s => { for (let i = 0; i < n; i++) { const a = z0 + (z1 - z0) * i / n, b = q(z0 + (z1 - z0) * (i + 1) / n); p.face([S.on(a, v0, s, o.off), S.on(b, v0, s, o.off), S.on(b, v1, s, o.off), S.on(a, v1, s, o.off)], c, { k: 0.44, g: 0.6, line: false, e: c === TRIM ? 0 : 0.7, ...o }); } }); }
// the empty arch where a wheel would be, if it hadn't folded flat
function well(p, S, z, y, r, lip, o = {}) { both(s => { const N = 14, q = (R, off) => Array.from({ length: N + 1 }, (_, i) => { const a = i / N * Math.PI; return S.side(z + Math.cos(a) * R, Math.max(0.03, y + Math.sin(a) * R * (o.sq || 1)), s, off); }), a = q(r, 0.014), b = q(r * (o.fat || 1.14), 0.03); for (let i = 0; i < N; i++) { p.face([V(a[i].x, 0.03, a[i].z), V(a[i + 1].x, 0.03, a[i + 1].z), a[i + 1], a[i]], '#0c121c', { k: 0.03, line: false, g: 0 }); p.face([a[i], a[i + 1], b[i + 1], b[i]], lip, { k: o.k ?? 0.3, line: false, g: 0.3 }); } p.path(b, lip, 0.8); }); }
// the glasshouse: outlines stacked upward (back pair, sides, wraparound windshield), pillars, and a crowned roof
function cabin(p, rings, o) {
  const col = (R, t) => R.map((v, i) => v), half = R => { const [y, zb, xb, zs, xs, zf, xf] = R, B = o.bulge ?? 0.1, side = t => { const u = t; return [xb + (xs - xb) * Math.pow(u, 0.7), zb + (zs - zb) * u]; }, out = [[0, zb - B * 0.6, 'g'], [xb * 0.5, zb - B * 0.45, 'g'], [xb * 0.9, zb, 'p']]; let t = o.cp; out.push([...side(t), 'g']); for (const [a, b] of o.pillars) out.push([...side(a), 'p'], [...side(b), 'g']); out.push([...side(0.955), 'p'], [...side(1), 'g'], [xs + (xf - xs) * 0.42 + 0.03, zs + (zf - zs) * 0.62, 'g'], [xf, zf, 'g'], [xf * 0.55, zf + B * 0.72, 'g'], [0, zf + B, 'g']); return { y, out }; };
  const mixR = (A, B, u) => A.map((v, i) => v + (B[i] - v) * u), lev = [], n = rings.length; for (let i = 0; i < n - 2; i++) for (let k = 0; k < (n > 3 ? 2 : 3); k++) lev.push([mixR(rings[i], rings[i + 1], k / (n > 3 ? 2 : 3)), 'g']); lev.splice(1, 0, [mixR(rings[0], rings[1], 0.07), 'g']); lev[0][1] = 't'; const T = rings[n - 2], U = rings[n - 1]; lev.push([mixR(rings[n - 3], T, 0.93), 'b'], [T, 'b'], [mixR(T, U, 0.55), 'b'], [U, 'b']);
  const H = lev.map(([R, kind]) => ({ ...half(R), kind })), last = H[H.length - 1], cz = last.out.reduce((a, q) => a + q[1], 0) / last.out.length; for (const [f, h] of [[0.72, 0.035], [0.4, 0.06], [0.02, 0.07]]) H.push({ y: last.y + h, kind: 'b', out: last.out.map(([x, z, k]) => [x * f, cz + (z - cz) * f, k]) });
  const mid = V(0, rings[0][0], cz);
  const at = (h, j, s) => V(H[h].out[j][0] * s, H[h].y, H[h].out[j][1]), eave = H.length - 6, N = H[0].out.length; both(s => { const row = h => Array.from({ length: N }, (_, j) => at(h, j, s)); p.path(row(1), W, 0.9); p.path(row(eave), W, 1.1); for (let j = 0; j < N - 1; j++) if (H[0].out[j][2] === 'p') for (const q of [j, j + 1]) p.path(Array.from({ length: eave }, (_, h) => at(h + 1, q, s)), W, 0.75); }); // waistline, eaves and pillars, lit
  for (let i = 0; i < H.length - 1; i++) { const A = H[i], B = H[i + 1]; for (let j = 0; j < A.out.length - 1; j++) both(s => { const a = A.out[j], b = A.out[j + 1], c = B.out[j + 1], d = B.out[j], glass = A.kind === 'g' && a[2] === 'g', trim = A.kind === 't', pts = [[a, A.y], [b, A.y], [c, B.y], [d, B.y]].map(([q, y]) => V(q[0] * s, y, q[1])).filter((v, k, arr) => arr.findIndex(z => z.distanceToSquared(v) < 1e-6) === k); if (pts.length > 2) p.out(pts, mid, glass ? '#8fb8dc' : trim ? TRIM : A.kind === 'g' && o.pc ? o.pc : W, glass ? { fill: GLASSY, k: 1, g: 1, sm: true, w: 0.9 } : trim ? { k: 0.1, line: false } : { ...PAINT, ...(o.roof && i >= H.length - 5 ? o.roof : {}) }); }); }
}
const lathe = (p, x, y, z, rx, prof, n, c, o) => { p.at(x, y, z, rx).lathe(prof, n, c, { sm: true, ...o }); p.home(); };
// a round lamp: chrome bezel, reflector, bright lens with a cross of ribs
function roundLamp(p, x, y, z, r, tilt = 0, c = LAMPW) { lathe(p, x, y, z, tilt, [[-0.1, r * 1.12], [0.03, r * 1.2], [0.06, r * 1.1], [0.05, r * 0.98]], 18, W, { ...CHROME, open0: true, open1: true }); lathe(p, x, y, z, tilt, [[0.02, r * 0.99], [0.065, r * 0.7], [0.085, 0.01]], 18, c, { k: 0.9, w: 0.5 }); p.at(x, y, z, tilt).wire([-r * 0.9, 0, 0.09], [r * 0.9, 0, 0.09], '#b8c8dc', 0.5).wire([0, -r * 0.9, 0.09], [0, r * 0.9, 0.09], '#b8c8dc', 0.5).home(); }
// a square lamp in a chrome frame, its lens in cells
function boxLamp(p, x, y, z, w, h, ry, c, o = {}) { const sg = o.back ? -1 : 1, rx = o.rx || 0; p.at(x, y, z, rx, ry).box(w + 0.05, h + 0.05, 0.06, o.frame || W, CHROME); const n = o.n || 3, m = o.m || 1; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { p.at(x, y, z, rx, ry); const cw = w / n, ch = h / m, a = -w / 2 + cw * (i + 0.5), b = -h / 2 + ch * (j + 0.5), cc = o.cells ? o.cells[j * n + i] || c : c; p.face([[a - cw * 0.45, b - ch * 0.42, 0.045 * sg], [a + cw * 0.45, b - ch * 0.42, 0.045 * sg], [a + cw * 0.45, b + ch * 0.42, 0.045 * sg], [a - cw * 0.45, b + ch * 0.42, 0.045 * sg]], cc, { k: 0.9, w: 0.4 }); } p.home(); }
const bar = (p, x, y, z, w, h, d, c, o) => p.at(x, y, z).box(w, h, d, c, { w: 0.6, ...o }).home();
function plate(p, x, y, z, t, back) { bar(p, x, y, z, 0.5, 0.15, 0.02, '#ffe8b0', { k: 0.55 }); writeOn(p, t, V(x, y, z + (back ? -0.02 : 0.02)), V(back ? -1 : 1, 0, 0), V(0, 1, 0), 0.08, '#2a3342', 0.5); }
function mirror(p, x, y, z, glow) { both(s => { p.at(x * s, y, z).box(0.16, 0.04, 0.05, TRIM, { k: 0.15, w: 0.4 }); p.at((x + 0.14) * s, y + 0.06, z).loft([[-0.09, 0.07], [0, 0.085], [0.07, 0.045]].map(([q, r]) => Array.from({ length: 8 }, (_, i) => V(Math.cos(i / 8 * TAU) * r * 1.5, Math.sin(i / 8 * TAU) * r, q))), glow, { k: 0.45, g: 0.6, sm: true, w: 0.6 }); p.home(); }); }
function rail(p, pts, r, c, o) { for (let i = 0; i < pts.length - 1; i++) { const a = V(...pts[i]), b = V(...pts[i + 1]), d = V().subVectors(b, a), L = d.length(); p.M = new THREE.Matrix4().compose(a.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)); p.cyl(r, r, L + r, 6, c, { sm: true, w: 0.6, ...o }); } p.home(); }

const BODY = {
  // the quick little one: after the classic Mini Cooper. Upright glass, a flat pale roof, round
  // headlamps, the wide mouth of a grille, a wheel at each corner and stripes up the bonnet
  minnow(p, glow) {
    const S = skin([[-1.9, 0.72, 0.86, 0.8, 0.2, 0.5, 0.82, 0.02], [-1.78, 0.84, 0.97, 0.9, 0.06, 0.48, 0.89, 0.03], [-1.2, 0.88, 1.03, 0.94, 0, 0.46, 0.92, 0.03], [0.6, 0.9, 1.04, 0.95, 0, 0.46, 0.92, 0.05], [1.25, 0.89, 1.02, 0.91, 0, 0.45, 0.88, 0.07], [1.66, 0.84, 0.97, 0.84, 0.05, 0.43, 0.8, 0.07], [1.84, 0.76, 0.89, 0.74, 0.14, 0.42, 0.7, 0.05], [1.92, 0.68, 0.8, 0.62, 0.22, 0.42, 0.6, 0.02]]);
    contour(p, S); S.build(p, 24, r => (r < 1 ? { c: TRIM, k: 0.08, g: 0 } : r < 2 ? { c: '#c4cede', k: 0.35, g: 1 } : {}));
    cabin(p, [[0.93, -1.66, 0.86, 0.52, 0.93, 0.74, 0.7], [1.46, -1.44, 0.74, 0.02, 0.8, 0.2, 0.62], [1.56, -1.3, 0.62, -0.08, 0.68, 0.06, 0.52]], { cp: 0.12, pillars: [[0.5, 0.545]], roof: { k: 0.52 } });
    well(p, S, 1.24, 0.06, 0.42, TRIM); well(p, S, -1.24, 0.06, 0.42, TRIM);
    patch(p, S, 0.84, 1.86, 9.7, 10.5, glow, { k: 0.5 }); patch(p, S, 0.84, 1.86, 10.72, 10.86, glow, { k: 0.5 }); // stripes
    for (const x of [0.2, 0.42]) both(s => { for (let i = 0; i < 6; i++) { const z = -1.2 + i * 0.2, y = q => 1.628 - Math.pow((q + 0.62) / 0.7, 2) * 0.034 - x * x * 0.1; p.face([[(x - 0.06) * s, y(z), z], [(x + 0.06) * s, y(z), z], [(x + 0.06) * s, y(z + 0.2), z + 0.2], [(x - 0.06) * s, y(z + 0.2), z + 0.2]], glow, { k: 0.5, line: false, g: 0.5 }); } });
    gap(p, S, [[-0.5, 7.9], [-0.52, 5], [-0.5, 3], [-0.42, 2.2], [0.1, 2.2], [0.56, 2.3], [0.64, 4], [0.58, 7.9]]); gap(p, S, along(S, 0.8, 1.72, 8.35, 8.5)); p.path(Array.from({ length: 13 }, (_, i) => S.on(0.8, 8.35 + Math.min(i, 12 - i) * 0.44, i < 6 ? 1 : -1)), GAP, 0.7); gap(p, S, along(S, -1.84, 1.7, 7.1), W, 0.9); // door, bonnet, the seam along the top of the wing
    both(s => { const h = S.side(-0.36, 0.78, s, 0.03); bar(p, h.x, h.y, h.z, 0.03, 0.035, 0.16, W, CHROME); for (const z of [0.5, 0.5]) for (const y of [0.4, 0.72]) { const q = S.side(0.66, y, s, 0.02); bar(p, q.x, q.y, q.z, 0.04, 0.09, 0.04, W, CHROME); } roundLamp(p, 0.57 * s, 0.6, 1.86, 0.17, -0.12); roundLamp(p, 0.6 * s, 0.32, 1.9, 0.085, 0, '#ffe0a0'); roundLamp(p, 0.2 * s, 0.3, 1.97, 0.1); p.at(0.74 * s, 0.4, 1.84).cyl(0.05, 0.05, 0.08, 8, ORANGE, { k: 0.8, w: 0.4 }).home(); });
    // the grille: a moustache of chrome round a dark mouth full of slats
    const m = [[-0.34, 0.4], [-0.43, 0.49], [-0.4, 0.6], [-0.3, 0.645], [0.3, 0.645], [0.4, 0.6], [0.43, 0.49], [0.34, 0.4]]; p.face(m.map(([x, y]) => [x, y, 1.935 - (y - 0.4) * 0.12]), '#10161f', { k: 0.04, line: false }); rail(p, [...m, m[0]].map(([x, y]) => [x, y, 1.95 - (y - 0.4) * 0.12]), 0.022, W, CHROME); for (let i = 0; i < 7; i++) bar(p, 0, 0.42 + i * 0.033, 1.95 - i * 0.004, 0.76 - Math.abs(i - 2.5) * 0.03, 0.012, 0.03, '#dfe8f4', { ...CHROME, w: 0.3 }); p.at(0, 0.72, 1.87, -0.5).cyl(0.07, 0.07, 0.03, 10, glow, { k: 0.6, w: 0.5 }).home();
    both(s => { boxLamp(p, 0.74 * s, 0.6, -1.9, 0.15, 0.3, 0, '#ff4a3a', { back: true, n: 1, m: 3, cells: ['#ffe8d0', '#ff4a3a', glow] }); rail(p, [[0.9 * s, 0.24, 1.72], [0.78 * s, 0.24, 1.98], [0, 0.24, 2.03]], 0.04, W, CHROME); rail(p, [[0.9 * s, 0.26, -1.78], [0.78 * s, 0.26, -1.97], [0, 0.26, -2.0]], 0.04, W, CHROME); for (const z of [2.03, -2.01]) bar(p, 0.4 * s, 0.27, z, 0.06, 0.16, 0.06, W, CHROME); });
    p.path([[-0.6, 0.79, -1.91], [-0.6, 0.42, -1.93], [0.6, 0.42, -1.93], [0.6, 0.79, -1.91]], GAP, 0.7, true); bar(p, 0, 0.66, -1.92, 0.2, 0.05, 0.05, W, CHROME); plate(p, 0, 0.52, -1.94, 'MIN 1', true); rail(p, [[-0.1, 0.16, -1.95], [-0.1, 0.16, -2.05]], 0.05, W, CHROME); mirror(p, 0.94, 1.0, 0.42, glow); both(s => rail(p, [[0.5 * s, 0.99, 0.84], [0.1 * s, 1.14, 0.72]], 0.012, TRIM, { k: 0.1 }));
  },
  // the all-rounder: after the classic Saab 900. A long shovel nose with a clamshell bonnet, a steep
  // windshield that wraps round, and the back sloping all the way down to a little rubber spoiler
  dart(p, glow) {
    const S = skin([[-2.55, 0.84, 1.0, 0.9, 0.22, 0.5, 0.86, 0.02], [-2.4, 0.95, 1.1, 0.98, 0.08, 0.48, 0.93, 0.03], [-1.7, 1.01, 1.15, 1.04, 0, 0.45, 0.95, 0.03], [-0.2, 1.02, 1.16, 1.05, 0, 0.44, 0.94, 0.03], [1.05, 1.02, 1.16, 1.03, 0, 0.44, 0.9, 0.06], [1.9, 0.98, 1.12, 0.96, 0.02, 0.41, 0.77, 0.08], [2.35, 0.93, 1.06, 0.89, 0.1, 0.39, 0.65, 0.06], [2.54, 0.86, 0.98, 0.8, 0.18, 0.38, 0.56, 0.02]]);
    contour(p, S); S.build(p, 28, (r, z) => (r < 1 ? { c: TRIM, k: 0.08, g: 0 } : r < 3 ? { c: '#566276', k: 0.16, g: 0.3 } : {}));
    cabin(p, [[0.95, -2.12, 0.86, 0.62, 0.98, 1.02, 0.6], [1.3, -1.32, 0.78, 0.26, 0.85, 0.64, 0.5], [1.5, -0.72, 0.66, -0.08, 0.73, 0.26, 0.42], [1.55, -0.55, 0.5, -0.2, 0.55, 0.08, 0.32]], { cp: 0.2, pillars: [[0.58, 0.625]], bulge: 0.14, pc: '#dfe6f2' });
    well(p, S, 1.62, 0.04, 0.47, '#566276', { k: 0.16 }); well(p, S, -1.56, 0.04, 0.46, '#566276', { k: 0.16 });
    patch(p, S, -2.4, 2.4, 3.55, 3.95, glow, { k: 0.5 }); patch(p, S, -2.42, 2.42, 4.15, 4.5, TRIM, { k: 0.12, off: 0.03 }); // a stripe, and the rubbing strip
    gap(p, S, [[-0.42, 7.9], [-0.44, 5], [-0.42, 2.4], [-0.3, 2.2], [0.72, 2.2], [0.86, 3], [0.9, 5], [0.84, 7.9]]); gap(p, S, [[1.0, 8.4], [1.02, 7], [1.04, 5.6], [1.4, 5.5], [1.9, 5.5], [2.36, 5.5]]); p.path(Array.from({ length: 13 }, (_, i) => S.on(1.0, 8.4 + Math.min(i, 12 - i) * 0.43, i < 6 ? 1 : -1)), GAP, 0.7); gap(p, S, along(S, 1.15, 2.4, 9.3, 9.1), W, 0.8); // the door, the clamshell, the creases down the bonnet
    both(s => {
      boxLamp(p, 0.63 * s, 0.46, 2.55, 0.42, 0.17, 0.1 * s, LAMPW, { n: 4 }); boxLamp(p, 0.91 * s, 0.45, 2.44, 0.14, 0.16, 0.75 * s, ORANGE, { n: 1, m: 2 }); boxLamp(p, 0.62 * s, 0.66, -2.56, 0.54, 0.21, 0, '#ff4a3a', { back: true, n: 4, m: 2, cells: s > 0 ? ['#ff4a3a', '#ff4a3a', '#ffe8d0', '#ff4a3a', ORANGE, '#ff4a3a', '#ff4a3a', '#ff4a3a'] : null });
      const h = S.side(-0.24, 0.8, s, 0.03); bar(p, h.x, h.y, h.z, 0.03, 0.04, 0.2, TRIM, { k: 0.1 });
      for (let i = 0; i < 4; i++) p.wire([0.93 * s, 1.0 + i * 0.045, -1.58 - i * 0.02], [0.91 * s, 1.0 + i * 0.045, -1.34 + i * 0.05], GAP, 0.7); // the vents on the thick back pillar
      rail(p, [[1.1 * s, 0.24, 2.2], [0.94 * s, 0.24, 2.6], [0, 0.24, 2.68]], 0.07, TRIM, { k: 0.14 }); rail(p, [[1.1 * s, 0.26, -2.3], [0.96 * s, 0.26, -2.62], [0, 0.26, -2.68]], 0.07, TRIM, { k: 0.14 }); rail(p, [[1.1 * s, 0.32, 2.2], [0.94 * s, 0.32, 2.62], [0, 0.32, 2.71]], 0.015, W, CHROME); rail(p, [[0.52 * s, 1.0, 1.14], [0.06 * s, 1.14, 1.06]], 0.013, TRIM, { k: 0.1 });
      p.at(0.5 * s, 0.14, -2.66).cyl(0.07, 0.07, 0.08, 10, '#8fa0b4', { k: 0.3 }).home();
    });
    // the grille: three openings, the middle one taller, each full of slats
    for (const [x, w, y0, y1] of [[0, 0.3, 0.35, 0.57], [-0.28, 0.22, 0.37, 0.54], [0.28, 0.22, 0.37, 0.54]]) { const c = [[x - w / 2, y0], [x + w / 2, y0], [x + w / 2 * 0.92, y1], [x - w / 2 * 0.92, y1]].map(([a, b]) => [a, b, 2.57 - (b - 0.35) * 0.1]); p.face(c, '#10161f', { k: 0.04, line: false }); rail(p, [...c, c[0]].map(q => [q[0], q[1], q[2] + 0.01]), 0.014, W, CHROME); for (let i = 1; i < 5; i++) bar(p, x, y0 + (y1 - y0) * i / 5, 2.575 - i * 0.004, w * 0.92, 0.01, 0.02, '#dfe8f4', { ...CHROME, w: 0.3 }); }
    p.at(0, 0.67, 2.48, 1.1).cyl(0.075, 0.075, 0.03, 12, glow, { k: 0.6, w: 0.5 }).home();
    for (let i = 1; i < 8; i++) { const u = i / 8; p.wire([-0.74 + u * 0.16, 0.99 + u * 0.46, -2.15 + u * 1.28], [0.74 - u * 0.16, 0.99 + u * 0.46, -2.15 + u * 1.28], '#c87840', 0.45); } // heater wires in the back glass
    p.loft([[-0.98, -2.44, 1.0], [-0.9, -2.5, 1.08], [0, -2.54, 1.12], [0.9, -2.5, 1.08], [0.98, -2.44, 1.0]].map(([x, z, y]) => [V(x, y - 0.1, z + 0.3), V(x, y + 0.02, z + 0.02), V(x, y + 0.03, z - 0.04), V(x, y - 0.06, z - 0.02)]), TRIM, { k: 0.12, sm: true }); // the whale tail
    p.path([[-0.72, 0.9, -2.56], [-0.74, 0.5, -2.58], [0.74, 0.5, -2.58], [0.72, 0.9, -2.56]], GAP, 0.7); plate(p, 0, 0.64, -2.58, 'DART 9', true); mirror(p, 1.02, 1.02, 0.72, W);
  },
  // the big one: after the Volvo XC70. A tall wagon with broad shoulders, roof rails, tough dark
  // cladding round the wheels, a V in the bonnet and lamps that climb the back pillars
  moose(p, glow) {
    const CL = '#4a5668', S = skin([[-2.9, 1.0, 1.15, 1.06, 0.26, 0.58, 0.98, 0.02], [-2.74, 1.1, 1.25, 1.14, 0.1, 0.55, 1.06, 0.03], [-1.7, 1.14, 1.28, 1.17, 0, 0.54, 1.08, 0.03], [0.7, 1.14, 1.28, 1.16, 0, 0.54, 1.04, 0.05], [1.7, 1.12, 1.26, 1.08, 0, 0.52, 0.98, 0.07], [2.5, 1.04, 1.19, 0.97, 0.06, 0.48, 0.87, 0.07], [2.8, 0.95, 1.1, 0.87, 0.16, 0.45, 0.77, 0.05], [2.92, 0.86, 1.02, 0.76, 0.24, 0.44, 0.68, 0.02]]);
    contour(p, S); S.build(p, 30, r => (r < 1 ? { c: TRIM, k: 0.08, g: 0 } : r < 4 ? { c: CL, k: 0.15, g: 0.15 } : {}));
    cabin(p, [[1.07, -2.72, 1.02, 0.78, 1.08, 1.08, 0.74], [1.62, -2.5, 0.86, -0.06, 0.9, 0.2, 0.6], [1.7, -2.3, 0.74, -0.2, 0.78, 0.0, 0.5]], { cp: 0.07, pillars: [[0.3, 0.335], [0.635, 0.675]], bulge: 0.1, pc: '#39465a' });
    well(p, S, 1.72, 0.06, 0.55, CL, { k: 0.15, fat: 1.28, sq: 0.95 }); well(p, S, -1.75, 0.06, 0.55, CL, { k: 0.15, fat: 1.28, sq: 0.95 });
    patch(p, S, -2.7, 2.7, 4.15, 4.4, glow, { k: 0.5 }); gap(p, S, along(S, -2.8, 2.6, 6.4, 6.2), W, 0.9); // pinstripe, and the shoulder
    gap(p, S, [[-0.62, 7.9], [-0.64, 5], [-0.6, 2.4], [-0.5, 2.2], [0.8, 2.2], [0.92, 4], [0.9, 7.9]]); gap(p, S, [[-1.72, 7.9], [-1.66, 6], [-1.3, 4.3], [-1.1, 2.4], [-0.62, 2.2]]); gap(p, S, along(S, 1.06, 2.76, 8.4, 8.3)); p.path(Array.from({ length: 13 }, (_, i) => S.on(1.06, 8.4 + Math.min(i, 12 - i) * 0.43, i < 6 ? 1 : -1)), GAP, 0.7); gap(p, S, along(S, 1.15, 2.84, 9.5, 10.2), W, 1); // doors, bonnet, the V
    both(s => {
      for (const z of [-0.5, -1.58]) { const h = S.side(z, 0.86, s, 0.04); bar(p, h.x, h.y, h.z, 0.04, 0.045, 0.24, W, CHROME); }
      rail(p, [[0.84 * s, 1.66, -2.3], [0.84 * s, 1.82, -2.12], [0.86 * s, 1.83, -1.2], [0.86 * s, 1.82, -0.34], [0.86 * s, 1.68, -0.14]], 0.035, W, CHROME); for (const z of [-1.5, -0.9]) rail(p, [[0.86 * s, 1.64, z], [0.86 * s, 1.82, z]], 0.03, W, CHROME); // roof rails
      boxLamp(p, 0.7 * s, 0.6, 2.9, 0.4, 0.2, 0.14 * s, LAMPW, { n: 3, m: 2 }); boxLamp(p, 0.99 * s, 0.6, 2.76, 0.18, 0.19, 0.85 * s, ORANGE, { n: 1, m: 2 }); roundLamp(p, 0.62 * s, 0.3, 2.99, 0.085, 0, '#ffe0a0');
      for (let i = 0; i < 6; i++) { const u = i / 6, v = (i + 1) / 6, e = (t, x) => V((1.14 - t * 0.2 - x * 0.2) * s, 0.66 + t * 0.88, -2.87 + t * 0.3 - x * 0.06); p.face([e(u, 0), e(v - 0.02, 0), e(v - 0.02, 1), e(u, 1)], i === 1 ? '#ffe8d0' : i === 2 ? ORANGE : i < 4 ? '#ff4a3a' : glow, { k: 0.9, w: 0.5 }); p.face([e(u, 0), e(v - 0.02, 0), e(v - 0.02, 0).add(V(0.02 * s, 0, 0.16)), e(u, 0).add(V(0.02 * s, 0, 0.16))], '#ff4a3a', { k: 0.8, w: 0.5 }); } // the tall lamps
      rail(p, [[1.18 * s, 0.28, 2.6], [1.0 * s, 0.28, 2.98], [0, 0.28, 3.06]], 0.12, CL, { k: 0.15 }); rail(p, [[1.18 * s, 0.3, -2.66], [1.04 * s, 0.3, -2.98], [0, 0.3, -3.04]], 0.12, CL, { k: 0.15 }); bar(p, 0.5 * s, 0.14, 3.06, 0.7, 0.06, 0.1, W, CHROME); bar(p, 0.5 * s, 0.16, -3.06, 0.7, 0.06, 0.1, W, CHROME); rail(p, [[0.6 * s, 1.13, 1.2], [0.1 * s, 1.28, 1.06]], 0.014, TRIM, { k: 0.1 });
    });
    const m = [[-0.32, 0.42], [-0.4, 0.74], [0.4, 0.74], [0.32, 0.42]].map(([x, y]) => [x, y, 2.97 - (y - 0.42) * 0.2]); p.face(m, '#10161f', { k: 0.04, line: false }); rail(p, [...m, m[0]], 0.028, W, CHROME); for (let i = -4; i <= 4; i++) rail(p, [[i * 0.07, 0.43, 2.975], [i * 0.085, 0.73, 2.915]], 0.009, '#dfe8f4', { ...CHROME, w: 0.25 }); rail(p, [[-0.38, 0.73, 2.94], [0.31, 0.44, 2.99]], 0.02, W, CHROME); p.at(-0.035, 0.585, 2.97, PI2).cyl(0.07, 0.07, 0.04, 12, glow, { k: 0.6, w: 0.5 }).home();
    for (let i = 1; i < 6; i++) { const u = i / 6; p.wire([-0.8 + u * 0.1, 1.12 + u * 0.44, -2.79 + u * 0.19], [0.8 - u * 0.1, 1.12 + u * 0.44, -2.79 + u * 0.19], '#c87840', 0.45); } p.path([[-0.94, 1.02, -2.92], [-0.96, 0.48, -2.94], [0.96, 0.48, -2.94], [0.94, 1.02, -2.92]], GAP, 0.7); bar(p, 0, 0.9, -2.94, 0.8, 0.05, 0.05, W, CHROME); plate(p, 0, 0.72, -2.95, 'MOOSE 70', true); p.loft([[-0.8, 1.66], [0, 1.7], [0.8, 1.66]].map(([x, y]) => [V(x, y - 0.06, -2.3), V(x, y + 0.02, -2.36), V(x, y, -2.72), V(x, y - 0.05, -2.7)]), W, { ...PAINT }); mirror(p, 1.12, 1.16, 0.86, W);
  },
};
// where parts bolt on to each body
const FIT = {
  dart: { tail: [-2.56, 0.4, 0.56], wheel: [0.98, 1.6, -1.55], pod: [1.24, 0.34, 0.9], rack: [1.66, -0.3], hood: [0.9, 1.62], nose: [2.66, 0.26, 0.84], side: [1.18, 0.34] },
  minnow: { tail: [-1.94, 0.36, 0.44], wheel: [0.9, 1.22, -1.22], pod: [1.12, 0.36, 0.5], rack: [1.72, -0.66], hood: [0.93, 1.24], nose: [2.0, 0.28, 0.66], side: [1.06, 0.34] },
  moose: { tail: [-2.95, 0.42, 0.6], wheel: [1.12, 1.72, -1.75], pod: [1.4, 0.42, 0.9], rack: [1.86, -1.15], hood: [1.0, 1.85], nose: [3.04, 0.34, 0.98], side: [1.3, 0.36] },
};
function jet(p, x, y, z, r, len, c) { // one thruster, pointing back: a mount, a ribbed bell, petals, and the fire inside
  p.at(x, y, z).lathe([[0.2, r * 0.5], [0.06, r * 0.74], [-len * 0.3, r * 0.78]], 16, '#dfe6f2', { open1: true, k: 0.36, g: 0.8, sm: true });
  for (let i = 0; i < 3; i++) p.lathe([[-len * (0.06 + i * 0.1), r * 0.86], [-len * (0.1 + i * 0.1), r * 0.86]], 16, '#8fa0b4', { k: 0.3, g: 0.8, sm: true, w: 0.5 });
  p.lathe([[-len * 0.34, r * 0.76], [-len * 0.6, r * 0.9], [-len, r]], 16, '#56637a', { open0: true, open1: true, k: 0.24, g: 1, sm: true }); p.lathe([[-len, r], [-len * 0.96, r * 0.9], [-len * 0.6, r * 0.72]], 16, '#39465a', { open0: true, open1: true, k: 0.2, sm: true });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; p.wire([Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, -len * 0.62], [Math.cos(a) * r * 1.01, Math.sin(a) * r * 1.01, -len], '#a8b8cc', 0.5); }
  p.lathe([[-len * 0.58, r * 0.7], [-len * 0.6, r * 0.3], [-len * 0.66, 0.01]], 14, c, { k: 0.95, sm: true, open0: true }); p.home();
}
// o: lv parts, glow (colour of its lights), wear
export function makeCar(id, o = {}) {
  const MT = o.road ? { fillMat: MAT.carFill, lineMat: MAT.carLine } : {};
  const lv = o.lv || stock(), glow = o.glow || '#ff9a3c', wear = o.wear || fresh(), F = FIT[id], p = new Poly(), g = new THREE.Group();
  p.w = 1; p.gloss = 0.5; p.fillK = 0.34; BODY[id](p, glow);
  const A = g.A = { jets: [], muzzles: [], wheels: [], rack: V(0, F.rack[0] + 0.15, F.rack[1]), glow: new THREE.Color(glow), id, spec: SPECS[id] };
  p.w = 0.55; // bolt-on parts are drawn finer than the body, so the car's own outline leads
  // a light bar along the sills
  both(s => rail(p, [[(F.side[0] - 0.13) * s, 0.02, -F.tail[0] * 0.36], [(F.side[0] - 0.13) * s, 0.02, F.tail[0] * 0.38]], 0.028, glow, { k: 0.95, w: 0.8 }));
  // boosters
  const [tz, ty, tx] = F.tail, T = lv.thrust, J = (x, y, r, len) => { jet(p, x, y, tz, r, len, glow); A.jets.push({ p: V(x, y, tz - len), r }); };
  if (T === 0) both(s => J(tx * s, ty - 0.1, 0.2, 0.42));
  else if (T === 1) both(s => { J(tx * s, ty - 0.08, 0.26, 0.6); p.at(tx * s, ty - 0.08, tz - 0.32, Math.PI / 2).cyl(0.36, 0.36, 0.1, 18, W, { k: 0.4, sm: true }).home(); });
  else if (T === 2) both(s => { J(tx * s, ty - 0.2, 0.24, 0.66); J((tx + 0.16) * s, ty + 0.34, 0.2, 0.52); });
  else { J(0, ty + 0.16, 0.44, 1.0); both(s => J((tx + 0.2) * s, ty - 0.12, 0.25, 0.7)); p.at(0, ty + 0.16, tz - 0.5, Math.PI / 2).cyl(0.56, 0.56, 0.16, 20, W, { k: 0.4, sm: true }).home(); both(s => rail(p, [[0.5 * s, ty + 0.16, tz - 0.5], [(tx + 0.2) * s, ty - 0.12, tz - 0.2]], 0.05, W2)); }
  // blasters, one each side
  const B = lv.blast, [bx, by, bz] = F.pod;
  both(s => {
    const gun = (dx, dy, len, r) => { p.at((bx + dx) * s, by + dy, bz + len / 2 - 0.4, Math.PI / 2).cyl(r, r * 0.62, len, 12, '#c4cede', { k: 0.34, sm: true, g: 0.9 }).home(); p.at((bx + dx) * s, by + dy, bz - 0.35).box(r * 2.6, r * 2.8, 0.66, W, { k: 0.42, taper: 0.86 }).home(); p.at((bx + dx - 0.12) * s, by + dy - 0.02, bz - 0.3).box(0.2, 0.08, 0.3, DARK, { k: 0.2 }).home(); p.at((bx + dx) * s, by + dy, bz + len - 0.46, Math.PI / 2).cyl(r * 0.95, r * 0.95, 0.12, 12, DARK, { k: 0.25, sm: true }).home(); for (let i = 0; i < 2 + B; i++) p.at((bx + dx) * s, by + dy, bz - 0.1 + i * 0.24, Math.PI / 2).cyl(r * 1.45, r * 1.45, 0.06, 12, glow, { k: 0.8, w: 0.5 }).home(); A.muzzles.push(V((bx + dx) * s, by + dy, bz + len - 0.4)); };
    gun(0.02, 0, [1.1, 1.6, 1.4, 1.7][B], 0.1 + B * 0.012); if (B >= 2) gun(0.02, 0.28, 1.4, 0.1);
    if (B === 3) p.at((bx + 0.02) * s, by + 0.14, bz + 0.2).box(0.2, 0.62, 0.5, W, { k: 0.25 }).home();
  });
  // the missile rack
  const n = TUBES[lv.rack], rows = n > 3 ? 2 : 1, per = n / rows;
  p.at(0, F.rack[0] - 0.06, F.rack[1]).box(per * 0.24 + 0.14, 0.1, 0.8, DARK, { k: 0.24 }).home(); both(s => p.at((per * 0.12 + 0.02) * s, F.rack[0] - 0.14, F.rack[1]).box(0.07, 0.16, 0.6, DARK, { k: 0.24 }).home()); A.tubes = [];
  for (let i = 0; i < n; i++) { const x = (i % per - (per - 1) / 2) * 0.25, y = F.rack[0] + 0.1 + Math.floor(i / per) * 0.24; p.at(x, y, F.rack[1], Math.PI / 2).cyl(0.115, 0.115, 0.95, 12, W2, { k: 0.38, sm: true }).home(); for (const z of [-0.34, 0.34]) p.at(x, y, F.rack[1] + z, Math.PI / 2).cyl(0.128, 0.128, 0.07, 12, DARK, { k: 0.24, sm: true }).home(); p.at(x, y, F.rack[1] + 0.47).lathe([[0, 0.09], [0.1, 0.05], [0.16, 0.01]], 10, '#ff5a3c', { k: 0.5, sm: true }).home(); A.tubes.push(V(x, y, F.rack[1] + 0.55)); }
  // the engine shows through the hood
  const E = lv.engine, [hy, hz] = F.hood;
  if (E === 1) p.at(0, hy + 0.06, hz).box(0.56, 0.2, 0.8, W, { taper: 0.75 }).home();
  if (E >= 1) for (let i = 0; i < 4; i++) p.at(0, hy + 0.12, hz + 0.34 - i * 0.1).box(0.4, 0.03, 0.04, DARK, { k: 0.15, w: 0.4 }).home(); if (E >= 2) { p.at(0, hy + 0.12, hz).box(0.56, 0.34, 0.72, W2).home(); p.at(0, hy + 0.38, hz + 0.06).box(0.72, 0.2, 0.5, W, { taper: 0.9 }).home(); for (let i = -1; i <= 1; i++) p.at(i * 0.2, hy + 0.38, hz + 0.34, Math.PI / 2).cyl(0.08, 0.08, 0.06, 12, glow, { k: 0.8 }).home(); }
  if (E === 3) both(s => { for (let i = 0; i < 3; i++) rail(p, [[0.3 * s, hy + 0.1, hz - 0.2 + i * 0.22], [0.62 * s, hy + 0.2, hz - 0.3 + i * 0.22], [0.74 * s, hy + 0.06, hz - 0.5 + i * 0.22]], 0.06, W, CHROME); });
  // bumpers
  const M = lv.bumper, [nz, ny, nw] = F.nose;
  if (M >= 1) { p.at(0, ny, nz + 0.16).box(nw * 2, 0.12, 0.12, W, { k: 0.35 }).home(); both(s => { rail(p, [[nw * 0.6 * s, ny, nz - 0.1], [nw * 0.6 * s, ny, nz + 0.14]], 0.04, W2); rail(p, [[nw * 0.55 * s, ny, nz + 0.16], [nw * 0.5 * s, ny + 0.3, nz + 0.1], [0, ny + 0.32, nz + 0.12]], 0.04, W, CHROME); }); }
  if (M >= 2) both(s => p.at((F.side[0] + 0.12) * s, F.side[1] + 0.04, 0).box(0.1, 0.14, -F.tail[0] * 1.2, W, { k: 0.35 }).home());
  if (M >= 3) p.loft([[V(-nw * 1.15, ny - 0.24, nz + 0.1), V(nw * 1.15, ny - 0.24, nz + 0.1), V(nw * 1.15, ny + 0.2, nz + 0.1), V(-nw * 1.15, ny + 0.2, nz + 0.1)], [V(-nw * 0.5, ny - 0.26, nz + 0.5), V(nw * 0.5, ny - 0.26, nz + 0.5), V(nw * 0.4, ny + 0.02, nz + 0.42), V(-nw * 0.4, ny + 0.02, nz + 0.42)]], W, { k: 0.3 });
  // dents: crumple lines and a hanging bumper
  const body = p; if (wear.dents > 0.5) { const d = (x, y, z) => body.path([[x, y, z], [x * 1.01, y + 0.12, z + 0.22], [x * 0.98, y - 0.05, z + 0.34], [x * 1.01, y + 0.1, z + 0.55]], '#ffb0a0', 1.1); d(F.side[0] * 1.01, F.side[1] + 0.1, -0.9); d(-F.side[0] * 1.01, F.side[1] + 0.06, 0.4); p.wire([-nw, ny - 0.05, nz + 0.06], [nw, ny - 0.34, nz + 0.12], W, 2); }
  g.bodyMesh = p.mesh(MT); g.add(g.bodyMesh);
  // wheels: flat discs underneath, each its own piece so it can spin, wobble and go flat
  const [wx, zf, zr] = F.wheel, big = id === 'moose' ? 1.14 : id === 'minnow' ? 0.84 : 1;
  [[wx, zf], [-wx, zf], [wx, zr], [-wx, zr]].forEach(([x, z], i) => {
    const q = new Poly(), flat = wear.tire > 0.5 && i === 1, r = 0.54 * big, h = flat ? 0.1 : 0.22;
    q.w = 0.7; q.gloss = 0.3; const ring = (rr, y) => Array.from({ length: 24 }, (_, j) => V(Math.cos(j / 24 * TAU) * rr, y, Math.sin(j / 24 * TAU) * rr)), tr = flat ? '#8a3a34' : '#39424f';
    q.loft([[r * 0.66, h * 0.36], [r * 0.86, h * 0.5], [r * 0.97, h * 0.36], [r, 0], [r * 0.97, -h * 0.36], [r * 0.86, -h * 0.5], [r * 0.66, -h * 0.36]].map(([a, y]) => ring(a, y)), tr, { k: 0.2, sm: true, open0: true, open1: true, g: 0.1 });
    for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; q.at(Math.cos(a) * r, 0, Math.sin(a) * r, 0, -a).box(0.05, h * (0.6 + (k % 2) * 0.2), r * 0.13, tr, { k: 0.28, w: 0.3 }); } q.home();
    q.loft([ring(r * 0.68, -h * 0.34), ring(r * 0.64, -h * 0.5), ring(r * 0.58, -h * 0.4)], '#f2f5fb', { k: 0.46, sm: true, open0: true, open1: true, g: 1 }); q.face(ring(r * 0.66, h * 0.3), '#39465a', { k: 0.16, line: false }); q.face(ring(r * 0.6, -h * 0.1), '#1a2230', { k: 0.06, line: false });
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; q.at(Math.cos(a) * r * 0.34, -h * 0.34, Math.sin(a) * r * 0.34, 0, -a).box(r * 0.56, h * 0.16, r * 0.13, '#f2f5fb', { k: 0.46, w: 0.5, g: 1 }); } q.at(0, -h * 0.38, 0).cyl(r * 0.16, r * 0.14, h * 0.26, 10, glow, { k: 0.75, w: 0.5 }).home();
    for (let k = 0; k <= lv.tires; k++) { const rr = r * (0.74 + k * 0.1), y = -h / 2 - 0.02 - (lv.tires > 1 ? k * 0.04 : 0); const A = ring(rr - 0.025, y), B = ring(rr + 0.025, y); for (let j = 0; j < 24; j++) q.face([A[j], A[(j + 1) % 24], B[(j + 1) % 24], B[j]], flat ? '#ff6a5a' : glow, { k: 0.95, line: j % 2 === 0, w: 0.5 }); }
    const w = new THREE.Group(), m = q.mesh(MT); w.add(m); w.position.set(x, -0.2, z); w.spin = m; w.flat = flat; if (flat) { w.rotation.z = 0.35; w.position.y = -0.34; }
    const st = new Poly(); st.at(0, 0, 0).cyl(0.06, 0.06, 0.26, 8, W2, { k: 0.34, sm: true }).at(-0.1 * Math.sign(x), 0.04, 0).box(0.3, 0.07, 0.16, DARK, { k: 0.24 }).home(); const sm = st.mesh(MT); sm.position.y = 0.14; w.add(sm); w.base = w.position.clone(); g.add(w); A.wheels.push(w);
  });
  return g;
}
export function spinWheels(car, t, v = 0, steer = 0) { car.A.wheels.forEach((w, i) => { w.spin.rotation.y = t * (2 + v * 0.03) * (i % 2 ? -1 : 1); if (!w.flat) { w.rotation.z = -steer * 0.28; w.position.y = w.base.y + Math.sin(t * 3.1 + i * 1.7) * 0.025; } }); }

// ------------------------------------------------------------------ the cockpit
// A late-80s, early-90s dashboard, moulded and padded, with its own light: the
// sun moves across it as you turn, tunnel lamps sweep over it, the dials glow
// orange, a blue-green backlight floods them on a boost, and a red light
// sweeps when it talks. Each car has an interior of its own.
const OR = '#ff8a24', OD = '#7a3a08';
const CABIN = {
  minnow: { top: '#5a3a34', face: '#efe2c4', low: '#8a3f2c', wood: '#a85c30', rim: '#b0683a', spoke: '#f2f5fb', pad: '#b0683a', stitch: '#ffe0a8', head: '#d8ccb0', fk: 0.42 }, // cream paint, walnut, red below
  dart: { top: '#34507c', face: '#4f6a92', low: '#2c3a54', wood: '#5d7cab', rim: '#3c4a60', spoke: '#8fa4c4', pad: '#3a4a66', stitch: '#ff9a3c', head: '#a8b0c0', fk: 0.26 },  // Saab blue, orange stitching
  moose: { top: '#6a4a3c', face: '#c09a6c', low: '#6e4c38', wood: '#8a4a26', rim: '#7a5236', spoke: '#d8c4a4', pad: '#8a6444', stitch: '#fff0d0', head: '#d8c8b0', fk: 0.36 },  // tan leather and wood
};
const NB = [406, 14]; // where the night button is on the dial panel
export class Cockpit {
  constructor(car, lv = stock(), glow = '#ff9a3c') {
    this.car = car; const K = CABIN[car], wide = car === 'moose' ? 1.08 : car === 'minnow' ? 0.95 : 1;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 20); this.g = new THREE.Group(); this.scene.add(this.g);
    const X = this.X = { uSun: { value: V(0.3, 0.8, 0.4) }, uKeyC: { value: V(1, 0.94, 0.84) }, uFillC: { value: V(0.2, 0.3, 0.46) }, uAmbC: { value: V(0.3, 0.32, 0.38) }, uL: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 1)) }, uLC: { value: Array.from({ length: 8 }, () => V()) } };
    const fm = MAT.newFill({ far: true, rim: 0.5, amb: 0.8, ...X }), lm = MAT.newLine({ far: true, near: 1.5, w: 0.62, inner: 0.5, ...X }), mats = { fillMat: fm, lineMat: lm }, p = new Poly(); p.w = 0.8; p.gloss = 0.1;
    const box = (x, y, z, w, h, d, c, o = {}) => { p.at(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0).box(w, h, d, c, { k: 0.26, w: 0.5, ...o }); p.home(); };
    // ---- the dash top: a padded slab that wraps round you, rolling over into the face
    const prof = [[-0.47, -1.5], [-0.452, -1.34], [-0.442, -1.16], [-0.444, -1.02], [-0.456, -0.95], [-0.48, -0.915], [-0.512, -0.905], [-0.53, -0.915], [-0.6, -0.905], [-0.66, -0.895], [-0.672, -0.875], [-0.9, -0.84], [-1.2, -0.8]], N = 28, bend = x => 0.1 * x * x;
    const at = (x, k, off = 0) => { const [y, z] = prof[k]; return V(x * wide, y + off - 0.012 * x * x, z + bend(x)); };
    for (let i = 0; i < N; i++) for (let k = 0; k < prof.length - 1; k++) { const x0 = -1.6 + 3.2 * i / N, x1 = -1.6 + 3.2 * (i + 1) / N, c = k < 7 ? K.top : k < 10 ? K.face : K.low; if (k > 2 && Math.abs(x0 + x1) / 2 * wide < 0.52) continue; p.out([at(x0, k), at(x1, k), at(x1, k + 1), at(x0, k + 1)], V(0, -0.9, -1.3), c, { k: k < 7 ? 0.34 : k < 10 ? K.fk : 0.36, sm: true, g: k < 7 ? 0.05 : 0.25 }); }
    const seam = (k, off, c, w, dash) => { for (let i = 0; i < 84; i++) { if ((dash && i % 2) || Math.abs(-1.5 + (i + 0.5) / 28) * wide < 0.55) continue; p.wire(at(-1.5 + i / 28, k, off), at(-1.5 + (i + (dash ? 0.9 : 1)) / 28, k, off), c, w); } };
    seam(4, 0.004, K.stitch, 0.7, true); seam(7, 0.002, '#141a24', 0.9); seam(10, 0.003, '#dfe6f2', 0.8); // stitching, a shadow gap, a bright strip
    for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 16; i++) { const x = s * (0.2 + i * 0.065); p.face([[x, -0.4385, -1.3 + bend(x)], [x + 0.034, -0.4385, -1.3 + bend(x)], [x + 0.034, -0.4385, -1.21 + bend(x)], [x, -0.4385, -1.21 + bend(x)]], '#0c1018', { k: 0.03, w: 0.3 }); } // windshield vents
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const x = s * (0.86 + i * 0.03) * wide, z = -1.1 + j * 0.026 + bend(x); p.wire([x, -0.446, z], [x + 0.012, -0.446, z], '#8fa0b4', 0.6); } // speaker holes
    for (let i = 0; i < 12; i++) { const q = (j, k) => V((-0.57 + 1.14 * j / 12), [-0.752, -0.775, -0.83, -1.2][k], [-0.945, -0.9, -0.885, -0.84][k]); for (let k = 0; k < 3; k++) p.out([q(i, k), q(i + 1, k), q(i + 1, k + 1), q(i, k + 1)], V(0, -0.95, -1.3), k ? K.low : K.top, { k: 0.34, sm: true, g: 0.1 }); } // the knee pad under the dials
    // ---- the face: inlay with end caps
    for (let i = 0; i < N; i++) { const x0 = -1.55 + 3.1 * i / N, x1 = -1.55 + 3.1 * (i + 1) / N, q = (x, y, z) => V(x * wide, y - 0.012 * x * x, z + bend(x)); if (Math.abs(x0 + 0.055) < 0.5) continue; p.out([q(x0, -0.55, -0.897), q(x1, -0.55, -0.897), q(x1, -0.64, -0.884), q(x0, -0.64, -0.884)], V(0, -0.6, -1.4), car === 'dart' ? K.wood : (i % 3 ? K.wood : mixc(K.wood, '#3c1a0c', 0.25)), { k: 0.24, g: 0.8, sm: true }); }
    // ---- the hood over the dials
    const arch = (sx, sy, z, dy = 0) => Array.from({ length: 33 }, (_, i) => { const u = i / 32 * 2 - 1, a = Math.abs(u), w = 0.56 * sx, x = Math.sign(u) * (a < 0.66 ? a / 0.66 * (w - 0.1) : a < 0.84 ? w - 0.1 + Math.sin((a - 0.66) / 0.18 * PI2) * 0.1 : w), y = a < 0.66 ? 0 : a < 0.84 ? -(1 - Math.cos((a - 0.66) / 0.18 * PI2)) * 0.1 : -0.1 - (a - 0.84) / 0.16 * 0.36; return V(x, -0.372 + dy + 0.016 * (1 - Math.min(1, x * x / 0.25)) + y * sy, z + 0.03 * (x * x / 0.3)); });
    const sheet = (rows, c, o, mid) => { for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < 32; i++) { const col = Array.isArray(c) ? c[r] : c; p.out([rows[r][i], rows[r][i + 1], rows[r + 1][i + 1], rows[r + 1][i]], mid(r), col, { sm: true, k: 0.34, g: 0.08, ...o }); } };
    sheet([arch(0.9, 0.95, -1.2, -0.075), arch(0.95, 1, -1.05, -0.02), arch(0.985, 1, -0.92, -0.004), arch(1, 1, -0.85, 0), arch(0.99, 1, -0.828, -0.008)], K.top, {}, () => V(0, -0.7, -1)); sheet([arch(0.99, 1, -0.828, -0.008), arch(0.955, 1, -0.835, -0.026), arch(0.93, 1, -0.97, -0.036)], '#1c2430', { k: 0.12 }, () => V(0, 0.4, -0.9));
    { const a = arch(0.992, 1, -0.846, 0.004); for (let i = 1; i < 31; i++) { const m = V().copy(a[i]).lerp(a[i + 1], 0.55); p.wire(a[i], m, K.stitch, 0.8); } }
    // ---- the instrument panel, bezels and the little warning lamps' housing
    p.at(0, -0.578, -0.965, -0.16); p.box(1.05, 0.38, 0.02, '#1a2130', { k: 0.07, w: 0.4 }); const dialAt = car === 'minnow' ? [[0, -0.004, 0.158]] : [[-0.345, -0.013, 0.137], [0.345, -0.013, 0.137]];
    for (const [x, y, R] of dialAt) { p.at(x, -0.575 + y, -0.934, -0.16); for (const [r, q, c, k] of [[R, 0.009, '#e8eef8', 0.45], [R + 0.014, 0.005, K.wood, 0.3]]) { const H = (i, j) => { const a = i / 36 * TAU, b = j / 6 * TAU, d = r + Math.cos(b) * q; return V(Math.cos(a) * d, Math.sin(a) * d, Math.sin(b) * q); }; for (let i = 0; i < 36; i++) { const a = (i + 0.5) / 36 * TAU, m = V(Math.cos(a) * r, Math.sin(a) * r, 0); for (let j = 0; j < 6; j++) p.out([H(i, j), H(i + 1, j), H(i + 1, j + 1), H(i, j + 1)], m, c, { k, g: 1, sm: true, w: 0.6 }); } } }
    p.home(); if (car !== 'minnow') { p.at(0, -0.53, -0.938, -0.16).box(0.4, 0.008, 0.012, '#8fa0b4', { k: 0.3, w: 0.3 }); p.home(); } for (const s of [-1, 1]) for (const y of [-0.43, -0.72]) { p.at(s * 0.5, y, -0.94, PI2 - 0.16).cyl(0.011, 0.011, 0.012, 8, '#dfe6f2', { k: 0.4, g: 1, w: 0.4 }); p.home(); }
    // ---- vents: a frame, slats that lean, a thumbwheel
    const vent = (x, y, z, w, h, ry) => { const G = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, ry, 0, 'YXZ')), V(1, 1, 1)), v = new Poly(); v.gloss = 0.3; v.w = 0.5; v.box(w, h, 0.02, '#0e131c', { k: 0.04 }); for (const s of [-1, 1]) { v.at(s * w / 2, 0, 0.012).box(0.014, h + 0.014, 0.034, '#2c3648', { k: 0.18 }); v.at(0, s * h / 2, 0.012).box(w, 0.014, 0.034, '#2c3648', { k: 0.18 }); } for (let i = 0; i < 6; i++) v.at(0, -h / 2 + h * (i + 0.5) / 6, 0.018, 0.5).box(w - 0.016, 0.005, 0.024, '#7488a4', { k: 0.26, w: 0.4 }); for (let i = -1; i <= 1; i++) v.at(i * w * 0.27, 0, 0.012).box(0.004, h - 0.01, 0.016, '#4a5a72', { k: 0.2, w: 0.3 }); v.at(0, 0, 0.034).box(0.02, 0.014, 0.012, OR, { k: 0.5 }); v.at(w / 2 + 0.022, 0, 0.012, 0, 0, PI2).cyl(0.03, 0.03, 0.01, 12, '#39465a', { k: 0.24 }); v.home(); p.add(v, G); };
    vent(-0.74 * wide, -0.595, -0.84 + 0.055, 0.2, 0.085, 0.16);
    // ---- left of the wheel: rocker switches and the headlamp knob
    for (let i = 0; i < 4; i++) { const x = (-0.66 - i * 0.075) * wide, z = -0.83 + bend(x), c = [OR, '#6ee0a0', '#5ab8ff', '#ff5a4a'][i]; box(x, -0.735, z, 0.062, 0.05, 0.02, '#1a2130', { k: 0.08, rx: -0.15 }); box(x, -0.737, z + 0.014, 0.05, 0.036, 0.014, '#39465a', { k: 0.22, rx: i % 2 ? -0.35 : 0.1 }); box(x, -0.722, z + 0.025, 0.026, 0.006, 0.004, c, { k: 0.95, w: 0.3 }); }
    const knob = (x, y, z, r, c, ry = 0) => { p.at(x, y, z, PI2 - 0.12, ry).cyl(r * 1.25, r * 1.25, 0.006, 18, '#dfe6f2', { k: 0.4, g: 1, sm: true, w: 0.4 }); p.at(x, y - 0.002, z + 0.016, PI2 - 0.12, ry).cyl(r, r * 0.86, 0.03, 16, c, { k: 0.22, w: 0.35 }); p.at(x, y + r * 0.55, z + 0.034).box(0.005, r * 0.6, 0.004, '#ffffff', { k: 0.9, w: 0.3 }); p.home(); };
    knob(-0.99 * wide, -0.6, -0.775, 0.026, '#39465a');
    // ---- the centre stack, turned towards the driver
    { const q = new Poly(), M = new THREE.Matrix4().compose(V(0.86 * wide, -0.7, -0.84), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.14, -0.2, 0, 'YXZ')), V(1, 1, 1)); q.gloss = 0.25; q.w = 0.55; const D = '#1a2130';
      q.loft([[-0.27, 0.03], [-0.29, 0.0], [-0.29, -0.1]].map(([w, z]) => [V(w, 0.26, z), V(-w, 0.26, z), V(-w, -0.44, z + 0.03), V(w, -0.44, z + 0.03)]), K.low, { k: 0.22, sm: false }); q.at(0, 0.045, 0.034).box(0.5, 0.31, 0.012, D, { k: 0.06 }); for (const s of [-1, 1]) { q.at(s * 0.256, 0.045, 0.04).box(0.012, 0.33, 0.022, '#8fa0b4', { k: 0.3, g: 1 }); q.at(0, 0.045 + s * 0.16, 0.04).box(0.52, 0.01, 0.022, '#8fa0b4', { k: 0.3, g: 1 }); }
      // tape deck and its buttons
      q.at(0, -0.175, 0.045).box(0.5, 0.085, 0.02, D, { k: 0.1 }); q.at(-0.02, -0.16, 0.058).box(0.22, 0.03, 0.008, '#05070b', { k: 0.02 }); q.at(-0.02, -0.16, 0.062).box(0.19, 0.006, 0.006, '#8fa0b4', { k: 0.3, w: 0.3 }); for (let i = 0; i < 6; i++) q.at(-0.12 + i * 0.04, -0.2, 0.06).box(0.032, 0.014, 0.012, i === 2 ? OR : '#4a5a72', { k: i === 2 ? 0.9 : 0.26, w: 0.35 }); for (const s of [-1, 1]) { q.at(s * 0.205, -0.175, 0.06, PI2).cyl(0.03, 0.026, 0.026, 16, '#8fa0b4', { k: 0.34, g: 1, w: 0.4 }); q.at(s * 0.205, -0.155, 0.075).box(0.004, 0.018, 0.004, OR, { k: 0.95, w: 0.3 }); }
      // heater sliders, then a row of chunky switches
      for (let i = 0; i < 3; i++) { q.at(0, -0.245 - i * 0.022, 0.05).box(0.34, 0.004, 0.006, i ? '#5ab8ff' : '#ff5a4a', { k: 0.8, w: 0.3 }); q.at([-0.08, 0.05, 0.12][i], -0.245 - i * 0.022, 0.058).box(0.02, 0.016, 0.016, '#dfe6f2', { k: 0.4, w: 0.35 }); }
      for (let i = 0; i < 6; i++) { q.at(-0.2 + i * 0.08, -0.34, 0.056).box(0.064, 0.044, 0.02, '#39465a', { k: 0.2 }); q.at(-0.2 + i * 0.08, -0.328, 0.068).box(0.03, 0.007, 0.004, [OR, '#6ee0a0', OR, '#ff5a4a', '#5ab8ff', OR][i], { k: 0.95, w: 0.3 }); } q.home(); p.add(q, M); }
    vent(0.74 * wide, -0.47, -0.855, 0.22, 0.06, -0.16); vent(1.0 * wide, -0.47, -0.8, 0.22, 0.06, -0.2);
    // ---- pillars, the header rail with sun visors, and the rubber round the glass
    both(s => { const P = (t, a, b) => { const e = (1 - t) * (1 - t), x = (1.1 * e + 1.02 * 2 * t * (1 - t) + 0.68 * t * t) * wide, y = -0.5 + t * 0.86, z = -1.36 + t * 0.6; return V((x + a) * s, y, z + b); }; for (let i = 0; i < 9; i++) { const t = i / 9, u = (i + 1) / 9, q = [[0, 0], [0.03, 0.035], [0.1, 0.05], [0.16, 0.0]]; for (let j = 0; j < 3; j++) p.out([P(t, ...q[j]), P(u, ...q[j]), P(u, ...q[j + 1]), P(t, ...q[j + 1])], P((t + u) / 2, 0.09, -0.06), j ? K.head : '#1c2430', { k: j ? 0.3 : 0.1, sm: j > 0, g: 0.03, w: 0.8 }); } });
    for (let i = 0; i < 12; i++) { const x = j => (-0.72 + 1.44 * j / 12) * wide, y = j => 0.285 + 0.02 * (1 - Math.pow(j / 6 - 1, 2)), a = [[0, -0.75], [0.03, -0.7], [0.12, -0.5]]; for (let k = 0; k < 2; k++) p.out([V(x(i), y(i) + a[k][0], a[k][1]), V(x(i + 1), y(i + 1) + a[k][0], a[k][1]), V(x(i + 1), y(i + 1) + a[k + 1][0], a[k + 1][1]), V(x(i), y(i) + a[k + 1][0], a[k + 1][1])], V(0, 2, -0.7), K.head, { k: 0.3, sm: true, g: 0.02 }); } box(-0.32, 0.305, -0.66, 0.42, 0.02, 0.1, K.head, { k: 0.36, rx: 0.3 }); box(0.55, 0.305, -0.66, 0.3, 0.02, 0.1, K.head, { k: 0.36, rx: 0.3 });
    // ---- overhead: a console of toggles and two reading lamps
    box(-0.02, 0.345, -0.6, 0.3, 0.03, 0.12, '#39465a', { k: 0.24, rx: 0.45 }); for (let i = 0; i < 5; i++) { const x = -0.13 + i * 0.055; box(x, 0.335, -0.555, 0.03, 0.012, 0.03, '#141a24', { k: 0.06, rx: 0.45 }); box(x, 0.322, -0.55, 0.009, 0.03, 0.009, '#dfe6f2', { k: 0.4, g: 1, rx: i % 2 ? 0.9 : 0.2 }); box(x, 0.315, -0.59, 0.014, 0.006, 0.012, [OR, '#6ee0a0', '#ff5a4a', '#5ab8ff', OR][i], { k: 0.95, rx: 0.45 }); } for (const s of [-1, 1]) { p.at(-0.02 + s * 0.24, 0.35, -0.59, 0.45).cyl(0.03, 0.036, 0.016, 16, '#ffe8b8', { k: 0.8, sm: true, w: 0.5 }); p.home(); }
    // ---- the mirror on its stalk
    const mx = 0.3, my = 0.215; box(mx, my + 0.06, -0.76, 0.02, 0.09, 0.02, '#39465a'); p.at(mx, my, -0.77, 0.06, -0.14).loft([[-0.03, 0.8], [0, 1], [0.016, 0.96]].map(([z, k]) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU, c = Math.cos(a), n = Math.sin(a); return V(Math.sign(c) * Math.pow(Math.abs(c), 0.45) * 0.158 * k, Math.sign(n) * Math.pow(Math.abs(n), 0.45) * 0.046 * k, z); })), '#2c3648', { k: 0.18, sm: true }); p.home();
    // ---- the car's own bonnet beyond the glass, wipers parked at its foot
    { const Z = [-1.52, -1.75, -2.05, -2.35, -2.6, -2.72], ww = { minnow: 0.8, dart: 0.98, moose: 1.06 }[car], R = Z.map((z, k) => Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1, w = ww * (1 - 0.05 * k), e = k === 5 ? 0.09 : k === 4 ? 0.03 : 0; return V(u * w, -0.475 - 0.05 * u * u - 0.03 * Math.pow(Math.abs(u), 6) - k * 0.012 - e, z + 0.1 * u * u); })); for (let k = 0; k < 5; k++) for (let i = 0; i < 12; i++) { const str = car === 'minnow' && (i === 4 || i === 7), c = str ? glow : W; p.out([R[k][i], R[k][i + 1], R[k + 1][i + 1], R[k + 1][i]], V(0, -1.4, -2), c, { k: str ? 0.45 : 0.3, g: 0.6, sm: !str, w: 0.9 }); } if (car !== 'minnow') both(s => p.path(R.slice(0, 5).map(r => V().copy(r[s > 0 ? 9 : 3]).add(V(0, 0.003, 0))), car === 'moose' ? '#ffffff' : '#8fa0b4', 0.8)); both(s => { const a = R[4][s > 0 ? 11 : 1]; p.at(a.x, a.y + 0.012, a.z - 0.1).ball(0.05, 1, LAMPW, { k: 0.95, sm: true }); p.home(); }); both(s => rail(p, [[s * 0.66, -0.47, -1.5], [s * 0.12, -0.452, -1.5]], 0.007, '#1a2130', { k: 0.1, w: 0.4 }));
      if (lv.engine >= 1) { box(0, -0.452, -1.95, 0.34, 0.09, 0.46, W, { k: 0.4, taper: 0.9 }); for (let i = -1; i <= 1; i++) box(i * 0.09, -0.446, -1.71, 0.07, 0.05, 0.02, '#0e131c', { k: 0.04 }); } }
    this.g.add(p.mesh(mats));
    // ---- the wheel: a padded rim, three spokes, a hub with a badge, thumb buttons and trigger grips
    const w = new Poly(); w.w = 0.7; w.gloss = 0.2; const R = 0.27, RR = (i, j, r0 = 0.021) => { const a = i / 44 * TAU, b = j / 8 * TAU, d = R + Math.cos(b) * r0, x = Math.cos(a) * d, y = Math.sin(a) * d; return V(x, Math.max(-0.232 - Math.cos(b) * r0, y), Math.sin(b) * r0 * 1.05); };
    for (let i = 0; i < 44; i++) { const a = (i + 0.5) / 44 * TAU, grip = Math.abs(Math.cos(a)) > 0.74, m = V(Math.cos(a) * R, Math.max(-0.232, Math.sin(a) * R), 0), fat = grip ? 0.025 : 0.021; for (let j = 0; j < 8; j++) w.out([RR(i, j, fat), RR(i + 1, j, fat), RR(i + 1, j + 1, fat), RR(i, j + 1, fat)], m, grip ? K.pad : K.rim, { k: grip ? 0.3 : 0.24, sm: true, g: grip ? 0.08 : 0.3 }); if (grip && i % 2) w.wire(RR(i, 2.6, 0.026), RR(i + 0.7, 3.2, 0.026), K.stitch, 0.7); if (Math.abs(i - 11) < 1) for (let j = 0; j < 8; j++) w.out([RR(i, j, 0.0235), RR(i + 1, j, 0.0235), RR(i + 1, j + 1, 0.0235), RR(i, j + 1, 0.0235)], m, OR, { k: 0.6, line: false }); } // the orange mark at the top tells you when it's straight
    const spoke = (pts, c) => w.loft(pts.map(([x, y, h, z]) => [V(x, y - h, z), V(x, y + h, z), V(x, y + h * 0.7, z + 0.014), V(x, y - h * 0.7, z + 0.014)]), c, { k: 0.38, g: 0.9, sm: true }); both(s => { spoke([[0.07 * s, 0.01, 0.042, 0.0], [0.16 * s, 0.022, 0.026, -0.004], [0.258 * s, 0.03, 0.03, 0]], K.spoke); for (let i = 0; i < 3; i++) w.at((0.12 + i * 0.03) * s, 0.02, 0.018).box(0.016, 0.014, 0.01, ['#6ee0a0', OR, '#5ab8ff'][i], { k: 0.9, w: 0.35 }); w.at(0.232 * s, 0.1, 0.026, 0, 0, -0.35 * s).box(0.034, 0.07, 0.03, OR, { k: 0.6, taper: 0.8 }); w.at(0.3 * s, 0.07, -0.05, 0, 0, -0.2 * s).box(0.1, 0.018, 0.018, '#39465a', { k: 0.2 }); w.home(); }); w.loft([[-0.036, 0], [0.036, 0]].map(([x]) => [V(x, -0.06, 0), V(x, -0.235, -0.004), V(x * 0.8, -0.235, 0.01), V(x * 0.8, -0.06, 0.014)]), K.spoke, { k: 0.38, g: 0.9 });
    w.loft([[-0.012, 0.9], [0.014, 1], [0.03, 0.86], [0.034, 0.6]].map(([z, k]) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU, c = Math.cos(a), n = Math.sin(a); return V(Math.sign(c) * Math.pow(Math.abs(c), 0.6) * 0.105 * k, Math.sign(n) * Math.pow(Math.abs(n), 0.6) * 0.07 * k, z); })), K.rim, { k: 0.24, sm: true }); w.at(0, 0, 0.036, PI2).cyl(0.026, 0.026, 0.008, 18, '#dfe6f2', { k: 0.42, g: 1, sm: true }); w.home(); writeOn(w, { minnow: 'M', dart: 'D', moose: 'XC' }[car], V(0, 0, 0.043), V(1, 0, 0), V(0, 1, 0), 0.022, '#1a2130', 0.9);
    this.wheel = new THREE.Group(); this.wheel.add(w.mesh(mats)); this.wheel.position.set(0, -0.8, -0.66); this.wheel.rotation.x = -0.32; this.g.add(this.wheel);
    // ---- a friend on the dash, on a spring
    const f = alien('#6ee08a', 2).mesh({ fillMat: fm, lineMat: MAT.newLine({ far: true, near: 1.2, w: 0.45, inner: 0.5, ...X }) }); f.scale.setScalar(0.034); f.position.y = 0.072; this.bob = new THREE.Group(); this.bob.add(f); this.bob.position.set(-0.7 * wide, -0.446, -1.02); this.bob.rotation.y = 0.5; this.bv = 0; this.ba = 0; this.g.add(this.bob);
    // ---- the lit screens: the dials, the stack beside them, and the mirror
    const scr = (w_, h_, cw, ch, k, solid) => { const c = document.createElement('canvas'); c.width = cw * k; c.height = ch * k; const t = new THREE.CanvasTexture(c); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; const m = new THREE.Mesh(new THREE.PlaneGeometry(w_, h_), new THREE.MeshBasicMaterial(solid ? { map: t } : { map: t, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); m.renderOrder = 3; this.g.add(m); const x = c.getContext('2d'); x.scale(k, k); return { c, x, t, m }; };
    this.dials = scr(1.0, 0.31, 620, 192, 2); this.dials.m.position.set(0, -0.575, -0.945); this.dials.m.rotation.x = -0.16;
    this.stack = scr(0.48, 0.3, 300, 188, 2); this.stack.m.position.set(0.86 * wide, -0.655, -0.795); this.stack.m.rotation.set(-0.14, -0.2, 0, 'YXZ'); { const o = V(0, 0.045, 0.043).applyEuler(new THREE.Euler(-0.14, -0.2, 0, 'YXZ')); this.stack.m.position.set(0.86 * wide, -0.7, -0.84).add(o); }
    this.mir = scr(0.29, 0.08, 290, 80, 1, true); this.mir.m.position.set(mx, my, -0.77).add(V(0, 0, 0.019).applyEuler(new THREE.Euler(0.06, -0.14, 0, 'YXZ'))); this.mir.m.rotation.set(0.06, -0.14, 0, 'YXZ');
    this.faceArt(); this.night = false; this.nt = 0; this.wB = 0; this.wS = 0; this.e0 = 100; this.full = 0; this.lift0 = 0.2; this.T = 0; this.at = 0; this.indiglo = 0; this.sway = V(); this.bugs = null; this._q = new THREE.Quaternion();
  }
  setBugs(n) { // a dirty windshield
    if (this.bugs) { this.bugs.removeFromParent(); this.bugs = null; } if (n < 0.5) return;
    const p = new Poly(); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9 * n; i++) { const x = (r() - 0.5) * 1.5, y = (r() - 0.35) * 0.8, k = 5 + Math.floor(r() * 3), q = 0.02 + r() * 0.03; for (let j = 0; j < k; j++) { const a = j / k * TAU + r(); p.wire([x, y, -1], [x + Math.cos(a) * q, y + Math.sin(a) * q, -1], '#7fae6a', 1); } p.wire([x, y - q, -1], [x + 0.01, y - q - r() * 0.08, -1], '#7fae6a', 0.8); }
    this.bugs = p.mesh({ lineMat: MAT.newLine({ far: true, near: 1.2 }) }); this.g.add(this.bugs);
  }
  // The Turbo's secret, after the Night Panel in an old Saab: press it and every light in the cabin goes out but the
  // speedometer. The others wake up only when they have something to say: the boost dial when you boost or it fills,
  // the stack when a missile's about or it's talking.
  get hasNight() { return this.car === 'dart'; }
  nightAt(w, h) { const v = this.dials.m.localToWorld(V((NB[0] - 310) / 620, (96 - NB[1]) / 192 * 0.31, 0)).project(this.camera); return [(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * h]; }
  nightHit(x, y, w, h) { if (!this.hasNight) return false; const [a, b] = this.nightAt(w, h), k = w * 0.035; return Math.abs(x - a) < Math.max(27, k) && Math.abs(y - b) < Math.max(24, k * 0.6); }
  // the part of the dials that never changes, painted once
  faceArt() {
    const c = document.createElement('canvas'); c.width = 1240; c.height = 384; const x = c.getContext('2d'); x.scale(2, 2); this.art = c; x.textBaseline = 'middle';
    const dial = (cx, cy, r, n, hot, nums, label) => { // rings, three weights of tick, numerals, a red zone
      const A = u => (0.75 + 1.5 * u) * Math.PI, P = (a, q) => [cx + Math.cos(a) * r * q, cy + Math.sin(a) * r * q], ln = (a, q0, q1, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(...P(a, q0)); x.lineTo(...P(a, q1)); x.stroke(); };
      const g = x.createRadialGradient(cx, cy, r * 0.2, cx, cy, r); g.addColorStop(0, 'rgba(60,26,6,.5)'); g.addColorStop(1, 'rgba(30,12,2,.15)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
      x.strokeStyle = OD; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, r * 0.97, A(0), A(1)); x.stroke(); x.lineWidth = 1; x.beginPath(); x.arc(cx, cy, r * 0.5, A(0), A(1)); x.stroke(); if (hot < 1) { x.strokeStyle = '#ff3a20'; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, r * 0.93, A(hot), A(1)); x.stroke(); }
      for (let i = 0; i <= n * 4; i++) { const u = i / n / 4, big = i % 4 === 0, half = i % 2 === 0; ln(A(u), big ? 0.8 : half ? 0.86 : 0.9, 0.96, big ? 2.6 : 1.1, u > hot ? '#ff5a30' : big ? OR : '#b8621c'); }
      x.fillStyle = '#ffb060'; x.textAlign = 'center'; x.font = `700 ${Math.round(r * 0.145)}px "Chakra Petch", sans-serif`; nums.forEach((t, i) => { const q = P(A(i / (nums.length - 1)), 0.655); x.fillText(t, q[0], q[1] + 1); }); x.fillStyle = OR; x.font = `700 ${Math.round(r * 0.15)}px "Chakra Petch", sans-serif`; x.fillText(label, cx, cy + r * 0.78);
    };
    const tell = (cx, cy, ch, on) => { x.strokeStyle = on ? '#ff8a24' : '#4a2408'; x.lineWidth = 1.2; x.beginPath(); x.roundRect(cx - 11, cy - 6, 22, 12, 3); x.stroke(); x.fillStyle = on ? '#ffb060' : '#5a2c0a'; x.font = '700 7px "Chakra Petch", sans-serif'; x.textAlign = 'center'; x.fillText(ch, cx, cy + 0.5); };
    if (this.car === 'minnow') { dial(310, 98, 92, 18, 300 / 360, ['0', '60', '120', '180', '240', '300', '360'], ''); ['OIL', 'AMP', 'HOT', 'AIR'].forEach((t, i) => tell(168 + (i % 2) * 28, 60 + (i >> 1) * 20, t, i === 1)); } else { dial(96, 104, 80, 18, 300 / 360, ['0', '60', '120', '180', '240', '300', '360'], 'SPEED'); dial(524, 104, 80, 10, 2, ['E', '1/4', '1/2', '3/4', 'F'], 'BOOST'); ['OIL', 'AMP', 'HOT', 'BELT', 'DOOR', 'ALIEN'].forEach((t, i) => tell(200 + i * (this.car === 'dart' ? 31 : 36) + (this.car === 'dart' ? 0 : 20), 14, t, i === 3)); }
  }
  // d: v, boost, energy, missiles, tubes, steer, place, prog, rocks, warn, talk, shake, cam (the outside camera), lights (outside), s, tun (how closed-in), behind
  update(dt, d) {
    this.T += dt; this.wheel.rotation.z = -d.steer * 1.0 + Math.sin(this.T * 31) * 0.004 * d.shake; this.indiglo += ((d.boost ? 1 : 0) - this.indiglo) * (1 - Math.exp(-(d.boost ? 14 : 3) * dt));
    this.sway.lerp(V(d.steer * 0.05, d.lift * 0.03, d.boost ? 0.05 : 0), 1 - Math.exp(-5 * dt)); this.g.position.copy(this.sway).add(V((Math.random() - 0.5) * 0.03 * d.shake, this.lift0 + (Math.random() - 0.5) * 0.03 * d.shake, 0));
    // the dashboard friend leans out of the corners and wobbles on every knock
    this.bv += ((d.steer * 0.5 - this.ba) * 90 - this.bv * 3.2 + (Math.random() - 0.5) * 120 * d.shake) * Math.min(dt, 0.03); this.ba = Math.max(-0.7, Math.min(0.7, this.ba + this.bv * Math.min(dt, 0.03))); this.bob.rotation.z = this.ba; this.bob.rotation.x = Math.sin(this.T * 9) * 0.03 * (1 + d.shake * 4);
    const hw = Math.tan(this.camera.fov * Math.PI / 360) * this.camera.aspect * 0.7, bx = Math.min(0.7, hw); this.bob.position.set(-bx, bx < 0.62 ? -0.352 : -0.446, bx < 0.62 ? -0.96 : -1.02); // upright screens are narrow, so it moves in
    { const e = (v, to, k) => v + (to - v) * (1 - Math.exp(-k * dt)); this.nt = e(this.nt, this.night && this.hasNight ? 1 : 0, 5); if (d.energy >= 99.9 && this.e0 < 99.9) this.full = 2.2; this.e0 = d.energy; this.full -= dt; this.wB = e(this.wB, d.boost || this.full > 0 ? 1 : 0, d.boost ? 12 : 2.5); this.wS = e(this.wS, d.warn || d.talk || d.lock > 1 ? 1 : 0, 6); this.stack.m.material.opacity = 1 - this.nt * (1 - this.wS); }
    this.light(d); if ((this.at += dt) < 1 / 24) return; this.at = 0; this.drawDials(d); this.drawStack(d); this.drawMirror(d);
  }
  light(d) {
    const X = this.X, L = X.uL.value, C = X.uLC.value, nt = this.nt, gl = this.indiglo * (1 - 0.6 * nt), set = (i, x, y, z, r, a, b, c) => { L[i].set(x, y, z, r); C[i].set(a, b, c); }, gy = this.g.position.y;
    X.uKeyC.value.copy(U.uKeyC.value); X.uFillC.value.copy(U.uFillC.value); X.uAmbC.value.copy(U.uAmbC.value); for (const k of ['uKeyC', 'uFillC', 'uAmbC']) X[k].value.multiplyScalar(1 - 0.62 * nt); this._q.copy(d.cam.quaternion).invert(); X.uSun.value.copy(U.uSun.value).applyQuaternion(this._q);
    set(0, -0.3 * nt, -0.5 + gy, -0.8, 0.24 - 0.08 * nt, 0.5 * (1 - gl), 0.24 * (1 - gl), 0.05); set(1, 0, -0.5 + gy, -0.78, 0.42, 0.1 * gl, 0.9 * gl, 0.8 * gl); const red = d.warn ? 0.8 + 0.5 * Math.sin(this.T * 20) : 0.25 * (1 - nt); set(2, 0.86, -0.64 + gy, -0.68, 0.22, red, 0.1, 0.04);
    for (let i = 0; i < 3; i++) { const l = d.lights[i]; if (!l) { C[3 + i].set(0, 0, 0); continue; } const v = V(l.x, l.y, l.z).sub(d.cam.position).applyQuaternion(this._q), q = v.length(), k = 0.9 * l.radius * l.radius / (l.radius * l.radius + q * q); v.multiplyScalar(1.7 / Math.max(q, 0.1)); v.y = Math.max(v.y, 0.15); set(3 + i, v.x, v.y, Math.min(v.z, -0.7), 1, l.r * k, l.g * k, l.b * k); }
    for (let i = 0; i < 2; i++) { const u = ((d.s / 40 + i * 0.5) % 1 + 1) % 1, k = d.tun * 1.5 * Math.sin(u * Math.PI), a = U.uAmbC.value; set(6 + i, i ? 0.7 : -0.7, 0.75, -2.3 + u * 2.6, 0.9, k * (a.x + 0.3), k * (a.y + 0.3), k * (a.z + 0.3)); } // tunnel lamps going over
  }
  drawDials(d) {
    const { x: c, t } = this.dials, nt = this.nt, gl = this.indiglo * (1 - 0.75 * nt), aB = 1 - nt * (1 - this.wB), aD = 1 - nt, al = a => { c.globalAlpha = a; }; al(1); c.fillStyle = '#000'; c.fillRect(0, 0, 620, 192);
    if (gl > 0.02) { const g = c.createRadialGradient(310, 100, 20, 310, 100, 330); g.addColorStop(0, `rgba(50,210,188,${0.5 * gl})`); g.addColorStop(1, `rgba(20,130,140,${0.16 * gl})`); c.fillStyle = g; c.beginPath(); c.roundRect(4, 4, 612, 184, 18); c.fill(); }
    c.globalCompositeOperation = 'lighter'; if (nt < 0.01) c.drawImage(this.art, 0, 0, 620, 192); else { for (const [x0, w, a] of [[0, 184, 1], [184, 252, aD], [436, 184, aB]]) { al(a); c.drawImage(this.art, x0 * 2, 0, w * 2, 384, x0, 0, w, 192); } al(1); } c.globalCompositeOperation = 'source-over';
    if (this.hasNight) { const on = this.night, [bx, by] = NB, q = on ? '#7ff0b0' : '#ff9a3c'; c.fillStyle = on ? 'rgba(40,120,80,.45)' : 'rgba(90,46,14,.6)'; c.strokeStyle = q; c.lineWidth = 1.4; c.beginPath(); c.roundRect(bx - 23, by - 11, 46, 22, 4); c.fill(); c.stroke(); c.fillStyle = on ? '#b8ffd8' : '#ffc888'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.font = '700 8px "Chakra Petch", sans-serif'; c.fillText('NIGHT', bx, by - 4); c.fillText('PANEL', bx, by + 5); } c.textBaseline = 'alphabetic';
    const needle = (cx, cy, r, u) => { const a = (0.75 + 1.5 * Math.min(1.02, u)) * Math.PI, q = (b, k) => [cx + Math.cos(a + b) * r * k, cy + Math.sin(a + b) * r * k]; c.fillStyle = 'rgba(255,120,40,.35)'; c.beginPath(); c.moveTo(...q(0.1, 0.1)); c.lineTo(...q(0.03, 0.88)); c.lineTo(...q(-0.03, 0.88)); c.lineTo(...q(-0.1, 0.1)); c.fill(); c.fillStyle = '#ffe2bc'; c.beginPath(); c.moveTo(...q(1.4, 0.05)); c.lineTo(...q(0, 0.87)); c.lineTo(...q(-1.4, 0.05)); c.lineTo(...q(Math.PI, 0.2)); c.fill(); c.fillStyle = '#3a1a06'; c.beginPath(); c.arc(cx, cy, r * 0.13, 0, TAU); c.fill(); c.strokeStyle = OR; c.lineWidth = 2; c.stroke(); }, mono = s => `italic 700 ${s}px "Chakra Petch", sans-serif`, pl = ['1ST', '2ND', '3RD', '4TH'][d.place] || '', sp = String(Math.round(d.v)).padStart(3, '0');
    c.textAlign = 'center'; c.fillStyle = OR;
    if (this.car === 'minnow') { // one big dial in the middle of the dash, lights either side
      needle(310, 98, 92, d.v / 360);
      const n = 15, full = Math.floor((d.energy + 0.01) * 0.03) * 5; for (let i = 0; i < n; i++) { c.fillStyle = i < full ? OR : i / n < d.energy / 100 ? '#a04a12' : '#2a1404'; for (let k = 0; k < 3; k++) c.fillRect(30 + k * 34, 160 - i * 8.6 - Math.floor(i / 5) * 5, 30, 6.4); } c.fillStyle = OR; c.font = mono(14); c.fillText('BOOST', 79, 184); c.fillStyle = '#ffa850'; c.font = mono(64); c.fillText(sp, 510, 88); c.fillStyle = OR; c.font = mono(13); c.fillText('THOUSAND MPH', 510, 112); for (let i = 0; i < 20; i++) { c.fillStyle = i / 20 < Math.min(1, d.v / 320) ? (i > 16 ? '#ff4a2a' : OR) : '#2a1404'; c.fillRect(440 + i * 7, 142 - i * 0.7, 5, 8 + i * 0.7); } t.needsUpdate = true; return;
    }
    needle(96, 104, 80, d.v / 360); al(aB); needle(524, 104, 80, d.energy / 100); for (let i = 0; i < 3; i++) { c.fillStyle = d.energy + 0.01 >= (i + 1) * 100 / 3 ? '#ffb050' : '#34180a'; c.beginPath(); c.roundRect(493 + i * 22, 126, 18, 9, 2); c.fill(); } al(aD); // three charges
    c.fillStyle = '#ffa850'; c.font = mono(62); c.fillText(sp, 310, 76); c.fillStyle = OR; c.font = mono(11); c.fillText('THOUSAND MPH', 310, 92);
    const n = 30, rev = Math.min(1, d.v / 300 + (d.boost ? 0.14 : 0) + Math.sin(this.T * 20) * 0.01); for (let i = 0; i < n; i++) { const h = 8 + 16 * Math.pow(Math.min(1, i / 20), 1.4); c.fillStyle = i / n < rev ? (i > 24 ? '#ff4a2a' : i > 20 ? '#ffc060' : OR) : '#2a1404'; c.fillRect(194 + i * 7.8, 126 - h, 5.6, h); } c.strokeStyle = OD; c.lineWidth = 1; c.beginPath(); c.moveTo(194, 129); c.lineTo(427, 129); c.stroke(); al(1);
    t.needsUpdate = true;
  }
  drawStack(d) {
    const { x: c, t } = this.stack, mono = s => `italic 700 ${s}px "Chakra Petch", sans-serif`; c.fillStyle = '#000'; c.fillRect(0, 0, 300, 188); c.fillStyle = 'rgba(70,28,6,.35)'; c.fillRect(6, 6, 288, 176); c.strokeStyle = OD; c.lineWidth = 1.5; c.beginPath(); c.roundRect(5, 5, 290, 178, 8); c.stroke(); c.beginPath(); c.moveTo(108, 14); c.lineTo(108, 118); c.moveTo(14, 124); c.lineTo(286, 124); c.stroke();
    // the voice: three columns of light that move when it talks or something's wrong
    const loud = d.warn ? 0.9 : d.talk ? 0.7 : 0.08; for (let k = 0; k < 3; k++) { const h = Math.round((k === 1 ? 7 : 5) * Math.min(1, loud * (0.5 + 0.5 * Math.abs(Math.sin(this.T * 17 + k * 1.3)) + 0.2 * Math.sin(this.T * 41)))); for (let i = -7; i <= 7; i++) { if (k !== 1 && Math.abs(i) > 5) continue; c.fillStyle = Math.abs(i) <= h ? '#ff3a2a' : '#34100a'; c.fillRect(20 + k * 27, 63 + i * 6.6, 22, 5); } }
    c.fillStyle = d.warn && Math.sin(this.T * 20) > 0 ? '#ff4a2a' : OR; c.font = mono(13); c.textAlign = 'left'; c.fillText(d.warn ? 'MISSILE!' : 'ROCKS', 120, 28); c.font = mono(36); c.fillStyle = d.warn ? '#ff4a2a' : '#ffb060'; c.fillText(d.warn ? '<<<' : String(d.rocks), 120, 62); c.fillStyle = OR; c.font = mono(10); c.fillStyle = d.lock > 1 ? '#ff4a2a' : OR; c.fillText(d.lock > 1 ? 'LOCKED ON' : d.lock && Math.sin(this.T * 26) > 0 ? 'LOCKING' : 'MISSILES', 120, 80);
    for (let i = 0; i < d.tubes; i++) { c.fillStyle = i < d.missiles ? (d.lock > 1 ? '#ff5a30' : OR) : '#34180a'; const x = 120 + (i % 6) * 26; c.beginPath(); c.moveTo(x, 116); c.lineTo(x, 97); c.lineTo(x + 7, 87); c.lineTo(x + 14, 97); c.lineTo(x + 14, 116); c.fill(); }
    // the road so far
    c.strokeStyle = OD; c.lineWidth = 2; for (let i = 0; i <= 20; i++) { const x = 24 + i * 12.6; c.beginPath(); c.moveTo(x, 145); c.lineTo(x, i % 5 ? 149 : 153); c.stroke(); } c.strokeStyle = OR; c.lineWidth = 2.5; c.beginPath(); c.moveTo(24, 144); c.lineTo(276, 144); c.stroke(); c.fillStyle = '#8fc0e8'; c.beginPath(); c.arc(24, 144, 6, 0, TAU); c.fill(); c.fillStyle = '#ffc060'; c.beginPath(); c.arc(276, 144, 8, 0, TAU); c.fill(); const px = 24 + 252 * d.prog; c.fillStyle = '#fff0dc'; c.beginPath(); c.moveTo(px + 9, 134); c.lineTo(px - 7, 127); c.lineTo(px - 7, 141); c.fill();
    // the red light that sweeps
    const sx = 0.5 + 0.5 * Math.sin(this.T * 3.4); for (let i = 0; i < 20; i++) { const q = Math.max(0, 1 - Math.abs(i / 19 - sx) * 5); c.fillStyle = `rgb(${Math.round(44 + 211 * q)},${Math.round(8 + 40 * q)},${Math.round(6 + 24 * q)})`; c.fillRect(16 + i * 13.5, 162, 11, 12); }
    t.needsUpdate = true;
  }
  // the mirror: the road running away behind, and whoever is on your tail
  drawMirror(d) {
    const { x: c, t } = this.mir, a = U.uAmbC.value, h = U.uHaze.value, col = (k, o = 1) => `rgba(${[a.x, a.y, a.z].map(v => Math.round(Math.min(1, v * k) * 255)).join()},${o})`, g = c.createLinearGradient(0, 0, 0, 80); g.addColorStop(0, '#0c1830'); g.addColorStop(0.5, d.tun > 0.5 ? col(0.5) : '#1c3a5c'); g.addColorStop(1, '#0c1220'); c.fillStyle = g; c.fillRect(0, 0, 290, 80);
    const vx = 145 + d.steer * 26, vy = 36; c.strokeStyle = col(1.6, 0.75); c.lineWidth = 1.5; for (let i = 0; i < (d.tun > 0.5 ? 12 : 4); i++) { const an = d.tun > 0.5 ? i / 12 * TAU : [0.5, 0.9, 2.24, 2.64][i]; c.beginPath(); c.moveTo(vx + Math.cos(an) * 8, vy + Math.sin(an) * 5); c.lineTo(vx + Math.cos(an) * 260, vy + Math.sin(an) * 160); c.stroke(); }
    for (let i = 0; i < 4; i++) { const u = 1 - ((d.s / 40 + i / 4) % 1 + 1) % 1, r = 8 + u * u * 190; c.globalAlpha = 0.25 + u * 0.5; c.beginPath(); c.ellipse(vx, vy, r, r * 0.62, 0, 0, TAU); if (d.tun > 0.3) c.stroke(); } c.globalAlpha = 1;
    for (const b of d.behind) { const k = Math.min(3, 26 / Math.max(6, b.d)), x = vx - b.x * k * 7, y = vy + 8 * k - b.y * k * 4, w = 24 * k, hh = 11 * k; c.fillStyle = '#e8eef8'; c.beginPath(); c.roundRect(x - w / 2, y - hh / 2, w, hh, 3 * k); c.fill(); c.fillStyle = '#35597a'; c.beginPath(); c.roundRect(x - w * 0.34, y - hh * 1.05, w * 0.68, hh * 0.62, 2 * k); c.fill(); c.fillStyle = '#fff6d8'; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * w * 0.34, y, 2.6 * k, 0, TAU); c.fill(); } c.fillStyle = b.c; c.fillRect(x - w / 2, y + hh * 0.3, w, 1.6 * k); }
    t.needsUpdate = true;
  }
}
