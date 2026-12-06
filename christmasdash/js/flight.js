// Christmas Dash: flying the sleigh. First-person from Santa's seat with the
// reindeer team out front on springy harnesses, the dashboard gifts jostling
// in turns and rolls, wind and sleigh bells that follow your speed, and
// rooftop landings that carry you into the chimney.
import { THREE, makeSky, makeSnow, Puffs, haloTexture, MAT, Geo, T, beamMaterial } from './gfx.js';
import { buildTown } from './town.js';
import { makeReindeer, animReindeer, makeSleigh, makeDash, makeSanta, animSanta, makeElfy, animElf, makePresent, GIFT_COLORS, makeTree } from './models.js';
import { S, Wind, SleighBells, Spot, setReverb, setListener, stopLoops } from './audio.js';
import { playSong, setTempo, setKey } from './music.js';
import { clamp, damp, angDiff, lerp, rand, smooth } from './util.js';
import { TOWNS } from './towns.js';
import { NAMES } from './names.js';
import { makeQuest } from './quests.js';
import { drawElfFace } from './ui.js';

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const ELFY_OFFERS = [
  { k: 'jet', text: 'Want a <b>Jingle Jet</b>? Super speed!' },
  { k: 'rain', text: 'Want some <b>candy cane rain</b>?' },
  { k: 'magnet', text: 'Want a <b>candy magnet</b>?' },
  { k: 'deer', text: 'Want <b>reindeer snacks</b>? Full boost!' },
];

export class Flight {
  constructor(G) {
    this.G = G;
    const sc = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.12, 4000);
    this.rig = new THREE.Group(); sc.add(this.rig);
    this.camHolder = new THREE.Group(); this.rig.add(this.camHolder); this.camHolder.add(this.camera);
    // dashboard and lantern in first person
    this.dash = makeDash(); this.dash.position.set(0, -1.02, -1.75); this.camera.add(this.dash); this.seatPitch = -0.11;
    const lg = new Geo(5, 0); lg.box(0.16, 0.24, 0.16, '#ffcf6a', T(0, 0.12, 0)); const lantern = lg.mesh(MAT.glow, false);
    const lf = new Geo(6, 0.02); lf.box(0.24, 0.05, 0.24, '#2a2020', T(0, 0.27, 0)); lf.box(0.24, 0.04, 0.24, '#2a2020', T(0, -0.02, 0)); lf.cyl(0.02, 0.02, 0.5, 4, '#c8a040', T(0, -0.3, 0)); lantern.add(lf.mesh(MAT.vc, false));
    lantern.visible = false;
    this.lantern = new THREE.PointLight('#ffb070', 3.2, 16, 1.6); this.lantern.position.set(0, 0.6, 0.4); this.camera.add(this.lantern);
    // the sleigh lamp: a warm glow on the team
    this.lamp = new THREE.SpotLight('#ffc080', 30, 26, 0.36, 0.6, 1.3); this.lamp.position.set(0, 1.3, 0.5); this.lamp.target.position.set(0, -1.4, -7); this.camera.add(this.lamp, this.lamp.target);
    // the whole sleigh with Santa, for landings, takeoffs and the title
    this.sleigh = makeSleigh(); sc.add(this.sleigh); this.sleigh.visible = false;
    this.santa = makeSanta(); this.santa.scale.setScalar(0.9); sc.add(this.santa); this.santa.visible = false;
    // the team
    this.deer = [];
    const anchors = [[-0.8, -8.9, -1.25], [0.8, -8.9, -1.25], [-0.8, -4.9, -1.38], [0.8, -4.9, -1.38]];
    anchors.forEach(([x, z, y], i) => { const d = makeReindeer(10 + i); d.scale.setScalar(1.1); d.userData.anchor = new THREE.Vector3(x, y, z); sc.add(d); this.deer.push(d); });
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
    this.reins = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#d8a840' })); this.reins.frustumCulled = false; sc.add(this.reins);
    // lights
    this.hemi = new THREE.HemisphereLight('#7a7cff', '#1a1640', 1.1); sc.add(this.hemi);
    this.moon = new THREE.DirectionalLight('#b8c4ff', 1.5); this.moon.castShadow = true;
    const sh = this.moon.shadow; sh.mapSize.set(G.gfx.shadowSize, G.gfx.shadowSize); sh.camera.left = -90; sh.camera.right = 90; sh.camera.top = 90; sh.camera.bottom = -90; sh.camera.near = 1; sh.camera.far = 600; sh.bias = -0.0008; sh.normalBias = 0.4;
    sc.add(this.moon); sc.add(this.moon.target);
    this.snow = makeSnow(this.G.gfx.tier === 'low' ? 1600 : 2600, 120); sc.add(this.snow);
    this.sparks = new Puffs(sc, 400, true);
    // Elfy
    this.elfyObj = makeElfy(); this.elfyObj.visible = false; sc.add(this.elfyObj);
    this.elfyHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(0.4, 1.6, 0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.elfyHalo.scale.setScalar(14); sc.add(this.elfyHalo); this.elfyHalo.visible = false;
    this.elfyDash = makeElfy(); this.elfyDash.scale.setScalar(0.42); this.elfyDash.position.set(0.95, 0.18, -0.05); this.elfyDash.rotation.y = -0.5; this.elfyDash.visible = false; this.dash.add(this.elfyDash);
    this.town = null; this.townIdx = -1;
    this.state = 'off';
    this.pos = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.bank = 0; this.speed = 24;
    this.stamina = 1; this.rollT = 0; this.rollDir = 1; this.dashT = 0; this.jetT = 0; this.magnetT = 0; this.shake = 0; this.combo = 0; this.comboT = 0;
    this.fov = 70; this.elfyT = 30 + Math.random() * 30; this.elfy = null;
    this.beacons = []; this.tsec = 0;
  }
  // ---------------------------------------------------------------- town
  loadTown(i) {
    if (this.townIdx === i && this.town) return;
    if (this.town) { this.town.dispose(); this.beacons.forEach(b => this.scene.remove(b.g)); this.beacons = []; if (this.gate) { this.scene.remove(this.gate); this.gate = null; } if (this.skyObj) this.scene.remove(this.skyObj); }
    stopLoops(l => l instanceof Spot);
    const def = TOWNS[i];
    this.def = def; this.townIdx = i;
    this.skyObj = makeSky(def.sky); this.scene.add(this.skyObj);
    this.scene.fog = new THREE.FogExp2(def.fog.color, def.fog.density);
    this.hemi.color.set(def.hemi[0]); this.hemi.groundColor.set(def.hemi[1]); this.hemi.intensity = def.hemi[2];
    this.moon.color.set(def.moon[0]); this.moon.intensity = def.moon[1];
    this.moonDir = new THREE.Vector3(...def.sky.moonDir).normalize();
    this.town = buildTown(def, this.scene);
    this.town.camRef = this.camera;
    if (this.town.water) this.town.water.material.uniforms.fogColor.value.set(def.fog.color);
    // beacons over each house on the list
    this.town.houses.forEach((h, k) => this.beacons.push(this.makeBeacon(h, k)));
    if (this.town.landmarks.burrow) { const b = this.town.landmarks.burrow; this.burrowBeacon = this.makeBeacon({ roofTop: b.roofTop, chimney: b.chimney, ry: 0, burrow: true }, 99); this.burrowBeacon.g.visible = false; this.beacons.push(this.burrowBeacon); }
    this.refreshDelivered();
    // the town tree gets its own light (dark until it's decorated)
    const tr = this.town.landmarks.tree;
    if (tr) {
      this.treeLight = new THREE.PointLight('#ffc070', 0, 70, 1.4); this.treeLight.position.copy(tr.pos).add(new THREE.Vector3(0, 8, 0)); this.town.group.add(this.treeLight);
      const tq = def.quests.find(q => q.type === 'tree');
      if (tq && this.G.save.towns[i].quests[tq.id] != null) this.lightTownTree(true);
    } else this.treeLight = null;
    // sounds of the town
    this.spots = [];
    if (def.style === 'coast') for (let x = -200; x <= 200; x += 100) this.spots.push(new Spot('sea', [x, 1, 165], { ref: 30, level: 0.9, wet: 0.3 }));
    if (def.style === 'country') for (let z = -200; z <= 200; z += 100) this.spots.push(new Spot('stream', [-150 + Math.sin(z * 0.011) * 40, 0, z], { ref: 20, level: 0.5, wet: 0.3 }));
    if (this.town.landmarks.clock) this.spots.push(new Spot('chimes', [this.town.landmarks.clock.x, this.town.landmarks.clock.y - 20, this.town.landmarks.clock.z], { ref: 20, level: 0.6 }));
    this.ambT = 6;
  }
  makeBeacon(h, k) {
    const g = new THREE.Group();
    const ringG = new Geo(70 + k, 0); ringG.torus(5.2, 0.45, 6, 28, '#ffd04a', T(0, 0, 0)); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ringG.ball(0.55, 0, i % 2 ? '#ff5050' : '#60ff90', T(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0)); }
    const ring = ringG.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15), fog: false }), false); g.add(ring);
    const gift = makePresent(2.2, '#d42636', '#ffd04a', 7); gift.position.y = 8; gift.castShadow = false; g.add(gift);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.6, 90, 14, 1, true), beamMaterial('#ffc860', 0.5, true));
    pillar.position.y = 45; pillar.renderOrder = 4; g.add(pillar);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(0.9, 0.6, 0.25), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.setScalar(16); g.add(halo);
    const at = h.roofTop.clone().add(new THREE.Vector3(0, 8, 0));
    g.position.copy(at); this.scene.add(g);
    // a golden star that marks a house already delivered
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: new THREE.Color(1.8, 1.5, 0.7), transparent: true, depthWrite: false, fog: false })); star.scale.setScalar(4); star.position.copy(h.chimney).add(new THREE.Vector3(0, 3, 0)); star.visible = false; this.scene.add(star);
    return { g, ring, gift, pillar, halo, house: h, k, at, star };
  }
  refreshDelivered() {
    const st = this.G.save.towns[this.townIdx];
    this.beacons.forEach(b => {
      if (b.house.burrow) { b.done = !!st.quests[this.def.quests[2].id]; b.g.visible = !b.done && this.questActive('buns'); b.star.visible = b.done; return; }
      const done = st.houses[b.house.id] != null; b.done = done; b.g.visible = !done; b.star.visible = done;
      if (b.house.windows) b.house.windows.material.color.setScalar(done ? 0.28 : 2.4);
    });
  }
  lightTownTree(quiet) {
    const tr = this.town.landmarks.tree; if (!tr || tr.lit) return;
    tr.lit = true; this.town.group.remove(tr.obj);
    const lit = makeLitTree(tr.h); lit.position.copy(tr.obj.position); this.town.group.add(lit); tr.obj = lit;
    if (this.treeLight) this.treeLight.intensity = 60;
    this.town.anim.push(t => { if (lit.userData.glow) lit.userData.glow.material.color.setScalar(1.6 + Math.sin(t * 3) * 0.5); });
  }
  questActive(type) { return this.quest && this.quest.type === type; }
  // ---------------------------------------------------------------- modes
  enter(o = {}) {
    const G = this.G;
    this.loadTown(o.town ?? G.save.town);
    G.gfx.use(this.scene, this.camera, { bloom: 0.62, radius: 0.55, threshold: 0.78, exposure: 1.2 });
    setReverb({ decay: 2.4, wet: 0.22, bright: 0.35, pre: 0.04 });
    if (!this.wind) { this.wind = new Wind(); this.bells = new SleighBells(); }
    playSong(this.def.song, { fade: 1.2 });
    this.targetIdx = this.pickDefaultTarget();
    G.ui.mode('flight'); this.refreshHud();
    this.elfyClear();
    if (o.from === 'title') this.startAttract();
    else if (o.from === 'house') this.startTakeoff(o.house);
    else if (o.from === 'town') this.startFresh(true);
    else this.startFresh(false);
  }
  exit() { this.state = 'off'; if (this.wind) this.wind.mute(); this.bells && this.bells.set(0); this.G.ui.reticle(0, 0, false); this.G.ui.arrow(0, 0, 0, false); }
  startFresh(arrive) {
    const s = this.def.start;
    this.pos.set(s[0], s[1], s[2]); this.yaw = this.def.startYaw || 0; this.pitch = -0.08; this.bank = 0; this.speed = 24;
    this.firstPerson(); this.state = 'fly'; this.snapDeer();
    if (arrive) { this.G.ui.toast(`${this.def.name} · ${this.def.kind}`, 3); S.chime(); }
  }
  firstPerson() { this.dash.visible = true; this.sleigh.visible = false; this.santa.visible = false; this.camHolder.position.set(0, 0, 0); this.camHolder.quaternion.identity(); this.camera.position.set(0, 0, 0); this.camera.quaternion.identity(); this.camera.rotation.x = this.seatPitch; }
  snapDeer() { this.applyRig(); this.deer.forEach(d => { d.position.copy(this.rig.localToWorld(d.userData.anchor.clone())); d.quaternion.copy(this.rig.quaternion).multiply(_q.setFromAxisAngle(UP, Math.PI)); }); }
  applyRig() { this.rig.position.copy(this.pos); this.rig.rotation.set(this.pitch, this.yaw, this.bank + this.spin(), 'YXZ'); this.rig.updateMatrixWorld(true); }
  spin() { if (this.rollT <= 0) return 0; const k = 1 - this.rollT / 0.75; return -this.rollDir * Math.PI * 2 * smooth(k); }
  fwd(out = new THREE.Vector3()) { return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  // title screen: the sleigh circles the town and the camera follows
  startAttract() {
    this.state = 'attract'; this.attT = 0;
    this.dash.visible = false; this.sleigh.visible = true; this.santa.visible = true;
    this.pos.set(150, 46, 0); this.yaw = 0; this.speed = 20;
    this.snapDeer();
  }
  play() { // from the title into first person
    if (this.state !== 'attract') return;
    this.state = 'swoop'; this.swT = 0;
    this.swFrom = this.camera.getWorldPosition(new THREE.Vector3()); this.swFromQ = this.camera.getWorldQuaternion(new THREE.Quaternion());
  }
  // ---------------------------------------------------------------- per frame
  update(dt, t) {
    const G = this.G; this.tsec = t;
    if (!this.town) return;
    const ui = G.ui, inp = G.input;
    if (this.state === 'fly') this.fly(dt, inp, ui);
    else if (this.state === 'attract') this.attract(dt);
    else if (this.state === 'swoop') this.swoop(dt);
    else if (this.state === 'landing') this.landing(dt);
    else if (this.state === 'takeoff') this.takeoff(dt);
    else if (this.state === 'gate') this.gateFly(dt);
    // deer follow on springs
    this.updateDeer(dt);
    // world
    const cw = this.camera.getWorldPosition(_v2);
    this.skyObj.update({ position: cw }, t);
    this.snow.update({ position: cw }, t);
    this.town.update(t, dt, { position: cw });
    this.moon.target.position.copy(this.pos); this.moon.position.copy(this.pos).addScaledVector(this.moonDir, 260);
    this.sparks.update(dt);
    this.beacons.forEach((b, k) => {
      if (!b.g.visible) return;
      const sel = this.target && this.target.beacon === b;
      b.ring.lookAt(cw); b.gift.rotation.y = t * 1.5; b.gift.position.y = 8 + Math.sin(t * 2 + k) * 0.5;
      const s = sel ? 1.25 + Math.sin(t * 5) * 0.08 : 1; b.ring.scale.setScalar(s);
      b.pillar.material.uniforms.k.value = sel ? 0.32 : 0.14;
      const near = b.g.position.distanceTo(cw); b.halo.material.opacity = (sel ? 0.9 : 0.5) * clamp((near - 12) / 40, 0.15, 1); b.ring.material.color.setScalar(clamp(near / 60, 0.55, 1.15));
    });
    if (this.gate) { this.gate.lookAt(cw); this.gate.rotation.z = t * 0.5; }
    if (this.quest) this.quest.update(dt, t);
    // listener at the camera
    const f = _v.set(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(_q)), u = new THREE.Vector3(0, 1, 0).applyQuaternion(_q);
    setListener(cw.x, cw.y, cw.z, f.x, f.y, f.z, u.x, u.y, u.z);
    // town sounds: clock bells, foghorn
    this.ambT -= dt;
    if (this.ambT <= 0) {
      this.ambT = 25 + Math.random() * 25;
      const L = this.town.landmarks;
      const r = Math.random();
      if (r < 0.4 && L.clock) S.clockBells(L.clock, 4);
      else if (r < 0.7 && L.lighthouse) S.foghorn(L.lighthouse);
      else if (L.church) S.bell(L.church, 523, 1.2);
      if (Math.random() < 0.4) { const s = this.town.spots[Math.floor(Math.random() * this.town.spots.length)]; if (s) S.bark(s, Math.random() < 0.5); }
    }
  }
  fly(dt, inp, ui) {
    const G = this.G, st = G.save.settings;
    // ---- steering
    let sx = 0, sy = 0, steering = false;
    const p = inp.held;
    const W = innerWidth, H = innerHeight, cy = H * 0.44;
    if (p) {
      const k = 0.19 * Math.min(W, H) / (st.sens || 1);
      sx = clamp((p.x - W / 2) / k, -1, 1); sy = clamp(-(p.y - cy) / k, -1, 1);
      const dz = 0.07; sx = Math.abs(sx) < dz ? 0 : sx; sy = Math.abs(sy) < dz ? 0 : sy;
      steering = true; ui.reticle(p.x, p.y, true);
    } else ui.reticle(0, 0, false);
    const ax = inp.axis();
    if (ax.x || ax.y) { sx = ax.x; sy = ax.y; steering = true; }
    // Easy Flight: the sleigh flies itself to the picked place
    if (G.easy && !steering && this.target) { const a = this.autopilot(); sx = a.sx; sy = a.sy; }
    this.steer = sx;
    // ---- speed
    const boost = (ui.hold.boost.held || inp.key('Space')) && this.stamina > 0.02;
    const brake = ui.hold.brake.held || inp.key('KeyZ', 'ShiftLeft');
    if (boost && !this.wasBoost) S.boost();
    this.wasBoost = boost;
    if (boost) this.stamina = Math.max(0, this.stamina - dt * 0.22); else this.stamina = Math.min(1, this.stamina + dt * 0.07);
    if (this.dashT > 0) this.dashT -= dt; if (this.jetT > 0) this.jetT -= dt; if (this.magnetT > 0) this.magnetT -= dt;
    let vt = this.dashT > 0 ? 54 : this.jetT > 0 ? 50 : boost ? 40 : brake ? 12 : 24;
    if (G.easy && !steering && this.target && this.targetDist < 90 && !boost) vt = Math.min(vt, 18);
    this.speed = damp(this.speed, vt, boost || this.dashT > 0 ? 2.2 : 1.4, dt);
    // ---- turning
    const rate = 1.08 * (0.78 + 0.22 * clamp(24 / this.speed, 0.5, 1.4));
    this.yaw += -sx * rate * dt;
    this.pitch = damp(this.pitch, sy * 0.6, 2.6, dt);
    this.bank = damp(this.bank, -sx * 0.62, 3, dt);
    // ---- barrel roll
    if (this.rollT > 0) { this.rollT -= dt; this.pos.addScaledVector(_v.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), this.rollDir * dt * 9); }
    // ---- move
    const fv = this.fwd(_v);
    this.pos.addScaledVector(fv, this.speed * dt);
    // ---- keep off the ground and under the clouds
    const gy = Math.max(this.town.H(this.pos.x, this.pos.z), this.def.style === 'coast' ? 0 : -3);
    const minY = gy + 5;
    if (this.pos.y < minY) { this.pos.y = damp(this.pos.y, minY, 10, dt); if (this.pitch < 0.12) this.pitch = damp(this.pitch, 0.2, 6, dt); }
    if (this.pos.y > 175) this.pitch = Math.min(this.pitch, -0.12);
    // ---- soft edge of the world: the sleigh turns home
    const d = Math.hypot(this.pos.x, this.pos.z), R = 360;
    if (d > R) { const want = Math.atan2(this.pos.x, this.pos.z); this.yaw += clamp(angDiff(this.yaw, want), -1, 1) * dt * clamp((d - R) / 40, 0, 2.5); if (d > R + 40 && !this.edgeToast) { ui.toast('Turning back to town'); this.edgeToast = true; } } else this.edgeToast = false;
    // ---- bumps: bounce along, never stop
    this.collide();
    this.applyRig();
    // ---- camera feel
    this.fov = damp(this.fov, this.dashT > 0 ? 90 : this.jetT > 0 ? 86 : boost ? 80 : brake ? 64 : 70, 3, dt);
    this.camera.fov = this.fov; this.camera.updateProjectionMatrix();
    this.shake = Math.max(0, this.shake - dt * 2);
    const sk = this.shake * 0.25 + (boost || this.dashT > 0 ? 0.02 : 0);
    this.camera.position.set((Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk + Math.sin(this.tsec * 7) * 0.012, 0);
    this.jostle(dt, sx);
    // ---- dash sparkles
    if (this.dashT > 0 || this.jetT > 0) for (let i = 0; i < 3; i++) { const b = this.rig.localToWorld(_v2.set((Math.random() - 0.5) * 3, -1.5, 2 + Math.random() * 2)); this.sparks.emit(b.x, b.y, b.z, (Math.random() - 0.5) * 2, Math.random(), (Math.random() - 0.5) * 2, 0.5, 1.2, ['#ff5050', '#ffd040', '#60ff90', '#60a0ff', '#ff70d0'][Math.floor(Math.random() * 5)], -0.2); }
    // ---- sound
    this.wind.set(this.speed, sx);
    const lead = this.deer[0].position;
    this.bells.set(this.speed / 24 * 2.4, [lead.x, lead.y, lead.z]);
    setTempo(this.dashT > 0 ? 1.15 : 1); setKey(this.dashT > 0 ? 2 : 0);
    // ---- collect candy canes
    this.canes(dt);
    // ---- landing rings, gate
    this.targetDist = this.target ? this.pos.distanceTo(this.target.pos) : 999;
    for (const b of this.beacons) {
      if (!b.g.visible || b.done) continue;
      if (this.pos.distanceTo(b.g.position) < 10) { this.startLanding(b); return; }
    }
    if (this.gate && this.pos.distanceTo(this.gate.position) < 16) { this.startGate(); return; }
    // ---- Elfy
    this.updateElfy(dt);
    // ---- HUD
    ui.setMeters(G.save.magic, this.stamina);
    ui.setFlightButtons({ dash: G.save.magic >= 1 && this.dashT <= 0, drop: this.quest && this.quest.canDrop && this.quest.canDrop(), boostEmpty: this.stamina < 0.05 });
    this.edgeArrow();
    this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
  }
  autopilot() {
    const T_ = this.target.pos, dx = T_.x - this.pos.x, dz = T_.z - this.pos.z, hd = Math.hypot(dx, dz);
    const want = Math.atan2(-dx, -dz), err = angDiff(this.yaw, want);
    let sx = clamp(-err * 1.8, -1, 1);
    let alt = hd > 80 ? Math.max(this.town.H(this.pos.x, this.pos.z) + 40, T_.y + 25) : T_.y;
    // look ahead for anything tall
    const fv = this.fwd(_v);
    for (const dist of [18, 32, 48]) { const px = this.pos.x + fv.x * dist, pz = this.pos.z + fv.z * dist; const h = this.obstacleHeight(px, pz); if (h > 0) alt = Math.max(alt, h + 8); }
    let sy = clamp((alt - this.pos.y) * 0.07, -1, 1);
    return { sx, sy };
  }
  obstacleHeight(x, z) {
    let h = 0;
    for (const b of this.town.boxes) if (x > b.x0 - 3 && x < b.x1 + 3 && z > b.z0 - 3 && z < b.z1 + 3) h = Math.max(h, b.y1);
    for (const c of this.town.cyls) if (Math.hypot(x - c.x, z - c.z) < c.r + 3) h = Math.max(h, c.y1);
    return h;
  }
  collide() {
    const r = 2.4, P = this.pos;
    let hit = null;
    for (const b of this.town.boxes) {
      if (P.x < b.x0 - r || P.x > b.x1 + r || P.z < b.z0 - r || P.z > b.z1 + r || P.y > b.y1 + r || P.y < b.y0 - r) continue;
      const cx = clamp(P.x, b.x0, b.x1), cy = clamp(P.y, b.y0, b.y1), cz = clamp(P.z, b.z0, b.z1);
      const dx = P.x - cx, dy = P.y - cy, dz = P.z - cz, dd = Math.hypot(dx, dy, dz);
      if (dd < r) {
        let n; if (dd > 0.001) n = new THREE.Vector3(dx / dd, dy / dd, dz / dd); else n = new THREE.Vector3(0, 1, 0);
        P.addScaledVector(n, r - dd + 0.05); hit = n;
      }
    }
    for (const c of this.town.cyls) {
      if (P.y > c.y1 + r) continue;
      const dx = P.x - c.x, dz = P.z - c.z, dd = Math.hypot(dx, dz);
      if (dd < c.r + r) {
        if (P.y > c.y1 - 1) { P.y = c.y1 + r; hit = new THREE.Vector3(0, 1, 0); continue; }
        const n = new THREE.Vector3(dx / (dd || 1), 0, dz / (dd || 1)); P.addScaledVector(n, c.r + r - dd + 0.05); hit = n;
      }
    }
    if (hit) this.bounce(hit);
  }
  bounce(n) {
    const f = this.fwd(new THREE.Vector3());
    const dot = f.dot(n);
    if (dot < 0) f.addScaledVector(n, -dot * 1.7).normalize();
    this.yaw = Math.atan2(-f.x, -f.z); this.pitch = clamp(Math.asin(clamp(f.y, -1, 1)), -0.5, 0.5);
    if (this.dashT <= 0 && this.jetT <= 0) this.speed *= 0.9;
    const now = this.tsec;
    if (!this.lastBoing || now - this.lastBoing > 0.35) {
      this.lastBoing = now; S.boing(this.pos); this.shake = 0.8;
      for (let i = 0; i < 16; i++) this.sparks.emit(this.pos.x, this.pos.y - 1, this.pos.z, (Math.random() - 0.5) * 8, Math.random() * 5, (Math.random() - 0.5) * 8, 0.45, 0.8, '#ffe8a0', 0.1, 4);
      this.gifts(0, 3);
    }
  }
  roll() {
    if (this.state !== 'fly' || this.rollT > 0) return;
    this.rollT = 0.75; this.rollDir = this.steer < -0.15 ? -1 : 1; S.whee(); this.gifts(0, 4);
    for (let i = 0; i < 20; i++) { const b = this.rig.localToWorld(_v2.set((Math.random() - 0.5) * 4, -1.2, 1)); this.sparks.emit(b.x, b.y, b.z, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0.5, 1, '#fff', 0, 0.5); }
  }
  dashGo() {
    if (this.state !== 'fly' || this.G.save.magic < 1 || this.dashT > 0) return;
    this.G.save.magic = 0; this.dashT = 9; this.magnetT = Math.max(this.magnetT, 9); S.dash(); this.G.ui.toast('CHRISTMAS DASH!', 2); this.G.persist();
  }
  // gifts on the dashboard bounce with every turn, roll and bump
  gifts(sx, kick) { for (const g of this.dash.userData.gifts) { g.vy += kick * (0.6 + Math.random() * 0.6); g.vr += (Math.random() - 0.5) * kick * 3; g.vx += (Math.random() - 0.5) * kick * 0.5; } }
  jostle(dt, sx) {
    for (const g of this.dash.userData.gifts) {
      const ax = sx * this.speed * 0.012 + (this.rollT > 0 ? this.rollDir * 0.6 : 0);
      g.vx += (-g.ox * 90 - g.vx * 7 + ax * 8) * dt; g.vy += (-g.oy * 90 - g.vy * 6) * dt; g.vr += (-g.rz * 70 - g.vr * 6 - ax * 6) * dt;
      g.ox += g.vx * dt; g.oy = Math.max(0, g.oy + g.vy * dt); if (g.oy === 0 && g.vy < 0) g.vy *= -0.4; g.rz += g.vr * dt;
      g.obj.position.x = g.x + clamp(g.ox, -0.1, 0.1); g.obj.position.y = g.y0 + g.oy * 0.35; g.obj.rotation.z = clamp(g.rz, -0.4, 0.4);
    }
  }
  updateDeer(dt) {
    // the team holds its place ahead of the sleigh and leans into turns
    const flip = _q.setFromAxisAngle(UP, Math.PI);
    const ground = this.state === 'parked';
    const yawRate = this.prevYaw == null ? 0 : angDiff(this.prevYaw, this.yaw) / Math.max(dt, 1e-3); this.prevYaw = this.yaw;
    const pitchRate = this.prevPitch == null ? 0 : (this.pitch - this.prevPitch) / Math.max(dt, 1e-3); this.prevPitch = this.pitch;
    const flying = this.state === 'fly' || this.state === 'attract' || this.state === 'swoop' || this.state === 'gate';
    this.deer.forEach((d, i) => {
      const u = d.userData;
      if (flying) {
        const lead = i < 2 ? 1.6 : 1.0;
        const tx = u.anchor.x - clamp(yawRate, -1.5, 1.5) * 1.3 * lead, ty = u.anchor.y + clamp(pitchRate, -1, 1) * 0.35 * lead + Math.sin(this.tsec * 2.2 + i) * 0.06;
        if (!u.lo) u.lo = u.anchor.clone();
        const k = 1 - Math.exp(-3.5 * dt);
        u.lo.x += (tx - u.lo.x) * k; u.lo.y += (ty - u.lo.y) * k; u.lo.z = u.anchor.z;
        d.position.copy(this.rig.localToWorld(u.lo.clone()));
        const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch * 0.5, this.yaw + clamp(yawRate, -1.5, 1.5) * 0.35, this.bank * 0.7, 'YXZ')).multiply(flip);
        d.quaternion.slerp(lean, 1 - Math.exp(-8 * dt));
      } else {
        const a = this.parkDeerPos(i, this.rig.localToWorld(u.anchor.clone()));
        d.position.lerp(a, 1 - Math.exp(-10 * dt));
        const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.yaw, 0, 'YXZ')).multiply(flip);
        d.quaternion.slerp(want, 1 - Math.exp(-6 * dt));
        u.lo = null;
      }
      animReindeer(d, dt, this.parkedRate ?? Math.max(0.6, this.speed / 24), ground);
    });
    // reins from the sleigh to the team
    const r = this.reins.geometry.attributes.position, A = this.deer;
    const s1 = this.rig.localToWorld(_v.set(-0.45, -0.95, -1.95)), s2 = this.rig.localToWorld(_v2.set(0.45, -0.95, -1.95));
    const h = i => A[i].position.clone().add(new THREE.Vector3(0, 0.05, 0));
    const pts = [s1, h(2), s2, h(3), h(2), h(0), h(3), h(1)];
    pts.forEach((p, i) => r.setXYZ(i, p.x, p.y, p.z)); r.needsUpdate = true;
  }
  parkDeerPos(i, def) {
    if (!this.park) return def;
    return this.park.deer[i] || def;
  }
  // ---------------------------------------------------------------- canes
  canes(dt) {
    const G = this.G, P = this.pos;
    const reach = this.rollT > 0 || this.dashT > 0 ? 8 : 5.2, mag = this.magnetT > 0 ? 34 : 0;
    for (const c of this.town.canes) {
      if (c.taken) continue;
      const dx = c.x - P.x, dy = c.y - P.y, dz = c.z - P.z, d = Math.hypot(dx, dy, dz);
      if (mag && d < mag) { const k = Math.min(1, dt * 6); c.x -= dx * k; c.y -= dy * k; c.z -= dz * k; }
      if (d < reach) {
        c.taken = true; c.back = 80;
        S.pick(this.combo); this.combo++; this.comboT = 2;
        if (G.save.magic < 1) G.save.magic = Math.min(1, G.save.magic + 0.05);
        if (G.save.magic >= 1 && !this.magicToast) { this.magicToast = true; G.ui.toast('Candy magic full! Press DASH', 2.5); S.newThing(); }
        if (G.save.magic < 1) this.magicToast = false;
        for (let i = 0; i < 10; i++) this.sparks.emit(c.x, c.y, c.z, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, 0.5, 0.7, i % 2 ? '#ff4050' : '#ffffff', 0, 2);
        if (this.quest && this.quest.onCane) this.quest.onCane(c);
        if (c.orig) { c.x = c.orig[0]; c.y = c.orig[1]; c.z = c.orig[2]; }
      }
    }
  }
  // ---------------------------------------------------------------- the paper list
  listItems() {
    const st = this.G.save.towns[this.townIdx], def = this.def, items = [];
    const delivered = Object.keys(st.houses).length;
    def.houses.forEach((h, k) => items.push({ label: `${h.kid}`, done: st.houses[h.id] != null, stars: st.houses[h.id], kind: 'house', k, pos: this.town.houses[k].roofTop.clone().add(new THREE.Vector3(0, 8, 0)), beacon: this.beacons[k] }));
    def.quests.forEach((q, k) => {
      if (delivered < q.after) return;
      items.push({ label: q.title, quest: true, done: st.quests[q.id] != null, stars: st.quests[q.id], isNew: st.quests[q.id] == null && !(st.seen || {})[q.id], kind: 'quest', q, k });
    });
    if (delivered >= 5) items.push({ label: this.townIdx < 2 ? `Fly to ${TOWNS[this.townIdx + 1].name} →` : 'Fly home to the North Pole →', quest: true, kind: 'gate', done: false, pos: this.gatePos() });
    return items;
  }
  gatePos() { return new THREE.Vector3(0, 95, -300); }
  refreshHud() {
    const G = this.G, items = this.listItems();
    const st = G.save.towns[this.townIdx];
    const delivered = Object.keys(st.houses).length;
    items.forEach((it, i) => it.sel = this.target && this.target.i === i);
    G.ui.renderList(items, { title: this.def.name, count: `${delivered}/5` }, G.listMini);
    G.ui.setEasy(G.easy);
    this.items = items;
    // the gate appears once every house is delivered
    if (delivered >= 5 && !this.gate) this.makeGate();
  }
  pickDefaultTarget() {
    const items = this.listItems(); let best = -1, bd = 1e9;
    items.forEach((it, i) => { if (it.kind === 'house' && !it.done) { const d = it.pos.distanceTo(this.pos.lengthSq() ? this.pos : new THREE.Vector3(...this.def.start)); if (d < bd) { bd = d; best = i; } } });
    if (best < 0) best = items.findIndex(it => it.kind === 'gate');
    this.target = best >= 0 ? { ...items[best], i: best } : null;
    return best;
  }
  pick(i) {
    const it = (this.items || this.listItems())[i]; if (!it) return;
    if (it.kind === 'quest') {
      const st = this.G.save.towns[this.townIdx]; st.seen = st.seen || {}; st.seen[it.q.id] = true;
      if (!this.quest || this.quest.def.id !== it.q.id) { this.startQuest(it.q); }
      return;
    }
    this.target = { ...it, i };
    this.refreshHud();
  }
  startQuest(q) {
    if (this.quest) this.quest.end(false);
    this.quest = makeQuest(q, this);
    this.quest.start();
    this.refreshDelivered();
    this.refreshHud();
  }
  questDone(q, stars) {
    const G = this.G, st = G.save.towns[this.townIdx];
    const prev = st.quests[q.def.id] || 0;
    st.quests[q.def.id] = Math.max(prev, stars);
    G.persist();
    this.quest = null;
    this.refreshDelivered();
    G.questCard(q.def, stars, () => { this.target = null; this.pickDefaultTarget(); this.refreshHud(); });
  }
  edgeArrow() {
    const ui = this.G.ui;
    let tp = this.quest && this.quest.targetPos ? this.quest.targetPos() : this.target ? this.target.pos : null;
    if (!tp) { ui.arrow(0, 0, 0, false); return; }
    const v = tp.clone().project(this.camera);
    const behind = v.z > 1;
    const W = innerWidth, H = innerHeight;
    let x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
    const on = !behind && x > 40 && x < W - 40 && y > 60 && y < H - 60;
    if (on) { ui.arrow(0, 0, 0, false); return; }
    if (behind) { x = W - x; y = H - y; }
    const cx = W / 2, cy = H / 2; let dx = x - cx, dy = y - cy; if (behind && Math.abs(dy) < 1) dy = 1;
    const m = Math.max(Math.abs(dx) / (W / 2 - 70), Math.abs(dy) / (H / 2 - 90)) || 1;
    ui.arrow(cx + dx / m, cy + dy / m, Math.atan2(dy, dx) + Math.PI / 2, true);
  }
  // ---------------------------------------------------------------- Elfy
  updateElfy(dt) {
    const e = this.elfy;
    if (!e) {
      this.elfyT -= dt;
      if (this.elfyT <= 0) this.spawnElfy();
      return;
    }
    if (e.state === 'perch') {
      e.t -= dt; animElf(this.elfyObj, dt, 'wave');
      this.elfyObj.lookAt(this.pos.x, this.elfyObj.position.y, this.pos.z);
      e.call -= dt; if (e.call <= 0) { e.call = 3.5; S.elfyCall(this.elfyObj.position); }
      if (this.pos.distanceTo(this.elfyObj.position) < 15) this.elfyBoard();
      else if (e.t <= 0) this.elfyClear(true);
    } else if (e.state === 'dash') {
      e.t -= dt; animElf(this.elfyDash, dt, 'wave');
      if (this.G.input.key('KeyE', 'Enter')) this.elfyTake();
      if (e.t <= 0) { this.G.ui.hideBubble(); this.elfyClear(true); S.elfHee(null); }
    }
  }
  spawnElfy() {
    // pick a perch ahead of the sleigh, not too near, not too far
    const f = this.fwd(new THREE.Vector3()); f.y = 0; f.normalize();
    const cands = this.town.perches.filter(p => { const d = _v.copy(p).sub(this.pos); const hd = Math.hypot(d.x, d.z); if (hd < 60 || hd > 170) return false; d.y = 0; d.normalize(); return d.dot(f) > 0.65; });
    if (!cands.length) { this.elfyT = 6; return; }
    const p = cands[Math.floor(Math.random() * cands.length)];
    this.elfyObj.position.copy(p); this.elfyObj.scale.setScalar(3); this.elfyObj.visible = true;
    this.elfyHalo.position.copy(p).add(new THREE.Vector3(0, 2, 0)); this.elfyHalo.visible = true;
    this.elfy = { state: 'perch', t: 28, call: 0 };
  }
  elfyBoard() {
    const offer = ELFY_OFFERS[Math.floor(Math.random() * ELFY_OFFERS.length)];
    this.elfy = { state: 'dash', t: 8, offer };
    this.elfyObj.visible = false; this.elfyHalo.visible = false; this.elfyDash.visible = true;
    S.elfHee(null); this.G.save.elfy++; this.G.persist();
    this.G.ui.bubble(`<b>${NAMES.elfy}:</b> ${offer.text}`, 'YES!', () => this.elfyTake(), c => drawElfFace(c, { tunic: '#2a9a54', hat: '#2a9a54', scarf: '#d42636', freckles: true }));
  }
  elfyTake() {
    if (!this.elfy || this.elfy.state !== 'dash') return;
    const k = this.elfy.offer.k;
    if (k === 'jet') { this.jetT = 6; S.dash(); this.G.ui.toast('Jingle Jet!'); }
    if (k === 'magnet') { this.magnetT = 16; S.newThing(); this.G.ui.toast('Candy magnet!'); }
    if (k === 'deer') { this.stamina = 1; S.newThing(); this.G.ui.toast('Reindeer snacks: full boost!'); }
    if (k === 'rain') { this.candyRain(); this.G.ui.toast('Candy cane rain!'); }
    this.G.ui.hideBubble(); this.elfyClear(true);
  }
  candyRain() {
    const f = this.fwd(new THREE.Vector3());
    let n = 0;
    for (const c of this.town.canes) {
      if (!c.taken || c.quest || n >= 24) continue;
      c.orig = [c.x, c.y, c.z];
      const d = 25 + n * 7; c.x = this.pos.x + f.x * d + Math.sin(n) * 3; c.y = this.pos.y + f.y * d + Math.cos(n * 1.3) * 2; c.z = this.pos.z + f.z * d + Math.cos(n) * 3;
      c.taken = false; n++;
    }
    S.sparkle(null, 2);
  }
  elfyClear(sched) {
    this.elfy = null; this.elfyObj.visible = false; this.elfyHalo.visible = false; this.elfyDash.visible = false;
    if (sched) this.elfyT = 40 + Math.random() * 40;
  }
  // ---------------------------------------------------------------- landing on a roof
  startLanding(b) {
    const G = this.G;
    this.state = 'landing'; this.lt = 0; this.landB = b;
    this.elfyClear(true); G.ui.hideBubble(); G.ui.reticle(0, 0, false); G.ui.arrow(0, 0, 0, false);
    const h = b.house;
    // park along the ridge, facing the way we were heading
    const ry = h.ry || 0, ridgeDir = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
    const f = this.fwd(new THREE.Vector3()); if (ridgeDir.dot(f) < 0) ridgeDir.negate();
    const roof = h.roofTop.clone(); if (h.burrow) roof.y += 0.4;
    const parkYaw = Math.atan2(-ridgeDir.x, -ridgeDir.z);
    this.park = { pos: roof.clone().add(new THREE.Vector3(0, 0.55, 0)), yaw: parkYaw, dir: ridgeDir, deer: [] };
    // deer stand ahead on the roof
    const side = new THREE.Vector3(-ridgeDir.z, 0, ridgeDir.x);
    [[-0.8, 9.4], [0.8, 9.4], [-0.8, 5.9], [0.8, 5.9]].forEach(([sx, fz]) => this.park.deer.push(roof.clone().addScaledVector(ridgeDir, fz).addScaledVector(side, sx).add(new THREE.Vector3(0, 1.1, 0))));
    this.lFrom = this.pos.clone(); this.lFromYaw = this.yaw; this.lFromPitch = this.pitch;
    this.lMid = roof.clone().addScaledVector(ridgeDir, -14).add(new THREE.Vector3(0, 7, 0));
    this.lTo = this.park.pos.clone().add(new THREE.Vector3(0, 1.45, 0));
    this.landed = false; this.santaOut = false; this.parkedRate = null;
    this.beacons.forEach(x => x.g.visible = false);
    this.wind.set(10, 0);
    if (this.quest && this.quest.type !== 'buns') { /* quests pause while delivering */ }
  }
  landing(dt) {
    const G = this.G;
    this.lt += dt;
    if (G.input.takeTaps().length && this.lt > 0.6 && this.lt < 4.2) this.lt = 4.2;
    const lt = this.lt;
    if (lt < 1.8) {
      const k = smooth(Math.min(1, lt / 1.8));
      const a = this.lFrom, m = this.lMid, b = this.lTo;
      const u = 1 - k; this.pos.set(u * u * a.x + 2 * u * k * m.x + k * k * b.x, u * u * a.y + 2 * u * k * m.y + k * k * b.y, u * u * a.z + 2 * u * k * m.z + k * k * b.z);
      this.yaw = this.lFromYaw + angDiff(this.lFromYaw, this.park.yaw) * k; this.pitch = lerp(this.lFromPitch, -0.15, k) * (1 - k); this.bank = damp(this.bank, 0, 4, dt);
      this.speed = lerp(24, 6, k);
      this.applyRig();
      this.bells.set(2 * (1 - k), null);
    } else {
      if (!this.landed) {
        this.landed = true; this.parkedRate = 0.3; this.state = 'landing';
        S.hooves(this.park.pos); S.snowSlide(this.park.pos); this.shake = 1;
        const h = this.landB.house;
        for (let i = 0; i < 24; i++) { const p = this.park.pos; this.town.puffs.emit(p.x + (Math.random() - 0.5) * 8, p.y - 0.3, p.z + (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 5, Math.random() * 2.5, (Math.random() - 0.5) * 5, 0.5, 1.1, '#eef2ff', 0.8, 3); }
        // switch to the outside view
        this.dash.visible = false; this.sleigh.visible = true; this.santa.visible = true;
        this.sleigh.position.copy(this.park.pos).add(new THREE.Vector3(0, -0.2, 0)); this.sleigh.rotation.set(0, this.park.yaw, 0);
        this.camOutFrom = this.camera.getWorldPosition(new THREE.Vector3());
        this.santa.position.copy(this.sleigh.position).add(new THREE.Vector3(0, 0.75, 0)).addScaledVector(this.park.dir, -0.4); this.santa.rotation.set(0, this.park.yaw + Math.PI, 0);
      }
      const k = smooth(clamp((lt - 1.8) / 1.0, 0, 1));
      // camera swings out to watch from beside the house
      const h = this.landB.house;
      const camPos = this.watchPos(h);
      const look = h.chimney.clone().lerp(this.park.pos, 0.5).add(new THREE.Vector3(0, -0.5, 0));
      this.thirdPerson(this.camOutFrom.clone().lerp(camPos, k), look, k);
      // Santa hops from the sleigh to the chimney, then down it
      const ch = h.chimney;
      if (lt > 2.4 && lt < 3.6) {
        const u = smooth((lt - 2.4) / 1.2); const from = this.sleigh.position.clone().add(new THREE.Vector3(0, 0.75, 0));
        this.santa.position.lerpVectors(from, ch.clone().add(new THREE.Vector3(0, 0.4, 0)), u); this.santa.position.y += Math.sin(u * Math.PI) * 2.2;
        this.santa.rotation.y = Math.atan2(ch.x - from.x, ch.z - from.z);
        animSanta(this.santa, dt, 'run', 2);
      } else if (lt >= 3.6 && lt < 4.4) {
        if (!this.santaIn) { this.santaIn = true; S.whoosh(); S.ho(ch, 0.7); }
        const u = (lt - 3.6) / 0.8; this.santa.position.set(ch.x, ch.y + 0.4 - u * 2.6, ch.z); this.santa.scale.setScalar(0.9 * (1 - u * 0.3));
        if (Math.random() < 0.5) this.sparks.emit(ch.x, ch.y + 0.5, ch.z, (Math.random() - 0.5) * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 2, 1, 1, '#4a3a3a', 1.5, -0.5);
      } else animSanta(this.santa, dt, 'idle');
      if (lt > 4.4 && !this.goneIn) {
        this.goneIn = true;
        G.fadeTo(true, 'soot', () => { this.santaIn = false; this.goneIn = false; this.santa.scale.setScalar(0.9); G.enterHouse(this.landB.house); });
      }
    }
  }
  // where to stand to watch Santa on the roof: out over the street in front of the house
  watchPos(h) {
    const c = h.center || h.roofTop, f = (h.front || c.clone().add(new THREE.Vector3(0, 0, 10))).clone().sub(c).setY(0).normalize();
    const p = this.park.pos.clone().addScaledVector(f, 13).addScaledVector(this.park.dir, -9).add(new THREE.Vector3(0, 7.5, 0));
    for (let i = 0; i < 12 && this.obstacleHeight(p.x, p.z) > p.y - 2; i++) p.y += 3;
    return p;
  }
  thirdPerson(pos, look, k = 1) {
    // place the camera in the world (it's under the rig, so undo the rig)
    this.rig.updateMatrixWorld(true);
    const inv = this.rig.matrixWorld.clone().invert();
    this.camHolder.position.copy(pos).applyMatrix4(inv);
    const m = new THREE.Matrix4().lookAt(pos, look, UP);
    const wq = new THREE.Quaternion().setFromRotationMatrix(m);
    const rq = this.rig.getWorldQuaternion(new THREE.Quaternion()).invert();
    this.camHolder.quaternion.copy(rq.multiply(wq));
    this.camera.position.set(0, 0, 0); this.camera.quaternion.identity();
    this.camera.fov = damp(this.camera.fov, 55, 3, 0.016); this.camera.updateProjectionMatrix();
  }
  // ---------------------------------------------------------------- back out of the chimney
  startTakeoff(house) {
    const b = this.beacons.find(x => x.house === house || (house && house.burrow && x.house.burrow)) || this.landB;
    this.landB = b; this.state = 'takeoff'; this.tt = 0; this.hoDone = false;
    if (!this.park) this.startLanding(b), this.state = 'takeoff';
    this.dash.visible = false; this.sleigh.visible = true; this.santa.visible = true; this.santa.scale.setScalar(0.9);
    this.pos.copy(this.park.pos).add(new THREE.Vector3(0, 1.45, 0)); this.yaw = this.park.yaw; this.pitch = 0; this.bank = 0; this.rollT = 0; this.applyRig();
    this.sleigh.position.copy(this.park.pos).add(new THREE.Vector3(0, -0.2, 0)); this.sleigh.rotation.set(0, this.park.yaw, 0);
    this.parkedRate = 0.3;
    this.deer.forEach((d, i) => d.position.copy(this.park.deer[i]));
    this.refreshDelivered(); this.refreshHud();
  }
  takeoff(dt) {
    const G = this.G, h = this.landB.house, ch = h.chimney;
    this.tt += dt;
    if (G.input.takeTaps().length && this.tt > 0.4 && this.tt < 2.6) this.tt = 2.6;
    const t = this.tt;
    const camPos = this.watchPos(h);
    if (t < 2.6) {
      this.thirdPerson(camPos, ch.clone().lerp(this.park.pos, 0.5).add(new THREE.Vector3(0, -0.5, 0)));
      if (t < 0.8) { const u = t / 0.8; this.santa.position.set(ch.x, ch.y - 1.6 + u * 2.2, ch.z); animSanta(this.santa, dt, 'wave'); if (!this.hoDone && t > 0.2) { this.hoDone = true; S.ho(ch); S.sparkle(ch, 1.5); for (let i = 0; i < 30; i++) this.sparks.emit(ch.x, ch.y + 0.5, ch.z, (Math.random() - 0.5) * 4, Math.random() * 4, (Math.random() - 0.5) * 4, 0.5, 1.2, ['#ffd040', '#fff', '#ff6070'][i % 3], 0, 2); } }
      else if (t < 1.8) { const u = smooth((t - 0.8) / 1.0); const to = this.sleigh.position.clone().add(new THREE.Vector3(0, 0.75, 0)).addScaledVector(this.park.dir, -0.4); this.santa.position.lerpVectors(ch.clone().add(new THREE.Vector3(0, 0.6, 0)), to, u); this.santa.position.y += Math.sin(u * Math.PI) * 2; animSanta(this.santa, dt, 'run', 2); this.santa.rotation.y = this.park.yaw + Math.PI; }
      else { animSanta(this.santa, dt, 'idle'); this.parkedRate = 1.4; if (!this.jingled) { this.jingled = true; S.jingle(this.park.pos, 1.5, 8); } }
      if (t > 1.9) { // lift off
        const u = (t - 1.9) / 0.7; const lift = u * u * 6;
        this.sleigh.position.y = this.park.pos.y - 0.2 + lift; this.santa.position.y = this.sleigh.position.y + 0.95;
        this.park.deer.forEach((p, i) => p.y += dt * 5);
      }
    } else {
      // swoop into Santa's seat
      if (!this.swInit) { this.swInit = true; this.swFrom = this.camera.getWorldPosition(new THREE.Vector3()); this.swFromQ = this.camera.getWorldQuaternion(new THREE.Quaternion()); this.pos.copy(this.sleigh.position).add(new THREE.Vector3(0, 1.55, 0)); this.applyRig(); }
      const u = smooth(clamp((t - 2.6) / 0.9, 0, 1));
      this.pos.addScaledVector(this.fwd(_v), dt * 14 * u); this.pos.y += dt * 6 * u; this.applyRig();
      this.sleigh.position.copy(this.pos).add(new THREE.Vector3(0, -1.55, 0)); this.santa.position.copy(this.sleigh.position).add(new THREE.Vector3(0, 0.95, 0)).addScaledVector(this.park.dir, -0.4);
      this.blendToSeat(u);
      if (u >= 1) { this.swInit = false; this.jingled = false; this.park = null; this.parkedRate = null; this.firstPerson(); this.state = 'fly'; this.speed = 18; G.ui.mode('flight'); this.refreshHud(); this.afterHouse && this.afterHouse(); this.afterHouse = null; }
    }
  }
  blendToSeat(u) {
    const seatPos = this.rig.getWorldPosition(new THREE.Vector3()), rigQ = this.rig.getWorldQuaternion(new THREE.Quaternion()), seatQ = rigQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.seatPitch));
    const pos = this.swFrom.clone().lerp(seatPos, u), q = this.swFromQ.clone().slerp(seatQ, u);
    const inv = this.rig.matrixWorld.clone().invert();
    this.camHolder.position.copy(pos).applyMatrix4(inv);
    this.camHolder.quaternion.copy(rigQ.clone().invert().multiply(q));
    this.camera.position.set(0, 0, 0); this.camera.quaternion.identity();
    this.camera.fov = lerp(55, 70, u); this.camera.updateProjectionMatrix();
    if (u > 0.7) { this.dash.visible = true; this.sleigh.visible = false; this.santa.visible = false; }
  }
  // ---------------------------------------------------------------- title flight
  attract(dt) {
    this.attT += dt;
    const R = 150, w = 0.11, a = this.attT * w;
    this.pos.set(Math.cos(a) * R, 48 + Math.sin(a * 2) * 6, -40 + Math.sin(a) * R);
    this.yaw = Math.atan2(Math.sin(a), -Math.cos(a)) + Math.PI; // tangent
    const nx = -Math.sin(a), nz = Math.cos(a); this.yaw = Math.atan2(-nx, -nz);
    this.bank = -0.25; this.pitch = Math.cos(a * 2) * 0.1; this.speed = R * w;
    this.applyRig();
    this.sleigh.position.copy(this.pos).add(new THREE.Vector3(0, -1.55, 0)); this.sleigh.rotation.set(0, this.yaw, -0.18);
    this.santa.position.copy(this.sleigh.position).add(new THREE.Vector3(0, 0.95, 0)).addScaledVector(this.fwd(_v), -0.4); this.santa.rotation.set(0, this.yaw + Math.PI, -0.18);
    animSanta(this.santa, dt, this.attT % 8 < 2 ? 'wave' : 'idle');
    const back = this.fwd(new THREE.Vector3()).multiplyScalar(-1);
    const side = new THREE.Vector3(-back.z, 0, back.x);
    const orbit = Math.sin(this.attT * 0.15);
    const camPos = this.pos.clone().addScaledVector(back, 14 + orbit * 4).addScaledVector(side, 9 * orbit).add(new THREE.Vector3(0, 4 + orbit * 2, 0));
    this.thirdPerson(camPos, this.pos.clone().addScaledVector(back, -6).add(new THREE.Vector3(0, -2, 0)));
    this.camera.fov = 60; this.camera.updateProjectionMatrix();
    this.wind.set(14, 0); this.bells.set(1.5, [this.pos.x, this.pos.y, this.pos.z]);
  }
  swoop(dt) {
    this.swT += dt;
    const u = smooth(clamp(this.swT / 1.3, 0, 1));
    this.attT += dt * (1 - u);
    this.pos.addScaledVector(this.fwd(_v), this.speed * dt); this.applyRig();
    this.sleigh.position.copy(this.pos).add(new THREE.Vector3(0, -1.55, 0)); this.sleigh.rotation.set(0, this.yaw, 0);
    this.santa.position.copy(this.sleigh.position).add(new THREE.Vector3(0, 0.95, 0));
    this.bank = damp(this.bank, 0, 3, dt);
    this.blendToSeat(u);
    if (u >= 1) { this.firstPerson(); this.state = 'fly'; this.speed = 22; this.G.ui.mode('flight'); this.refreshHud(); this.G.ui.toast(`${this.def.name} · ${this.def.kind}`, 3); }
  }
  // ---------------------------------------------------------------- next town
  makeGate() {
    const g = new THREE.Group();
    const rg = new Geo(88, 0); rg.torus(13, 1.1, 8, 40, '#ffe080', T(0, 0, 0));
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; rg.ball(1.1, 0, ['#ff5050', '#60ff90', '#60a0ff', '#ffd040'][i % 4], T(Math.cos(a) * 13, Math.sin(a) * 13, 0)); }
    g.add(rg.mesh(MAT.glow, false));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(12.5, 40), new THREE.MeshBasicMaterial({ map: haloTexture(), color: new THREE.Color(0.8, 0.9, 1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    g.add(disc);
    g.position.copy(this.gatePos()); this.scene.add(g); this.gate = g;
  }
  startGate() {
    const G = this.G; this.state = 'gate'; this.gt = 0; S.dash(); S.whoosh();
    if (this.quest) { this.quest.end(false); this.quest = null; }
    G.ui.reticle(0, 0, false); G.ui.arrow(0, 0, 0, false);
  }
  gateFly(dt) {
    this.gt += dt;
    this.speed = damp(this.speed, 70, 2, dt); this.pitch = damp(this.pitch, 0.25, 2, dt);
    this.pos.addScaledVector(this.fwd(_v), this.speed * dt); this.applyRig();
    this.camera.fov = damp(this.camera.fov, 100, 2, dt); this.camera.updateProjectionMatrix();
    for (let i = 0; i < 6; i++) { const b = this.rig.localToWorld(_v2.set((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 12, -30 - Math.random() * 30)); this.sparks.emit(b.x, b.y, b.z, 0, 0, 0, 0.6, 0.8, ['#fff', '#ffd040', '#9ad0ff'][i % 3]); }
    if (this.gt > 1.6 && !this.gateGone) { this.gateGone = true; this.G.fadeTo(true, '', () => { this.gateGone = false; this.camera.fov = 70; this.G.nextTown(); }); }
  }
}
function makeLitTree(h) {
  const t = makeTree(h, { pot: false, seed: 78 });
  if (t.userData.glow) t.userData.glow.material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: new THREE.Color(2, 2, 2) });
  t.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return t;
}
let _star = null;
function starTexture() {
  if (_star) return _star;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,180,0.9)'); g.addColorStop(1, 'rgba(255,200,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#fff2a0'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 22, a = i / 10 * Math.PI * 2 - Math.PI / 2; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.fill();
  _star = new THREE.CanvasTexture(c); return _star;
}
