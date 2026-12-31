// Christmas Dash: the Sled Run, a secret downhill dash at the North Pole.
// It's found by tapping the little sled in the snow on the title screen three
// times; after that it stays in Games.
//
// Santa finds the wooden sled he rode as a boy behind the workshop, Elfy hops
// on the front, and they fall off the top of the world: down through the pine
// forest (hop the logs, jump the frozen creek), into the ice cave (ride the
// walls all the way round, upside down), straight through the toy workshop
// (presents everywhere), then down the mountain with a snowball the size of a
// house rolling after them, off the ice cliff, where the reindeer catch the
// sled in midair. Crashing never ends it: Santa tumbles into the snow and
// keeps going.
//
// The sled rides a track. s is the distance along it, a the angle round its
// trough (0 at the bottom, + to the right). The trough is the inside of a
// circle of radius R; in the cave it closes into a full tube. Steering pushes
// a round the circle, gravity pulls it back to the bottom, and bends in the
// track fling the sled up the outside wall.
//
// Points: candy canes 10, presents 100, golden bells 250, the letters J O L L Y
// 500 each (all five: 2,500 more), snowmen and present piles to smash, barrel
// rolls in the cave, big air, and a bonus for a run with no tumbles.
import { THREE, Geo, T, MAT, makeSky, makeSnow, Puffs, haloTexture, labelSprite } from './gfx.js';
import { makeSanta, animSanta, makeMrsClaus, makeElfy, makeElf, animElf, CREW, makeReindeer, animReindeer, makePresent, GIFT_COLORS, caneGeo, makeTree } from './models.js';
import { S, Wind, Runners, Rumble, setListener, setReverb } from './audio.js';
import { playSong, setTempo, setKey } from './music.js';
import { clamp, lerp, damp, rng, isTouch, el, fbm, smooth } from './util.js';
import { holdButton } from './input.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = new THREE.Vector3(0, 1, 0);
const _col = new THREE.Color(), _x = V(), _z = V(), _sv = V(), _a = V(), _b = V(), _c = V(), _d = V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
export const TAU = Math.PI * 2;
export const wrapA = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

// ------------------------------------------------------------------ the track
// each stretch: length (m), turn over it (degrees, + = left), drop per metre, kind
const KINDS = {
  start: { R: 9, tm: 1.05, surf: 'snow', vc: 32 },
  forest: { R: 9, tm: 1.05, surf: 'snow', vc: 42 },
  yard: { R: 9, tm: 1.0, surf: 'snow', vc: 38 },
  cave: { R: 6, tm: Math.PI, surf: 'ice', tube: true, vc: 46 },
  hall: { R: 7, tm: 0.95, surf: 'wood', vc: 38, bare: true },
  chase: { R: 10, tm: 1.1, surf: 'snow', vc: 50 },
  ramp: { R: 8, tm: 0.9, surf: 'snow', vc: 0 },
};
const KN = Object.keys(KINDS);
// another mountain brings its own kinds of track (midnight.js); bare = no trees beside it
export function addKinds(o) { for (const k in o) if (!KINDS[k]) { KINDS[k] = o[k]; KN.push(k); } }
export const OFF = 40; // the track starts this far behind s = 0, under the shed
const SEGS = [
  [OFF, 0, 0.02, 'start'],
  [50, 0, 0.12, 'start'],
  [150, 30, 0.2, 'forest'],
  [130, -55, 0.22, 'forest'],
  [80, 0, 0.17, 'forest'],
  [150, 50, 0.24, 'forest'],
  [90, -15, 0.2, 'forest'],
  [110, 0, 0.18, 'cave'],
  [170, 75, 0.2, 'cave'],
  [170, -85, 0.2, 'cave'],
  [80, 0, 0.14, 'cave'],
  [40, 0, 0.12, 'yard'],
  [200, 0, 0.1, 'hall'],
  [40, 0, 0.16, 'yard'],
  [200, -40, 0.26, 'chase'],
  [190, 60, 0.28, 'chase'],
  [180, -50, 0.3, 'chase'],
  [130, 10, 0.3, 'chase'],
  [36, 0, -0.36, 'ramp'],
];
// kickers: the track rises over `up` metres to `h`, then drops away at `lip`;
// a gap has no floor (the frozen creek)
const KICKERS = [
  { lip: 352, up: 9, h: 1.5, gap: 26 },
  { lip: 1560, up: 7, h: 1.2 },
  { lip: 1760, up: 7, h: 1.3 },
  { lip: 1950, up: 7, h: 1.2 },
];
const ZONES = { cave0: 650, cave1: 1180, hall0: 1220, hall1: 1420, chase0: 1460 };

export function newFrame() { return { C: V(), t: V(), r: V(), u: V(), R: 9, tm: 1, k: 1, kind: KINDS.forest, kap: 0, pit: 0, yaw: 0, bump: 0, gap: false, tube: false, loop: 0 }; }

// a stretch can carry a loop-the-loop: { loop: 1, lat: how far it slides sideways, so the way out misses the way in }
export class Track {
  constructor(C) {
    const raw = []; C.segs.forEach(([len, turn, grade, kind, o]) => {
      let sum = 0; const w = i => { const u = (i + 0.5) / len; return smooth(Math.min(1, u / 0.18)) * smooth(Math.min(1, (1 - u) / 0.18)); };
      if (o && o.loop) for (let i = 0; i < len; i++) sum += w(i);
      for (let i = 0; i < len; i++) raw.push({ k: turn * Math.PI / 180 / len, g: grade, kind, up: sum ? w(i) / sum * TAU : 0, lat: sum ? (o.lat || 0) * w(i) / sum : 0, loop: sum ? w(i) : 0 });
    });
    raw.push({ ...raw[raw.length - 1] });
    const N = this.N = raw.length; this.L = N - 1;
    const sm = (get, w) => { const o = new Float32Array(N); for (let i = 0; i < N; i++) { let s = 0; for (let j = -w; j <= w; j++) s += get(raw[clamp(i + j, 0, N - 1)]); o[i] = s / (2 * w + 1); } return o; };
    this.KAP = sm(q => q.k, 22); const gr = sm(q => q.g, 12);
    this.RR = sm(q => KINDS[q.kind].R, 10);
    this.KIND = new Uint8Array(N); this.TM = new Float32Array(N);
    const tmOpen = sm(q => KINDS[q.kind].tube ? 1.05 : KINDS[q.kind].tm, 8);
    for (let i = 0; i < N; i++) { const k = raw[i].kind; this.KIND[i] = KN.indexOf(k); this.TM[i] = KINDS[k].tube ? Math.PI : tmOpen[i]; }
    this.P = new Float32Array(N * 3); this.YAW = new Float32Array(N); this.PIT = new Float32Array(N);
    this.LOOP = new Float32Array(N);
    let x = 0, y = 0, z = 0, yaw = 0, over = 0;
    for (let i = 0; i < N; i++) {
      over -= raw[i].up; this.LOOP[i] = raw[i].loop;
      const p = Math.atan(gr[i]) + over;
      this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z; this.YAW[i] = yaw; this.PIT[i] = p;
      yaw += this.KAP[i];
      x += Math.sin(yaw) * Math.cos(p); z += Math.cos(yaw) * Math.cos(p); y -= Math.sin(p);
      if (raw[i].lat) { x -= Math.cos(yaw) * raw[i].lat; z += Math.sin(yaw) * raw[i].lat; }
    }
    this.BUMP = new Float32Array(N); this.GAP = new Uint8Array(N);
    C.kickers.forEach(K => {
      const lip = K.lip + OFF;
      for (let i = Math.max(0, lip - K.up); i <= lip; i++) this.BUMP[i] = K.h * smooth((i - (lip - K.up)) / K.up);
      if (K.gap) for (let i = lip + 1; i < lip + K.gap; i++) this.GAP[i] = 1;
    });
    this.L = N - 1 - OFF; this.S0 = -OFF;
    this.F = newFrame();
  }
  at(s, F = this.F) {
    s = clamp(s + OFF, 0, this.N - 1.001); const i = Math.floor(s), f = s - i, j = i + 1, P = this.P;
    F.C.set(lerp(P[i * 3], P[j * 3], f), lerp(P[i * 3 + 1], P[j * 3 + 1], f), lerp(P[i * 3 + 2], P[j * 3 + 2], f));
    const yaw = lerp(this.YAW[i], this.YAW[j], f), p = lerp(this.PIT[i], this.PIT[j], f);
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(p), cp = Math.cos(p);
    F.t.set(sy * cp, -sp, cy * cp); F.r.set(-cy, 0, sy); F.u.set(sy * sp, cp, cy * sp);
    F.R = lerp(this.RR[i], this.RR[j], f); F.tm = lerp(this.TM[i], this.TM[j], f);
    F.kap = lerp(this.KAP[i], this.KAP[j], f); F.pit = p; F.yaw = yaw;
    F.bump = lerp(this.BUMP[i], this.BUMP[j], f) * (this.BUMP[j] > 0 || f < 0.05 ? 1 : 1 - f);
    const n = f < 0.5 ? i : j; F.gap = this.GAP[n] === 1; F.k = this.KIND[n]; F.kind = KINDS[KN[F.k]]; F.tube = !!F.kind.tube; F.kname = KN[F.k]; F.loop = lerp(this.LOOP[i], this.LOOP[j], f);
    return F;
  }
  // a point on the surface at angle a, h above it (along the surface normal)
  pt(F, a, h, out) {
    const R = F.R, sa = Math.sin(a), ca = Math.cos(a), b = F.bump + h;
    return out.copy(F.C).addScaledVector(F.r, (R - b) * sa).addScaledVector(F.u, R * (1 - ca) + b * ca);
  }
  normal(F, a, out) { return out.copy(F.u).multiplyScalar(Math.cos(a)).addScaledVector(F.r, -Math.sin(a)); }
}

// a matrix that stands a thing at pos with its up along `up`, facing `fwd`
export function orient(pos, up, fwd, s = 1, out = new THREE.Matrix4()) {
  _z.copy(fwd).addScaledVector(up, -fwd.dot(up)).normalize();
  _x.crossVectors(up, _z);
  out.makeBasis(_x, up, _z); out.scale(_sv.set(s, s, s)); out.setPosition(pos); return out;
}
// a cylinder from a to b
export function bar(a, b, r) {
  const d = _a.subVectors(b, a), L = d.length();
  _q.setFromUnitVectors(UP, d.multiplyScalar(1 / (L || 1)));
  return new THREE.Matrix4().compose(_b.addVectors(a, b).multiplyScalar(0.5), _q, _sv.set(r, L, r));
}
export const BULBS = ['#ff3040', '#ffd040', '#40a0ff', '#ff70d0', '#60ff80'];

// the ground beside the track, as a height at lateral distance d (m)
export function groundAt(TK, F, d) {
  const am = Math.min(F.tm, Math.PI), lipK = clamp((2.4 - am) / 1.2, 0, 1);
  const dRim = F.R * Math.sin(am) + 4.5 * lipK, yRim = F.C.y + F.R * (1 - Math.cos(am)) + F.bump * 0 - 0.3 * lipK;
  const s = F.s || 0, ad = Math.abs(d), out = ad - dRim;
  if (F.tube) return { y: F.C.y + 2 * F.R + 4 + Math.max(0, 28 - ad * 0.22) + fbm(d * 0.03, s * 0.03) * 10, inner: false, rock: true };
  if (out < 0 && !F.gap) return { y: yRim, inner: true, dRim };
  let side = 0.12, bumpy = 26;
  if (F.kname === 'chase' || F.kname === 'ramp') side = d < 0 ? -0.45 : 0.28;
  if (F.kname === 'hall' || F.kname === 'yard') { side = 0.02; bumpy = out < 24 ? 0 : 10; }
  let y = yRim + out * side + (fbm(d * 0.02 + 7, s * 0.02) - 0.45) * clamp(out / 30, 0, 1) * bumpy;
  if (F.gap) y -= 13 * clamp(1 - ad / 32, 0, 1);
  return { y, inner: false, dRim };
}

// ------------------------------------------------------------------ the world (built once, kept for the next run)
// Only one mountain is kept at a time (an iPad's memory is small): going to the other one clears this one away.
let WORLD = null;
export function getWorld(C) {
  if (WORLD && WORLD.id !== C.id) { clearWorld(WORLD); WORLD = null; }
  return WORLD || (WORLD = buildWorld(C));
}
function clearWorld(W) {
  W.scene.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.isSprite) o.geometry.dispose();
    if (o.isSprite && o.material.map && o.material.map !== haloTexture()) o.material.map.dispose();
    if (o.userData.own && o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
  });
  W.scene.clear();
}
function buildWorld(C) {
  const sc = new THREE.Scene(), TK = new Track(C), W = { id: C.id, scene: sc, track: TK, chunks: [], tick: [] };
  const ground = C.ground || groundAt, surf = C.surf || surfCol, deco = C.decorate || decorate, ROW = C.row || 1.5, GROW = C.groundRow || 3;
  const F = newFrame(), P = V(), Q = V(), N = V();
  const R = rng(1847);
  // ---- light: night sky, a moon that casts the sled's shadow, the sled's own lantern
  W.hemi = new THREE.HemisphereLight('#8a90ff', '#5a5a9a', 1.0); sc.add(W.hemi);
  W.moon = new THREE.DirectionalLight('#c8d0ff', 1.2); W.moon.castShadow = true;
  W.moon.shadow.mapSize.set(1024, 1024); const sh = W.moon.shadow.camera; sh.left = sh.bottom = -9; sh.right = sh.top = 9; sh.near = 1; sh.far = 60; W.moon.shadow.bias = -0.0015;
  sc.add(W.moon); sc.add(W.moon.target);
  W.lamp = new THREE.PointLight('#ffc070', 7, 18, 1.8); sc.add(W.lamp);
  W.fill = new THREE.PointLight('#8ac8ff', 0, 30, 1.6); sc.add(W.fill);
  W.fog = new THREE.FogExp2('#1a2058', 0.0042); sc.fog = W.fog;
  W.sky = makeSky(C.sky || { top: '#04071f', mid: '#141a5a', horizon: '#3a4a9a', moonDir: [-0.3, 0.5, -0.81], aur1: '#3affa0', aur2: '#ff5ab0' }); sc.add(W.sky);
  W.snow = makeSnow(1600, 90); sc.add(W.snow);
  const trackMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const groundMat = MAT.vc;
  // ---- the track surface, in chunks so the iPad only draws what's in view
  const NA = 28, col = new THREE.Color(), c2 = new THREE.Color();
  for (let c0 = TK.S0; c0 < TK.L; c0 += 60) {
    const pos = [], cols = [], idx = [], uvs = []; let prevS = -999, rowStart = -1, rowLen = 0, ring = 0;
    const own = C.trackMat ? C.trackMat(TK.at(Math.min(c0 + 30, TK.L - 1), F)) : null, NC = C.cols || NA; // a stretch with a surface of its own (the northern lights)
    const g = new Geo(10 + c0, 0.04), glow = new Geo(20 + c0, 0); // decorations in this chunk
    for (let s = c0; s <= Math.min(TK.L, c0 + 60) + 0.01; s += ROW) {
      const ss = Math.min(s, TK.L - 0.01); TK.at(ss, F);
      if (F.gap) { prevS = -999; continue; }
      const tube = F.tm > 3.0, am = tube ? Math.PI : F.tm, lipK = tube ? 0 : clamp((2.4 - am) / 1.2, 0, 1);
      const base = pos.length / 3, kn = F.kname, stripe = (kn === 'start' || kn === 'chase' || kn === 'ramp') && Math.floor(ss / 3) % 2 === 0;
      const push = (p, c, x = 0) => { pos.push(p.x, p.y, p.z); cols.push(c.r, c.g, c.b); if (own) uvs.push(x, ss); };
      // left lips, the trough, right lips
      const lip = (sgn, k) => {
        TK.pt(F, sgn * am, 0, Q);
        if (k === 1) Q.addScaledVector(F.r, sgn * 1.6 * lipK).addScaledVector(F.u, 0.5 * lipK);
        else Q.addScaledVector(F.r, sgn * 4.5 * lipK).addScaledVector(F.u, -0.3 * lipK);
        if (C.lip) C.lip(F, ss, k, col, R);
        else if (kn === 'hall') col.set(k === 1 ? (Math.floor(ss / 3) % 2 ? '#d42636' : '#f2b838') : '#8a5428');
        else if (stripe && k === 1) col.set('#e8203a');
        else col.set('#f6f8ff').multiplyScalar(0.96 + R() * 0.05);
        push(Q, col, sgn * (k === 1 ? 1.15 : 1.4));
      };
      lip(-1, 2); lip(-1, 1);
      for (let j = 0; j <= NC; j++) {
        const a = -am + (2 * am) * j / NC; TK.pt(F, a, 0, Q); push(Q, surf(F, a, am, ss, j, R, col, c2), a / am);
      }
      lip(1, 1); lip(1, 2);
      const len = NC + 5;
      if (rowStart >= 0 && ss - prevS < ROW + 0.6) for (let j = 0; j < len - 1; j++) { const a0 = rowStart + j, b0 = base + j; idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); }
      rowStart = base; rowLen = len; prevS = ss; ring++;
      F.s = ss;
      deco(W, TK, F, ss, g, glow, R, am, lipK);
    }
    if (!idx.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.setIndex(idx);
    if (own) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, own || trackMat); m.receiveShadow = !own; if (own) m.renderOrder = 2; sc.add(m);
    if (!g.empty) { const dm = g.mesh(MAT.vc, false); dm.receiveShadow = false; sc.add(dm); }
    if (!glow.empty) { const gm = glow.mesh(MAT.glow, false); gm.receiveShadow = false; sc.add(gm); }
  }
  // ---- the ground either side (and the mountain over the cave)
  const LAT = [-190, -120, -76, -46, -28, -18, -11, -5, 0, 5, 11, 18, 28, 46, 76, 120, 190];
  for (let c0 = TK.S0; c0 < TK.L; c0 += 120) {
    const pos = [], cols = [], idx = []; let prev = -1, prevOpen = true;
    for (let s = c0; s <= Math.min(TK.L, c0 + 120) + 0.01; s += GROW) {
      const ss = Math.min(s, TK.L - 0.01); TK.at(ss, F); F.s = ss;
      if (C.noGround && C.noGround(F, ss)) { prev = -1; continue; }
      const base = pos.length / 3, open = !F.tube && !F.gap;
      LAT.forEach(d => {
        const gd = ground(TK, F, d);
        let dd = d; if (gd.inner) dd = (d <= 0 ? -1 : 1) * gd.dRim;
        Q.copy(F.C).addScaledVector(F.r, dd); Q.y = gd.y;
        pos.push(Q.x, Q.y, Q.z);
        if (gd.rock) { const k = clamp((gd.y - F.C.y - 2 * F.R - 18) / 12, 0, 1); col.set('#5a6684').lerp(c2.set('#eef3ff'), k * 0.8 + R() * 0.15); }
        else if (F.gap && Math.abs(d) < 14) col.set('#7ac0f0');
        else col.set('#eef3ff').multiplyScalar(0.9 + R() * 0.08 + fbm(d * 0.05, ss * 0.05) * 0.05);
        cols.push(col.r, col.g, col.b);
      });
      if (prev >= 0) for (let j = 0; j < LAT.length - 1; j++) {
        // the middle of an open row is the track itself: leave it out
        if ((open || prevOpen) && LAT[j] <= 0 && LAT[j + 1] > 0) continue;
        const a0 = prev + j, b0 = base + j;
        idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
      }
      prev = base; prevOpen = open;
    }
    if (!idx.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.setIndex(idx);
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, groundMat); m.receiveShadow = true; sc.add(m);
  }
  // ---- everything that stands on the mountain
  C.build(W, TK, F, R);
  W.puffs = new Puffs(sc, 500, false); W.sparks = new Puffs(sc, C.sparks || 900, true);
  // the pieces of the mountain that can be hidden once the fog has swallowed them (each with a ball round it),
  // and none of them moves, so their positions are worked out once
  W.cull = [];
  const box = new THREE.Box3(), ball = new THREE.Sphere();
  sc.updateMatrixWorld(true);
  for (const o of sc.children) {
    if (o.isLight || o === W.sky || o === W.snow || o.isPoints || o === W.moon.target || o.userData.free) continue; // (free: it looks after itself)
    if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); ball.copy(o.boundingSphere).applyMatrix4(o.matrixWorld); }
    else { box.setFromObject(o); if (box.isEmpty()) continue; box.getBoundingSphere(ball); }
    if (o.userData.moves) { W.cull.push({ o, c: ball.center.clone(), r: ball.radius }); continue; }
    o.matrixAutoUpdate = false; o.traverse(c => { c.matrixAutoUpdate = false; }); o.matrixWorldAutoUpdate = false;
    if (ball.radius > 320) continue; // mountains and the valley floor are meant to show through the fog
    W.cull.push({ o, c: ball.center.clone(), r: ball.radius });
  }
  return W;
}
// what stands on Santa's mountain
function buildSanta(W, TK, F, R) {
  // ---- forest: pines either side, some with lights
  addForest(W, TK, F, R);
  // ---- the cave doors, the workshop, the start, the village below the cliff, mountains far off
  addPortal(W, TK, ZONES.cave0, 1, 'ICE CAVE'); addPortal(W, TK, ZONES.cave1, -1);
  addWorkshop(W, TK, R);
  addStart(W, TK, R);
  addVillage(W, TK, R);
  addMountains(W, TK, R);
}
// hide what's past the fog (nearly all fog colour there anyway); keep: false when the game itself has hidden it
function fogCull(list, cam, fog) {
  const far = 2.15 / fog.density, p = cam.position;
  for (const e of list) {
    const near = !e.off && p.distanceTo(e.c) - e.r < (e.max < far ? e.max : far); // (max: small things needn't show from so far)
    e.o.visible = near && (!e.keep || e.keep());
  }
}
// the colour of the track surface
function surfCol(F, a, am, s, j, R, col, c2) {
  const kn = F.kname, k = Math.abs(a) / am;
  if (F.tube) {
    col.set('#6ab0e8').lerp(c2.set('#2a5aa8'), clamp(fbm(a * 2.2 + 3, s * 0.06) * 1.6 - 0.35, 0, 1));
    if (R() < 0.05) col.set('#b8e4ff');
    return col;
  }
  if (kn === 'hall') { col.set(j % 2 ? '#9a6438' : '#8a5830'); if (s % 12 < 1.5) col.multiplyScalar(0.7); return col; }
  col.set('#dfe8fb').lerp(c2.set('#ffffff'), clamp(k * 1.4, 0, 1)).multiplyScalar(0.95 + R() * 0.05);
  if (Math.abs(a) < 0.09) col.multiplyScalar(0.93);
  return col;
}
// lanterns, light arches, candy cane posts and cave lights along the track
function decorate(W, TK, F, s, g, glow, R, am, lipK) {
  const kn = F.kname, Q = _c;
  if (F.tube) {
    // strings of lights spiralling round the cave walls, and glowing crystals
    if (Math.round(s * 2 / 3) % 2 === 0) for (let k = 0; k < 3; k++) {
      const a = s * 0.045 + k * TAU / 3; TK.pt(F, a, 0.08, Q);
      glow.ball(0.11, 0, BULBS[(Math.floor(s / 1.5) + k) % 5], T(Q.x, Q.y, Q.z));
    }
    if (R() < 0.08) { const a = (R() < 0.5 ? -1 : 1) * (1.9 + R() * 1.1); TK.pt(F, a, 0, Q); TK.normal(F, a, _b); const h = 0.5 + R() * 0.8; glow.add(new THREE.OctahedronGeometry(0.4, 0), R() < 0.5 ? '#3a9ac0' : '#7a5ab0', orient(Q, _b, F.t, 1).multiply(T(0, h * 0.4, 0, 0, 0, 0, 0.4, h, 0.4))); }
    return;
  }
  if (kn === 'hall') return;
  // lanterns on posts along both rims
  if (Math.abs(s % 24) < 1.5) for (const sg of [-1, 1]) {
    if ((Math.floor(s / 24) + (sg > 0 ? 1 : 0)) % 2) continue;
    TK.pt(F, sg * am, 0, Q); Q.addScaledVector(F.r, sg * 2.6 * lipK);
    if (kn === 'chase' || kn === 'ramp' || kn === 'start') {
      for (let i = 0; i < 6; i++) g.cyl(0.12, 0.12, 0.6, 6, i % 2 ? '#f4f1ea' : '#e8203a', T(Q.x, Q.y + 0.3 + i * 0.6, Q.z));
      g.torus(0.4, 0.12, 5, 8, '#e8203a', T(Q.x + F.r.x * sg * 0.4, Q.y + 3.6, Q.z + F.r.z * sg * 0.4, 0, F.yaw + Math.PI / 2, 0), Math.PI);
      glow.ball(0.32, 1, '#ffd890', T(Q.x + F.r.x * sg * 0.8, Q.y + 3.2, Q.z + F.r.z * sg * 0.8));
    } else {
      g.cyl(0.1, 0.13, 3.2, 6, '#3a2a20', T(Q.x, Q.y + 1.6, Q.z));
      g.box(0.5, 0.08, 0.5, '#2a2020', T(Q.x, Q.y + 3.25, Q.z)); g.cone(0.4, 0.35, 4, '#2a2020', T(Q.x, Q.y + 3.95, Q.z, 0, Math.PI / 4, 0));
      glow.box(0.36, 0.5, 0.36, '#ffc870', T(Q.x, Q.y + 3.55, Q.z));
    }
  }
  // arches of lights over the track
  if (Math.abs(s % 70 - 35) < 0.75 && kn !== 'ramp') {
    const H = F.R + 5, L = V(), Rr = V();
    TK.pt(F, -am, 0, L); L.addScaledVector(F.r, -1.2 * lipK); TK.pt(F, am, 0, Rr); Rr.addScaledVector(F.r, 1.2 * lipK);
    const top = V().addVectors(L, Rr).multiplyScalar(0.5); top.y = Math.max(L.y, Rr.y) + H * 0.8;
    let prev = null;
    for (let i = 0; i <= 16; i++) {
      const u = i / 16, p = V().lerpVectors(L, Rr, u); p.y = lerp(L.y, Rr.y, u) + Math.sin(u * Math.PI) * (top.y - (L.y + Rr.y) / 2);
      if (prev) g.cyl(1, 1, 1, 5, i % 2 ? '#f4f1ea' : '#e8203a', bar(prev, p, 0.18));
      if (i % 2 === 0) glow.ball(0.22, 0, BULBS[(i / 2 + Math.floor(s / 70)) % 5], T(p.x, p.y - 0.3, p.z));
      prev = p;
    }
    glow.add(new THREE.OctahedronGeometry(0.7, 0), '#ffe070', T(top.x, top.y + 0.6, top.z, 0, F.yaw, 0, 1, 1, 0.4));
  }
}
// pines beside the track
export function addForest(W, TK, F, R, o = {}) {
  const tg = new Geo(300, 0.05), GR = o.greens || ['#247a46', '#1c6a3c'], TB = o.bulbs || BULBS, ground = o.ground || groundAt;
  tg.cyl(0.25, 0.35, 1.2, 6, o.trunk || '#5a3a22', T(0, 0.6, 0));
  [[2.6, 2.6, 1.0], [2.1, 2.4, 2.4], [1.5, 2.2, 3.7], [0.9, 1.8, 4.9]].forEach(([r, h, y], i) => {
    tg.cone(r, h, 8, GR[i % 2], T(0, y + h / 2, 0, 0, i * 0.4, 0));
    tg.cone(r * 0.82, h * 0.42, 8, '#f2f6ff', T(0, y + h * 0.79, 0, 0, i * 0.4 + 0.2, 0));
  });
  const lg = new Geo(301, 0);
  for (let i = 0; i < 18; i++) { const u = i / 18, y = 1.4 + u * 4.6, r = 2.4 * (1 - u * 0.75), a = i * 2.2; lg.ball(0.16, 0, TB[i % TB.length], T(Math.cos(a) * r, y, Math.sin(a) * r)); }
  lg.add(new THREE.OctahedronGeometry(0.45, 0), '#ffe070', T(0, 7.0, 0, 0, 0, 0, 1, 1, 0.45));
  const spots = [], lit = [];
  for (let s = TK.S0; s < TK.L - 30; s += o.gap || 4.5) {
    TK.at(s, F); F.s = s;
    if (F.tube || F.kind.bare) continue;
    for (const sg of [-1, 1]) {
      if (R() < 0.25) continue;
      const near = R() < 0.35, d = sg * (near ? 8 + R() * 12 : 20 + Math.pow(R(), 1.6) * 150);
      const gd = ground(TK, F, d); if (gd.inner) continue;
      if (Math.abs(d) < gd.dRim + 2) continue;
      const p = V().copy(F.C).addScaledVector(F.r, d); p.y = gd.y - 0.3;
      const sc = 0.8 + R() * 1.3;
      spots.push({ p, sc, yaw: R() * TAU, s });
      if (near && R() < 0.55) lit.push(spots.length - 1);
    }
  }
  // in stretches of track, so only the trees near enough to see are drawn
  const treeG = tg.geometry(), lightG = lg.geometry(), litSet = new Set(lit);
  for (let s0 = TK.S0; s0 < TK.L; s0 += 120) {
    const here = spots.map((o, k) => [o, k]).filter(([o]) => o.s >= s0 && o.s < s0 + 120); if (!here.length) continue;
    const lights = here.filter(([, k]) => litSet.has(k));
    const im = new THREE.InstancedMesh(treeG, MAT.vc, here.length);
    here.forEach(([o], i) => { _q.setFromAxisAngle(UP, o.yaw); _m.compose(o.p, _q, _sv.set(o.sc, o.sc, o.sc)); im.setMatrixAt(i, _m); });
    im.receiveShadow = true; im.computeBoundingSphere(); W.scene.add(im);
    if (lights.length) {
      const il = new THREE.InstancedMesh(lightG, MAT.glow, lights.length);
      lights.forEach(([o], i) => { _q.setFromAxisAngle(UP, o.yaw); _m.compose(o.p, _q, _sv.set(o.sc, o.sc, o.sc)); il.setMatrixAt(i, _m); });
      il.computeBoundingSphere(); W.scene.add(il);
    }
  }
  W.treeGeo = treeG; W.treeLights = lightG; W.treeGeo.userData.keep = W.treeLights.userData.keep = true;
}
// a rock face with an arch of lights round the cave's door
export function addPortal(W, TK, s, dir, name, o = {}) {
  const PB = o.bulbs || BULBS;
  const F = TK.at(s, newFrame()), c = V().copy(F.C).addScaledVector(F.u, F.R);
  const g = new Geo(400 + s, 0.08), glow = new Geo(401 + s, 0), r = rng(s);
  const ring = new THREE.RingGeometry(F.R + 0.05, 40, 28, 3), p = ring.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), d = Math.hypot(x, y); if (d > F.R + 1) { const k = 1 + (r() - 0.5) * 0.25; p.setXY(i, x * k, y * k); p.setZ(i, (r() - 0.5) * 3 * (d - F.R) / 30); } }
  const fwd = V().copy(F.t).multiplyScalar(dir);
  // the ring lies in its own xy plane: turn it to face along the track
  const face = new THREE.Matrix4().makeBasis(F.r, F.u, fwd).setPosition(c);
  g.add(ring, o.rock || '#6a7894', face); ring.dispose();
  g.torus(F.R + 0.5, 0.8, 6, 28, o.rim || '#bfe6ff', face);
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; const q = V(Math.cos(a) * (F.R + 0.6), Math.sin(a) * (F.R + 0.6), 0.9).applyMatrix4(face); glow.ball(0.28, 0, PB[i % PB.length], T(q.x, q.y, q.z)); }
  if (o.icicles !== false) for (let i = 0; i < 9; i++) { const a = Math.PI * (0.2 + 0.6 * i / 8), q = V(Math.cos(a) * (F.R + 0.2), Math.sin(a) * (F.R + 0.2), 0.4).applyMatrix4(face); const L = 1 + r() * 1.8; g.cone(0.25, L, 5, '#dff4ff', T(q.x, q.y - L / 2, q.z, Math.PI)); }
  W.scene.add(g.mesh(MAT.vcDouble, false), glow.mesh(MAT.glow, false));
  if (name) { const lb = labelSprite(name, { size: 64, color: o.ink || '#bfefff', stroke: o.stroke || '#0a2a50', h: 3.2, depthTest: true }); lb.position.copy(c).addScaledVector(F.u, F.R + 3.2).addScaledVector(F.t, -1); W.scene.add(lb); }
}
// the elves' toy workshop the track runs straight through
function addWorkshop(W, TK, R) {
  const F = newFrame(), g = new Geo(500, 0.05), glow = new Geo(501, 0), glowS = new Geo(502, 0), Q = V();
  const s0 = ZONES.hall0, s1 = ZONES.hall1, HW = 16, HH = 15;
  const at = (s, d, h) => { TK.at(s, F); return V().copy(F.C).addScaledVector(F.r, d).add(_sv.set(0, h, 0)); };
  const frame = (s) => { TK.at(s, F); const th = V(F.t.x, 0, F.t.z).normalize(); return new THREE.Matrix4().makeBasis(F.r, UP, th); };
  for (let s = s0; s < s1; s += 10) {
    const mid = s + 5, M = frame(mid), C = at(mid, 0, 0);
    const box = (w, h, d, col, x, y, z, gg = g) => gg.box(w, h, d, col, M.clone().setPosition(C.x, C.y, C.z).multiply(T(x, y, z)));
    // walls, floor beside the chute, roof
    for (const sg of [-1, 1]) {
      box(0.8, HH + 2, 10.2, '#8a3a2a', sg * HW, HH / 2 - 1, 0);
      box(HW - 6, 0.4, 10.2, '#7a5030', sg * (HW + 6) / 2, 3.9, 0);
      // windows
      box(0.2, 3.2, 3.4, '#a8c0ff', sg * (HW - 0.45), 9, 0, glowS);
      box(0.24, 3.2, 0.2, '#f4f1ea', sg * (HW - 0.45), 9, 0); box(0.24, 0.2, 3.4, '#f4f1ea', sg * (HW - 0.45), 9, 0);
      box(0.25, 0.3, 3.8, '#f4f1ea', sg * (HW - 0.5), 7.3, 0); box(0.25, 0.3, 3.8, '#f4f1ea', sg * (HW - 0.5), 10.7, 0);
      // a workbench and a shelf of presents
      box(2.4, 1.1, 5, '#6a4020', sg * 11.5, 4.65, 0);
      for (let k = 0; k < 3; k++) { const gc = GIFT_COLORS[(k + Math.floor(s / 10)) % GIFT_COLORS.length]; box(0.7, 0.6, 0.7, gc[0], sg * 11.5, 5.5, -1.6 + k * 1.6); box(0.74, 0.12, 0.74, gc[1], sg * 11.5, 5.55, -1.6 + k * 1.6); }
      box(1.2, 0.18, 9, '#6a4020', sg * (HW - 1), 12.6, 0);
      for (let k = 0; k < 5; k++) { const gc = GIFT_COLORS[(k * 2 + Math.floor(s / 10)) % GIFT_COLORS.length]; box(0.8, 0.8, 0.8, gc[0], sg * (HW - 1.1), 13.1, -3.6 + k * 1.8); }
      // garland with lights along the top of the wall
      box(0.5, 0.5, 10.2, '#1f6a3a', sg * (HW - 0.6), HH - 1.2, 0);
      for (let k = 0; k < 5; k++) { const q = V(sg * (HW - 1), HH - 1.5, -4 + k * 2).applyMatrix4(M.clone().setPosition(C.x, C.y, C.z)); glow.ball(0.16, 0, BULBS[(k + s / 10) % 5], T(q.x, q.y, q.z)); }
    }
    // the roof, snowy on top
    const RM = M.clone().setPosition(C.x, C.y + HH, C.z);
    g.prism(HW * 2 + 2, 6, 10.4, '#f2f6ff', RM, 0);
    g.prism(HW * 2 + 0.6, 5.6, 10.2, '#7a3a2a', RM.clone().multiply(T(0, -0.25, 0)), 0);
    // a beam and a lantern
    box(HW * 2, 0.6, 0.6, '#5a3420', 0, HH - 0.4, 0);
    const lq = V(0, HH - 3.4, 0).applyMatrix4(M.clone().setPosition(C.x, C.y, C.z));
    g.cyl(0.04, 0.04, 2.6, 4, '#2a2020', T(lq.x, lq.y + 1.6, lq.z)); glow.ball(0.55, 1, '#ffcf80', T(lq.x, lq.y, lq.z));
    // the elves' conveyor belts beside the chute
    for (const sg of [-1, 1]) { box(1.6, 0.5, 10.2, '#2a2830', sg * 7.6, 4.3, 0); for (let k = 0; k < 2; k++) { const gc = GIFT_COLORS[(k + 3 + Math.floor(s / 10)) % GIFT_COLORS.length]; box(0.8, 0.7, 0.8, gc[0], sg * 7.6, 4.9, -2 + k * 4); } }
  }
  // the end walls, each with a big doorway
  for (const [s, front] of [[s0, false], [s1, true]]) {
    const M = frame(s), C = at(s, 0, 0);
    const box = (w, h, d, col, x, y, z, gg = g) => gg.box(w, h, d, col, M.clone().setPosition(C.x, C.y, C.z).multiply(T(x, y, z)));
    for (const sg of [-1, 1]) box(HW - 9.5, HH + 2, 0.8, '#8a3a2a', sg * (HW + 9.5) / 2, HH / 2 - 1, 0);
    box(19, HH - 10, 0.8, '#8a3a2a', 0, 10 + (HH - 10) / 2, 0);
    // a gable over the door
    const GM = M.clone().setPosition(C.x, C.y + HH, C.z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
    g.prism(0.8, 6, HW * 2, '#8a3a2a', GM, 0);
    // a candy-striped door frame with lights, and a wreath
    for (const sg of [-1, 1]) for (let i = 0; i < 10; i++) box(0.7, 1, 0.9, i % 2 ? '#f4f1ea' : '#e8203a', sg * 9.6, 0.5 + i, 0);
    for (let i = 0; i < 12; i++) box(1.6, 0.7, 0.9, i % 2 ? '#f4f1ea' : '#e8203a', -8.8 + i * 1.6, 10.2, 0);
    for (let i = 0; i < 14; i++) { const q = V(-9.6 + i * 19.2 / 13, 10.7, front ? 0.6 : -0.6).applyMatrix4(M.clone().setPosition(C.x, C.y, C.z)); glow.ball(0.22, 0, BULBS[i % 5], T(q.x, q.y, q.z)); }
    const wq = V(0, 12.8, front ? 0.6 : -0.6).applyMatrix4(M.clone().setPosition(C.x, C.y, C.z));
    const th = V(F.t.x, 0, F.t.z).normalize();
    g.torus(1.1, 0.35, 6, 14, '#1f6a3a', new THREE.Matrix4().makeBasis(F.r, UP, th).setPosition(wq));
    g.box(0.5, 0.5, 0.3, '#d42636', T(wq.x, wq.y - 1.1, wq.z));
    const lb = labelSprite(front ? 'NO SLEDDING INDOORS!' : 'ELF WORKSHOP', { size: 60, color: front ? '#ffe070' : '#fff', stroke: '#4a0a10', h: front ? 1.6 : 2.4, depthTest: true });
    lb.position.copy(C).add(_sv.set(0, front ? 8.6 : 17.5, 0)).addScaledVector(th, front ? -1.2 : -1); W.scene.add(lb);
  }
  // two big trees inside
  for (const sg of [-1, 1]) { const t = makeTree(9, { seed: 77 + sg, pot: '#d42636' }); const p = at((s0 + s1) / 2, sg * 11.5, 3.9); t.position.copy(p); W.scene.add(t); }
  const ban = labelSprite('NAUGHTY OR NICE?', { size: 72, color: '#ffe070', stroke: '#5a0a14', h: 2.2, depthTest: true }); ban.position.copy(at(s0 + 60, 0, 12)); W.scene.add(ban);
  W.scene.add(g.mesh(MAT.vc, false), glow.mesh(MAT.glow, false), glowS.mesh(MAT.glowSoft, false));
}
// the barn at the top, where the old sled was kept: the track runs out of its doors
export function addStart(W, TK, R, o = {}) {
  const WALL = o.wall || '#8a3a2a', WALL2 = o.wall2 || '#7a3426', ROOF = o.roof || '#7a3a2a', RED = o.red || '#e8203a', SB = o.bulbs || BULBS;
  const F = TK.at(-11, newFrame()), g = new Geo(600, 0.05), glow = new Geo(601, 0);
  const th = V(F.t.x, 0, F.t.z).normalize(), M = new THREE.Matrix4().makeBasis(F.r, UP, th).setPosition(F.C);
  const put = m => M.clone().multiply(m), BW = 30, BH = 10, BD = 18, fz = BD / 2;
  // walls (the front has a wide door), floor, snowy roof
  for (const sg of [-1, 1]) {
    g.box(0.8, BH, BD, WALL, put(T(sg * BW / 2, BH / 2 - 1, 0)));
    g.box((BW - 18) / 2, BH, 0.8, WALL, put(T(sg * (BW + 18) / 4, BH / 2 - 1, fz)));
    for (let i = 0; i < 8; i++) g.box(0.7, 1, 1, i % 2 ? '#f4f1ea' : RED, put(T(sg * 9.2, 0.5 + i, fz + 0.2)));
    glow.box(0.2, 2.2, 2.6, '#ffd890', put(T(sg * (BW / 2 + 0.45), 6.4, 0)));
  }
  g.box(18.4, BH - 8, 0.8, WALL, put(T(0, 8 + (BH - 8) / 2 - 1, fz)));
  g.box(BW, BH, 0.8, WALL2, put(T(0, BH / 2 - 1, -fz)));
  g.box(BW, 0.4, BD, '#6a4426', put(T(0, -0.3, 0)));
  g.prism(BW + 2, 7, BD + 2, '#f2f6ff', put(T(0, BH - 1, 0, 0, Math.PI / 2, 0)), 0);
  g.prism(BW + 0.4, 6.6, BD + 0.4, ROOF, put(T(0, BH - 1.3, 0, 0, Math.PI / 2, 0)), 0);
  for (let i = 0; i < 19; i++) { const q = V(-9 + i, 8.6, fz + 0.6).applyMatrix4(M); glow.ball(0.22, 0, SB[i % SB.length], T(q.x, q.y, q.z)); }
  // a lantern and old sleds hung on the back wall
  const lq = V(0, 7.4, 0).applyMatrix4(M); glow.ball(0.6, 1, '#ffcf80', T(lq.x, lq.y, lq.z));
  for (const sg of [-1, 1]) g.box(3, 0.2, 1.2, '#b8783e', put(T(sg * 7, 4.5, -fz + 0.6, 0, 0, sg * 0.3)));
  W.scene.add(g.mesh(MAT.vc, false), glow.mesh(MAT.glow, false));
  const sign = labelSprite(o.sign || "SANTA'S OLD SLED BARN", { size: 56, color: '#fff', stroke: '#4a0a10', h: 1.6, depthTest: true });
  sign.position.copy(V(0, BH + 1.2, fz + 1).applyMatrix4(M)); W.scene.add(sign);
  // a snowy hilltop behind the barn
  const hill = new Geo(604, 0.08), hc = V().copy(F.C).addScaledVector(th, -95);
  hill.cyl(88, 100, 10, 18, '#eef3ff', T(hc.x, F.C.y - 1, hc.z));
  W.scene.add(hill.mesh(MAT.vc, false));
  // the start arch
  const sF = TK.at(20, newFrame()), L = TK.pt(sF, -sF.tm, 0, V()), Rr = TK.pt(sF, sF.tm, 0, V());
  const ag = new Geo(602, 0.03), agl = new Geo(603, 0);
  for (const p of [L, Rr]) for (let i = 0; i < 12; i++) ag.cyl(0.3, 0.3, 0.75, 8, i % 2 ? '#f4f1ea' : RED, T(p.x, p.y + 0.37 + i * 0.75, p.z));
  const top = V().addVectors(L, Rr).multiplyScalar(0.5); top.y = Math.max(L.y, Rr.y) + 9.2;
  ag.cyl(1, 1, 1, 6, '#1f6a3a', bar(V(L.x, L.y + 9, L.z), V(Rr.x, Rr.y + 9, Rr.z), 0.45));
  for (let i = 0; i <= 18; i++) { const q = V().lerpVectors(L, Rr, i / 18); agl.ball(0.25, 0, SB[i % SB.length], T(q.x, q.y + 8.5, q.z)); }
  W.scene.add(ag.mesh(MAT.vc, false), agl.mesh(MAT.glow, false));
  const lb = labelSprite(o.arch || "★ SANTA'S SLED RUN ★", { size: 64, color: '#ffe070', stroke: o.stroke || '#5a0a14', h: 2.2, depthTest: true }); lb.position.copy(top).add(_sv.set(0, 1.6, 0)); W.scene.add(lb);
}
// the North Pole far below the cliff: cottages, the big tree, the star tower
export function addVillage(W, TK, R, o = {}) {
  const F = TK.at(TK.L - 1, newFrame()), th = V(F.t.x, 0, F.t.z).normalize();
  const C = V().copy(F.C).addScaledVector(th, o.ahead || 330); C.y -= o.drop || 150; W.village = C;
  const g = new Geo(700, 0.06), glow = new Geo(701, 0);
  // snowy valley floor, rising gently to the hills
  const fl = new THREE.RingGeometry(0.5, 1400, 40, 14), fp = fl.attributes.position;
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i), d = Math.hypot(x, y); fp.setZ(i, Math.max(0, d - 220) * 0.12 + (d > 220 ? fbm(x * 0.01, y * 0.01) * 30 : 0)); }
  g.add(fl, o.floor || '#e8eefc', T(C.x, C.y - 0.5, C.z, -Math.PI / 2)); fl.dispose();
  // a ring of lights round the square, and lamp posts along the lanes
  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; glow.ball(0.6, 0, BULBS[i % 5], T(C.x + 10 + Math.cos(a) * 30, C.y + 2.5 + (i % 2) * 0.5, C.z + 30 + Math.sin(a) * 30)); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU * 2.0, d = 34 + i * 2.4, x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d; g.cyl(0.25, 0.3, 5, 5, '#2a2020', T(x, C.y + 2.5, z)); glow.ball(0.9, 1, '#ffd890', T(x, C.y + 5.4, z)); }
  const cols = ['#d42636', '#2f9a4e', '#3a6ad8', '#e8a020', '#8a3ad8', '#f4f1ea']; W.roofs = []; // (where the houses are, for anyone flying low)
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * TAU + R() * 0.2, d = 40 + R() * 95, x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d, w = 7 + R() * 4, h = 5 + R() * 3, ry = -a + Math.PI / 2; W.roofs.push({ x, z, w, h, ry });
    g.add(new THREE.BoxGeometry(1, 1, 1), cols[i % cols.length], T(x, C.y + h / 2, z, 0, ry, 0, w, h, w * 0.8));
    g.prism(w + 1, 4, w * 0.8 + 1, '#f4f8ff', T(x, C.y + h, z, 0, ry, 0), 0);
    for (let k = 0; k < 3; k++) glow.box(1.2, 1.2, 0.3, '#ffd890', T(x + Math.cos(ry) * (k - 1) * 2.2 - Math.sin(ry) * (w * 0.4 + 0.2), C.y + h * 0.55, z - Math.sin(ry) * (k - 1) * 2.2 - Math.cos(ry) * (w * 0.4 + 0.2), 0, ry, 0));
  }
  // the star tower and the big tree in the square
  if (o.tower) o.tower(W, C, g, glow);
  else { g.cyl(5, 7, 46, 10, '#d8d0e8', T(C.x - 30, C.y + 23, C.z + 20)); g.cone(7.5, 14, 10, '#d42636', T(C.x - 30, C.y + 53, C.z + 20)); }
  if (!o.tower) glow.add(new THREE.OctahedronGeometry(5, 0), '#ffe070', T(C.x - 30, C.y + 66, C.z + 20, 0, 0, 0, 1, 1, 0.45));
  W.scene.add(g.mesh(MAT.vc, false), glow.mesh(MAT.glow, false));
  // every house glows from far above
  const hm = new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(0.9, 0.6, 0.28), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, d = 40 + ((i * 37) % 95); const sp = new THREE.Sprite(hm); sp.position.set(C.x + Math.cos(a) * d, C.y + 7, C.z + Math.sin(a) * d); sp.scale.setScalar(13); W.scene.add(sp); }
  const starHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(1.6, 1.3, 0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  if (!o.tower) { starHalo.position.set(C.x - 30, C.y + 66, C.z + 20); starHalo.scale.setScalar(46); W.scene.add(starHalo); }
  const tree = makeTree(30, { seed: 5, pot: false }); tree.position.set(C.x + 10, C.y, C.z - 10); W.scene.add(tree);
  W.plaza = V(C.x + 10, C.y, C.z + 30);
}
function addMountains(W, TK, R) {
  const g = new Geo(800, 0.1), mid = TK.at(TK.L / 2, newFrame()).C.clone();
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU + R() * 0.2, d = 1100 + R() * 400, h = 260 + R() * 340, r = 260 + R() * 200;
    const x = mid.x + Math.cos(a) * d, z = mid.z + Math.sin(a) * d, y = mid.y - 260;
    g.cone(r, h, 7, '#4a5480', T(x, y + h / 2, z, 0, R() * 3, 0));
    g.cone(r * 0.42, h * 0.42, 7, '#eef3ff', T(x, y + h * 0.79, z, 0, R() * 3, 0));
  }
  const m = g.mesh(MAT.vc, false); m.receiveShadow = false; W.scene.add(m);
}

// ------------------------------------------------------------------ the sled, Santa and Elfy
export function makeSledModel(plum) {
  const g = new Geo(900, 0.04), red = typeof plum === 'string' ? plum : plum ? '#7a3aa8' : '#d42636', gold = '#f2b838';
  for (let i = 0; i < 5; i++) g.box(0.16, 0.05, 1.75, i % 2 ? '#b8783e' : '#c88a4c', T(-0.34 + i * 0.17, 0.37, -0.05));
  [-0.62, 0, 0.6].forEach(z => g.box(0.9, 0.05, 0.1, '#8a5428', T(0, 0.33, z)));
  for (const sx of [-0.4, 0.4]) {
    g.box(0.06, 0.05, 1.8, red, T(sx, 0.05, -0.05));
    [-0.72, -0.1, 0.5].forEach(z => g.box(0.05, 0.29, 0.05, red, T(sx, 0.2, z)));
    let prev = null;
    for (let i = 0; i <= 10; i++) { const f = -Math.PI / 2 + i / 10 * Math.PI * 1.25, p = V(sx, 0.34 + 0.29 * Math.sin(f), 0.85 + 0.29 * Math.cos(f)); if (prev) g.cyl(1, 1, 1, 5, red, bar(prev, p, 0.034)); prev = p; }
    g.ball(0.055, 1, gold, T(sx, 0.62, 0.72));
    for (let k = 0; k < 3; k++) g.ball(0.05, 0, gold, T(sx * 1.13, 0.37, -0.65 + k * 0.5));
  }
  // the lantern on a pole at the back
  g.cyl(0.025, 0.025, 1.3, 5, '#3a2a20', T(0.36, 0.95, -0.85));
  g.box(0.18, 0.05, 0.18, '#2a2020', T(0.36, 1.6, -0.85)); g.box(0.18, 0.05, 0.18, '#2a2020', T(0.36, 1.32, -0.85));
  const m = g.mesh(); m.castShadow = true;
  const grp = new THREE.Group(); grp.add(m);
  const lan = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, 0.9), toneMapped: false }));
  lan.position.set(0.36, 1.46, -0.85); grp.add(lan);
  return grp;
}
export function makeSnowball() {
  const g = new Geo(950, 0.12);
  g.ball(1, 2, '#f4f8ff', T());
  for (let i = 0; i < 9; i++) { const a = i * 2.4, b = (i * 1.7) % 3 - 1.5; g.ball(0.35, 1, '#e8eefc', T(Math.cos(a) * 0.85, b * 0.5, Math.sin(a) * 0.85)); }
  // things it picked up on the way
  g.cone(0.18, 0.7, 6, '#1f6a3a', T(0.3, 0.95, 0.1, 0.4, 0, 0.3)); g.cone(0.14, 0.5, 6, '#1f6a3a', T(-0.7, 0.4, 0.55, 0.8, 0, 1.1));
  g.box(0.22, 0.2, 0.22, '#d42636', T(0.6, -0.5, 0.65, 0.4, 0.3, 0)); g.box(0.2, 0.18, 0.2, '#2f9a4e', T(-0.4, -0.75, -0.6, 0.2, 0.8, 0.4));
  g.cone(0.1, 0.32, 5, '#2a9a54', T(-0.2, 0.2, -0.98, -1.4, 0, 0.2));
  for (let i = 0; i < 4; i++) g.cyl(0.03, 0.03, 0.14, 5, i % 2 ? '#f4f1ea' : '#e8203a', T(0.9, 0.2 + i * 0.13, -0.3, 0, 0, -1.2));
  const m = g.mesh(); m.castShadow = false; return m;
}
export function makeSnowman() {
  const g = new Geo(960, 0.04);
  g.ball(0.75, 1, '#f4f8ff', T(0, 0.7, 0)); g.ball(0.55, 1, '#f4f8ff', T(0, 1.75, 0)); g.ball(0.4, 1, '#f4f8ff', T(0, 2.55, 0));
  g.cone(0.07, 0.4, 5, '#ff8a20', T(0, 2.55, 0.55, Math.PI / 2));
  g.ball(0.05, 0, '#1e1a20', T(-0.14, 2.68, 0.34)); g.ball(0.05, 0, '#1e1a20', T(0.14, 2.68, 0.34));
  g.cyl(0.28, 0.28, 0.42, 8, '#1e1a20', T(0, 3.05, 0)); g.cyl(0.42, 0.42, 0.05, 8, '#1e1a20', T(0, 2.86, 0)); g.cyl(0.29, 0.29, 0.08, 8, '#d42636', T(0, 2.92, 0));
  g.torus(0.45, 0.1, 4, 10, '#d42636', T(0, 2.2, 0, Math.PI / 2)); g.box(0.16, 0.5, 0.08, '#d42636', T(0.25, 1.95, 0.42, 0.2, 0, 0.2));
  for (let i = 0; i < 3; i++) g.ball(0.05, 0, '#1e1a20', T(0, 1.55 + i * 0.22, 0.53));
  return g.geometry();
}
export function makePile(seed) {
  const g = new Geo(970 + seed, 0.03), r = rng(seed);
  [[0, 0, 0, 1.3], [-0.9, 0, 0.2, 1], [0.9, 0, -0.1, 1.1], [0.1, 1.15, 0.05, 0.9], [-0.4, 0.95, -0.5, 0.7], [0.6, 1.05, 0.5, 0.6]].forEach(([x, y, z, w], i) => {
    const c = GIFT_COLORS[(i + seed) % GIFT_COLORS.length], h = w * 0.85, ry = r() * 1.2;
    g.box(w, h, w, c[0], T(x, y + h / 2, z, 0, ry, 0)); g.box(w * 1.03, h * 1.03, w * 0.2, c[1], T(x, y + h / 2, z, 0, ry, 0)); g.box(w * 0.2, h * 1.03, w * 1.03, c[1], T(x, y + h / 2, z, 0, ry, 0));
  });
  return g.geometry();
}
export function makeLog() {
  const g = new Geo(980, 0.06);
  g.cyl(0.45, 0.45, 1, 9, '#6a4426', T(0, 0, 0, 0, 0, Math.PI / 2)); g.cyl(0.38, 0.38, 1.01, 9, '#c8a070', T(0, 0, 0, 0, 0, Math.PI / 2));
  g.box(0.9, 0.18, 0.6, '#f4f8ff', T(0.1, 0.43, 0)); g.box(0.6, 0.15, 0.5, '#f4f8ff', T(-0.3, 0.42, 0.05));
  return g.geometry();
}
export function makeRock(seed) { const g = new Geo(990 + seed, 0.12); g.ball(1, 0, '#6a6a80', T(0, 0.45, 0, 0, seed, 0, 1.2, 0.8, 1)); g.ball(0.7, 0, '#f4f8ff', T(0, 0.95, 0, 0, seed, 0, 1.1, 0.35, 0.9)); return g.geometry(); }
export function makeCrystal() { const g = new Geo(995, 0.05); [[0, 0, 1.6], [0.4, 0.2, 1.1], [-0.35, -0.2, 1.2], [0.1, -0.4, 0.8]].forEach(([x, z, h], i) => g.add(new THREE.OctahedronGeometry(0.35, 0), i % 2 ? '#9ae8ff' : '#c0f0ff', T(x, h * 0.5, z, 0.2 * x, i, 0.3 * z, 0.6, h, 0.6))); return g.geometry(); }
export function makeIcicle() { const g = new Geo(996, 0.04); g.cone(0.35, 2.4, 6, '#dff4ff', T(0, 1.2, 0)); g.cone(0.2, 1.4, 5, '#c8ecff', T(0.4, 0.7, 0.1)); g.cone(0.22, 1.6, 5, '#c8ecff', T(-0.35, 0.8, -0.15)); return g.geometry(); }
export function makeSoldier() {
  const g = new Geo(997, 0.03);
  g.cyl(0.5, 0.55, 1.6, 8, '#d42636', T(0, 1.5, 0)); g.cyl(0.45, 0.45, 1.4, 8, '#2a3a8a', T(0, 0.7, 0));
  g.ball(0.42, 1, '#f0bd98', T(0, 2.6, 0)); g.cyl(0.42, 0.42, 1.0, 8, '#1e1a20', T(0, 3.4, 0));
  g.box(1.3, 0.2, 0.3, '#f2b838', T(0, 2.1, 0.4)); g.ball(0.07, 0, '#1e1a20', T(-0.14, 2.65, 0.38)); g.ball(0.07, 0, '#1e1a20', T(0.14, 2.65, 0.38));
  g.ball(0.09, 0, '#ec8a86', T(-0.25, 2.5, 0.33)); g.ball(0.09, 0, '#ec8a86', T(0.25, 2.5, 0.33));
  g.cyl(0.7, 0.7, 0.2, 10, '#2f9a4e', T(0, 0.1, 0));
  return g.geometry();
}
export function makeBoostPad() {
  const g = new Geo(998, 0);
  for (let i = 0; i < 6; i++) g.add(new THREE.PlaneGeometry(3, 0.7), i % 2 ? '#ffffff' : '#ff2040', T(0, 0.04, -1.75 + i * 0.7, -Math.PI / 2));
  g.add(new THREE.ConeGeometry(0.7, 1.2, 3), '#ffe070', T(0, 0.08, 0, Math.PI / 2, 0, 0, 1, 1, 0.1));
  return g.geometry();
}
export function makeBell() {
  const g = new Geo(999, 0.02);
  g.add(new THREE.SphereGeometry(0.45, 10, 6, 0, TAU, 0, Math.PI * 0.62), '#ffd040', T(0, 0.45, 0)); g.torus(0.4, 0.07, 4, 10, '#ffd040', T(0, 0.12, 0, Math.PI / 2));
  g.ball(0.12, 0, '#c88010', T(0, 0.02, 0)); g.torus(0.1, 0.03, 4, 8, '#ffd040', T(0, 0.92, 0)); g.box(0.5, 0.12, 0.08, '#d42636', T(0, 0.85, 0));
  return g.geometry();
}

// ------------------------------------------------------------------ the run
export const look = (sky, gnd, hi, fog, fd, lamp, fill) => ({ sky: new THREE.Color(sky), gnd: new THREE.Color(gnd), hi, fog: new THREE.Color(fog), fd, lamp, fill });
const ZONE_LOOK = {
  forest: look('#8a90ff', '#5a5a9a', 1.0, '#1a2058', 0.0042, 7, 0),
  cave: look('#4a90e0', '#1a3a80', 0.75, '#08254a', 0.014, 12, 5),
  hall: look('#ffd0a0', '#7a5030', 0.95, '#3a2418', 0.0075, 5, 0),
  chase: look('#8a90ff', '#5a5a9a', 1.0, '#1c2260', 0.0032, 7, 0),
};
// Jacob (Dec 23): "it feels like the sled has its brakes on". Cruising is now about 40 m/s in the forest and
// 48 on the mountain (it was 23 and 29), tucking takes it near 60; jumps fall faster so they don't float for ages
export const G_ = 9.8, GA = 13;
export const PTS = { cane: 10, gift: 100, bell: 250, letter: 500, jolly: 2500, snowman: 50, pile: 150, roll: 500, loop: 300, clean: 1000 };
// Santa's mountain. Everything about a course lives in an object like this one, so another mountain
// (midnight.js) can bring its own: the track, how the sled goes, the places and what stands beside them.
export const SANTA = {
  id: 'santa', segs: SEGS, kickers: KICKERS, build: buildSanta, looks: ZONE_LOOK,
  tube: [ZONES.cave0, ZONES.cave1],
  // pull: how hard the slope pulls; cruise: how hard it pushes on towards each stretch's speed; vl/vlt: how fast it slides
  // sideways (in the open, in a tube); kick: the biggest jump; grab: how near counts as caught; see: how far ahead things are drawn
  phys: { pull: 1.5, drag: 0.00165, fric: 0.2, cruise: 0.55, tuck: 3, vmin: 14, vmax: 64, boostv: 74, start: 16, vl: 12, vlt: 15, hop: 7.6, kick: 10.5, grab: 1.7, see: 320, snd: 0.72, wind: [30, 22], shake: 50, fov: [22, 0.36, 14], tempo: [20, 38, 0.3] },
  letters: ['J', 'O', 'L', 'L', 'Y'],
  zone: kn => kn === 'cave' ? 'cave' : kn === 'hall' ? 'hall' : kn === 'chase' || kn === 'ramp' ? 'chase' : 'forest',
  ball: { from: ZONES.hall1 + 8, at: ZONES.hall1 - 4, r0: 1.4, r1: 9.4, gap: [46, 26], spit: 65 },
};

export class SledRun {
  constructor(G, o = {}) {
    this.G = G; this.kind = 'sled'; this.board = 'sled'; this.title = 'Sled Run'; this.who = 'Who rode?'; this.vehicle = 'sled'; this.C = this.course(); this.P = this.C.phys;
    this.score = 0; this.found = !!o.found; this.player = o.player || null; this.turn = o.turn || null; this.paint = o.paint; this.driver = o.driver;
    this.parts = { canes: 0, gifts: 0, bells: 0, letters: this.C.letters.map(() => 0), rolls: 0, loops: 0, air: 0, tumbles: 0, smashed: 0, gobbled: 0, time: 0 };
  }
  course() { return SANTA; }
  where() { return 'the North Pole'; }
  again() { return new SledRun(this.G, { player: this.player }); }
  overTitle() { return this.score >= 12000 ? 'Sled legend!' : this.score >= 8000 ? 'Snowball express!' : 'What a ride!'; }
  tally() {
    const p = this.parts, L = [];
    L.push(['🍬', `${p.canes} ${p.canes === 1 ? 'candy cane' : 'candy canes'}`]);
    if (p.gifts || p.bells) L.push(['🎁', `${p.gifts} ${p.gifts === 1 ? 'present' : 'presents'}${p.bells ? ` · ${p.bells} golden ${p.bells === 1 ? 'bell' : 'bells'}` : ''}`]);
    const got = p.letters.map((g, i) => g ? this.C.letters[i] : '·').join(' ');
    L.push(['✨', p.letters.every(Boolean) ? 'J O L L Y! All five letters' : `Letters: ${got}`]);
    if (p.rolls) L.push(['🌀', `${p.rolls} barrel ${p.rolls === 1 ? 'roll' : 'rolls'} in the ice cave`]);
    if (p.smashed) L.push(['⛄', `${p.smashed} things smashed`]);
    L.push(p.tumbles ? ['💫', `${p.tumbles} ${p.tumbles === 1 ? 'tumble' : 'tumbles'}`] : ['🏅', 'No tumbles! +1,000']);
    if (p.gobbled) L.push(['❄️', `Gobbled by the snowball ${p.gobbled === 1 ? 'once' : p.gobbled + ' times'}`]);
    L.push(['⏱', `Down the mountain in ${fmtT(p.time)}`]);
    return L;
  }
  // ---------------------------------------------------------------- setting off
  begin() {
    const G = this.G;
    const W = this.W = getWorld(this.C), TK = this.TK = W.track, C = this.C;
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.15, 2600);
    G.gfx.use(W.scene, this.camera, { bloom: 0.55, radius: 0.5, threshold: 0.82, exposure: 1.05 });
    this.buildRig();
    this.populate();
    this.F = newFrame(); this.CF = newFrame();
    this.s = 6; this.a = 0; this.da = 0; this.v = 0; this.h = 0; this.vh = 0; this.air = false; this.airT = 0;
    this.state = 'count'; this.t = 0; this.rideT = 0; this.tumbleT = 0; this.safeT = 0; this.rollRef = 0; this.streak = 0; this.streakT = 0;
    this.camA = 0; this.camPos = null; this.peekT = 0; this.shake = 0; this.flash = 0; this.zone = ''; this.boostT = 0; this.loopIn = false;
    this.ball = { s: 0, r: 1.5, on: false, spin: 0 }; this.ballMesh.visible = false; this.hintN = 0; this.hoT = 0;
    this.camUp = V().copy(UP);
    // the mountain is kept from the last run: put its weather back
    const L0 = C.looks[C.zone(TK.at(0).kname)]; W.fog.density = L0.fd; W.fog.color.copy(L0.fog); W.hemi.color.copy(L0.sky); W.hemi.groundColor.copy(L0.gnd); W.hemi.intensity = L0.hi; W.lamp.intensity = L0.lamp; W.fill.intensity = 0; W.snow.visible = true;
    this.hud(); G.ui.mode(null); G.ui.hud.dataset.mode = 'sled'; G.ui.pauseBtn.hidden = false;
    G.mode = 'sled'; G.paused = false;
    // the town behind the title goes quiet while we're up the mountain
    if (G.flight.state !== 'off') G.flight.exit();
    (G.flight.spots || []).forEach(sp => sp.setLevel(0));
    this.wind = new Wind(); this.runners = new Runners(); this.rumble = new Rumble();
    setKey(0); setTempo(1); this.firstSong();
    setReverb({ decay: 1.8, wet: 0.3, bright: 0.6 });
    this.touch = isTouch();
    this.place(true);
    if (this.found) setTimeout(() => { if (this.el && this.state === 'count') this.say(this.foundText(), 3.4); }, 400);
  }
  firstSong() { playSong('jingle', { fade: 1, restart: true }); }
  foundText() { return "You found Santa's old sled! It lives in Games now."; }
  // whoever's riding hollers: Santa's ho ho ho, or Mrs. Claus's woo-hoo
  cheer(k = 1) { if (this.plum) S.woohoo(null, k); else S.ho(null, k); }
  close() {
    const G = this.G;
    if (this.el) { this.el.remove(); this.el = null; }
    [this.wind, this.runners, this.rumble].forEach(l => l && l.stop());
    setTempo(1); setKey(0); setReverb({ decay: 1.6, wet: 0.35, bright: 0.5, pre: 0.02 });
    (G.flight.spots || []).forEach(sp => sp.setLevel(sp.o.level ?? 1));
    if (this.rig) { this.W.scene.remove(this.rig); this.rig = null; }
    if (this.team) { this.team.forEach(d => this.W.scene.remove(d)); this.team = null; }
    if (this.dyn) { this.W.scene.remove(this.dyn); this.dyn.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); this.dyn = null; }
    delete G.ui.hold.sledJump;
    this.W.puffs.clear(); this.W.sparks.clear();
    G.ui.hud.dataset.mode = ''; G.ui.stick(0, 0, 0, 0, 0);
  }
  buildRig() {
    const W = this.W, rig = this.rig = new THREE.Group(), plum = this.plum = this.paint === 'plum' || !!this.driver;
    const body = this.body = new THREE.Group(); rig.add(body);
    this.riders(body, plum);
    W.scene.add(rig);
    // the things that move or get smashed, rebuilt each run
    const dyn = this.dyn = new THREE.Group(); W.scene.add(dyn);
    this.lines = makeLines(); dyn.add(this.lines);
    this.ballMesh = this.makeBall(); dyn.add(this.ballMesh);
    // presents, hats and boxes that fly when something is smashed
    this.debris = [];
    const dg = this.debrisGeos();
    for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(dg[i % dg.length], MAT.vc); m.visible = false; dyn.add(m); this.debris.push({ m, v: V(), w: V(), life: 0 }); }
  }
  makeBall() { return makeSnowball(); }
  debrisGeos() { return [0, 1, 2, 4].map(i => makePresent(0.5, ...GIFT_COLORS[i]).geometry); }
  // the sled, who's on it, and Elfy on the front
  riders(body, plum) {
    body.add(makeSledModel(plum));
    const rider = this.rider = plum ? makeMrsClaus() : makeSanta();
    rider.scale.setScalar(0.82); rider.position.set(0, plum ? 0.02 : -0.2, -0.3); rider.userData.seated = true; body.add(rider);
    const elfy = this.elfy = makeElfy(); elfy.scale.setScalar(0.95); elfy.position.set(0, 0.36, 0.42); body.add(elfy);
  }
  // ---------------------------------------------------------------- what's on the track
  populate() {
    const TK = this.TK, dyn = this.dyn, r = rng(2026), F = newFrame();
    const items = this.items = [], obs = this.obs = [];
    const addO = (type, s, a, o = {}) => obs.push({ type, s, a, w: o.w ?? 1.1, len: o.len ?? 1.2, h: o.h ?? 2.5, crash: o.crash ?? true, smash: !!o.smash, auto: !!o.auto, alive: true, boost: !!o.boost });
    const addI = (type, s, a, h = 0.9, o = {}) => { if (obs.some(b => b.crash && !b.smash && Math.abs(b.s - s) < 6 && Math.abs(wrapA(b.a - a)) * 8 < b.w + 1.5)) return; items.push({ type, s, a, h, got: false, ...o }); };
    const line = (s0, n, gap, a, h = 0.9) => { for (let i = 0; i < n; i++) addI('cane', s0 + i * gap, a, h); };
    const arc = (s0, n, gap, a0, a1, h = 0.9) => { for (let i = 0; i < n; i++) addI('cane', s0 + i * gap, lerp(a0, a1, Math.sin(i / (n - 1) * Math.PI / 2)), h); };
    const spiral = (s0, n, gap, turns, dir = 1) => { for (let i = 0; i < n; i++) addI('cane', s0 + i * gap, wrapA(dir * i / n * turns * TAU), 0.9); };
    // canes along the path of a hop or a jump, for a sled going v
    const hopArc = (s0, v, vz, h0 = 0, n = 7, step = 0.17) => { for (let i = 1; i <= n; i++) { const t = i * step; const hh = h0 + vz * t - GA / 2 * t * t; if (hh > 0.6) addI('cane', s0 + v * t, 0, hh + 0.4); } };
    this.layout({ items, obs, addO, addI, line, arc, spiral, hopArc, r });
    items.sort((p, q) => p.s - q.s); obs.sort((p, q) => p.s - q.s);
    this.stage(F);
  }
  // Santa's mountain, metre by metre
  layout({ items, addO, addI, line, arc, spiral, hopArc, r }) {
    // ---- the forest
    [90, 128, 176, 236, 275, 472, 492, 580, 605, 632].forEach((s, i) => addO('tree', s, (i % 2 ? 0.5 : -0.5) + (r() - 0.5) * 0.25, { w: 1.4, h: 9 }));
    [210, 305, 515].forEach(s => addO('log', s, 0, { w: 4.6, len: 0.7, h: 0.9 }));
    [150, 250, 448, 462, 560, 612].forEach(s => addO('snowman', s, (r() - 0.5) * 1.2, { smash: true, w: 1.0, h: 3 }));
    line(60, 6, 5, 0); arc(100, 8, 5, 0.1, -0.8); line(140, 6, 5, 0.6); hopArc(197, 40, 7.6); arc(258, 8, 4, -0.2, 0.95); hopArc(292, 40, 7.6);
    hopArc(352, 44, 10.5, 1.5, 9, 0.15); // over the frozen creek
    line(436, 5, 5, -0.4); arc(470, 8, 4, 0.1, -0.1); hopArc(502, 40, 7.6); line(545, 8, 5, -0.2); arc(612, 6, 4, 0, -0.45);
    [[170, 0.9], [285, -0.9], [455, -0.6], [592, 0]].forEach(([s, a]) => addI('gift', s, a, 0.9));
    addI('bell', 268, 0.98, 1.1);
    addI('letter', 262, -0.98, 1.0, { n: 0 });
    // ---- the ice cave: crystals on the walls, icicles up top, canes all the way round
    [690, 740, 810, 870, 960, 1020, 1080, 1130].forEach((s, i) => addO('crystal', s, (i % 2 ? 1 : -1) * (0.9 + r() * 1.1), { smash: true, w: 1.3, h: 2 }));
    [840, 905, 1000, 1110].forEach((s, i) => addO('icicle', s, Math.PI + (i % 2 ? 0.5 : -0.5), { w: 1.2, h: 2.5 }));
    line(660, 6, 5, 0); spiral(700, 13, 4.6, 0.5); for (let i = 0; i < 4; i++) addI('cane', 759 + i * 3, Math.PI, 0.9); arc(782, 6, 6, 2.9, 1.4); spiral(826, 20, 4, 1, -1); arc(912, 8, 5, 0, 2.4); spiral(960, 24, 3.4, 1.5);
    line(1044, 5, 5, -0.3); spiral(1070, 16, 4, 1, -1);
    [[880, Math.PI], [1060, Math.PI]].forEach(([s, a]) => addI('gift', s, a, 0.9));
    addI('bell', 945, 2.6, 0.9); addI('letter', 774, Math.PI, 0.9, { n: 1 }); addI('letter', 990, -1.6, 0.9, { n: 2 });
    // ---- the workshop: present piles to smash, giant toy soldiers to dodge
    [1240, 1262, 1290, 1318, 1346, 1372, 1398].forEach((s, i) => addO('pile', s, [-0.35, 0.3, 0, -0.3, 0.4, 0, -0.2][i], { smash: true, w: 1.6, h: 2.2 }));
    [1252, 1305, 1360].forEach((s, i) => addO('soldier', s, i % 2 ? -0.62 : 0.62, { w: 1.1, h: 4 }));
    addO('wall', ZONES.hall1 - 2, 0, { smash: true, auto: true, w: 30, h: 12, crash: false });
    arc(1228, 8, 4, -0.6, 0.6); line(1280, 5, 4, -0.6); line(1335, 5, 4, 0.65); arc(1380, 8, 4, 0.5, -0.5);
    addI('gift', 1300, 0.75, 0.9); addI('letter', 1318, -0.3, 2.5, { n: 3 });
    // ---- the chase down the mountain: rocks, trees, snowmen, candy-cane boosts, kickers
    // (each kicker sends the sled 40-110 m, so nothing to crash into lands there: lips 1560, 1760, 1950)
    [[1490, 0.5], [1530, -0.4], [1700, -0.3], [1738, 0.5], [1900, 0.3], [1925, -0.5], [2094, -0.5], [2120, 0.4], [2146, -0.2]].forEach(([s, a]) => addO('rock', s, a, { w: 1.6, h: 1.6 }));
    [1520, 1715, 1910, 2100, 2135].forEach((s, i) => addO('tree', s, (i % 2 ? 1 : -1) * (0.75 + r() * 0.2), { w: 1.4, h: 9 }));
    [1510, 1692, 1893, 2082, 2128].forEach(s => addO('snowman', s, (r() - 0.5) * 1.0, { smash: true, w: 1.0, h: 3 }));
    [1475, 1545, 1688, 1745, 1888, 1935, 2112].forEach((s, i) => addO('boost', s, [0, -0.5, 0.4, 0, -0.3, 0, 0][i], { crash: false, boost: true, w: 1.8, len: 2, h: 0.3 }));
    line(1480, 6, 5, 0); hopArc(1560, 52, 10.5, 1.2, 9, 0.18); arc(1690, 8, 5, -0.8, 0.5); hopArc(1760, 52, 10.5, 1.3, 9, 0.18); line(1888, 6, 5, 0.6); hopArc(1950, 52, 10.5, 1.2, 9, 0.18);
    arc(2078, 8, 5, 0.9, -0.6); line(2132, 5, 5, 0.5);
    [[1730, -0.95], [1920, 1.0], [2118, -0.9]].forEach(([s, a]) => addI('gift', s, a, 0.9));
    addI('bell', 1722, -0.8, 1.0); addI('bell', 2126, 0.9, 1.0);
    // Y floats at the top of the jump off the second kicker
    items.splice(0, items.length, ...items.filter(it => !(it.type === 'cane' && Math.abs(it.s - 1802) < 4)));
    addI('letter', 1802, 0, 5.5, { n: 4 });
  }
  caneGeometry() { return caneGeo(1.15); }
  // the shapes and materials of what's on the track
  props() {
    return { tree: this.W.treeGeo, log: makeLog(), snowman: makeSnowman(), rock: makeRock(1), crystal: makeCrystal(), icicle: makeIcicle(), soldier: makeSoldier(), boost: makeBoostPad(), pile0: makePile(1), pile1: makePile(2) };
  }
  // ---- meshes for all of it
  stage(F) {
    const TK = this.TK, dyn = this.dyn, { items, obs } = this;
    const caneG = this.caneGeometry(), giftGs = [0, 1, 2, 4].map(i => makePresent(0.8, ...GIFT_COLORS[i]).geometry), bellG = makeBell();
    const byType = t => items.filter(i => i.type === t);
    this.itemMeshes = [];
    const inst = (geo, mat, list, key) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.frustumCulled = false; list.forEach((it, i) => { it[key] = m; it.ii = i; }); m.count = 0; m.userData.n = 0; dyn.add(m); this.itemMeshes.push(m); return m; };
    inst(caneG, MAT.glowSoft, byType('cane'), 'im');
    const gifts = byType('gift'); [0, 1, 2, 3].forEach(k => inst(giftGs[k], MAT.vc, gifts.filter((_, i) => i % 4 === k), 'im'));
    inst(bellG, MAT.glow, byType('bell'), 'im');
    byType('letter').forEach(it => {
      const g = new THREE.Group(), sp = labelSprite(this.C.letters[it.n], { size: 120, color: '#ffe070', stroke: '#7a1a00', h: 1.7, depthTest: true });
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(1.4, 1.1, 0.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      halo.scale.setScalar(4); g.add(halo, sp); dyn.add(g); it.obj = g;
    });
    // each item's place, worked out once
    items.forEach(it => {
      TK.at(it.s, F); it.p = TK.pt(F, it.a, it.h, V()); it.n = it.n; it.up = TK.normal(F, it.a, V()); it.fw = V().copy(F.t);
      if (it.obj) it.obj.position.copy(it.p);
    });
    // obstacles
    const og = this.props();
    const byO = t => obs.filter(o => o.type === t);
    const place = (o, up, scale = 1, mat) => {
      TK.at(o.s, F); const p = TK.pt(F, o.a, 0, V()), n = up === 'world' ? UP : TK.normal(F, o.a, V());
      o.p = p; return orient(p, n, F.t, scale);
    };
    const oinst = (type, geo, mat, up, scale = 1, adjust) => {
      const list = byO(type); if (!list.length) return;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((o, i) => { const M = place(o, up, scale); if (adjust) M.multiply(adjust); m.setMatrixAt(i, M); o.im = m; o.ii = i; o.M = M.clone(); });
      m.castShadow = false; m.receiveShadow = true; dyn.add(m);
      if (type === 'tree') { const l = new THREE.InstancedMesh(this.W.treeLights, MAT.glow, list.length); list.forEach((o, i) => l.setMatrixAt(i, o.M)); dyn.add(l); }
    };
    oinst('tree', og.tree, MAT.vc, 'world', 0.9);
    oinst('log', og.log, MAT.vc, 'normal', 1, new THREE.Matrix4().makeScale(9, 1, 1).premultiply(T(0, 0.38, 0)));
    oinst('snowman', og.snowman, MAT.vc, 'world', 1);
    oinst('rock', og.rock, MAT.vc, 'normal', 1.3);
    oinst('crystal', og.crystal, og.crystalMat || MAT.glowSoft, 'normal', 1.5);
    oinst('icicle', og.icicle, og.icicleMat || MAT.glowSoft, 'normal', 1);
    oinst('soldier', og.soldier, MAT.vc, 'world', 1);
    oinst('boost', og.boost, MAT.glowSoft, 'normal', 1);
    if (this.moreProps) this.moreProps(oinst, og);
    const piles = byO('pile'); piles.forEach((o, i) => { const m = new THREE.Mesh(i % 2 ? og.pile1 : og.pile0, MAT.vc); m.matrixAutoUpdate = false; m.matrix.copy(place(o, 'world', 1)); dyn.add(m); o.mesh = m; });
    this.wallAndCrew(byO('wall')[0], F);
    [...this.elves.map(o => o.e), ...this.pushers].forEach(e => this.cull.push({ o: e, c: e.position, r: 2.5 }));
    items.forEach(it => { if (it.obj) this.cull.push({ o: it.obj, c: it.p, r: 3, keep: () => !it.got }); });
    obs.forEach(o => { if (o.mesh) this.cull.push({ o: o.mesh, c: o.p, r: o.type === 'wall' ? 12 : 4, keep: () => o.alive !== false }); });
    // fresh state
    this.items.forEach(it => { it.got = false; if (it.obj) it.obj.visible = true; });
  }
  // an elf beside the track
  elfAt(s, d, h, i, face = 0) {
    const e = makeElf(CREW[i % 4]), F = this.TK.at(s, this._ef || (this._ef = newFrame())), p = V().copy(F.C).addScaledVector(F.r, d); p.y += h;
    e.position.copy(p); e.rotation.y = F.yaw + Math.PI + face; this.dyn.add(e); this.elves.push({ e, s, d, pose: 'idle' }); return e;
  }
  // the wall of presents in the workshop's front door, and the elves along the way
  wallAndCrew(wall, F) {
    const TK = this.TK, dyn = this.dyn;
    if (wall) {
      const g = new Geo(1200, 0.03); TK.at(wall.s, F); const th = V(F.t.x, 0, F.t.z).normalize(), M = new THREE.Matrix4().makeBasis(F.r, UP, th).setPosition(F.C);
      for (let y = 0; y < 7; y++) for (let x = -6; x <= 6; x++) { const c = GIFT_COLORS[(x + y * 3 + 20) % GIFT_COLORS.length], w = 1.45; const m = M.clone().multiply(T(x * 1.5 + (y % 2) * 0.4, y * 1.42 + 0.6, 0, 0, 0, 0, w, 1.4, 1.2)); g.add(new THREE.BoxGeometry(1, 1, 1), c[0], m); g.add(new THREE.BoxGeometry(1, 1, 1), c[1], M.clone().multiply(T(x * 1.5 + (y % 2) * 0.4, y * 1.42 + 0.6, 0, 0, 0, 0, w * 0.2, 1.42, 1.22))); }
      wall.mesh = g.mesh(MAT.vc, false); dyn.add(wall.mesh); wall.p = V().copy(F.C).add(_sv.set(0, 4, 0));
    }
    // elves: four at the top to cheer and push, and the workshop crew
    this.elves = []; this.cull = [];
    [[14, -7], [16, 7.4], [26, -8], [30, 8.2]].forEach(([s, d], i) => this.elfAt(s, d, 4.6, i, d > 0 ? 0.6 : -0.6));
    for (let k = 0; k < 8; k++) { const s = ZONES.hall0 + 14 + k * 23, d = (k % 2 ? 1 : -1) * 11; this.elfAt(s, d, 4.1, k, d > 0 ? 1.2 : -1.2); }
    this.twoPushers();
  }
  twoPushers() { this.pushers = [this.elfAt(4, -1.3, 0, 2), this.elfAt(4, 1.3, 0, 3)]; this.pushers.forEach(() => { this.elves.pop(); }); }
  // ---------------------------------------------------------------- the HUD
  hud() {
    const host = this.G.ui.hud;
    this.el = el('div', '', `<div class="sh-top"><span class="sh-score">0</span><span class="sh-jolly">${this.C.letters.map(l => `<i>${l}</i>`).join('')}</span><span class="sh-time">0:00</span></div>
      <div class="sh-ball" hidden><span>${this.ballName || 'SNOWBALL!'}</span><b><i></i></b></div>
      <div class="sh-hint" hidden></div>
      <button class="orn ctl gold sh-jump" style="--d:104px"><svg viewBox="0 0 24 24" fill="#fff"><path d="M12 3 4 12h5v9h6v-9h5z"/></svg><span>JUMP</span></button>
      <div class="sh-keys">← → steer · ↑ tuck · ↓ brake · Space jump</div>`);
    this.el.id = 'sledHud'; host.appendChild(this.el);
    this.scoreEl = this.el.querySelector('.sh-score'); this.timeEl = this.el.querySelector('.sh-time');
    this.letterEls = [...this.el.querySelectorAll('.sh-jolly i')]; this.ballEl = this.el.querySelector('.sh-ball'); this.ballBar = this.el.querySelector('.sh-ball i');
    this.hintEl = this.el.querySelector('.sh-hint');
    this.jumpBtn = this.el.querySelector('.sh-jump');
    this.jumpHold = holdButton(this.jumpBtn, () => this.jump());
    this.G.ui.hold.sledJump = this.jumpHold;
    this.el.classList.toggle('touch', isTouch());
  }
  setScore(add, text, at, big) {
    if (add) this.score += add;
    this.scoreEl.textContent = Math.round(this.score).toLocaleString('en-US');
    if (text) this.pop(text, at, big ? 'big' : '');
  }
  pop(text, at, cls = '') {
    const p0 = at || this.rig.position, v = _a.copy(p0).project(this.camera); if (v.z > 1) return;
    const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
    const p = el('div', 'pop ' + cls, text); p.style.left = clamp(x, 60, innerWidth - 60) + 'px'; p.style.top = clamp(y - 30, 60, innerHeight - 60) + 'px'; this.G.ui.hud.appendChild(p);
    setTimeout(() => p.remove(), 1100);
  }
  say(text, sec = 2) { if (text) this.G.ui.toast(text, sec); }
  hint(text) { if (!text) { this.hintEl.hidden = true; return; } this.hintEl.hidden = false; this.hintEl.textContent = text; }
  // ---------------------------------------------------------------- controls
  key(c) { if (c === 'Space' || c === 'KeyJ' || c === 'Enter') this.jump(); }
  pad(b) { if (b === 0 || b === 1) this.jump(); }
  jump() {
    if (this.state !== 'ride' || this.air || this.tumbleT > 0) return;
    this.air = true; this.vh = this.P.hop; this.airT = 0; S.boing(null); S.jingle(null, 0.8, 4);
  }
  pause() {
    const G = this.G; if (G.paused) return;
    G.paused = true; G.input.onRelease();
    const resume = () => { G.paused = false; G.last = performance.now(); };
    const btns = [{ label: 'Keep going', cls: 'green', fn: resume }, this.stopBtn()];
    if (G.ui.fsWanted()) btns.push(G.ui.fsBtn());
    G.ui.card({ title: 'Paused', html: `<p class="small">${this.title} · ${this.where()}</p>`, buttons: btns });
  }
  stopBtn() { const G = this.G; return { label: 'Stop', cls: 'ghost', fn: () => { G.paused = false; G.quitRun(); } }; }
  steer(dt) {
    const G = this.G, inp = G.input, st = G.save.settings || {};
    let sx = 0, sy = 0;
    const p = inp.held;
    if (p) {
      const k = clamp(0.13 * Math.min(innerWidth, innerHeight), 55, 110) / (st.sens || 1);
      if (p.ox === undefined) { p.ox = p.sx; p.oy = p.sy; }
      let dx = p.x - p.ox, dy = p.y - p.oy; const d = Math.hypot(dx, dy);
      if (d > k) { const f = (d - k) / d; p.ox += dx * f; p.oy += dy * f; dx = p.x - p.ox; dy = p.y - p.oy; }
      sx = clamp(dx / k, -1, 1); sy = clamp(-dy / k, -1, 1);
      if (Math.abs(sx) < 0.08) sx = 0; if (Math.abs(sy) < 0.12) sy = 0;
      G.ui.stick(p.ox, p.oy, p.x, p.y, k);
    } else G.ui.stick(0, 0, 0, 0, 0);
    const ax = inp.axis();
    if (ax.x || ax.y) { sx = ax.x; sy = ax.y; }
    if (inp.takeTaps().length) this.jump();
    if (this.auto) { const a = this.autopilot(); sx = a.sx; sy = a.sy; if (a.jump) this.jump(); }
    // keys are all or nothing: ease the turn in and out
    this.sxS = damp(this.sxS || 0, sx, ax.x && !ax.analog ? 9 : 22, dt);
    return { sx: this.sxS, sy };
  }
  // a test pilot: grabs what's ahead and swerves round what isn't
  autopilot() {
    const s = this.s, R = this.F.R; let target = this.a * 0.6, jump = false, best = 1e9;
    const plan = this.plan && this.plan.find(q => s >= q[0] && s <= q[1]);
    if (plan) { const d = wrapA(plan[2] - this.a) * R; return { sx: clamp(d * 0.4, -1, 1), sy: 1, jump: false }; }
    const kick = this.C.kickers.some(K => K.lip > s && K.lip < s + this.v * 0.8);
    for (const o of this.obs) {
      if (o.s < s - 1) continue; if (o.s > s + Math.max(32, this.v * 0.8)) break;
      if (!o.alive || !o.crash || o.smash) continue;
      const ds = o.s - s, da = wrapA((o.swing ? o.swing(this.t + ds / Math.max(8, this.v)) : o.a) - this.a) * R;
      if (o.type === 'log') { if (ds < this.v * 0.28 + 1.5 && ds > 0) jump = true; continue; }
      if (this.air && o.h < 3) continue;
      if (Math.abs(da) < o.w + 1.4) { target = this.a + (da > 0 ? -1 : 1) * (o.w + 1.8) / R; best = -1; break; }
    }
    let pick = null, val = 0;
    if (best > 0) for (const it of this.items) {
      if (it.got || it.s < s + 2) continue; if (it.s > s + 55) break;
      if (it.h > 2.8) { if (!kick && it.s - s < this.v * 0.3 && Math.abs(wrapA(it.a - this.a)) < 0.3) jump = true; continue; }
      const w = PTS[it.type === 'letter' ? 'letter' : it.type] / (1 + (it.s - s) * 0.06);
      if (w > val) { val = w; pick = it; }
    }
    if (pick) target = pick.a;
    // in the cave, the test pilot goes all the way round when nothing better is near
    if (this.F.tube && this.autoRoll && best > 0 && (!pick || pick.type === 'cane') && this.s > this.C.tube[0] + 40 && this.s < this.C.tube[1] - 60) return { sx: 1, sy: 1, jump: false };
    const d = wrapA(target - this.a) * R;
    return { sx: clamp(d * 0.4, -1, 1), sy: this.autoSy ?? 1, jump };
  }
  // ---------------------------------------------------------------- every step
  update(dt) {
    if ((this.G.paused && !this.ended) || !this.el) return;
    this.t += dt;
    const W = this.W;
    if (this.state === 'count') this.countdown(dt);
    else if (this.state === 'ride') this.ride(dt);
    else if (this.state === 'fly') this.finale(dt);
    if (this.extra) this.extra(dt); // whatever else moves on this mountain
    this.animate(dt);
    this.updateItems(dt);
    this.updateDebris(dt);
    W.puffs.update(dt); W.sparks.update(dt);
    this.updateCamera(dt);
    fogCull(W.cull, this.camera, W.fog); fogCull(this.cull, this.camera, W.fog);
    this.windLines(dt);
    W.sky.update(this.camera, this.t); W.snow.update(this.camera, this.t);
    // the moon's shadow and the lantern follow the sled
    const rp = this.rig.position;
    W.moon.position.set(rp.x - 14, rp.y + 30, rp.z + 10); W.moon.target.position.copy(rp);
    W.lamp.position.copy(rp).addScaledVector(this.F.t, 1.5).addScaledVector(this.F.loop > 0.02 ? this.F.u : UP, 2.2);
    const cp = this.camera.position, f = _a.set(0, 0, -1).applyQuaternion(this.camera.quaternion), u = _b.copy(this.camera.up);
    setListener(cp.x, cp.y, cp.z, f.x, f.y, f.z, u.x, u.y, u.z);
  }
  countdown(dt) {
    const k = Math.floor(this.t);
    if (this.t > 0.6 && this.lastCount !== k && k >= 1 && k <= 3) { this.lastCount = k; this.G.ui.countdown(String(4 - k)); S.bell(null, [523, 659, 784][k - 1], 0.6); }
    if (this.t >= 4) {
      this.state = 'ride'; this.v = this.P.start; this.G.ui.countdown('GO!'); S.dash(); this.cheer(0.9);
      this.say(this.touch ? 'Steer with your thumb · tap to jump' : (this.G.input.pad && this.G.input.pad.on ? 'Stick to steer · A to jump' : '← → steer · ↑ tuck · Space to jump'), 3);
      this.firework(this.rig.position.clone().add(_sv.set(-20, 30, 40))); this.firework(this.rig.position.clone().add(_sv.set(25, 34, 50)));
    }
    this.place(false);
  }
  ride(dt) {
    const TK = this.TK, F = TK.at(this.s, this.F), P = this.P;
    this.rideT += dt; this.parts.time = this.rideT;
    if (this.tumbleT > 0) this.G.input.takeTaps();
    const { sx, sy } = this.tumbleT > 0 ? { sx: 0, sy: 0 } : this.steer(dt);
    this.tuck = Math.max(0, sy); this.brake = Math.max(0, -sy);
    // ---- along the track
    let acc = G_ * P.pull * Math.sin(F.pit) - P.drag * this.v * this.v - P.fric + this.tuck * P.tuck - this.brake * 12;
    // and it always pushes on towards a good cruising speed, so a gentle stretch or a tumble never feels like the brakes are on
    if (this.brake < 0.2) acc += Math.max(0, (F.kind.vc || 0) - this.v) * P.cruise;
    if (this.air) acc = -P.drag * this.v * this.v * 0.5;
    this.v = clamp(this.v + acc * dt, this.rideT < 1.5 ? 0 : P.vmin, this.boostT > 0 ? P.boostv : P.vmax);
    if (this.boostT > 0) this.boostT -= dt;
    const s0 = this.s; this.s += this.v * dt;
    // ---- round the trough
    const tube = F.tube, R = F.R;
    if (!this.air) {
      // the stick sets how fast the sled slides round the trough; gravity and the bends add a gentle drift
      // (in a loop the sled is pressed to the track all the way round, so there it never falls away from the bottom)
      const gEff = G_ * lerp(Math.cos(F.pit), 1, F.loop) * (tube ? 0.55 : 1), VL = tube ? P.vlt : P.vl;
      let dda = (sx * VL / R - this.da) * 5.5 + (-gEff * Math.sin(this.a) + this.v * this.v * F.kap * Math.cos(this.a)) / R * 0.6;
      // the last stretch of the cave sets the sled the right way up again
      if (tube && this.s > this.C.tube[1] - (this.C.level || 46)) { const tgt = Math.round(this.a / TAU) * TAU; dda += -(this.a - tgt) * 7 - this.da * 3; }
      this.da = clamp(this.da + dda * dt, -2.6, 2.6);
      this.a += this.da * dt;
      if (!tube) { if (this.a > F.tm) { this.a = F.tm; this.da = Math.min(0, this.da); } if (this.a < -F.tm) { this.a = -F.tm; this.da = Math.max(0, this.da); } }
    } else this.a += this.da * dt * 0.5;
    // barrel rolls in the cave
    if (tube) {
      if (this.a > this.rollRef + TAU) { this.rollRef += TAU; this.roll(); }
      else if (this.a < this.rollRef - TAU) { this.rollRef -= TAU; this.roll(); }
    } else if (Math.abs(this.a) > Math.PI) { this.a = wrapA(this.a); this.rollRef = 0; }
    if (!tube && Math.abs(this.a) <= Math.PI) this.rollRef = Math.round(this.a / TAU) * TAU;
    // ---- up in the air
    if (F.loop > 0.5) this.loopIn = true;
    else if (this.loopIn && F.loop < 0.05) { this.loopIn = false; this.looped(); }
    this.C.kickers.forEach(K => {
      // a hop just before the lip still gets the whole launch
      if (s0 < K.lip && this.s >= K.lip && (!this.air || (this.h - K.h < 1.2 && this.tumbleT <= 0))) {
        let vz = Math.min(P.kick, this.v * (K.h / K.up) * 1.15 + 2.2);
        if (K.gap) { const tn = (K.gap + 3) / this.v, need = (GA / 2 * tn * tn - K.h + 0.6) / tn; vz = Math.max(vz, need); }
        if (this.air && this.vh > vz) return;
        this.air = true; this.vh = vz; this.h = Math.max(this.h, K.h); this.airT = 0; S.whoosh();
        if (K.pop) vz = this.vh = K.pop;
        this.overLip(K);
      }
    });
    const bump = F.bump;
    if (this.air) {
      this.airT += dt; this.vh -= GA * dt; this.h += this.vh * dt;
      if (F.gap && this.h < 0.8) { this.vh = Math.max(this.vh, 5); this.h = 0.8; }
      if (!F.gap && this.h <= bump && this.vh < 0) this.land(bump);
    } else this.h = bump;
    // ---- what's around
    this.collide(F, s0);
    this.collect(F, s0);
    if (this.tumbleT > 0) { this.tumbleT -= dt; }
    if (this.safeT > 0) this.safeT -= dt;
    if (this.streakT > 0) { this.streakT -= dt; if (this.streakT <= 0) this.streak = 0; }
    this.zoneFx(F);
    this.chase(dt, F);
    this.trail(dt, F);
    this.hints(F);
    // sound
    this.runners.set(this.v * P.snd, F.kind.surf, this.air); // (the sounds were tuned for the slower sled: keep their rise across the new speeds)
    this.wind.set(this.v * P.snd * 1.18, sx);
    if (Math.floor(this.rideT * 2) !== this.tempoTick) { this.tempoTick = Math.floor(this.rideT * 2); setTempo(this.tempo()); }
    this.showTime();
    // off the end of the ice cliff
    if (this.s >= TK.L - 0.5) this.launch();
    this.place(false);
  }
  tempo() { const [v0, dv, k] = this.P.tempo; return 1 + clamp((this.v - v0) / dv, 0, 1) * k; }
  showTime() { this.timeEl.textContent = fmtT(this.rideT, true); }
  overLip(K) { if (K.gap) this.say('Over the frozen creek!', 1.6); }
  looped() { this.parts.loops++; this.setScore(PTS.loop, 'LOOP THE LOOP! +300', null, true); S.whee(); S.sparkle(null, 1.5); this.cheer(0.9); }
  roll() {
    this.parts.rolls++; this.setScore(PTS.roll, 'BARREL ROLL! +500', null, true); S.whee(); S.sparkle(null, 1.5);
    if (this.parts.rolls === 1) this.say('Whee! Upside down!', 1.8);
  }
  land(bump) {
    const hard = -this.vh;
    this.air = false; this.h = bump; this.vh = 0;
    if (this.airT > 0.75) { const p = Math.floor(this.airT / 0.5) * 100; this.parts.air += p; this.setScore(p, `BIG AIR! +${p}`, null, this.airT > 1.4); }
    S.thump(null, clamp(hard / 10, 0.3, 1)); S.jingle(null, 1.2, 6);
    for (let i = 0; i < 14; i++) this.W.puffs.emit(this.rig.position.x + (Math.random() - 0.5) * 2, this.rig.position.y + 0.2, this.rig.position.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 5, 1 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.5, 0.9, '#f4f8ff', 0.8, 2);
    this.shake = Math.max(this.shake, clamp(hard / 30, 0, 0.35));
  }
  // ---------------------------------------------------------------- bumping into things
  collide(F, s0 = this.s) {
    const s = this.s, R = F.R;
    for (const o of this.obs) {
      if (o.s < s0 - 3) continue; if (o.s > s + 3) break;
      if (!o.alive) continue;
      if (o.swing) o.a = o.swing(this.t);
      if ((o.s < s0 ? s0 - o.s : o.s > s ? o.s - s : 0) > o.len + 1.0) continue;
      const da = Math.abs(wrapA(o.a - this.a)) * R;
      if (da > o.w + 0.75) continue;
      if (this.h - F.bump > o.h) continue;
      if (o.boost) { o.alive = false; setTimeout(() => { o.alive = true; }, 1500); this.boost(); continue; }
      if (o.smash) { this.smash(o); continue; }
      if (this.safeT > 0) continue;
      this.tumble(o);
    }
  }
  boost() {
    this.boostT = 1.4; this.v = Math.min(this.P.boostv, this.v + 12); S.boost(); S.magic(null, true);
    this.setScore(0, 'ZOOM!', null, false);
    for (let i = 0; i < 20; i++) this.W.sparks.emit(this.rig.position.x, this.rig.position.y + 0.5, this.rig.position.z, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, 0.3, 0.8, i % 2 ? '#ff4060' : '#ffffff', 0, 2);
  }
  smash(o) {
    o.alive = false; const p = o.p || this.rig.position;
    if (o.type === 'crystal') {
      o.im.setMatrixAt(o.ii, _m.makeScale(0, 0, 0)); o.im.instanceMatrix.needsUpdate = true;
      this.parts.smashed++; this.setScore(PTS.snowman, 'TINKLE! +50', p);
      S.twinkle(p); S.chime(); this.v *= 0.97;
      for (let i = 0; i < 26; i++) this.W.sparks.emit(p.x, p.y + Math.random() * 1.5, p.z, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, 0.3, 0.9, i % 2 ? '#9ae8ff' : '#e0c8ff', 0, 1);
    } else if (o.type === 'snowman') {
      o.im.setMatrixAt(o.ii, _m.makeScale(0, 0, 0)); o.im.instanceMatrix.needsUpdate = true;
      this.parts.smashed++; this.setScore(PTS.snowman, 'POOF! +50', p);
      S.snowSlide(p); S.thump(p, 0.5);
      for (let i = 0; i < 30; i++) this.W.puffs.emit(p.x, p.y + Math.random() * 3, p.z, (Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8, 0.8, 1.2, '#f4f8ff', 1.2, 3);
      this.v *= 0.93;
    } else if (o.type === 'pile') {
      o.mesh.visible = false; this.parts.smashed++; this.setScore(PTS.pile, 'PRESENTS! +150', p);
      S.crunch(p); S.sparkle(p, 1.4); S.jingle(p, 1.4, 8);
      this.burst(p, 6, this.v);
      this.v *= 0.94;
    } else if (o.type === 'wall') {
      o.mesh.visible = false; this.setScore(300, 'CRASH! +300', o.p, true);
      S.potCrash(o.p); S.sparkle(o.p, 2); S.fanfare(); this.cheer(1);
      this.burst(o.p, 20, this.v, 6);
      this.say('Out the front door!', 1.6);
    }
  }
  // presents fly everywhere
  burst(p, n, v, spread = 2) {
    const dir = this.F.t;
    for (let i = 0; i < n; i++) {
      const d = this.debris.find(x => x.life <= 0) || this.debris[Math.floor(Math.random() * this.debris.length)];
      d.m.visible = true; d.m.position.set(p.x + (Math.random() - 0.5) * spread, p.y + 0.5 + Math.random() * spread, p.z + (Math.random() - 0.5) * spread);
      d.v.copy(dir).multiplyScalar(v * (0.5 + Math.random() * 0.6)).add(_sv.set((Math.random() - 0.5) * 10, 4 + Math.random() * 7, (Math.random() - 0.5) * 10));
      d.w.set(Math.random() * 8, Math.random() * 8, Math.random() * 8); d.life = 2.2; d.m.scale.setScalar(0.8 + Math.random() * 0.8);
    }
    for (let i = 0; i < 24; i++) this.W.sparks.emit(p.x, p.y + 1, p.z, (Math.random() - 0.5) * 10, Math.random() * 8, (Math.random() - 0.5) * 10, 0.25, 1, BULBS[i % 5], 0, 6);
  }
  tumble(o) {
    (this.log || (this.log = [])).push(`${o.type}@${Math.round(o.s)}(s${Math.round(this.s)} a${this.a.toFixed(2)}/${o.a.toFixed(2)} h${(this.h - this.F.bump).toFixed(1)} v${Math.round(this.v)}${this.air ? ' air' : ''})`);
    this.tumbleT = 1.1; this.safeT = 2.2; this.parts.tumbles++; this.v *= 0.45; this.streak = 0;
    this.da += (wrapA(this.a - o.a) >= 0 ? 1 : -1) * 0.8;
    if (!this.air) { this.air = true; this.vh = 4; this.airT = -10; }
    const p = this.rig.position;
    S.thump(p, 1); S.snowSlide(p); S.jingle(p, 1.6, 9);
    if (Math.random() < 0.6) setTimeout(() => this.cheer(0.7), 500);
    for (let i = 0; i < 26; i++) this.W.puffs.emit(p.x, p.y + 0.5, p.z, (Math.random() - 0.5) * 7, Math.random() * 5, (Math.random() - 0.5) * 7, 0.7, 1.1, '#f4f8ff', 1, 3);
    this.shake = 0.45;
    const L = this.oofs(); this.say(L[this.parts.tumbles % L.length], 1.4);
  }
  oofs() { return ['Oof! Ho ho... oh.', 'Whoops-a-daisy!', this.plum ? 'Snow in my bun!' : 'Snow in my beard!', 'Hold on, Elfy!']; }
  // ---------------------------------------------------------------- picking things up
  collect(F, s0 = this.s) {
    const s = this.s, R = F.R, hh = this.h - F.bump, near = this.P.grab;
    for (const it of this.items) {
      if (it.s < s0 - 2) continue; if (it.s > s + 2) break;
      if (it.got || (it.s < s0 ? s0 - it.s : it.s > s ? it.s - s : 0) > 1.8) continue;
      if (Math.abs(wrapA(it.a - this.a)) * R > near) continue;
      if (Math.abs(hh + 0.9 - it.h) > 1.9) continue;
      it.got = true; this.got(it);
    }
  }
  got(it) {
    const p = it.p;
    if (it.type === 'cane') {
      this.parts.canes++; this.streak = this.streakT > 0 ? this.streak + 1 : 0; this.streakT = 0.9;
      this.setScore(PTS.cane); S.pick(this.streak);
      for (let i = 0; i < 4; i++) this.W.sparks.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3, 0.18, 0.5, i % 2 ? '#ff4060' : '#ffffff', 0, 2);
    } else if (it.type === 'gift') {
      this.parts.gifts++; this.setScore(PTS.gift, '+100', p); S.sparkle(p, 1.2); S.jingle(p, 1, 6);
    } else if (it.type === 'bell') {
      this.parts.bells++; this.setScore(PTS.bell, 'GOLDEN BELL! +250', p, true); S.bell(null, 1047, 0.8); S.sparkle(p, 1.6);
    } else if (it.type === 'letter') {
      this.parts.letters[it.n] = 1; it.obj.visible = false; this.letterEls[it.n].classList.add('on');
      this.setScore(PTS.letter, `${this.C.letters[it.n]}! +500`, p, true); S.newThing(); S.sparkle(p, 2);
      const got = this.parts.letters.filter(Boolean).length, [first, all, last] = this.spellText();
      if (got === 1) this.say(first, 2.4);
      if (this.parts.letters.every(Boolean)) { setTimeout(() => { this.setScore(PTS.jolly, all, null, true); S.fanfare(); this.cheer(1); this.say(last, 2.6); }, 500); }
    }
    for (let i = 0; i < 6; i++) this.W.sparks.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 4, Math.random() * 4, (Math.random() - 0.5) * 4, 0.22, 0.6, '#ffe070', 0, 1);
  }
  spellText() { return ['Spell J · O · L · L · Y for a big bonus!', 'J O L L Y !  +2,500', 'JOLLY! All five letters!']; }
  // only the things just behind and ahead are drawn: each frame they're packed into the front of their instance list
  updateItems(dt) {
    const s = this.s, t = this.t;
    for (const m of this.itemMeshes) m.userData.n = 0;
    for (const it of this.items) {
      if (it.s > s + this.P.see) break;
      if (!it.im) { if (it.obj && !it.got) { it.obj.position.copy(it.p).addScaledVector(it.up, Math.sin(t * 3 + it.s) * 0.15); } continue; }
      if (it.got || it.s < s - 30) continue;
      const spin = t * 3 + it.s * 0.7;
      _c.copy(it.fw).multiplyScalar(Math.cos(spin)).addScaledVector(_b.crossVectors(it.up, it.fw), Math.sin(spin));
      _a.copy(it.p).addScaledVector(it.up, Math.sin(t * 3 + it.s) * 0.12);
      it.im.setMatrixAt(it.im.userData.n++, orient(_a, it.up, _c, 1, _m));
    }
    for (const m of this.itemMeshes) { m.count = m.userData.n; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
  updateDebris(dt) {
    for (const d of this.debris) {
      if (d.life <= 0) continue;
      d.life -= dt; d.v.y -= 14 * dt; d.m.position.addScaledVector(d.v, dt);
      d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt;
      if (d.life <= 0) d.m.visible = false;
    }
  }
  // ---------------------------------------------------------------- the places along the way
  zoneFx(F) {
    const z = this.C.zone(F.kname), W = this.W, k = 0.035, tgt = this.C.looks[z];
    W.hemi.color.lerp(tgt.sky, k); W.hemi.groundColor.lerp(tgt.gnd, k); W.hemi.intensity = lerp(W.hemi.intensity, tgt.hi, k);
    W.fog.color.lerp(tgt.fog, k); W.fog.density = lerp(W.fog.density, tgt.fd, k);
    W.lamp.intensity = lerp(W.lamp.intensity, tgt.lamp, k); W.fill.intensity = lerp(W.fill.intensity, tgt.fill, k);
    W.fill.position.copy(this.rig.position).addScaledVector(F.u, 3);
    if (z !== this.zone) {
      const was = this.zone; this.zone = z; this.enter(z, was);
    }
  }
  enter(z, was) {
    if (z === 'cave') { setReverb({ decay: 3.2, wet: 0.6, bright: 0.8, pre: 0.03 }); this.say('The Ice Cave! Ride the walls!', 2.2); S.magic(null, true); }
    else if (z === 'hall') { setReverb({ decay: 1.1, wet: 0.4, bright: 0.4 }); this.say('Through the workshop!', 1.8); S.jingle(null, 1.5, 9); }
    else if (z === 'chase' && was) { setReverb({ decay: 1.8, wet: 0.3, bright: 0.6 }); }
    else if (was === 'cave') setReverb({ decay: 1.8, wet: 0.3, bright: 0.6 });
    this.W.snow.visible = z !== 'cave' && z !== 'hall';
  }
  // the snowball: it falls off the workshop roof as the sled bursts out, and grows
  chase(dt, F) {
    const B = this.ball, TK = this.TK, Q = this.C.ball;
    if (!B.on && this.s > Q.from) {
      B.on = true; B.s = Q.at; B.r = Q.r0; this.ballMesh.visible = true; this.peekT = 1.7;
      this.ballStart(); this.ballEl.hidden = false;
    }
    if (!B.on) return;
    const prog = clamp((B.s - Q.at - 4) / (TK.L - Q.at - 4), 0, 1);
    B.r = Q.r0 + prog * (Q.r1 - Q.r0);
    // the snowball keeps its own pace: slow down (or tumble) and it catches up
    const want = lerp(Q.gap[0], Q.gap[1], prog), gap = this.s - B.s;
    B.pace = damp(B.pace ?? this.v, this.v, this.v < (B.pace ?? 0) ? 0.45 : 3, dt);
    const vb = clamp(B.pace + (gap - want) * 0.7, 12, this.P.boostv + 10);
    if (this.state === 'ride') B.s += vb * dt;
    B.spin += vb * dt / B.r;
    const BF = TK.at(Math.min(B.s, TK.L - 1), this.CF);
    _a.copy(BF.C).addScaledVector(BF.u, B.r);
    this.ballMesh.position.copy(_a); this.ballMesh.scale.setScalar(B.r);
    this.ballMesh.quaternion.setFromAxisAngle(BF.r, B.spin);
    const near = clamp(1 - (gap - B.r) / 60, 0, 1);
    this.rumble.set(near, B.r);
    this.shake = Math.max(this.shake, near * near * 0.22);
    this.ballBar.style.width = Math.round(near * 100) + '%';
    this.ballEl.classList.toggle('close', near > 0.7);
    if (gap < B.r + 1.2 && this.state === 'ride') this.gobble();
    this.ballTrail(near, B);
  }
  ballStart() { S.snowSlide(this.rig.position); setTimeout(() => S.thump(null, 1), 300); this.say('Uh oh... SNOWBALL!', 2.2); setKey(2); }
  ballTrail(near, B) {
    if (Math.random() < near * 0.4) { const p = this.ballMesh.position; this.W.puffs.emit(p.x + (Math.random() - 0.5) * B.r * 2, p.y - B.r * 0.8, p.z + (Math.random() - 0.5) * B.r * 2, (Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4, B.r * 0.25, 1.2, '#f0f4ff', 1, 1); }
  }
  gobble() {
    const B = this.ball; this.parts.gobbled++;
    B.s = this.s - this.C.ball.spit; B.pace = this.v; this.v = Math.min(this.P.vmax, this.v + 10); this.boostT = 1.2; this.flash = 1;
    S.thump(null, 1); S.snowSlide(null); S.whee();
    this.say(this.gobbleText(), 2.2); this.setScore(0, 'PTOO!', null, true);
    const p = this.rig.position;
    for (let i = 0; i < 40; i++) this.W.puffs.emit(p.x, p.y + 1, p.z, (Math.random() - 0.5) * 10, Math.random() * 7, (Math.random() - 0.5) * 10, 0.9, 1.3, '#f4f8ff', 1.4, 2);
  }
  gobbleText() { return 'Gobbled! ...and spat out the front!'; }
  // streaks of wind rushing past when the sled is really going (and a little rumble at top speed)
  windLines(dt) {
    const m = this.lines; if (!m) return;
    const go = this.state === 'ride' && !this.ended && this.tumbleT <= 0;
    const k = go ? clamp((this.v - this.P.wind[0]) / this.P.wind[1], 0, 1) * 0.55 + (this.boostT > 0 ? 0.35 : 0) : 0;
    m.material.opacity = damp(m.material.opacity, k, 5, dt); m.visible = m.material.opacity > 0.01;
    if (go && this.v > this.P.shake && !this.air) this.shake = Math.max(this.shake, (this.v - this.P.shake) * 0.004);
    if (!m.visible) return;
    m.position.copy(this.camera.position); m.quaternion.copy(this.camera.quaternion);
    const L = clamp(this.v * 0.08, 0.6, 6), P = m.userData.p;
    for (let i = 0; i < P.length; i++) {
      const q = P[i]; q.z += this.v * dt;
      if (q.z > 1) { q.z -= 48; lineSpot(q); }
      _m.makeScale(1, 1, L).setPosition(q.x, q.y, q.z); m.setMatrixAt(i, _m);
      // each fades in far away and out again before it gets close enough to look like a scratch on the screen
      const f = clamp((q.z + 48) / 12, 0, 1) * clamp((-q.z - 4) / 8, 0, 1); m.setColorAt(i, _col.setScalar(f));
    }
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
  // snow spray from the runners, ice glitter in the cave
  trail(dt, F) {
    if (this.air) return;
    const n = this.v > 20 ? 2 : 1, p = this.rig.position, kn = F.kname;
    for (let i = 0; i < n; i++) {
      const side = Math.random() < 0.5 ? -0.42 : 0.42;
      _a.copy(p).addScaledVector(this.F.r, side).addScaledVector(this.F.t, -0.9);
      if (kn === 'hall') continue;
      if (F.tube) this.W.sparks.emit(_a.x, _a.y, _a.z, (Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2, 0.08, 0.5, Math.random() < 0.5 ? '#9ae8ff' : '#ffffff', 0, 0.5);
      else this.W.puffs.emit(_a.x, _a.y + 0.1, _a.z, (Math.random() - 0.5) * 2 + this.F.r.x * side * 5, 0.5 + Math.random() * 1.0, (Math.random() - 0.5) * 2 + this.F.r.z * side * 5, 0.12 + this.v * 0.004, 0.45, '#f4f8ff', 0.5, 3);
    }
  }
  hints(F) {
    if (this.hintN >= 3) { if (!this.hintEl.hidden) this.hint(null); return; }
    const log = this.obs.find(o => o.type === 'log' && o.s > this.s && o.s < this.s + Math.max(38, this.v * 1.5) && o.alive);
    if (log && !this.air) { this.hint(this.touch ? 'JUMP!  Tap the screen' : 'JUMP!  Press Space'); this.jumpBtn.classList.add('pulse'); this.hinting = log; }
    else if (this.hinting && this.s > this.hinting.s) { this.hinting = null; this.hintN++; this.hint(null); this.jumpBtn.classList.remove('pulse'); }
  }
  // ---------------------------------------------------------------- the end: off the cliff, and the reindeer catch the sled
  launch() {
    this.state = 'fly'; this.flyT = 0; this.air = true; this.caught = false;
    const F = this.TK.at(this.TK.L - 1, this.F);
    this.fwH = V(F.t.x, 0, F.t.z).normalize(); this.sideH = V().crossVectors(this.fwH, UP).normalize();
    this.flyV = V().copy(F.t).multiplyScalar(Math.max(this.v, 24)).add(_sv.set(0, 4, 0));
    this.flyP = this.rig.position.clone();
    this.camOff = V().subVectors(this.camera.position, this.flyP); this.lookOff = V().copy(this.lastLook || this.flyP).sub(this.flyP);
    this.timeEl.textContent = fmtT(this.rideT, true);
    S.whoosh(); S.whee(); setTimeout(() => this.cheer(1), 300);
    this.say('Wheeeeee!', 1.2);
    this.jumpBtn.hidden = true; this.runners.mute(); this.rumble.mute(); this.wind.set(20, 0); this.ballEl.hidden = true; this.hint(null);
    W_fog(this.W, 0.0016);
    // the team swoops in from the side
    this.team = [];
    for (let i = 0; i < 8; i++) { const d = makeReindeer(31 + i); d.scale.setScalar(0.95); d.visible = false; this.W.scene.add(d); this.team.push(d); }
    if (!this.reins) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
      this.reins = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.6), toneMapped: false })); this.reins.frustumCulled = false; this.dyn.add(this.reins);
    }
    this.reins.visible = false;
    // the snowball rolls on to the edge, then sails off after the sled
    const B = this.ball;
    if (!B.on || B.s < this.TK.L - 90) { B.on = true; B.s = this.TK.L - 30; this.ballMesh.visible = true; }
    B.fly = { stage: 'roll', v: Math.max(this.v, 26) };
    this.rockets = [];
  }
  finale(dt) {
    const t = this.flyT += dt, W = this.W, fw = this.fwH, CATCH = 1.1;
    if (t < CATCH) {
      // a moment of slow motion over the edge
      const k = 0.5; this.flyV.y -= G_ * dt * k; this.flyP.addScaledVector(this.flyV, dt * k);
    } else {
      if (!this.caught) { this.caught = true; S.reindeer(this.flyP); S.jingle(null, 1.6, 10); S.dash(); this.say('The reindeer caught us!', 2.2); playSong('wish', { restart: true, fade: 0.3 }); setKey(0); setTempo(1); }
      _a.copy(fw).multiplyScalar(24).add(_sv.set(0, -5, 0));
      this.flyV.lerp(_a, 1 - Math.exp(-1.6 * dt)); this.flyP.addScaledVector(this.flyV, dt);
    }
    // the sled stays the right way up: nose along the way it's going, no more than a gentle tilt
    const hv = Math.hypot(this.flyV.x, this.flyV.z), pit = clamp(Math.atan2(this.flyV.y, hv), -0.4, 0.45);
    const fwd = _z.copy(fw).multiplyScalar(Math.cos(pit)).addScaledVector(UP, Math.sin(pit));
    const up = _b.copy(UP).multiplyScalar(Math.cos(pit)).addScaledVector(fw, -Math.sin(pit)).applyAxisAngle(fwd, Math.sin(t * 1.7) * 0.08);
    this.rig.position.copy(this.flyP);
    orient(this.flyP, up, fwd, 1, _m); this.rig.quaternion.setFromRotationMatrix(_m);
    this.body.rotation.set(0, 0, 0); this.body.position.y = 0;
    // reindeer: in pairs ahead of the sled, swooping in from the left
    const rows = [];
    this.team.forEach((d, i) => {
      const row = i >> 1, sx = i % 2 ? -0.8 : 0.8;
      const slot = this.rig.localToWorld(_a.set(sx, 0.3 + row * 0.12, 3.4 + row * 3.0));
      const e = smooth(clamp((t - 0.2 - row * 0.15) / 0.9, 0, 1));
      const from = _c.copy(slot).addScaledVector(this.sideH, -26 - row * 5).add(_sv.set(0, 12 + row * 2, 0)).addScaledVector(fw, -6);
      d.visible = true; d.position.lerpVectors(from, slot, e).y += Math.sin(e * Math.PI) * 3;
      d.quaternion.copy(this.rig.quaternion);
      animReindeer(d, dt, 1.4);
      rows[i] = e > 0.96;
    });
    // golden reins from the front of the sled to the first pair, then pair to pair
    if (this.caught) {
      const r = this.reins.geometry.attributes.position, A = this.team; let n = 0;
      const put = v => { r.setXYZ(n++, v.x, v.y + 0.05, v.z); };
      const f1 = this.rig.localToWorld(_a.set(0.42, 0.55, 1.05)).clone(), f2 = this.rig.localToWorld(_a.set(-0.42, 0.55, 1.05)).clone();
      if (rows[0]) { put(f1); put(A[0].position); put(f2); put(A[1].position); }
      for (let row = 1; row < 4; row++) if (rows[row * 2]) { put(A[row * 2 - 2].position); put(A[row * 2].position); put(A[row * 2 - 1].position); put(A[row * 2 + 1].position); }
      r.needsUpdate = true; this.reins.geometry.setDrawRange(0, n); this.reins.visible = n > 0;
    }
    // the snowball reaches the edge, sails off and lands in the square as a snowman
    const B = this.ball, TK = this.TK;
    if (B.fly && B.fly.stage === 'roll') {
      B.s += B.fly.v * dt; B.spin += B.fly.v * dt / B.r;
      const BF = TK.at(Math.min(B.s, TK.L - 1), this.CF); this.ballMesh.position.copy(BF.C).addScaledVector(BF.u, B.r); this.ballMesh.quaternion.setFromAxisAngle(BF.r, B.spin);
      if (B.s >= TK.L - 1) {
        const p = this.ballMesh.position, tf = 3.0, tgt = W.plaza;
        B.fly = { stage: 'air', p: p.clone(), v: V((tgt.x - p.x) / tf, (tgt.y + B.r - p.y + 4.9 * tf * tf) / tf, (tgt.z - p.z) / tf) };
        S.whoosh();
      }
    } else if (B.fly && B.fly.stage === 'air') {
      B.fly.v.y -= G_ * dt; B.fly.p.addScaledVector(B.fly.v, dt); this.ballMesh.position.copy(B.fly.p); B.spin += dt * 2.5; this.ballMesh.quaternion.setFromAxisAngle(this.sideH, B.spin);
      if (B.fly.p.y <= W.plaza.y + B.r && B.fly.v.y < 0) { B.fly.stage = 'done'; this.snowmanLanding(); }
    }
    if (this.bigSnowman) { const k = Math.min(1, (t - this.bigSnowman.t0) / 0.7); this.bigSnowman.m.scale.setScalar(this.bigSnowman.r * (k < 1 ? smooth(k) * (1 + Math.sin(k * Math.PI) * 0.25) : 1)); }
    // fireworks over the North Pole: rockets climb, then burst
    if (t > 1.4) {
      this.fwT = (this.fwT || 0) - dt;
      if (this.fwT <= 0) {
        this.fwT = 0.28 + Math.random() * 0.35;
        const v0 = W.village, p = V(v0.x + (Math.random() - 0.5) * 240, v0.y + 30, v0.z + (Math.random() - 0.5) * 240);
        this.rockets.push({ p, v: V((Math.random() - 0.5) * 8, 62 + Math.random() * 18, (Math.random() - 0.5) * 8), t: 0, life: 1.1 + Math.random() * 0.5 });
      }
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const rk = this.rockets[i]; rk.t += dt; rk.v.y -= 20 * dt; rk.p.addScaledVector(rk.v, dt);
      W.sparks.emit(rk.p.x, rk.p.y, rk.p.z, (Math.random() - 0.5) * 2, -4, (Math.random() - 0.5) * 2, 5, 0.5, '#ffd890', -6, 0);
      if (rk.t >= rk.life) { this.firework(rk.p); this.rockets.splice(i, 1); }
    }
    if (t > 7 && !this.ended) {
      this.ended = true;
      if (!this.parts.tumbles) this.setScore(PTS.clean);
      this.G.runOver(this);
    }
  }
  snowmanLanding() {
    const W = this.W, B = this.ball, p = W.plaza;
    this.ballMesh.visible = false;
    const m = new THREE.Mesh(this.snowmanGeo || (this.snowmanGeo = makeSnowman()), MAT.vc); m.position.copy(p); m.rotation.y = this.F.yaw + Math.PI; m.scale.setScalar(0.01); this.dyn.add(m);
    this.bigSnowman = { m, r: B.r * 1.15, t0: this.flyT };
    for (let i = 0; i < 3; i++) setTimeout(() => { if (this.el) this.firework(V(p.x + (Math.random() - 0.5) * 30, p.y + 40 + Math.random() * 20, p.z + (Math.random() - 0.5) * 30)); }, 200 + i * 220);
    S.thump(p, 1); S.snowSlide(p); setTimeout(() => S.chime(), 300);
    for (let i = 0; i < 40; i++) this.W.puffs.emit(p.x + (Math.random() - 0.5) * 20, p.y + Math.random() * 10, p.z + (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, Math.random() * 14, (Math.random() - 0.5) * 20, 2.5, 1.6, "#f4f8ff", 1.5, 6);
    this.say('...and the snowball became a snowman!', 2.6);
  }
  firework(p, n = 54) {
    const cols = ['#ff4060', '#ffd040', '#60ff80', '#60a0ff', '#ff70d0', '#ffffff'], c = cols[Math.floor(Math.random() * cols.length)], c2 = cols[Math.floor(Math.random() * cols.length)];
    const far = this.state === 'fly', sp0 = (far ? 34 : 20) + Math.random() * 10, ring = Math.random() < 0.3, size = far ? 13 : 4.2;
    for (let i = 0; i < n; i++) {
      const th = Math.random() * TAU, ph = ring ? Math.PI / 2 + (Math.random() - 0.5) * 0.15 : Math.acos(2 * Math.random() - 1), sp = sp0 * (0.85 + Math.random() * 0.15);
      this.W.sparks.emit(p.x, p.y, p.z, Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp, Math.sin(ph) * Math.sin(th) * sp, size, 1.7 + Math.random() * 0.4, i % 3 ? c : c2, -size * 0.4, 6);
    }
    S.firework(p);
  }
  // ---------------------------------------------------------------- where everything is drawn
  place(first) {
    if (this.state === 'fly') return;
    const TK = this.TK, F = TK.at(this.s, this.F), R = F.R;
    const p = TK.pt(F, this.a, this.h - F.bump, _a), n = TK.normal(F, this.a, _b);
    this.rig.position.copy(p);
    // nose along the track, leaning into the turn, slewing with sideways speed
    const slew = Math.atan2(this.da * R, Math.max(this.v, 4)) * 0.6;
    _z.copy(F.t).applyAxisAngle(n, -slew);
    orient(p, n, _z, 1, _m); this.rig.quaternion.setFromRotationMatrix(_m);
    this.lean = damp(this.lean || 0, clamp(-(this.sxS || 0) * 0.35 - this.da * 0.15, -0.5, 0.5), 8, 1 / 60);
    this.body.rotation.set(0, 0, this.lean);
    if (this.tumbleT > 0) { const k = 1 - this.tumbleT / 1.1; this.body.rotation.z += k * TAU * (this.da >= 0 ? 1 : -1); this.body.rotation.y = Math.sin(k * Math.PI) * 0.8; this.body.position.y = Math.sin(k * Math.PI) * 1.2; }
    else this.body.position.y = 0;
  }
  animate(dt) {
    const air = this.air && this.state === 'ride', fly = this.state === 'fly';
    const u = this.rider.userData;
    animSanta(this.rider, dt, 'sit');
    if (air || fly || this.tumbleT > 0) { u.armL.rotation.x = -2.8; u.armR.rotation.x = -2.8; u.armL.rotation.z = -0.5; u.armR.rotation.z = 0.5; }
    else if (this.state === 'count') { u.armR.rotation.x = -2.6 + Math.sin(this.t * 10) * 0.3; }
    else { u.armL.rotation.x = -0.9; u.armR.rotation.x = -0.9; u.armL.rotation.z = -0.25; u.armR.rotation.z = 0.25; }
    u.torso.rotation.x = -0.15 - (this.tuck || 0) * 0.35;
    const e = this.elfy.userData;
    animElf(this.elfy, dt, air || fly ? 'cheer' : 'idle');
    e.legs[0].rotation.x = e.legs[1].rotation.x = -1.4;
    if (!(air || fly)) { e.arms[0].rotation.x = e.arms[1].rotation.x = -1.1; }
    e.body.position.y = air || fly ? 0.1 : 0;
    // elves cheer as the sled goes by
    this.elves.forEach(o => { if (!o.e.visible) return; const d = Math.abs(o.s - this.s); animElf(o.e, dt, d < 26 ? 'cheer' : (Math.sin(this.t + o.s) > 0.6 ? 'wave' : 'idle')); });
    // the two pushers run after the sled at the start, then flop into the snow
    if (this.pushers) this.pushers.forEach((p, i) => {
      if (this.state === 'count') { animElf(p, dt, 'idle'); const F = this.TK.at(this.s - 1.6, this.CF); p.position.copy(F.C).addScaledVector(F.r, i ? 0.7 : -0.7); p.rotation.set(0, F.yaw, 0); return; }
      const k = this.rideT;
      if (k < 1.2 && this.s < 40) { animElf(p, dt, 'run'); const F = this.TK.at(this.s - 1.6, this.CF); p.position.copy(F.C).addScaledVector(F.r, i ? 0.7 : -0.7); p.rotation.set(0, F.yaw, 0); }
      else if (!p.userData.flopped) { p.userData.flopped = true; p.rotation.x = -1.4; p.position.y += 0.2; if (i === 0) S.snowSlide(p.position); }
    });
    // the head turns to look where it's going; Santa hollers on big air
    if (air && this.airT > 1.1 && this.hoT <= 0) { this.hoT = 6; this.cheer(0.8); S.elfHee(null); }
    if (this.hoT > 0) this.hoT -= dt;
  }
  updateCamera(dt) {
    const cam = this.camera, aspect = innerWidth / innerHeight;
    // a wider view on tall screens, and a little wider still at speed
    const base = aspect < 1 ? clamp(2 * Math.atan(Math.tan(36 * Math.PI / 180) / aspect) * 180 / Math.PI, 62, 92) : 62;
    const FV = this.P.fov, fov = Math.min(110, base + clamp((this.v - FV[0]) * FV[1], 0, FV[2]) + (this.boostT > 0 ? 6 : 0));
    if (Math.abs(cam.fov - fov) > 0.05 || cam.aspect !== aspect) { cam.fov = damp(cam.fov, fov, 4, dt); cam.aspect = aspect; cam.updateProjectionMatrix(); }
    if (this.state === 'fly') this.flyCamera(dt, aspect); else this.rideCamera(dt, aspect);
  }
  flyCamera(dt, aspect) {
    const W = this.W, rp = this.rig.position, t = this.flyT, fw = this.fwH, sd = this.sideH;
    const off = _a, lk = _b;
    if (t < 1.1) { off.copy(fw).multiplyScalar(-8).add(_sv.set(0, 3.2, 0)); lk.copy(fw).multiplyScalar(5).add(_sv.set(0, 0.6, 0)); }
    else if (t < 3.6) { off.copy(fw).multiplyScalar(-10).addScaledVector(sd, aspect < 1 ? 5 : 7).add(_sv.set(0, 3.2, 0)); lk.copy(fw).multiplyScalar(6).add(_sv.set(0, 0.8, 0)); }
    else { off.copy(fw).multiplyScalar(aspect < 1 ? -20 : -16).addScaledVector(sd, 5).add(_sv.set(0, 9, 0)); lk.subVectors(W.village, rp).multiplyScalar(0.35); }
    this.flyLook(off, lk, 1 - Math.exp(-(t < 1.1 ? 4 : 1.8) * dt), dt);
  }
  flyLook(off, lk, k, dt) {
    const cam = this.camera, rp = this.rig.position;
    this.camOff.lerp(off, k); this.lookOff.lerp(lk, k);
    cam.position.copy(rp).add(this.camOff);
    cam.up.lerp(UP, 1 - Math.exp(-4 * dt)); cam.lookAt(_c.copy(rp).add(this.lookOff));
  }
  rideCamera(dt, aspect) {
    const cam = this.camera, TK = this.TK, rp = this.rig.position;
    const F = TK.at(this.s, this.F), tube = F.tube;
    this.camA = damp(this.camA, this.a * (tube ? 0.9 : 0.55), tube ? 6 : 4, dt);
    const back = (aspect < 1 ? 8.2 : 7) + this.v * 0.03, upH = aspect < 1 ? 3.6 : 3.1;
    const CF = TK.at(Math.max(0, this.s - back), this.CF);
    const want = TK.pt(CF, this.camA, upH * (tube ? 0.85 : 1), this._want || (this._want = V()));
    // up in the air the camera rises with the sled (most of the way), so a big jump stays in the picture
    if (this.air && this.state === 'ride') want.addScaledVector(F.loop > 0.02 ? F.u : UP, Math.max(0, this.h - F.bump) * 0.75);
    if (this.state === 'count') {
      // swing round the sled from the front to behind it during 3, 2, 1
      const e = smooth(clamp((this.t - 0.3) / 3.4, 0, 1)), th = lerp(0.8, Math.PI, e), d = lerp(6.5, back, e), hh = lerp(1.4, upH, e);
      const OF = TK.at(this.s + Math.cos(th) * d, this.CF2 || (this.CF2 = newFrame()));
      const orb = TK.pt(OF, Math.sin(th) * 0.6, hh + 0.5 + Math.sin(e * Math.PI) * 1.6, _b);
      want.lerp(orb, 1 - e * e * e);
    }
    // smoothed as an offset from the sled, so speed doesn't leave the camera behind
    _d.subVectors(want, rp);
    if (!this.camPos) this.camPos = _d.clone();
    this.camPos.lerp(_d, 1 - Math.exp(-(tube ? 9 : 7) * dt));
    cam.position.copy(rp).add(this.camPos);
    // a quick look back at the snowball when it starts rolling
    let look = _c.copy(rp).addScaledVector(F.t, 6).addScaledVector(TK.normal(F, this.a, _b), 1.1);
    if (this.state === 'count') look.lerp(_b.copy(rp).add(_sv.set(0, 0.9, 0)), 1 - smooth(clamp(this.t / 3.6, 0, 1)));
    if (this.peekT > 0) { this.peekT -= dt; const k = Math.sin(clamp(this.peekT / 1.7, 0, 1) * Math.PI); look.lerp(this.ballMesh.position, k); cam.position.addScaledVector(F.u, k * 2); }
    const nUp = TK.normal(CF, this.camA, _a);
    const lp = F.loop; // in a loop, up is wherever the track says it is
    this.camUp.lerp(_b.copy(UP).lerp(nUp, Math.max(lp > 0 ? Math.min(1, 0.3 + lp * 4) : 0, tube ? 0.75 : 0.3)).normalize(), 1 - Math.exp(-(lp > 0 ? 14 : 6) * dt)).normalize();
    cam.up.copy(this.camUp); cam.lookAt(look); (this.lastLook || (this.lastLook = V())).copy(look);
    if (this.shake > 0.01) { cam.position.add(_sv.set((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake)); this.shake *= Math.exp(-5 * dt); }
    if (this.flash > 0) { this.flash -= dt * 1.5; this.el.style.setProperty('--flash', Math.max(0, this.flash).toFixed(2)); }
  }
}
export function fmtT(s, short) { const m = Math.floor(s / 60), sec = s - m * 60; return short ? `${m}:${String(Math.floor(sec)).padStart(2, '0')}` : `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`; }
// for tests
export const SLED = { get world() { return WORLD; }, KICKERS, ZONES, SANTA };
export const sledReady = () => !!WORLD;
export function W_fog(W, d) { W.fog.density = d; }
// wind streaks: thin lines in a ring round the view (clear of the sled in the middle)
function lineSpot(q) { const a = Math.random() * TAU, r = 2.6 + Math.random() * 4.5; q.x = Math.cos(a) * r; q.y = Math.sin(a) * r * 0.7 + 0.9; }
function makeLines(n = 44) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.035, 1), new THREE.MeshBasicMaterial({ color: '#d8ecff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), n);
  m.frustumCulled = false; m.renderOrder = 7; m.visible = false;
  for (let i = 0; i < n; i++) m.setColorAt(i, _col.setScalar(0));
  m.userData.p = Array.from({ length: n }, () => { const q = { x: 0, y: 0, z: -2 - Math.random() * 46 }; lineSpot(q); return q; });
  return m;
}
// the run's look on screen
const CSS = `
#sledHud{position:absolute;inset:0;pointer-events:none;--flash:0}
#sledHud::after{content:"";position:absolute;inset:0;background:#fff;opacity:var(--flash);pointer-events:none}
#sledHud .sh-top{position:absolute;left:50%;top:calc(12px + var(--st));transform:translateX(-50%) scale(var(--u));transform-origin:50% 0;display:flex;gap:14px;align-items:center;
  padding:6px 16px;border-radius:999px;background:rgba(14,14,46,.78);box-shadow:0 0 0 2px rgba(255,224,112,.5);color:#fff;font-weight:700;font-size:22px;white-space:nowrap}
#sledHud .sh-score{min-width:70px;text-align:right;color:#ffe070}
#sledHud .sh-jolly{display:flex;gap:3px}
#sledHud .sh-jolly i{font-style:normal;font-family:var(--display);width:24px;height:28px;display:grid;place-items:center;border-radius:6px;background:rgba(255,255,255,.1);color:rgba(255,255,255,.35);font-size:22px}
#sledHud .sh-jolly i.on{background:linear-gradient(#ffe070,#e8a020);color:#5a1a00;box-shadow:0 0 10px rgba(255,210,80,.9)}
#sledHud .sh-time{min-width:44px;opacity:.9}
#sledHud .sh-ball{position:absolute;left:50%;bottom:calc(20px + var(--sb));transform:translateX(-50%) scale(var(--u));transform-origin:50% 100%;display:flex;align-items:center;gap:10px;
  padding:6px 14px;border-radius:999px;background:rgba(14,14,46,.78);color:#fff;font-weight:700;font-size:18px}
#sledHud .sh-ball span{white-space:nowrap}
#sledHud .sh-ball b{display:block;width:150px;height:12px;border-radius:6px;background:rgba(255,255,255,.18);overflow:hidden}
#sledHud .sh-ball i{display:block;height:100%;width:0;background:linear-gradient(90deg,#bfe6ff,#fff);border-radius:6px;transition:width .2s}
#sledHud .sh-ball.close{box-shadow:0 0 0 3px #ff4060;animation:shwob .3s infinite alternate}
@keyframes shwob{to{transform:translateX(-50%) scale(calc(var(--u) * 1.06))}}
#sledHud .sh-hint{position:absolute;left:50%;top:30%;transform:translate(-50%,-50%);font-family:var(--display);font-weight:700;font-size:calc(46px * var(--u));color:#ffe070;
  text-shadow:0 4px 0 #7a1020,0 0 20px rgba(255,200,80,.8);white-space:nowrap;animation:shpulse .5s infinite alternate}
@keyframes shpulse{to{transform:translate(-50%,-50%) scale(1.08)}}
#sledHud .sh-jump{right:calc(26px + var(--sr));bottom:calc(26px + var(--sb));display:none}
#sledHud.touch .sh-jump{display:flex}
#sledHud .sh-jump.pulse{animation:shjp .45s infinite alternate}
@keyframes shjp{to{filter:brightness(1.35);transform:scale(1.08)}}
#sledHud .sh-keys{position:absolute;left:50%;bottom:calc(10px + var(--sb));transform:translateX(-50%);color:rgba(255,255,255,.6);font-size:14px;white-space:nowrap}
#sledHud.touch .sh-keys{display:none}
#hud[data-mode="sled"] #toast{top:calc(72px * var(--u) + 14px + var(--st))}
@media (orientation:portrait) and (max-width:600px){
  #sledHud .sh-top{gap:9px;font-size:20px;padding:5px 12px}
  #sledHud .sh-jolly i{width:20px;height:24px;font-size:18px}
  #sledHud .sh-ball b{width:110px}
  #sledHud .sh-ball{bottom:calc(30px + 104px * var(--bs) + var(--sb))}
}
@media (max-height:520px) and (orientation:landscape){
  #sledHud .sh-top{font-size:19px}
}
`;
if (typeof document !== 'undefined' && !document.getElementById('sledCss')) { const st = document.createElement('style'); st.id = 'sledCss'; st.textContent = CSS; document.head.appendChild(st); }
