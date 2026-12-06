// Christmas Dash: builds a whole town at night from a short description:
// rolling snowy ground, houses with warm windows, streets, landmarks, lamps,
// pools of light on the snow, chimney smoke, and the sea, ice or river.
import { THREE, Geo, T, MAT, haloTexture, Puffs, beamMaterial } from './gfx.js';
import { rng, fbm, smooth, clamp, lerp } from './util.js';
import { makeTree, caneGeo, makeAnimal, makeBun } from './models.js';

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
  g.box(0.9, ch - H + 0.2, 0.9, p.brick || '#9a4a3a', M(cx, H + (ch - H) / 2 - 0.1, cz));
  g.box(1.1, 0.25, 1.1, '#6a3a30', M(cx, ch, cz));
  g.box(1.05, 0.12, 1.05, '#eef2ff', M(cx, ch + 0.18, cz));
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
    p.doorPos = localToWorld(x, z, ry, dx, d / 2 + 0.8);
  }
  // string lights along the front eave
  if (p.lights && glowG) {
    const cols2 = ['#ff4040', '#ffd040', '#40a0ff', '#40ff80', '#ff70d0'];
    const n = Math.floor(w / 0.6);
    for (let i = 0; i <= n; i++) { const lx = -w / 2 - 0.3 + i * ((w + 0.6) / n); glowG.ball(0.12, 0, cols2[i % 5], M(lx, H - 0.05 - Math.sin((i / n) * Math.PI * 4) * 0.12, d / 2 + 0.45)); }
  }
  const world = (lx, ly, lz) => { const [wx, wz] = localToWorld(x, z, ry, lx, lz); return new THREE.Vector3(wx, y + ly, wz); };
  return {
    ridge: y + ridge, eave: y + H, chimney: world(cx, ch + 0.3, cz), chimLocal: [cx, cz], center: new THREE.Vector3(x, y, z),
    roofTop: world(cx < 0 ? w * 0.18 : -w * 0.18, ridge, 0), front: world(0, 0, d / 2 + 4),
    box: aabb(x, z, ry, w + 0.8, d + 0.8, y - 1, y + ridge + 0.4), chimBox: aabb(...localToWorld(x, z, ry, cx, cz), ry, 1.2, 1.2, y, y + ch + 0.5),
  };
}
function localToWorld(x, z, ry, lx, lz) { const c = Math.cos(ry), s = Math.sin(ry); return [x + lx * c + lz * s, z - lx * s + lz * c]; }
function aabb(x, z, ry, w, d, y0, y1) {
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
  const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
  return { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, y0, y1 };
}

// ------------------------------------------------------------------ the town
export function buildTown(def, scene) {
  const style = def.style, R = rng(def.seed), H = heightFn(style);
  const town = { def, H, boxes: [], cyls: [], perches: [], canes: [], houses: [], pools: [], smoke: [], spots: [], landmarks: {}, anim: [], group: new THREE.Group() };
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
    if (y < 0.4 && style !== 'mountain') col = style === 'coast' ? pal.sand : pal.bank;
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
  } else {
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
    const info = buildHouse(g, glow, dark, town.pools, { ...hd.look, x, y, z, ry: hd.ry || 0, seed: 500 + i, lights: true, lit: 1, winTarget: wg });
    const wm = wg.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: new THREE.Color(2.4, 2.4, 2.4) }), false);
    town.group.add(wm);
    town.houses.push({ ...hd, ...info, idx: i, windows: wm });
    town.boxes.push(info.box);
    town.perches.push(info.chimney.clone().add(new THREE.Vector3(0, 0.6, 0)));
    town.smoke.push(info.chimney);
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
        const info = buildHouse(g, glow, dark, town.pools, {
          x, y, z, ry: ang + (side > 0 ? -Math.PI / 2 : Math.PI / 2), w, d, floors: R() < 0.35 ? 2 : 1,
          wall: R.pick(pal.walls), roof: R.pick(pal.roofs), style: R.pick(pal.roofStyles), seed: 1000 + hn++, lights: R() < 0.4, lit: R.range(0.3, 0.85),
        });
        town.boxes.push(info.box);
        if (R() < 0.5) town.perches.push(info.chimney.clone().add(new THREE.Vector3(0, 0.6, 0)));
        if (R() < 0.35) town.smoke.push(info.chimney);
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
    g.box(1.6, 3, 1.6, '#7a5a40', T(x + 5, y + 10, z - 2)); g.box(1.9, 0.3, 1.9, '#eef2ff', T(x + 5, y + 11.6, z - 2)); // chimney pipe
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
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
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
