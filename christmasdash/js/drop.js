// Christmas Dash: dropping presents down chimneys from the sky. Most ordinary
// houses in a town have a chimney (about two in five don't). A ring on the rooftops shows where the next
// present will land and turns green when it's lined up with one, and a little
// Christmas magic pulls a near miss in. Hits in a row climb a combo (x2 up to x5).
//
// In the story each chimney counts once and pays a candy cane (kept in
// save.towns[i].chim, so the town map can say how many are left). In Quick
// Dash and Present Drop they score points instead, and a few gold chimneys
// are worth more.
import { THREE, haloTexture, beamMaterial } from './gfx.js';
import { makePresent, GIFT_COLORS } from './models.js';
import { S } from './audio.js';
import { clamp } from './util.js';

// a four-pointed twinkle for chimneys waiting for a present
let _tw = null;
function twinkleTexture() {
  if (_tw) return _tw;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,240,190,.9)'); g.addColorStop(0.5, 'rgba(255,200,90,.25)'); g.addColorStop(1, 'rgba(255,180,60,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(255,250,220,.95)'; x.beginPath();
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 6 : 30; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  x.fill();
  _tw = new THREE.CanvasTexture(c); return _tw;
}

const G_ACC = 16;            // how fast presents fall
const COOLDOWN = 0.32;       // seconds between presents
const SIDE = new THREE.Vector3();

export class Chimneys {
  constructor(F) {
    this.F = F; this.G = F.G;
    const town = F.town, sc = F.scene;
    this.group = new THREE.Group(); sc.add(this.group);
    // each chimney's i is its house number in town (town.chimIds), so saved lists stay right
    // now that some houses have no chimney
    this.list = (town.chimneys || []).map((p, k) => ({ i: town.chimIds ? town.chimIds[k] : k, p: p.clone(), lit: false, gold: false, halo: null }));
    this.byId = new Map(this.list.map(c => [c.i, c]));
    const st = this.store();
    if (st) st.forEach(i => { const c = this.byId.get(i); if (c) c.lit = true; });
    // a soft gold glow over every chimney still waiting for a present
    const hm = new THREE.SpriteMaterial({ map: twinkleTexture(), color: new THREE.Color(1.5, 1.15, 0.5), transparent: true, depthWrite: false, depthTest: true, fog: false, sizeAttenuation: false, toneMapped: false });
    this.list.forEach(c => { const h = new THREE.Sprite(hm.clone()); h.scale.setScalar(0.035); h.position.copy(c.p).add(new THREE.Vector3(0, 2.2, 0)); h.visible = false; h.renderOrder = 5; this.group.add(h); c.halo = h; });
    // gold chimneys (Quick Dash and Present Drop): a tall golden beam
    this.beams = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 60, 12, 1, true), beamMaterial('#ffd060', 0.55, true)); m.renderOrder = 4; m.visible = false; this.group.add(m); return m; });
    // the aim ring
    const rm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 1.0), transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    this.aim = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.5, 36), rm); this.aim.rotation.x = -Math.PI / 2; this.aim.renderOrder = 9; this.aim.visible = false; this.group.add(this.aim);
    const dm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 1.0), transparent: true, opacity: 0.6, depthWrite: false, depthTest: false, toneMapped: false, fog: false });
    this.aimDot = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), dm); this.aimDot.rotation.x = -Math.PI / 2; this.aimDot.renderOrder = 9; this.aim.add(this.aimDot); this.aimDot.rotation.x = 0;
    // a sack of presents that get reused
    this.pool = []; for (let k = 0; k < 10; k++) { const [c1, c2] = GIFT_COLORS[k % GIFT_COLORS.length]; const m = makePresent(1.1, c1, c2, 950 + k); m.castShadow = false; const g = new THREE.Group(); g.add(m); m.position.y = -0.65; g.visible = false; this.group.add(g); this.pool.push({ g, on: false }); }
    this.cool = 0; this.combo = 0; this.comboT = 0; this.hits = 0; this.misses = 0; this.lined = null; this.goldN = 0;
    this.score = null; // set by a run: (points, chimney, combo) => void
  }
  // the story's list of chimneys already filled in this town
  store() { const G = this.G; if (G.run) return null; const st = G.save.towns && G.save.towns[this.F.townIdx]; if (!st) return null; st.chim = st.chim || []; return st.chim; }
  left() { return this.list.filter(c => !c.lit).length; }
  total() { return this.list.length; }
  dispose() { this.F.scene.remove(this.group); this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  // gold chimneys for the arcade modes: always three waiting, spread around town
  setGold(n) { this.goldN = n; this.refillGold(); }
  refillGold() {
    const want = this.goldN, have = this.list.filter(c => c.gold && !c.lit);
    const P = this.F.pos;
    for (let k = have.length; k < want; k++) {
      const cand = this.list.filter(c => !c.lit && !c.gold && c.p.distanceTo(P) > 70);
      if (!cand.length) break;
      cand[Math.floor(Math.random() * cand.length)].gold = true;
    }
    const gold = this.list.filter(c => c.gold && !c.lit);
    this.beams.forEach((b, k) => { const c = gold[k]; b.visible = !!c; if (c) b.position.copy(c.p).add(new THREE.Vector3(0, 30, 0)); });
  }
  // the roof or ground under a point (no margins: the real surface)
  surface(x, z) {
    const T = this.F.town; let h = Math.max(T.H(x, z), this.F.def.style === 'coast' ? 0 : -3);
    for (const b of T.boxes) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 > h) h = b.y1 - 1.2;
    return h;
  }
  // Santa tosses each present forward in an arc, so it comes down ahead of the
  // sleigh where the aim ring can be seen over the dashboard
  launch() {
    const F = this.F, f = F.fwd(new THREE.Vector3()); f.y = 0; f.normalize();
    const p = F.pos.clone().addScaledVector(f, 5).add(new THREE.Vector3(0, -2.4, 0));
    const v = f.multiplyScalar(F.speed + 8); v.y = 3 + clamp(F.pitch, -0.3, 0.3) * 10;
    return { p, v };
  }
  // where a present dropped now would come down, and which chimney it would find
  predict() {
    const { p, v } = this.launch();
    let land = null;
    for (let t = 0.05; t < 5; t += 0.05) {
      const x = p.x + v.x * t, z = p.z + v.z * t, y = p.y + v.y * t - 0.5 * G_ACC * t * t;
      if (y <= this.surface(x, z)) { land = new THREE.Vector3(x, this.surface(x, z), z); break; }
    }
    // the closest chimney still waiting that a little magic could reach
    const reach = this.assist();
    let best = null, bd = 1e9;
    for (const c of this.list) {
      if (c.lit) continue;
      const dy = p.y - (c.p.y + 0.3); if (dy < -2) continue;
      // time to come down to the chimney's top
      const a = 0.5 * G_ACC, disc = v.y * v.y + 4 * a * dy; if (disc < 0) continue; const t = (v.y + Math.sqrt(disc)) / (2 * a); if (t < 0.4) continue;
      const x = p.x + v.x * t, z = p.z + v.z * t, d = Math.hypot(x - c.p.x, z - c.p.z);
      if (d < reach && d < bd) { bd = d; best = { c, t, d }; }
    }
    return { land, best, p, v };
  }
  assist() { const U = this.G.save.upgrades || {}; return 6.5 + (U.magnet || 0) * 1.5 + (this.G.easy ? 3 : 0); }
  // can Santa drop one now? (the button shows when this is true)
  canDrop() {
    if (this.G.run && this.G.run.drops) return true;
    if (this.G.run) return false;
    // in the story: only near a chimney still waiting
    const P = this.F.pos;
    for (const c of this.list) if (!c.lit && Math.hypot(c.p.x - P.x, c.p.z - P.z) < 150 && P.y - c.p.y > -2 && P.y - c.p.y < 90) return true;
    return false;
  }
  drop() {
    if (this.cool > 0 || !this.canDrop()) return false;
    const slot = this.pool.find(s => !s.on); if (!slot) return false;
    const F = this.F, pr = this.predict();
    const v = pr.v.clone();
    let target = null;
    if (pr.best) { target = pr.best.c; const t = pr.best.t; v.x = (target.p.x - pr.p.x) / t; v.z = (target.p.z - pr.p.z) / t; }
    slot.on = true; slot.g.visible = true; slot.g.position.copy(pr.p); slot.g.rotation.set(0, Math.random() * 6, 0);
    slot.v = v; slot.target = target; slot.t = 0; slot.spin = new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6); slot.rest = 0;
    this.cool = COOLDOWN; S.whee(); F.gifts(0, 1.5);
    return true;
  }
  update(dt, flying) {
    const F = this.F, P = F.pos, cam = F.camera.getWorldPosition(new THREE.Vector3());
    this.cool -= dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    const arcade = !!(this.G.run && this.G.run.drops), near = arcade ? 380 : 150;
    // chimney glows: brighter close by, gone when filled
    for (const c of this.list) {
      if (!c.halo) continue;
      const d = c.p.distanceTo(cam), show = !c.lit && d < near;
      c.halo.visible = show;
      if (show) {
        const L = c === this.lined, tw = 1 + Math.sin(F.tsec * 3 + c.i * 1.7) * 0.18;
        c.halo.material.opacity = clamp(1.25 - d / near, 0.35, 1);
        c.halo.scale.setScalar((L ? 0.06 + Math.sin(F.tsec * 12) * 0.008 : c.gold ? 0.05 : d < 60 ? 0.04 : 0.03) * tw);
        c.halo.material.color.setRGB(L ? 0.5 : c.gold ? 1.9 : 1.5, L ? 1.9 : c.gold ? 1.5 : 1.15, L ? 0.6 : c.gold ? 0.4 : 0.5);
      }
    }
    // the aim ring
    const can = flying && this.canDrop();
    this.lined = null;
    if (can) {
      const pr = this.predict();
      if (pr.best) this.lined = pr.best.c;
      const at = this.lined ? this.lined.p : pr.land;
      if (at) {
        this.aim.visible = true; this.aim.position.set(at.x, at.y + (this.lined ? 0.6 : 0.25), at.z);
        const k = this.lined ? 1.2 + Math.sin(F.tsec * 12) * 0.12 : 1;
        this.aim.scale.setScalar(k * (this.lined ? 1.25 : 1)); this.aim.material.color.setRGB(this.lined ? 0.5 : 1.6, this.lined ? 1.9 : 1.4, this.lined ? 0.6 : 1.0);
        this.aimDot.material.color.copy(this.aim.material.color);
      } else this.aim.visible = false;
    } else this.aim.visible = false;
    this.beams.forEach(b => { if (b.visible) b.material.uniforms.k.value = 0.4 + Math.sin(F.tsec * 4) * 0.1; });
    // presents in the air
    for (const s of this.pool) {
      if (!s.on) continue;
      if (s.rest > 0) { s.rest -= dt; s.g.scale.setScalar(clamp(s.rest / 0.6, 0.01, 1)); if (s.rest <= 0) { s.on = false; s.g.visible = false; s.g.scale.setScalar(1); } continue; }
      s.t += dt; s.v.y -= G_ACC * dt;
      s.g.position.addScaledVector(s.v, dt);
      s.g.rotation.x += s.spin.x * dt; s.g.rotation.y += s.spin.y * dt; s.g.rotation.z += s.spin.z * dt;
      const g = s.g.position;
      // into a chimney?
      let hit = null;
      if (s.v.y < 0) for (const c of this.list) { if (c.lit) continue; if (Math.abs(g.x - c.p.x) < 2.2 && Math.abs(g.z - c.p.z) < 2.2 && g.y < c.p.y + 1.2 && g.y > c.p.y - 2.5) { hit = c; break; } }
      if (hit) { this.hit(hit, s); continue; }
      const sy = this.surface(g.x, g.z);
      if (g.y < sy + 0.6 || s.t > 8) {
        // landed in the snow or on a roof: a miss
        g.y = sy + 0.6; s.rest = 1.4; S.impact(g, 'soft', 4);
        for (let i = 0; i < 10; i++) F.sparks.emit(g.x, g.y, g.z, (Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4, 0.5, 0.8, '#e8eeff', 0, 6);
        this.misses++; if (this.combo > 1) this.G.ui.pop('Oops!', g, 'miss'); this.combo = 0;
      }
    }
  }
  // a friend's present landed here (playing together online): light it, no points
  lightRemote(i) {
    const c = this.byId.get(i); if (!c || c.lit) return;
    c.lit = true; if (c.halo) c.halo.visible = false; S.soot(c.p);
    for (let k = 0; k < 16; k++) this.F.sparks.emit(c.p.x, c.p.y + 0.8, c.p.z, (Math.random() - 0.5) * 5, 3 + Math.random() * 5, (Math.random() - 0.5) * 5, 0.7, 1.1, ['#e8a0ff', '#ffffff', '#ffd040'][k % 3], -0.4, 2);
    if (c.gold) { c.gold = false; this.refillGold(); }
  }
  hit(c, s) {
    const F = this.F, G = this.G, p = c.p;
    s.on = false; s.g.visible = false;
    c.lit = true; c.halo.visible = false; this.hits++;
    this.combo = Math.min(this.combo + 1, 99); this.comboT = 6;
    const mult = Math.min(5, this.combo);
    S.soot(p); S.pick(Math.min(10, this.combo - 1)); if (c.gold) S.sparkle(p, 1.8);
    for (let i = 0; i < 26; i++) F.sparks.emit(p.x, p.y + 0.8, p.z, (Math.random() - 0.5) * 5, 3 + Math.random() * 6, (Math.random() - 0.5) * 5, 0.7, 1.1, c.gold ? '#ffd040' : ['#ff5050', '#ffd040', '#60ff90', '#ffffff'][i % 4], -0.4, 2);
    const st = this.store();
    if (st) {
      if (!st.includes(c.i)) st.push(c.i);
      const canes = 1 + (mult >= 3 ? 1 : 0);
      G.save.canes += canes; G.save.canesAll += canes; G.save.magic = Math.min(1, G.save.magic + 0.05);
      G.ui.pop(`+${canes} 🍬${mult > 1 ? ' x' + mult : ''}`, p, mult > 2 ? 'big' : '');
      const left = this.left();
      if (left === 0) { G.ui.toast('Every chimney in town has a present!', 3.5); S.fanfare(); }
      else if (left % 10 === 0) G.ui.toast(`${left} chimneys left in ${F.def.name}`, 2.2);
    }
    if (this.score) this.score(c.gold ? 500 : 100 * mult, c, mult);
    if (c.gold) { c.gold = false; this.refillGold(); }
  }
}
