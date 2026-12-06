// Christmas Dash: the side quests that turn up as Santa works through a town.
// Candy Cane Dash, decorating the town tree, dropping presents to animals,
// the bell run that plays Jingle Bells, and a visit to the Georgia Buns.
import { THREE, Geo, T, MAT, haloTexture } from './gfx.js';
import { makeTree, makePresent, makeAnimal, makeDog, animDog, caneGeo, GIFT_COLORS } from './models.js';
import { S } from './audio.js';
import { playSong } from './music.js';
import { clamp, lerp, rand } from './util.js';

export function makeQuest(def, F) {
  const Q = { dash: DashQuest, tree: TreeQuest, pets: PetsQuest, bells: BellsQuest, buns: BunsQuest }[def.type];
  return new Q(def, F);
}
class Quest {
  constructor(def, F) { this.def = def; this.F = F; this.type = def.type; this.G = F.G; this.objs = []; }
  add(o) { this.F.scene.add(o); this.objs.push(o); return o; }
  start() {}
  update() {}
  end(done) { this.objs.forEach(o => this.F.scene.remove(o)); this.objs = []; this.G.ui.questChip(null); }
  finish(stars) { this.end(true); this.F.questDone(this, stars); }
  targetPos() { return null; }
}
const halo = (color, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; };

// ------------------------------------------------------------------ Candy Cane Dash
class DashQuest extends Quest {
  start() {
    const F = this.F, H = F.town.H;
    // a long looping trail of golden candy canes through the town
    const pts = [], n = 48, R0 = 120 + F.townIdx * 10, cx = F.def.style === 'mountain' ? -40 : 0, cz = F.def.style === 'country' ? 0 : -20;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, r = R0 + Math.sin(a * 3) * 40;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      pts.push(new THREE.Vector3(x, Math.max(H(x, z), 0) + 18 + Math.sin(a * 5) * 9, z));
    }
    // start with the one ahead of the sleigh, going the way it's facing
    let best = 0, bd = 1e9; pts.forEach((p, i) => { const d = p.distanceTo(F.pos); if (d < bd) { bd = d; best = i; } });
    const f = F.fwd(new THREE.Vector3()), next = pts[(best + 1) % n].clone().sub(pts[best]);
    const dir = next.dot(f) >= 0 ? 1 : -1;
    this.pts = []; for (let i = 0; i < n; i++) this.pts.push(pts[(best + 1 + i * dir + n * 2) % n]);
    const geo = caneGeo(3);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#6a4010' });
    this.canes = this.pts.map(p => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); const h = halo(new THREE.Color(1.8, 1.3, 0.4), 10); m.add(h); this.add(m); return { m, p, taken: false }; });
    this.got = 0; this.time = this.def.time || 60; this.idx = 0;
    S.newThing(); this.G.ui.toast('Candy Cane Dash! GO!', 2);
  }
  update(dt, t) {
    const F = this.F; if (F.state !== 'fly') return;
    this.time -= dt;
    const reach = F.rollT > 0 || F.dashT > 0 ? 9 : 7;
    this.canes.forEach((c, i) => {
      if (c.taken) return;
      c.m.rotation.y = t * 3 + i;
      if (F.magnetT > 0 && c.p.distanceTo(F.pos) < 30) { c.p.lerp(F.pos, Math.min(1, dt * 5)); c.m.position.copy(c.p); }
      if (c.p.distanceTo(F.pos) < reach) {
        c.taken = true; c.m.visible = false; this.got++; S.pick(Math.min(10, F.combo++)); F.comboT = 2;
        this.G.save.magic = Math.min(1, this.G.save.magic + 0.04);
        for (let k = 0; k < 14; k++) F.sparks.emit(c.p.x, c.p.y, c.p.z, (Math.random() - 0.5) * 8, Math.random() * 5, (Math.random() - 0.5) * 8, 0.6, 0.8, k % 2 ? '#ffd040' : '#ff4050', 0, 2);
      }
    });
    while (this.idx < this.canes.length && this.canes[this.idx].taken) this.idx++;
    this.G.ui.questChip(`${ICONS.cane} ${this.got}/${this.canes.length} · ${Math.max(0, Math.ceil(this.time))}s`);
    if (this.time <= 0 || this.got >= this.canes.length) this.finish(this.got >= 36 ? 3 : this.got >= 22 ? 2 : 1);
  }
  targetPos() { const c = this.canes && this.canes.slice(this.idx).find(c => !c.taken); return c ? c.p : null; }
}
const ICONS = { cane: '🍬', bell: '🔔', gift: '🎁', orn: '✨' };

// ------------------------------------------------------------------ Decorate the town tree
class TreeQuest extends Quest {
  start() {
    const F = this.F, tree = F.town.landmarks.tree; this.tree = tree;
    const cols = ['#ff3a4a', '#ffd040', '#3a8aff', '#ff70d0', '#60ff90', '#c080ff'];
    // six ornaments float around town
    const spots = [[150, -150], [-180, 40], [100, 80], [-150, -180], [190, -20], [30, -200]];
    this.orns = spots.map(([x, z], i) => {
      const y = Math.max(F.town.H(x, z), 0) + 26 + (i % 3) * 6;
      const g = new Geo(800 + i, 0); g.ball(1.6, 1, cols[i], T(0, 0, 0)); g.cyl(0.5, 0.5, 0.6, 6, '#ffe080', T(0, 1.7, 0));
      const m = g.mesh(MAT.glowSoft, false); m.position.set(x, y, z); m.add(halo(new THREE.Color(cols[i]).multiplyScalar(1.5), 14)); this.add(m);
      return { m, col: cols[i], state: 'float', p: m.position };
    });
    // the one Santa carries swings from the dashboard on a ribbon
    const hg = new Geo(810, 0); hg.ball(0.16, 1, '#ffffff', T(0, 0, 0)); this.hang = hg.mesh(MAT.glowSoft, false); this.hang.visible = false;
    this.hangPivot = new THREE.Group(); this.hangPivot.position.set(0.35, 0.05, -0.15); this.F.dash.add(this.hangPivot);
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), new THREE.MeshBasicMaterial({ color: '#ffd040' })); rib.position.y = -0.25;
    this.hangPivot.add(rib); this.hang.position.y = -0.55; this.hangPivot.add(this.hang); this.hangPivot.visible = false;
    this.swing = { a: 0, v: 0, b: 0, vb: 0 };
    this.placed = 0; this.carry = null; this.star = false;
    S.newThing(); this.G.ui.toast('Find the floating ornaments!', 2.5);
    // slots on the tree, spiraling up
    this.slots = []; for (let i = 0; i < 6; i++) { const a = i * 2.3, y = 4 + i * 2.1, r = (0.42 - (y / 18) * 0.34) * 18 * 0.8; this.slots.push(new THREE.Vector3(tree.pos.x + Math.cos(a) * r, tree.pos.y + y, tree.pos.z + Math.sin(a) * r)); }
  }
  update(dt, t) {
    const F = this.F; if (F.state !== 'fly') return;
    const P = F.pos;
    // the carried ornament swings like a pendulum
    const sw = this.swing; sw.v += (-sw.a * 30 - sw.v * 1.2 + F.steer * 6) * dt; sw.a += sw.v * dt; sw.vb += (-sw.b * 30 - sw.vb * 1.2 - (F.pitch) * 4) * dt; sw.b += sw.vb * dt;
    this.hangPivot.rotation.z = clamp(sw.a, -1, 1); this.hangPivot.rotation.x = clamp(sw.b, -1, 1);
    this.orns.forEach((o, i) => {
      if (o.state === 'float') { o.m.rotation.y = t + i; o.m.position.y += Math.sin(t * 2 + i) * 0.01; if (!this.carry && !this.star && o.p.distanceTo(P) < 8) { o.state = 'carried'; o.m.visible = false; this.carry = o; this.hang.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(o.col).multiplyScalar(1.6), toneMapped: false }); this.hang.visible = true; this.hangPivot.visible = true; sw.v = 4; S.sparkle(null, 1.2); S.pick(4); this.G.ui.toast('Take it to the town tree!'); } }
      if (o.state === 'flying') { o.k += dt * 1.6; const k = Math.min(1, o.k); o.m.position.lerpVectors(o.from, o.to, k); o.m.position.y += Math.sin(k * Math.PI) * 4; o.m.scale.setScalar(lerp(1, 0.55, k)); if (k >= 1) { o.state = 'hung'; S.bell(o.to, 1047 + this.placed * 120, 0.8); } }
    });
    const tp = this.tree.pos, hd = Math.hypot(P.x - tp.x, P.z - tp.z);
    if (this.carry && hd < 24 && P.y < tp.y + 28) {
      const o = this.carry; this.carry = null; this.hang.visible = false; this.hangPivot.visible = false;
      o.state = 'flying'; o.k = 0; o.from = P.clone().add(new THREE.Vector3(0, -1.5, 0)); o.to = this.slots[this.placed]; o.m.visible = true;
      this.placed++; S.sparkle(o.to, 1.5);
      if (this.placed >= 6) { this.star = true; this.hang.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.7, 0.6), toneMapped: false }); this.hang.visible = true; this.hangPivot.visible = true; this.hang.scale.setScalar(1.5); this.G.ui.toast('Now put the star on top!', 3); S.newThing(); }
      else this.G.ui.toast(`${this.placed} of 6 ornaments`, 1.6);
    }
    if (this.star && P.distanceTo(this.tree.top) < 16) { this.light(); return; }
    this.G.ui.questChip(this.star ? '⭐ Star to the top' : `${ICONS.orn} ${this.placed}/6 ornaments`);
  }
  light() {
    const F = this.F, tp = this.tree.pos;
    this.hang.visible = false; this.hangPivot.visible = false;
    F.lightTownTree();
    S.treeLit(this.tree.top); playSong('wish', { restart: true, fade: 0.3 });
    setTimeout(() => { if (F.def) playSong(F.def.song, { restart: true, fade: 1.5 }); }, 13000);
    for (let i = 0; i < 120; i++) F.sparks.emit(tp.x + (Math.random() - 0.5) * 16, tp.y + Math.random() * 20, tp.z + (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 6, Math.random() * 6, (Math.random() - 0.5) * 6, 0.9, 2, ['#ff5050', '#ffd040', '#60ff90', '#60a0ff', '#ffffff'][i % 5], 0, 1);
    this.objs = this.objs.filter(o => !this.orns.some(x => x.m === o)); // the ornaments stay on the tree
    this.finish(3);
  }
  end(done) { super.end(done); if (this.hangPivot) this.F.dash.remove(this.hangPivot); }
  targetPos() { if (this.carry || this.star) return this.star ? this.tree.top : this.tree.pos.clone().add(new THREE.Vector3(0, 10, 0)); const o = this.orns.filter(o => o.state === 'float').sort((a, b) => a.p.distanceTo(this.F.pos) - b.p.distanceTo(this.F.pos))[0]; return o ? o.p : null; }
}

// ------------------------------------------------------------------ presents for animals
class PetsQuest extends Quest {
  start() {
    const F = this.F, L = F.town.landmarks;
    const at = L[this.def.at] || L.rocks || L.kennel || L.barn;
    this.spot = at.clone(); this.radius = this.def.at === 'rocks' ? 9 : 12;
    this.ground = this.def.at === 'rocks' ? 2.2 : F.town.H(at.x, at.z);
    if (this.def.at === 'barn') { this.spot.y = F.town.H(at.x, at.z); this.ground = this.spot.y; this.spot.add(new THREE.Vector3(0, 0, 0)); }
    if (this.def.at === 'kennel') this.spot.y = this.ground;
    this.animals = [];
    const kinds = this.def.animal === 'seal' ? ['seal', 'seal', 'seal'] : this.def.animal === 'husky' ? ['husky', 'husky', 'husky', 'husky'] : ['cow', 'horse', 'sheep', 'pig'];
    kinds.forEach((k, i) => {
      const a = i / kinds.length * Math.PI * 2;
      let m;
      if (k === 'husky') { m = makeDog({ coat: '#7a7a8e', coat2: '#f4f1ea', pointy: true, size: 2.4 }); animDog(m, 0, 'sit'); }
      else { m = makeAnimal(k); m.scale.setScalar(k === 'seal' ? 1.6 : 1.4); }
      m.position.set(this.spot.x + Math.cos(a) * (this.radius * 0.45), this.ground + 0.1, this.spot.z + Math.sin(a) * (this.radius * 0.45));
      m.rotation.y = -a + Math.PI / 2; this.add(m); this.animals.push({ m, k, hop: 0 });
    });
    // a ring on the ground to aim at
    const ring = new THREE.Mesh(new THREE.RingGeometry(this.radius - 1.2, this.radius, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.4), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(this.spot.x, this.ground + 0.4, this.spot.z); this.add(ring); this.ring = ring;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(this.radius, this.radius, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.7, 0.3), transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    pillar.position.set(this.spot.x, this.ground + 30, this.spot.z); this.add(pillar);
    this.gifts = []; this.got = 0; this.drops = 0; this.need = 3;
    S.newThing(); this.G.ui.toast('Fly over and press DROP!', 3);
  }
  canDrop() { const P = this.F.pos; return Math.hypot(P.x - this.spot.x, P.z - this.spot.z) < 110 && P.y - this.ground < 80; }
  drop() {
    const F = this.F; if (!this.canDrop()) return;
    this.drops++;
    const [c1, c2] = GIFT_COLORS[this.drops % GIFT_COLORS.length];
    const m = makePresent(1.4, c1, c2, 900 + this.drops); const g = new THREE.Group(); g.add(m); m.position.y = -0.6;
    g.position.copy(F.pos).add(new THREE.Vector3(0, -2, 0)); this.add(g);
    const v = F.fwd(new THREE.Vector3()).multiplyScalar(F.speed * 0.55); v.y = Math.min(v.y, 2) + 1;
    this.gifts.push({ g, v, spin: new THREE.Vector3(Math.random() * 4, Math.random() * 4, Math.random() * 4), state: 'fall' });
    S.whee(); F.gifts(0, 2);
  }
  update(dt, t) {
    const F = this.F;
    this.ring.material.opacity = 0.45 + Math.sin(t * 4) * 0.2;
    this.animals.forEach(a => { if (a.hop > 0) { a.hop -= dt; a.m.position.y = this.ground + 0.1 + Math.abs(Math.sin(a.hop * 10)) * 1.2; } if (a.k === 'husky') animDog(a.m, dt, a.hop > 0 ? 'happy' : 'sit'); });
    for (const p of this.gifts) {
      if (p.state !== 'fall') continue;
      p.v.y -= 16 * dt; p.v.x *= 0.995; p.v.z *= 0.995;
      p.g.position.addScaledVector(p.v, dt);
      p.g.rotation.x += p.spin.x * dt; p.g.rotation.y += p.spin.y * dt; p.g.rotation.z += p.spin.z * dt;
      const x = p.g.position.x, z = p.g.position.z, hd = Math.hypot(x - this.spot.x, z - this.spot.z);
      let gy = Math.max(F.town.H(x, z), F.def.style === 'coast' ? -1 : -3);
      if (this.def.at === 'rocks' && hd < this.radius + 2) gy = this.ground;
      if (p.g.position.y < gy + 0.6) {
        if (gy < 0.2 && F.def.style === 'coast' && !(this.def.at === 'rocks' && hd < this.radius + 2)) { p.state = 'sunk'; S.impact(p.g.position, 'soft', 6); S.snowSlide(p.g.position); p.g.visible = false; for (let i = 0; i < 20; i++) F.sparks.emit(x, 0.3, z, (Math.random() - 0.5) * 5, Math.random() * 6, (Math.random() - 0.5) * 5, 0.8, 1, '#9ab8ff', 0, 8); this.G.ui.toast('Splash! Try again'); continue; }
        p.g.position.y = gy + 0.6; p.v.y = Math.abs(p.v.y) * 0.32; p.v.x *= 0.6; p.v.z *= 0.6; p.spin.multiplyScalar(0.5);
        S.impact(p.g.position, 'present', 5);
        if (p.v.y < 1.2) {
          p.state = 'rest'; p.g.rotation.set(0, p.g.rotation.y, 0);
          if (hd < this.radius + 1.5) { this.got++; S.sparkle(p.g.position, 2); this.cheer(); this.G.ui.toast(this.got >= this.need ? 'They love them!' : `${this.got} of ${this.need}!`); }
          else this.G.ui.toast('Missed! Drop it in the ring');
        }
      }
    }
    this.G.ui.questChip(`${ICONS.gift} ${this.got}/${this.need}`);
    if (this.got >= this.need && !this.done) { this.done = true; setTimeout(() => this.finish(this.drops <= 4 ? 3 : this.drops <= 7 ? 2 : 1), 1200); }
  }
  cheer() {
    const k = this.def.animal; const p = this.spot;
    this.animals.forEach(a => a.hop = 1.2);
    if (k === 'seal') S.seal(p); else if (k === 'husky') { S.bark(p); setTimeout(() => S.howl(p), 400); } else { S.moo(p); setTimeout(() => S.neigh(p), 300); setTimeout(() => S.baa(p), 700); }
  }
  end(done) { if (done) { this.objs = this.objs.filter(o => o !== this.ring && !(o.geometry && o.geometry.type === 'CylinderGeometry')); } super.end(done); }
  targetPos() { return this.spot.clone().add(new THREE.Vector3(0, 20, 0)); }
}

// ------------------------------------------------------------------ the bell run
class BellsQuest extends Quest {
  start() {
    const F = this.F, H = F.town.H;
    const notes = [494, 494, 494, 494, 494, 494, 494, 587, 392, 440, 494, 392];
    const n = notes.length, pts = [];
    // a course of bells curving away ahead of the sleigh
    const f = F.fwd(new THREE.Vector3()); f.y = 0; f.normalize();
    let yaw = Math.atan2(f.x, f.z), p = F.pos.clone();
    for (let i = 0; i < n; i++) {
      yaw += Math.sin(i * 0.9) * 0.45;
      p = p.clone().add(new THREE.Vector3(Math.sin(yaw) * 48, 0, Math.cos(yaw) * 48));
      if (Math.hypot(p.x, p.z) > 260) { yaw += Math.PI * 0.6; }
      p.y = Math.max(H(p.x, p.z), 0) + 22 + Math.sin(i * 1.3) * 8;
      pts.push(p);
    }
    this.bells = pts.map((pos, i) => {
      const g = new Geo(820 + i, 0.03);
      g.cone(1.5, 2.2, 10, '#f2c040', T(0, 0, 0)); g.sphere(0.8, 8, 5, '#f2c040', T(0, 1.0, 0)); g.torus(1.5, 0.15, 4, 14, '#c89020', T(0, -1.05, 0, Math.PI / 2)); g.ball(0.35, 1, '#8a6010', T(0, -1.4, 0));
      const m = g.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5a3a00' }), false);
      const grp = new THREE.Group(); grp.position.copy(pos); grp.add(m);
      const rg = new Geo(840 + i, 0); rg.torus(5, 0.3, 5, 24, '#ffe080', T(0, 0, 0)); const ring = rg.mesh(MAT.glow, false); grp.add(ring);
      const h = halo(new THREE.Color(1.6, 1.3, 0.5), 12); grp.add(h);
      this.add(grp); return { grp, m, ring, h, note: notes[i], rung: false, swing: 0 };
    });
    this.i = 0; this.time = 0; this.limit = 90;
    S.newThing(); this.G.ui.toast('Fly through the bells!', 2.5);
  }
  update(dt, t) {
    const F = this.F; if (F.state !== 'fly') return;
    this.time += dt;
    const cw = F.camera.getWorldPosition(new THREE.Vector3());
    this.bells.forEach((b, i) => {
      b.ring.lookAt(cw);
      const next = i === this.i, soon = i > this.i && i <= this.i + 2;
      b.grp.visible = !b.rung || b.swing > 0;
      b.h.material.opacity = next ? 1 : soon ? 0.35 : 0.1; b.ring.visible = next || soon; b.ring.scale.setScalar(next ? 1 + Math.sin(t * 6) * 0.08 : 0.8);
      if (b.swing > 0) { b.swing -= dt; b.m.rotation.z = Math.sin(b.swing * 14) * b.swing * 0.8; if (b.swing <= 0) b.grp.visible = false; }
    });
    const b = this.bells[this.i];
    if (b && b.grp.position.distanceTo(F.pos) < 9) {
      b.rung = true; b.swing = 1.2; S.bell(b.grp.position, b.note, 1.4);
      for (let k = 0; k < 16; k++) F.sparks.emit(b.grp.position.x, b.grp.position.y, b.grp.position.z, (Math.random() - 0.5) * 7, Math.random() * 5, (Math.random() - 0.5) * 7, 0.6, 0.9, '#ffe080', 0, 2);
      this.i++;
      if (this.i >= this.bells.length) { S.bell(F.pos, 392, 1.2); S.bell(F.pos, 494, 1); S.bell(F.pos, 587, 1); this.finish(this.time < 55 ? 3 : this.time < 75 ? 2 : 1); return; }
    }
    this.G.ui.questChip(`${ICONS.bell} ${this.i}/${this.bells.length} · ${Math.floor(this.time)}s`);
    if (this.time > this.limit) this.finish(1);
  }
  targetPos() { const b = this.bells && this.bells[this.i]; return b ? b.grp.position : null; }
}

// ------------------------------------------------------------------ the Georgia Buns
class BunsQuest extends Quest {
  start() {
    const F = this.F;
    if (F.burrowBeacon) { F.burrowBeacon.g.visible = true; F.burrowBeacon.done = false; F.target = { pos: F.burrowBeacon.at, beacon: F.burrowBeacon, i: -1 }; }
    S.newThing(); this.G.ui.toast('Land on the Georgia Buns\' burrow!', 3);
  }
  update() { this.G.ui.questChip(`${ICONS.gift} The Georgia Buns`); }
  end(done) { super.end(done); if (!done && this.F.burrowBeacon) this.F.burrowBeacon.g.visible = false; }
  targetPos() { return this.F.burrowBeacon ? this.F.burrowBeacon.at : null; }
}
