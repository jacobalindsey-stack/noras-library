// Christmas Dash: builds a whole town at night from a short description:
// rolling snowy ground, houses with warm windows, streets, landmarks, lamps,
// pools of light on the snow, chimney smoke, and the sea, ice or river.
import { THREE, Geo, T, MAT, haloTexture, Puffs, beamMaterial } from './gfx.js';
import { rng, fbm, smooth, clamp, lerp } from './util.js';
import { makeTree, caneGeo, makeAnimal, makeBun, makeElf, animElf, makeMrsClaus, animSanta, makeStar } from './models.js';

const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ ground shape per town
export function heightFn(style) {
  if (style === 'coast') return (x, z) => {
    const d = Math.hypot(x, z * 0.9);
    let h = 1.2 + (fbm(x * 0.012 + 3, z * 0.012) - 0.5) * 5;
    h += ss(-60, -260, z) * 10 * fbm(x * 0.01, z * 0.01 + 9);
    const shore = ss(115, 185, z + (fbm(x * 0.008, 1) - 0.5) * 50);
    h = lerp(h, -9, shore);
    const hd = Math.hypot(x - 205, z - 175); // the lighthouse headland
    h = Math.max(h, 24 * (1 - ss(28, 70, hd)) + (fbm(x * 0.05, z * 0.05) - 0.5) * 3);
    const ring = ss(270, 560, d) * (70 + fbm(x * 0.006, z * 0.006 + 4) * 120);
    return h + ring * (1 - shore * 0.8);
  };
  if (style === 'mountain') return (x, z) => {
    const d = Math.hypot(x, z);
    let h = 0.8 + (fbm(x * 0.015, z * 0.015) - 0.5) * 4;
    h += ss(190, 470, d) * (170 + fbm(x * 0.005 + 2, z * 0.005) * 190);
    const lake = Math.hypot(x - 130, z - 50);
    h = lerp(h, -3, 1 - ss(55, 80, lake));
    // the ski slope: a long even ramp up the north mountain
    const sx = Math.abs(x + 20);
    if (z < -150 && sx < 70) { const slope = (-z - 150) * 0.62; h = lerp(h, slope, (1 - ss(40, 70, sx)) * ss(-150, -190, z)); }
    return h;
  };
  if (style === 'pole') return (x, z) => {
    const d = Math.hypot(x, z);
    let h = 1 + (fbm(x * 0.01 + 5, z * 0.01) - 0.5) * 5 * ss(70, 220, d);
    h += (fbm(x * 0.03, z * 0.03) - 0.5) * 1.2;
    h += ss(250, 540, d) * (70 + fbm(x * 0.005, z * 0.005 + 3) * 170);
    return h;
  };
  // countryside
  return (x, z) => {
    const d = Math.hypot(x, z);
    let h = 2 + (fbm(x * 0.006 + 7, z * 0.006) - 0.5) * 26 * ss(70, 220, d);
    h += (fbm(x * 0.02, z * 0.02) - 0.5) * 3;
    const rx = -150 + Math.sin(z * 0.011) * 40; // the river
    h = lerp(h, -2.5, 1 - ss(9, 22, Math.abs(x - rx)));
    h += ss(330, 600, d) * (40 + fbm(x * 0.006, z * 0.006 + 1) * 60);
    return h;
  };
}

// ------------------------------------------------------------------ chimney tops
// an open chimney top: a brick rim around a sooty dark hole, snow on the rim.
// m is a matrix at the middle of the shaft's top face; s is the shaft's width.
export function chimneyTop(g, m, s, rim = '#6a3a30', snow = '#eef2ff') {
  const at = (x, y, z) => m.clone().multiply(T(x, y, z));
  const o = s * 1.22, i = s * 0.62, t = (o - i) / 2, rh = s * 0.28;
  g.box(i + 0.02, 0.5, i + 0.02, '#0b0705', at(0, -0.21, 0)); // the dark inside
  for (const sd of [-1, 1]) {
    g.box(o, rh, t, rim, at(0, rh / 2 - 0.05, sd * (i + t) / 2));
    g.box(t, rh, i, rim, at(sd * (i + t) / 2, rh / 2 - 0.05, 0));
    g.box(o - 0.04, 0.1, t * 0.8, snow, at(0, rh, sd * (i + t) / 2));
    g.box(t * 0.8, 0.1, i, snow, at(sd * (i + t) / 2, rh, 0));
  }
}

// ------------------------------------------------------------------ house builder
// writes one house into the shared static geometry; windows go to a glow builder
export function buildHouse(g, glowG, darkG, pool, p) {
  const r = rng(p.seed || 1);
  const { x, y, z, ry = 0 } = p;
  const w = p.w, d = p.d, fh = 2.9, H = fh * (p.floors || 1);
  const M = (lx, ly, lz, rx = 0, rry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => T(x, y, z, 0, ry, 0).multiply(T(lx, ly, lz, rx, rry, rz, sx, sy, sz));
  g.box(w + 0.3, 0.8, d + 0.3, p.base || '#4a4a62', M(0, -0.3, 0));
  g.box(w, H, d, p.wall, M(0, H / 2, 0));
  // corner trim
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(0.22, H, 0.22, p.trim || '#f2eee4', M(sx * w / 2, H / 2, sz * d / 2));
  const rh = p.style === 'flat' ? 0.4 : p.style === 'steep' ? w * 0.75 : p.style === 'hip' ? w * 0.38 : w * 0.48;
  if (p.style === 'hip') { g.hip(w, rh, d, p.roof, M(0, H, 0), 0.35); g.hip(w * 0.96, rh * 0.98, d * 0.96, '#e4eaff', M(0, H + 0.2, 0), 0.38); }
  else if (p.style === 'flat') { g.box(w + 0.5, 0.4, d + 0.5, p.roof, M(0, H + 0.2, 0)); g.box(w + 0.3, 0.25, d + 0.3, '#eef2ff', M(0, H + 0.5, 0)); }
  else { // gable along x, so the ridge runs left-right
    g.prism(w, rh, d, p.roof, M(0, H, 0), 0.4);
    g.prism(w - 0.1, rh, d, '#e4eaff', M(0, H + 0.2, 0), 0.36);
  }
  const ridge = H + rh;
  // chimney
  const cx = p.chim ? p.chim[0] : w * 0.28 * (r() < 0.5 ? -1 : 1), cz = p.chim ? p.chim[1] : -d * 0.12;
  const ch = ridge + 1.3;
  if (!p.noChimney) {
    g.box(0.9, ch - H + 0.2, 0.9, p.brick || '#9a4a3a', M(cx, H + (ch - H) / 2 - 0.1, cz));
    chimneyTop(g, M(cx, ch + 0.1, cz), 0.9);
  }
  // windows: a grid on the front and back, lit or dark
  const winC = ['#ffb04a', '#ffc070', '#ffa040', '#ff8a5a', '#ffd890'];
  const lit = p.lit ?? 0.6;
  const cols = Math.max(1, Math.floor((w - 1) / 2.4));
  for (let f = 0; f < (p.floors || 1); f++) for (let i = 0; i < cols; i++) for (const side of [1, -1]) {
    const wx = -w / 2 + (i + 0.5) * (w / cols), wy = f * fh + 1.6;
    if (f === 0 && side === 1 && Math.abs(wx) < 0.9 && cols % 2 === 1) continue; // the door
    const on = r() < lit;
    const tgt = p.winTarget || (on ? glowG : darkG);
    tgt.quad(1.0, 1.25, on ? r.pick(winC) : '#1a2050', M(wx, wy, side * (d / 2 + 0.04), 0, side > 0 ? 0 : Math.PI, 0));
    g.box(1.25, 0.14, 0.2, p.trim || '#f2eee4', M(wx, wy - 0.7, side * (d / 2 + 0.06)));
    g.box(1.2, 0.08, 0.22, '#eef2ff', M(wx, wy - 0.6, side * (d / 2 + 0.08)));
    if (on && side === 1 && pool) pool.push([...localToWorld(x, z, ry, wx, d / 2 + 1.6), y + 0.15, 2.2, 0xffa850]);
  }
  // side windows
  for (let f = 0; f < (p.floors || 1); f++) for (const side of [1, -1]) {
    const on = r() < lit * 0.8; const tgt = p.winTarget || (on ? glowG : darkG);
    tgt.quad(0.9, 1.1, on ? r.pick(winC) : '#1a2050', M(side * (w / 2 + 0.04), f * fh + 1.6, 0, 0, side * Math.PI / 2, 0));
  }
  // door with a wreath
  if (cols % 2 === 1 || cols === 1 || true) {
    const dx = cols % 2 === 1 ? 0 : -w / 2 + w / cols;
    g.box(1.1, 2.0, 0.1, p.door || r.pick(['#8e1422', '#1a5a32', '#2a3a7a', '#5a3218']), M(dx, 1.0, d / 2 + 0.05));
    g.box(1.4, 0.2, 0.25, p.trim || '#f2eee4', M(dx, 2.1, d / 2 + 0.1));
    g.torus(0.28, 0.09, 4, 8, '#1f7a3e', M(dx, 1.35, d / 2 + 0.13));
    g.box(0.18, 0.12, 0.05, '#d42636', M(dx, 1.08, d / 2 + 0.17));
    p.doorPos = localToWorld(x, z, ry, dx, d / 2 + 0.8); p.doorX = dx;
  }
  // string lights along the front eave
  if (p.lights && glowG) {
    const cols2 = ['#ff4040', '#ffd040', '#40a0ff', '#40ff80', '#ff70d0'];
    const n = Math.floor(w / 0.6);
    for (let i = 0; i <= n; i++) { const lx = -w / 2 - 0.3 + i * ((w + 0.6) / n); glowG.ball(0.12, 0, cols2[i % 5], M(lx, H - 0.05 - Math.sin((i / n) * Math.PI * 4) * 0.12, d / 2 + 0.45)); }
  }
  const world = (lx, ly, lz) => { const [wx, wz] = localToWorld(x, z, ry, lx, lz); return new THREE.Vector3(wx, y + ly, wz); };
  return {
    ridge: y + ridge, eave: y + H, chimney: world(cx, ch + 0.3, cz), chimLocal: [cx, cz], center: new THREE.Vector3(x, y, z), noChimney: !!p.noChimney,
    win: world(-w / 2 + (Math.floor(cols / 2) + 0.5) * (w / cols), ((p.floors || 1) - 1) * fh + 1.6, d / 2 + 0.12),
    door: world(p.doorX || 0, 1.0, d / 2 + 0.16), doorOut: world(p.doorX || 0, 0, d / 2 + 1.4), eaveFront: world(p.doorX || 0, H + 0.2, d / 2 + 0.3),
    roofTop: world(cx < 0 ? w * 0.18 : -w * 0.18, ridge, 0), front: world(0, 0, d / 2 + 4),
    box: aabb(x, z, ry, w + 0.8, d + 0.8, y - 1, y + ridge + 0.4), chimBox: aabb(...localToWorld(x, z, ry, cx, cz), ry, 1.2, 1.2, y, y + ch + 0.5),
  };
}
function hash01(n) { n = (n ^ 61) ^ (n >>> 16); n = Math.imul(n, 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; }
function localToWorld(x, z, ry, lx, lz) { const c = Math.cos(ry), s = Math.sin(ry); return [x + lx * c + lz * s, z - lx * s + lz * c]; }
function aabb(x, z, ry, w, d, y0, y1) {
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
  const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
  return { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, y0, y1 };
}

// ------------------------------------------------------------------ the town
export function buildTown(def, scene) {
  const style = def.style, R = rng(def.seed), H = heightFn(style);
  const town = { def, H, boxes: [], cyls: [], perches: [], canes: [], houses: [], pools: [], smoke: [], spots: [], chimneys: [], chimIds: [], landmarks: {}, anim: [], group: new THREE.Group() };
  scene.add(town.group);
  const g = new Geo(def.seed, 0.07), glow = new Geo(def.seed + 1, 0), dark = new Geo(def.seed + 2, 0), add = new Geo(def.seed + 3, 0);
  const pal = def.palette;

  // ---- ground
  const size = 1500, seg = 96;
  const pg = new THREE.PlaneGeometry(size, size, seg, seg); pg.rotateX(-Math.PI / 2);
  const pos = pg.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, H(pos.getX(i), pos.getZ(i)));
  const ng = pg.toNonIndexed(); pg.dispose();
  const gp = ng.attributes.position, gcol = new Float32Array(gp.count * 3), cc = new THREE.Color();
  for (let i = 0; i < gp.count; i += 3) {
    const y = (gp.getY(i) + gp.getY(i + 1) + gp.getY(i + 2)) / 3, xx = gp.getX(i), zz = gp.getZ(i);
    const ny = triNormalY(gp, i);
    let col = pal.snow;
    if (y < 0.4 && style !== 'mountain' && style !== 'pole') col = style === 'coast' ? pal.sand : pal.bank;
    if (ny < 0.72) col = pal.rock; // cliffs and steep slopes show rock
    else if (ny < 0.86 && y > 30) col = pal.snowShade;
    cc.set(col).multiplyScalar(0.94 + Math.random() * 0.1);
    for (let k = 0; k < 3; k++) gcol.set([cc.r, cc.g, cc.b], (i + k) * 3);
  }
  ng.setAttribute('color', new THREE.BufferAttribute(gcol, 3)); ng.computeVertexNormals();
  const ground = new THREE.Mesh(ng, MAT.vc); ground.receiveShadow = true; town.group.add(ground);

  // ---- water / ice
  if (style === 'coast') {
    const water = makeWater(def.sky.moonDir); water.position.y = 0; town.group.add(water); town.anim.push(t => { water.material.uniforms.time.value = t; });
    town.water = water;
  } else if (style === 'mountain') {
    const ice = new THREE.Mesh(new THREE.CircleGeometry(72, 40), new THREE.MeshLambertMaterial({ color: '#9ab8ff', emissive: '#1a2a5a' }));
    ice.rotation.x = -Math.PI / 2; ice.position.set(130, 0.15, 50); ice.receiveShadow = true; town.group.add(ice);
  } else if (style === 'country') {
    const rg = new THREE.PlaneGeometry(36, 1500, 1, 120); rg.rotateX(-Math.PI / 2);
    const rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const zz = rp.getZ(i); rp.setX(i, rp.getX(i) + -150 + Math.sin(zz * 0.011) * 40); }
    rg.computeVertexNormals();
    const river = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ color: '#4a6ab8', emissive: '#101a40' })); river.position.y = -0.6; town.group.add(river);
  }

  // ---- streets (dark paths on the snow) and the reserved spots
  const reserved = [];
  const reserve = (x, z, r) => reserved.push([x, z, r]);
  const free = (x, z, r) => reserved.every(([a, b, rr]) => Math.hypot(x - a, z - b) > r + rr);
  (def.reserve || []).forEach(([x, z, r]) => reserve(x, z, r));
  const streets = def.streets || [];
  for (const s of streets) {
    const [x0, z0, x1, z1, wd = 9] = s, len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 12);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, ax = lerp(x0, x1, t0), az = lerp(z0, z1, t0), bx = lerp(x0, x1, t1), bz = lerp(z0, z1, t1);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, ang = Math.atan2(bx - ax, bz - az);
      g.box(wd, 0.3, len / n + 0.6, pal.street, T(mx, H(mx, mz) + 0.05, mz, 0, ang, 0));
    }
  }

  // ---- delivery houses (the five on Santa's list)
  def.houses.forEach((hd, i) => {
    const [x, z] = hd.at, y = H(x, z) + 0.2;
    reserve(x, z, 16);
    const wg = new Geo(900 + i, 0);
    const info = buildHouse(g, glow, dark, town.pools, { ...hd.look, x, y, z, ry: hd.ry || 0, seed: 500 + i, lights: true, lit: 1, winTarget: wg, noChimney: !!hd.magic });
    const wm = wg.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: new THREE.Color(2.4, 2.4, 2.4) }), false);
    town.group.add(wm);
    town.houses.push({ ...hd, ...info, idx: i, windows: wm });
    town.boxes.push(info.box);
    if (!hd.magic) { town.perches.push(info.chimney.clone().add(new THREE.Vector3(0, 0.6, 0))); town.smoke.push(info.chimney); }
    for (const pz of [-1, 1]) town.pools.push([info.front.x + pz * 2, info.front.z, y + 0.15, 4, 0xffb060]);
  });

  // ---- landmarks
  const L = town.landmarks;
  (def.landmarks || []).forEach(lm => {
    const [x, z] = lm.at, y = H(x, z);
    reserve(x, z, lm.r || 20);
    LANDMARK[lm.type] && LANDMARK[lm.type](town, g, glow, add, x, y, z, lm, R);
  });

  // ---- ordinary houses along the streets
  let hn = 0;
  for (const s of streets) {
    const [x0, z0, x1, z1, wd = 9] = s, len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0);
    const nx = Math.cos(ang), nz = -Math.sin(ang); // perpendicular
    for (let t = 8; t < len - 8; t += R.range(13, 19)) {
      for (const side of [-1, 1]) {
        if (R() < (def.gaps || 0.15)) continue;
        const w = R.range(7, 11), d = R.range(7, 9.5);
        const off = wd / 2 + d / 2 + R.range(3, 6);
        const x = lerp(x0, x1, t / len) + nx * off * side, z = lerp(z0, z1, t / len) + nz * off * side;
        if (!free(x, z, Math.max(w, d) * 0.62) || Math.hypot(x, z) > (def.radius || 260)) continue;
        const y = H(x, z) + 0.2;
        if (y < 0.6 && style === 'coast') continue;
        reserve(x, z, Math.max(w, d) * 0.62);
        // about two houses in five have no chimney (Santa has a magic key for those). Decided from the
        // house's number, not the town's dice, so every town keeps its layout, and each chimney keeps
        // its number (chimIds) so the story's saved list of filled chimneys still matches.
        const id = hn, noChim = hash01(def.seed * 131 + id * 977) < 0.4;
        const info = buildHouse(g, glow, dark, town.pools, {
          x, y, z, ry: ang + (side > 0 ? -Math.PI / 2 : Math.PI / 2), w, d, floors: R() < 0.35 ? 2 : 1,
          wall: R.pick(pal.walls), roof: R.pick(pal.roofs), style: R.pick(pal.roofStyles), seed: 1000 + hn++, lights: R() < 0.4, lit: R.range(0.3, 0.85), noChimney: noChim,
        });
        town.boxes.push(info.box);
        const perch = R() < 0.5, smoke = R() < 0.35;
        if (!noChim) {
          town.chimneys.push(info.chimney.clone()); town.chimIds.push(id);
          if (perch) town.perches.push(info.chimney.clone().add(new THREE.Vector3(0, 0.6, 0)));
          if (smoke) town.smoke.push(info.chimney);
        }
        town.spots.push(info.roofTop);
      }
    }
    // street lamps
    for (let t = 10; t < len; t += 34) for (const side of [-1, 1]) {
      const x = lerp(x0, x1, t / len) + nx * (wd / 2 + 1.2) * side, z = lerp(z0, z1, t / len) + nz * (wd / 2 + 1.2) * side;
      if (!free(x, z, 1)) continue;
      lamp(town, g, glow, x, H(x, z), z);
    }
  }

  // ---- trees: pine forests beyond the town and a few in yards
  const treeG = new Geo(def.seed + 7, 0.09);
  const nTrees = def.trees || 700;
  for (let i = 0; i < nTrees * 3 && town.treeCount !== nTrees; i++) {
    const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * (def.forestR || 520);
    const x = Math.cos(a) * rr + (def.forestShift ? def.forestShift[0] : 0), z = Math.sin(a) * rr + (def.forestShift ? def.forestShift[1] : 0);
    const y = H(x, z);
    if (y < 0.5 || !free(x, z, 3) || y > (def.treeLine || 150)) continue;
    if (def.treeMask && !def.treeMask(x, z)) continue;
    const s = R.range(0.8, 1.6) * (rr > 260 ? 1.4 : 1);
    pine(treeG, x, y, z, s, R, pal);
    if (rr < 300) town.cyls.push({ x, z, r: 2 * s, y1: y + 9 * s });
    town.treeCount = (town.treeCount || 0) + 1;
  }
  const trees = treeG.mesh(); trees.castShadow = true; town.group.add(trees);

  // ---- finish the static meshes
  const stat = g.mesh(); stat.castShadow = true; town.group.add(stat);
  if (!glow.empty) { const gm = glow.mesh(MAT.glow, false); town.group.add(gm); }
  if (!dark.empty) { const dm = dark.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#0a0e30' }), false); town.group.add(dm); }
  if (!add.empty) { const am = add.mesh(MAT.add, false); town.group.add(am); }

  // ---- pools of warm light on the snow (cheap fake lights)
  const pl = town.pools;
  if (pl.length) {
    const qg = new THREE.PlaneGeometry(1, 1); qg.rotateX(-Math.PI / 2);
    const im = new THREE.InstancedMesh(qg, new THREE.MeshBasicMaterial({ map: haloTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: 0xffffff }), pl.length);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    pl.forEach(([x, z, y, s, c], i) => { m4.compose(new THREE.Vector3(x, Math.max(y, H(x, z) + 0.2), z), new THREE.Quaternion(), new THREE.Vector3(s * 3.2, 1, s * 3.2)); im.setMatrixAt(i, m4); im.setColorAt(i, col.set(c).multiplyScalar(0.55)); });
    im.renderOrder = 2; town.group.add(im);
  }

  // ---- chimney smoke
  town.puffs = new Puffs(scene, 260, false);
  town.smokeT = 0;
  // ---- candy canes in the sky
  buildCanes(town, def, R);
  // ---- moving things
  town.update = (t, dt, cam) => {
    town.anim.forEach(f => f(t, dt));
    town.smokeT += dt;
    if (town.smokeT > 0.12) {
      town.smokeT = 0;
      for (let k = 0; k < 3; k++) {
        const c = town.smoke[Math.floor(Math.random() * town.smoke.length)]; if (!c) break;
        if (cam && c.distanceTo(cam.position) > 220) continue;
        town.puffs.emit(c.x + (Math.random() - 0.5) * 0.4, c.y + 0.3, c.z + (Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 0.5, 1.2 + Math.random() * 0.6, 0.3, 0.9, 5, '#8a8ab8', 1.2, -0.05);
      }
    }
    town.puffs.update(dt);
    if (town.caneMesh) updateCanes(town, t, dt);
  };
  town.dispose = () => {
    scene.remove(town.group); scene.remove(town.puffs.pts);
    town.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  };
  return town;
}
function triNormalY(p, i) {
  const ax = p.getX(i), ay = p.getY(i), az = p.getZ(i), bx = p.getX(i + 1) - ax, by = p.getY(i + 1) - ay, bz = p.getZ(i + 1) - az, cx = p.getX(i + 2) - ax, cy = p.getY(i + 2) - ay, cz = p.getZ(i + 2) - az;
  const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
  return Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
}
function pine(g, x, y, z, s, R, pal) {
  g.cyl(0.25 * s, 0.35 * s, 1.4 * s, 5, '#4a2e1e', T(x, y + 0.7 * s, z));
  const greens = pal.pines || ['#1f5a3e', '#235f44', '#1a4e38'];
  const gc = R.pick(greens), rot = R() * 3;
  g.cone(2.4 * s, 3.6 * s, 7, gc, T(x, y + 2.8 * s, z, 0, rot, 0));
  g.cone(1.9 * s, 3.0 * s, 7, gc, T(x, y + 4.6 * s, z, 0, rot + 0.4, 0));
  g.cone(1.3 * s, 2.6 * s, 7, gc, T(x, y + 6.3 * s, z, 0, rot + 0.8, 0));
  // snow on the tiers
  g.cone(1.35 * s, 0.9 * s, 7, '#e8eeff', T(x, y + 4.0 * s, z, 0, rot, 0));
  g.cone(0.9 * s, 0.8 * s, 7, '#e8eeff', T(x, y + 5.85 * s, z, 0, rot + 0.4, 0));
  g.cone(0.5 * s, 0.9 * s, 7, '#eef2ff', T(x, y + 7.3 * s, z, 0, rot + 0.8, 0));
}
function lamp(town, g, glow, x, y, z) {
  g.cyl(0.12, 0.16, 4.2, 6, '#1c1e30', T(x, y + 2.1, z));
  g.box(0.6, 0.1, 0.6, '#1c1e30', T(x, y + 4.25, z));
  glow.box(0.42, 0.55, 0.42, '#ffd08a', T(x, y + 4.6, z));
  g.cone(0.45, 0.35, 4, '#1c1e30', T(x, y + 5.05, z, 0, Math.PI / 4, 0));
  g.box(0.3, 0.12, 0.3, '#eef2ff', T(x, y + 5.25, z));
  town.pools.push([x, z, y + 0.15, 3.2, 0xffc070]);
  town.perches.push(new THREE.Vector3(x, y + 5.5, z));
  town.cyls.push({ x, z, r: 0.6, y1: y + 5.3 });
}

// ------------------------------------------------------------------ landmarks
const LANDMARK = {
  square(town, g, glow, add, x, y, z, lm) {
    // cobbled square, the big town tree (bare until it's decorated), fountain, benches
    g.cyl(24, 24, 0.4, 20, '#5a5470', T(x, y + 0.1, z));
    g.cyl(22, 22, 0.42, 20, '#e8eeff', T(x, y + 0.12, z));
    const tree = makeTree(18, { bare: true, pot: false, seed: 77 });
    tree.position.set(x, y + 0.3, z); tree.traverse(o => { if (o.isMesh) o.castShadow = true; }); town.group.add(tree);
    town.landmarks.tree = { pos: new THREE.Vector3(x, y, z), obj: tree, top: new THREE.Vector3(x, y + 18.5, z), h: 18 };
    town.cyls.push({ x, z, r: 7, y1: y + 18 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; const bx = x + Math.cos(a) * 16, bz = z + Math.sin(a) * 16; g.box(3, 0.5, 0.9, '#5a3a24', T(bx, y + 0.6, bz, 0, -a + Math.PI / 2, 0)); g.box(3, 0.15, 1.0, '#eef2ff', T(bx, y + 0.95, bz, 0, -a + Math.PI / 2, 0)); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; lamp(town, g, glow, x + Math.cos(a) * 22, y, z + Math.sin(a) * 22); }
  },
  clocktower(town, g, glow, add, x, y, z, lm) {
    const h = lm.h || 34;
    g.box(7, h, 7, '#c8b89a', T(x, y + h / 2, z));
    g.box(7.6, 1, 7.6, '#a89878', T(x, y + h * 0.55, z));
    g.box(7.8, 6, 7.8, '#b8a888', T(x, y + h + 3, z));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const fx = x + Math.sin(a) * 3.95, fz = z + Math.cos(a) * 3.95; glow.cyl(2.2, 2.2, 0.2, 16, '#fff2c8', T(fx, y + h + 3, fz, Math.PI / 2, a, 0)); g.box(0.25, 1.6, 0.1, '#1a1a1a', T(fx + Math.cos(a) * 0.0, y + h + 3.6, fz, 0, a, 0)); g.box(1.1, 0.25, 0.1, '#1a1a1a', T(fx, y + h + 3.0, fz, 0, a, 0.3)); }
    g.hip(9, 8, 9, '#3a5a8a', T(x, y + h + 6, z)); g.hip(8.4, 7.6, 8.4, '#eef2ff', T(x, y + h + 6.25, z));
    g.cyl(0.15, 0.15, 3, 4, '#c8a040', T(x, y + h + 15, z));
    town.cyls.push({ x, z, r: 6, y1: y + h + 14 });
    town.landmarks.clock = new THREE.Vector3(x, y + h + 3, z);
    town.perches.push(new THREE.Vector3(x, y + h + 14.5, z));
  },
  lighthouse(town, g, glow, add, x, y, z, lm) {
    const h = 30;
    for (let i = 0; i < 6; i++) g.cyl(4.2 - i * 0.35, 4.4 - i * 0.35, h / 6, 12, i % 2 ? '#d42636' : '#f4f1ea', T(x, y + h / 12 + i * h / 6, z));
    g.cyl(3.4, 3.4, 0.6, 12, '#1c1e30', T(x, y + h + 0.3, z));
    glow.cyl(2.2, 2.2, 3, 10, '#fff2b0', T(x, y + h + 2.1, z));
    g.cone(2.8, 2.6, 10, '#1c1e30', T(x, y + h + 4.9, z));
    g.box(10, 4, 8, '#f4f1ea', T(x - 9, y + 2, z + 3)); g.prism(10, 3, 8, '#3a4a7a', T(x - 9, y + 4, z + 3), 0.3); glow.quad(1.1, 1.3, '#ffb04a', T(x - 9, y + 2, z + 7.05));
    town.cyls.push({ x, z, r: 5, y1: y + h + 6 }, { x: x - 9, z: z + 3, r: 7, y1: y + 8 });
    // the turning beam
    const beam = new THREE.Group(); beam.position.set(x, y + h + 2.1, z);
    const bm = beamMaterial('#fff0c0', 0.32, false);
    for (const s of [1, -1]) { const cg = new THREE.ConeGeometry(16, 170, 20, 1, true); cg.translate(0, -85, 0); cg.rotateZ(s * Math.PI / 2); const c = new THREE.Mesh(cg, bm); c.renderOrder = 4; beam.add(c); }
    town.group.add(beam);
    town.anim.push(t => { beam.rotation.y = t * 0.6; });
    town.landmarks.lighthouse = new THREE.Vector3(x, y + h, z);
    town.perches.push(new THREE.Vector3(x, y + h + 6.6, z));
  },
  harbor(town, g, glow, add, x, y, z, lm, R) {
    for (let i = 0; i < 3; i++) {
      const dx = x - 50 + i * 45; g.box(5, 1, 46, '#6a4a32', T(dx, 0.9, z + 18));
      for (let k = 0; k < 6; k++) { g.cyl(0.35, 0.35, 4, 5, '#4a3222', T(dx - 2.6, -0.5, z + k * 8)); g.cyl(0.35, 0.35, 4, 5, '#4a3222', T(dx + 2.6, -0.5, z + k * 8)); }
      for (let k = 0; k < 3; k++) lamp(town, g, glow, dx + 2.4, 1.4, z + 6 + k * 16);
    }
    // boats that bob on the water
    for (let i = 0; i < 5; i++) {
      const bg = new Geo(300 + i, 0.05);
      const col = R.pick(['#d42636', '#3a6ad8', '#f4f1ea', '#2f9a4e', '#f2b838']);
      bg.box(3, 1.2, 8, col, T(0, 0.6, 0)); bg.box(3.2, 0.2, 8.2, '#f4f1ea', T(0, 1.25, 0)); bg.cone(1.5, 2.5, 4, col, T(0, 0.6, 5.2, Math.PI / 2, Math.PI / 4, 0, 1, 1, 0.5));
      bg.box(2, 1.5, 2.5, '#f4f1ea', T(0, 2, -1)); bg.cyl(0.12, 0.12, 9, 4, '#5a3a24', T(0, 5, 1.5));
      const lt = new Geo(400 + i, 0); lt.box(0.5, 0.5, 0.1, '#ffb04a', T(0, 2.2, 0.27)); for (let k = 0; k < 6; k++) lt.ball(0.12, 0, ['#ff4040', '#ffd040', '#40a0ff'][k % 3], T(0, 9.3 - k * 1.2, 1.5 + k * 0.8));
      const boat = new THREE.Group(); boat.add(bg.mesh()); boat.add(lt.mesh(MAT.glow, false));
      const bx = x - 70 + i * 32 + R.range(-4, 4), bz = z + 12 + (i % 2) * 22; boat.position.set(bx, 0, bz); boat.rotation.y = R.range(-0.3, 0.3);
      town.group.add(boat); const ph = R() * 6;
      town.anim.push(t => { boat.position.y = Math.sin(t * 0.9 + ph) * 0.25 - 0.2; boat.rotation.z = Math.sin(t * 0.7 + ph) * 0.05; boat.rotation.x = Math.sin(t * 0.6 + ph * 2) * 0.03; });
    }
  },
  rocks(town, g, glow, add, x, y, z, lm) { // seal rocks out in the bay
    for (let i = 0; i < 3; i++) g.ball(6 - i, 1, '#4a4a5a', T(x + i * 7 - 6, -1.5, z + (i % 2) * 5, 0, i, 0, 1.4, 0.7, 1.1));
    g.ball(4.5, 1, '#e8eeff', T(x, 1.2, z + 2, 0, 0, 0, 1.5, 0.3, 1.1));
    town.landmarks.rocks = new THREE.Vector3(x, 2.2, z + 2);
    town.cyls.push({ x, z, r: 10, y1: 4 });
  },
  windmill(town, g, glow, add, x, y, z, lm, R) {
    g.cyl(2.2, 3.4, 12, 8, '#e8dcc0', T(x, y + 6, z)); g.cone(3, 4, 8, '#7a3a2a', T(x, y + 14, z)); g.cone(2.6, 3.6, 8, '#eef2ff', T(x, y + 14.4, z));
    glow.quad(0.8, 1.1, '#ffb04a', T(x, y + 7, z + 2.6));
    const sails = new THREE.Group(); sails.position.set(x, y + 11.5, z + 3.2);
    const sg = new Geo(600, 0.03); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; sg.box(0.3, 8, 0.15, '#5a3a24', T(Math.sin(a) * 4, Math.cos(a) * 4, 0, 0, 0, -a)); sg.box(1.6, 6.5, 0.08, '#efe6d6', T(Math.sin(a) * 4.4 + Math.cos(a) * 0.9, Math.cos(a) * 4.4 - Math.sin(a) * 0.9, 0.05, 0, 0, -a)); }
    sails.add(sg.mesh()); sails.rotation.y = lm.ry || 0; town.group.add(sails);
    const sp = 0.4 + R() * 0.3; town.anim.push(t => { sails.rotation.z = t * sp; });
    town.cyls.push({ x, z, r: 4.5, y1: y + 17 });
    town.perches.push(new THREE.Vector3(x, y + 16.2, z));
  },
  church(town, g, glow, add, x, y, z, lm) {
    g.box(12, 9, 22, '#d8d0c0', T(x, y + 4.5, z)); g.prism(22, 6, 12, '#4a3a6a', T(x, y + 9, z, 0, Math.PI / 2, 0), 0.4); g.prism(21, 5.9, 11.8, '#eef2ff', T(x, y + 9.15, z, 0, Math.PI / 2, 0), 0.38);
    g.box(6, 20, 6, '#d8d0c0', T(x, y + 10, z + 12)); g.cone(4.4, 12, 4, '#4a3a6a', T(x, y + 26, z + 12, 0, Math.PI / 4, 0)); g.cone(3.8, 10, 4, '#eef2ff', T(x, y + 26.3, z + 12, 0, Math.PI / 4, 0));
    for (let i = 0; i < 4; i++) { glow.quad(1.4, 3, ['#ff6a5a', '#6ab0ff', '#ffd04a', '#8aff8a'][i], T(x + 6.05, y + 4.5, z - 7 + i * 4.5, 0, Math.PI / 2, 0)); glow.quad(1.4, 3, ['#6ab0ff', '#ffd04a', '#ff6a5a', '#8aff8a'][i], T(x - 6.05, y + 4.5, z - 7 + i * 4.5, 0, -Math.PI / 2, 0)); }
    glow.cyl(1.6, 1.6, 0.2, 12, '#ffd08a', T(x, y + 15, z + 15.1, Math.PI / 2, 0, 0));
    town.boxes.push({ x0: x - 7, x1: x + 7, z0: z - 12, z1: z + 15, y0: y, y1: y + 16 }); town.cyls.push({ x, z: z + 12, r: 5, y1: y + 32 });
    town.landmarks.church = new THREE.Vector3(x, y + 20, z + 12);
    town.perches.push(new THREE.Vector3(x, y + 32.5, z + 12));
  },
  lodge(town, g, glow, add, x, y, z, lm, R) {
    buildHouse(g, glow, glow, town.pools, { x, y, z, ry: lm.ry || 0, w: 24, d: 14, floors: 2, wall: '#7a4a2a', roof: '#3a2a2a', style: 'steep', seed: 77, lights: true, lit: 0.95, trim: '#e8dcc0' });
    town.boxes.push({ x0: x - 14, x1: x + 14, z0: z - 9, z1: z + 9, y0: y, y1: y + 26 });
  },
  skilift(town, g, glow, add, x, y, z, lm) {
    const H = town.H, z1 = lm.to || -420, n = 7, pts = [];
    for (let i = 0; i <= n; i++) { const zz = lerp(z, z1, i / n), yy = H(x, zz); g.cyl(0.4, 0.5, 12, 6, '#3a3a4a', T(x, yy + 6, zz)); g.box(6, 0.4, 0.4, '#3a3a4a', T(x, yy + 12, zz)); pts.push(new THREE.Vector3(x, yy + 11.8, zz)); }
    const chairs = [];
    const cg = new Geo(700, 0.03); cg.box(2.4, 0.2, 1, '#d42636', T(0, -2.4, 0)); cg.box(2.4, 1, 0.15, '#d42636', T(0, -1.9, -0.5)); cg.cyl(0.05, 0.05, 2.2, 4, '#222', T(0, -1.1, 0));
    const cgeo = cg.geometry();
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(cgeo, MAT.vc); m.castShadow = true; town.group.add(m); chairs.push({ m, u: i / 14, side: i % 2 ? 2.6 : -2.6 }); }
    town.anim.push((t, dt) => chairs.forEach(c => { c.u = (c.u + dt * 0.012) % 1; const f = c.u * n, i = Math.min(n - 1, Math.floor(f)), k = f - i; const p = pts[i].clone().lerp(pts[i + 1], k); c.m.position.set(p.x + c.side, p.y, p.z); }));
    for (let i = 0; i <= n; i++) town.cyls.push({ x, z: pts[i].z, r: 3.5, y1: pts[i].y + 0.5 });
  },
  kennel(town, g, glow, add, x, y, z) {
    for (let i = 0; i < 4; i++) { const kx = x - 9 + i * 6; g.box(3.4, 2.4, 3.4, '#8a5a3a', T(kx, y + 1.2, z)); g.prism(3.4, 1.4, 3.4, '#d42636', T(kx, y + 2.4, z, 0, Math.PI / 2, 0), 0.25); g.box(1.2, 1.3, 0.1, '#1a1010', T(kx, y + 0.7, z + 1.72)); }
    g.box(28, 1.1, 0.2, '#6a4a32', T(x, y + 0.6, z + 6)); for (let i = 0; i < 8; i++) g.box(0.3, 1.4, 0.3, '#6a4a32', T(x - 13 + i * 3.7, y + 0.7, z + 6));
    town.landmarks.kennel = new THREE.Vector3(x, y + 1, z + 3);
  },
  barn(town, g, glow, add, x, y, z, lm) {
    const ry = lm.ry || 0, M = (lx, ly, lz, a = 0, b = 0, c = 0, sx = 1, sy = 1, sz = 1) => T(x, y, z, 0, ry, 0).multiply(T(lx, ly, lz, a, b, c, sx, sy, sz));
    g.box(16, 9, 22, '#a8282a', M(0, 4.5, 0)); g.box(16.4, 0.4, 22.4, '#f4f1ea', M(0, 9, 0));
    g.prism(22, 5, 16, '#4a3a3a', M(0, 9, 0, 0, Math.PI / 2, 0), 0.6); g.prism(20.5, 4.9, 15.8, '#eef2ff', M(0, 9.15, 0, 0, Math.PI / 2, 0), 0.55);
    g.box(6, 6, 0.3, '#f4f1ea', M(0, 3, 11.05)); g.box(5.4, 5.4, 0.32, '#8a1a1c', M(0, 3, 11.08)); g.box(7, 0.4, 0.34, '#f4f1ea', M(0, 3, 11.1, 0, 0, 0.75)); g.box(7, 0.4, 0.34, '#f4f1ea', M(0, 3, 11.1, 0, 0, -0.75));
    glow.quad(3, 2.4, '#ffb04a', M(0, 11.5, 11.05)); // the open hayloft
    g.cyl(3, 3, 14, 10, '#c8c8d0', M(12, 7, -4)); g.sphere(3, 10, 5, '#8a9ab8', M(12, 14, -4, 0, 0, 0, 1, 0.7, 1));
    const [hx, hz] = localToWorld(x, z, ry, 0, 11.6);
    town.landmarks.barn = new THREE.Vector3(hx, y + 11.5, hz);
    town.boxes.push(aabb(x, z, ry, 17, 23, y, y + 14.5)); const [sx, sz] = localToWorld(x, z, ry, 12, -4); town.cyls.push({ x: sx, z: sz, r: 3.8, y1: y + 16.5 });
    town.pools.push([hx, hz, y + 0.2, 4, 0xffb060]);
  },
  orchard(town, g, glow, add, x, y, z, lm, R) {
    for (let i = 0; i < 6; i++) for (let k = 0; k < 5; k++) {
      const tx = x + i * 9 - 22, tz = z + k * 9 - 18, ty = town.H(tx, tz);
      g.cyl(0.3, 0.4, 2.4, 5, '#4a2e1e', T(tx, ty + 1.2, tz)); g.ball(2.4, 1, '#3a5a3a', T(tx, ty + 3.6, tz)); g.ball(2.2, 1, '#eef2ff', T(tx, ty + 4.2, tz, 0, 0, 0, 1, 0.55, 1));
      town.cyls.push({ x: tx, z: tz, r: 2.6, y1: ty + 6 });
    }
  },
  coveredbridge(town, g, glow, add, x, y, z, lm) {
    g.box(8, 4.5, 28, '#a8282a', T(x, 3.2, z, 0, Math.PI / 2, 0)); g.prism(28, 2.6, 8, '#3a2a2a', T(x, 5.45, z), 0.4); g.prism(27, 2.5, 7.8, '#eef2ff', T(x, 5.6, z), 0.35);
    glow.quad(3, 3, '#ffb04a', T(x - 14.05, 2.5, z, 0, -Math.PI / 2, 0)); glow.quad(3, 3, '#ffb04a', T(x + 14.05, 2.5, z, 0, Math.PI / 2, 0));
    town.boxes.push({ x0: x - 14.5, x1: x + 14.5, z0: z - 4.5, z1: z + 4.5, y0: 0, y1: 8.3 });
  },
  burrow(town, g, glow, add, x, y, z, lm) { // the Georgia Buns' house: half home, half burrow, under a big mound
    g.sphere(13, 12, 6, '#5a7a4a', T(x, y - 2, z, 0, 0, 0, 1.4, 0.75, 1));
    g.sphere(12.6, 12, 5, '#eef2ff', T(x, y - 1.2, z, 0, 0, 0, 1.38, 0.72, 0.98));
    g.box(16, 6, 3, '#8a6a4a', T(x, y + 3, z + 10)); g.box(16.6, 0.5, 3.4, '#5a3a24', T(x, y + 6.1, z + 10));
    g.cyl(1.8, 1.8, 0.3, 14, '#2a5a2a', T(x, y + 2, z + 11.6, Math.PI / 2, 0, 0)); g.ball(0.18, 0, '#f2b838', T(x + 1.1, y + 2, z + 11.8));
    for (const s of [-1, 1]) { glow.cyl(1.4, 1.4, 0.15, 12, '#ffb04a', T(x + s * 5, y + 3.6, z + 11.55, Math.PI / 2, 0, 0)); g.torus(1.45, 0.18, 4, 12, '#5a3a24', T(x + s * 5, y + 3.6, z + 11.6)); }
    glow.cyl(1.4, 1.4, 0.15, 12, '#bfe4ff', T(x, y + 7.5, z + 9.8, Math.PI / 2 - 0.4, 0, 0)); // the snowy round window
    g.box(1.6, 3, 1.6, '#7a5a40', T(x + 5, y + 10, z - 2)); chimneyTop(g, T(x + 5, y + 11.5, z - 2), 1.6, '#5a3a24'); // chimney pipe
    // Sunny's tree right outside
    g.cyl(0.9, 1.3, 12, 7, '#5a3a24', T(x - 18, y + 6, z + 10)); g.ball(6, 1, '#eef2ff', T(x - 18, y + 13, z + 10, 0, 0, 0, 1, 0.6, 1)); g.ball(5.5, 1, '#5a4a3a', T(x - 18, y + 11.5, z + 10, 0, 0, 0, 1, 0.6, 1));
    // carrot-light string on the porch
    for (let i = 0; i < 12; i++) glow.cone(0.14, 0.45, 5, '#ff8a20', T(x - 7.5 + i * 1.36, y + 5.6 - Math.sin(i / 11 * Math.PI) * 0.4, z + 11.8, Math.PI));
    town.boxes.push({ x0: x - 19, x1: x + 19, z0: z - 12, z1: z + 13, y0: y - 3, y1: y + 8 });
    town.cyls.push({ x: x - 18, z: z + 10, r: 6, y1: y + 16 });
    town.landmarks.burrow = { chimney: new THREE.Vector3(x + 5, y + 12, z - 2), roofTop: new THREE.Vector3(x - 1, y + 8.2, z - 1), center: new THREE.Vector3(x, y, z), front: new THREE.Vector3(x, y, z + 16) };
    town.smoke.push(new THREE.Vector3(x + 5, y + 11.7, z - 2));
    // Roof Bun lives on the roof, in shades
    const rb = makeBun({ fur: '#8a8a94', shades: true }); rb.scale.setScalar(2.2); rb.position.set(x - 4, y + 7.6, z + 1); rb.rotation.y = 0.4; town.group.add(rb);
    town.anim.push((t, dt) => { rb.userData.t += dt; rb.children[0].children[1].rotation.z = Math.sin(t * 2) * 0.08; });
    town.pools.push([x - 5, z + 14, y + 0.2, 3.5, 0xffb060], [x + 5, z + 14, y + 0.2, 3.5, 0xffb060]);
  },
  pond(town, g, glow, add, x, y, z) { g.cyl(14, 14, 0.2, 18, '#8ab0e8', T(x, y + 0.15, z)); },

  // ---------------------------------------------------------------- the North Pole
  startower(town, g, glow, add, x, y, z) {
    // a candy-striped tower with the Christmas Star on top
    g.cyl(9, 10, 3, 14, '#8a92c8', T(x, y + 1.5, z)); g.cyl(9.2, 9.2, 0.5, 14, '#eef2ff', T(x, y + 3.1, z));
    const n = 10, H = 42;
    for (let i = 0; i < n; i++) { const r0 = 5.4 - i * 0.22, r1 = 5.4 - (i + 1) * 0.22; g.cyl(r1, r0, H / n, 14, i % 2 ? '#f4f1ea' : '#d42636', T(x, y + 3 + (i + 0.5) * H / n, z, 0, i * 0.3, 0)); }
    const top = y + 3 + H;
    g.cyl(4.4, 3.4, 1.2, 14, '#c8a040', T(x, top + 0.6, z)); g.torus(4.4, 0.25, 4, 18, '#f2c040', T(x, top + 1.3, z, Math.PI / 2));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.cyl(0.12, 0.12, 1.2, 4, '#c8a040', T(x + Math.cos(a) * 4.2, top + 1.9, z + Math.sin(a) * 4.2)); glow.ball(0.25, 0, ['#ff4040', '#ffd040', '#40ff80', '#40a0ff'][i % 4], T(x + Math.cos(a) * 4.2, top + 2.6, z + Math.sin(a) * 4.2)); }
    g.cyl(0.5, 0.7, 4, 6, '#c8a040', T(x, top + 3, z));
    for (let i = 0; i < 6; i++) glow.quad(0.9, 1.4, '#ffd890', T(x + Math.sin(i) * 5.25, y + 6 + i * 6, z + Math.cos(i) * 5.25, 0, i, 0));
    const star = makeStar(); star.position.set(x, top + 9.5, z); star.scale.setScalar(4.6); town.group.add(star);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(1.6, 1.3, 0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.scale.setScalar(70); halo.position.copy(star.position); halo.visible = false; town.group.add(halo);
    const light = new THREE.PointLight('#ffd890', 0, 260, 1.2); light.position.copy(star.position); town.group.add(light);
    const S_ = town.landmarks.star = { obj: star, halo, light, pos: star.position.clone(), lit: 0, base: new THREE.Vector3(x, y, z) };
    S_.set = k => { S_.lit = k; star.userData.setLit(k); halo.visible = k > 0.01; halo.material.opacity = k; light.intensity = k * 900; };
    S_.set(0);
    town.anim.push((t) => { star.rotation.y = t * 0.4; if (S_.lit > 0) halo.scale.setScalar(64 + Math.sin(t * 2) * 6 * S_.lit); });
    town.cyls.push({ x, z, r: 6.5, y1: top + 4 }, { x, z, r: 4, y1: top + 13 });
    town.perches.push(new THREE.Vector3(x + 4.2, top + 2, z));
  },
  workshop(town, g, glow, add, x, y, z) {
    // Santa's workshop: a long red hall with a clock tower and big green doors
    const W = 44, D = 20, Hh = 11;
    g.box(W + 1, 1, D + 1, '#5a5a7a', T(x, y + 0.2, z));
    g.box(W, Hh, D, '#b81e2c', T(x, y + Hh / 2, z));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(0.6, Hh, 0.6, '#f4f1ea', T(x + sx * W / 2, y + Hh / 2, z + sz * D / 2));
    g.box(W + 0.6, 0.6, D + 0.6, '#f4f1ea', T(x, y + Hh, z));
    g.prism(W, 8, D, '#1f5a3a', T(x, y + Hh, z), 0.8); g.prism(W - 0.2, 8, D, '#eef2ff', T(x, y + Hh + 0.25, z), 0.75);
    // two rows of warm windows front and back
    for (let i = 0; i < 9; i++) for (const row of [0, 1]) for (const side of [1, -1]) {
      const wx = x - W / 2 + 3 + i * (W - 6) / 8, wy = y + 3 + row * 4.5;
      if (row === 0 && side === 1 && Math.abs(wx - x) < 4) continue;
      glow.quad(1.6, 2.2, ['#ffc070', '#ffb04a', '#ffd890'][(i + row) % 3], T(wx, wy, z + side * (D / 2 + 0.05), 0, side > 0 ? 0 : Math.PI, 0));
      g.box(2, 0.25, 0.3, '#f4f1ea', T(wx, wy - 1.2, z + side * (D / 2 + 0.1)));
    }
    // big doors, candy-cane pillars and a wreath
    g.box(6, 6.5, 0.3, '#1f6a3a', T(x, y + 3.25, z + D / 2 + 0.1)); g.box(0.2, 6.5, 0.35, '#f2c040', T(x, y + 3.25, z + D / 2 + 0.15));
    for (const s of [-1, 1]) for (let k = 0; k < 8; k++) g.cyl(0.45, 0.45, 0.9, 8, k % 2 ? '#f4f1ea' : '#d42636', T(x + s * 4.2, y + 0.45 + k * 0.9, z + D / 2 + 0.8, 0, k * 0.5, 0));
    g.torus(1.4, 0.4, 5, 12, '#1f7a3e', T(x, y + 8.2, z + D / 2 + 0.3)); g.box(0.8, 0.5, 0.2, '#d42636', T(x, y + 7, z + D / 2 + 0.6));
    glow.quad(5.6, 6, '#ffd08a', T(x, y + 3.2, z + D / 2 + 0.02));
    // the clock tower in the middle of the roof
    g.box(7, 9, 7, '#b81e2c', T(x, y + Hh + 8, z)); g.box(7.6, 0.6, 7.6, '#f4f1ea', T(x, y + Hh + 12.6, z));
    glow.cyl(2.2, 2.2, 0.2, 16, '#fff2c8', T(x, y + Hh + 9, z + 3.6, Math.PI / 2, 0, 0)); g.box(0.2, 1.6, 0.1, '#1a1a1a', T(x, y + Hh + 9.5, z + 3.75)); g.box(1.1, 0.2, 0.1, '#1a1a1a', T(x + 0.4, y + Hh + 9, z + 3.75));
    g.hip(8, 6, 8, '#1f5a3a', T(x, y + Hh + 12.9, z)); g.hip(7.6, 5.8, 7.6, '#eef2ff', T(x, y + Hh + 13.1, z));
    g.cyl(0.12, 0.12, 2.5, 4, '#c8a040', T(x, y + Hh + 20, z)); glow.ball(0.5, 0, '#ffd84a', T(x, y + Hh + 21.4, z));
    // chimneys
    for (const cx of [-14, 14]) { g.box(2, 7, 2, '#7a3a30', T(x + cx, y + Hh + 5, z - 3)); chimneyTop(g, T(x + cx, y + Hh + 8.5, z - 3), 2); town.smoke.push(new THREE.Vector3(x + cx, y + Hh + 8.8, z - 3)); }
    // string lights along the eaves
    for (let i = 0; i <= 44; i++) glow.ball(0.22, 0, ['#ff4040', '#ffd040', '#40a0ff', '#40ff80', '#ff70d0'][i % 5], T(x - W / 2 + i, y + Hh - 0.3 - Math.sin(i / 44 * Math.PI * 6) * 0.25, z + D / 2 + 0.9));
    town.boxes.push({ x0: x - W / 2 - 1, x1: x + W / 2 + 1, z0: z - D / 2 - 1, z1: z + D / 2 + 1.5, y0: y, y1: y + Hh + 8.5 });
    town.cyls.push({ x, z, r: 5, y1: y + Hh + 21 });
    town.pools.push([x, z + D / 2 + 4, y + 0.2, 6, 0xffc070], [x - 12, z + D / 2 + 3, y + 0.2, 4, 0xffb060], [x + 12, z + D / 2 + 3, y + 0.2, 4, 0xffb060]);
    town.perches.push(new THREE.Vector3(x, y + Hh + 22, z));
    town.landmarks.workshop = new THREE.Vector3(x, y, z + D / 2 + 3);
    // elves at the door, waving at the sleigh
    for (let i = 0; i < 4; i++) { const e = makeElf({ tunic: ['#2a9a54', '#d42636', '#3a6ad8', '#f2b838'][i], hat: ['#d42636', '#2a9a54', '#f2b838', '#3a6ad8'][i] }); e.scale.setScalar(2.4); e.position.set(x - 6 + i * 4, y + 0.3, z + D / 2 + 5 + (i % 2) * 1.5); town.group.add(e); const ph = i * 1.3; town.anim.push((t, dt) => { animElf(e, dt, Math.sin(t * 0.7 + ph) > 0 ? 'wave' : 'idle'); }); }
  },
  stables(town, g, glow, add, x, y, z) {
    // the reindeer stables: eight stalls with a name lantern each
    const W = 34, D = 12, Hh = 6;
    g.box(W, Hh, D, '#8a4a2a', T(x, y + Hh / 2, z)); g.box(W + 0.4, 0.4, D + 0.4, '#f4f1ea', T(x, y + Hh, z));
    g.prism(W, 5, D, '#c41e2e', T(x, y + Hh, z), 0.7); g.prism(W - 0.2, 4.9, D, '#eef2ff', T(x, y + Hh + 0.2, z), 0.65);
    for (let i = 0; i < 8; i++) {
      const sx = x - W / 2 + 2.1 + i * (W - 4.2) / 7;
      g.box(3, 3.4, 0.2, '#5a2a14', T(sx, y + 1.7, z + D / 2 + 0.05)); g.box(3.2, 0.25, 0.3, '#f4f1ea', T(sx, y + 3.5, z + D / 2 + 0.1));
      g.box(3.2, 0.2, 0.3, '#f4f1ea', T(sx, y + 1.7, z + D / 2 + 0.12, 0, 0, 0.8));
      glow.box(0.4, 0.5, 0.4, '#ffd08a', T(sx, y + 4.4, z + D / 2 + 0.5));
    }
    g.box(5, 2.6, 4, '#d8b860', T(x + W / 2 + 4, y + 1.3, z + 2)); g.box(4, 2, 3.4, '#e8c870', T(x + W / 2 + 4, y + 3.2, z + 2)); // haystack
    town.boxes.push({ x0: x - W / 2 - 1, x1: x + W / 2 + 1, z0: z - D / 2 - 1, z1: z + D / 2 + 1, y0: y, y1: y + Hh + 5.3 });
    town.pools.push([x, z + D / 2 + 3, y + 0.2, 8, 0xffb060]);
    town.landmarks.stables = new THREE.Vector3(x, y, z + D / 2 + 4);
  },
  cottage(town, g, glow, add, x, y, z) {
    // Mrs. Claus's cottage, with cocoa on the go
    const hp = { x, y, z, ry: 0, w: 12, d: 10, floors: 1, wall: '#f4ead8', roof: '#c41e2e', style: 'steep', seed: 88, lights: true, lit: 1, door: '#1f6a3a', trim: '#2f9a4e' };
    const info = buildHouse(g, glow, glow, town.pools, hp); info.doorPos = hp.doorPos;
    town.boxes.push(info.box); town.smoke.push(info.chimney);
    for (let i = 0; i < 14; i++) { g.box(0.25, 1.2, 0.12, '#f4f1ea', T(x - 9 + i * 1.4, y + 0.6, z + 9)); }
    g.box(19, 0.15, 0.1, '#f4f1ea', T(x, y + 0.9, z + 9));
    const mc = makeMrsClaus(); mc.scale.setScalar(2); mc.position.set(info.doorPos[0] + 2, y + 0.2, info.doorPos[1] + 1.5); town.group.add(mc);
    town.anim.push((t, dt) => { animSanta(mc, dt, Math.sin(t * 0.5) > -0.3 ? 'wave' : 'idle'); });
    town.landmarks.cottage = new THREE.Vector3(info.doorPos[0], y, info.doorPos[1]);
    town.landmarks.mrsClaus = mc;
  },
  plaza(town, g, glow, add, x, y, z) {
    // the actual North Pole, striped, with a gold ball on top
    g.cyl(22, 22, 0.4, 24, '#6a6a92', T(x, y + 0.1, z)); g.cyl(20, 20, 0.42, 24, '#e8eeff', T(x, y + 0.12, z));
    g.cyl(2, 2.4, 1, 10, '#8a92c8', T(x, y + 0.5, z));
    for (let i = 0; i < 12; i++) g.cyl(0.8, 0.8, 1, 10, i % 2 ? '#f4f1ea' : '#d42636', T(x, y + 1.5 + i, z, 0, i * 0.4, 0));
    glow.ball(1.6, 1, '#ffd84a', T(x, y + 14.2, z));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; lamp(town, g, glow, x + Math.cos(a) * 20, y, z + Math.sin(a) * 20); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; const bx = x + Math.cos(a) * 12, bz = z + Math.sin(a) * 12; g.box(3, 0.5, 0.9, '#5a3a24', T(bx, y + 0.6, bz, 0, -a + Math.PI / 2, 0)); }
    town.cyls.push({ x, z, r: 2.4, y1: y + 16 });
    town.landmarks.plaza = new THREE.Vector3(x, y, z);
    town.perches.push(new THREE.Vector3(x, y + 16, z));
    for (let i = 0; i < 5; i++) { const e = makeElf({ tunic: ['#3a6ad8', '#2a9a54', '#d42636', '#8a3ad8', '#f2b838'][i], hat: ['#f2b838', '#d42636', '#2a9a54', '#2a9a54', '#d42636'][i] }); e.scale.setScalar(2.4); const a = i / 5 * Math.PI * 2; e.position.set(x + Math.cos(a) * 6, y + 0.3, z + Math.sin(a) * 6); e.rotation.y = -a - Math.PI / 2; town.group.add(e); const ph = i; town.anim.push((t, dt) => { animElf(e, dt, Math.sin(t * 0.9 + ph) > 0.2 ? 'wave' : 'idle'); }); }
  },
  bigtree(town, g, glow, add, x, y, z) {
    const tree = makeTree(22, { pot: false, seed: 91 });
    if (tree.userData.glow) tree.userData.glow.material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: new THREE.Color(2, 2, 2) });
    tree.position.set(x, y + 0.3, z); tree.traverse(o => { if (o.isMesh) o.castShadow = true; }); town.group.add(tree);
    town.cyls.push({ x, z, r: 8, y1: y + 22 });
    town.pools.push([x, z, y + 0.2, 8, 0xffc070]);
    town.perches.push(new THREE.Vector3(x, y + 23, z));
  },
  icespires(town, g, glow, add, x0, y0, z0, lm) {
    // tall ice crystals out on the plain (the storm hides behind them)
    const ig = new Geo(4401, 0.08);
    town.landmarks.spires = [];
    lm.list.forEach(([x, z, h], i) => {
      const y = town.H(x, z) - 1, r = rng(500 + i);
      const lean = (r() - 0.5) * 0.12;
      ig.cyl(0.4, h * 0.075 + 1.6, h, 5, '#a8c8ff', T(x, y + h / 2, z, lean, r() * 3, -lean));
      ig.cone(h * 0.06 + 1.2, h * 0.5, 5, '#c8e0ff', T(x + h * 0.08, y + h * 0.25, z + 1.5, 0.25, r() * 3, -0.3));
      ig.cone(h * 0.05 + 1, h * 0.4, 5, '#98b8f8', T(x - h * 0.07, y + h * 0.2, z - 1, -0.2, r() * 3, 0.3));
      ig.box(2.6, 0.8, 2.6, '#eef4ff', T(x, y + h + 0.1, z, 0, r() * 3, 0));
      town.cyls.push({ x, z, r: h * 0.075 + 2.2, y1: y + h + 0.5 });
      town.landmarks.spires.push({ x, y, z, h, top: new THREE.Vector3(x, y + h + 0.5, z) });
    });
    const m = ig.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#1a3070', transparent: true, opacity: 0.92 }));
    m.castShadow = true; town.group.add(m);
  },
};

// ------------------------------------------------------------------ water
function makeWater(moonDir) {
  const geo = new THREE.PlaneGeometry(2400, 1200, 120, 60); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, 700);
  const md = new THREE.Vector3(...(moonDir || [0.35, 0.42, -0.84])).normalize();
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, moon: { value: md }, deep: { value: new THREE.Color('#0a1240') }, sky: { value: new THREE.Color('#3a3a8e') }, fogColor: { value: new THREE.Color('#1a1c50') }, fogDensity: { value: 0.0018 } },
    vertexShader: `uniform float time; varying vec3 vW; varying float vFog;
      void main(){ vec3 p = position; p.y += sin(p.x * 0.05 + time * 0.8) * 0.35 + sin(p.z * 0.07 + time * 1.1) * 0.3;
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vFog = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float time; uniform vec3 moon, deep, sky, fogColor; uniform float fogDensity; varying vec3 vW; varying float vFog;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float w1 = n(vW.xz * 0.15 + vec2(time * 0.3, time * 0.2)), w2 = n(vW.xz * 0.6 - vec2(time * 0.5, -time * 0.4));
        vec3 N = normalize(vec3((w1 - 0.5) * 0.35 + (w2 - 0.5) * 0.25, 1.0, (w2 - 0.5) * 0.35));
        float fres = pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 3.0); // clamped: a hair below zero gives NaN on PC cards
        vec3 c = mix(deep, sky, fres * 0.9);
        vec3 R = reflect(-V, N);
        float s = pow(max(dot(R, moon), 0.0), 180.0);
        float glit = step(0.86, n(vW.xz * 1.7 + time * 0.9)) * pow(max(dot(R, moon), 0.0), 18.0);
        c += vec3(1.0, 0.98, 0.9) * (s * 3.0 + glit * 2.2);
        float f = 1.0 - exp(-fogDensity * fogDensity * vFog * vFog);
        gl_FragColor = vec4(mix(c, fogColor, f), 1.0);
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 1; return m;
}

// ------------------------------------------------------------------ candy canes
function buildCanes(town, def, R) {
  const pts = [];
  const H = town.H;
  // arcs over the streets
  for (const s of def.streets || []) {
    const [x0, z0, x1, z1] = s, len = Math.hypot(x1 - x0, z1 - z0);
    for (let t = 20; t < len - 10; t += 60) {
      const n = 6, alt = R.range(14, 26);
      for (let i = 0; i < n; i++) { const k = (t + i * 4.5) / len; const x = lerp(x0, x1, k), z = lerp(z0, z1, k); pts.push([x, H(x, z) + alt + Math.sin(i / (n - 1) * Math.PI) * 5, z]); }
    }
  }
  // rings around landmarks
  for (const p of town.perches.slice(0, 40)) if (R() < 0.25) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pts.push([p.x + Math.cos(a) * 12, p.y + 6, p.z + Math.sin(a) * 12]); }
  (def.caneSpirals || []).forEach(([x, z, y0, y1, r]) => { for (let i = 0; i < 24; i++) { const a = i * 0.55; pts.push([x + Math.cos(a) * r, lerp(y0, y1, i / 23), z + Math.sin(a) * r]); } });
  const geo = caneGeo(2.2);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#4a2020' });
  const im = new THREE.InstancedMesh(geo, mat, pts.length);
  im.castShadow = false; im.frustumCulled = false;
  town.group.add(im);
  town.caneMesh = im;
  town.canes = pts.map(([x, y, z], i) => ({ x, y, z, i, taken: false, back: 0, ph: R() * 6 }));
  // halos so they glint from afar
  const hm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: haloTexture(), color: new THREE.Color(1.6, 0.6, 0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), pts.length);
  hm.frustumCulled = false; town.group.add(hm); town.caneHalo = hm;
  updateCanes(town, 0, 0);
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function updateCanes(town, t, dt) {
  const im = town.caneMesh, hm = town.caneHalo, cam = town.camRef;
  for (const c of town.canes) {
    if (c.taken) { c.back -= dt; if (c.back <= 0 && !c.quest) c.taken = false; }
    const s = c.taken ? 0 : (c.pop ? Math.max(0, 1 - c.pop) : 1);
    _e.set(0, t * 2 + c.ph, 0.25); _q.setFromEuler(_e);
    _p.set(c.x, c.y + Math.sin(t * 2 + c.ph) * 0.4, c.z); _s.setScalar(s);
    _m4.compose(_p, _q, _s); im.setMatrixAt(c.i, _m4);
    if (cam) _q.copy(cam.quaternion); _s.setScalar(s * 7); _m4.compose(_p, _q, _s); hm.setMatrixAt(c.i, _m4);
  }
  im.instanceMatrix.needsUpdate = true; hm.instanceMatrix.needsUpdate = true;
}
