// Christmas Dash: Santa's sleigh. A curved swan-neck body in glossy lacquer
// with gold scrollwork, lanterns on brass posts, a velvet seat, a sack of
// toys, and runners that curl up at the front. Built from smooth curves (not
// the faceted shapes of the rest of the world) so it catches the moonlight.
// Also the first-person view from Santa's seat: the front of the sleigh with
// a brass compass that points to where you're going, the Christmas Eve clock,
// lanterns at the corners, gifts on the rim, and Santa's mittens on the reins.
import { THREE, Geo, T, MAT, ENV } from './gfx.js';
import { PAINTS } from './names.js';

const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function mats(p) {
  const env = ENV.map;
  const lac = (c, r = 0.3) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.08, envMap: env, envMapIntensity: 1.1 });
  const m = {
    body: lac(p.body), dark: lac(p.dark, 0.4),
    gold: new THREE.MeshStandardMaterial({ color: p.trim, roughness: 0.26, metalness: 1, envMap: env, envMapIntensity: env ? 1.6 : 0, emissive: p.glow || '#000', emissiveIntensity: p.glow ? 0.8 : 0 }),
    runner: new THREE.MeshStandardMaterial({ color: p.runner, roughness: 0.22, metalness: 1, envMap: env, envMapIntensity: env ? 1.5 : 0, emissive: p.glow || '#000', emissiveIntensity: p.glow ? 0.6 : 0 }),
    seat: new THREE.MeshStandardMaterial({ color: p.seat, roughness: 0.9, metalness: 0, envMap: env, envMapIntensity: 0.5 }),
    wood: new THREE.MeshStandardMaterial({ color: '#5a3420', roughness: 0.6, metalness: 0, envMap: env, envMapIntensity: 0.6 }),
    brass: new THREE.MeshStandardMaterial({ color: '#d8a848', roughness: 0.3, metalness: 1, envMap: env, envMapIntensity: env ? 1.5 : 0 }),
    glass: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.7), toneMapped: false }),
    sack: new THREE.MeshStandardMaterial({ color: '#8a2a1a', roughness: 0.95, envMap: env, envMapIntensity: 0.4 }),
  };
  if (!env) { // no environment: give the metal some warmth of its own
    m.gold.emissive = new THREE.Color(p.trim).multiplyScalar(0.25); m.gold.emissiveIntensity = 1; m.gold.metalness = 0.5;
    m.runner.emissive = new THREE.Color(p.runner).multiplyScalar(0.2); m.runner.emissiveIntensity = 1; m.runner.metalness = 0.5;
    m.brass.metalness = 0.5; m.brass.emissive = new THREE.Color('#5a3a10');
  }
  if (p.stripe) { m.body.map = stripeTexture(p.body, p.stripe); m.body.color.set('#ffffff'); }
  return m;
}
let _stripes = {};
function stripeTexture(a, b) {
  const k = a + b; if (_stripes[k]) return _stripes[k];
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = a; x.fillRect(0, 0, 128, 128); x.fillStyle = b;
  for (let i = -2; i < 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64 + 26, 0); x.lineTo(i * 64 + 26 + 128, 128); x.lineTo(i * 64 + 128, 128); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.6);
  return (_stripes[k] = t);
}
const tube = (pts, r, seg = 48, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', 0.5), seg, r, 8, closed);
// a flat spiral (scroll) in the plane of axes a and b, centred at c
function spiral(c, a, b, r0, r1, turns, r = 0.02) {
  const pts = [];
  for (let i = 0; i <= 40; i++) { const k = i / 40, ang = k * turns * Math.PI * 2, rr = r1 + (r0 - r1) * k; pts.push(c.clone().addScaledVector(a, Math.cos(ang) * rr).addScaledVector(b, Math.sin(ang) * rr)); }
  return tube(pts, r, 60);
}
function roundedBox(w, h, d, rad, mat) {
  const s = new THREE.Shape(), x = -w / 2 + rad, y = -h / 2 + rad, W = w - rad * 2, H = h - rad * 2;
  s.moveTo(x, y - rad); s.lineTo(x + W, y - rad); s.quadraticCurveTo(x + W + rad, y - rad, x + W + rad, y); s.lineTo(x + W + rad, y + H); s.quadraticCurveTo(x + W + rad, y + H + rad, x + W, y + H + rad);
  s.lineTo(x, y + H + rad); s.quadraticCurveTo(x - rad, y + H + rad, x - rad, y + H); s.lineTo(x - rad, y); s.quadraticCurveTo(x - rad, y - rad, x, y - rad);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, d - rad * 2), bevelEnabled: true, bevelThickness: rad, bevelSize: rad * 0.9, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -(d - rad * 2) / 2);
  return new THREE.Mesh(g, mat);
}

// the side profile of the body, in (z, y) with the front at -z
const EDGE = [[-1.05, 0.36], [-1.38, 0.55], [-1.53, 0.95], [-1.5, 1.32], [-1.32, 1.56], [-1.1, 1.54], [-0.96, 1.38], [-0.76, 1.17], [-0.42, 1.06], [0.15, 1.04], [0.55, 1.1], [0.9, 1.28], [1.12, 1.5], [1.24, 1.64], [1.38, 1.62]];
function sideShape() {
  const s = new THREE.Shape();
  s.moveTo(1.36, 0.36); s.lineTo(-1.05, 0.36);
  s.splineThru(EDGE.slice(1).map(([u, v]) => V2(u, v)));
  s.lineTo(1.42, 1.4); s.lineTo(1.36, 0.36);
  return s;
}

// ================================================================== outside
export function makeSleigh(paintKey = 'classic') {
  const p = PAINTS[paintKey] || PAINTS.classic, M = mats(p);
  const root = new THREE.Group(); root.name = 'sleigh';
  const add = (geo, mat, cast = true) => { const m = geo.isMesh ? geo : new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };
  // ---- the two side panels, extruded from the swan-neck profile
  const sg = new THREE.ExtrudeGeometry(sideShape(), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 20 });
  sg.rotateY(-Math.PI / 2);
  for (const sx of [-1, 1]) { const m = add(sg.clone(), M.body); m.position.x = sx > 0 ? 0.86 : -0.79; }
  // gold rail along the top edge of each side, and a scroll on the swan neck
  const railPts = sx => EDGE.map(([u, v]) => V3(sx * 0.86 - (sx > 0 ? 0.035 : -0.035) + sx * 0.02, v + 0.015, u));
  for (const sx of [-1, 1]) {
    add(tube(railPts(sx), 0.032, 90), M.gold);
    const o = sx * 0.92;
    add(spiral(V3(o, 1.36, -1.3), V3(0, 1, 0), V3(0, 0, 1), 0.2, 0.03, 1.6, 0.022), M.gold, false);
    add(spiral(V3(o, 0.74, 0.25), V3(0, 1, 0), V3(0, 0, -1), 0.22, 0.03, 1.5, 0.018), M.gold, false);
    add(spiral(V3(o, 0.74, -0.45), V3(0, 1, 0), V3(0, 0, 1), 0.18, 0.03, 1.4, 0.018), M.gold, false);
    add(tube([V3(o, 0.48, 1.25), V3(o, 0.46, 0.4), V3(o, 0.47, -0.5), V3(o, 0.52, -1.1)], 0.018, 30), M.gold, false);
    if (p.icing) for (let i = 0; i < 14; i++) { const m = add(new THREE.SphereGeometry(0.03, 6, 4), M.gold, false); m.position.set(o, 0.58 + Math.sin(i * 1.3) * 0.04, -1.0 + i * 0.16); }
  }
  // ---- floor, front board and the tall back
  const floor = add(new THREE.BoxGeometry(1.62, 0.1, 2.6), M.dark); floor.position.set(0, 0.4, 0.12);
  const fb = add(new THREE.BoxGeometry(1.62, 0.7, 0.06), M.body); fb.position.set(0, 0.75, -1.25); fb.rotation.x = -0.5;
  add(tube([V3(-0.8, 1.12, -1.0), V3(0, 1.17, -1.05), V3(0.8, 1.12, -1.0)], 0.03, 20), M.gold);
  const back = add(new THREE.BoxGeometry(1.62, 1.1, 0.08), M.body); back.position.set(0, 0.95, 1.36);
  add(tube([V3(-0.82, 1.52, 1.38), V3(0, 1.6, 1.4), V3(0.82, 1.52, 1.38)], 0.035, 20), M.gold);
  // ---- velvet seat with a tufted back
  const cushion = roundedBox(1.5, 0.2, 0.62, 0.07, M.seat); cushion.position.set(0, 0.98, 0.42); cushion.castShadow = true; root.add(cushion);
  const sb = roundedBox(1.5, 0.62, 0.16, 0.07, M.seat); sb.position.set(0, 1.3, 0.8); sb.rotation.x = -0.18; sb.castShadow = true; root.add(sb);
  for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), M.gold); b.position.set(-0.56 + i * 0.28, 1.2 + k * 0.22, 0.71 - k * 0.04); root.add(b); }
  // ---- the toy sack behind the seat, with presents poking out
  const sackG = new THREE.SphereGeometry(0.6, 16, 12); const sp = sackG.attributes.position;
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i); const k = 1 + Math.sin(x * 7) * 0.06 + Math.cos(z * 9 + y * 5) * 0.06; sp.setXYZ(i, x * k * 1.15, y * k * (y > 0 ? 0.95 : 0.7), z * k * 0.8); }
  sackG.computeVertexNormals();
  const sack = add(sackG, M.sack); sack.position.set(0, 1.42, 1.08);
  add(tube([V3(-0.2, 1.88, 1.02), V3(0, 1.92, 1.08), V3(0.2, 1.88, 1.12)], 0.035, 12), M.gold, false);
  const gp = new Geo(32, 0.03);
  [['#2f9a4e', '#d42636', -0.32, 1.95, 1.0, 0.3], ['#3a6ad8', '#f2b838', 0.22, 2.0, 1.12, 0.26], ['#f2b838', '#2f9a4e', 0.0, 2.08, 0.98, 0.22], ['#e86aa8', '#f4f1ea', 0.42, 1.86, 0.96, 0.2]].forEach(([c1, c2, x, y, z, w], i) => {
    gp.box(w, w * 0.9, w, c1, T(x, y, z, 0.2 * i, i * 0.7, 0.15)); gp.box(w * 1.02, w * 0.92, w * 0.18, c2, T(x, y, z, 0.2 * i, i * 0.7, 0.15)); gp.box(w * 0.18, w * 0.92, w * 1.02, c2, T(x, y, z, 0.2 * i, i * 0.7, 0.15));
  });
  const gifts = gp.mesh(MAT.vc); root.add(gifts);
  // ---- runners: long and low, curling up and over at the front
  const runnerPts = sx => [V3(sx, 0.06, 1.55), V3(sx, 0.02, 1.0), V3(sx, 0.02, 0), V3(sx, 0.02, -1.0), V3(sx, 0.1, -1.5), V3(sx, 0.38, -1.78), V3(sx, 0.72, -1.78), V3(sx, 0.86, -1.55), V3(sx, 0.72, -1.38), V3(sx, 0.58, -1.5)];
  for (const sx of [-0.74, 0.74]) {
    add(tube(runnerPts(sx), 0.045, 80), M.runner);
    for (const z of [-0.8, 0.1, 0.95]) { const s = add(new THREE.CylinderGeometry(0.03, 0.035, 0.36, 8), M.runner); s.position.set(sx, 0.2, z); }
    add(tube([V3(sx, 0.05, 1.3), V3(sx * 1.02, 0.22, 1.42), V3(sx * 1.05, 0.38, 1.36)], 0.03, 12), M.runner, false);
  }
  // ---- lanterns on brass posts at the front corners
  for (const sx of [-1, 1]) {
    add(tube([V3(sx * 0.84, 1.2, -0.98), V3(sx * 0.98, 1.5, -1.05), V3(sx * 1.08, 1.78, -1.0), V3(sx * 1.08, 1.86, -0.92)], 0.025, 20), M.brass, false);
    const L = makeLantern(M); L.position.set(sx * 1.08, 1.62, -0.92); root.add(L);
  }
  // ---- a string of little gold bells along the front
  for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M.gold); b.position.set(-0.6 + i * 0.2, 1.08 - Math.sin(i / 6 * Math.PI) * 0.06, -1.29); root.add(b); }
  root.userData.paint = paintKey;
  return root;
}
function makeLantern(M) {
  const g = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.1, 6), M.brass); cap.position.y = 0.16; g.add(cap);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 4, 8), M.brass); ring.position.y = 0.23; g.add(ring);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 6), M.glass); glass.position.y = 0.02; g.add(glass);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.22, 0.012), M.brass); bar.position.set(Math.cos(a) * 0.078, 0.02, Math.sin(a) * 0.078); g.add(bar); }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.05, 6), M.brass); base.position.y = -0.1; g.add(base);
  return g;
}

// ================================================================== first person
// The dash group sits in front of the camera (at 0, -1.02, -1.75 in camera space).
export function makeDash(paintKey = 'classic') {
  const p = PAINTS[paintKey] || PAINTS.classic, M = mats(p);
  const root = new THREE.Group();
  const HW = 1.75, BOT = -0.95;
  const rim = x => 0.1 + 0.44 * Math.pow(Math.abs(x) / HW, 2.2);
  const zc = x => -0.2 * (1 - (x / HW) * (x / HW));
  // ---- the curved front, smooth and glossy
  const N = 40, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const x = -HW + (i / N) * HW * 2, y1 = rim(x), z = zc(x);
    pos.push(x, BOT, z, x, y1 - 0.15, z + 0.005, x, y1, z + 0.02); uv.push(i / N * 3, 0, i / N * 3, 0.85, i / N * 3, 1);
    if (i < N) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fg.setIndex(idx); fg.computeVertexNormals();
  root.add(new THREE.Mesh(fg, M.body));
  const bidx = []; for (let i = 0; i < N; i++) { const a = i * 3 + 1; bidx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(bidx); bg.computeVertexNormals();
  root.add(new THREE.Mesh(bg, M.dark));
  // gold rails along the rim
  const railTop = [], railLow = [];
  for (let i = 0; i <= 24; i++) { const x = -HW + (i / 24) * HW * 2; railTop.push(V3(x, rim(x) + 0.03, zc(x) + 0.03)); railLow.push(V3(x, rim(x) - 0.16, zc(x) + 0.02)); }
  root.add(new THREE.Mesh(tube(railTop, 0.045, 80), M.gold));
  root.add(new THREE.Mesh(tube(railLow, 0.016, 80), M.gold));
  // scrolls on the panel face
  for (const sx of [-1, 1]) {
    root.add(new THREE.Mesh(spiral(V3(sx * 0.95, rim(0.95) - 0.38, zc(0.95) + 0.03), V3(1, 0, 0), V3(0, 1, 0), 0.16, 0.025, 1.5 * sx, 0.016), M.gold));
    root.add(new THREE.Mesh(spiral(V3(sx * 0.45, rim(0.45) - 0.4, zc(0.45) + 0.03), V3(-1, 0, 0), V3(0, 1, 0), 0.13, 0.02, 1.4 * sx, 0.014), M.gold));
  }
  // ---- the sides run back past Santa, dipping down as they go
  for (const sd of [-1, 1]) {
    const x = sd * HW, y0 = rim(HW), sp = [];
    for (let k = 0; k <= 8; k++) { const zz = k / 8 * 1.3, yy = y0 + (0.12 - y0) * Math.pow(k / 8, 0.8); sp.push(x, BOT, zz, x, yy, zz); }
    const si = []; for (let k = 0; k < 8; k++) { const a = k * 2; if (sd < 0) si.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else si.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals();
    root.add(new THREE.Mesh(sg, M.body));
    const rp = []; for (let k = 0; k <= 8; k++) rp.push(V3(x, sp[k * 6 + 4] + 0.03, sp[k * 6 + 5]));
    root.add(new THREE.Mesh(tube(rp, 0.045, 30), M.gold));
    // lantern on a brass post at each front corner
    root.add(new THREE.Mesh(tube([V3(x - sd * 0.05, y0, 0.05), V3(x + sd * 0.05, y0 + 0.3, -0.05), V3(x + sd * 0.12, y0 + 0.62, -0.12), V3(x + sd * 0.12, y0 + 0.72, -0.05)], 0.028, 24), M.brass));
    const L = makeLantern(M); L.scale.setScalar(1.25); L.position.set(x + sd * 0.12, y0 + 0.42, -0.05); root.add(L);
  }
  // ---- the instrument console: a walnut box with a compass and the clock
  const cy = rim(0) + 0.02, cz = zc(0) + 0.12;
  const con = roundedBox(0.78, 0.2, 0.3, 0.05, M.wood); con.position.set(0, cy + 0.04, cz); root.add(con);
  root.add(new THREE.Mesh(tube([V3(-0.4, cy + 0.15, cz + 0.16), V3(0, cy + 0.17, cz + 0.17), V3(0.4, cy + 0.15, cz + 0.16)], 0.012, 12), M.brass));
  const dial = (x, tex) => {
    const g = new THREE.Group(); g.position.set(x, cy + 0.2, cz + 0.06); g.rotation.x = -0.55;
    const bez = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.05, 28), M.brass); bez.rotation.x = Math.PI / 2; g.add(bez);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.13, 32), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(0.95, 0.92, 0.85) })); face.position.z = 0.027; g.add(face);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.012, 6, 28), M.brass); ring.position.z = 0.03; g.add(ring);
    root.add(g); return g;
  };
  const comp = dial(-0.2, compassTexture()), clock = dial(0.2, clockTexture());
  const needle = new THREE.Group(); needle.position.z = 0.035; comp.add(needle);
  const ns = new THREE.Shape(); ns.moveTo(0, 0.11); ns.lineTo(0.022, 0); ns.lineTo(0, -0.08); ns.lineTo(-0.022, 0); ns.closePath();
  const ng = new THREE.ShapeGeometry(ns); const nc = new THREE.Mesh(ng, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.25, 0.25), toneMapped: false })); needle.add(nc);
  const ncap = new THREE.Mesh(new THREE.CircleGeometry(0.018, 12), M.brass); ncap.position.z = 0.002; needle.add(ncap);
  const hand = (len, w, col) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), new THREE.MeshBasicMaterial({ color: col })); m.position.y = len / 2 - 0.01; g.add(m); g.position.z = 0.034; clock.add(g); return g; };
  const hourH = hand(0.07, 0.016, '#2a1a10'), minH = hand(0.105, 0.01, '#2a1a10');
  const cc = new THREE.Mesh(new THREE.CircleGeometry(0.014, 10), M.brass); cc.position.z = 0.04; clock.add(cc);
  // ---- gifts tucked in behind the rim, out to the sides
  const gifts = [];
  [[-1.18, '#2f9a4e', '#d42636', 0.25], [-0.72, '#d42636', '#f2b838', 0.21], [0.74, '#3a6ad8', '#f2b838', 0.2], [1.2, '#7a3ab8', '#f4f1ea', 0.24]].forEach(([x, c1, c2, w], i) => {
    const gg = new Geo(50 + i, 0.03);
    gg.box(w, w * 0.85, w * 0.85, c1, T(0, w * 0.425, 0));
    gg.box(w * 1.02, w * 0.87, w * 0.16, c2, T(0, w * 0.425, 0)); gg.box(w * 0.16, w * 0.87, w * 0.87, c2, T(0, w * 0.425, 0));
    gg.torus(w * 0.14, w * 0.05, 3, 6, c2, T(-w * 0.12, w * 0.9, 0, 0, 0, 0.6)); gg.torus(w * 0.14, w * 0.05, 3, 6, c2, T(w * 0.12, w * 0.9, 0, 0, 0, -0.6));
    const gm = gg.mesh(); gm.castShadow = false;
    const y0 = rim(x) + 0.07 - w * 0.95;
    const holder = new THREE.Group(); holder.position.set(x, y0, zc(x) + 0.16); holder.rotation.y = (i % 2 ? 0.25 : -0.2); holder.add(gm); root.add(holder);
    gifts.push({ obj: holder, x, y0, vx: 0, vy: 0, ox: 0, oy: 0, rz: 0, vr: 0 });
  });
  // ---- Santa's arms, mittens on the reins
  const arms = [];
  for (const sd of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(sd * 0.3, rim(0.3) + 0.2, 0.5); root.add(a);
    const sleeveM = new THREE.MeshStandardMaterial({ color: '#c41e2e', roughness: 0.85, envMap: ENV.map, envMapIntensity: 0.4 });
    const furM = new THREE.MeshStandardMaterial({ color: '#f8f4ec', roughness: 1 });
    const mitM = new THREE.MeshStandardMaterial({ color: '#1e1a20', roughness: 0.8, envMap: ENV.map, envMapIntensity: 0.3 });
    const dir = V3(sd * 0.3, -0.55, 0.78).normalize();
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.9, 12), sleeveM); sl.position.copy(dir).multiplyScalar(0.55); sl.quaternion.setFromUnitVectors(V3(0, -1, 0), dir); a.add(sl);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.045, 8, 14), furM); cuff.position.copy(dir).multiplyScalar(0.12); cuff.quaternion.setFromUnitVectors(V3(0, 0, 1), dir); a.add(cuff);
    const mit = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), mitM); mit.scale.set(1, 0.8, 1.15); a.add(mit);
    const th = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mitM); th.position.set(-sd * 0.07, 0.05, -0.03); th.scale.set(1, 1, 1.4); a.add(th);
    const grip = new THREE.Object3D(); grip.position.set(0, 0, -0.08); a.add(grip);
    arms.push({ g: a, base: a.position.clone(), grip });
  }
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  root.userData = { gifts, needle, hourH, minH, arms, paint: paintKey, rim, zc };
  return root;
}
// per frame: point the compass, set the clock, move the mittens
export function updateDash(dash, o, dt) {
  const u = dash.userData;
  if (o.heading != null) { u.needleA = (u.needleA ?? 0) + angWrap(o.heading - (u.needleA ?? 0)) * Math.min(1, dt * 5); u.needle.rotation.z = u.needleA; }
  else { u.needleA = (u.needleA ?? 0) + Math.sin(o.t * 1.3) * dt * 0.6; u.needle.rotation.z = u.needleA; }
  const h = o.hours; // hours since midnight, can be > 12
  u.minH.rotation.z = -((h % 1) * Math.PI * 2); u.hourH.rotation.z = -((h % 12) / 12 * Math.PI * 2);
  u.arms.forEach((a, i) => {
    const sd = i ? 1 : -1, back = o.steer * sd; // turning left pulls the left rein back, the right one forward
    const flick = o.boost ? Math.sin(o.t * 18 + i) * 0.03 : 0, up = o.roll ? 0.14 : 0;
    const tx = a.base.x - o.steer * 0.04, ty = a.base.y + flick + up + Math.sin(o.t * 7 + i) * 0.006 - Math.max(0, back) * 0.03, tz = a.base.z + Math.max(0, back) * 0.16 - Math.max(0, -back) * 0.08;
    a.g.position.x += (tx - a.g.position.x) * Math.min(1, dt * 8); a.g.position.y += (ty - a.g.position.y) * Math.min(1, dt * 10); a.g.position.z += (tz - a.g.position.z) * Math.min(1, dt * 8);
    a.g.rotation.z = -o.steer * 0.15;
  });
}
const angWrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

let _comp = null, _clock = null;
function compassTexture() {
  if (_comp) return _comp;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 110, 10, 128, 128, 128); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#e8d8b0'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.translate(128, 128);
  for (let i = 0; i < 32; i++) { x.save(); x.rotate(i / 32 * Math.PI * 2); x.fillStyle = '#5a3a20'; x.fillRect(-1.5, -118, 3, i % 4 ? 10 : 20); x.restore(); }
  x.fillStyle = '#c8a040'; x.globalAlpha = 0.35;
  for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * Math.PI / 2); x.beginPath(); x.moveTo(0, -92); x.lineTo(14, 0); x.lineTo(0, 0); x.fill(); x.restore(); }
  x.globalAlpha = 1; x.fillStyle = '#7a1020'; x.font = '700 40px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('★', 0, -74);
  x.fillStyle = '#3a2a1a'; x.font = '600 20px Georgia, serif'; x.fillText('GO', 0, 78);
  _comp = new THREE.CanvasTexture(c); _comp.colorSpace = THREE.SRGBColorSpace; return _comp;
}
function clockTexture() {
  if (_clock) return _clock;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 110, 10, 128, 128, 128); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#ead8b0'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.translate(128, 128); x.fillStyle = '#3a2a1a'; x.font = '700 30px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; x.fillText(String(i), Math.sin(a) * 92, -Math.cos(a) * 92); }
  for (let i = 0; i < 60; i++) { x.save(); x.rotate(i / 60 * Math.PI * 2); x.fillRect(-1, -120, 2, i % 5 ? 5 : 10); x.restore(); }
  x.fillStyle = '#7a1020'; x.font = '600 18px Georgia, serif'; x.fillText('Christmas Eve', 0, 42);
  _clock = new THREE.CanvasTexture(c); _clock.colorSpace = THREE.SRGBColorSpace; return _clock;
}
