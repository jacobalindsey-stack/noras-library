// Space Race: the cars. White, floating, wheels folded flat underneath, drawn
// as vector solids. Every upgrade is a part you can see. Local axes: +z is
// the nose, +y up, +x the driver's left.
import { THREE, Poly, V, MAT } from './gfx.js';
import { TAU } from './util.js';
import { PARTS } from './names.js';

const W = '#eef3ff', W2 = '#c4cede', GLASS = '#8fb2cc', DARK = '#76839a';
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
    grip: S.grip * (1 + lv.tires * 0.08) * (1 - bad('tire') * 0.1), pull: bad('tire') * 0.16, boost: S.boost + lv.thrust * 4, drain: 30 * (1 - lv.thrust * 0.08) * (1 + bad('plugs') * 0.35),
    charge: 0.17 - lv.blast * 0.022, reload: 0.3 - lv.blast * 0.035, power: 1 + (lv.blast > 1 ? 1 : 0), twin: lv.blast >= 2, tubes: TUBES[lv.rack], shove: 1 + lv.bumper * 0.16, steady: 1 - lv.bumper * 0.13, L: S.L, w: S.w,
  };
}

// a slice through the body: floor, sill and deck half-widths and heights
const ring = (z, a, b, c, y0, y1, y2) => [V(-a, y0, z), V(a, y0, z), V(b, y1, z), V(c, y2, z), V(-c, y2, z), V(-b, y1, z)];
const both = f => { f(1); f(-1); };

const PI2 = Math.PI / 2;
// a cabin, as plan outlines stacked upward: back pair, right side, the curved corners of the windshield, left side
const plan = (y, zb, xb, zs, xs, zf, xf) => [V(-xb, y, zb), V(xb, y, zb), V(xs, y, zs), V(xf, y, zf), V(-xf, y, zf), V(-xs, y, zs)];
function cabin(p, rings, k = 0.3) { p.loft(rings, GLASS, { k: 0.1, open1: true }); p.face(rings[rings.length - 1], W, { k }); }
const lamp = (p, x, y, z, w, h, c, k = 0.8) => p.at(x, y, z).box(w, h, 0.08, c, { k }).home();
const round = (p, x, y, z, r, c, k) => p.at(x, y, z, Math.PI / 2).cyl(r, r, 0.1, 10, c, { k }).home();

const BODY = {
  // the quick little one: after the classic Mini Cooper. Upright glass, a flat pale roof, round
  // headlamps, the wide mouth of a grille, a wheel at each corner and stripes up the bonnet
  minnow(p, glow) {
    p.loft([ring(-1.85, 0.72, 0.92, 0.86, 0.18, 0.5, 0.84), ring(-1.62, 0.88, 1.02, 0.94, 0, 0.46, 0.92), ring(0.6, 0.9, 1.04, 0.95, 0, 0.46, 0.92), ring(1.45, 0.88, 1.0, 0.88, 0, 0.44, 0.86), ring(1.76, 0.8, 0.95, 0.8, 0.08, 0.42, 0.76), ring(1.9, 0.7, 0.86, 0.72, 0.2, 0.42, 0.62)], W);
    cabin(p, [plan(0.92, -1.68, 0.86, 0.52, 0.93, 0.78, 0.7), plan(1.46, -1.44, 0.74, 0.02, 0.8, 0.24, 0.62), plan(1.56, -1.3, 0.62, -0.08, 0.68, 0.1, 0.52)], 0.5);
    p.w = 0.7;
    both(s => {
      p.wire([0.93 * s, 0.93, -0.5], [0.79 * s, 1.46, -0.56], W, 1); p.path([[0.96 * s, 0.9, -0.5], [1.05 * s, 0.46, -0.5], [1.05 * s, 0.14, -0.4], [1.05 * s, 0.14, 0.6], [1.0 * s, 0.88, 0.58]], W2, 0.7); // the door
      round(p, 0.58 * s, 0.6, 1.84, 0.17, W, 0.8); p.at(0.58 * s, 0.6, 1.9, PI2).cyl(0.22, 0.22, 0.03, 10, W2).home(); round(p, 0.26 * s, 0.33, 1.9, 0.09, W, 0.5);
      p.wire([0.13 * s, 0.94, 0.86], [0.13 * s, 0.67, 1.84], glow, 1.3); p.wire([0.28 * s, 0.94, 0.84], [0.28 * s, 0.67, 1.82], glow, 1.3); // stripes
      lamp(p, 0.72 * s, 0.6, -1.84, 0.14, 0.26, glow); p.wire([0.95 * s, 0.9, -1.5], [0.95 * s, 0.9, 0.5], W2, 0.9);
    });
    p.path([[-0.36, 0.44, 1.94], [-0.42, 0.52, 1.93], [-0.34, 0.63, 1.9], [0.34, 0.63, 1.9], [0.42, 0.52, 1.93], [0.36, 0.44, 1.94]], W, 1.3, true); for (let i = 0; i < 3; i++) p.wire([-0.38, 0.48 + i * 0.045, 1.94], [0.38, 0.48 + i * 0.045, 1.94], W2, 0.6);
    p.path([[-0.56, 0.98, -1.68], [-0.5, 1.36, -1.5], [0.5, 1.36, -1.5], [0.56, 0.98, -1.68]], W2, 0.8, true); p.path([[-0.62, 0.78, -1.87], [-0.62, 0.42, -1.89], [0.62, 0.42, -1.89], [0.62, 0.78, -1.87]], W2, 0.7); p.wire([-0.9, 0.24, -1.9], [0.9, 0.24, -1.9], W, 1.4); p.wire([-0.84, 0.26, 1.96], [0.84, 0.26, 1.96], W, 1.4);
  },
  // the all-rounder: after the classic Saab 900. A long shovel nose with a clamshell bonnet, a steep
  // windshield that wraps round, and the back sloping all the way down to a little rubber spoiler
  dart(p, glow) {
    p.loft([ring(-2.5, 0.84, 1.02, 0.92, 0.2, 0.5, 0.88), ring(-2.25, 1.0, 1.14, 1.0, 0.02, 0.46, 0.95), ring(-0.2, 1.02, 1.16, 1.05, 0, 0.44, 0.94), ring(1.05, 1.02, 1.16, 1.03, 0, 0.44, 0.9), ring(2.05, 0.97, 1.11, 0.95, 0.02, 0.4, 0.74), ring(2.5, 0.88, 1.02, 0.86, 0.14, 0.38, 0.6)], W);
    cabin(p, [plan(0.94, -2.12, 0.86, 0.62, 0.98, 1.1, 0.6), plan(1.3, -1.32, 0.78, 0.26, 0.85, 0.72, 0.5), plan(1.5, -0.72, 0.66, -0.08, 0.73, 0.34, 0.42), plan(1.55, -0.55, 0.5, -0.2, 0.55, 0.16, 0.32)], 0.26);
    p.w = 0.7;
    both(s => {
      p.wire([0.98 * s, 0.95, -0.42], [0.74 * s, 1.49, -0.5], W, 1); p.path([[0.93 * s, 0.96, -1.5], [0.76 * s, 1.36, -1.1]], W, 1.6); // the pillar, then the thick one by the slope
      p.path([[1.05 * s, 0.92, -0.42], [1.16 * s, 0.44, -0.42], [1.16 * s, 0.16, -0.3], [1.16 * s, 0.16, 0.74], [1.04 * s, 0.9, 0.8]], W2, 0.7);
      p.path([[1.04 * s, 0.9, 1.0], [1.15 * s, 0.56, 1.04], [1.12 * s, 0.5, 1.9], [1.0 * s, 0.44, 2.48]], W, 1); // the bonnet wraps over the sides
      lamp(p, 0.64 * s, 0.49, 2.5, 0.4, 0.17, W); lamp(p, 0.93 * s, 0.48, 2.42, 0.12, 0.16, glow, 0.5); lamp(p, 0.66 * s, 0.66, -2.5, 0.52, 0.2, glow, 0.75); p.wire([1.17 * s, 0.4, -2.1], [1.15 * s, 0.38, 2.0], DARK, 0.9);
      p.wire([0.36 * s, 0.9, 1.3], [0.42 * s, 0.62, 2.44], W2, 0.6);
    });
    p.path([[-0.4, 0.4, 2.53], [-0.4, 0.58, 2.5], [0.4, 0.58, 2.5], [0.4, 0.4, 2.53]], W, 1, true); both(s => p.path([[0.14 * s, 0.4, 2.54], [0.14 * s, 0.58, 2.51]], W, 1)); for (let i = 1; i < 4; i++) p.wire([-0.4, 0.4 + i * 0.045, 2.54], [0.4, 0.4 + i * 0.045, 2.54], W2, 0.5);
    p.path([[-0.66, 1.0, -2.02], [-0.56, 1.42, -0.94], [0.56, 1.42, -0.94], [0.66, 1.0, -2.02]], W2, 0.9, true); for (let i = 1; i < 4; i++) p.wire([-0.64 + i * 0.03, 1.0 + i * 0.1, -2.02 + i * 0.26], [0.64 - i * 0.03, 1.0 + i * 0.1, -2.02 + i * 0.26], DARK, 0.5);
    p.at(0, 1.0, -2.34, 0.34).box(1.86, 0.07, 0.34, W2, { k: 0.1, w: 1 }).home(); p.wire([-1.0, 0.26, -2.56], [1.0, 0.26, -2.56], W, 1.3); p.wire([-0.98, 0.26, 2.58], [0.98, 0.26, 2.58], W, 1.3);
  },
  // the big one: after the Volvo XC70. A tall wagon with broad shoulders, roof rails, tough dark
  // cladding round the wheels, a V in the bonnet and lamps that climb the back pillars
  moose(p, glow) {
    p.loft([ring(-2.85, 1.0, 1.18, 1.1, 0.24, 0.58, 1.0), ring(-2.62, 1.14, 1.28, 1.16, 0.02, 0.54, 1.08), ring(0.7, 1.14, 1.28, 1.16, 0, 0.54, 1.04), ring(1.7, 1.12, 1.26, 1.08, 0, 0.52, 0.97), ring(2.6, 1.02, 1.18, 0.96, 0.06, 0.48, 0.84), ring(2.86, 0.9, 1.08, 0.84, 0.2, 0.44, 0.72)], W);
    cabin(p, [plan(1.06, -2.74, 1.02, 0.78, 1.08, 1.16, 0.74), plan(1.62, -2.5, 0.86, -0.06, 0.9, 0.28, 0.6), plan(1.7, -2.3, 0.74, -0.2, 0.78, 0.08, 0.5)], 0.24);
    p.w = 0.7;
    both(s => {
      [-0.62, -1.72].forEach(z => p.wire([1.08 * s, 1.07, z], [0.89 * s, 1.62, z - 0.03], W, 1.2));
      p.path([[1.16 * s, 1.04, -0.62], [1.28 * s, 0.54, -0.62], [1.28 * s, 0.3, -0.5], [1.28 * s, 0.3, 0.86], [1.15 * s, 1.0, 0.86]], W2, 0.7); p.path([[1.16 * s, 1.04, -1.72], [1.28 * s, 0.54, -1.6], [1.28 * s, 0.3, -1.3], [1.28 * s, 0.3, -0.5]], W2, 0.7);
      p.path([[0.84 * s, 1.68, -2.2], [0.84 * s, 1.84, -2.1], [0.86 * s, 1.84, -0.3], [0.86 * s, 1.68, -0.15]], W, 1.7); p.wire([0.85 * s, 1.68, -1.2], [0.85 * s, 1.84, -1.2], W, 1.2); // roof rails
      for (const z of [1.72, -1.75]) p.path([[1.3 * s, 0.1, z - 0.8], [1.31 * s, 0.44, z - 0.52], [1.31 * s, 0.56, z - 0.2], [1.31 * s, 0.56, z + 0.2], [1.3 * s, 0.44, z + 0.52], [1.28 * s, 0.1, z + 0.78]], W2, 1.5); // arches
      p.at(1.28 * s, 0.17, 0).box(0.07, 0.22, 1.9, DARK, { k: 0.12 }).home(); p.wire([1.24 * s, 0.8, -2.5], [1.2 * s, 0.76, 2.2], W2, 0.8);
      p.wire([0.72 * s, 1.03, 1.2], [0.4 * s, 0.82, 2.66], W, 1.2); lamp(p, 0.72 * s, 0.58, 2.82, 0.42, 0.2, W);
      p.loft([[V(0.96 * s, 0.66, -2.9), V(1.14 * s, 0.66, -2.82), V(1.14 * s, 0.66, -2.72), V(0.96 * s, 0.66, -2.78)], [V(0.86 * s, 1.56, -2.6), V(0.96 * s, 1.52, -2.54), V(0.96 * s, 1.52, -2.46), V(0.86 * s, 1.56, -2.5)]], glow, { k: 0.7 }); // the tall lamps
    });
    p.path([[-0.34, 0.46, 2.9], [-0.42, 0.76, 2.84], [0.42, 0.76, 2.84], [0.34, 0.46, 2.9]], W, 1.3, true); p.wire([-0.38, 0.74, 2.9], [0.34, 0.48, 2.92], W, 1.5); for (let i = -1; i <= 1; i++) p.wire([i * 0.18, 0.47, 2.91], [i * 0.2, 0.75, 2.86], W2, 0.5);
    p.path([[-0.84, 1.1, -2.76], [-0.72, 1.56, -2.56], [0.72, 1.56, -2.56], [0.84, 1.1, -2.76]], W2, 0.9, true); p.path([[-0.34, 0.62, -2.9], [-0.34, 0.84, -2.88], [0.34, 0.84, -2.88], [0.34, 0.62, -2.9]], W2, 0.8, true); p.at(0, 0.3, -2.9).box(2.1, 0.22, 0.14, DARK, { k: 0.14 }).home(); p.at(0, 0.28, 2.9).box(1.8, 0.2, 0.14, DARK, { k: 0.14 }).home();
  },
};
// where parts bolt on to each body
const FIT = {
  dart: { tail: [-2.5, 0.48, 0.56], wheel: [0.98, 1.6, -1.55], pod: [1.24, 0.34, 0.9], rack: [1.6, -0.3], hood: [0.84, 1.62], nose: [2.52, 0.26, 0.84], side: [1.18, 0.34] },
  minnow: { tail: [-1.86, 0.46, 0.44], wheel: [0.9, 1.22, -1.22], pod: [1.12, 0.36, 0.5], rack: [1.62, -0.66], hood: [0.86, 1.24], nose: [1.92, 0.28, 0.66], side: [1.06, 0.34] },
  moose: { tail: [-2.88, 0.5, 0.6], wheel: [1.12, 1.72, -1.75], pod: [1.4, 0.42, 0.9], rack: [1.76, -1.15], hood: [0.94, 1.85], nose: [2.9, 0.34, 0.98], side: [1.3, 0.36] },
};
function jet(p, x, y, z, r, len, c) { // one thruster, pointing back
  p.at(x, y, z).lathe([[0.18, r * 0.62], [-len * 0.35, r * 0.8], [-len, r]], 8, W2, { open1: true, k: 0.16 });
  p.lathe([[-len * 0.55, r * 0.5], [-len * 0.56, r * 0.45]], 8, c, { k: 0.9 }); p.home();
}
// o: lv parts, glow (colour of its lights), wear
export function makeCar(id, o = {}) {
  const MT = o.road ? { fillMat: MAT.carFill, lineMat: MAT.carLine } : {};
  const lv = o.lv || stock(), glow = o.glow || '#ff9a3c', wear = o.wear || fresh(), F = FIT[id], p = new Poly(), g = new THREE.Group();
  p.w = 1; BODY[id](p, glow);
  const A = g.A = { jets: [], muzzles: [], wheels: [], rack: V(0, F.rack[0] + 0.15, F.rack[1]), glow: new THREE.Color(glow), id, spec: SPECS[id] };
  p.w = 0.55; // bolt-on parts are drawn finer than the body, so the car's own outline leads
  // a light bar along the sills
  both(s => p.wire([F.side[0] * s, F.side[1] - 0.24, -F.tail[0] * 0.5], [F.side[0] * s, F.side[1] - 0.24, F.tail[0] * 0.55], glow, 1.2));
  // boosters
  const [tz, ty, tx] = F.tail, T = lv.thrust, J = (x, y, r, len) => { jet(p, x, y, tz, r, len, glow); A.jets.push({ p: V(x, y, tz - len), r }); };
  if (T === 0) both(s => J(tx * s, ty - 0.1, 0.2, 0.42));
  else if (T === 1) both(s => { J(tx * s, ty - 0.08, 0.26, 0.6); p.at(tx * s, ty - 0.08, tz - 0.32, Math.PI / 2).cyl(0.36, 0.36, 0.1, 10, W, { k: 0.3 }).home(); });
  else if (T === 2) both(s => { J(tx * s, ty - 0.2, 0.24, 0.66); J((tx + 0.16) * s, ty + 0.34, 0.2, 0.52); });
  else { J(0, ty + 0.16, 0.44, 1.0); both(s => J((tx + 0.2) * s, ty - 0.12, 0.25, 0.7)); p.at(0, ty + 0.16, tz - 0.5, Math.PI / 2).cyl(0.56, 0.56, 0.16, 12, W, { k: 0.3 }).home(); both(s => p.wire([0.5 * s, ty + 0.16, tz - 0.5], [(tx + 0.2) * s, ty - 0.12, tz - 0.2], W2)); }
  // blasters, one each side
  const B = lv.blast, [bx, by, bz] = F.pod;
  both(s => {
    const gun = (dx, dy, len, r) => { p.at((bx + dx) * s, by + dy, bz + len / 2 - 0.4, Math.PI / 2).cyl(r, r * 0.7, len, 6, W2, { k: 0.16 }).home(); for (let i = 0; i < 2 + B; i++) p.at((bx + dx) * s, by + dy, bz - 0.1 + i * 0.24, Math.PI / 2).cyl(r * 1.5, r * 1.5, 0.05, 6, glow, { k: 0.5, w: 0.4 }).home(); A.muzzles.push(V((bx + dx) * s, by + dy, bz + len - 0.4)); };
    gun(0.02, 0, [1.1, 1.6, 1.4, 1.7][B], 0.1 + B * 0.012); if (B >= 2) gun(0.02, 0.28, 1.4, 0.1);
    if (B === 3) p.at((bx + 0.02) * s, by + 0.14, bz + 0.2).box(0.2, 0.62, 0.5, W, { k: 0.25 }).home();
  });
  // the missile rack
  const n = TUBES[lv.rack], rows = n > 3 ? 2 : 1, per = n / rows;
  p.at(0, F.rack[0] - 0.06, F.rack[1]).box(per * 0.24 + 0.14, 0.1, 0.8, W2).home(); A.tubes = [];
  for (let i = 0; i < n; i++) { const x = (i % per - (per - 1) / 2) * 0.25, y = F.rack[0] + 0.1 + Math.floor(i / per) * 0.24; p.at(x, y, F.rack[1], Math.PI / 2).cyl(0.11, 0.11, 0.95, 6, W2, { k: 0.12 }).home(); A.tubes.push(V(x, y, F.rack[1] + 0.55)); }
  // the engine shows through the hood
  const E = lv.engine, [hy, hz] = F.hood;
  if (E === 1) p.at(0, hy + 0.06, hz).box(0.56, 0.2, 0.8, W, { taper: 0.75 }).home();
  if (E >= 2) { p.at(0, hy + 0.12, hz).box(0.56, 0.34, 0.72, W2).home(); p.at(0, hy + 0.38, hz + 0.06).box(0.72, 0.2, 0.5, W, { taper: 0.9 }).home(); for (let i = -1; i <= 1; i++) p.at(i * 0.2, hy + 0.38, hz + 0.34, Math.PI / 2).cyl(0.08, 0.08, 0.06, 6, glow, { k: 0.5 }).home(); }
  if (E === 3) both(s => { for (let i = 0; i < 3; i++) p.path([[0.3 * s, hy + 0.1, hz - 0.2 + i * 0.22], [0.62 * s, hy + 0.2, hz - 0.3 + i * 0.22], [0.74 * s, hy + 0.06, hz - 0.5 + i * 0.22]], W, 1.6); });
  // bumpers
  const M = lv.bumper, [nz, ny, nw] = F.nose;
  if (M >= 1) { p.at(0, ny, nz + 0.16).box(nw * 2, 0.12, 0.12, W, { k: 0.35 }).home(); both(s => { p.wire([nw * 0.6 * s, ny, nz - 0.1], [nw * 0.6 * s, ny, nz + 0.14], W2); p.path([[nw * 0.55 * s, ny, nz + 0.16], [nw * 0.5 * s, ny + 0.3, nz + 0.1], [0, ny + 0.32, nz + 0.12]], W, 1.4); }); }
  if (M >= 2) both(s => p.at((F.side[0] + 0.12) * s, F.side[1] + 0.04, 0).box(0.1, 0.14, -F.tail[0] * 1.2, W, { k: 0.35 }).home());
  if (M >= 3) p.loft([[V(-nw * 1.15, ny - 0.24, nz + 0.1), V(nw * 1.15, ny - 0.24, nz + 0.1), V(nw * 1.15, ny + 0.2, nz + 0.1), V(-nw * 1.15, ny + 0.2, nz + 0.1)], [V(-nw * 0.5, ny - 0.26, nz + 0.5), V(nw * 0.5, ny - 0.26, nz + 0.5), V(nw * 0.4, ny + 0.02, nz + 0.42), V(-nw * 0.4, ny + 0.02, nz + 0.42)]], W, { k: 0.3 });
  // dents: crumple lines and a hanging bumper
  const body = p; if (wear.dents > 0.5) { const d = (x, y, z) => body.path([[x, y, z], [x * 1.01, y + 0.12, z + 0.22], [x * 0.98, y - 0.05, z + 0.34], [x * 1.01, y + 0.1, z + 0.55]], '#ffb0a0', 1.1); d(F.side[0] * 1.01, F.side[1] + 0.1, -0.9); d(-F.side[0] * 1.01, F.side[1] + 0.06, 0.4); p.wire([-nw, ny - 0.05, nz + 0.06], [nw, ny - 0.34, nz + 0.12], W, 2); }
  g.bodyMesh = p.mesh(MT); g.add(g.bodyMesh);
  // wheels: flat discs underneath, each its own piece so it can spin, wobble and go flat
  const [wx, zf, zr] = F.wheel, big = id === 'moose' ? 1.14 : id === 'minnow' ? 0.84 : 1;
  [[wx, zf], [-wx, zf], [wx, zr], [-wx, zr]].forEach(([x, z], i) => {
    const q = new Poly(), flat = wear.tire > 0.5 && i === 1, r = 0.54 * big, h = flat ? 0.1 : 0.22;
    q.w = 0.75; q.cyl(r, r, h, 12, W2, { k: 0.14 }); q.at(0, -h * 0.5 - 0.01, 0).cyl(r * 0.5, r * 0.5, 0.04, 6, W, { k: 0.3 }).home();
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI; q.wire([Math.cos(a) * r * 0.9, -h / 2 - 0.02, Math.sin(a) * r * 0.9], [-Math.cos(a) * r * 0.9, -h / 2 - 0.02, -Math.sin(a) * r * 0.9], DARK, 0.8); }
    for (let k = 0; k <= lv.tires; k++) { const rr = r * (0.72 + k * 0.14); q.path(Array.from({ length: 12 }, (_, j) => [Math.cos(j / 12 * TAU) * rr, -h / 2 - 0.05 - (lv.tires > 1 ? k * 0.05 : 0), Math.sin(j / 12 * TAU) * rr]), flat ? '#ff6a5a' : glow, 0.9, true); }
    const w = new THREE.Group(), m = q.mesh(MT); w.add(m); w.position.set(x, -0.2, z); w.spin = m; w.flat = flat; if (flat) { w.rotation.z = 0.35; w.position.y = -0.34; }
    const st = new Poly(); st.box(0.1, 0.24, 0.1, DARK).home(); const sm = st.mesh(MT); sm.position.y = 0.14; w.add(sm); w.base = w.position.clone(); g.add(w); A.wheels.push(w);
  });
  return g;
}
export function spinWheels(car, t, v = 0, steer = 0) { car.A.wheels.forEach((w, i) => { w.spin.rotation.y = t * (2 + v * 0.03) * (i % 2 ? -1 : 1); if (!w.flat) { w.rotation.z = -steer * 0.28; w.position.y = w.base.y + Math.sin(t * 3.1 + i * 1.7) * 0.025; } }); }

// ------------------------------------------------------------------ the cockpit
// A late-80s, early-90s dashboard: a deep black binnacle wrapped round the
// driver, orange readouts, a night panel switch, a blue-green backlight that
// floods the dials on a boost, and a red light that sweeps when it talks.
const OR = '#ff8a24', OD = '#7a3a08';
export class Cockpit {
  constructor(car, lv = stock()) {
    this.car = car;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 20); this.g = new THREE.Group(); this.scene.add(this.g);
    const fm = MAT.newFill({ far: true, amb: 0.9 }), lm = MAT.newLine({ far: true, near: 1.6, w: 0.85 }), p = new Poly(), wide = car === 'moose' ? 1.1 : car === 'minnow' ? 0.94 : 1, X = '#8d99ab', Y = '#56616f';
    p.fillK = 0.075;
    // windshield pillars, the roof edge, the dash top and the binnacle
    both(s => p.loft([[V(1.16 * s * wide, -0.5, -1.25), V(1.28 * s * wide, -0.5, -1.25), V(1.28 * s * wide, -0.5, -1.15), V(1.16 * s * wide, -0.5, -1.15)], [V(0.8 * s * wide, 0.66, -0.66), V(0.9 * s * wide, 0.66, -0.66), V(0.9 * s * wide, 0.66, -0.56), V(0.8 * s * wide, 0.66, -0.56)]], X));
    p.face([[-0.95 * wide, 0.62, -0.7], [0.95 * wide, 0.62, -0.7], [1.0 * wide, 0.8, -0.3], [-1.0 * wide, 0.8, -0.3]], X);
    const dash = [[-1.5, -0.5, -1.3], [1.5, -0.5, -1.3], [1.5, -0.47, -0.98], [-1.5, -0.47, -0.98]].map(q => [q[0] * wide, q[1], q[2]]); p.face(dash, X);
    p.face([[-1.5 * wide, -0.47, -0.98], [1.5 * wide, -0.47, -0.98], [1.5 * wide, -1.1, -0.86], [-1.5 * wide, -1.1, -0.86]], Y);
    // the hood round the dials, and the centre stack turned towards the driver
    p.loft([[V(-0.5, -0.37, -1.04), V(0.5, -0.37, -1.04), V(0.54, -0.42, -1.04), V(-0.54, -0.42, -1.04)], [V(-0.56, -0.35, -0.86), V(0.56, -0.35, -0.86), V(0.6, -0.375, -0.86), V(-0.6, -0.375, -0.86)]], X);
    both(s => p.face([[0.54 * s, -0.4, -0.97], [0.6 * s, -0.375, -0.86], [0.56 * s, -0.78, -0.84], [0.52 * s, -0.78, -0.95]], X));
    p.loft([[V(0.6, -0.42, -0.94), V(1.16, -0.42, -0.84), V(1.16, -0.5, -0.84), V(0.6, -0.5, -0.94)], [V(0.58, -0.96, -0.86), V(1.12, -0.96, -0.74), V(1.12, -1.0, -0.74), V(0.58, -1.0, -0.86)]], Y);
    for (let i = 0; i < 6; i++) p.wire([-1.4 * wide, -0.56 - i * 0.03, -0.965], [-0.7, -0.56 - i * 0.03, -0.965], Y, 0.7);
    // the hood of the car, seen over the dash
    p.path([[-0.9 * wide, -0.46, -1.35], [-0.72 * wide, -0.52, -2.5], [0.72 * wide, -0.52, -2.5], [0.9 * wide, -0.46, -1.35]], '#c4cede', 1); p.wire([0, -0.46, -1.35], [0, -0.52, -2.5], Y, 0.8);
    if (lv.engine >= 1) p.at(0, -0.46, -1.75).box(0.34, 0.12, 0.5, '#c4cede').home();
    this.g.add(p.mesh({ fillMat: fm, lineMat: lm }));
    // the wheel: three spokes, flat-bottomed, with a grip for each trigger
    const w = new Poly(); w.fillK = 0.1; w.w = 0.8; const R = 0.27, pts = Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return V(Math.cos(a) * R, Math.max(-0.24, Math.sin(a) * R), 0); }), inn = pts.map(q => q.clone().multiplyScalar(0.87).setZ(0.012));
    for (let i = 0; i < 20; i++) w.face([pts[i], pts[(i + 1) % 20], inn[(i + 1) % 20], inn[i]], X, { keep: false });
    w.box(0.2, 0.12, 0.03, X); both(s => w.loft([[V(0.1 * s, 0.03, 0), V(0.1 * s, -0.03, 0), V(0.1 * s, -0.03, 0.01), V(0.1 * s, 0.03, 0.01)], [V(0.27 * s, 0.02, 0), V(0.27 * s, -0.03, 0), V(0.27 * s, -0.03, 0.01), V(0.27 * s, 0.02, 0.01)]], Y)); w.wire([0, -0.06, 0.01], [0, -0.23, 0.01], Y, 1.5); both(s => w.at(0.24 * s, 0.1, 0.02).box(0.05, 0.05, 0.03, OR, { k: 0.5 }).home());
    this.wheel = new THREE.Group(); this.wheel.add(w.mesh({ fillMat: fm, lineMat: lm })); this.wheel.position.set(0, -0.735, -0.66); this.wheel.rotation.x = -0.32; this.g.add(this.wheel);
    // two lit screens: the dials, and the stack beside them
    const scr = (w_, h_, cw, ch) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const t = new THREE.CanvasTexture(c); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; const m = new THREE.Mesh(new THREE.PlaneGeometry(w_, h_), new THREE.MeshBasicMaterial({ map: t, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); m.renderOrder = 3; this.g.add(m); return { c, x: c.getContext('2d'), t, m }; };
    this.dials = scr(1.0, 0.31, 620, 192); this.dials.m.position.set(0, -0.575, -0.945); this.dials.m.rotation.x = -0.16;
    this.stack = scr(0.5, 0.42, 300, 252); this.stack.m.position.set(0.875, -0.7, -0.8); this.stack.m.rotation.set(-0.14, -0.2, 0);
    this.night = false; this.lift0 = 0.2; this.T = 0; this.at = 0; this.indiglo = 0; this.sway = V(); this.cracks = null; this.bugs = null;
  }
  setBugs(n) { // a dirty windshield
    if (this.bugs) { this.bugs.removeFromParent(); this.bugs = null; } if (n < 0.5) return;
    const p = new Poly(); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9 * n; i++) { const x = (r() - 0.5) * 1.5, y = (r() - 0.35) * 0.8, k = 5 + Math.floor(r() * 3), q = 0.02 + r() * 0.03; for (let j = 0; j < k; j++) { const a = j / k * TAU + r(); p.wire([x, y, -1], [x + Math.cos(a) * q, y + Math.sin(a) * q, -1], '#7fae6a', 1); } p.wire([x, y - q, -1], [x + 0.01, y - q - r() * 0.08, -1], '#7fae6a', 0.8); }
    this.bugs = p.mesh({ lineMat: MAT.newLine({ far: true, near: 1.2 }) }); this.g.add(this.bugs);
  }
  update(dt, d) { // d: v, boost, energy, missiles, tubes, steer, place, prog, rocks, warn, talk, shake
    this.T += dt; this.wheel.rotation.z = -d.steer * 1.0 + Math.sin(this.T * 31) * 0.004 * d.shake; this.indiglo += ((d.boost ? 1 : 0) - this.indiglo) * (1 - Math.exp(-(d.boost ? 14 : 3) * dt));
    this.sway.lerp(V(d.steer * 0.05, d.lift * 0.03, d.boost ? 0.05 : 0), 1 - Math.exp(-5 * dt)); this.g.position.copy(this.sway).add(V((Math.random() - 0.5) * 0.03 * d.shake, this.lift0 + (Math.random() - 0.5) * 0.03 * d.shake, 0));
    if ((this.at += dt) < 1 / 24) return; this.at = 0; this.drawDials(d); this.drawStack(d);
  }
  drawDials(d) {
    const { x: c, t } = this.dials, gl = this.indiglo; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, 620, 192);
    if (gl > 0.02) { const g = c.createRadialGradient(310, 100, 20, 310, 100, 330); g.addColorStop(0, `rgba(60,230,205,${0.5 * gl})`); g.addColorStop(1, `rgba(20,120,130,${0.1 * gl})`); c.fillStyle = g; c.beginPath(); c.roundRect(4, 4, 612, 184, 18); c.fill(); }
    const dial = (cx, cy, r, u, label, n, hot) => {
      c.lineCap = 'butt'; c.strokeStyle = OD; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r, 0.75 * Math.PI, 2.25 * Math.PI); c.stroke();
      for (let i = 0; i <= n; i++) { const a = (0.75 + 1.5 * i / n) * Math.PI, k = i % 2 ? 0.88 : 0.8; c.strokeStyle = i / n > hot ? '#ff4a2a' : OR; c.lineWidth = i % 2 ? 2 : 3.5; c.beginPath(); c.moveTo(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k); c.lineTo(cx + Math.cos(a) * r * 0.97, cy + Math.sin(a) * r * 0.97); c.stroke(); }
      const a = (0.75 + 1.5 * Math.min(1.02, u)) * Math.PI; c.strokeStyle = '#ffd2a0'; c.lineWidth = 5; c.beginPath(); c.moveTo(cx - Math.cos(a) * 10, cy - Math.sin(a) * 10); c.lineTo(cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.84); c.stroke(); c.fillStyle = OR; c.beginPath(); c.arc(cx, cy, 6, 0, TAU); c.fill();
      c.font = '700 15px "B612 Mono", monospace'; c.textAlign = 'center'; c.fillText(label, cx, cy + r * 0.72);
    };
    if (this.car === 'minnow') { // one big dial in the middle of the dash, a row of switches either side
      dial(310, 98, 92, d.v / 330, '', 16, 0.8); c.fillStyle = '#000'; c.fillRect(258, 112, 104, 46); c.fillStyle = OR; c.textAlign = 'center'; c.font = '700 44px "B612 Mono", monospace'; c.fillText(String(Math.round(d.v)).padStart(3, '0'), 310, 150);
      const n = 12; for (let i = 0; i < n; i++) { c.fillStyle = i / n < d.energy / 100 ? OR : '#2a1404'; c.fillRect(30, 160 - i * 11, 46, 8); c.fillRect(86, 160 - i * 11, 46, 8); } c.fillStyle = OR; c.font = '700 15px "B612 Mono", monospace'; c.fillText('BOOST', 81, 186); c.font = '700 64px "B612 Mono", monospace'; c.fillText(['1ST', '2ND', '3RD', '4TH'][d.place] || '', 520, 108); c.font = '700 15px "B612 Mono", monospace'; c.fillText('THOUSAND MPH', 520, 150); t.needsUpdate = true; return;
    }
    dial(96, 104, 78, d.v / 330, 'SPEED', 16, 0.8);
    if (!this.night) { dial(524, 104, 78, d.energy / 100, 'BOOST', 10, 2); }
    c.fillStyle = OR; c.textAlign = 'center'; c.font = '700 78px "B612 Mono", monospace'; c.fillText(String(Math.round(d.v)).padStart(3, '0'), 310, 84); c.font = '700 15px "B612 Mono", monospace'; c.fillText('THOUSAND MPH', 310, 108);
    if (!this.night) { const n = 22, rev = Math.min(1, d.v / 290 + (d.boost ? 0.16 : 0) + Math.sin(this.T * 20) * 0.01); for (let i = 0; i < n; i++) { c.fillStyle = i / n < rev ? (i > 17 ? '#ff4a2a' : OR) : '#2a1404'; c.fillRect(194 + i * 10.6, 124 + (i < 16 ? (16 - i) * 0.7 : 0), 8, 24 - (i < 16 ? (16 - i) * 0.7 : 0)); } c.fillStyle = OR; c.font = '700 20px "B612 Mono", monospace'; c.fillText(['1ST', '2ND', '3RD', '4TH'][d.place] || '', 310, 176); }
    t.needsUpdate = true;
  }
  drawStack(d) {
    const { x: c, t } = this.stack; c.fillStyle = '#000'; c.fillRect(0, 0, 300, 252); c.strokeStyle = OD; c.lineWidth = 2; c.beginPath(); c.roundRect(4, 4, 292, 244, 10); c.stroke();
    // the voice: three columns of light that move when it talks or something's wrong
    const loud = d.warn ? 0.9 : d.talk ? 0.7 : 0.08; for (let k = 0; k < 3; k++) { const h = Math.round((k === 1 ? 7 : 5) * Math.min(1, loud * (0.5 + 0.5 * Math.abs(Math.sin(this.T * 17 + k * 1.3)) + 0.2 * Math.sin(this.T * 41)))); for (let i = -7; i <= 7; i++) { if (k !== 1 && Math.abs(i) > 5) continue; c.fillStyle = Math.abs(i) <= h ? '#ff3a2a' : '#2a0a06'; c.fillRect(26 + k * 26, 74 + i * 8, 20, 6); } }
    c.fillStyle = d.warn && Math.sin(this.T * 20) > 0 ? '#ff4a2a' : OR; c.font = '700 17px "B612 Mono", monospace'; c.textAlign = 'left'; c.fillText(d.warn ? 'MISSILE!' : 'ROCKS', 124, 34); c.font = '700 40px "B612 Mono", monospace'; c.fillText(d.warn ? '<<<' : String(d.rocks), 124, 76);
    for (let i = 0; i < d.tubes; i++) { c.fillStyle = i < d.missiles ? OR : '#2a1404'; const x = 124 + (i % 6) * 26; c.beginPath(); c.moveTo(x, 126); c.lineTo(x, 102); c.lineTo(x + 8, 92); c.lineTo(x + 16, 102); c.lineTo(x + 16, 126); c.fill(); }
    // the road so far
    c.strokeStyle = OR; c.lineWidth = 3; c.beginPath(); c.moveTo(24, 176); c.lineTo(276, 176); c.stroke(); c.fillStyle = OR; c.beginPath(); c.arc(24, 176, 7, 0, TAU); c.arc(276, 176, 9, 0, TAU); c.fill(); const px = 24 + 252 * d.prog; c.fillStyle = '#fff0dc'; c.beginPath(); c.moveTo(px + 10, 162); c.lineTo(px - 8, 153); c.lineTo(px - 8, 171); c.fill();
    // the red light that sweeps
    const sx = 0.5 + 0.5 * Math.sin(this.T * 3.4); for (let i = 0; i < 14; i++) { const q = Math.max(0, 1 - Math.abs(i / 13 - sx) * 5); c.fillStyle = `rgb(${Math.round(40 + 215 * q)},${Math.round(8 + 40 * q)},${Math.round(6 + 24 * q)})`; c.fillRect(24 + i * 18.2, 212, 15, 14); }
    t.needsUpdate = true;
  }
}
