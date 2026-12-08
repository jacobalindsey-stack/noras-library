// Christmas Dash: flying the sleigh. First-person from Santa's seat with the
// reindeer team out front on springy harnesses, the dashboard gifts jostling
// in turns and rolls, wind and sleigh bells that follow your speed, and
// rooftop landings that carry you into the chimney.
import { THREE, makeSky, makeSnow, Puffs, haloTexture, MAT, Geo, T, beamMaterial } from './gfx.js';
import { buildTown } from './town.js';
import { makeReindeer, animReindeer, makeSanta, animSanta, makeElfy, animElf, makePresent, GIFT_COLORS, makeTree, makeSnowGlobe, makeMagicKey } from './models.js';
import { makeSleigh, makeDash, updateDash } from './sleigh.js';
import { S, Wind, SleighBells, Spot, setReverb, setListener, stopLoops } from './audio.js';
import { playSong, setTempo, setKey } from './music.js';
import { clamp, damp, angDiff, lerp, rand, smooth } from './util.js';
import { TOWNS, wayIn, WAY_FADE } from './towns.js';
import { NAMES, PAINTS } from './names.js';
import { makeQuest } from './quests.js';
import { Chimneys } from './drop.js';
import { drawElfFace } from './ui.js';

const UP = new THREE.Vector3(0, 1, 0);
const MAGIC_COLS = ['#ffd84a', '#ffffff', '#ffb0d8', '#a8e8ff'];
const DEER_COLS = ['#a8ffcf', '#ffffff', '#ffd84a', '#c8b0ff', '#80e0ff'];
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
    // on an upright phone the picture is tall and thin: open the view up so the
    // sky ahead isn't seen through a letterbox (projections, taps and markers
    // all go through updateProjectionMatrix, so they stay lined up)
    const up = this.camera.updateProjectionMatrix.bind(this.camera);
    this.camera.updateProjectionMatrix = function () {
      if (this.aspect >= 1) return up();
      const f = this.fov, t = Math.tan(f * Math.PI / 360) / Math.sqrt(this.aspect);
      this.fov = Math.min(112, Math.atan(t) * 360 / Math.PI); up(); this.fov = f;
    };
    this.rig = new THREE.Group(); sc.add(this.rig);
    this.camHolder = new THREE.Group(); this.rig.add(this.camHolder); this.camHolder.add(this.camera);
    // dashboard and lantern in first person
    this.seatPitch = -0.11;
    // Santa's eye sits a little up and back from the rig, so the reindeer and town show more and the sleigh less
    this.seat = new THREE.Vector3(0, 0.35, 1.2);
    this.paint = null; this.setPaint(G.save.paint || 'classic');
    const lg = new Geo(5, 0); lg.box(0.16, 0.24, 0.16, '#ffcf6a', T(0, 0.12, 0)); const lantern = lg.mesh(MAT.glow, false);
    const lf = new Geo(6, 0.02); lf.box(0.24, 0.05, 0.24, '#2a2020', T(0, 0.27, 0)); lf.box(0.24, 0.04, 0.24, '#2a2020', T(0, -0.02, 0)); lf.cyl(0.02, 0.02, 0.5, 4, '#c8a040', T(0, -0.3, 0)); lantern.add(lf.mesh(MAT.vc, false));
    lantern.visible = false;
    this.lantern = new THREE.PointLight('#ffb070', 3.2, 16, 1.6); this.lantern.position.set(0, 0.6, 0.4); this.camera.add(this.lantern);
    // the sleigh lamp: a warm glow on the team
    this.lamp = new THREE.SpotLight('#ffc080', 30, 26, 0.36, 0.6, 1.3); this.lamp.position.set(0, 1.3, 0.5); this.lamp.target.position.set(0, -1.4, -7); this.camera.add(this.lamp, this.lamp.target);
    // Santa, for landings, takeoffs and the title (the sleigh itself is made in setPaint)
    this.santa = makeSanta(); this.santa.scale.setScalar(0.9); sc.add(this.santa); this.santa.visible = false;
    // the team: all eight are made, and as many as Santa has found pull the sleigh
    this.deer = [];
    for (let i = 0; i < 8; i++) { const d = makeReindeer(10 + i); d.scale.setScalar(1.1); d.userData.anchor = new THREE.Vector3(); d.visible = false; sc.add(d); this.deer.push(d); }
    this.setTeam(G.save.team || 4);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
    this.reins = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#d8a840' })); this.reins.frustumCulled = false; sc.add(this.reins);
    // lights
    this.hemi = new THREE.HemisphereLight('#7a7cff', '#1a1640', 1.1); sc.add(this.hemi);
    this.moon = new THREE.DirectionalLight('#b8c4ff', 1.5); this.moon.castShadow = true;
    const sh = this.moon.shadow; sh.mapSize.set(G.gfx.shadowSize, G.gfx.shadowSize); sh.camera.left = -90; sh.camera.right = 90; sh.camera.top = 90; sh.camera.bottom = -90; sh.camera.near = 1; sh.camera.far = 600; sh.bias = -0.0008; sh.normalBias = 0.4;
    sc.add(this.moon); sc.add(this.moon.target);
    this.snow = makeSnow(this.G.gfx.tier === 'low' ? 1600 : 2600, 120); sc.add(this.snow);
    this.sparks = new Puffs(sc, 400, true);
    // Santa's magic: the key for houses with no chimney, a comet of sparkles, and a flash
    this.mkey = makeMagicKey(2.2); this.mkey.visible = false; sc.add(this.mkey);
    const glowSprite = (c, sz) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(...c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); sp.scale.setScalar(sz); sp.visible = false; sp.renderOrder = 7; sc.add(sp); return sp; };
    this.comet = glowSprite([3.0, 2.2, 0.8], 5); this.mflash = glowSprite([3.0, 2.2, 0.9], 8);
    for (const m of [this.comet, this.mflash]) { const core = glowSprite([3.2, 3.0, 2.4], 0.4); core.visible = true; sc.remove(core); m.add(core); }
    this.dglow = []; for (let i = 0; i < 12; i++) this.dglow.push(glowSprite([0.9, 2.0, 1.3], 2.6)); // the reindeer glow when they do their magic
    // Elfy
    this.elfyObj = makeElfy(); this.elfyObj.visible = false; sc.add(this.elfyObj);
    this.elfyHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(0.4, 1.6, 0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.elfyHalo.scale.setScalar(14); sc.add(this.elfyHalo); this.elfyHalo.visible = false;
    this.elfyDash = makeElfy(); this.elfyDash.scale.setScalar(0.42); this.elfyDash.position.set(0.96, 0.22, -0.04); this.elfyDash.rotation.y = -0.5; this.elfyDash.visible = false; this.dash.add(this.elfyDash);
    this.globeObjs = []; this.storm = 0; this.gust = new THREE.Vector3(); this.dawn = 0;
    this.town = null; this.townIdx = -1;
    this.state = 'off';
    this.pos = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.bank = 0; this.speed = 24;
    this.stamina = 1; this.rollT = 0; this.rollDir = 1; this.dashT = 0; this.jetT = 0; this.magnetT = 0; this.shake = 0; this.combo = 0; this.comboT = 0;
    this.fov = 70; this.elfyT = 30 + Math.random() * 30; this.elfy = null;
    this.beacons = []; this.tsec = 0;
  }
  // ---------------------------------------------------------------- the sleigh and the team
  setPaint(key) {
    if (!PAINTS[key]) key = 'classic';
    if (this.paint === key && this.dash) return;
    this.paint = key;
    const dispose = o => o && o.traverse(m => { if (m.isMesh && m.geometry) m.geometry.dispose(); });
    const oldDash = this.dash, oldSleigh = this.sleigh;
    this.dash = makeDash(key); this.dash.position.set(0, -1.16, -1.75); this.dash.scale.setScalar(0.75); this.camera.add(this.dash); this.setDriver(this.driver);
    if (oldDash) {
      this.dash.visible = oldDash.visible;
      oldDash.children.filter(c => c === this.elfyDash || (this.quest && c === this.quest.hangPivot)).forEach(c => this.dash.add(c));
      this.camera.remove(oldDash); dispose(oldDash);
    }
    this.sleigh = makeSleigh(key); this.scene.add(this.sleigh);
    if (oldSleigh) { this.sleigh.visible = oldSleigh.visible; this.sleigh.position.copy(oldSleigh.position); this.sleigh.quaternion.copy(oldSleigh.quaternion); this.scene.remove(oldSleigh); dispose(oldSleigh); }
    else this.sleigh.visible = false;
  }
  setTeam(n) {
    // pairs from the sleigh out, with a single leader out front when the team is odd
    this.teamN = clamp(n, 4, 8);
    const pairs = Math.floor(this.teamN / 2), lead = this.teamN % 2;
    let k = 0;
    for (let row = 0; row < pairs; row++) for (const sx of [-0.8, 0.8]) { const d = this.deer[k++]; d.userData.anchor.set(sx, -1.38 + row * 0.12, -4.9 - row * 4); d.userData.row = row; d.userData.col = sx < 0 ? 0 : 1; d.visible = true; }
    if (lead) { const d = this.deer[k++]; d.userData.anchor.set(0, -1.38 + pairs * 0.12, -4.9 - pairs * 4); d.userData.row = pairs; d.userData.col = 2; d.visible = true; }
    for (; k < 8; k++) this.deer[k].visible = false;
    this.team = this.deer.slice(0, this.teamN);
    if (this.pos) this.snapDeer();
  }
  // how the upgrades and the team change the flying
  stat(k) {
    const U = this.G.save.upgrades || {}, lv = n => U[n] || 0, extra = this.teamN - 4;
    if (k === 'speed') return 1 + lv('speed') * 0.06 + extra * 0.025;
    if (k === 'drain') return 0.22 * (1 - lv('boost') * 0.17) * (1 - extra * 0.03);
    if (k === 'fill') return 0.07 * (1 + lv('boost') * 0.25 + extra * 0.04);
    if (k === 'magnet') return [0, 9, 15, 22][lv('magnet')];
    if (k === 'magic') return 0.05 * (1 + lv('whistle') * 0.25);
    return 1;
  }
  // ---------------------------------------------------------------- town
  loadTown(i, force) {
    if (this.townIdx === i && this.town && !force) return;
    if (this.quest) { this.quest.end(false); this.quest = null; }
    if (this.race) { this.race.end(); this.race = null; }
    if (this.town) { this.town.dispose(); this.beacons.forEach(b => { this.scene.remove(b.g); this.scene.remove(b.star); }); this.beacons = []; if (this.gate) { this.scene.remove(this.gate); this.gate = null; } if (this.skyObj) this.scene.remove(this.skyObj); }
    this.globeObjs.forEach(o => this.scene.remove(o.g)); this.globeObjs = [];
    if (this.chim) { this.chim.dispose(); this.chim = null; }
    if (this.G.world) this.G.world.unload();
    stopLoops(l => l instanceof Spot);
    const def = TOWNS[i];
    this.def = def; this.townIdx = i;
    this.skyObj = makeSky(def.sky); this.scene.add(this.skyObj);
    this.scene.fog = new THREE.FogExp2(def.fog.color, def.fog.density);
    this.skyBase = { top: new THREE.Color(def.sky.top), mid: new THREE.Color(def.sky.mid), hor: new THREE.Color(def.sky.horizon), fog: new THREE.Color(def.fog.color), fogD: def.fog.density, hemi: def.hemi[2], moon: def.moon[1] };
    this.storm = 0; this.stormT = 0;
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
    this.buildGlobes();
    if (this.town.chimneys.length) this.chim = new Chimneys(this);
    if (this.G.world) this.G.world.load(this);
    if (this.town.landmarks.star) this.town.landmarks.star.set(this.starGlow());
    if (def.style === 'pole' && this.G.save.chapter >= 5 && !this.G.run) this.setDawn(0.75);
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
      const done = st.houses[b.house.id] != null, run = this.G.run; b.done = done || !!(run && !run.houses); b.g.visible = !b.done; b.star.visible = done;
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
  // how bright the Christmas Star is: dark after the storm, a little brighter with every house, blazing once it's lit
  starGlow() { const sv = this.G.save; if (sv.chapter >= 5) return 1; let n = 0; sv.towns.forEach(t => n += Object.keys(t.houses).length); return Math.min(0.45, n * 0.03); }
  // the quest that starts by itself at the North Pole (practice rings, or the storm)
  autoQuest() {
    if (this.def.style !== 'pole' || this.quest || this.state !== 'fly' || this.G.run) return;
    const m = this.G.poleMode();
    if (m === 'prologue' && !this.G.save.pole.rings) this.startQuest({ id: 'rings', type: 'rings', title: 'Practice rings' });
    if (m === 'storm') this.startQuest({ id: 'storm', type: 'storm', title: 'Through the storm' });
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
    G.ui.mode(o.from === 'story' ? null : 'flight'); this.refreshHud();
    this.elfyClear();
    if (o.from === 'story') { this.state = 'shot'; }
    else if (o.from === 'title') this.startAttract();
    else if (o.from === 'house') this.startTakeoff(o.house);
    else if (o.from === 'town') this.startFresh(true);
    else this.startFresh(false);
  }
  exit() { this.state = 'off'; if (this.wind) this.wind.mute(); this.bells && this.bells.set(0); this.G.ui.reticle(0, 0, false); this.G.ui.arrow(0, 0, 0, false); }
  startFresh(arrive) {
    const s = this.def.start;
    this.pos.set(s[0], s[1], s[2]); this.yaw = this.def.startYaw || 0; this.pitch = -0.08; this.bank = 0; this.speed = 24;
    this.firstPerson(); this.state = 'fly'; this.snapDeer();
    if (arrive) { this.G.ui.toast(`${this.def.name}` + (this.def.kind ? ` · ${this.def.kind}` : ''), 3); S.chime(); }
    this.autoQuest();
  }
  // who's holding the reins: Santa's red sleeves, or Mrs. Claus's, or an elf's (playing together)
  setDriver(color) {
    this.driver = color || null;
    const A = this.dash && this.dash.userData.arms; if (!A) return;
    A.forEach(a => { const sl = a.g.children[0]; if (sl && sl.material) sl.material.color.set(this.driver || '#c41e2e'); });
  }
  // the moon's shadow follows the sleigh in whole shadow-map steps, so shadow edges don't shimmer as it flies
  followMoon() {
    const sh = this.moon.shadow, step = (sh.camera.right - sh.camera.left) / sh.mapSize.x;
    if (!this.moonM || !this.moonM.dir.equals(this.moonDir)) { const m = new THREE.Matrix4().lookAt(this.moonDir, new THREE.Vector3(), UP); this.moonM = { dir: this.moonDir.clone(), m, inv: m.clone().invert() }; }
    const q = (this.moonQ ||= new THREE.Vector3()).copy(this.pos).applyMatrix4(this.moonM.inv);
    q.x = Math.round(q.x / step) * step; q.y = Math.round(q.y / step) * step; q.applyMatrix4(this.moonM.m);
    this.moon.target.position.copy(q); this.moon.position.copy(q).addScaledVector(this.moonDir, 260);
  }
  firstPerson() { this.dash.visible = true; this.sleigh.visible = false; this.santa.visible = false; this.camHolder.position.copy(this.seat); this.camHolder.quaternion.identity(); this.camera.position.set(0, 0, 0); this.camera.quaternion.identity(); this.camera.rotation.x = this.seatPitch; }
  snapDeer() { this.applyRig(); this.team.forEach(d => { d.position.copy(this.rig.localToWorld(d.userData.anchor.clone())); d.quaternion.copy(this.rig.quaternion).multiply(_q.setFromAxisAngle(UP, Math.PI)); }); }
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
    else if (this.state === 'shot') this.shotTick(dt);
    else if (this.state === 'starlit') this.starlit(dt);
    // deer follow on springs
    this.updateDeer(dt);
    // world
    const cw = this.camera.getWorldPosition(_v2);
    this.skyObj.update({ position: cw }, t);
    this.snow.update({ position: cw }, t);
    if (this.snow2 && this.snow2.visible) this.snow2.update({ position: cw }, t);
    this.town.update(t, dt, { position: cw });
    this.followMoon();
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
    if (this.race) this.race.update(dt);
    if (this.chim) this.chim.update(dt, this.state === 'fly');
    if (this.G.world) this.G.world.update(dt, t);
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
    if (p) {
      // a thumb stick that starts wherever the finger lands: that spot is the
      // middle, and sliding away from it steers. Slide past the rim and the
      // middle follows the finger, so turning back never needs a long slide.
      const k = clamp(0.13 * Math.min(innerWidth, innerHeight), 55, 110) / (st.sens || 1);
      if (p.ox === undefined) { p.ox = p.sx; p.oy = p.sy; }
      let dx = p.x - p.ox, dy = p.y - p.oy; const d = Math.sqrt(dx * dx + dy * dy);
      if (d > k) { const f = (d - k) / d; p.ox += dx * f; p.oy += dy * f; dx = p.x - p.ox; dy = p.y - p.oy; }
      sx = clamp(dx / k, -1, 1); sy = clamp(-dy / k, -1, 1);
      const dz = 0.08; sx = Math.abs(sx) < dz ? 0 : sx; sy = Math.abs(sy) < dz ? 0 : sy;
      steering = true; ui.stick(p.ox, p.oy, p.x, p.y, k);
    } else ui.stick(0, 0, 0, 0, 0);
    const ax = inp.axis();
    if (ax.x || ax.y) { sx = ax.x; sy = ax.y; steering = true; }
    // Easy Flight: the sleigh flies itself to the picked place
    const nav = this.navPos();
    if (G.easy && !steering && nav) { const a = this.autopilot(nav); sx = a.sx; sy = a.sy; }
    if (this.hold) { sx = 0; sy = 0; }
    // keys and the d-pad are all or nothing, so the turn eases in and out instead of
    // snapping; a thumb or a controller stick only gets a light touch of smoothing
    if (ax.x || ax.y) this.keyed = !ax.analog; else if (p) this.keyed = false;
    const sxS = this.sxS || 0;
    if (G.easy && !steering && nav) this.sxS = sx;
    else { const grow = Math.abs(sx) > Math.abs(sxS) && sx * sxS >= 0; this.sxS = damp(sxS, sx, this.keyed ? (grow ? 3.6 : 6) : 14, dt); sx = this.sxS; }
    if (this.keyed) { this.syS = damp(this.syS || 0, sy, 5, dt); sy = this.syS; } else this.syS = sy;
    this.steer = sx;
    // ---- speed
    const boost = (ui.hold.boost.held || inp.key('Space') || inp.padHeld(0, 7)) && this.stamina > 0.02;
    const brake = ui.hold.brake.held || inp.key('KeyZ', 'ShiftLeft') || inp.padHeld(1, 6);
    if (boost && !this.wasBoost) S.boost();
    this.wasBoost = boost;
    if (boost) this.stamina = Math.max(0, this.stamina - dt * this.stat('drain')); else this.stamina = Math.min(1, this.stamina + dt * this.stat('fill'));
    if (this.dashT > 0) this.dashT -= dt; if (this.jetT > 0) this.jetT -= dt; if (this.magnetT > 0) this.magnetT -= dt;
    const sp = this.stat('speed');
    let vt = (this.dashT > 0 ? 54 : this.jetT > 0 ? 50 : boost ? 40 : brake ? 12 : 24) * (brake ? 1 : sp);
    this.boosting = boost;
    if (G.easy && !steering && nav && this.targetDist < 90 && !boost && !this.race) vt = Math.min(vt, 18);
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
    if (this.hold) this.speed = 0; else this.pos.addScaledVector(fv, this.speed * dt);
    // ---- the storm pushes the sleigh about in gusts
    if (this.storm > 0.05) {
      this.stormT += dt;
      const k = this.storm * (G.level ? G.level.wind : 1), t = this.stormT;
      const gx = Math.sin(t * 0.31) * 0.6 + Math.sin(t * 0.83 + 1.7) * 0.4, gz = Math.cos(t * 0.27 + 0.5) * 0.4, gy = Math.sin(t * 0.61) * 0.25;
      const burst = Math.max(0, Math.sin(t * 0.45)) ** 6;
      if (burst > 0.4 && !this.gustOn) { this.gustOn = true; S.gust(); } else if (burst < 0.1) this.gustOn = false;
      this.gust.set(gx * (4 + burst * 9), gy * 3, gz * 3).multiplyScalar(k);
      this.pos.addScaledVector(this.gust, dt);
      this.bank += -gx * 0.04 * k * (1 + burst); this.shake = Math.max(this.shake, burst * 0.35 * k);
    } else this.gust.set(0, 0, 0);
    // ---- keep off the ground and under the clouds
    const gy = Math.max(this.town.H(this.pos.x, this.pos.z), this.def.style === 'coast' ? 0 : -3);
    const minY = gy + 5;
    if (this.pos.y < minY) { this.pos.y = damp(this.pos.y, minY, 10, dt); if (this.pitch < 0.12) this.pitch = damp(this.pitch, 0.2, 6, dt); }
    if (this.pos.y > 175) this.pitch = Math.min(this.pitch, -0.12);
    // ---- soft edge of the world: the sleigh turns home
    const d = Math.hypot(this.pos.x, this.pos.z), R = this.def.style === 'pole' ? 330 : 360;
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
    this.wind.set(this.speed + this.storm * (16 + this.gust.length() * 2), sx);
    const lead = this.deer[0].position;
    this.bells.set(this.speed / 24 * 2.4, [lead.x, lead.y, lead.z]);
    setTempo(this.dashT > 0 ? 1.15 : 1); setKey(this.dashT > 0 ? 2 : 0);
    // ---- collect candy canes and snow globes
    this.canes(dt);
    this.globes(dt);
    // ---- landing rings, gate
    this.targetDist = nav ? this.pos.distanceTo(nav) : 999;
    if (!this.race) for (const b of this.beacons) {
      if (!b.g.visible || b.done) continue;
      if (this.pos.distanceTo(b.g.position) < 10) { this.startLanding(b); return; }
    }
    if (this.gate && !this.race && this.pos.distanceTo(this.gate.position) < 16) { this.startGate(); return; }
    // ---- Elfy
    if (!this.race) this.updateElfy(dt);
    // ---- the dashboard: compass, clock, mittens
    this.dashTick(dt, sx, boost);
    G.maps.tickMini(dt, ui.mini);
    // ---- HUD
    ui.setMeters(G.save.magic, this.stamina);
    ui.setFlightButtons({ dash: G.save.magic >= 1 && this.dashT <= 0, drop: (this.quest && this.quest.canDrop && this.quest.canDrop()) || (this.chim && this.chim.canDrop()), boostEmpty: this.stamina < 0.05 });
    if (G.run && G.run.tick) G.run.tick(dt);
    this.edgeArrow();
    this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
  }
  navPos() { if (this.race) return this.race.targetPos(); if (this.G.run && this.G.run.navPos) { const p = this.G.run.navPos(); if (p) return p; } const q = this.quest && this.quest.targetPos ? this.quest.targetPos() : null; return q || (this.target ? this.target.pos : null); }
  autopilot(T_) {
    const dx = T_.x - this.pos.x, dz = T_.z - this.pos.z, hd = Math.hypot(dx, dz);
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
    const ground = this.state === 'parked' || this.state === 'shot';
    const yawRate = this.prevYaw == null ? 0 : angDiff(this.prevYaw, this.yaw) / Math.max(dt, 1e-3); this.prevYaw = this.yaw;
    const pitchRate = this.prevPitch == null ? 0 : (this.pitch - this.prevPitch) / Math.max(dt, 1e-3); this.prevPitch = this.pitch;
    const flying = this.state === 'fly' || this.state === 'attract' || this.state === 'swoop' || this.state === 'gate' || this.state === 'starlit';
    this.team.forEach((d, i) => {
      const u = d.userData;
      if (flying) {
        const lead = 1 + u.row * 0.3;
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
    // reins from Santa's mittens (or the sleigh front) to the first pair, then pair to pair
    this.reins.visible = this.state !== 'shot' || this.sleigh.visible;
    const r = this.reins.geometry.attributes.position, A = this.team;
    let s1, s2;
    if (this.dash.visible && this.dash.userData.arms) { s1 = this.dash.userData.arms[0].grip.getWorldPosition(_v); s2 = this.dash.userData.arms[1].grip.getWorldPosition(_v2); }
    else { s1 = this.rig.localToWorld(_v.set(-0.45, -0.95, -1.95)); s2 = this.rig.localToWorld(_v2.set(0.45, -0.95, -1.95)); }
    const h = i => A[i].position.clone().add(new THREE.Vector3(0, 0.05, 0));
    const pts = [s1.clone(), h(0), s2.clone(), h(1)];
    const pairs = Math.floor(A.length / 2);
    for (let row = 1; row < pairs; row++) pts.push(h(row * 2 - 2), h(row * 2), h(row * 2 - 1), h(row * 2 + 1));
    if (A.length % 2) { const L = h(A.length - 1); pts.push(h(A.length - 3), L, h(A.length - 2), L); }
    for (let i = 0; i < 24; i++) { const p = pts[Math.min(i, pts.length - 1)]; const q = i < pts.length ? p : pts[pts.length - 1]; r.setXYZ(i, q.x, q.y, q.z); }
    r.needsUpdate = true; this.reins.geometry.setDrawRange(0, pts.length);
  }
  parkDeerPos(i, def) {
    if (!this.park) return def;
    return this.park.deer[i] || def;
  }
  // ---------------------------------------------------------------- canes
  canes(dt) {
    const G = this.G, P = this.pos;
    const reach = this.rollT > 0 || this.dashT > 0 ? 8 : 5.2, mag = this.magnetT > 0 ? 34 : this.stat('magnet');
    for (const c of this.town.canes) {
      if (c.taken) continue;
      const dx = c.x - P.x, dy = c.y - P.y, dz = c.z - P.z, d = Math.hypot(dx, dy, dz);
      if (mag && d < mag) { const k = Math.min(1, dt * 6); c.x -= dx * k; c.y -= dy * k; c.z -= dz * k; }
      if (d < reach) {
        c.taken = true; c.back = 80;
        S.pick(this.combo); this.combo++; this.comboT = 2;
        G.save.canes = (G.save.canes || 0) + 1; G.save.canesAll = (G.save.canesAll || 0) + 1;
        if (G.save.magic < 1) G.save.magic = Math.min(1, G.save.magic + this.stat('magic'));
        if (G.save.magic >= 1 && !this.magicToast) { this.magicToast = true; G.ui.toast('Candy magic full! Press DASH', 2.5); S.newThing(); }
        if (G.save.magic < 1) this.magicToast = false;
        for (let i = 0; i < 10; i++) this.sparks.emit(c.x, c.y, c.z, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, 0.5, 0.7, i % 2 ? '#ff4050' : '#ffffff', 0, 2);
        if (this.quest && this.quest.onCane) this.quest.onCane(c);
        if (G.run && G.run.onCane) G.run.onCane(c);
        if (c.orig) { c.x = c.orig[0]; c.y = c.orig[1]; c.z = c.orig[2]; }
      }
    }
  }
  // ---------------------------------------------------------------- snow globes
  buildGlobes() {
    const def = this.def, i = this.townIdx; if (!def.globes || this.G.run) return;
    const got = this.G.save.globes[i] || [];
    def.globes.forEach(([x, z, dy], k) => {
      if (got.includes(k)) return;
      const g = makeSnowGlobe(k), y = Math.max(this.town.H(x, z), 0) + dy;
      g.position.set(x, y, z); g.scale.setScalar(2.2);
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(0.7, 1.1, 1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      h.scale.setScalar(4.5); h.position.y = 0.7; g.add(h);
      this.scene.add(g); this.globeObjs.push({ g, k, x, y, z, ping: Math.random() * 2, got: false });
    });
  }
  globes(dt) {
    for (const o of this.globeObjs) {
      if (o.got) continue;
      o.g.rotation.y += dt * 0.8; o.g.position.y = o.y + Math.sin(this.tsec * 1.5 + o.k) * 0.35;
      if (o.g.userData.flakes) o.g.userData.flakes.rotation.x += dt * 0.6;
      const d = this.pos.distanceTo(o.g.position);
      // a twinkle you can hear when one is near
      if (d < 50) { o.ping -= dt; if (o.ping <= 0) { o.ping = 1.1 + d / 25; S.twinkle([o.x, o.y, o.z]); } }
      if (d < 6.8) this.takeGlobe(o);
    }
  }
  takeGlobe(o) {
    const G = this.G, sv = G.save;
    o.got = true; this.scene.remove(o.g);
    const list = sv.globes[this.townIdx]; if (!list.includes(o.k)) list.push(o.k);
    sv.canes += 25; sv.canesAll += 25;
    S.newThing(); S.sparkle([o.x, o.y, o.z], 2);
    for (let i = 0; i < 40; i++) this.sparks.emit(o.x, o.y, o.z, (Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8, 0.6, 1.2, ['#ffffff', '#9ad8ff', '#ffd040'][i % 3], 0, 2);
    G.globeFound(this.townIdx, list.length);
  }
  // ---------------------------------------------------------------- dashboard, sky, Santa in his seat
  dashTick(dt, sx, boost) {
    let heading = null;
    const tp = this.quest && this.quest.targetPos ? this.quest.targetPos() : this.target ? this.target.pos : null;
    if (tp) { const want = Math.atan2(-(tp.x - this.pos.x), -(tp.z - this.pos.z)); heading = angDiff(this.yaw, want); }
    updateDash(this.dash, { heading, hours: this.G.storyHours(), steer: sx, boost: boost || this.dashT > 0, roll: this.rollT > 0, t: this.tsec }, dt);
  }
  // storm (0 calm .. 1 blizzard) and dawn (0 night .. 1 sunrise) both change the sky
  applySky() {
    const B = this.skyBase; if (!B) return;
    const k = this.storm, w = this.dawn, U = this.skyObj.children[0].material.uniforms;
    const dk = new THREE.Color('#1a1c30'), dm = new THREE.Color('#262a44'), dh = new THREE.Color('#3a3e5a');
    const wt = new THREE.Color('#3a5aa8'), wm = new THREE.Color('#9a7ab8'), wh = new THREE.Color('#ffb08a');
    U.top.value.copy(B.top).lerp(wt, w).lerp(dk, k); U.mid.value.copy(B.mid).lerp(wm, w).lerp(dm, k); U.hor.value.copy(B.hor).lerp(wh, w).lerp(dh, k);
    this.scene.fog.color.copy(B.fog).lerp(new THREE.Color('#8a7aa8'), w * 0.8).lerp(new THREE.Color('#22263e'), k);
    this.scene.fog.density = lerp(B.fogD, 0.0105, k);
    this.hemi.intensity = lerp(B.hemi, B.hemi * 0.75, k) + w * 0.5; this.moon.intensity = lerp(B.moon, 0.3, k) * (1 - w * 0.3);
    this.hemi.color.set(this.def.hemi[0]).lerp(new THREE.Color('#ffc8a8'), w * 0.6);
    this.skyObj.children.forEach(c => { if (c.material && c.material === this.skyObj.userData.aurMat) c.visible = k < 0.3; });
    if (this.skyObj.userData.stars) this.skyObj.userData.stars.material.opacity = 1;
    const su = this.snow.material.uniforms; su.wind.value.set(2 + k * 34, -k * 6, 1 + k * 16); su.bright.value = 1 + k * 0.3;
    if (!this.snow2) { this.snow2 = makeSnow(this.G.gfx.tier === 'low' ? 1400 : 2400, 50); this.scene.add(this.snow2); }
    this.snow2.visible = k > 0.05; this.snow2.material.uniforms.wind.value.set(8 + k * 40, -k * 8, 4 + k * 20);
  }
  setStorm(k) { this.storm = clamp(k, 0, 1); this.applySky(); }
  setDawn(k) { this.dawn = clamp(k, 0, 1); this.applySky(); }
  seatSanta(dt, pose = 'drive') {
    const q = this.sleigh.quaternion, off = _v.set(0, 0.42, 0.42).applyQuaternion(q);
    this.santa.position.copy(this.sleigh.position).add(off);
    this.santa.quaternion.copy(q).multiply(_q.setFromAxisAngle(UP, Math.PI));
    this.santa.userData.seated = true; animSanta(this.santa, dt, pose);
  }
  // ---------------------------------------------------------------- the paper list
  lostDef() { const L = this.def.lost; return L && L.spots ? { id: 'lost' + this.townIdx, type: 'lost', title: `Find ${NAMES.reindeer[L.r]}`, r: L.r } : null; }
  gateOpen() {
    const G = this.G;
    if (G.run) return false;
    if (this.def.style === 'pole') return G.poleMode() === 'prologue' ? !!G.save.pole.rings : G.poleMode() === 'free';
    const st = G.save.towns[this.townIdx], delivered = Object.keys(st.houses).length;
    return delivered >= 5 && (!this.def.lost || !!G.save.found[this.def.lost.r]);
  }
  gateLabel() {
    if (this.def.style === 'pole') return `Fly south to ${TOWNS[0].name} →`;
    if (this.townIdx < 2) return `Fly to ${TOWNS[this.townIdx + 1].name} →`;
    return this.G.save.chapter >= 5 ? 'Fly home to the North Pole →' : 'Fly home into the storm →';
  }
  listItems() {
    const G = this.G, def = this.def, items = [];
    if (def.style === 'pole') {
      if (this.quest) items.push({ label: this.quest.def.title, quest: true, story: true, kind: 'quest', q: this.quest.def, done: false });
      else if (G.poleMode() === 'prologue' && G.save.pole.rings) items.push({ label: 'Practice rings', quest: true, done: true, kind: 'info' });
      if (this.gateOpen()) items.push({ label: this.gateLabel(), quest: true, kind: 'gate', done: false, pos: this.gatePos() });
      return items;
    }
    const st = G.save.towns[this.townIdx];
    const delivered = Object.keys(st.houses).length;
    if (G.run) { if (G.run.houses) def.houses.forEach((h, k) => items.push({ label: `${h.kid}`, done: st.houses[h.id] != null, stars: st.houses[h.id], kind: 'house', k, pos: this.town.houses[k].roofTop.clone().add(new THREE.Vector3(0, 8, 0)), beacon: this.beacons[k] })); return items; }
    def.houses.forEach((h, k) => items.push({ label: `${h.kid}`, done: st.houses[h.id] != null, stars: st.houses[h.id], kind: 'house', k, pos: this.town.houses[k].roofTop.clone().add(new THREE.Vector3(0, 8, 0)), beacon: this.beacons[k] }));
    const lq = this.lostDef();
    if (lq) {
      if (G.save.found[lq.r]) items.push({ label: `Found ${NAMES.reindeer[lq.r]}`, quest: true, done: true, kind: 'info' });
      else items.push({ label: lq.title, quest: true, story: true, done: false, kind: 'quest', q: lq, isNew: !(st.seen || {})[lq.id] });
    }
    def.quests.forEach((q, k) => {
      if (delivered < q.after) return;
      items.push({ label: q.title, quest: true, done: st.quests[q.id] != null, stars: st.quests[q.id], isNew: st.quests[q.id] == null && !(st.seen || {})[q.id], kind: 'quest', q, k });
    });
    if (this.gateOpen()) items.push({ label: this.gateLabel(), quest: true, kind: 'gate', done: false, pos: this.gatePos() });
    return items;
  }
  gatePos() { const g = this.def.gate || [0, 95, -300]; return new THREE.Vector3(g[0], g[1], g[2]); }
  refreshHud() {
    const G = this.G, items = this.listItems();
    items.forEach((it, i) => it.sel = (this.target && this.target.i === i) || (it.kind === 'quest' && this.quest && this.quest.def.id === it.q.id));
    let count = '';
    if (this.def.style !== 'pole') count = `${Object.keys(G.save.towns[this.townIdx].houses).length}/5`;
    G.ui.renderList(items, { title: this.def.name, count }, G.listMini);
    G.ui.setEasy(G.easy);
    this.items = items;
    // the gate appears once the town is done
    if (this.gateOpen() && !this.gate) this.makeGate();
  }
  pickDefaultTarget() {
    const items = this.listItems(); let best = -1, bd = 1e9;
    const from = this.pos.lengthSq() ? this.pos : new THREE.Vector3(...this.def.start);
    items.forEach((it, i) => { if (it.kind === 'house' && !it.done) { const d = it.pos.distanceTo(from); if (d < bd) { bd = d; best = i; } } });
    if (best < 0) best = items.findIndex(it => it.kind === 'gate');
    this.target = best >= 0 ? { ...items[best], i: best } : null;
    return best;
  }
  pick(i) {
    const it = (this.items || this.listItems())[i]; if (!it) return;
    if (it.kind === 'info') return;
    if (it.kind === 'quest') {
      const st = this.G.save.towns[this.townIdx]; if (st) { st.seen = st.seen || {}; st.seen[it.q.id] = true; }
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
    if (st && q.def.type !== 'lost') { const prev = st.quests[q.def.id] || 0; st.quests[q.def.id] = Math.max(prev, stars); }
    if (q.def.type === 'dash') { const n = stars * 10; G.save.canes += n; G.save.canesAll += n; }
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
    this.team.forEach(d => { const u = d.userData, sx = u.col === 2 ? 0 : u.col ? 0.8 : -0.8, fz = 5.2 + u.row * 2.7; this.park.deer.push(roof.clone().addScaledVector(ridgeDir, fz).addScaledVector(side, sx).add(new THREE.Vector3(0, 1.1, 0))); });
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
        this.santa.position.copy(this.sleigh.position).add(new THREE.Vector3(0, 0.45, 0)).addScaledVector(this.park.dir, -0.4); this.santa.rotation.set(0, this.park.yaw + Math.PI, 0); this.santa.userData.seated = false;
      }
      const k = smooth(clamp((lt - 1.8) / 1.0, 0, 1));
      // camera swings out to watch from beside the house
      const h = this.landB.house;
      const camPos = this.watchPos(h);
      const way = wayIn(h), look = this.lookFor(h);
      this.thirdPerson(this.camOutFrom.clone().lerp(camPos, k), look, k);
      if (way === 'door') this.keyIn(dt, lt, h); else if (way === 'window') this.windowIn(dt, lt, h); else if (way === 'deer') this.deerIn(dt, lt, h); else this.chimneyIn(dt, lt, h);
      if (lt > 4.4 && !this.goneIn) {
        this.goneIn = true;
        G.fadeTo(true, WAY_FADE[way], () => { this.santaIn = false; this.goneIn = false; this.nodDone = false; this.keyUp = false; this.santa.visible = true; this.santa.scale.setScalar(0.9); this.santa.rotation.x = 0; this.hideMagic(); G.enterHouse(this.landB.house); });
      }
    }
  }
  // ---- Santa's ways in. Down the chimney: a twinkle, a nod ("laying his finger aside of his nose"),
  // then he spins down in a swirl of gold
  chimneyIn(dt, lt, h) {
    const s = this.santa, ch = h.chimney;
    this.tint(this.mflash, 3.0, 2.2, 0.9);
    if (lt > 2.4 && lt < 3.4) {
      const u = smooth((lt - 2.4) / 1.0); const from = this.sleigh.position.clone().add(new THREE.Vector3(0, 0.45, 0));
      s.position.lerpVectors(from, ch.clone().add(new THREE.Vector3(0, 0.4, 0)), u); s.position.y += Math.sin(u * Math.PI) * 2.2;
      s.rotation.y = Math.atan2(ch.x - from.x, ch.z - from.z);
      animSanta(s, dt, 'run', 2);
    } else if (lt >= 3.4 && lt < 3.8) {
      const u = (lt - 3.4) / 0.4;
      s.position.set(ch.x, ch.y + 0.4, ch.z); s.rotation.x = Math.sin(u * Math.PI) * 0.22; animSanta(s, dt, 'idle');
      if (!this.nodDone) { this.nodDone = true; S.twinkle(ch); const f = s.position.clone().add(new THREE.Vector3(Math.sin(s.rotation.y) * 0.25, 1.35, Math.cos(s.rotation.y) * 0.25)); for (let i = 0; i < 14; i++) this.sparks.emit(f.x, f.y, f.z, (Math.random() - 0.5) * 1.6, Math.random() * 1.4, (Math.random() - 0.5) * 1.6, 0.3, 0.8, MAGIC_COLS[i % MAGIC_COLS.length], 0, 0.3); }
    } else if (lt >= 3.8 && lt < 4.4) {
      if (!this.santaIn) { this.santaIn = true; S.magic(ch, false); S.whoosh(); S.ho(ch, 0.6); this.mflash.visible = true; this.mflash.position.copy(ch).add(new THREE.Vector3(0, 0.5, 0)); }
      const u = (lt - 3.8) / 0.6;
      s.rotation.x = 0; s.rotation.y += dt * (8 + u * 30); s.position.set(ch.x, ch.y + 0.4 - u * 2.4, ch.z); s.scale.setScalar(0.9 * Math.max(0.05, 1 - u * 0.8));
      for (let i = 0; i < 3; i++) { const a = lt * 14 + i * 2.1; this.sparks.emit(ch.x + Math.cos(a) * 0.5, ch.y + 0.3, ch.z + Math.sin(a) * 0.5, Math.cos(a + 1.6) * 1.2, 2.5 + Math.random() * 2, Math.sin(a + 1.6) * 1.2, 0.35, 1.0, MAGIC_COLS[i % MAGIC_COLS.length], 0, -0.6); }
      if (Math.random() < 0.3) this.sparks.emit(ch.x, ch.y + 0.5, ch.z, (Math.random() - 0.5) * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 2, 1, 1, '#4a3a3a', 1.5, -0.5);
      const f = Math.sin(u * Math.PI); this.mflash.scale.setScalar(2 + f * 5); this.glowOp(this.mflash, f);
    } else animSanta(s, dt, 'idle');
  }
  // No chimney: Santa holds up his magic key, turns into a comet of sparkles and slips in at the front door
  keyIn(dt, lt, h) {
    const s = this.santa, door = h.door, K = this.mkey, C = this.comet, F = this.mflash;
    this.tint(C, 3.0, 2.2, 0.8); this.tint(F, 3.0, 2.2, 0.9);
    if (!this.keyFrom) this.keyFrom = s.position.clone();
    if (lt < 2.4) { animSanta(s, dt, 'idle'); return; }
    if (lt < 3.2) {
      // the key rises over his head, spinning and twinkling
      s.rotation.y = Math.atan2(door.x - s.position.x, door.z - s.position.z); animSanta(s, dt, 'wave');
      if (!this.keyUp) { this.keyUp = true; S.magic(s.position, true); }
      const u = smooth(clamp((lt - 2.4) / 0.35, 0, 1));
      K.visible = true; K.scale.setScalar(2.2 * u); K.position.copy(s.position).add(new THREE.Vector3(0, 2.2 + u * 0.8, 0)); K.rotation.set(0, lt * 4, 0.3);
      if (Math.random() < 0.6) this.sparks.emit(K.position.x + (Math.random() - 0.5) * 0.8, K.position.y + (Math.random() - 0.5) * 0.8, K.position.z + (Math.random() - 0.5) * 0.8, 0, 0.6, 0, 0.3, 0.7, MAGIC_COLS[Math.floor(Math.random() * 3)], 0, -0.2);
      C.visible = true; C.position.copy(K.position); C.scale.setScalar(2 + u * 3); this.glowOp(C, 0.7 * u);
      this.keyFrom.copy(s.position);
      return;
    }
    if (lt < 3.95) {
      // Santa spins into sparkles; the comet carries him and the key down to the door
      if (!this.santaIn) { this.santaIn = true; S.whoosh(); }
      const sp = clamp((lt - 3.2) / 0.25, 0, 1); s.rotation.y += dt * 30; s.scale.setScalar(0.9 * (1 - sp)); s.visible = sp < 1;
      const u = smooth((lt - 3.2) / 0.75), a = this.keyFrom.clone().add(new THREE.Vector3(0, 1.0, 0)), b = door;
      const m = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 6, 0)), w = 1 - u;
      C.visible = true; this.glowOp(C, 1); C.scale.setScalar(5);
      C.position.set(w * w * a.x + 2 * w * u * m.x + u * u * b.x, w * w * a.y + 2 * w * u * m.y + u * u * b.y, w * w * a.z + 2 * w * u * m.z + u * u * b.z);
      K.position.copy(C.position).add(new THREE.Vector3(0, 0.3, 0)); K.rotation.y += dt * 12; K.scale.setScalar(2.2 * (1 - u * 0.6));
      for (let i = 0; i < 4; i++) this.sparks.emit(C.position.x, C.position.y, C.position.z, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, 0.55, 1.3, MAGIC_COLS[i % MAGIC_COLS.length], 0, 0.4);
      return;
    }
    // the door flashes gold and he's inside
    s.visible = false; K.visible = false; C.visible = false;
    if (!this.doorFlash) { this.doorFlash = true; S.magic(door, false); S.sparkle(door, 1.5); for (let i = 0; i < 40; i++) this.sparks.emit(door.x, door.y, door.z, (Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4, 0.35, 1.1, MAGIC_COLS[i % MAGIC_COLS.length], 0, 1); }
    const u = clamp((lt - 3.95) / 0.45, 0, 1), f = Math.sin(Math.min(1, u * 1.4) * Math.PI);
    F.visible = true; F.position.copy(door); F.scale.setScalar(4 + u * 10); this.glowOp(F, f);
  }
  glowOp(sp, o) { sp.material.opacity = o; sp.children.forEach(c => { c.material.opacity = o; }); }
  // Through a window: a little cloud of sparkles gathers under his boots and floats him down,
  // swaying like a snowflake, to the upstairs window, which glows and lets him in
  windowIn(dt, lt, h) {
    const s = this.santa, win = h.win, F = this.mflash;
    this.tint(F, 2.6, 2.6, 3.0);
    if (!this.keyFrom) this.keyFrom = s.position.clone();
    if (lt < 2.4) { animSanta(s, dt, 'idle'); return; }
    const out = this.frontOf(h), side = new THREE.Vector3(-out.z, 0, out.x), b = win.clone().addScaledVector(out, 0.9).add(new THREE.Vector3(0, -0.7, 0));
    if (lt < 2.8) {
      if (!this.keyUp) { this.keyUp = true; S.twinkle(s.position); S.magic(s.position, true); }
      s.rotation.y = Math.atan2(win.x - s.position.x, win.z - s.position.z); animSanta(s, dt, 'wave');
      this.bootCloud(s.position, 3);
      return;
    }
    if (lt < 3.85) {
      const u = smooth((lt - 2.8) / 1.05);
      s.position.copy(this.bez(this.keyFrom, this.keyFrom.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 2.2, 0)), b, u)).addScaledVector(side, Math.sin(u * Math.PI * 2) * 0.7 * (1 - u));
      s.rotation.y = Math.atan2(-out.x, -out.z) + Math.sin(lt * 3) * 0.3; animSanta(s, dt, 'idle');
      this.bootCloud(s.position, 3);
      F.visible = true; F.position.copy(win); F.scale.setScalar(2 + u * 2); this.glowOp(F, u * 0.7);
      return;
    }
    if (lt < 4.15) {
      if (!this.santaIn) { this.santaIn = true; S.magic(win, false); }
      const u = (lt - 3.85) / 0.3;
      s.position.lerpVectors(b, win.clone().add(new THREE.Vector3(0, -0.4, 0)), u); s.scale.setScalar(0.9 * Math.max(0.001, 1 - u)); s.visible = u < 1;
      F.visible = true; F.scale.setScalar(4 + u * 4); this.glowOp(F, 0.7 + u * 0.3);
      return;
    }
    s.visible = false;
    if (!this.doorFlash) { this.doorFlash = true; S.sparkle(win, 1.5); this.burst(win, 36, MAGIC_COLS); }
    const u = clamp((lt - 4.15) / 0.25, 0, 1); F.visible = true; F.position.copy(win); F.scale.setScalar(8 + u * 4); this.glowOp(F, 1 - u);
  }
  // Reindeer magic: the team glows and tosses their heads, streams of sparkles fly from them to
  // Santa and whirl round him, he twinkles down to a little star and drops through the roof
  deerIn(dt, lt, h) {
    const s = this.santa, C = this.comet, F = this.mflash;
    this.tint(C, 1.6, 3.0, 2.0); this.tint(F, 1.5, 3.0, 2.0);
    if (!this.keyFrom) this.keyFrom = s.position.clone();
    if (lt < 2.4) { animSanta(s, dt, 'idle'); return; }
    if (!this.keyUp) { this.keyUp = true; S.jingle(this.park.pos, 1.4, 12); S.magic(this.park.pos, true); }
    this.deerGlow(clamp((lt - 2.4) / 0.4, 0, 1) * (1 - clamp((lt - 4.0) / 0.4, 0, 1)), lt); this.parkedRate = lt < 4 ? 2.4 : 0.3;
    const top = this.keyFrom.clone().add(new THREE.Vector3(0, 1.4, 0)), roof = this.keyFrom.clone().add(new THREE.Vector3(0, -0.6, 0));
    if (lt < 3.8) {
      const u = clamp((lt - 3.0) / 0.8, 0, 1), chest = s.position.clone().add(new THREE.Vector3(0, 0.9, 0));
      s.position.copy(this.keyFrom).add(new THREE.Vector3(0, smooth(u) * 1.4, 0)); animSanta(s, dt, 'wave');
      if (lt < 3.0) s.rotation.y = Math.atan2(this.park.dir.x, this.park.dir.z); else s.rotation.y += dt * (4 + u * 22);
      this.deerStream(chest, lt < 3.0 ? 3 : 2);
      if (lt >= 3.0) this.whirl(chest, lt, 1.1 - u * 0.4);
      return;
    }
    if (lt < 4.15) {
      if (!this.santaIn) { this.santaIn = true; S.magic(this.keyFrom, false); S.whoosh(); }
      const u = (lt - 3.8) / 0.35, star = top.clone().add(new THREE.Vector3(0, 0.9, 0));
      s.position.copy(top); s.scale.setScalar(0.9 * Math.max(0.001, 1 - u * 2)); s.visible = u < 0.5; s.rotation.y += dt * 30;
      C.visible = true; this.glowOp(C, 1); C.scale.setScalar(3); C.position.lerpVectors(star, roof, u * u);
      for (let i = 0; i < 3; i++) this.sparks.emit(C.position.x, C.position.y, C.position.z, (Math.random() - 0.5) * 1.2, Math.random() * 0.8, (Math.random() - 0.5) * 1.2, 0.45, 1.0, DEER_COLS[i % DEER_COLS.length], 0, -0.2);
      return;
    }
    s.visible = false; C.visible = false;
    if (!this.doorFlash) { this.doorFlash = true; S.sparkle(roof, 1.5); this.burst(roof, 40, DEER_COLS); }
    const u = clamp((lt - 4.15) / 0.25, 0, 1); F.visible = true; F.position.copy(roof); F.scale.setScalar(3 + u * 8); this.glowOp(F, 1 - u);
  }
  lookFor(h) {
    const w = wayIn(h), p = this.park.pos;
    const at = w === 'chimney' ? h.chimney.clone().lerp(p, 0.5) : w === 'door' ? h.door.clone().lerp(p, 0.55) : w === 'window' ? h.win.clone().lerp(p, 0.5) : p.clone().addScaledVector(this.park.dir, 4);
    return at.add(new THREE.Vector3(0, -0.5, 0));
  }
  frontOf(h) { return h.front.clone().sub(h.center).setY(0).normalize(); }
  bez(a, m, b, u) { const w = 1 - u; return new THREE.Vector3(w * w * a.x + 2 * w * u * m.x + u * u * b.x, w * w * a.y + 2 * w * u * m.y + u * u * b.y, w * w * a.z + 2 * w * u * m.z + u * u * b.z); }
  tint(sp, r, g, b) { sp.material.color.setRGB(r, g, b); }
  burst(p, n, cols) { for (let i = 0; i < n; i++) this.sparks.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4, 0.4, 1.1, cols[i % cols.length], 0, 1.2); }
  bootCloud(p, n) { for (let i = 0; i < n; i++) this.sparks.emit(p.x + (Math.random() - 0.5) * 0.9, p.y + 0.05, p.z + (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.4, -0.2, (Math.random() - 0.5) * 0.4, 0.4, 0.8, MAGIC_COLS[Math.floor(Math.random() * 4)], 0.1, 0.3); }
  whirl(c, t, r) { for (let i = 0; i < 4; i++) { const a = t * 9 + i * Math.PI / 2; this.sparks.emit(c.x + Math.cos(a) * r, c.y - 0.6 + i * 0.4, c.z + Math.sin(a) * r, -Math.sin(a) * 2, 0.8, Math.cos(a) * 2, 0.4, 0.8, DEER_COLS[i % DEER_COLS.length], 0, -0.3); } }
  // sparkles that arc from the reindeer to a point
  deerStream(to, n) {
    const T_ = this.team, L = 0.55;
    for (let i = 0; i < n; i++) { const d = T_[Math.floor(Math.random() * T_.length)]; if (!d) continue; const a = d.position; this.sparks.emit(a.x, a.y + 0.6, a.z, (to.x - a.x) / L * 1.15, (to.y - a.y - 0.6) / L + 1.5, (to.z - a.z) / L * 1.15, 0.4, L, DEER_COLS[Math.floor(Math.random() * DEER_COLS.length)], 0, 5.4); }
  }
  deerGlow(k, t) {
    this.dglow.forEach((g, i) => { const d = this.team[i]; g.visible = !!d && k > 0.01; if (!g.visible) return; g.position.copy(d.position).add(new THREE.Vector3(0, 0.6, 0)); this.glowOp(g, k * (0.75 + 0.25 * Math.sin(t * 7 + i * 1.3))); });
  }
  hideMagic() { this.mkey.visible = false; this.comet.visible = false; this.mflash.visible = false; this.dglow.forEach(g => { g.visible = false; }); this.keyFrom = null; this.doorFlash = false; this.keyUp = false; this.nodDone = false; }
  // where to stand to watch Santa on the roof: out over the street in front of the house
  watchPos(h) {
    const c = h.center || h.roofTop, f = (h.front || c.clone().add(new THREE.Vector3(0, 0, 10))).clone().sub(c).setY(0).normalize();
    // for the front door or a window, watch from further out in front and lower, so the roof and the way in both show
    const way = wayIn(h);
    const p = way === 'door' ? this.park.pos.clone().addScaledVector(f, 22).addScaledVector(this.park.dir, -7).add(new THREE.Vector3(0, 1.5, 0))
      : way === 'window' ? this.park.pos.clone().addScaledVector(f, 17).addScaledVector(this.park.dir, -5).add(new THREE.Vector3(0, 2.5, 0))
      : this.park.pos.clone().addScaledVector(f, 13).addScaledVector(this.park.dir, -9).add(new THREE.Vector3(0, 7.5, 0));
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
    this.parkedRate = 0.3; this.popDone = false; this.hideMagic();
    this.team.forEach((d, i) => d.position.copy(this.park.deer[i]));
    this.refreshDelivered(); this.refreshHud();
  }
  takeoff(dt) {
    const G = this.G, h = this.landB.house, ch = h.chimney;
    this.tt += dt;
    if (G.input.takeTaps().length && this.tt > 0.4 && this.tt < 2.6) this.tt = 2.6;
    const t = this.tt;
    const camPos = this.watchPos(h);
    if (t < 2.6) {
      const way = wayIn(h);
      this.thirdPerson(camPos, this.lookFor(h));
      if (h.noChimney && t < 1.8) { if (way === 'window') this.windowOut(dt, t, h, camPos); else if (way === 'deer') this.deerOut(dt, t, h, camPos); else this.keyOut(dt, t, h, camPos); }
      else if (t < 0.8) { const u = t / 0.8; this.santa.userData.seated = false; this.santa.position.set(ch.x, ch.y - 1.6 + u * 2.2, ch.z); animSanta(this.santa, dt, 'wave'); if (!this.hoDone && t > 0.2) { this.hoDone = true; S.ho(ch); S.sparkle(ch, 1.5); for (let i = 0; i < 30; i++) this.sparks.emit(ch.x, ch.y + 0.5, ch.z, (Math.random() - 0.5) * 4, Math.random() * 4, (Math.random() - 0.5) * 4, 0.5, 1.2, ['#ffd040', '#fff', '#ff6070'][i % 3], 0, 2); } }
      else if (t < 1.8) { const u = smooth((t - 0.8) / 1.0); const to = this.sleigh.position.clone().add(new THREE.Vector3(0, 0.42, 0)).addScaledVector(this.park.dir, -0.42); this.santa.position.lerpVectors(ch.clone().add(new THREE.Vector3(0, 0.6, 0)), to, u); this.santa.position.y += Math.sin(u * Math.PI) * 2; animSanta(this.santa, dt, 'run', 2); this.santa.rotation.y = this.park.yaw + Math.PI; }
      else { if (h.noChimney) this.hideMagic(); this.seatSanta(dt, 'drive'); this.parkedRate = 1.4; if (!this.jingled) { this.jingled = true; S.jingle(this.park.pos, 1.5, 8); } }
      if (t > 1.9) { // lift off
        const u = (t - 1.9) / 0.7; const lift = u * u * 6;
        this.sleigh.position.y = this.park.pos.y - 0.2 + lift; this.seatSanta(dt, 'drive');
        this.park.deer.forEach((p, i) => p.y += dt * 5);
      }
    } else {
      // swoop into Santa's seat
      if (!this.swInit) { this.swInit = true; this.hideMagic(); this.santa.visible = true; this.santa.scale.setScalar(0.9); this.swFrom = this.camera.getWorldPosition(new THREE.Vector3()); this.swFromQ = this.camera.getWorldQuaternion(new THREE.Quaternion()); this.pos.copy(this.sleigh.position).add(new THREE.Vector3(0, 1.55, 0)); this.applyRig(); }
      const u = smooth(clamp((t - 2.6) / 0.9, 0, 1));
      this.pos.addScaledVector(this.fwd(_v), dt * 14 * u); this.pos.y += dt * 6 * u; this.applyRig();
      this.sleigh.position.copy(this.pos).add(new THREE.Vector3(0, -1.55, 0)); this.seatSanta(dt, 'drive');
      this.blendToSeat(u);
      if (u >= 1) { this.swInit = false; this.jingled = false; this.park = null; this.parkedRate = null; this.firstPerson(); this.state = 'fly'; this.speed = 18; G.ui.mode('flight'); this.refreshHud(); this.afterHouse && this.afterHouse(); this.afterHouse = null; }
    }
  }
  // out of a house with no chimney: the front door flashes, a comet of sparkles flies up to the sleigh, and Santa pops out of it
  keyOut(dt, t, h, camPos) {
    const s = this.santa, door = h.door, C = this.comet, F = this.mflash;
    this.tint(C, 3.0, 2.2, 0.8); this.tint(F, 3.0, 2.2, 0.9);
    const seat = this.sleigh.position.clone().add(new THREE.Vector3(0, 0.42, 0)).addScaledVector(this.park.dir, -0.42);
    s.userData.seated = false;
    if (t < 0.35) {
      s.visible = false;
      if (!this.hoDone) { this.hoDone = true; S.magic(door, true); for (let i = 0; i < 30; i++) this.sparks.emit(door.x, door.y, door.z, (Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3, 0.35, 1, MAGIC_COLS[i % MAGIC_COLS.length], 0, 1); }
      const f = Math.sin((t / 0.35) * Math.PI * 0.5); F.visible = true; F.position.copy(door); F.scale.setScalar(4 + f * 8); this.glowOp(F, f);
      return;
    }
    if (t < 1.1) {
      this.glowOp(F, Math.max(0, F.material.opacity - dt * 4)); F.visible = F.material.opacity > 0;
      const u = smooth((t - 0.35) / 0.75), w = 1 - u, a = door, b = seat, m = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 6, 0));
      C.visible = true; this.glowOp(C, 1); C.scale.setScalar(5);
      C.position.set(w * w * a.x + 2 * w * u * m.x + u * u * b.x, w * w * a.y + 2 * w * u * m.y + u * u * b.y, w * w * a.z + 2 * w * u * m.z + u * u * b.z);
      for (let i = 0; i < 4; i++) this.sparks.emit(C.position.x, C.position.y, C.position.z, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, 0.55, 1.3, MAGIC_COLS[i % MAGIC_COLS.length], 0, 0.4);
      return;
    }
    // Santa pops out of the comet, right in his seat, and waves
    F.visible = false;
    const u = clamp((t - 1.1) / 0.35, 0, 1);
    if (!this.popDone) { this.popDone = true; S.ho(seat); S.sparkle(seat, 1.5); for (let i = 0; i < 30; i++) this.sparks.emit(seat.x, seat.y + 0.6, seat.z, (Math.random() - 0.5) * 4, Math.random() * 4, (Math.random() - 0.5) * 4, 0.4, 1.1, MAGIC_COLS[i % MAGIC_COLS.length], 0, 2); }
    this.glowOp(C, 1 - u); C.visible = u < 1; C.position.copy(seat).add(new THREE.Vector3(0, 0.7, 0));
    s.visible = true; s.position.copy(seat); s.rotation.set(0, Math.atan2(camPos.x - seat.x, camPos.z - seat.z), 0);
    s.scale.setScalar(0.9 * (u < 1 ? 0.1 + u * 1.05 : 1)); animSanta(s, dt, 'wave');
  }
  seatSpot() { return this.sleigh.position.clone().add(new THREE.Vector3(0, 0.42, 0)).addScaledVector(this.park.dir, -0.42); }
  facing(p, camPos) { return Math.atan2(camPos.x - p.x, camPos.z - p.z); }
  // out of a window: it glows, and Santa floats up from it to the sleigh on his cloud of sparkles
  windowOut(dt, t, h, camPos) {
    const s = this.santa, win = h.win, F = this.mflash, seat = this.seatSpot(), out = this.frontOf(h), side = new THREE.Vector3(-out.z, 0, out.x);
    const b = win.clone().addScaledVector(out, 0.9).add(new THREE.Vector3(0, -0.7, 0));
    s.userData.seated = false; this.tint(F, 2.6, 2.6, 3.0);
    if (t < 0.35) {
      s.visible = false;
      if (!this.hoDone) { this.hoDone = true; S.magic(win, true); this.burst(win, 24, MAGIC_COLS); }
      const f = Math.sin((t / 0.35) * Math.PI * 0.5); F.visible = true; F.position.copy(win); F.scale.setScalar(3 + f * 5); this.glowOp(F, f);
      return;
    }
    if (t < 1.45) {
      this.glowOp(F, Math.max(0, F.material.opacity - dt * 2)); F.visible = F.material.opacity > 0;
      const u = smooth((t - 0.35) / 1.1);
      s.visible = true; s.scale.setScalar(0.9 * Math.min(1, 0.15 + (t - 0.35) * 3));
      s.position.copy(this.bez(b, b.clone().lerp(seat, 0.5).add(new THREE.Vector3(0, 2.2, 0)), seat, u)).addScaledVector(side, Math.sin(u * Math.PI * 2) * 0.6 * (1 - u));
      s.rotation.set(0, this.facing(s.position, camPos), 0); animSanta(s, dt, 'wave');
      this.bootCloud(s.position, 3);
      return;
    }
    F.visible = false;
    if (!this.popDone) { this.popDone = true; S.ho(seat); S.sparkle(seat, 1.2); }
    s.visible = true; s.scale.setScalar(0.9); s.position.copy(seat); s.rotation.set(0, this.facing(seat, camPos), 0); animSanta(s, dt, 'wave');
  }
  // reindeer magic out: the team glows and sends sparkles to the sleigh, they whirl, and Santa appears in his seat
  deerOut(dt, t, h, camPos) {
    const s = this.santa, F = this.mflash, seat = this.seatSpot(), chest = seat.clone().add(new THREE.Vector3(0, 0.9, 0));
    s.userData.seated = false; this.tint(F, 1.5, 3.0, 2.0);
    this.deerGlow(clamp(t / 0.4, 0, 1) * (1 - clamp((t - 1.5) / 0.3, 0, 1)), t); this.parkedRate = t < 1.5 ? 2.4 : 0.3;
    if (!this.hoDone) { this.hoDone = true; S.jingle(this.park.pos, 1.4, 12); S.magic(seat, true); }
    if (t < 0.9) { s.visible = false; this.deerStream(chest, 3); if (t > 0.4) this.whirl(chest, t, 1.0); return; }
    if (!this.popDone) { this.popDone = true; S.ho(seat); S.sparkle(seat, 1.5); this.burst(chest, 36, DEER_COLS); F.visible = true; F.position.copy(chest); }
    const u = clamp((t - 0.9) / 0.35, 0, 1);
    F.scale.setScalar(3 + u * 5); this.glowOp(F, 1 - u); F.visible = u < 1;
    s.visible = true; s.position.copy(seat); s.rotation.set(0, this.facing(seat, camPos) + (1 - u) * 6, 0); s.scale.setScalar(0.9 * (u < 1 ? 0.1 + u * 1.05 : 1)); animSanta(s, dt, 'wave');
    if (t < 1.3) this.whirl(chest, t, 0.9);
  }
  blendToSeat(u) {
    this.rig.updateMatrixWorld(true); const seatPos = this.rig.localToWorld(this.seat.clone()), rigQ = this.rig.getWorldQuaternion(new THREE.Quaternion()), seatQ = rigQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.seatPitch));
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
    this.seatSanta(dt, this.attT % 8 < 2 ? 'wave' : 'drive');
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
    this.seatSanta(dt, 'drive');
    this.bank = damp(this.bank, 0, 3, dt);
    this.blendToSeat(u);
    if (u >= 1) { this.firstPerson(); this.state = 'fly'; this.speed = 22; this.G.ui.mode('flight'); this.refreshHud(); this.G.ui.toast(`${this.def.name}` + (this.def.kind ? ` · ${this.def.kind}` : ''), 3); this.autoQuest(); }
  }
  // ---------------------------------------------------------------- story pictures: the camera sets up a scene in the 3D world
  storyShot(name) {
    const L = this.town.landmarks, star = L.star, V = (x, y, z) => new THREE.Vector3(x, y, z);
    const gy = (x, z) => Math.max(this.town.H(x, z), 0);
    this.state = 'shot'; this.G.ui.reticle(0, 0, false); this.G.ui.arrow(0, 0, 0, false); this.G.ui.questChip(null);
    if (this.quest) { this.quest.end(false); this.quest = null; }
    this.elfyClear(); this.dash.visible = false; this.santa.visible = false; this.sleigh.visible = false; this.elfyObj.visible = false;
    this.park = null; this.parkedRate = 0.3;
    if (this.town.caneMesh) this.town.caneMesh.visible = false; if (this.town.caneHalo) this.town.caneHalo.visible = false;
    const sh = this.shot = { name, t: 0, drift: V(0, 0, 0), santa: null, pose: 'idle' };
    const plaza = L.plaza || V(0, 0, 30), stb = L.stables || V(72, 0, 30);
    // the sleigh parked in the village square, facing the workshop
    const parkSleigh = (x, z, yaw) => {
      const p = V(x, gy(x, z) + 0.35, z); this.sleigh.visible = true; this.sleigh.position.copy(p); this.sleigh.rotation.set(0, yaw, 0);
      const dir = V(-Math.sin(yaw), 0, -Math.cos(yaw)), side = V(dir.z, 0, -dir.x);
      this.yaw = yaw; this.pos.copy(p).add(V(0, 1.2, 0)); this.applyRig();
      this.park = { pos: p, yaw, dir, deer: this.team.map(d => { const u = d.userData, sx = u.col === 2 ? 0 : u.col ? 0.9 : -0.9; const q = p.clone().addScaledVector(dir, 5.2 + u.row * 2.7).addScaledVector(side, sx); q.y = gy(q.x, q.z) + 1.1; return q; }) };
      this.team.forEach((d, i) => d.position.copy(this.park.deer[i]));
      return { p, dir, side };
    };
    if (name === 'pole') {
      star.set(1); this.setStorm(0); this.setDawn(0);
      sh.cam = star.pos.clone().add(V(70, -26, 150)); sh.look = star.pos.clone().lerp(plaza, 0.55); sh.drift.set(-2.2, 0.4, 0);
      parkSleigh(plaza.x + 6, plaza.z + 15, Math.PI / 2);
    } else if (name === 'storm') {
      star.set(0); this.setStorm(1);
      sh.cam = star.pos.clone().add(V(46, -22, 78)); sh.look = star.pos.clone().add(V(0, -14, 0)); sh.drift.set(1.5, -0.3, 1.2);
      S.gust(); setTimeout(() => S.gust(), 1600);
    } else if (name === 'stable') {
      this.setStorm(0.25); star.set(0);
      // the four reindeer who are left, in a row by the stables, and Santa buttoning his coat
      const yaw = Math.PI; this.yaw = yaw; this.pos.set(stb.x, gy(stb.x, stb.z) + 1.2, stb.z + 4); this.applyRig();
      this.park = { deer: this.team.map((d, i) => { const x = stb.x - 6 + i * 4, z = stb.z + 3; return V(x, gy(x, z) + 1.1, z); }) };
      this.team.forEach((d, i) => { d.position.copy(this.park.deer[i]); });
      sh.santa = V(stb.x + 1, gy(stb.x, stb.z + 7) + 0.45, stb.z + 7); sh.santaYaw = 0; sh.pose = 'wave';
      sh.cam = V(stb.x + 3, gy(stb.x, stb.z + 20) + 6, stb.z + 21); sh.look = V(stb.x, gy(stb.x, stb.z) + 2.6, stb.z + 3); sh.drift.set(-0.6, 0, -0.5);
    } else if (name === 'sleigh' || name === 'land' || name === 'end') {
      const dawn = name !== 'sleigh';
      this.setStorm(dawn ? 0 : 0.2); this.setDawn(dawn ? 1 : 0); star.set(dawn ? 1 : 0);
      const P = parkSleigh(plaza.x + 4, plaza.z + 16, Math.PI / 2);
      // Elfy hops up on the front of the sleigh
      this.elfyObj.visible = true; this.elfyObj.scale.setScalar(0.9);
      this.elfyObj.position.copy(P.p).addScaledVector(P.dir, 1.25).add(V(0, 1.0, 0)); this.elfyObj.rotation.set(0, Math.atan2(P.side.x, P.side.z), 0);
      sh.santa = P.p.clone().addScaledVector(P.side, 1.9).addScaledVector(P.dir, 0.2); sh.santa.y = gy(sh.santa.x, sh.santa.z) + 0.45; sh.santaYaw = Math.atan2(P.side.x, P.side.z); sh.pose = name === 'end' ? 'wave' : 'idle';
      // Mrs. Claus comes out with the cocoa: beside Santa for the landing, across the sleigh for the last page
      if ((name === 'land' || name === 'end') && L.mrsClaus) {
        const m = L.mrsClaus, q = name === 'land' ? P.p.clone().addScaledVector(P.side, 2.3).addScaledVector(P.dir, -2.6) : P.p.clone().addScaledVector(P.side, -2.4).addScaledVector(P.dir, 0.6);
        m.position.set(q.x, gy(q.x, q.z) + 0.2, q.z); const to = sh.santa.clone().sub(q); m.rotation.y = Math.atan2(to.x, to.z);
      }
      if (name === 'end') { sh.cam = P.p.clone().addScaledVector(P.side, 7).addScaledVector(P.dir, -3).add(V(0, 2.6, 0)); sh.look = P.p.clone().addScaledVector(P.side, 1).add(V(0, 1.2, 0)); sh.drift.set(0, 0.1, 0); }
      else { sh.cam = P.p.clone().addScaledVector(P.side, 15).addScaledVector(P.dir, -7).add(V(0, 6, 0)); sh.look = P.p.clone().addScaledVector(P.dir, 3).add(V(0, 1, 0)); sh.drift = P.dir.clone().multiplyScalar(0.8); }
    } else if (name === 'morning') {
      this.setStorm(0); this.setDawn(1); star.set(1);
      sh.cam = V(-150, 80, 230); sh.look = V(0, 20, -20); sh.drift.set(3, -0.5, -2);
    }
    if (sh.santa) { this.santa.visible = true; this.santa.scale.setScalar(0.9); this.santa.userData.seated = false; this.santa.position.copy(sh.santa); this.santa.rotation.set(0, sh.santaYaw || 0, 0); }
    this.camera.fov = 55; this.camera.updateProjectionMatrix();
    this.shotTick(0);
  }
  shotTick(dt) {
    const sh = this.shot; if (!sh) return; sh.t += dt;
    this.thirdPerson(sh.cam.clone().addScaledVector(sh.drift, sh.t), sh.look);
    this.camera.fov = 55; this.camera.updateProjectionMatrix();
    if (sh.santa) animSanta(this.santa, dt, sh.pose);
    if (this.elfyObj.visible) animElf(this.elfyObj, dt, Math.sin(sh.t * 1.3) > 0 ? 'wave' : 'idle');
    this.wind.set(this.storm * 30, 0); this.bells.set(0, null);
  }
  endShot() { this.shot = null; this.park = null; this.parkedRate = null; this.elfyObj.visible = false; this.elfyObj.scale.setScalar(3); if (this.town.caneMesh) this.town.caneMesh.visible = true; if (this.town.caneHalo) this.town.caneHalo.visible = true; }
  // ---------------------------------------------------------------- the Christmas Star lights up (the end of the storm)
  lightStar(stars) {
    const G = this.G, star = this.town.landmarks.star;
    this.state = 'starlit'; this.sl = { t: 0, stars, from: star.lit, sent: 0 };
    G.ui.reticle(0, 0, false); G.ui.arrow(0, 0, 0, false); G.ui.questChip(null); G.ui.hideBubble(); this.elfyClear(); G.ui.mode(null);
    if (this.town.caneMesh) this.town.caneMesh.visible = false; if (this.town.caneHalo) this.town.caneHalo.visible = false;
    let n = 0; G.save.towns.forEach(t => n += Object.keys(t.houses).length); this.sl.n = Math.max(15, n);
    // hover the sleigh in front of the star, Santa holding up his mitten
    const toStar = star.pos.clone().sub(this.pos).setY(0).normalize();
    this.sl.at = star.pos.clone().addScaledVector(toStar, -16).add(new THREE.Vector3(0, -3, 0));
    this.sl.yaw = Math.atan2(-toStar.x, -toStar.z);
    this.sl.cam0 = this.camera.getWorldPosition(new THREE.Vector3());
    const side = new THREE.Vector3(-toStar.z, 0, toStar.x);
    this.sl.cam1 = this.sl.at.clone().addScaledVector(side, 20).addScaledVector(toStar, -16).add(new THREE.Vector3(0, 4, 0));
    this.sl.cam2 = star.pos.clone().addScaledVector(side, 60).addScaledVector(toStar, -140).add(new THREE.Vector3(0, 22, 0));
    this.dash.visible = false; this.sleigh.visible = true; this.santa.visible = true;
    playSong('silent', { fade: 1.5 });
  }
  starlit(dt) {
    const G = this.G, sl = this.sl, star = this.town.landmarks.star; sl.t += dt;
    const t = sl.t, k0 = smooth(clamp(t / 1.8, 0, 1));
    this.pos.lerp(sl.at, 1 - Math.exp(-2 * dt)); this.yaw += angDiff(this.yaw, sl.yaw) * Math.min(1, dt * 2); this.pitch = damp(this.pitch, 0, 3, dt); this.bank = damp(this.bank, 0, 3, dt); this.speed = 6;
    this.applyRig();
    this.sleigh.position.copy(this.pos).add(new THREE.Vector3(0, -1.55, 0)); this.sleigh.rotation.set(0, this.yaw, 0);
    this.seatSanta(dt, t > 1.2 && t < 5 ? 'wave' : 'drive');
    // camera: out beside the sleigh, then pulling back to see the whole sky change
    const look = this.pos.clone().lerp(star.pos, clamp((t - 1) / 2, 0.3, 0.7));
    const cp = t < 5 ? sl.cam0.clone().lerp(sl.cam1, k0) : sl.cam1.clone().lerp(sl.cam2, smooth(clamp((t - 5) / 4, 0, 1)));
    this.thirdPerson(cp, t < 5 ? look : look.lerp(star.pos.clone().add(new THREE.Vector3(0, -30, 0)), smooth(clamp((t - 5) / 4, 0, 1))));
    this.camera.fov = 55; this.camera.updateProjectionMatrix();
    // a stream of light, one spark for every house, from the sleigh to the star
    if (t > 1.4 && t < 4.4) {
      const want = Math.floor((t - 1.4) / 3 * sl.n);
      while (sl.sent < want) {
        sl.sent++; const v = star.pos.clone().sub(this.pos); const fl = 1.1;
        for (let i = 0; i < 3; i++) this.sparks.emit(this.pos.x, this.pos.y + 0.8, this.pos.z, v.x / fl + (Math.random() - 0.5) * 3, v.y / fl + (Math.random() - 0.5) * 3, v.z / fl + (Math.random() - 0.5) * 3, 0.9, 1.1, ['#ffd040', '#fff2a0', '#ff8a50', '#9ad8ff'][sl.sent % 4], 0, 1);
        if (sl.sent % 3 === 0) S.pick(Math.min(10, sl.sent / 3));
      }
      star.set(lerp(sl.from, 0.6, (t - 1.4) / 3));
    }
    if (t > 4.4 && !sl.boom) {
      sl.boom = true; star.set(1); S.starLit(); this.shake = 1;
      for (let i = 0; i < 120; i++) { const a = Math.random() * Math.PI * 2, b = (Math.random() - 0.5) * Math.PI; this.sparks.emit(star.pos.x, star.pos.y, star.pos.z, Math.cos(a) * Math.cos(b) * 26, Math.sin(b) * 26, Math.sin(a) * Math.cos(b) * 26, 1.6, 2, ['#ffd040', '#fff6d0', '#ff7a5a', '#7affd0'][i % 4], 0, 0.3); }
    }
    // the storm lets go, and the sky turns pink and gold
    if (t > 4.6) { const k = smooth(clamp((t - 4.6) / 4, 0, 1)); this.setStorm(1 - k); this.setDawn(k); }
    if (t > 5.5 && !sl.song) { sl.song = true; playSong('deck', { fade: 2 }); }
    this.wind.set(this.storm * 30, 0); this.bells.set(0.8, [this.pos.x, this.pos.y, this.pos.z]);
    if (t > 9.5 && !sl.done) { sl.done = true; G.stormDone(sl.stars); }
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
