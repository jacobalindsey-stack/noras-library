// Christmas Dash: the rest of the world. Visitors from Christmas stories
// elsewhere turn up in the towns, each opening a page of the book
// "Christmas Around the World" (BOOK in names.js):
//   North Pole        the tomte on the stable roof, Mrs. Claus's race
//   Candy Cane Corner St. Nicholas boots on the doorsteps, licitar hearts round
//                     the square, thirteen Yule Lads hiding on the roofs, the Yule Goat's race
//   Sugar Plum Village St. Lucia's candle parade, the Frost Troika's race, Krampus's race
//   Gingerbread City  the seven-point piñata, the Christmas spider's web on the barn,
//                     parol star lanterns, La Befana's race
// Visitors and races appear in the story (in towns Santa has reached). Krampus
// is different: he can be glimpsed on a rooftop in any game, now and then,
// and only for a moment. Spot him three times and he wants a race.
//
// The book and Krampus sightings belong to the device (meta.book, meta.krampus).
// Yule Lads found and the piñata belong to each sleigh (save.world).
import { THREE, Geo, T, MAT, haloTexture, labelSprite } from './gfx.js';
import { makeRacer, makeKrampus } from './rivals.js';
import { RACES } from './race.js';
import { BOOK, YULE_LADS } from './names.js';
import { S } from './audio.js';
import { clamp, rng } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const glowMat = (c, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
const part = (build, seed = 1, mat = MAT.vc) => { const g = new Geo(seed, 0.04); build(g); return g.mesh(mat); };
const halo = (color, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; };

export class World {
  constructor(G) { this.G = G; this.items = []; this.group = null; this.kr = null; this.krT = 45 + Math.random() * 40; }
  get story() { return !this.G.run; }
  sv() { const s = this.G.save; s.world = s.world || { lads: [], pinata: false }; return s.world; }
  // can the story show this town's visitors yet?
  reached(i) { const sv = this.G.save; if (i === 3) return sv.chapter >= 5; return sv.chapter >= i + 1 || sv.ended; }
  load(F) {
    this.F = F; this.items = []; this.group = new THREE.Group(); F.scene.add(this.group);
    this.kr = null; this.krT = (F.def.style === 'mountain' ? 35 : 60) + Math.random() * 45;
    const i = F.townIdx, def = F.def, L = F.town.landmarks, H = (x, z) => Math.max(F.town.H(x, z), 0);
    const lm = type => (def.landmarks || []).find(l => l.type === type);
    if (!this.story) return;
    const reached = this.reached(i) || (i === 3);
    // ---- the North Pole
    if (i === 3 && L.stables) {
      const s = L.stables, tom = makeTomteSitting(); tom.position.set(s.x + 6, s.y + 11.2, s.z - 10); tom.rotation.y = 0.4; tom.scale.setScalar(2.2); this.group.add(tom);
      this.spot('tomte', tom.position, 30, { obj: tom });
    }
    if (!reached) return;
    // ---- a race arch, with the rival waiting beside it
    for (const [k, R] of Object.entries(RACES)) {
      if (R.town !== i) continue;
      if (k === 'krampus' && !this.G.krampusReady()) continue;
      this.arch(k, R);
    }
    if (i === 0) {
      // St. Nicholas boots on the five doorsteps
      F.town.houses.forEach((h, k) => { const b = makeBoot(k); b.position.copy(h.front).add(V(0, 0.1, 0)); b.position.y = H(h.front.x, h.front.z) + 0.15; b.scale.setScalar(3.2); const bh = halo(new THREE.Color(1.3, 0.9, 0.5), 3); bh.position.y = 0.7; b.add(bh); b.rotation.y = h.ry || 0; this.group.add(b); this.spot('nicholas', b.position, 32); });
      // licitar hearts on the lamps round the square
      const sq = lm('square');
      if (sq) for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, x = sq.at[0] + Math.cos(a) * 22, z = sq.at[1] + Math.sin(a) * 22; const h = makeHeart(k); h.position.set(x, H(x, z) + 5.2, z); h.rotation.y = -a; h.scale.setScalar(1.6); this.group.add(h); this.items.push({ kind: 'spin', obj: h, k }); if (k === 0) this.spot('licitar', V(sq.at[0], H(sq.at[0], sq.at[1]) + 10, sq.at[1]), 40); }
      // thirteen Yule Lads hiding on the rooftops
      const got = this.sv().lads, r = rng(1313), spots = F.town.spots.slice();
      for (let k = 0; k < 13 && spots.length; k++) {
        const j = Math.floor(r() * spots.length), p = spots.splice(j, 1)[0];
        // keep them spread out
        for (let q = spots.length - 1; q >= 0; q--) if (spots[q].distanceTo(p) < 30) spots.splice(q, 1);
        if (got.includes(k)) continue;
        const lad = makeLad(k); lad.position.copy(p).add(V(0, 0.4, 0)); lad.scale.setScalar(3); lad.rotation.y = r() * 6; this.group.add(lad);
        const h = halo(new THREE.Color(1.5, 1.1, 2.2), 4); h.position.set(0.15, 0.45, 0.1); lad.add(h);
        this.items.push({ kind: 'lad', obj: lad, k, p: lad.position.clone().add(V(0, 1.5, 0)) });
      }
    }
    if (i === 1) {
      // St. Lucia's parade winding along the long street, candles in a line
      const st = def.streets[1], A = V(st[0], 0, st[1]), B = V(st[2], 0, st[3]);
      const lucia = makeLucia(); lucia.scale.setScalar(2.2); this.group.add(lucia);
      const walkers = [lucia]; for (let k = 0; k < 9; k++) { const w = makeSinger(k); w.scale.setScalar(2.0); this.group.add(w); walkers.push(w); }
      this.items.push({ kind: 'parade', walkers, A, B, u: 0.15, H });
      this.spot('lucia', lucia.position, 45, { follow: lucia });
    }
    if (i === 2) {
      // the piñata over the square, between two poles
      const sq = lm('square');
      if (sq) {
        const x = sq.at[0] + 15, z = sq.at[1], y = H(x, z);
        const poles = part(g => { g.cyl(0.3, 0.35, 16, 6, '#7a5a3a', T(x - 7, y + 8, z)); g.cyl(0.3, 0.35, 16, 6, '#7a5a3a', T(x + 7, y + 8, z)); g.cyl(0.05, 0.05, 14, 4, '#e8dcc0', T(x, y + 15.6, z, 0, 0, Math.PI / 2)); }, 701);
        this.group.add(poles);
        F.town.cyls.push({ x: x - 7, z, r: 1, y1: y + 16 }, { x: x + 7, z, r: 1, y1: y + 16 });
        if (!this.sv().pinata) { const p = makePinata(); p.position.set(x, y + 13, z); p.scale.setScalar(1.8); this.group.add(p); this.items.push({ kind: 'pinata', obj: p, p: p.position.clone() }); }
        this.spot('posadas', V(x, y + 13, z), 26);
      }
      // the Christmas spider's silver web on the barn
      if (L.barn) { const w = makeWeb(); w.position.copy(L.barn).add(V(0, 2.5, 0.3)); const bl = lm('barn'); w.rotation.y = bl && bl.ry || 0; w.scale.setScalar(3); this.group.add(w); this.items.push({ kind: 'web', obj: w }); this.spot('spider', w.position, 35); }
      // parol star lanterns down the street
      const st = def.streets[2];
      for (let k = 0; k < 6; k++) { const u = (k + 0.5) / 6, x = st[0] + (st[2] - st[0]) * u, z = st[1] + (st[3] - st[1]) * u + 7; const pl = makeParol(k); pl.position.set(x, H(x, z) + 7, z); pl.scale.setScalar(1.6); this.group.add(pl); this.items.push({ kind: 'spin', obj: pl, k, slow: true }); if (k === 2) this.spot('parol', pl.position, 40); }
    }
  }
  // the save changed under the same town (story to a quick game and back): show the right visitors
  reload() { const F = this.F; if (!F || !F.town) return; this.unload(); this.load(F); }
  unload() { if (this.group && this.F) { this.F.scene.remove(this.group); this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } this.group = null; this.items = []; this.hideKrampus(true); }
  // a place that opens a page of the book when Santa flies close
  spot(key, pos, r, o = {}) { this.items.push({ kind: 'spot', key, pos, r, ...o }); }
  arch(k, R) {
    const F = this.F, c = R.shape, a = c.ph, x = c.cx + Math.cos(a) * c.rx * 0.55, z = c.cz + Math.sin(a) * c.rz * 0.55;
    const y = Math.max(F.town.H(x, z), 0, F.obstacleHeight(x, z)) + 26;
    const g = new THREE.Group(); g.position.set(x, y, z);
    const ring = part(gg => { gg.torus(8, 0.6, 6, 32, k === 'krampus' ? '#3a2a2a' : '#ffffff', T(0, 0, 0)); for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; gg.ball(0.7, 0, k === 'krampus' ? (i % 2 ? '#ff7a2a' : '#1a1010') : (i % 2 ? '#1a1a2a' : '#f4f1ea'), T(Math.cos(t) * 8, Math.sin(t) * 8, 0)); } }, 720, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: new THREE.Color(1.1, 1.1, 1.1), fog: false }));
    g.add(ring);
    const lab = labelSprite(`🏁 ${R.name}`, { h: 3.2, depthTest: true }); lab.position.y = 11.5; g.add(lab);
    const racer = makeRacer(R.rival); racer.obj.position.set(12, -1, 0); racer.obj.rotation.y = -Math.PI / 2; g.add(racer.obj);
    this.group.add(g);
    this.items.push({ kind: 'arch', key: k, obj: g, ring, racer, p: g.position.clone(), cool: 0 });
  }
  page(key, quiet) {
    const G = this.G, book = G.meta.book = G.meta.book || {};
    if (book[key]) return false;
    book[key] = true; G.persist();
    const b = BOOK.find(p => p.k === key);
    if (!quiet && b) { S.newThing(); G.ui.toast(`📖 New page: ${b.title} (${b.where})`, 3.5); }
    return true;
  }
  // ---------------------------------------------------------------- every frame
  update(dt, t) {
    const F = this.F, G = this.G; if (!F || !this.group) return;
    const P = F.pos, flying = F.state === 'fly' && G.mode === 'flight' && !G.paused;
    if (G.krampusLater && flying) { G.krampusLater = false; G.krampusNote(); return; }
    for (const it of this.items) {
      if (it.kind === 'spin') { it.obj.rotation.y += dt * (it.slow ? 0.4 : 1.2); continue; }
      if (it.kind === 'spot') {
        const p = it.follow ? it.follow.position : it.pos;
        if (flying && !F.race && P.distanceTo(p) < it.r) { it.done = true; this.page(it.key); }
        continue;
      }
      if (it.kind === 'lad' && !it.got) {
        it.obj.rotation.y += dt * 0.6; it.obj.position.y = it.p.y - 1.1 + Math.abs(Math.sin(t * 3 + it.k)) * 0.5;
        if (flying && P.distanceTo(it.p) < 9) {
          it.got = true; this.group.remove(it.obj);
          const L = this.sv().lads; if (!L.includes(it.k)) L.push(it.k);
          S.elfHee(it.p); for (let k = 0; k < 20; k++) F.sparks.emit(it.p.x, it.p.y, it.p.z, (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6, 0.6, 1, ['#c8b8ff', '#ffffff', '#ffd040'][k % 3], 0, 2);
          G.save.canes += 3; G.save.canesAll += 3;
          G.ui.toast(`${YULE_LADS[it.k]}! ${L.length}/13 Yule Lads · +3 🍬`, 2.6);
          if (L.length >= 13) { this.page('yulelads'); G.save.canes += 30; G.save.canesAll += 30; setTimeout(() => G.ui.toast('All thirteen Yule Lads! +30 🍬', 3), 2800); }
          G.persist();
        }
        continue;
      }
      if (it.kind === 'pinata' && !it.burst) {
        it.obj.rotation.y = Math.sin(t * 1.3) * 0.4; it.obj.position.y = it.p.y + Math.sin(t * 2) * 0.3;
        if (flying && P.distanceTo(it.p) < 7) {
          it.burst = true; this.group.remove(it.obj); this.sv().pinata = true;
          S.thump(it.p, 1.4); S.sparkle(it.p, 2); S.fanfare();
          for (let k = 0; k < 70; k++) F.sparks.emit(it.p.x, it.p.y, it.p.z, (Math.random() - 0.5) * 14, Math.random() * 10, (Math.random() - 0.5) * 14, 0.9, 1.4, ['#ff3a6a', '#ffd040', '#3ad0ff', '#7aff6a', '#ff8a2a', '#c86aff'][k % 6], -0.6, 1);
          G.save.canes += 20; G.save.canesAll += 20; G.ui.toast('¡Piñata! Sweets everywhere! +20 🍬', 3); this.page('posadas', true);
          G.persist();
        }
        continue;
      }
      if (it.kind === 'parade') {
        it.u += dt * 0.004; if (it.u > 0.95) it.u = 0.05;
        it.walkers.forEach((w, k) => {
          const u = clamp(it.u - k * 0.012, 0, 1), x = it.A.x + (it.B.x - it.A.x) * u, z = it.A.z + (it.B.z - it.A.z) * u;
          w.position.set(x + (k % 2 ? 1.2 : -1.2) * (k ? 1 : 0), it.H(x, z) + 0.05, z); w.rotation.y = Math.atan2(it.B.x - it.A.x, it.B.z - it.A.z);
          w.position.y += Math.abs(Math.sin(t * 4 + k)) * 0.08;
        });
        continue;
      }
      if (it.kind === 'arch') {
        it.ring.rotation.z += dt * 0.4; it.racer.tick(dt, 18); it.racer.obj.position.y = -1 + Math.sin(t * 1.5) * 0.5;
        it.cool -= dt;
        if (flying && !F.race && it.cool <= 0 && P.distanceTo(it.p) < 10) { it.cool = 8; G.offerRace(it.key); }
      }
    }
    this.krampus(dt, t, flying);
  }
  // ---------------------------------------------------------------- Krampus, glimpsed
  krampus(dt, t, flying) {
    const F = this.F, G = this.G, n = G.meta.krampus || 0;
    if (this.kr) {
      const k = this.kr; k.t += dt;
      const d = F.pos.distanceTo(k.p);
      // facing Santa, a slow sway, eyes glowing
      k.obj.rotation.y = Math.atan2(F.pos.x - k.p.x, F.pos.z - k.p.z) + Math.PI;
      if (k.leap != null) {
        k.leap += dt; const u = k.leap;
        k.obj.position.copy(k.p).add(V(0, u * 14 - u * u * 6, 0)); k.obj.rotation.x = -u * 2;
        if (u > 0.9) { for (let i = 0; i < 30; i++) F.sparks.emit(k.obj.position.x, k.obj.position.y + 2, k.obj.position.z, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, 1, 1.4, i % 2 ? '#2a2020' : '#5a4a40', 0.3, 3); S.soot(k.obj.position); this.hideKrampus(); }
        return;
      }
      // seen? close by, or right in the middle of the view for a moment
      const cam = F.camera.getWorldPosition(new THREE.Vector3()), fw = new THREE.Vector3(0, 0, -1).applyQuaternion(F.camera.getWorldQuaternion(new THREE.Quaternion()));
      const to = k.p.clone().add(V(0, 2, 0)).sub(cam), dist = to.length(), ang = Math.acos(clamp(to.normalize().dot(fw), -1, 1));
      if (dist < 230 && ang < 0.2) k.look += dt; else k.look = Math.max(0, k.look - dt * 0.5);
      if (flying && (d < 85 || k.look > 0.6)) {
        k.leap = 0; S.krampus(k.p);
        const m = (G.meta.krampus || 0) + 1; G.meta.krampus = m; G.persist();
        if (m === 1) G.ui.toast('Was that... somebody shaggy on that roof?', 3.5);
        else if (m === 2) G.ui.toast('There! Horns! And... gone again.', 3.5);
        else if (m === 3) setTimeout(() => G.krampusNote(), 1400);
        else G.ui.toast('Krampus! Still watching...', 2.5);
        return;
      }
      if (k.t > 14 || d > 420) this.hideKrampus(true);
      return;
    }
    if (!flying || F.race || F.def.style === 'pole' && G.poleMode() !== 'free') return;
    this.krT -= dt;
    if (this.krT > 0) return;
    this.krT = (F.def.style === 'mountain' ? 45 : 80) + Math.random() * 60 + (n >= 3 ? 120 : 0);
    // a rooftop ahead of the sleigh, not too near
    const f = F.fwd(new THREE.Vector3()); f.y = 0; f.normalize();
    const cands = F.town.perches.filter(p => { const d = p.clone().sub(F.pos); const hd = Math.hypot(d.x, d.z); if (hd < 120 || hd > 230) return false; d.y = 0; d.normalize(); return d.dot(f) > 0.55; });
    if (!cands.length) { this.krT = 8; return; }
    const p = cands[Math.floor(Math.random() * cands.length)].clone();
    const obj = makeKrampus(); obj.scale.setScalar(2.8); obj.position.copy(p); this.F.scene.add(obj);
    this.kr = { obj, p, t: 0, look: 0, leap: null };
    S.krampusBells(p);
  }
  hideKrampus(quiet) { if (!this.kr) return; if (this.F) this.F.scene.remove(this.kr.obj); this.kr = null; }
}

// ------------------------------------------------------------------ little models for the visitors
function makeTomteSitting() {
  return part(g => {
    g.cone(0.22, 0.42, 8, '#7a7a8a', T(0, 0.21, 0)); g.ball(0.13, 1, '#f0bd98', T(0, 0.52, 0)); g.ball(0.05, 0, '#e88a7a', T(0, 0.5, 0.12));
    g.cone(0.12, 0.32, 7, '#f4f1ea', T(0, 0.33, 0.06, Math.PI)); g.cone(0.15, 0.5, 8, '#c41e2e', T(0, 0.8, -0.04, -0.25));
    g.cyl(0.2, 0.15, 0.12, 10, '#a8743e', T(0.32, 0.06, 0.15)); g.cyl(0.17, 0.17, 0.02, 10, '#f8f0d8', T(0.32, 0.12, 0.15)); g.ball(0.05, 0, '#f2d060', T(0.32, 0.14, 0.15)); // porridge with butter
  }, 730);
}
function makeBoot(k) {
  return part(g => {
    const c = ['#c41e2e', '#2f6ab8', '#2f9a4e', '#8a3ad8', '#e86aa8'][k % 5];
    g.box(0.34, 0.6, 0.34, c, T(0, 0.3, 0)); g.box(0.36, 0.22, 0.6, c, T(0, 0.11, 0.13)); g.box(0.4, 0.1, 0.4, '#fbf8f2', T(0, 0.62, 0));
    g.ball(0.1, 0, '#ff8a20', T(0.05, 0.72, 0.02)); g.cyl(0.03, 0.03, 0.3, 4, '#e8203a', T(-0.08, 0.75, 0, 0.3)); g.ball(0.08, 0, '#f2b838', T(-0.04, 0.7, -0.08));
  }, 740 + k);
}
function heartShape() { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.35); s.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5); return s; }
function makeHeart(k) {
  const grp = new THREE.Group();
  const geo = new THREE.ExtrudeGeometry(heartShape(), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 }); geo.center();
  grp.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#d4142a', emissive: '#4a0008' })));
  const dots = part(g => { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.ball(0.04, 0, i % 3 ? '#f4f1ea' : '#2f9a4e', T(Math.cos(a) * 0.32, Math.sin(a) * 0.28 + 0.02, 0.1)); } g.ball(0.07, 1, '#d8e0f0', T(0, 0.05, 0.11)); g.cyl(0.01, 0.01, 0.7, 3, '#f4f1ea', T(0, 0.75, 0)); }, 750 + k);
  grp.add(dots); return grp;
}
function makeLad(k) {
  // a cheeky little Icelandic Yule Lad in a woolly cap, with a lantern so Santa can spot him
  const coat = ['#b8543a', '#c8963a', '#3a8a8a', '#8a5ab8'][k % 4], hat = ['#d83a3a', '#3a7ad8', '#e8b83a', '#3aa85a'][k % 4];
  const grp = new THREE.Group();
  grp.add(part(g => {
    g.cone(0.27, 0.55, 8, coat, T(0, 0.27, 0)); g.ball(0.17, 1, '#f0c098', T(0, 0.66, 0)); g.ball(0.07, 0, '#e89878', T(0, 0.64, 0.16)); // a big round nose
    g.ball(0.025, 0, '#2a1a10', T(-0.06, 0.71, 0.14)); g.ball(0.025, 0, '#2a1a10', T(0.06, 0.71, 0.14));
    g.cone(0.15, 0.3, 7, '#e8dcc8', T(0, 0.5, 0.07, Math.PI)); g.cone(0.18, 0.38, 7, hat, T(0, 0.9, -0.02, -0.35)); g.ball(0.06, 0, '#fbf8f2', T(0, 1.05, -0.12));
    g.box(0.3, 0.05, 0.3, '#5a3a22', T(0, 0.04, 0));
    if (k === 3) g.box(0.03, 0.3, 0.06, '#c8c8d0', T(-0.24, 0.45, 0.1, 0.3)); // Spoon-Licker's spoon
    if (k === 8) g.cyl(0.04, 0.04, 0.4, 5, '#a84a3a', T(-0.24, 0.42, 0.1, 0.4)); // Sausage-Swiper's sausage
  }, 760 + k, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#2a2238' })));
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), glowMat('#ffc860', 3)); lamp.position.set(0.26, 0.32, 0.12); grp.add(lamp);
  return grp;
}
function makeLucia() {
  const grp = new THREE.Group();
  grp.add(part(g => { g.cone(0.3, 1.0, 9, '#fbf8f2', T(0, 0.5, 0)); g.box(0.62, 0.08, 0.08, '#d42636', T(0, 0.62, 0.0)); g.ball(0.15, 1, '#f0bd98', T(0, 1.1, 0)); g.sphere(0.16, 8, 6, '#f2d080', T(0, 1.15, -0.03)); g.torus(0.15, 0.04, 4, 12, '#2f7a3a', T(0, 1.25, 0, Math.PI / 2)); }, 770));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 5), new THREE.MeshLambertMaterial({ color: '#fbf8f2' })); c.position.set(Math.cos(a) * 0.15, 1.33, Math.sin(a) * 0.15); grp.add(c); const f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), glowMat('#ffc040', 3)); f.position.set(Math.cos(a) * 0.15, 1.44, Math.sin(a) * 0.15); grp.add(f); }
  const h = halo(new THREE.Color(1.6, 1.0, 0.4), 3); h.position.y = 1.4; grp.add(h);
  return grp;
}
function makeSinger(k) {
  const grp = new THREE.Group();
  grp.add(part(g => { g.cone(0.26, 0.85, 8, '#fbf8f2', T(0, 0.43, 0)); g.ball(0.13, 1, ['#f0bd98', '#c88a60', '#e8b088'][k % 3], T(0, 0.95, 0)); g.cone(0.14, 0.4, 7, '#fbf8f2', T(0, 1.2, 0)); g.box(0.4, 0.06, 0.06, k % 2 ? '#d42636' : '#2f9a4e', T(0, 0.55, 0)); }, 780 + k));
  const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), glowMat('#ffc040', 3)); f.position.set(0.12, 0.85, 0.22); grp.add(f);
  const h = halo(new THREE.Color(1.5, 0.9, 0.35), 2); h.position.copy(f.position); grp.add(h);
  return grp;
}
function makePinata() {
  const cols = ['#ff3a6a', '#ffd040', '#3ad0ff', '#7aff6a', '#ff8a2a', '#c86aff', '#ff5ad0'];
  return part(g => {
    g.ball(0.7, 1, '#f4f1ea', T(0, 0, 0));
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; g.cone(0.28, 1.1, 6, cols[i], T(Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0, 0, 0, a - Math.PI / 2)); g.box(0.05, 0.5, 0.02, cols[(i + 2) % 7], T(Math.cos(a) * 1.75, Math.sin(a) * 1.75 - 0.35, 0)); }
    g.cyl(0.03, 0.03, 1.6, 3, '#e8dcc0', T(0, 1.5, 0));
  }, 790, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a2a3a' }));
}
function makeWeb() {
  const pts = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pts.push(0, 0, 0, Math.cos(a), Math.sin(a), 0); }
  for (let r = 1; r <= 4; r++) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2, k = r / 4; pts.push(Math.cos(a) * k, Math.sin(a) * k, 0, Math.cos(b) * k, Math.sin(b) * k, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(1.8, 1.8, 2.0), toneMapped: false }));
  const grp = new THREE.Group(); grp.add(l); const h = halo(new THREE.Color(0.8, 0.85, 1.2), 3); grp.add(h); return grp;
}
function makeParol(k) {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.4 : 1; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }); geo.center();
  const c = ['#ff3a4a', '#ffd040', '#3ad0ff', '#7aff6a', '#ff8a2a', '#c86aff'][k % 6];
  const grp = new THREE.Group(); grp.add(new THREE.Mesh(geo, glowMat(c, 1.6)));
  for (const d of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.02), glowMat(c, 1.2)); t.position.set(d * 0.25, -1.4, 0); grp.add(t); }
  const h = halo(new THREE.Color(c).multiplyScalar(1.2), 5); grp.add(h);
  return grp;
}
