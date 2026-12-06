// Christmas Dash: everyone and everything that moves, built from faceted
// low-poly shapes. Characters are groups of parts with pivots at the joints
// so they can walk, tiptoe, wag and wave by hand-written motion.
import { THREE, Geo, T, MAT } from './gfx.js';
import { rng } from './util.js';

const C = {
  red: '#d42636', redD: '#8e1422', white: '#f4f1ea', fur: '#fbf8f2', skin: '#f0bd98', cheek: '#ec8a86', black: '#1e1a20', gold: '#f2b838', brown: '#7a4a2a',
  green: '#2f9a4e', greenD: '#1a6a32', deer: '#8a5a36', deerL: '#c89a6a', antler: '#d8bf8e', boot: '#231c1e',
};
function part(build, seed = 1, mat = MAT.vc) { const g = new Geo(seed, 0.05); build(g); const m = g.mesh(mat); return m; }
function pivot(x, y, z, child) { const p = new THREE.Group(); p.position.set(x, y, z); if (child) p.add(child); return p; }

// ------------------------------------------------------------------ Santa
export function makeSanta() {
  const root = new THREE.Group(); root.name = 'santa';
  const body = new THREE.Group(); root.add(body);
  // legs
  const leg = side => pivot(side * 0.17, 0.74, 0, part(g => {
    g.cyl(0.14, 0.12, 0.5, 7, C.red, T(0, -0.25, 0));
    g.cyl(0.15, 0.15, 0.1, 7, C.fur, T(0, -0.52, 0));
    g.box(0.22, 0.2, 0.34, C.boot, T(0, -0.64, 0.05));
    g.box(0.23, 0.05, 0.36, '#3a2a2a', T(0, -0.73, 0.05));
  }, 3 + side));
  const legL = leg(-1), legR = leg(1); body.add(legL, legR);
  // torso
  const torso = new THREE.Group(); torso.position.y = 0.72; body.add(torso);
  torso.add(part(g => {
    g.sphere(0.45, 9, 7, C.red, T(0, 0.33, 0.02, 0, 0, 0, 1, 0.95, 0.95));
    g.cyl(0.4, 0.44, 0.12, 9, C.fur, T(0, -0.02, 0));
    g.cyl(0.455, 0.455, 0.1, 9, C.black, T(0, 0.28, 0.01));
    g.box(0.16, 0.13, 0.06, C.gold, T(0, 0.28, 0.45));
    g.box(0.09, 0.07, 0.07, C.black, T(0, 0.28, 0.46));
    g.box(0.1, 0.5, 0.06, C.fur, T(0, 0.5, 0.36, -0.35));
    g.cyl(0.26, 0.38, 0.22, 9, C.red, T(0, 0.66, 0));
    g.cyl(0.3, 0.3, 0.08, 9, C.fur, T(0, 0.78, 0));
  }, 5));
  // sack on his back
  const sack = part(g => {
    g.ball(0.34, 1, '#a3201f', T(0, 0, 0, 0, 0, 0, 1, 1.15, 0.85));
    g.cyl(0.08, 0.13, 0.14, 6, '#7a1414', T(0, 0.38, 0));
    g.torus(0.07, 0.025, 4, 8, C.gold, T(0, 0.33, 0, Math.PI / 2));
    g.box(0.18, 0.14, 0.14, '#3a9a4e', T(-0.06, 0.48, 0.02, 0.3, 0.4));
    g.box(0.14, 0.12, 0.12, C.gold, T(0.08, 0.47, -0.02, -0.2, 0.2));
  }, 6);
  sack.position.set(0, 0.5, -0.42); torso.add(sack);
  // arms
  const arm = side => {
    const p = pivot(side * 0.4, 0.68, 0, part(g => {
      g.cyl(0.11, 0.1, 0.44, 7, C.red, T(0, -0.22, 0));
      g.cyl(0.12, 0.12, 0.09, 7, C.fur, T(0, -0.46, 0));
      g.ball(0.1, 1, C.black, T(0, -0.56, 0.01));
    }, 7 + side));
    p.rotation.z = side * 0.18; return p;
  };
  const armL = arm(-1), armR = arm(1); torso.add(armL, armR);
  // head
  const head = new THREE.Group(); head.position.y = 0.92; torso.add(head);
  head.add(part(g => {
    g.sphere(0.21, 9, 7, C.skin, T(0, 0.08, 0));
    g.ball(0.24, 1, C.fur, T(0, -0.06, 0.08, 0, 0, 0, 1, 1.05, 0.8)); // beard
    g.ball(0.07, 0, C.fur, T(-0.07, 0.03, 0.2, 0, 0, 0.4, 1.4, 0.7, 0.8));
    g.ball(0.07, 0, C.fur, T(0.07, 0.03, 0.2, 0, 0, -0.4, 1.4, 0.7, 0.8));
    g.ball(0.05, 1, '#e88a7a', T(0, 0.07, 0.21)); // nose
    g.ball(0.025, 0, C.black, T(-0.075, 0.13, 0.18)); g.ball(0.025, 0, C.black, T(0.075, 0.13, 0.18));
    g.box(0.07, 0.02, 0.02, C.fur, T(-0.075, 0.18, 0.18, 0, 0, 0.2)); g.box(0.07, 0.02, 0.02, C.fur, T(0.075, 0.18, 0.18, 0, 0, -0.2));
    g.ball(0.035, 0, C.cheek, T(-0.13, 0.07, 0.15)); g.ball(0.035, 0, C.cheek, T(0.13, 0.07, 0.15));
    g.torus(0.2, 0.06, 5, 10, C.fur, T(0, 0.2, 0, Math.PI / 2));
    g.cone(0.21, 0.36, 8, C.red, T(0.03, 0.39, -0.03, -0.25, 0, -0.2));
    g.ball(0.07, 1, C.fur, T(0.11, 0.53, -0.12));
  }, 9));
  root.userData = { body, torso, head, armL, armR, legL, legR, sack, phase: 0, pose: 'idle', t: 0 };
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  return root;
}
// pose: 'idle' | 'walk' | 'tip' | 'run' | 'eat' | 'drink' | 'place' | 'hide' | 'caught' | 'wave' | 'sit' | 'stuck'
export function animSanta(s, dt, pose, speed = 0) {
  const u = s.userData; u.t += dt;
  const rate = pose === 'tip' ? 5 : pose === 'run' ? 11 : 7.5;
  if (pose === 'walk' || pose === 'tip' || pose === 'run') u.phase += dt * rate * Math.min(1.2, 0.4 + speed / 2.2);
  const ph = u.phase, sw = Math.sin(ph), cw = Math.cos(ph);
  const L = (a, b, k) => a + (b - a) * Math.min(1, k * dt * 10);
  let legA = 0, armA = 0, lean = 0, bob = 0, armUp = 0, crouch = 0, headY = 0, armOut = 0.18, knee = 0;
  if (pose === 'walk') { legA = sw * 0.55; armA = -sw * 0.5; bob = Math.abs(cw) * 0.04; lean = 0.05; }
  else if (pose === 'run') { legA = sw * 0.9; armA = -sw * 0.9; bob = Math.abs(cw) * 0.09; lean = 0.22; }
  else if (pose === 'tip') { legA = sw * 0.75; armA = 0; armUp = 1.15; bob = Math.max(0, sw) * 0.09 + 0.05; lean = -0.08; knee = Math.max(0, sw) * 0.4; armOut = 0.6; }
  else if (pose === 'eat' || pose === 'drink') { armUp = 0; bob = Math.sin(u.t * 9) * 0.01; }
  else if (pose === 'place') { crouch = 0.35; lean = 0.5; }
  else if (pose === 'hide') { crouch = 0.42; lean = 0.25; armUp = 0.6; }
  else if (pose === 'caught') { armUp = 2.6; bob = 0.06; }
  else if (pose === 'wave') { armUp = 0; }
  else if (pose === 'stuck') { legA = Math.sin(u.t * 18) * 0.35; armUp = 2.4 + Math.sin(u.t * 16) * 0.3; crouch = 0.3; }
  else { bob = Math.sin(u.t * 2.2) * 0.012; }
  u.legL.rotation.x = L(u.legL.rotation.x, legA - knee * 0.3, 1.5); u.legR.rotation.x = L(u.legR.rotation.x, -legA - knee * 0.3, 1.5);
  u.armL.rotation.x = L(u.armL.rotation.x, armA - armUp, 1.2); u.armR.rotation.x = L(u.armR.rotation.x, -armA - armUp, 1.2);
  u.armL.rotation.z = L(u.armL.rotation.z, -armOut, 1); u.armR.rotation.z = L(u.armR.rotation.z, armOut, 1);
  if (pose === 'eat' || pose === 'drink') { u.armR.rotation.x = L(u.armR.rotation.x, -2.3 + Math.sin(u.t * 10) * 0.15, 1.5); u.armR.rotation.z = L(u.armR.rotation.z, 0.5, 1.5); }
  if (pose === 'wave') { u.armR.rotation.x = L(u.armR.rotation.x, -2.8, 1.5); u.armR.rotation.z = L(u.armR.rotation.z, 0.4 + Math.sin(u.t * 12) * 0.35, 2); }
  if (pose === 'place') { u.armL.rotation.x = L(u.armL.rotation.x, -1.2, 1.2); u.armR.rotation.x = L(u.armR.rotation.x, -1.2, 1.2); }
  u.torso.rotation.x = L(u.torso.rotation.x, lean, 1);
  u.body.position.y = L(u.body.position.y, bob - crouch * 0.4, 1.5);
  u.legL.position.y = u.legR.position.y = 0.74;
  u.head.rotation.y = L(u.head.rotation.y, pose === 'tip' ? Math.sin(u.t * 1.7) * 0.5 : headY, 0.5);
}

// ------------------------------------------------------------------ reindeer
export function makeReindeer(seed = 1) {
  const r = rng(seed), root = new THREE.Group();
  const shade = r() * 0.15;
  const coat = new THREE.Color(C.deer).offsetHSL(0, 0, -shade).getStyle();
  const body = part(g => {
    g.sphere(0.4, 8, 6, coat, T(0, 0, 0, 0, 0, 0, 0.85, 0.8, 1.45));
    g.sphere(0.28, 7, 5, C.deerL, T(0, -0.14, 0.12, 0, 0, 0, 0.8, 0.6, 1.2));
    g.ball(0.1, 0, C.fur, T(0, 0.12, -0.56));
    // harness: red strap with gold bells
    g.torus(0.36, 0.05, 4, 10, C.red, T(0, 0, 0.3, 0, 0, 0, 0.92, 0.95, 1));
    for (let i = -2; i <= 2; i++) g.ball(0.055, 0, C.gold, T(i * 0.14, -0.3 + Math.abs(i) * 0.06, 0.36));
    g.box(0.05, 0.05, 1.0, C.red, T(0, 0.25, -0.1));
  }, seed);
  root.add(body);
  const neck = new THREE.Group(); neck.position.set(0, 0.18, 0.5); root.add(neck);
  neck.add(part(g => {
    g.cyl(0.13, 0.18, 0.55, 7, coat, T(0, 0.22, 0.08, 0.5));
    g.cyl(0.1, 0.12, 0.25, 6, C.fur, T(0, 0.12, 0.2, 0.5));
  }, seed + 1));
  const head = new THREE.Group(); head.position.set(0, 0.5, 0.22); neck.add(head);
  head.add(part(g => {
    g.sphere(0.17, 7, 5, coat, T(0, 0, 0, 0, 0, 0, 0.9, 0.9, 1.1));
    g.box(0.18, 0.15, 0.26, C.deerL, T(0, -0.05, 0.18, 0.1));
    g.ball(0.055, 1, C.black, T(0, -0.02, 0.32));
    g.ball(0.03, 0, C.black, T(-0.1, 0.06, 0.1)); g.ball(0.03, 0, C.black, T(0.1, 0.06, 0.1));
    g.cone(0.06, 0.18, 4, coat, T(-0.15, 0.1, -0.02, 0, 0, 1.2)); g.cone(0.06, 0.18, 4, coat, T(0.15, 0.1, -0.02, 0, 0, -1.2));
    // antlers
    for (const s of [-1, 1]) {
      g.cyl(0.025, 0.035, 0.42, 5, C.antler, T(s * 0.09, 0.32, -0.06, -0.2, 0, -s * 0.35));
      g.cyl(0.02, 0.025, 0.2, 5, C.antler, T(s * 0.2, 0.42, 0.0, 0.4, 0, -s * 0.9));
      g.cyl(0.02, 0.025, 0.18, 5, C.antler, T(s * 0.13, 0.52, -0.12, -0.6, 0, -s * 0.2));
      g.cyl(0.018, 0.022, 0.16, 5, C.antler, T(s * 0.25, 0.56, -0.08, 0.1, 0, -s * 0.6));
    }
  }, seed + 2));
  const legs = [];
  [[-0.17, 0.42], [0.17, 0.42], [-0.17, -0.4], [0.17, -0.4]].forEach(([x, z], i) => {
    const p = pivot(x, -0.15, z, part(g => {
      g.cyl(0.07, 0.05, 0.36, 5, coat, T(0, -0.18, 0));
      g.cyl(0.04, 0.035, 0.3, 5, coat, T(0, -0.5, 0));
      g.cyl(0.05, 0.05, 0.07, 5, '#2a2020', T(0, -0.68, 0.01));
    }, seed + 3 + i));
    root.add(p); legs.push(p);
  });
  root.userData = { legs, neck, head, phase: r() * 6, body };
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return root;
}
// flying gallop: legs fold and reach in a rocking rhythm
export function animReindeer(d, dt, rate = 1, ground = false) {
  const u = d.userData; u.phase += dt * 6.5 * rate;
  const p = u.phase;
  const fly = !ground;
  u.legs.forEach((l, i) => {
    const front = i < 2, off = (i % 2) * 0.35 + (front ? 0 : Math.PI);
    l.rotation.x = fly ? Math.sin(p + off) * 0.7 + (front ? -0.5 : 0.5) : Math.sin(p + off) * 0.25 * rate;
  });
  u.body.rotation.x = Math.sin(p) * 0.06;
  u.neck.rotation.x = Math.sin(p + 1) * 0.08;
  u.head.rotation.x = Math.sin(p + 1.4) * 0.06;
}

// ------------------------------------------------------------------ sleigh
export function makeSleigh() {
  const root = new THREE.Group();
  const g = new Geo(31, 0.04);
  // hull
  g.box(1.5, 0.55, 2.3, C.red, T(0, 0.55, 0));
  g.box(1.56, 0.08, 2.36, C.gold, T(0, 0.86, 0));
  g.box(1.56, 0.08, 2.36, C.gold, T(0, 0.28, 0));
  // curled front (dash) and tall back
  g.box(1.5, 0.5, 0.3, C.red, T(0, 0.98, 1.05, -0.35));
  g.box(1.56, 0.07, 0.36, C.gold, T(0, 1.22, 1.17, -0.35));
  g.box(1.5, 1.0, 0.28, C.red, T(0, 1.15, -1.05, 0.15));
  g.box(1.56, 0.08, 0.34, C.gold, T(0, 1.68, -1.13, 0.15));
  // seat
  g.box(1.3, 0.18, 0.8, C.redD, T(0, 0.9, -0.55));
  g.box(1.3, 0.55, 0.18, C.redD, T(0, 1.15, -0.85, 0.1));
  // runners
  for (const s of [-0.6, 0.6]) {
    g.box(0.1, 0.06, 2.7, C.gold, T(s, 0.0, 0));
    g.torus(0.32, 0.05, 4, 10, C.gold, T(s, 0.32, 1.35, 0, Math.PI / 2, 0), Math.PI * 0.9);
    for (const z of [-0.8, 0, 0.8]) g.box(0.06, 0.3, 0.06, C.gold, T(s, 0.15, z));
  }
  // swirls on the side
  for (const s of [-1, 1]) for (const z of [-0.5, 0.4]) g.torus(0.16, 0.03, 3, 10, C.gold, T(s * 0.77, 0.58, z, 0, Math.PI / 2, 0));
  root.add(g.mesh());
  // gifts piled behind the seat
  const gp = new Geo(32, 0.05);
  const cols = ['#2f9a4e', '#3a6ad8', '#f2b838', '#e8e0f0', '#8a3ad8', '#d42636'];
  for (let i = 0; i < 9; i++) { const w = 0.3 + (i % 3) * 0.08; gp.box(w, w * 0.9, w, cols[i % cols.length], T(-0.45 + (i % 3) * 0.42, 1.0 + Math.floor(i / 3) * 0.25, -1.4 + (i % 2) * 0.1, 0, i * 0.7, 0)); }
  gp.ball(0.5, 1, '#a3201f', T(0, 1.25, -1.55, 0, 0, 0, 1.2, 1, 0.9));
  root.add(gp.mesh());
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return root;
}
// the dashboard the player sees in first person, with gifts that jostle
export function makeDash() {
  // the inside of the sleigh's front, as Santa sees it: a red body that sweeps
  // up into gold-trimmed sides, with the gifts tucked in behind the rim
  const root = new THREE.Group();
  const g = new Geo(41, 0.025);
  const HW = 1.75, BOT = -0.95;
  const rim = x => 0.1 + 0.44 * Math.pow(Math.abs(x) / HW, 2.2);
  const zc = x => -0.2 * (1 - (x / HW) * (x / HW));
  const quad = (a, b, c, d, col) => { // a-b-c-d counter-clockwise seen from the camera
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.add(geo, col); geo.dispose();
  };
  const tube = (p0, p1, r, col) => {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1), len = a.distanceTo(b);
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1));
    g.cyl(r, r, len + r, 6, col, m);
  };
  const N = 16;
  for (let i = 0; i < N; i++) {
    const x0 = -HW + (i / N) * HW * 2, x1 = -HW + ((i + 1) / N) * HW * 2;
    const y0 = rim(x0), y1 = rim(x1), z0 = zc(x0), z1 = zc(x1);
    const band = '#8e1422', red = i % 2 ? '#c8202f' : '#c21d2c';
    quad([x0, BOT, z0], [x1, BOT, z1], [x1, y1 - 0.14, z1], [x0, y0 - 0.14, z0], red);
    quad([x0, y0 - 0.14, z0], [x1, y1 - 0.14, z1], [x1, y1, z1], [x0, y0, z0], band);
    tube([x0, y0 + 0.03, z0 + 0.02], [x1, y1 + 0.03, z1 + 0.02], 0.05, C.gold);
    tube([x0, y0 - 0.16, z0 + 0.02], [x1, y1 - 0.16, z1 + 0.02], 0.018, C.gold);
  }
  // the sides run back past Santa, dipping down as they go
  for (const sd of [-1, 1]) {
    const x = sd * HW, y0 = rim(HW), z0 = 0, z1 = 1.3, y1 = 0.12;
    const a = [x, BOT, z0], b = [x, BOT, z1], c = [x, y1, z1], d = [x, y0, z0];
    if (sd < 0) quad(a, b, c, d, '#b81b2a'); else quad(b, a, d, c, '#b81b2a');
    tube([x, y0 + 0.03, z0], [x, y1 + 0.03, z1], 0.05, C.gold);
    g.torus(0.16, 0.03, 3, 12, C.gold, T(x - sd * 0.03, -0.25, 0.55, 0, sd * Math.PI / 2, 0));
    g.torus(0.09, 0.025, 3, 10, C.gold, T(x - sd * 0.03, -0.25, 0.75, 0, sd * Math.PI / 2, 0));
  }
  const m = g.mesh(); m.castShadow = false; m.receiveShadow = false; root.add(m);
  // gifts tucked in behind the rim
  const gifts = [];
  [[-0.95, '#2f9a4e', '#d42636', 0.25], [-0.36, '#d42636', '#f2b838', 0.21], [0.4, '#3a6ad8', '#f2b838', 0.2], [0.98, '#7a3ab8', '#f4f1ea', 0.24]].forEach(([x, c1, c2, w], i) => {
    const gg = new Geo(50 + i, 0.03);
    gg.box(w, w * 0.85, w * 0.85, c1, T(0, w * 0.425, 0));
    gg.box(w * 1.02, w * 0.87, w * 0.16, c2, T(0, w * 0.425, 0)); gg.box(w * 0.16, w * 0.87, w * 0.87, c2, T(0, w * 0.425, 0));
    gg.torus(w * 0.14, w * 0.05, 3, 6, c2, T(-w * 0.12, w * 0.9, 0, 0, 0, 0.6)); gg.torus(w * 0.14, w * 0.05, 3, 6, c2, T(w * 0.12, w * 0.9, 0, 0, 0, -0.6));
    const gm = gg.mesh(); gm.castShadow = false;
    const y0 = rim(x) + 0.07 - w * 0.95;
    const holder = new THREE.Group(); holder.position.set(x, y0, zc(x) + 0.16); holder.rotation.y = (i % 2 ? 0.25 : -0.2); holder.add(gm); root.add(holder);
    gifts.push({ obj: holder, x, y0, vx: 0, vy: 0, ox: 0, oy: 0, rz: 0, vr: 0 });
  });
  root.userData.gifts = gifts;
  return root;
}

// ------------------------------------------------------------------ elves
export function makeElf(o = {}) {
  const root = new THREE.Group();
  const tunic = o.tunic || C.green, hat = o.hat || C.red, trim = o.trim || C.fur;
  const body = new THREE.Group(); root.add(body);
  const legs = [-1, 1].map(s => {
    const p = pivot(s * 0.08, 0.32, 0, part(g => {
      g.cyl(0.06, 0.055, 0.26, 6, o.stock1 || C.red, T(0, -0.08, 0));
      g.cyl(0.055, 0.055, 0.1, 6, o.stock2 || C.white, T(0, -0.2, 0));
      g.box(0.11, 0.07, 0.2, o.shoe || '#5a3218', T(0, -0.29, 0.04));
      g.cone(0.04, 0.12, 5, o.shoe || '#5a3218', T(0, -0.24, 0.17, 1.2));
    }, 61 + s));
    body.add(p); return p;
  });
  const torso = part(g => {
    g.cyl(0.13, 0.2, 0.34, 7, tunic, T(0, 0.48, 0));
    g.cyl(0.2, 0.22, 0.07, 7, trim, T(0, 0.31, 0));
    g.cyl(0.165, 0.165, 0.05, 7, o.belt || C.black, T(0, 0.45, 0)); g.box(0.07, 0.06, 0.03, C.gold, T(0, 0.45, 0.16));
    if (o.scarf) { g.torus(0.12, 0.045, 4, 9, o.scarf, T(0, 0.64, 0, Math.PI / 2)); g.box(0.07, 0.22, 0.04, o.scarf, T(0.07, 0.52, 0.12, 0.1, 0, 0.2)); g.box(0.07, 0.04, 0.045, C.white, T(0.07, 0.56, 0.125, 0.1, 0, 0.2)); g.box(0.07, 0.04, 0.045, C.white, T(0.08, 0.48, 0.13, 0.1, 0, 0.2)); }
  }, 63);
  body.add(torso);
  const arms = [-1, 1].map(s => {
    const p = pivot(s * 0.16, 0.6, 0, part(g => { g.cyl(0.05, 0.045, 0.22, 5, tunic, T(0, -0.11, 0)); g.ball(0.05, 0, C.skin, T(0, -0.24, 0)); }, 64 + s));
    p.rotation.z = s * 0.3; body.add(p); return p;
  });
  const head = new THREE.Group(); head.position.y = 0.78; body.add(head);
  head.add(part(g => {
    g.sphere(0.15, 8, 6, C.skin, T(0, 0, 0));
    g.cone(0.05, 0.16, 4, C.skin, T(-0.16, 0.03, 0, 0, 0, 1.25)); g.cone(0.05, 0.16, 4, C.skin, T(0.16, 0.03, 0, 0, 0, -1.25));
    g.ball(0.022, 0, C.black, T(-0.05, 0.02, 0.135)); g.ball(0.022, 0, C.black, T(0.05, 0.02, 0.135));
    g.ball(0.028, 0, C.cheek, T(-0.085, -0.03, 0.12)); g.ball(0.028, 0, C.cheek, T(0.085, -0.03, 0.12));
    g.ball(0.025, 0, '#e8957a', T(0, -0.01, 0.15));
    if (o.freckles) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.ball(0.007, 0, '#a85a3a', T(s * (0.06 + i * 0.015), -0.005 + (i % 2) * 0.012, 0.14));
    g.box(0.06, 0.012, 0.01, '#8a3a2a', T(0, -0.065, 0.14)); // smile
    if (o.hair) g.sphere(0.155, 8, 5, o.hair, T(0, 0.04, -0.02, 0, 0, 0, 1, 0.8, 1));
    g.cyl(0.16, 0.16, 0.06, 8, trim, T(0, 0.1, 0));
    g.cone(0.155, 0.42, 7, hat, T(0.03, 0.31, -0.04, -0.3, 0, -0.25));
    g.ball(0.045, 1, o.bell || C.gold, T(0.12, 0.48, -0.16));
  }, 66));
  root.userData = { body, legs, arms, head, t: Math.random() * 10, phase: 0 };
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return root;
}
export function animElf(e, dt, pose = 'idle', speed = 0) {
  const u = e.userData; u.t += dt;
  if (pose === 'walk' || pose === 'run') u.phase += dt * (pose === 'run' ? 16 : 10);
  const s = Math.sin(u.phase);
  const walking = pose === 'walk' || pose === 'run';
  u.legs[0].rotation.x = walking ? s * 0.8 : 0; u.legs[1].rotation.x = walking ? -s * 0.8 : 0;
  u.arms[0].rotation.x = walking ? -s * 0.8 : 0; u.arms[1].rotation.x = walking ? s * 0.8 : 0;
  if (pose === 'wave') { u.arms[1].rotation.x = -2.7; u.arms[1].rotation.z = 0.3 + Math.sin(u.t * 12) * 0.4; }
  if (pose === 'cheer') { u.arms[0].rotation.x = u.arms[1].rotation.x = -2.8; }
  u.body.position.y = walking ? Math.abs(Math.cos(u.phase)) * 0.06 : (pose === 'cheer' || pose === 'hop' ? Math.abs(Math.sin(u.t * 7)) * 0.2 : Math.sin(u.t * 2.5) * 0.01);
  u.head.rotation.z = pose === 'idle' ? Math.sin(u.t * 1.3) * 0.1 : 0;
}
// Elfy: Nora's own elf, in his own outfit (green with a striped scarf)
export const makeElfy = () => makeElf({ tunic: '#2a9a54', hat: '#2a9a54', trim: '#f4f1ea', scarf: '#d42636', stock1: '#d42636', stock2: '#f4f1ea', shoe: '#6a3a1a', freckles: true, hair: '#c86a2a', belt: '#5a3218' });
export const CREW = [
  { tunic: '#d42636', hat: '#2f9a4e', stock1: '#2f9a4e', stock2: '#f4f1ea', hair: '#5a3218' },
  { tunic: '#3a6ad8', hat: '#f4f1ea', trim: '#9ad0ff', stock1: '#3a6ad8', stock2: '#f4f1ea', hair: '#f2d27a' },
  { tunic: '#e8a020', hat: '#8a3ad8', stock1: '#8a3ad8', stock2: '#f2b838', hair: '#2a1a12' },
  { tunic: '#8a3ad8', hat: '#e8a020', stock1: '#f2b838', stock2: '#8a3ad8', hair: '#a8401a' },
];

// ------------------------------------------------------------------ kids
export function makeKid(o = {}) {
  const r = rng(o.seed || 1), root = new THREE.Group();
  const pj = o.pj || r.pick(['#5a8ae8', '#e86a9a', '#6ac88a', '#a87ae8', '#e8a24a']);
  const pj2 = new THREE.Color(pj).offsetHSL(0, 0, 0.15).getStyle();
  const skin = o.skin || r.pick(['#f2c6a4', '#d8a07a', '#a8704a', '#7a4a2e', '#f6d2b8']);
  const hair = o.hair || r.pick(['#3a2414', '#1a1210', '#c88a3a', '#8a3a1a', '#5a3a20']);
  const body = new THREE.Group(); root.add(body);
  const legs = [-1, 1].map(s => { const p = pivot(s * 0.09, 0.45, 0, part(g => { g.cyl(0.075, 0.07, 0.4, 6, pj, T(0, -0.2, 0)); g.box(0.13, 0.08, 0.2, o.slip || '#f4f1ea', T(0, -0.42, 0.03)); g.ball(0.04, 0, '#f4c4d4', T(0, -0.38, 0.13)); }, 71 + s)); body.add(p); return p; });
  body.add(part(g => {
    g.cyl(0.15, 0.19, 0.42, 7, pj, T(0, 0.65, 0));
    for (let i = 0; i < 4; i++) g.ball(0.03, 0, pj2, T(-0.08 + (i % 2) * 0.16, 0.55 + Math.floor(i / 2) * 0.18, 0.16));
    g.cyl(0.12, 0.14, 0.05, 7, pj2, T(0, 0.87, 0));
  }, 73));
  const arms = [-1, 1].map(s => { const p = pivot(s * 0.19, 0.82, 0, part(g => { g.cyl(0.05, 0.045, 0.3, 5, pj, T(0, -0.15, 0)); g.ball(0.05, 0, skin, T(0, -0.32, 0)); }, 74 + s)); p.rotation.z = s * 0.15; body.add(p); return p; });
  // flashlight in the right hand, teddy in the left
  const flash = part(g => { g.cyl(0.035, 0.03, 0.18, 6, '#e8c020', T(0, 0, 0, Math.PI / 2)); g.cyl(0.05, 0.035, 0.05, 6, '#c8c8d0', T(0, 0, 0.11, Math.PI / 2)); }, 76);
  flash.position.set(0, -0.33, 0.06); arms[1].add(flash);
  const teddy = part(g => { g.ball(0.07, 1, '#a8703a', T(0, 0, 0)); g.ball(0.05, 1, '#a8703a', T(0, 0.09, 0)); g.ball(0.02, 0, '#a8703a', T(-0.04, 0.13, 0)); g.ball(0.02, 0, '#a8703a', T(0.04, 0.13, 0)); g.ball(0.015, 0, '#2a1a10', T(0, 0.09, 0.05)); }, 77);
  teddy.position.set(0.02, -0.36, 0.06); arms[0].add(teddy);
  const head = new THREE.Group(); head.position.y = 1.02; body.add(head);
  head.add(part(g => {
    g.sphere(0.16, 8, 6, skin, T(0, 0, 0));
    g.sphere(0.168, 8, 5, hair, T(0, 0.04, -0.02, 0, 0, 0, 1, 0.85, 1));
    if (o.long) g.box(0.3, 0.26, 0.08, hair, T(0, -0.08, -0.12));
    g.ball(0.022, 0, C.black, T(-0.055, 0, 0.145)); g.ball(0.022, 0, C.black, T(0.055, 0, 0.145));
    g.ball(0.026, 0, C.cheek, T(-0.09, -0.04, 0.12)); g.ball(0.026, 0, C.cheek, T(0.09, -0.04, 0.12));
    if (o.cap !== false) { g.cone(0.16, 0.3, 7, pj2, T(0, 0.2, -0.05, -0.6)); g.ball(0.04, 0, '#f4f1ea', T(0, 0.27, -0.22)); }
  }, 78));
  // the open mouth when they gasp
  const mouth = part(g => g.ball(0.03, 0, '#5a1a1a', T(0, 0, 0, 0, 0, 0, 1, 1.3, 0.5)), 79);
  mouth.position.set(0, -0.07, 0.15); mouth.visible = false; head.add(mouth);
  root.userData = { body, legs, arms, head, flash, mouth, phase: 0, t: 0 };
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return root;
}
export function animKid(k, dt, pose = 'idle') {
  const u = k.userData; u.t += dt;
  if (pose === 'walk') u.phase += dt * 7;
  const s = Math.sin(u.phase);
  u.legs[0].rotation.x = pose === 'walk' ? s * 0.5 : 0; u.legs[1].rotation.x = pose === 'walk' ? -s * 0.5 : 0;
  u.arms[0].rotation.x = pose === 'walk' ? -s * 0.3 : -0.3;
  u.arms[1].rotation.x = pose === 'gasp' ? -2.6 : pose === 'search' || pose === 'walk' ? -1.25 : -0.2;
  u.arms[0].rotation.x = pose === 'gasp' ? -2.6 : u.arms[0].rotation.x;
  u.mouth.visible = pose === 'gasp' || pose === 'yawn';
  u.head.rotation.x = pose === 'yawn' ? -0.3 : 0;
  u.body.position.y = pose === 'gasp' ? Math.abs(Math.sin(u.t * 9)) * 0.08 : pose === 'walk' ? Math.abs(Math.cos(u.phase)) * 0.03 : 0;
}

// ------------------------------------------------------------------ pets
export function makeDog(o = {}) {
  const coat = o.coat || '#d8a050', coat2 = o.coat2 || '#f4e2c0', s = o.size || 1;
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  body.add(part(g => {
    g.sphere(0.24, 7, 5, coat, T(0, 0.36, 0, 0, 0, 0, 0.85, 0.8, 1.5));
    g.sphere(0.16, 6, 4, coat2, T(0, 0.3, 0.18, 0, 0, 0, 0.9, 0.7, 1.1));
    if (o.spots) { g.ball(0.08, 0, o.spots, T(0.12, 0.45, -0.05)); g.ball(0.06, 0, o.spots, T(-0.1, 0.42, -0.2)); }
  }, 81));
  const head = new THREE.Group(); head.position.set(0, 0.5, 0.36); body.add(head);
  head.add(part(g => {
    g.sphere(0.15, 7, 5, coat, T(0, 0, 0));
    g.box(0.13, 0.11, 0.16, coat2, T(0, -0.04, 0.13));
    g.ball(0.04, 0, C.black, T(0, -0.01, 0.22));
    g.ball(0.022, 0, C.black, T(-0.065, 0.05, 0.12)); g.ball(0.022, 0, C.black, T(0.065, 0.05, 0.12));
    if (o.pointy) { g.cone(0.06, 0.15, 4, coat, T(-0.08, 0.17, -0.02, 0, 0, 0.2)); g.cone(0.06, 0.15, 4, coat, T(0.08, 0.17, -0.02, 0, 0, -0.2)); }
    else { g.box(0.06, 0.18, 0.1, o.ear || coat, T(-0.15, -0.02, -0.02, 0, 0, 0.25)); g.box(0.06, 0.18, 0.1, o.ear || coat, T(0.15, -0.02, -0.02, 0, 0, -0.25)); }
    g.box(0.06, 0.02, 0.06, '#e86a7a', T(0, -0.1, 0.18)); // tongue
  }, 82));
  const tail = pivot(0, 0.45, -0.34, part(g => g.cyl(0.03, 0.05, 0.25, 5, coat, T(0, 0.12, 0, -0.5)), 83)); body.add(tail);
  const legs = [[-0.1, 0.2], [0.1, 0.2], [-0.1, -0.22], [0.1, -0.22]].map(([x, z], i) => { const p = pivot(x, 0.3, z, part(g => { g.cyl(0.05, 0.045, 0.28, 5, coat, T(0, -0.14, 0)); g.ball(0.05, 0, coat2, T(0, -0.28, 0.02)); }, 84 + i)); body.add(p); return p; });
  root.scale.setScalar(s);
  root.userData = { body, head, tail, legs, phase: 0, t: 0 };
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return root;
}
export function animDog(d, dt, pose = 'sleep', speed = 0) {
  const u = d.userData; u.t += dt;
  if (pose === 'walk' || pose === 'run' || pose === 'play') u.phase += dt * (pose === 'run' ? 16 : 10);
  const s = Math.sin(u.phase), sleep = pose === 'sleep' || pose === 'nap';
  u.legs.forEach((l, i) => { l.rotation.x = sleep ? (i < 2 ? -1.3 : 1.3) : (pose === 'walk' || pose === 'run' || pose === 'play') ? s * (i % 2 ? 0.7 : -0.7) * (i < 2 ? 1 : -1) : 0; });
  u.body.position.y = sleep ? -0.24 : pose === 'bark' ? Math.abs(Math.sin(u.t * 14)) * 0.04 : 0;
  u.body.rotation.z = sleep ? 0.12 : 0;
  u.head.rotation.x = sleep ? 0.35 : pose === 'bark' ? -0.35 : pose === 'eat' ? 0.6 + Math.sin(u.t * 14) * 0.1 : 0;
  u.head.position.y = sleep ? 0.42 : 0.5;
  u.tail.rotation.y = sleep ? 0 : Math.sin(u.t * (pose === 'happy' || pose === 'play' || pose === 'eat' ? 22 : 10)) * 0.7;
  u.tail.rotation.x = sleep ? 1.2 : 0;
}
export function makeCat(o = {}) {
  const coat = o.coat || '#e89a4a', coat2 = o.coat2 || '#f8ead8';
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  body.add(part(g => {
    g.sphere(0.16, 7, 5, coat, T(0, 0.22, 0, 0, 0, 0, 0.9, 0.85, 1.5));
    g.sphere(0.1, 6, 4, coat2, T(0, 0.18, 0.12, 0, 0, 0, 0.9, 0.8, 1));
    if (o.stripes) for (let i = 0; i < 3; i++) g.box(0.3, 0.03, 0.04, o.stripes, T(0, 0.34, -0.12 + i * 0.1));
  }, 91));
  const head = new THREE.Group(); head.position.set(0, 0.34, 0.24); body.add(head);
  head.add(part(g => {
    g.sphere(0.12, 7, 5, coat, T(0, 0, 0));
    g.cone(0.05, 0.11, 4, coat, T(-0.07, 0.12, 0, 0, 0, 0.3)); g.cone(0.05, 0.11, 4, coat, T(0.07, 0.12, 0, 0, 0, -0.3));
    g.ball(0.05, 0, coat2, T(0, -0.04, 0.09));
    g.ball(0.02, 0, '#e86a8a', T(0, -0.01, 0.12));
    g.ball(0.022, 0, '#3a8a3a', T(-0.045, 0.03, 0.1)); g.ball(0.022, 0, '#3a8a3a', T(0.045, 0.03, 0.1));
    if (o.hat) { g.cone(0.1, 0.2, 7, C.red, T(0.02, 0.17, -0.02, -0.3, 0, -0.3)); g.torus(0.09, 0.025, 4, 8, C.fur, T(0, 0.09, 0, Math.PI / 2)); g.ball(0.035, 0, C.fur, T(0.08, 0.26, -0.08)); }
  }, 92));
  const tail = pivot(0, 0.26, -0.22, part(g => { for (let i = 0; i < 5; i++) g.ball(0.035, 0, coat, T(0, i * 0.06, -i * 0.03)); }, 93)); body.add(tail);
  const legs = [[-0.07, 0.12], [0.07, 0.12], [-0.07, -0.14], [0.07, -0.14]].map(([x, z], i) => { const p = pivot(x, 0.16, z, part(g => g.cyl(0.03, 0.03, 0.16, 5, coat, T(0, -0.08, 0)), 94 + i)); body.add(p); return p; });
  root.userData = { body, head, tail, legs, phase: 0, t: 0 };
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return root;
}
export function animCat(c, dt, pose = 'loaf') {
  const u = c.userData; u.t += dt;
  if (pose === 'walk' || pose === 'run') u.phase += dt * (pose === 'run' ? 18 : 11);
  const s = Math.sin(u.phase), moving = pose === 'walk' || pose === 'run';
  u.legs.forEach((l, i) => { l.rotation.x = moving ? s * 0.7 * (i % 2 ? 1 : -1) * (i < 2 ? 1 : -1) : pose === 'loaf' || pose === 'sleep' ? (i < 2 ? -1.4 : 1.4) : 0; });
  u.body.position.y = pose === 'loaf' || pose === 'sleep' ? -0.11 : pose === 'sit' ? -0.04 : 0;
  u.body.rotation.x = pose === 'sit' ? -0.35 : 0;
  u.head.rotation.x = pose === 'sleep' ? 0.5 : pose === 'meow' ? -0.3 : 0;
  u.tail.rotation.x = 0.5 + Math.sin(u.t * 2) * 0.3; u.tail.rotation.y = Math.sin(u.t * 1.4) * 0.6;
}

// ------------------------------------------------------------------ the Georgia Buns
export function makeBun(o = {}) {
  const fur = o.fur || '#8a6a4a', root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  body.add(part(g => {
    g.sphere(0.24, 7, 6, fur, T(0, 0.24, 0, 0, 0, 0, 1, 0.95, 1.1));
    g.ball(0.07, 1, '#f4f1ea', T(0, 0.22, -0.25));
    g.ball(0.08, 0, fur, T(-0.12, 0.06, 0.12, 0, 0, 0, 1, 0.6, 1.5)); g.ball(0.08, 0, fur, T(0.12, 0.06, 0.12, 0, 0, 0, 1, 0.6, 1.5));
    g.torus(0.13, 0.022, 4, 10, C.gold, T(0, 0.4, 0.06, 1.2)); // gold chain
    if (o.pendant) g.cone(0.03, 0.08, 5, '#ff8a20', T(0, 0.3, 0.18, Math.PI));
  }, 101));
  const head = new THREE.Group(); head.position.set(0, 0.48, 0.08); body.add(head);
  head.add(part(g => {
    g.sphere(0.17, 7, 6, fur, T(0, 0, 0));
    g.ball(0.06, 0, o.muzzle || '#e8dccc', T(0, -0.05, 0.13));
    g.ball(0.025, 0, '#e86a8a', T(0, -0.02, 0.17));
    if (o.shades) g.box(0.26, 0.06, 0.04, '#111', T(0, 0.04, 0.15)); else { g.ball(0.025, 0, C.black, T(-0.06, 0.04, 0.14)); g.ball(0.025, 0, C.black, T(0.06, 0.04, 0.14)); }
    if (o.teeth) g.box(0.05, 0.05, 0.02, '#fff', T(0, -0.1, 0.16));
    g.cyl(0.035, 0.05, 0.34, 5, fur, T(-0.07, 0.3, -0.02, -0.15, 0, 0.12)); g.cyl(0.035, 0.05, 0.34, 5, fur, T(0.07, 0.3, -0.02, -0.15, 0, -0.12));
    g.cyl(0.02, 0.03, 0.26, 5, '#e8b8b8', T(-0.07, 0.3, 0.01, -0.15, 0, 0.12)); g.cyl(0.02, 0.03, 0.26, 5, '#e8b8b8', T(0.07, 0.3, 0.01, -0.15, 0, -0.12));
  }, 102));
  root.userData = { body, head, t: Math.random() * 9 };
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return root;
}
export function animBun(b, dt, pose = 'sleep') {
  const u = b.userData; u.t += dt;
  u.body.scale.y = pose === 'sleep' ? 0.92 + Math.sin(u.t * 1.6) * 0.03 : 1;
  u.head.rotation.x = pose === 'sleep' ? 0.4 : 0;
  u.head.rotation.z = pose === 'nod' ? Math.sin(u.t * 6) * 0.15 : 0;
  u.body.position.y = pose === 'hop' ? Math.abs(Math.sin(u.t * 8)) * 0.15 : 0;
}

// ------------------------------------------------------------------ farm and sea animals for the side quests
export function makeAnimal(kind) {
  const g = new Geo(110, 0.05);
  if (kind === 'seal') {
    g.sphere(0.5, 8, 6, '#8a8a9a', T(0, 0.35, 0, 0, 0, 0, 0.8, 0.7, 1.6)); g.sphere(0.3, 7, 5, '#9a9aaa', T(0, 0.75, 0.55));
    g.ball(0.07, 0, C.black, T(0, 0.72, 0.84)); g.ball(0.04, 0, C.black, T(-0.12, 0.85, 0.75)); g.ball(0.04, 0, C.black, T(0.12, 0.85, 0.75));
    g.box(0.5, 0.06, 0.25, '#6a6a7a', T(-0.4, 0.15, 0.2, 0, 0.4, 0.4)); g.box(0.5, 0.06, 0.25, '#6a6a7a', T(0.4, 0.15, 0.2, 0, -0.4, -0.4));
    g.box(0.5, 0.06, 0.3, '#6a6a7a', T(0, 0.15, -0.85, 0, 0, 0));
  } else if (kind === 'cow') {
    g.box(1.0, 0.75, 1.6, '#f4f1ea', T(0, 1.05, 0)); g.box(0.4, 0.3, 0.5, C.black, T(0.32, 1.2, -0.3)); g.box(0.35, 0.3, 0.4, C.black, T(-0.32, 1.0, 0.4));
    g.box(0.5, 0.5, 0.55, '#f4f1ea', T(0, 1.35, 1.0)); g.box(0.42, 0.25, 0.2, '#f0b0b0', T(0, 1.2, 1.32)); g.cone(0.05, 0.2, 4, '#e8dcc0', T(-0.2, 1.65, 1.0, 0, 0, 0.6)); g.cone(0.05, 0.2, 4, '#e8dcc0', T(0.2, 1.65, 1.0, 0, 0, -0.6));
    for (const [x, z] of [[-0.35, 0.6], [0.35, 0.6], [-0.35, -0.6], [0.35, -0.6]]) g.box(0.18, 0.7, 0.18, '#f4f1ea', T(x, 0.35, z));
  } else if (kind === 'horse') {
    g.box(0.75, 0.75, 1.7, '#7a4a2a', T(0, 1.3, 0)); g.box(0.35, 0.9, 0.4, '#7a4a2a', T(0, 1.85, 0.85, -0.5)); g.box(0.32, 0.32, 0.6, '#7a4a2a', T(0, 2.2, 1.2, 0.3));
    g.box(0.12, 0.8, 0.3, '#2a1a10', T(0, 1.95, 0.7, -0.5)); g.box(0.15, 0.7, 0.15, '#2a1a10', T(0, 1.2, -0.95, 0.4));
    for (const [x, z] of [[-0.25, 0.65], [0.25, 0.65], [-0.25, -0.65], [0.25, -0.65]]) g.box(0.16, 0.95, 0.16, '#6a3a1a', T(x, 0.47, z));
  } else if (kind === 'sheep') {
    for (let i = 0; i < 7; i++) g.ball(0.32, 1, '#f4f1ea', T(Math.sin(i) * 0.25, 0.75 + (i % 2) * 0.12, Math.cos(i * 1.7) * 0.35));
    g.box(0.3, 0.32, 0.38, '#2a2020', T(0, 0.95, 0.6)); for (const [x, z] of [[-0.2, 0.3], [0.2, 0.3], [-0.2, -0.3], [0.2, -0.3]]) g.box(0.1, 0.5, 0.1, '#2a2020', T(x, 0.25, z));
  } else if (kind === 'pig') {
    g.sphere(0.5, 8, 6, '#f2a8b0', T(0, 0.55, 0, 0, 0, 0, 0.9, 0.8, 1.2)); g.cyl(0.15, 0.15, 0.12, 8, '#e88a98', T(0, 0.58, 0.62, Math.PI / 2));
    g.cone(0.08, 0.15, 4, '#f2a8b0', T(-0.18, 0.95, 0.35, 0.3)); g.cone(0.08, 0.15, 4, '#f2a8b0', T(0.18, 0.95, 0.35, 0.3));
    for (const [x, z] of [[-0.25, 0.3], [0.25, 0.3], [-0.25, -0.3], [0.25, -0.3]]) g.box(0.13, 0.3, 0.13, '#f2a8b0', T(x, 0.15, z));
  }
  const m = g.mesh(); const grp = new THREE.Group(); grp.add(m); return grp;
}

// ------------------------------------------------------------------ small things
export function makePresent(w = 0.4, c1 = '#2f9a4e', c2 = '#d42636', seed = 1) {
  const g = new Geo(seed, 0.03), h = w * 0.85;
  g.box(w, h, w, c1, T(0, h / 2, 0));
  g.box(w * 1.02, h * 1.02, w * 0.18, c2, T(0, h / 2, 0)); g.box(w * 0.18, h * 1.02, w * 1.02, c2, T(0, h / 2, 0));
  g.torus(w * 0.14, w * 0.05, 3, 6, c2, T(-w * 0.13, h + w * 0.08, 0, 0, 0, 0.6)); g.torus(w * 0.14, w * 0.05, 3, 6, c2, T(w * 0.13, h + w * 0.08, 0, 0, 0, -0.6));
  return g.mesh();
}
export const GIFT_COLORS = [['#2f9a4e', '#d42636'], ['#d42636', '#f2b838'], ['#3a6ad8', '#f4f1ea'], ['#f2b838', '#2f9a4e'], ['#8a3ad8', '#f2b838'], ['#f4f1ea', '#d42636'], ['#e86aa8', '#f4f1ea']];
// candy cane: red and white bands along a hook
export function caneGeo(scale = 1) {
  const g = new Geo(120, 0.02);
  const r = 0.09 * scale, segs = 10;
  for (let i = 0; i < segs; i++) g.cyl(r, r, 0.14 * scale, 6, i % 2 ? '#f4f1ea' : '#e8203a', T(0, (-0.7 + i * 0.14) * scale, 0));
  for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; const x = (Math.cos(a) - 1) * -0.2 * scale, y = (0.7 + Math.sin(a) * 0.2) * scale; g.ball(r * 1.05, 0, i % 2 ? '#f4f1ea' : '#e8203a', T(-x + 0.0, y, 0)); }
  return g.geometry();
}
export function makeTree(h = 2.2, o = {}) {
  const g = new Geo(o.seed || 130, 0.07), glow = new Geo((o.seed || 130) + 1, 0);
  g.cyl(0.1 * h, 0.12 * h, 0.2 * h, 6, '#6a3a1a', T(0, 0.1 * h, 0));
  if (o.pot !== false) g.cyl(0.18 * h, 0.14 * h, 0.14 * h, 7, o.pot || '#c83a3a', T(0, 0.07 * h, 0));
  const layers = 4; const r = rng(o.seed || 130);
  const lights = [];
  for (let i = 0; i < layers; i++) {
    const y = 0.18 * h + i * 0.2 * h, rad = (0.42 - i * 0.085) * h;
    g.cone(rad, 0.36 * h, 8, i % 2 ? '#1f7a3e' : '#24884a', T(0, y + 0.18 * h, 0, 0, i * 0.4, 0));
    if (o.bare) continue;
    const n = 7 - i;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + i, rr = rad * 0.82, yy = y + 0.06 * h;
      const col = ['#ff4040', '#ffd040', '#40a0ff', '#ff70d0', '#60ff80'][(k + i) % 5];
      glow.ball(0.035 * h, 0, col, T(Math.cos(a) * rr, yy, Math.sin(a) * rr));
      lights.push([Math.cos(a) * rr, yy, Math.sin(a) * rr]);
      if (r() < 0.6) g.ball(0.05 * h, 1, ['#d42636', '#f2b838', '#3a6ad8', '#c0c0d0'][(k * 3 + i) % 4], T(Math.cos(a + 0.4) * rr * 0.9, yy + 0.08 * h, Math.sin(a + 0.4) * rr * 0.9));
    }
  }
  if (!o.bare) { // star
    const sg = new THREE.OctahedronGeometry(0.11 * h, 0); glow.add(sg, '#ffd84a', T(0, 0.98 * h, 0, 0, 0, 0, 1, 1, 0.45)); sg.dispose();
  }
  const grp = new THREE.Group();
  const m = g.mesh(); grp.add(m);
  if (!glow.empty) { const gm = glow.mesh(MAT.glow, false); gm.castShadow = false; grp.add(gm); grp.userData.glow = gm; }
  grp.userData.lights = lights;
  return grp;
}
