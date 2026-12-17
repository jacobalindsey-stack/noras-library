// Christmas Dash: inside a house. Santa sneaks from the fireplace (or, in a house
// with no chimney, the front door he opens by magic) to the tree
// with presents, eats the cookies, drinks the milk and takes the carrots,
// then goes back up the chimney. Everything that moves is real physics, and
// every bump, creak and crash is heard by the house: the noise meter adds it
// up, and if it gets too loud a child gets up with a flashlight.
import * as CANNON from '../lib/cannon-es.min.js';
import { THREE, Geo, T, MAT, Puffs, haloTexture, beamMaterial } from './gfx.js';
import { FURN } from './furniture.js';
import { HOUSES } from './houses.js';
import { wayIn } from './towns.js';
import { makeSanta, animSanta, makeKid, animKid, makeDog, animDog, makeCat, animCat, makeElf, animElf, makeElfy, CREW, makePresent, GIFT_COLORS, makeBun, animBun, makeMagicKey } from './models.js';
import { S, Spot, setReverb, setListener, stopLoops } from './audio.js';
import { playSong, setTension, setDuck } from './music.js';
import { clamp, damp, rng, lerp, angDiff, rand, smooth } from './util.js';
import { NAMES } from './names.js';
import { drawElfFace } from './ui.js';

const WH = 3.2, D = 7, DOOR_Z = 4.3, CELL = 0.25, SR = 0.34;
const PACE = { tip: 1.05, walk: 2.1, run: 3.7 };
const STRIDE = { tip: 0.42, walk: 0.68, run: 1.05 };
const STEP_NOISE = { tip: 0, walk: 3.4, run: 9 };
const MAT_NOISE = { glass: 7, ceramic: 7, metal: 8, wood: 4, plastic: 3, soft: 1.2, marble: 1.4, present: 0, toy: 2.5 };
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

export class House {
  constructor(G) { this.G = G; this.active = false; }

  // ================================================================ build
  enter(h, townIdx) {
    const G = this.G;
    this.h = h; this.town = townIdx;
    const key = h.burrow ? 'buns' : h.layout || h.id;
    const L = this.L = HOUSES[key];
    this.r = rng(L.seed * 977 + 13);
    // the difficulty and the golden hourglass change how long Santa has
    const lv = G.level || { time: 1, noise: 1, wake: 1 }, up = (G.save.upgrades || {});
    this.lv = lv; this.boots = 1 - (up.boots || 0) * 0.18;
    this.t = 0; this.time = Math.round(L.time * lv.time * (1 + (up.glass || 0) * 0.12)); this.timeMax = this.time;
    this.noise = 0; this.quietT = 0; this.kidUps = 0; this.caught = false; this.timeUp = false; this.ended = false;
    this.photoCanvas = null; this.treats = 0; this.hushT = 0; this.sandT = 0; this.eyesT = 0; this.snoozeT = 0; this.rushT = 0;
    this.elfUsed = [false, false, false, false]; this.events = [];
    this.leaving = false; this.reported = false; this.seq = null; this.elfyFound = false; this.fxList = []; this.hideRings = null; this.ring = null; this.elfShow = null; this.nibbin = null; this.buns = null; this.ringOn = false; this.actNow = null;
    const sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color('#05040c');
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
    this.puffs = new Puffs(sc, 260, false); this.sparks = new Puffs(sc, 300, true);
    // ---- the rooms side by side
    let x = 0;
    this.rooms = L.rooms.map((o, i) => { const R = { i, X0: x, w: o.w, d: D, o, doorL: i > 0, doorR: i < L.rooms.length - 1 }; x += o.w; return R; });
    this.W = x;
    // ---- build context shared with the furniture
    const c = this.ctx = {
      g: new Geo(L.seed, 0.06), glow: new Geo(L.seed + 1, 0), r: this.r, seed: L.seed,
      obsL: [], surfs: [], hides: [], elfys: [], perches: [], rugs: [], spots: {}, wins: [], props: [], adds: [],
      add: o => { sc.add(o); c.adds.push(o); }, obs: o => c.obsL.push(o), surf: o => c.surfs.push(o), hide: (x, z) => c.hides.push(new THREE.Vector3(x, 0, z)),
      elfyAt: ([x, z], y) => c.elfys.push(new THREE.Vector3(x, y, z)), perch: v => c.perches.push(v), rug: r => c.rugs.push(r), spot: (n, v) => { c.spots[n] = v; },
      window: (x, room) => c.wins.push({ x, w: 1.25, sill: 0.95, top: 2.35, room }), kidDoorAt: x => { c.kidDoor = { x }; },
    };
    // no chimney: Santa came in by his magic key at the front door, through a window, or by reindeer magic
    this.magicDoor = !!(h.noChimney || h.magic) && L.rooms.some(o => o.t === 'living');
    this.way = this.magicDoor ? wayIn(h) : 'chimney';
    this.rooms.forEach(R => TEMPLATES[R.o.t](R, c, R.o, this));
    this.buildShell();
    // ---- the static house in one mesh, lights on the strings in another
    const stat = c.g.mesh(); stat.castShadow = true; stat.receiveShadow = true; sc.add(stat);
    if (!c.glow.empty) { this.glowMesh = c.glow.mesh(MAT.glow, false); sc.add(this.glowMesh); }
    this.obs = c.obsL;
    // ---- physics
    this.buildPhysics();
    // ---- lights
    this.buildLights();
    // ---- things to do
    this.buildTasks();
    // ---- who's in the house
    this.santa = this.makeSantaActor();
    this.late = { ...c, g: new Geo(L.seed + 7, 0.06) };
    this.buildKid();
    if (!this.late.g.empty) { const lm = this.late.g.mesh(); lm.castShadow = true; lm.receiveShadow = true; sc.add(lm); }
    this.pets = []; this.rooms.forEach(R => { if (R.o.dog) this.addDog(R); if (R.o.cat) this.addCat(R); });
    this.buildTraps();
    this.buildCreaks();
    this.buildNav();
    c.hides = c.hides.filter(h => { const [ix, iz] = this.cellOf(h.x, h.z); return this.walkable(ix, iz); });
    this.buildElfy();
    this.markers();
    // ---- camera and sound
    this.camT = new THREE.Vector3(); this.camPos = null;
    G.gfx.use(sc, this.camera, { bloom: 0.55, radius: 0.5, threshold: 0.85, exposure: 1.25 });
    G.gfx.onResize = () => this.frame(true);
    setReverb({ decay: 0.95, wet: 0.42, bright: 0.55, pre: 0.012 });
    this.spotsAudio = [];
    if (c.spots.fire) this.spotsAudio.push(this.fireSnd = new Spot('fire', c.spots.fire, { ref: 1.6, level: 1 }));
    if (c.spots.clock) this.spotsAudio.push(new Spot('tick', c.spots.clock, { ref: 1.2 }));
    if (c.spots.fridge) this.spotsAudio.push(new Spot('hum', c.spots.fridge, { ref: 1.2 }));
    playSong('sneak', { restart: true, fade: 1.5 }); setTension(0); setDuck(1);
    G.ui.mode('house'); this.refreshHud();
    this.active = true;
    this.frame(true);
    const e = c.spots.entry;
    if (this.magicDoor) {
      // no chimney: the front door (or the window) flashes and Santa grows out of the sparkles,
      // or the reindeer's magic sets him down in a whirl of green and gold
      const at = this.way === 'window' ? c.spots.sill : e, cols = this.way === 'deer' ? DEER_COLS : MAGIC_COLS;
      S.magic(at, false); S.ho(e, 0.5); this.santa.obj.scale.setScalar(0.1); this.doorGlow = 10;
      if (this.way === 'deer') S.jingle(e, 1.2, 10);
      if (this.way === 'window') this.santa.pos.set(at.x, at.y, at.z);
      for (let i = 0; i < 60; i++) this.sparks.emit(at.x + (rand() - 0.5) * 0.6, (this.way === 'window' ? at.y : 0.3) + rand() * 1.6, at.z - (this.way === 'door' ? 0.6 : 0.2) + rand() * 0.5, (rand() - 0.5) * 2.4, rand() * 1.6, rand() * 1.8, 0.14, 1.4, cols[i % cols.length], 0, -0.2);
    } else {
      // Santa lands in the fireplace in a puff of soot
      S.soot(e); S.ho(e, 0.5);
      for (let i = 0; i < 40; i++) this.puffs.emit(e.x + (rand() - 0.5) * 0.8, 0.4 + rand() * 1.2, e.z - 0.5 + rand() * 0.5, (rand() - 0.5) * 2, rand() * 1.5, rand() * 1.5, 0.35, 1.4, '#3a3030', 0.4, -0.1);
    }
    this.intro = 1.2;
  }
  exit() {
    if (!this.active) return;
    this.active = false;
    this.hideStick();
    stopLoops(l => l instanceof Spot);
    setTension(0);
    this.G.ui.hideCue.hidden = true;
    this.G.gfx.onResize = null;
    this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.scene = null; this.world = null;
  }

  // ---- walls, floors, the night outside the windows
  buildShell() {
    const c = this.ctx, g = c.g, sc = this.scene, W = this.W;
    const wallC = { living: ['#2f5a46', '#e8dcc0'], kitchen: ['#e8d898', '#f4f1ea'], hall: ['#3a4a7a', '#e8dcc0'], playroom: ['#3a8a8a', '#f4d0e0'], dining: ['#7a2a32', '#e8dcc0'] };
    const buns = this.L.buns;
    this.rooms.forEach(R => {
      const [wc, trim] = buns ? ['#6a4a32', '#8a6a4a'] : wallC[R.o.t];
      const X0 = R.X0, w = R.w;
      // floor
      if (R.o.t === 'kitchen' && !buns) { for (let ix = 0; ix < Math.ceil(w / 0.5); ix++) for (let iz = 0; iz < Math.ceil(D / 0.5); iz++) g.box(0.5, 0.06, 0.5, (ix + iz) % 2 ? '#e8e0d0' : '#4a5a7a', T(X0 + ix * 0.5 + 0.25, -0.03, iz * 0.5 + 0.25)); R.floor = 'tile'; }
      else { const plank = buns ? ['#7a5a3a', '#6a4a2e'] : ['#8a5a32', '#7a4e2a', '#946238']; for (let iz = 0; iz < Math.ceil(D / 0.22); iz++) { let px = X0; let k = iz; while (px < X0 + w - 0.01) { const len = Math.min(X0 + w - px, 1.4 + ((iz * 7 + k * 3) % 5) * 0.35); g.box(len - 0.02, 0.08, 0.205, plank[(iz + k) % plank.length], T(px + len / 2, -0.04, iz * 0.22 + 0.11)); px += len; k++; } } R.floor = 'wood'; }
      // back wall with holes for windows and the kid's door
      const holes = c.wins.filter(h => h.x > X0 && h.x < X0 + w).map(h => ({ x0: h.x - h.w / 2, x1: h.x + h.w / 2, y0: h.sill, y1: h.top, win: h }));
      if (c.kidDoor && c.kidDoor.x > X0 && c.kidDoor.x < X0 + w) holes.push({ x0: c.kidDoor.x - 0.55, x1: c.kidDoor.x + 0.55, y0: 0, y1: 2.2, door: true });
      holes.sort((a, b) => a.x0 - b.x0);
      let px = X0;
      const wall = (x0, x1, y0, y1) => { if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return; g.box(x1 - x0, y1 - y0, 0.2, wc, T((x0 + x1) / 2, (y0 + y1) / 2, -0.1)); };
      for (const ho of holes) { wall(px, ho.x0, 0, WH); wall(ho.x0, ho.x1, 0, ho.y0); wall(ho.x0, ho.x1, ho.y1, WH); px = ho.x1; }
      wall(px, X0 + w, 0, WH);
      // trim: wainscot, chair rail, baseboard
      g.box(w, 0.9, 0.04, new THREE.Color(wc).offsetHSL(0, 0, -0.07).getStyle(), T(X0 + w / 2, 0.45, 0.02));
      g.box(w, 0.06, 0.06, trim, T(X0 + w / 2, 0.92, 0.03)); g.box(w, 0.14, 0.05, trim, T(X0 + w / 2, 0.07, 0.03));
      g.box(w, 0.1, 0.08, trim, T(X0 + w / 2, WH - 0.05, 0.03));
      for (const ho of holes) {
        if (ho.win) {
          const h = ho.win, cx = h.x;
          g.box(h.w + 0.2, 0.1, 0.28, trim, T(cx, h.sill - 0.02, 0.05)); g.box(h.w + 0.2, 0.1, 0.12, trim, T(cx, h.top + 0.05, 0)); g.box(0.08, h.top - h.sill, 0.12, trim, T(cx, (h.sill + h.top) / 2, 0)); g.box(h.w, 0.06, 0.1, trim, T(cx, (h.sill + h.top) / 2, 0));
          // curtains you can hide behind
          const cc = buns ? '#c8963a' : ['#a8283a', '#2a6a4a', '#c89a3a', '#3a4a8a'][R.i % 4];
          g.box(0.45, h.top - h.sill + 0.6, 0.08, cc, T(cx - h.w / 2 - 0.2, (h.sill + h.top) / 2 - 0.1, 0.12)); g.box(0.45, h.top - h.sill + 0.6, 0.08, cc, T(cx + h.w / 2 + 0.2, (h.sill + h.top) / 2 - 0.1, 0.12));
          g.box(h.w + 1.0, 0.25, 0.12, cc, T(cx, h.top + 0.25, 0.1));
          this.ctx.hide(cx + h.w / 2 + 0.5, 0.45);
          c.elfys.push(new THREE.Vector3(cx + 0.3, h.sill + 0.06, 0.12));
          c.perches.push(new THREE.Vector3(cx - 0.2, h.sill + 0.05, 0.14));
        }
        if (ho.door) { g.box(1.3, 0.12, 0.14, trim, T(c.kidDoor.x, 2.26, 0.03)); g.box(0.1, 2.2, 0.14, trim, T(c.kidDoor.x - 0.6, 1.1, 0.03)); g.box(0.1, 2.2, 0.14, trim, T(c.kidDoor.x + 0.6, 1.1, 0.03)); }
      }
      c.obsL.push({ x0: X0, x1: X0 + w, z0: -0.3, z1: 0.02, h: WH, tall: true, kind: 'wall' });
    });
    // partitions with doorways, and the outer side walls
    const sideWall = (x, full, wc) => {
      if (full) g.box(0.2, WH, D + 0.1, wc, T(x, WH / 2, D / 2 - 0.05));
      else { const z0 = DOOR_Z - 0.95, z1 = DOOR_Z + 0.95; g.box(0.18, WH, z0 + 0.1, wc, T(x, WH / 2, (z0 - 0.1) / 2)); g.box(0.18, WH, D - z1, wc, T(x, WH / 2, (z1 + D) / 2)); g.box(0.18, WH - 2.25, z1 - z0, wc, T(x, 2.25 + (WH - 2.25) / 2, DOOR_Z)); g.box(0.26, 0.1, 2.0, '#e8dcc0', T(x, 2.25, DOOR_Z)); }
      g.box(0.24, WH, 0.06, '#1a1018', T(x, WH / 2, D)); // the cut edge, facing the camera
    };
    const wcol = R => (buns ? '#6a4a32' : ({ living: '#2f5a46', kitchen: '#e8d898', hall: '#3a4a7a', playroom: '#3a8a8a', dining: '#7a2a32' })[R.o.t]);
    sideWall(-0.1, true, wcol(this.rooms[0])); sideWall(W + 0.1, true, wcol(this.rooms[this.rooms.length - 1]));
    this.rooms.slice(1).forEach(R => {
      sideWall(R.X0, false, wcol(R));
      c.obsL.push({ x0: R.X0 - 0.12, x1: R.X0 + 0.12, z0: -0.3, z1: DOOR_Z - 0.95, h: WH, tall: true, kind: 'wall' });
      c.obsL.push({ x0: R.X0 - 0.12, x1: R.X0 + 0.12, z0: DOOR_Z + 0.95, z1: D + 0.5, h: WH, tall: true, kind: 'wall' });
    });
    c.obsL.push({ x0: -0.6, x1: 0.02, z0: -0.3, z1: D + 0.5, h: WH, tall: true, kind: 'wall' }, { x0: W - 0.02, x1: W + 0.6, z0: -0.3, z1: D + 0.5, h: WH, tall: true, kind: 'wall' });
    g.box(W + 0.4, 0.4, 0.1, '#1a1018', T(W / 2, -0.2, D + 0.02)); // floor cut
    // an invisible ceiling that keeps the moon out except through the windows
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(W + 2, 0.2, D + 2), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    ceil.position.set(W / 2, WH + 0.1, D / 2); ceil.castShadow = true; this.scene.add(ceil);
    // the night outside: snowy yard, trees and neighbours' lit windows, with snow falling
    const bd = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.3, 2.7), new THREE.MeshBasicMaterial({ map: nightTexture(this.L.seed, this.L.buns), toneMapped: true, fog: false }));
    bd.position.set(W / 2, 1.45, -0.75); this.scene.add(bd);
    const N = 220, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = rand() * W; pos[i * 3 + 1] = rand() * 2.8; pos[i * 3 + 2] = -0.25 - rand() * 0.4; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.outSnow = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#dfe6ff', size: 0.05, transparent: true, opacity: 0.85 })); this.scene.add(this.outSnow);
  }

  // ---- physics: furniture is solid, little things fall and clatter
  buildPhysics() {
    const w = this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
    w.broadphase = new CANNON.SAPBroadphase(w); w.allowSleep = true;
    w.defaultContactMaterial.friction = 0.45; w.defaultContactMaterial.restitution = 0.18;
    const floor = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() }); floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0); w.addBody(floor);
    for (const o of this.obs) {
      const h = o.h || 1; if (o.soft) continue;
      const b = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3((o.x1 - o.x0) / 2, h / 2, (o.z1 - o.z0) / 2)) });
      b.position.set((o.x0 + o.x1) / 2, h / 2, (o.z0 + o.z1) / 2); w.addBody(b); o.body = b;
    }
    // every surface that holds things gets a solid top, so nothing falls through
    for (const sf of this.ctx.surfs) {
      if (sf.y < 0.2) continue;
      const b = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3((sf.x1 - sf.x0) / 2 + 0.04, 0.04, (sf.z1 - sf.z0) / 2 + 0.04)) });
      b.position.set((sf.x0 + sf.x1) / 2, sf.y - 0.04, (sf.z0 + sf.z1) / 2); w.addBody(b);
    }
    this.dyn = [];
    // decorations placed by the room templates
    for (const p of this.ctx.props) this.prop(p.kind, p.x, p.y, p.z, p.o);
    // Santa and the pets push things around
    this.kinBodies = [];
  }
  prop(kind, x, y, z, o = {}) {
    const P = PROPS[kind];
    const mesh = P.mesh(o); mesh.castShadow = true; this.scene.add(mesh);
    const body = new CANNON.Body({ mass: P.mass, shape: P.shape(o), position: new CANNON.Vec3(x, y + P.h / 2 + 0.005, z), linearDamping: 0.05, angularDamping: 0.12 });
    body.sleepSpeedLimit = 0.15; body.sleepTimeLimit = 0.6;
    if (o.ry) body.quaternion.setFromEuler(0, o.ry, 0);
    if (P.rest) body.material = new CANNON.Material({ restitution: P.rest });
    this.world.addBody(body);
    body.sleep();
    const d = { kind, mesh, body, mat: P.mat, last: 0, quiet: o.quiet, broken: false };
    body.addEventListener('collide', e => this.onCollide(d, e));
    this.dyn.push(d);
    mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion);
    return d;
  }
  onCollide(d, e) {
    if (!this.active) return;
    const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (v < 0.45 || this.t - d.last < 0.1) return;
    d.last = this.t;
    const p = d.body.position;
    if (d.kind === 'toy') { S.squeak([p.x, p.y, p.z]); return; }
    S.impact([p.x, p.y, p.z], d.mat, v);
    if (d.quiet) return;
    const k = MAT_NOISE[d.mat] ?? 3;
    let n = clamp((v - 0.65) * k, 0, 30);
    if ((d.mat === 'glass' || d.mat === 'ceramic') && v > 4.6 && !d.broken) { d.broken = true; n = Math.max(n, 26); this.shatter(d); }
    if (n > 0.5) this.makeNoise(new THREE.Vector3(p.x, p.y, p.z), n, 'bump');
  }
  shatter(d) {
    const p = d.body.position;
    for (let i = 0; i < 14; i++) this.sparks.emit(p.x, p.y + 0.05, p.z, (rand() - 0.5) * 3, rand() * 2, (rand() - 0.5) * 3, 0.12, 0.6, '#f4f8ff', 0, 6);
    setTimeout(() => { if (!this.world) return; this.world.removeBody(d.body); this.scene && this.scene.remove(d.mesh); d.gone = true; }, 60);
  }

  // ---- lights: moonlight through the windows, the fire, the tree, the child's door
  buildLights() {
    const sc = this.scene, c = this.ctx, tier = this.G.gfx.tier;
    this.hemi = new THREE.HemisphereLight(this.L.buns ? '#7a6ab8' : '#6a68d8', '#2a1a2a', 1.25); sc.add(this.hemi);
    const fill = new THREE.DirectionalLight('#8a90ff', 0.55); fill.position.set(this.W / 2, 8, 16); fill.target.position.set(this.W / 2, 0, 2); sc.add(fill, fill.target);
    const moon = this.moon = new THREE.DirectionalLight('#9ab0ff', 2.2);
    moon.position.set(this.W / 2 - 3, 9, -9); moon.target.position.set(this.W / 2, 0, 3); moon.castShadow = true;
    const s = moon.shadow; s.mapSize.set(1024, 1024); s.camera.left = -this.W / 2 - 4; s.camera.right = this.W / 2 + 4; s.camera.top = 9; s.camera.bottom = -9; s.camera.near = 1; s.camera.far = 30; s.bias = -0.002; s.normalBias = 0.03;
    sc.add(moon, moon.target);
    const fp = c.spots.fire || c.spots.lamp || new THREE.Vector3(this.W / 2, 0.6, 0.5);
    // with no fireplace the same light is the warm glow over the front door
    this.fire = new THREE.PointLight(c.spots.fire ? '#ff9a40' : '#ffc070', c.spots.fire ? 12 : 4, 16, 1.3); this.fire.position.copy(fp).add(new THREE.Vector3(0, 0, 0.35));
    this.fire.castShadow = tier !== 'low'; this.fire.shadow.mapSize.set(512, 512); this.fire.shadow.bias = -0.004; this.fire.shadow.camera.near = 0.2; this.fire.shadow.camera.far = 14; sc.add(this.fire);
    const tp = c.spots.tree || fp;
    this.treeLight = new THREE.PointLight('#ff6a6a', 3, 7, 1.5); this.treeLight.position.set(tp.x, 1.5, tp.z + 0.7); sc.add(this.treeLight);
    this.doorLight = new THREE.PointLight('#ffc070', 0, 8, 1.4); sc.add(this.doorLight);
    this.flash = new THREE.SpotLight('#fff2d0', 0, 11, 0.42, 0.45, 1.2); this.flash.castShadow = true; this.flash.shadow.mapSize.set(512, 512); this.flash.shadow.camera.near = 0.2; sc.add(this.flash, this.flash.target);
    this.camFlash = new THREE.PointLight('#ffffff', 0, 12, 1.2); sc.add(this.camFlash);
    // a visible beam for the flashlight
    const bg = new THREE.ConeGeometry(1.6, 6, 20, 1, true); bg.translate(0, -3, 0); bg.rotateX(-Math.PI / 2);
    this.beam = new THREE.Mesh(bg, beamMaterial('#fff0c0', 0.5, false)); this.beam.visible = false; this.beam.renderOrder = 8; sc.add(this.beam);
  }

  // ---- presents, milk, cookies, carrots, chimney
  buildTasks() {
    const c = this.ctx, sc = this.scene;
    const tasks = this.tasks = [];
    const tp = c.spots.tree;
    tasks.push({ k: 'gifts', label: 'Presents', icon: 'gift', act: 'GIFTS', pos: tp.clone(), reach: 1.45, done: false });
    // milk and cookies on the chosen surface
    const tRoom = this.rooms.find(R => R.o.treats) || this.rooms[0];
    const tSurf = this.pickSurface(tRoom, ['coffee', 'table', 'dining', 'chest', 'island', 'train', 'counter']);
    const fz = tSurf.name === 'dining' ? 0.95 : 0.5; const plateAt = surfPoint(tSurf, 0.38, fz), glassAt = surfPoint(tSurf, 0.6, fz);
    this.plate = new THREE.Group(); this.plate.position.copy(plateAt); sc.add(this.plate);
    const pg = new Geo(401, 0.03); pg.cyl(0.17, 0.15, 0.03, 12, '#f4f1ea', T(0, 0.015, 0)); const cookieC = this.L.buns ? '#e89a4a' : '#d8a050';
    const cg = new Geo(402, 0.04); for (let i = 0; i < 3; i++) { cg.cyl(0.065, 0.065, 0.025, 9, cookieC, T(Math.cos(i * 2.1) * 0.06, 0.045 + i * 0.012, Math.sin(i * 2.1) * 0.06)); cg.ball(0.012, 0, '#4a2a12', T(Math.cos(i * 2.1) * 0.06, 0.06 + i * 0.012, Math.sin(i * 2.1) * 0.06)); }
    this.plate.add(pg.mesh()); this.cookies = cg.mesh(); this.plate.add(this.cookies);
    const crumbs = new Geo(403, 0); for (let i = 0; i < 6; i++) crumbs.ball(0.012, 0, cookieC, T((rand() - 0.5) * 0.18, 0.035, (rand() - 0.5) * 0.18)); this.crumbs = crumbs.mesh(); this.crumbs.visible = false; this.plate.add(this.crumbs);
    this.glass = new THREE.Group(); this.glass.position.copy(glassAt); sc.add(this.glass);
    const gl = new Geo(404, 0); gl.cyl(0.05, 0.042, 0.16, 10, '#dfe8ff', T(0, 0.08, 0)); const gm = gl.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55 }), false); this.glass.add(gm);
    const ml = new Geo(405, 0); ml.cyl(0.044, 0.04, 0.12, 10, this.L.buns ? '#ff9a3a' : '#fbfbff', T(0, 0.065, 0)); this.milk = ml.mesh(); this.glass.add(this.milk);
    tasks.push({ k: 'cookies', label: this.L.buns ? 'Carrot cake' : 'Cookies', icon: 'cookie', act: 'EAT', pos: plateAt.clone(), reach: 1.3, done: false, opt: true });
    tasks.push({ k: 'milk', label: this.L.buns ? 'Carrot juice' : 'Milk', icon: 'milk', act: 'DRINK', pos: glassAt.clone(), reach: 1.3, done: false, opt: true });
    // carrots for the reindeer
    const cRoom = this.rooms.find(R => R.o.carrots) || this.rooms[0];
    const cs = this.pickSurface(cRoom, [cRoom.o.carrots, 'hearth', 'counter', 'bench', 'chest', 'hutch', 'table']);
    const ca = surfPoint(cs, 0.5, 0.5);
    this.carrots = new THREE.Group(); this.carrots.position.copy(ca); sc.add(this.carrots);
    const cr = new Geo(406, 0.04); for (let i = 0; i < 3; i++) { cr.cone(0.035, 0.32, 6, '#ff8a20', T(-0.06 + i * 0.06, 0.035, 0, Math.PI / 2, i * 0.3 - 0.3, 0)); cr.cone(0.03, 0.1, 4, '#2f9a4e', T(-0.06 + i * 0.06 + Math.sin(i * 0.3 - 0.3) * 0.2, 0.035, -0.2, -Math.PI / 2, 0, 0)); }
    this.carrots.add(cr.mesh());
    tasks.push({ k: 'carrots', label: 'Carrots', icon: 'carrot', act: 'CARROTS', pos: ca.clone(), reach: 1.35, done: false, opt: true });
    const e = c.spots.entry;
    const out = { door: ['Out by magic', 'key'], window: ['Out the window', 'window'], deer: ['Reindeer magic', 'deer'] }[this.way];
    tasks.push(out ? { k: 'chimney', label: out[0], icon: out[1], act: 'MAGIC', pos: e.clone(), reach: 1.2, done: false, locked: true }
      : { k: 'chimney', label: 'Up the chimney', icon: 'up', act: 'UP!', pos: e.clone(), reach: 1.2, done: false, locked: true });
    tasks.forEach(t => { t.pos.y = Math.max(t.pos.y, 0); });
  }
  pickSurface(R, names) {
    const inRoom = this.ctx.surfs.filter(s => s.x0 >= R.X0 - 0.5 && s.x1 <= R.X0 + R.w + 0.5 && !s.taken);
    for (const n of names) { const s = inRoom.find(s => s.name === n); if (s) { s.taken = true; return s; } }
    const s = inRoom.find(s => !s.high) || this.ctx.surfs[0]; return s;
  }
  markers() {
    // a bobbing icon over each thing to do
    this.tasks.forEach(t => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTexture(t.icon), transparent: true, depthTest: false, toneMapped: false }));
      sp.scale.setScalar(0.55); sp.renderOrder = 30; this.scene.add(sp); t.marker = sp;
    });
  }

  // ---- Santa
  makeSantaActor() {
    const obj = makeSanta(); obj.scale.setScalar(0.92); this.scene.add(obj);
    const e = this.ctx.spots.entry;
    obj.position.set(e.x, 0, e.z); obj.rotation.y = 0;
    const body = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC });
    body.addShape(new CANNON.Sphere(0.36), new CANNON.Vec3(0, 0.36, 0)); body.addShape(new CANNON.Sphere(0.4), new CANNON.Vec3(0, 1.0, 0));
    body.position.set(e.x, 0, e.z); this.world.addBody(body);
    return { obj, pos: obj.position, body, face: 0, pace: 'idle', path: null, act: null, busy: null, stepAcc: 0, hidden: false, stuck: 0, flourSteps: 0, lastFlour: -9 };
  }

  // ---- the child (or the cousin, at the Georgia Buns')
  buildKid() {
    const c = this.ctx;
    const R = this.rooms.find(R => R.o.kid) || this.rooms[0];
    const kind = R.o.kid;
    const K = this.kid = { kind, state: 'asleep', t: 0, cool: 0, stir: 0, sweep: 0 };
    if (kind === 'door' && c.kidDoor) {
      const x = c.kidDoor.x;
      K.home = new THREE.Vector3(x, 0, -0.75); K.out = new THREE.Vector3(x, 0, 0.75); K.look = 0;
      // the door on a hinge, and a light under it
      const dg = new Geo(410, 0.03); dg.box(1.0, 2.12, 0.06, '#f4ecd8', T(0.5, 1.06, 0)); dg.box(0.7, 0.8, 0.02, '#e8dcc4', T(0.5, 1.5, 0.035)); dg.box(0.7, 0.6, 0.02, '#e8dcc4', T(0.5, 0.55, 0.035)); dg.ball(0.045, 1, '#e8b83a', T(0.88, 1.0, 0.06));
      const nm = this.h.kid && !this.L.buns ? this.h.kid : ''; if (nm) { const sign = signTexture(nm); const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.24), new THREE.MeshBasicMaterial({ map: sign, transparent: true })); sp.position.set(0.5, 1.75, 0.04); K.sign = sp; }
      const door = dg.mesh(); K.door = new THREE.Group(); K.door.position.set(x - 0.5, 0, -0.03); K.door.add(door); if (K.sign) K.door.add(K.sign); this.scene.add(K.door);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.025, 0.04), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.8, 0.4), toneMapped: false }));
      strip.position.set(x, 0.012, 0.02); this.scene.add(strip); K.strip = strip;
      // the bedroom glow behind the door
      const br = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.6, 0.3) })); br.position.set(x, 1.15, -1.1); this.scene.add(br); K.room = br;
      this.doorLight.position.set(x, 1.6, -0.5);
      K.obj = makeKid({ seed: this.L.seed + 3, long: this.r() < 0.5 }); K.obj.position.copy(K.home); K.obj.visible = false; this.scene.add(K.obj);
      K.sleeper = new THREE.Vector3(x, 1.2, 0);
    } else if (kind === 'sofa') {
      const seat = c.spots.sofaSeat;
      K.obj = makeKid({ seed: this.L.seed + 5, cap: false });
      K.lie = seat.clone().add(new THREE.Vector3(0.45, 0.14, 0)); K.obj.position.copy(K.lie); K.obj.rotation.set(0, 0, Math.PI / 2 - 0.05); this.scene.add(K.obj);
      const fr = [[0, 1], [1, 0], [0, -1], [-1, 0]][c.spots.sofaRot || 0];
      K.out = seat.clone().setY(0).add(new THREE.Vector3(fr[0] * 0.8, 0, fr[1] * 0.8)); K.look = Math.atan2(fr[0], fr[1]);
      // a blanket over them
      const bg = new Geo(411, 0.05); bg.box(1.3, 0.12, 0.6, '#5a8ae8', T(0, 0, 0)); for (let i = 0; i < 4; i++) bg.box(0.25, 0.125, 0.6, '#f4f1ea', T(-0.5 + i * 0.33, 0, 0));
      K.blanket = bg.mesh(); K.blanket.position.copy(seat).add(new THREE.Vector3(0.15, 0.2, 0)); this.scene.add(K.blanket);
      K.sleeper = seat.clone();
      this.doorLight.position.copy(seat).add(new THREE.Vector3(0, 1.5, 0));
    } else if (kind === 'bun') { // a cousin asleep in pine straw, with his pebble phone
      const R0 = this.rooms[0], x = R0.X0 + R0.w * 0.72, z = 1.6;
      FURN.strawBed(this.late, x, z);
      K.obj = makeBun({ fur: '#b06a3a', pendant: true }); K.obj.scale.setScalar(1.7); K.obj.position.set(x, 0.12, z); this.scene.add(K.obj);
      K.out = new THREE.Vector3(x, 0, z); K.look = 0; K.sleeper = new THREE.Vector3(x, 0.5, z);
      const peb = new Geo(412, 0); peb.ball(0.08, 1, '#9ad0ff', T(0, 0, 0, 0, 0, 0, 1.2, 0.5, 0.8)); K.pebble = peb.mesh(MAT.glow, false); K.pebble.visible = false; K.obj.add(K.pebble); K.pebble.position.set(0.15, 0.35, 0.2);
      this.doorLight.position.set(x, 1.4, z + 0.5);
    } else {
      K.kind = 'none'; K.sleeper = new THREE.Vector3(this.W / 2, 1, 0);
    }
    if (this.L.buns) this.buildBuns();
  }
  buildBuns() {
    // the rest of the cousins sleeping on pine straw, and the Nibbin' Bun munching in his sleep
    const furs = ['#8a6a4a', '#f4f1ea', '#c8783a', '#4a3a2e', '#8a8a94', '#d8b07a'];
    this.buns = [];
    const spots = [];
    this.rooms.forEach(R => { const n = R.o.t === 'living' ? 4 : 3; for (let i = 0; i < n; i++) spots.push([R.X0 + 1 + (i + 0.5) * (R.w - 2) / n, R.o.t === 'living' ? 5.7 : 5.8 - (i % 2) * 0.3]); });
    spots.forEach(([x, z], i) => {
      FURN.strawBed(this.late, x, z);
      const b = makeBun({ fur: furs[i % furs.length], teeth: i === 4 }); b.scale.setScalar(1.5); b.position.set(x, 0.1, z); b.rotation.y = rand() * 6; this.scene.add(b); this.buns.push(b);
      this.ctx.obsL.push({ x0: x - 0.6, x1: x + 0.6, z0: z - 0.45, z1: z + 0.45, h: 0.4, kind: 'bed' });
      if (i === 4) this.nibbin = { obj: b, t: 3, munch: 0, pos: new THREE.Vector3(x, 0.4, z) };
    });
  }

  // ---- pets
  addDog(R) {
    const kinds = { golden: { coat: '#d8a050', coat2: '#f4e2c0' }, small: { coat: '#8a5a3a', coat2: '#c89a6a', size: 0.7 }, husky: { coat: '#7a7a8e', coat2: '#f4f1ea', pointy: true }, spotty: { coat: '#f4f1ea', coat2: '#f4f1ea', spots: '#2a2020', ear: '#2a2020' } };
    const o = kinds[R.o.dog] || kinds.golden;
    const obj = makeDog(o); this.scene.add(obj);
    const bed = this.freeSpot(R, 1.0, [[0.25, 0.6], [0.75, 0.6], [0.5, 0.75], [0.3, 0.35], [0.7, 0.35]]);
    const bg = new Geo(420, 0.05); bg.cyl(0.5, 0.55, 0.14, 10, '#8a3a4a', T(0, 0.07, 0)); bg.cyl(0.38, 0.4, 0.1, 10, '#e8dcc0', T(0, 0.08, 0)); const bm = bg.mesh(); bm.position.copy(bed); this.scene.add(bm);
    obj.position.copy(bed).setY(0.06); obj.rotation.y = rand() * 6;
    const body = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, shape: new CANNON.Sphere(0.28 * (o.size || 1)) }); body.position.set(bed.x, 0.3, bed.z); this.world.addBody(body);
    const snd = new Spot('snore', [bed.x, 0.4, bed.z], { ref: 1.2, level: 1 }); this.spotsAudioLater = (this.spotsAudioLater || []).concat(snd);
    this.pets.push({ type: 'dog', obj, body, bed, pos: obj.position, state: 'sleep', alert: 0, t: 0, barkT: 0, calm: false, small: o.size < 1, snd, room: R });
  }
  addCat(R) {
    const kinds = { orange: { coat: '#e89a4a' }, gray: { coat: '#8a8a9a', coat2: '#d8d8e0' }, black: { coat: '#2a2830', coat2: '#4a4850' }, tabby: { coat: '#b8864a', stripes: '#6a4a2a' }, hat: { coat: '#e8a050', hat: true } };
    const o = kinds[R.o.cat] || kinds.orange;
    const obj = makeCat(o); this.scene.add(obj);
    const perches = this.ctx.perches.filter(p => p.x > R.X0 && p.x < R.X0 + R.w);
    const floorSpots = [this.freeSpot(R, 0.6, [[0.4, 0.5], [0.6, 0.6], [0.3, 0.7]])];
    const all = perches.concat(floorSpots);
    const start = all[Math.floor(rand() * all.length)] || floorSpots[0];
    obj.position.copy(start);
    const body = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, shape: new CANNON.Sphere(0.18) }); body.position.set(start.x, start.y + 0.2, start.z); this.world.addBody(body);
    this.pets.push({ type: 'cat', obj, body, pos: obj.position, perches: all, state: 'loaf', t: 4 + rand() * 6, meowT: 0, petted: false, room: R, mischiefT: 14 + rand() * 10, follow: false });
  }
  // a free floor spot in a room, trying fractions of its width/depth
  freeSpot(R, rad, tries) {
    for (const [fx, fz] of tries) { const x = R.X0 + R.w * fx, z = D * fz; if (this.clearAt(x, z, rad)) return new THREE.Vector3(x, 0, z); }
    for (let k = 0; k < 60; k++) { const x = R.X0 + 1 + rand() * (R.w - 2), z = 1 + rand() * (D - 2); if (this.clearAt(x, z, rad)) return new THREE.Vector3(x, 0, z); }
    return new THREE.Vector3(R.X0 + R.w / 2, 0, D - 1);
  }
  clearAt(x, z, rad) {
    if (z < 0.4 + rad || z > D - 0.4 - rad) return false;
    for (const o of this.ctx.obsL) if (x > o.x0 - rad && x < o.x1 + rad && z > o.z0 - rad && z < o.z1 + rad) return false;
    for (const t of this.tasks || []) if (Math.hypot(t.pos.x - x, t.pos.z - z) < rad + 0.8) return false;
    const e = this.ctx.spots.entry; if (e && Math.hypot(e.x - x, e.z - z) < rad + 1.0) return false;
    for (const tr of this.traps || []) if (Math.hypot(tr.x - x, tr.z - z) < rad + 1.0) return false;
    return true;
  }

  // ---- the kids' traps
  buildTraps() {
    this.traps = [];
    this.rooms.forEach(R => (R.o.traps || []).forEach(k => { const t = TRAPS[k] && TRAPS[k].build(this, R); if (t) { t.kind = k; this.traps.push(t); } }));
  }
  // ---- creaky floorboards on the way to the tree and the treats
  buildCreaks() {
    this.creaks = [];
    if (this.rooms.every(R => R.floor === 'tile')) return;
    const n = 3 + Math.floor(this.r() * 3) + this.town;
    const e = this.ctx.spots.entry, goals = this.tasks.filter(t => t.k !== 'chimney');
    for (let i = 0; i < n * 3 && this.creaks.length < n; i++) {
      const g = goals[i % goals.length].pos, k = 0.25 + this.r() * 0.5;
      const x = lerp(e.x, g.x, k) + (this.r() - 0.5) * 1.6, z = lerp(e.z, g.z, k) + (this.r() - 0.5) * 1.6;
      const R = this.roomAt(x); if (!R || R.floor === 'tile') continue;
      const cx = Math.floor(x / 0.7) * 0.7 + 0.35, cz = Math.floor(z / 0.7) * 0.7 + 0.35;
      if (this.creaks.some(c => Math.abs(c.x - cx) < 0.1 && Math.abs(c.z - cz) < 0.1)) continue;
      if (!this.clearAt(cx, cz, 0.2)) continue;
      // the creaky board is just a touch darker, if you look closely
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.012, 0.2), new THREE.MeshLambertMaterial({ color: '#5e3a1e' })); m.position.set(cx, 0.006, cz); m.receiveShadow = true; this.scene.add(m);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.5, 0.3), transparent: true, opacity: 0, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.set(cx, 0.03, cz); this.scene.add(glow);
      this.creaks.push({ x: cx, z: cz, glow, last: -9 });
    }
  }
  roomAt(x) { return this.rooms.find(R => x >= R.X0 && x < R.X0 + R.w) || (x < 0 ? this.rooms[0] : this.rooms[this.rooms.length - 1]); }

  // ---- walking grid and paths
  buildNav() {
    const nx = this.nx = Math.ceil(this.W / CELL), nz = this.nz = Math.ceil(D / CELL);
    const grid = this.grid = new Uint8Array(nx * nz);
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const x = (ix + 0.5) * CELL, z = (iz + 0.5) * CELL;
      let b = z < 0.36 || z > D - 0.36 || x < 0.36 || x > this.W - 0.36;
      if (!b) for (const o of this.obs) if (x > o.x0 - SR && x < o.x1 + SR && z > o.z0 - SR && z < o.z1 + SR) { b = true; break; }
      grid[iz * nx + ix] = b ? 1 : 0;
    }
  }
  cellOf(x, z) { return [clamp(Math.floor(x / CELL), 0, this.nx - 1), clamp(Math.floor(z / CELL), 0, this.nz - 1)]; }
  walkable(ix, iz) { return ix >= 0 && iz >= 0 && ix < this.nx && iz < this.nz && !this.grid[iz * this.nx + ix]; }
  nearestFree(ix, iz) {
    if (this.walkable(ix, iz)) return [ix, iz];
    for (let r = 1; r < 12; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue; if (this.walkable(ix + dx, iz + dz)) return [ix + dx, iz + dz]; }
    return null;
  }
  path(from, to) {
    const s = this.nearestFree(...this.cellOf(from.x, from.z)), g = this.nearestFree(...this.cellOf(to.x, to.z));
    if (!s || !g) return null;
    const nx = this.nx, N = nx * this.nz, key = (x, z) => z * nx + x;
    const gs = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const open = [[0, s[0], s[1]]]; gs[key(...s)] = 0;
    const H = (x, z) => { const dx = Math.abs(x - g[0]), dz = Math.abs(z - g[1]); return dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz); };
    let found = false, it = 0;
    while (open.length && it++ < 6000) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const [, cx, cz] = open.splice(bi, 1)[0]; const ck = key(cx, cz);
      if (closed[ck]) continue; closed[ck] = 1;
      if (cx === g[0] && cz === g[1]) { found = true; break; }
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue; const x = cx + dx, z = cz + dz; if (!this.walkable(x, z)) continue;
        if (dx && dz && (!this.walkable(cx + dx, cz) || !this.walkable(cx, cz + dz))) continue;
        const k = key(x, z); if (closed[k]) continue;
        const ng = gs[ck] + (dx && dz ? Math.SQRT2 : 1);
        if (ng < gs[k]) { gs[k] = ng; came[k] = ck; open.push([ng + H(x, z), x, z]); }
      }
    }
    if (!found) return null;
    let pts = []; let k = key(...g); while (k >= 0) { pts.push([(k % nx + 0.5) * CELL, (Math.floor(k / nx) + 0.5) * CELL]); k = came[k]; }
    pts.reverse();
    // smooth it: skip points we can see past
    const out = [pts[0]]; let i = 0;
    while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !this.lineFree(pts[i], pts[j])) j--; out.push(pts[j]); i = j; }
    out.push([to.x, to.z]);
    return out.slice(1).map(([x, z]) => new THREE.Vector3(x, 0, z));
  }
  lineFree(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / (CELL * 0.5)); for (let i = 0; i <= n; i++) { const x = lerp(a[0], b[0], i / n), z = lerp(a[1], b[1], i / n); const [ix, iz] = this.cellOf(x, z); if (!this.walkable(ix, iz)) return false; } return true; }
  // can the child see from a to b? (walls and tall furniture block)
  sees(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.15);
    for (let i = 1; i < n; i++) {
      const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n);
      for (const o of this.obs) if (o.tall && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) return false;
    }
    return true;
  }

  // ---- Elfy, hiding somewhere (most of the time)
  buildElfy() {
    this.elfy = null;
    if (rand() > 0.62) return;
    const e = this.ctx.spots.entry;
    const spots = this.ctx.elfys.filter(p => Math.hypot(p.x - e.x, p.z - e.z) > 2.5);
    if (!spots.length) return;
    const p = spots[Math.floor(rand() * spots.length)];
    const obj = makeElfy(); obj.scale.setScalar(0.42); obj.position.copy(p); obj.rotation.y = rand() * 1.2 - 0.6; this.scene.add(obj);
    this.elfy = { obj, pos: p, state: 'hide', t: 0 };
  }

  // ================================================================ per frame
  update(dt, t) {
    if (!this.active) return;
    this.t += dt;
    const G = this.G, s = this.santa;
    if (this.intro > 0) {
      this.intro -= dt;
      const k = clamp(1 - this.intro / 1.2, 0, 1);
      if (this.magicDoor) s.obj.scale.setScalar(0.92 * Math.min(1, 0.1 + k * 2.2));
      if (this.way === 'window') { // hop down from the window sill
        const a = this.ctx.spots.sill, b = this.ctx.spots.entry, u = clamp(k * 1.4, 0, 1);
        s.pos.set(lerp(a.x, b.x, u), lerp(a.y, 0, u) + Math.sin(u * Math.PI) * 0.35, lerp(a.z, b.z, u));
      } else if (this.way === 'deer') { // a whirl of reindeer magic sets him down
        s.obj.rotation.y = s.face + (1 - k) * (1 - k) * 9;
        const e = this.ctx.spots.entry; for (let i = 0; i < 2; i++) { const a = this.t * 9 + i * Math.PI; this.sparks.emit(e.x + Math.cos(a) * 0.7, 0.2 + rand() * 1.6, e.z + Math.sin(a) * 0.7, -Math.sin(a) * 1.5, 0.6, Math.cos(a) * 1.5, 0.13, 0.8, DEER_COLS[(i + Math.floor(this.t * 10)) % DEER_COLS.length], 0, -0.2); }
      }
    }
    // ---- timer (paused by Elfy's sand stopper and during the endings)
    if (!this.ended && !this.seq) {
      if (this.sandT > 0) this.sandT -= dt; else this.time -= dt;
      if (this.time <= 0) { this.time = 0; this.magicFinish('time'); }
    }
    ['hushT', 'eyesT', 'snoozeT', 'rushT'].forEach(k => { if (this[k] > 0) this[k] -= dt; });
    // ---- physics
    this.world.step(1 / 60, dt, 4);
    for (const d of this.dyn) { if (d.gone) continue; d.mesh.position.copy(d.body.position); d.mesh.quaternion.copy(d.body.quaternion); }
    // ---- sequences (caught, magic, elf rush, leaving) take over
    if (this.seq) { this.hideStick(); this.seq(dt); }
    else if (!this.ended) { this.moveSanta(dt); this.updateAct(); }
    else this.hideStick();
    animSanta(s.obj, dt, s.anim || 'idle', s.speed || 0);
    // the kinematic Santa pushes things
    const sb = s.body; const np = new CANNON.Vec3(s.pos.x, 0, s.pos.z);
    sb.velocity.set((np.x - sb.position.x) / Math.max(dt, 1e-3), 0, (np.z - sb.position.z) / Math.max(dt, 1e-3)); sb.position.copy(np);
    // ---- the house reacts
    this.updateNoise(dt);
    this.updateKid(dt);
    this.pets.forEach(p => p.type === 'dog' ? this.updateDog(p, dt) : this.updateCat(p, dt));
    this.traps.forEach(tr => tr.update && tr.update(this, dt));
    this.updateElfy(dt);
    if (this.nibbin) this.updateNibbin(dt);
    if (this.buns) this.buns.forEach(b => animBun(b, dt, 'sleep'));
    this.updateFx(dt, t);
    this.frame(false, dt);
    // listener at Santa, facing the way the camera faces
    const f = _v.set(0, 0, -1).applyQuaternion(this.camera.quaternion); f.y = 0; f.normalize();
    setListener(s.pos.x, 1.4, s.pos.z, f.x, 0, f.z, 0, 1, 0);
    this.hud(dt);
  }

  hideStick() { if (this.stickOn) { this.stickOn = false; this.G.ui.stick(0, 0, 0, 0, 0); } }
  // ---- Santa's movement
  moveSanta(dt) {
    const G = this.G, s = this.santa, inp = G.input;
    if (s.stuck > 0) { s.stuck -= dt; s.anim = 'stuck'; s.speed = 0; return; }
    if (s.busy) { s.busy.t -= dt; s.anim = s.busy.anim; s.speed = 0; if (s.busy.t <= 0) { const b = s.busy; s.busy = null; b.done && b.done(); } return; }
    const tipT = G.save.settings.tiptoe || inp.key('ShiftLeft', 'ShiftRight');
    let dir = null, pace = 'walk';
    // taps pick something to walk to (and use)
    for (const tp of inp.takeTaps()) this.tap(tp.x, tp.y);
    // a thumb stick from wherever the thumb lands (like steering the sleigh):
    // slide a little to tiptoe, further to walk, all the way to run. The middle
    // follows the thumb past the rim, so a slide back always turns Santa round.
    const held = inp.held;
    this.ringOn = false;
    if (held && (held.moved > 12 || performance.now() - held.t0 > 140)) {
      const k = clamp(0.12 * Math.min(innerWidth, innerHeight), 50, 100);
      if (held.hx === undefined) { held.hx = held.sx; held.hy = held.sy; }
      let dx = held.x - held.hx, dy = held.y - held.hy; const d = Math.hypot(dx, dy);
      if (d > k) { const f = (d - k) / d; held.hx += dx * f; held.hy += dy * f; dx = held.x - held.hx; dy = held.y - held.hy; }
      const mx = dx / k, my = dy / k, mag = Math.min(1, Math.hypot(mx, my));
      G.ui.stick(held.hx, held.hy, held.x, held.y, k); this.stickOn = true;
      if (mag > 0.14) {
        s.path = null; s.act = null;
        // up the screen is away from the camera, across the floor
        const cf = _v.set(0, 0, -1).applyQuaternion(this.camera.quaternion); cf.y = 0; cf.normalize();
        dir = new THREE.Vector3(-cf.z * mx - cf.x * my, 0, cf.x * mx - cf.z * my).normalize();
        pace = tipT || mag < 0.5 ? 'tip' : mag < 0.88 ? 'walk' : 'run';
        this.ringOn = true;
      }
    } else this.hideStick();
    const ax = inp.axis();
    if (!dir && (ax.x || ax.y)) { s.path = null; s.act = null; dir = new THREE.Vector3(ax.x, 0, -ax.y).normalize(); pace = tipT || (ax.analog && ax.mag < 0.62) ? 'tip' : inp.key('KeyQ') || inp.padHeld(2) ? 'run' : 'walk'; }
    if (!dir && s.path && s.path.length) {
      const n = s.path[0];
      if (Math.hypot(n.x - s.pos.x, n.z - s.pos.z) < 0.18) { s.path.shift(); }
      if (s.path.length) { const m = s.path[0]; dir = new THREE.Vector3(m.x - s.pos.x, 0, m.z - s.pos.z).normalize(); pace = tipT ? 'tip' : s.pathPace || 'walk'; }
      else { s.path = null; if (s.act) { const a = s.act; s.act = null; this.doAct(a); } }
    }
    if (this.rushT > 0 && pace !== 'tip') pace = 'run';
    if (dir) {
      const sp = PACE[pace] * (this.rushT > 0 ? 1.25 : 1);
      const from = s.pos.clone();
      s.pos.x += dir.x * sp * dt; s.pos.z += dir.z * sp * dt;
      this.collideSanta(sp);
      const moved = Math.hypot(s.pos.x - from.x, s.pos.z - from.z);
      s.face = s.face + angDiff(s.face, Math.atan2(dir.x, dir.z)) * Math.min(1, dt * 12); s.obj.rotation.y = s.face;
      s.pace = pace; s.anim = pace; s.speed = moved / dt;
      s.stepAcc += moved;
      if (s.stepAcc >= STRIDE[pace]) { s.stepAcc = 0; this.footstep(pace); }
      this.traps.forEach(tr => tr.cross && tr.cross(this, from, s.pos, pace));
      s.hidden = false; s.still = 0;
    } else { s.pace = 'idle'; s.anim = s.hiding ? 'hide' : 'idle'; s.speed = 0; s.still = (s.still || 0) + dt; }
    // standing at a hiding spot counts as hidden
    const hs = this.ctx.hides.find(h => Math.hypot(h.x - s.pos.x, h.z - s.pos.z) < 0.5);
    s.hidden = !!hs && s.pace === 'idle';
    if (s.hidden && this.kid.state !== 'asleep') s.anim = 'hide';
  }
  collideSanta(speed) {
    const s = this.santa, P = s.pos;
    for (let it = 0; it < 2; it++) for (const o of this.obs) {
      if (P.x < o.x0 - SR || P.x > o.x1 + SR || P.z < o.z0 - SR || P.z > o.z1 + SR) continue;
      const cx = clamp(P.x, o.x0, o.x1), cz = clamp(P.z, o.z0, o.z1), dx = P.x - cx, dz = P.z - cz, d = Math.hypot(dx, dz);
      if (d < SR) {
        if (d > 1e-4) { P.x += dx / d * (SR - d); P.z += dz / d * (SR - d); } else P.z += SR;
        if (o.jolt && speed > 1.5 && this.t - (o.lastJolt || 0) > 0.4) { o.lastJolt = this.t; this.jolt(o, speed); }
        if (o.kind === 'tree' && speed > 1.5 && this.t - (o.lastJolt || 0) > 0.5) { o.lastJolt = this.t; this.bumpTree(speed); }
      }
    }
    P.x = clamp(P.x, SR, this.W - SR); P.z = clamp(P.z, SR, D - SR);
  }
  // bumping furniture shakes whatever is on top of it
  jolt(o, speed) {
    S.impact([this.santa.pos.x, 0.5, this.santa.pos.z], 'wood', speed * 0.8);
    this.makeNoise(this.santa.pos, speed > 3 ? 6 : 2, 'bump');
    for (const d of this.dyn) {
      if (d.gone) continue; const p = d.body.position;
      if (p.x > o.x0 - 0.05 && p.x < o.x1 + 0.05 && p.z > o.z0 - 0.05 && p.z < o.z1 + 0.05 && p.y > 0.2) {
        d.body.wakeUp();
        const away = new CANNON.Vec3(p.x - this.santa.pos.x, 0, p.z - this.santa.pos.z); away.normalize();
        const k = d.body.mass * speed * (0.18 + rand() * 0.12);
        d.body.applyImpulse(new CANNON.Vec3(away.x * k, k * 0.6, away.z * k), new CANNON.Vec3(p.x + (rand() - 0.5) * 0.05, p.y + 0.06, p.z));
      }
    }
  }
  bumpTree(speed) {
    S.rustle(this.ctx.spots.tree); S.jingle([this.ctx.spots.tree.x, 1.4, this.ctx.spots.tree.z], 0.5, 4);
    this.makeNoise(this.ctx.spots.tree, speed > 3 ? 10 : 4, 'bump');
    const t = this.ctx.spots.treeObj; if (t) t.userData.wobble = 1;
  }
  footstep(pace) {
    const s = this.santa, R = this.roomAt(s.pos.x);
    let surf = R.floor;
    if (this.ctx.rugs.some(r => s.pos.x > r.x0 && s.pos.x < r.x1 && s.pos.z > r.z0 && s.pos.z < r.z1)) surf = 'rug';
    S.step([s.pos.x, 0.05, s.pos.z], pace, surf);
    let n = STEP_NOISE[pace] * (surf === 'rug' ? 0.35 : surf === 'tile' ? 1.4 : 1);
    // creaky boards!
    const cr = this.creaks.find(c => Math.abs(c.x - s.pos.x) < 0.38 && Math.abs(c.z - s.pos.z) < 0.38);
    if (cr && this.t - cr.last > 0.8) { cr.last = this.t; S.creak([cr.x, 0.05, cr.z], pace === 'tip' ? 0.5 : 1); n += pace === 'tip' ? 5 : pace === 'walk' ? 16 : 24; }
    if (s.flourSteps > 0) { s.flourSteps--; this.footprint(s.pos, s.face); }
    if (n > 0) this.makeNoise(s.pos, n * this.boots, 'step');
  }
  footprint(p, face) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.3), new THREE.MeshBasicMaterial({ color: '#f4f4f8', transparent: true, opacity: 0.85, depthWrite: false }));
    m.rotation.set(-Math.PI / 2, 0, -face); m.position.set(p.x + Math.cos(face) * 0.1 * (this._lr = -(this._lr || 1)), 0.02, p.z); this.scene.add(m);
  }
  floorAt(px, py) {
    const ndc = new THREE.Vector2((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.camera);
    const t = -rc.ray.origin.y / rc.ray.direction.y; if (t < 0) return null;
    const p = rc.ray.origin.clone().addScaledVector(rc.ray.direction, t);
    p.x = clamp(p.x, 0.3, this.W - 0.3); p.z = clamp(p.z, 0.3, D - 0.3); return p;
  }
  // tapping on something walks to it and uses it; tapping the floor walks there
  tap(px, py) {
    const s = this.santa; if (this.ended || this.seq) return;
    let best = null, bd = 70;
    for (const a of this.actables()) {
      const v = a.pos.clone().setY(a.y ?? 0.5).project(this.camera);
      const sx = (v.x * 0.5 + 0.5) * innerWidth, sy = (-v.y * 0.5 + 0.5) * innerHeight;
      const d = Math.hypot(sx - px, sy - py); if (d < bd) { bd = d; best = a; }
    }
    if (best) { this.goDo(best); return; }
    const P = this.floorAt(px, py); if (!P) return;
    s.path = this.path(s.pos, P); s.act = null; s.pathPace = 'walk';
  }
  goDo(a) {
    const s = this.santa;
    if (Math.hypot(a.pos.x - s.pos.x, a.pos.z - s.pos.z) <= a.reach) { this.doAct(a); return; }
    const p = this.path(s.pos, a.pos); if (!p) { this.G.ui.toast('Santa can\'t get there'); return; }
    // stop short, at arm's reach
    s.path = p; s.act = a; s.pathPace = a.k === 'hide' ? 'run' : 'walk';
    const last = p[p.length - 1]; const free = this.nearestFree(...this.cellOf(last.x, last.z)); if (free) { last.x = (free[0] + 0.5) * CELL; last.z = (free[1] + 0.5) * CELL; }
  }
  // everything Santa could use right now, nearest first
  actables() {
    const out = [], s = this.santa;
    const kidUp = this.kid.state === 'warn' || this.kid.state === 'out';
    if (kidUp) this.ctx.hides.forEach(h => out.push({ k: 'hide', act: 'HIDE', icon: 'hide', pos: h, reach: 0.5 }));
    if (this.elfy && this.elfy.state === 'peek') out.push({ k: 'elfy', act: 'ELFY', icon: 'elf', pos: this.elfy.pos, reach: 2.4, y: this.elfy.pos.y });
    for (const t of this.tasks) if (!t.done && !(t.locked)) out.push({ ...t, task: t, y: t.k === 'chimney' ? 0.8 : t.pos.y });
    for (const p of this.pets) if ((p.type === 'dog' && (p.state === 'awake' || p.state === 'follow')) || (p.type === 'cat' && !p.petted)) out.push({ k: 'pet', act: p.type === 'dog' ? 'TREAT' : 'PET', icon: 'paw', pos: p.pos, reach: 1.5, pet: p, y: p.pos.y + 0.3 });
    for (const tr of this.traps) if (tr.bait && !tr.sprung && !tr.off) out.push({ k: 'bait', act: 'EAT', icon: 'cookie', pos: tr.bait, reach: 1.1, trap: tr, y: 0.1 });
    return out;
  }
  updateAct() {
    const s = this.santa, ui = this.G.ui;
    const list = this.actables().map(a => ({ a, d: Math.hypot(a.pos.x - s.pos.x, a.pos.z - s.pos.z) })).sort((x, y) => x.d - y.d);
    const near = list.find(x => x.d <= x.a.reach);
    const kidUp = this.kid.state === 'warn' || this.kid.state === 'out';
    if (kidUp && !s.hidden) { const h = list.find(x => x.a.k === 'hide'); this.actNow = h ? h.a : null; ui.setAct('HIDE', 'hide', !!h); return; }
    if (near && near.a.k !== 'hide') { this.actNow = near.a; ui.setAct(near.a.act, near.a.icon, true); return; }
    // nothing in reach: the button walks Santa to the next thing on the list
    const next = this.tasks.find(t => !t.done && !t.locked && t.k !== 'chimney') || this.tasks.find(t => t.k === 'chimney' && !t.locked);
    this.actNow = next ? { ...next, task: next, go: true } : null;
    ui.setAct(next ? (next.k === 'chimney' ? next.act : 'GO') : '', next ? next.icon : 'gift', !!next, true);
  }
  press(what, arg) {
    if (!this.active || this.ended) return;
    if (what === 'act') { const a = this.actNow; if (!a) return; if (a.go) this.goDo(a.task); else this.goDo(a); }
    if (what === 'elf') this.useElf(arg);
    if (what === 'rush') this.elfRush();
  }
  doAct(a) {
    const s = this.santa, ui = this.G.ui;
    if (this.seq || s.busy) return;
    s.face = Math.atan2(a.pos.x - s.pos.x, a.pos.z - s.pos.z); s.obj.rotation.y = s.face;
    if (a.k === 'hide') { s.pos.x = a.pos.x; s.pos.z = a.pos.z; s.hiding = true; s.busy = { t: 0.3, anim: 'hide' }; S.rustle(a.pos); return; }
    if (a.k === 'elfy') { this.takeElfy(); return; }
    if (a.k === 'pet') { this.petPet(a.pet); return; }
    if (a.k === 'bait') { a.trap.spring(this); return; }
    const t = a.task || this.tasks.find(x => x.k === a.k); if (!t || t.done) return;
    if (t.k === 'gifts') { s.busy = { t: 1.5, anim: 'place', done: () => this.finishTask(t) }; this.dropGifts(); S.rustle(t.pos); }
    if (t.k === 'cookies') { s.busy = { t: 1.4, anim: 'eat', done: () => this.finishTask(t) }; S.munch(t.pos); setTimeout(() => this.active && S.munch(t.pos), 650); this.makeNoise(t.pos, 1, 'eat'); }
    if (t.k === 'milk') { s.busy = { t: 1.2, anim: 'drink', done: () => this.finishTask(t) }; S.gulp(t.pos); }
    if (t.k === 'carrots') { s.busy = { t: 0.8, anim: 'place', done: () => this.finishTask(t) }; S.crunch(t.pos); }
    if (t.k === 'chimney') this.leave();
  }
  finishTask(t) {
    t.done = true; if (t.marker) t.marker.visible = false;
    if (t.k === 'cookies') { this.cookies.visible = false; this.crumbs.visible = true; this.treats++; }
    if (t.k === 'milk') { this.milk.visible = false; this.treats++; }
    if (t.k === 'carrots') this.carrots.visible = false;
    if (t.k === 'gifts') { const ch = this.tasks.find(x => x.k === 'chimney'); ch.locked = false; this.G.ui.toast(this.magicDoor ? 'Presents delivered! Now the rest, or out by magic' : 'Presents delivered! Now the rest, or back up the chimney', 2.6); S.chime(); }
    else S.sparkle(t.pos, 0.8);
    this.refreshHud();
  }
  dropGifts() {
    const tp = this.ctx.spots.tree, n = 4 + Math.floor(rand() * 2);
    const toward = new THREE.Vector3(this.W / 2 - tp.x, 0, D / 2 - tp.z).normalize();
    for (let i = 0; i < n; i++) setTimeout(() => {
      if (!this.active) return;
      const [c1, c2] = GIFT_COLORS[(i + this.L.seed) % GIFT_COLORS.length];
      const w = 0.3 + rand() * 0.18;
      const x = tp.x + toward.x * (0.85 + rand() * 0.35) + (rand() - 0.5) * 0.9, z = tp.z + toward.z * (0.85 + rand() * 0.35) + (rand() - 0.5) * 0.6;
      const d = this.prop('present', x, 0.9 + i * 0.25, z, { w, c1, c2, quiet: true, ry: rand() * 3 });
      d.body.wakeUp(); d.body.angularVelocity.set((rand() - 0.5) * 3, (rand() - 0.5) * 3, (rand() - 0.5) * 3);
      S.sparkle([x, 1, z], 0.5);
    }, i * 220);
  }

  // ---- noise
  makeNoise(pos, amount, src) {
    const s = this.santa;
    if (this.hushT > 0 && (src === 'step' || src === 'bump' || src === 'trap') && pos.distanceTo(s.pos) < 2.5) return;
    if (this.rushT > 0 && src !== 'pet') return;
    if (this.nibbin && this.nibbin.munch > 0) amount *= 0.2; // the Nibbin' Bun's crunching covers you
    if (this.snoozeT > 0) amount *= 0.5;
    amount *= this.lv.noise;
    const d = Math.hypot(pos.x - this.kid.sleeper.x, pos.z - this.kid.sleeper.z);
    const k = 0.5 + 0.9 * clamp(1 - d / 14, 0, 1);
    this.noise = Math.min(100, this.noise + amount * k);
    if (amount > 0.5) this.quietT = 0;
    // pets hear it too
    for (const p of this.pets) { const dd = Math.hypot(pos.x - p.pos.x, pos.z - p.pos.z); if (dd < 6) p.alert = (p.alert || 0) + amount * (1 - dd / 6); }
  }
  updateNoise(dt) {
    this.quietT += dt;
    this.noise = Math.max(0, this.noise - dt * (5.5 + (this.quietT > 1.2 ? 7 : 0)));
  }

  // ---- the child
  updateKid(dt) {
    const K = this.kid, ui = this.G.ui; if (K.kind === 'none') return;
    K.t += dt; if (K.cool > 0) K.cool -= dt;
    const n = this.noise;
    if (K.state === 'asleep') {
      if (K.strip) K.strip.material.color.setRGB(0.6, 0.4, 0.2);
      this.doorLight.intensity = damp(this.doorLight.intensity, 0, 3, dt);
      if (n >= 50 * this.lv.wake && K.cool <= 0 && !this.seq && !this.ended) { K.state = 'stir'; K.t = 0; S.kidHmm(K.sleeper); }
      if (K.kind === 'sofa') { K.obj.position.y = K.lie.y + Math.sin(this.t * 1.6) * 0.008; animKid(K.obj, dt, 'idle'); }
      if (K.kind === 'bun') animBun(K.obj, dt, 'sleep');
    } else if (K.state === 'stir') {
      // light flickers under the door; a little longer of this and they get up
      if (K.strip) K.strip.material.color.setRGB(1.2 + Math.sin(this.t * 20) * 0.4, 0.8, 0.4);
      this.doorLight.intensity = 1.5 + Math.sin(this.t * 15);
      if (K.kind === 'sofa') { K.obj.rotation.z = Math.PI / 2 - 0.05 + Math.sin(K.t * 4) * 0.05; }
      if (K.kind === 'bun') K.obj.rotation.z = Math.sin(K.t * 5) * 0.1;
      if (n >= Math.min(96, 85 * this.lv.wake)) this.kidWarn();
      else if (n < 40 * this.lv.wake || K.t > 4) { K.state = 'asleep'; K.cool = 1.5; if (K.kind === 'bun') K.obj.rotation.z = 0; }
    } else if (K.state === 'warn') {
      K.t += 0; K.warn -= dt;
      ui.hideCue.hidden = false;
      if (K.kind === 'door') { this.doorLight.intensity = damp(this.doorLight.intensity, 6, 2, dt); if (K.strip) K.strip.material.color.setRGB(2, 1.4, 0.7); K.stepT = (K.stepT || 0) - dt; if (K.stepT <= 0) { K.stepT = 0.5; S.step([K.home.x, 0.1, K.home.z], 'walk', 'wood'); } }
      if (K.warn <= 0) this.kidOut();
    } else if (K.state === 'out') {
      K.sweepT -= dt;
      // the flashlight sweeps the room
      const base = K.look, sw = Math.sin((5 - K.sweepT) * 1.25) * 0.85;
      const eye = K.eye;
      // once they've seen Santa the flashlight stays on him
      if (this.caught) K.yaw = (K.yaw ?? base + sw) + angDiff(K.yaw ?? base + sw, Math.atan2(this.santa.pos.x - eye.x, this.santa.pos.z - eye.z)) * Math.min(1, dt * 5); else K.yaw = null;
      const yaw = this.caught ? K.yaw : base + sw;
      const dir = new THREE.Vector3(Math.sin(yaw), -0.22, Math.cos(yaw)).normalize();
      if (K.kind === 'door' || K.kind === 'sofa') { K.obj.rotation.y = yaw; animKid(K.obj, dt, 'search'); }
      if (K.kind === 'bun') { K.obj.rotation.y = yaw; }
      // the light starts at the flashlight's lens (the pebble phone for a bun), not the face
      const src = this.beamFrom(K);
      this.flash.position.copy(src); this.flash.target.position.copy(src).addScaledVector(dir, 6); this.flash.intensity = damp(this.flash.intensity, 26, 6, dt);
      this.beam.visible = true; this.beam.position.copy(src); this.beam.lookAt(src.clone().add(dir));
      if (K.obj && K.obj.userData.lensGlow) K.obj.userData.lensGlow.visible = true;
      // is Santa in the beam?
      const s = this.santa, to = new THREE.Vector3(s.pos.x - eye.x, 0, s.pos.z - eye.z), dist = to.length();
      to.normalize();
      const ang = Math.acos(clamp(to.x * Math.sin(yaw) + to.z * Math.cos(yaw), -1, 1));
      if (!s.hidden && dist < 8.5 && ang < 0.42 && this.sees(eye, s.pos) && !this.ended && !this.seq) { this.caughtSeq(); return; }
      if (K.sweepT <= 0) this.kidBack();
    } else if (K.state === 'back') {
      K.t += 0; K.backT -= dt;
      this.flash.intensity = damp(this.flash.intensity, 0, 8, dt); this.beam.visible = false;
      if (K.obj && K.obj.userData.lensGlow) K.obj.userData.lensGlow.visible = false;
      if (K.kind === 'door') { K.obj.position.lerp(K.home, Math.min(1, dt * 3)); animKid(K.obj, dt, 'walk'); K.obj.rotation.y = Math.PI; }
      if (K.backT <= 0) {
        if (K.kind === 'door') { K.obj.visible = false; K.door.rotation.y = 0; S.door(K.home, false); }
        if (K.kind === 'sofa') { K.obj.position.copy(K.lie); K.obj.rotation.set(0, 0, Math.PI / 2 - 0.05); }
        if (K.kind === 'bun') { K.pebble.visible = false; K.obj.rotation.set(0, K.obj.rotation.y, 0); }
        K.state = 'asleep'; K.cool = 7; this.noise = Math.min(this.noise, 35); ui.hideCue.hidden = true;
        this.santa.hiding = false;
      }
    }
    // the music tightens with the child
    const tens = K.state === 'asleep' ? clamp((n - 25) / 60, 0, 0.5) : K.state === 'stir' ? 0.7 : 1;
    setTension(tens); setDuck(K.state === 'warn' || K.state === 'out' ? 0.5 : 1);
  }
  kidWarn() {
    const K = this.kid; K.state = 'warn'; K.warn = 3.4; K.t = 0; this.kidUps++;
    S.kidYawn(K.sleeper); this.G.ui.toast('Someone\'s getting up! HIDE!', 2.5); this.santa.hiding = false;
  }
  kidOut() {
    const K = this.kid; K.state = 'out'; K.sweepT = 5; this.G.ui.hideCue.hidden = true;
    S.click3d(K.sleeper);
    if (K.kind === 'door') { K.door.rotation.y = 1.45; S.door(K.home, true); K.obj.visible = true; K.obj.position.copy(K.out); K.obj.rotation.y = 0; K.eye = K.out.clone().setY(1.0); this.doorLight.intensity = 8; }
    else if (K.kind === 'sofa') { K.obj.rotation.set(0, K.look, 0); K.obj.position.copy(K.out); K.eye = K.out.clone().setY(1.1); }
    else if (K.kind === 'bun') { K.pebble.visible = true; K.eye = K.out.clone().setY(0.9); }
    this.flash.intensity = 0;
  }
  // where the flashlight beam starts: the lens in the child's hand, or the bun's pebble phone
  beamFrom(K) {
    const src = K.kind === 'bun' ? K.pebble : K.obj && K.obj.userData.lens, v = this._bsrc || (this._bsrc = new THREE.Vector3());
    if (!src) return v.copy(K.eye);
    K.obj.updateMatrixWorld(true); return src.getWorldPosition(v);
  }
  kidBack() {
    const K = this.kid; K.state = 'back'; K.backT = 1.0;
    S.kidYawn(K.sleeper);
    if (K.kind === 'door') this.G.ui.toast(`${this.h.kid || 'They'} went back to bed. Phew!`, 2.2);
  }
  // ---- caught! (no game over: Christmas magic finishes the job)
  caughtSeq() {
    const K = this.kid, s = this.santa;
    this.caught = true; this.seq = null; s.path = null; s.busy = null;
    let st = 0, phase = 0;
    S.kidGasp(K.sleeper); this.G.ui.toast(`${this.L.buns ? 'A cousin' : this.h.kid || 'Someone'} saw Santa!`, 3);
    this.seq = dt => {
      st += dt;
      if (K.obj && (K.kind === 'door' || K.kind === 'sofa')) animKid(K.obj, dt, 'gasp');
      s.anim = st < 1.2 ? 'caught' : 'wave'; s.face += angDiff(s.face, Math.atan2(K.eye.x - s.pos.x, K.eye.z - s.pos.z)) * Math.min(1, dt * 6); s.obj.rotation.y = s.face;
      if (st > 1.3 && phase === 0) { phase = 1; S.ho(s.pos, 0.6); setTimeout(() => this.active && S.shh(s.pos), 900); }
      if (st > 2.6 && phase === 1) { phase = 2; this.magicFinish('caught'); }
    };
  }
  // the hourglass ran out, or Santa was seen: sparkles do the rest
  magicFinish(why) {
    if (this.ended) return;
    this.ended = true; this.timeUp = why === 'time';
    const s = this.santa;
    S.dash(); this.G.ui.toast('Christmas magic!', 2.5);
    this.tasks.forEach(t => { if (!t.done && t.k === 'gifts') { this.dropGifts(); t.done = true; } if (t.marker) t.marker.visible = false; });
    for (let i = 0; i < 120; i++) this.sparks.emit(rand() * this.W, rand() * 2.5, rand() * D, (rand() - 0.5), rand() * 1.5, (rand() - 0.5), 0.12, 2, ['#ffd040', '#ffffff', '#ff7080', '#80ffb0'][i % 4], 0, -0.3);
    let st = 0;
    this.seq = dt => { st += dt; s.anim = 'wave'; if (st > 2.4 && !this.leaving) this.leave(true); };
  }
  // back up the chimney (or out by magic)
  leave(forced) {
    if (this.leaving) return;
    this.leaving = true; this.ended = true;
    const s = this.santa, e = this.ctx.spots.entry; let st = 0;
    if (this.way === 'window') return this.leaveByWindow(s, e);
    if (this.way === 'deer') return this.leaveByDeer(s, e);
    if (this.magicDoor) return this.leaveByMagic(s, e);
    S.whoosh(); S.ho(e, 0.7);
    this.seq = dt => {
      st += dt;
      s.pos.lerp(new THREE.Vector3(e.x, 0, e.z - 0.3), Math.min(1, dt * 6)); s.obj.position.y = Math.max(0, (st - 0.3) * 6); s.anim = 'wave';
      if (Math.random() < 0.6) this.puffs.emit(e.x + (rand() - 0.5) * 0.6, 0.5 + rand(), e.z - 0.4, (rand() - 0.5), rand() * 2, rand() * 0.8, 0.3, 1.2, '#3a3030', 0.4, -0.2);
      if (st > 1.0 && !this.reported) { this.reported = true; this.report(); }
    };
  }
  // Santa holds up his magic key, spins into sparkles and is gone through the door
  leaveByMagic(s, e) {
    let st = 0, gone = false;
    const key = makeMagicKey(0.5); key.visible = false; this.scene.add(key);
    S.magic(e, true); S.ho(e, 0.7);
    const cols = ['#ffd84a', '#ffffff', '#ffb0d8', '#a8e8ff'];
    this.seq = dt => {
      st += dt;
      s.pos.lerp(new THREE.Vector3(e.x, 0, e.z), Math.min(1, dt * 6)); s.anim = 'wave';
      const u = Math.min(1, st / 0.3);
      key.visible = !gone; key.scale.setScalar(0.5 * u); key.position.set(s.pos.x, 1.75 + u * 0.3, s.pos.z + 0.1); key.rotation.set(0, st * 5, 0.3);
      if (st > 0.55) { const k = Math.min(1, (st - 0.55) / 0.3); s.obj.rotation.y += dt * 26; s.obj.scale.setScalar(0.92 * (1 - k) + 0.001); if (k >= 1 && !gone) { gone = true; s.obj.visible = false; S.sparkle(e, 1.5); for (let i = 0; i < 50; i++) this.sparks.emit(e.x, 1, e.z - 0.3, (rand() - 0.5) * 2.5, rand() * 2, -rand() * 1.5, 0.14, 1.2, cols[i % 4], 0, -0.3); } }
      if (rand() < 0.8) this.sparks.emit(s.pos.x + (rand() - 0.5) * 0.7, 0.2 + rand() * 1.8, s.pos.z + (rand() - 0.5) * 0.5, 0, 0.8 + rand(), 0, 0.12, 0.9, cols[Math.floor(rand() * 4)], 0, -0.3);
      this.doorGlow = Math.sin(Math.min(1, st / 1.0) * Math.PI) * 8;
      if (st > 1.0 && !this.reported) { this.reported = true; this.report(); }
    };
  }
  // out the window: up onto the sill, then he twinkles away into the night
  leaveByWindow(s, e) {
    let st = 0, gone = false; const sill = this.ctx.spots.sill;
    S.magic(sill, true); S.ho(e, 0.7);
    this.seq = dt => {
      st += dt; s.anim = 'wave';
      if (st < 0.3) s.pos.lerp(new THREE.Vector3(e.x, 0, e.z), Math.min(1, dt * 8));
      else { const u = Math.min(1, (st - 0.3) / 0.35); s.pos.set(lerp(e.x, sill.x, u), lerp(0, sill.y, u) + Math.sin(u * Math.PI) * 0.4, lerp(e.z, sill.z + 0.05, u)); s.face = Math.PI; s.obj.rotation.y = s.face; }
      if (st > 0.7) { const k = Math.min(1, (st - 0.7) / 0.25); s.obj.scale.setScalar(0.92 * (1 - k) + 0.001); if (k >= 1 && !gone) { gone = true; s.obj.visible = false; S.sparkle(sill, 1.5); for (let i = 0; i < 50; i++) this.sparks.emit(sill.x, sill.y + 0.8, sill.z, (rand() - 0.5) * 2, rand() * 2, -rand() * 1.2, 0.14, 1.2, MAGIC_COLS[i % 4], 0, -0.3); } }
      if (rand() < 0.7) this.sparks.emit(s.pos.x + (rand() - 0.5) * 0.7, s.pos.y + rand() * 0.3, s.pos.z + (rand() - 0.5) * 0.5, 0, -0.2, 0, 0.12, 0.8, MAGIC_COLS[Math.floor(rand() * 4)], 0, 0.3);
      this.doorGlow = Math.sin(Math.min(1, st / 1.1) * Math.PI) * 8;
      if (st > 1.1 && !this.reported) { this.reported = true; this.report(); }
    };
  }
  // reindeer magic out: the whirl comes back, lifts him, and he's gone up through the roof
  leaveByDeer(s, e) {
    let st = 0, gone = false;
    S.jingle(e, 1.2, 12); S.magic(e, true); S.ho(e, 0.7);
    this.seq = dt => {
      st += dt; s.anim = 'wave';
      s.pos.x += (e.x - s.pos.x) * Math.min(1, dt * 6); s.pos.z += (e.z - s.pos.z) * Math.min(1, dt * 6);
      const u = Math.min(1, st / 1.0); s.pos.y = smooth(u) * 1.6; s.obj.rotation.y += dt * (3 + u * 24);
      if (st > 0.6) { const k = Math.min(1, (st - 0.6) / 0.3); s.obj.scale.setScalar(0.92 * (1 - k) + 0.001); if (k >= 1 && !gone) { gone = true; s.obj.visible = false; S.sparkle(s.pos, 1.5); for (let i = 0; i < 50; i++) this.sparks.emit(s.pos.x, s.pos.y + 0.8, s.pos.z, (rand() - 0.5) * 2.4, rand() * 2.5, (rand() - 0.5) * 2.4, 0.14, 1.2, DEER_COLS[i % DEER_COLS.length], 0, -0.4); } }
      for (let i = 0; i < 2; i++) { const a = st * 10 + i * Math.PI; this.sparks.emit(s.pos.x + Math.cos(a) * 0.7, s.pos.y + 0.2 + rand() * 1.4, s.pos.z + Math.sin(a) * 0.7, -Math.sin(a) * 1.5, 0.8, Math.cos(a) * 1.5, 0.13, 0.8, DEER_COLS[(i + Math.floor(st * 10)) % DEER_COLS.length], 0, -0.3); }
      this.doorGlow = Math.sin(Math.min(1, st / 1.1) * Math.PI) * 6;
      if (st > 1.1 && !this.reported) { this.reported = true; this.report(); }
    };
  }
  report() {
    const T_ = this.tasks, has = k => T_.find(t => t.k === k).done;
    const missed = ['cookies', 'milk', 'carrots'].filter(k => !has(k)).length;
    let stars = 3;
    if (this.caught || this.timeUp) stars = 1; else if (this.kidUps > 0 || missed > 0) stars = 2;
    const nm = this.L.buns ? 'the cousins' : this.h.kid || 'the kids';
    const tally = [
      [has('gifts'), 'Presents under the tree'],
      [has('cookies'), this.L.buns ? 'Carrot cake' : 'Cookies'],
      [has('milk'), this.L.buns ? 'Carrot juice' : 'Milk'],
      [has('carrots'), 'Carrots for the reindeer'],
      [!this.caught && this.kidUps === 0, this.caught ? `${cap(nm)} saw you!` : this.kidUps ? `${cap(nm)} peeked, but you hid` : 'Nobody woke up'],
    ];
    if (this.timeUp) tally.push([false, 'The sand ran out']);
    if (this.elfyFound) tally.push([true, `Found ${NAMES.elfy}!`]);
    this.G.houseDone({ house: this.h, stars, treats: this.treats, tally, caught: this.caught, timeUp: this.timeUp, photo: !!this.photoCanvas, photoCanvas: this.photoCanvas });
  }

  // ---- pets
  updateDog(p, dt) {
    const s = this.santa; p.t += dt;
    const ds = Math.hypot(s.pos.x - p.pos.x, s.pos.z - p.pos.z);
    if (p.snd) p.snd.setLevel(p.state === 'sleep' || p.state === 'nap' ? 1 : 0);
    if (p.state === 'sleep') {
      animDog(p.obj, dt, 'sleep');
      if (!p.calm && s.pace !== 'idle') { const near = s.pace === 'tip' ? 0.8 : s.pace === 'walk' ? 1.9 : 2.6; if (ds < near) p.alert += dt * (s.pace === 'run' ? 30 : 15); }
      p.alert = Math.max(0, p.alert - dt * 2);
      if (p.alert > 12 && !p.calm && this.rushT <= 0) { p.state = 'awake'; p.alert = 0; S.bark(p.pos, p.small); this.makeNoise(p.pos, 10, 'pet'); this.G.ui.toast('The dog woke up! Give it a treat', 2.2); }
    } else if (p.state === 'awake') {
      // trots over to Santa, wagging, and barks if he keeps moving
      if (ds > 1.3) { const d = new THREE.Vector3(s.pos.x - p.pos.x, 0, s.pos.z - p.pos.z).normalize(); this.petMove(p, d, 1.8, dt); animDog(p.obj, dt, 'walk'); }
      else { p.obj.rotation.y = Math.atan2(s.pos.x - p.pos.x, s.pos.z - p.pos.z); animDog(p.obj, dt, p.barkT > 1.0 ? 'happy' : 'bark'); }
      p.barkT -= dt;
      if (p.barkT <= 0 && (s.pace !== 'idle' || ds > 3)) { p.barkT = 1.5; S.bark(p.pos, p.small); this.makeNoise(p.pos, 11, 'pet'); }
    } else if (p.state === 'eat') { p.t2 -= dt; animDog(p.obj, dt, 'eat'); if (p.t2 <= 0) { p.state = 'home'; } }
    else if (p.state === 'home' || p.state === 'play') {
      const goal = p.state === 'play' ? p.toy : p.bed;
      const d = new THREE.Vector3(goal.x - p.pos.x, 0, goal.z - p.pos.z); const dd = d.length();
      if (dd > 0.4) { d.normalize(); this.petMove(p, d, p.state === 'play' ? 3 : 1.4, dt); animDog(p.obj, dt, p.state === 'play' ? 'run' : 'walk'); }
      else { if (p.state === 'play') { p.playT -= dt; animDog(p.obj, dt, 'play'); if (p.playT <= 0) { p.state = 'nap'; p.calm = true; } } else { p.state = 'nap'; p.calm = true; } }
    } else if (p.state === 'nap') animDog(p.obj, dt, 'sleep');
    p.body.position.set(p.pos.x, 0.3, p.pos.z);
  }
  updateCat(p, dt) {
    const s = this.santa; p.t -= dt;
    const ds = Math.hypot(s.pos.x - p.pos.x, s.pos.z - p.pos.z);
    if (p.follow) {
      const goal = s.pos.clone().add(new THREE.Vector3(-Math.sin(s.face) * 0.9, 0, -Math.cos(s.face) * 0.9));
      const d = new THREE.Vector3(goal.x - p.pos.x, 0, goal.z - p.pos.z); const dd = d.length();
      p.pos.y = damp(p.pos.y, 0, 8, dt);
      if (dd > 0.35) { d.normalize(); this.petMove(p, d, Math.min(3.5, dd * 2.5), dt); animCat(p.obj, dt, 'walk'); } else animCat(p.obj, dt, 'sit');
      if (p.purr) p.purr.setPos(p.pos.x, 0.3, p.pos.z);
    } else if (p.state === 'loaf') {
      animCat(p.obj, dt, 'loaf');
      p.meowT -= dt;
      if (!p.petted && ds < 2.3 && s.pace !== 'idle' && p.meowT <= 0 && this.rushT <= 0) { p.meowT = 3.5; S.meow(p.pos); this.makeNoise(p.pos, 6, 'pet'); p.obj.rotation.y = Math.atan2(s.pos.x - p.pos.x, s.pos.z - p.pos.z); }
      p.mischiefT -= dt;
      if (p.mischiefT <= 0) { p.mischiefT = 22 + rand() * 12; const tgt = this.mischiefTarget(p); if (tgt) { p.state = 'go'; p.goal = tgt.stand; p.target = tgt; } }
      else if (p.t <= 0) { p.t = 8 + rand() * 10; p.state = 'go'; p.goal = p.perches[Math.floor(rand() * p.perches.length)]; p.target = null; }
    } else if (p.state === 'go') {
      const g = p.goal, d = new THREE.Vector3(g.x - p.pos.x, 0, g.z - p.pos.z), dd = d.length();
      if (dd > 0.25) { d.normalize(); p.pos.y = damp(p.pos.y, 0, 10, dt); this.petMove(p, d, 1.5, dt, true); animCat(p.obj, dt, 'walk'); }
      else {
        p.pos.y = damp(p.pos.y, g.y || 0, 10, dt); // hop up
        if (Math.abs(p.pos.y - (g.y || 0)) < 0.05) {
          if (p.target) { // a little paw push: off it goes!
            const d2 = p.target.d; d2.body.wakeUp(); const away = new CANNON.Vec3(d2.body.position.x - p.pos.x, 0, d2.body.position.z - p.pos.z); away.normalize();
            d2.body.applyImpulse(new CANNON.Vec3(away.x * d2.body.mass * 1.8, d2.body.mass * 0.6, away.z * d2.body.mass * 1.8), d2.body.position);
            S.meow(p.pos); p.target = null;
          }
          p.state = 'loaf'; p.t = 6 + rand() * 8;
        }
      }
    }
    p.obj.position.copy(p.pos);
    p.body.position.set(p.pos.x, p.pos.y + 0.2, p.pos.z);
  }
  mischiefTarget(p) {
    const cands = this.dyn.filter(d => !d.gone && d.kind !== 'present' && d.kind !== 'marble' && d.body.position.y > 0.3 && d.body.position.y < 1.6 && Math.abs(d.body.position.x - p.pos.x) < 6);
    if (!cands.length) return null;
    const d = cands[Math.floor(rand() * cands.length)];
    return { d, stand: new THREE.Vector3(d.body.position.x + 0.15, d.body.position.y - 0.05, d.body.position.z + 0.12) };
  }
  petMove(p, d, sp, dt, climb) {
    const nx = p.pos.x + d.x * sp * dt, nz = p.pos.z + d.z * sp * dt;
    const [ix, iz] = this.cellOf(nx, nz);
    if (this.walkable(ix, iz) || climb || p.pos.y > 0.2) { p.pos.x = clamp(nx, 0.3, this.W - 0.3); p.pos.z = clamp(nz, 0.3, D - 0.3); }
    else { // slide around furniture
      const [ax] = this.cellOf(nx, p.pos.z), [, bz] = this.cellOf(p.pos.x, nz);
      if (this.walkable(ax, this.cellOf(nx, p.pos.z)[1])) p.pos.x = nx; else if (this.walkable(this.cellOf(p.pos.x, nz)[0], bz)) p.pos.z = nz;
    }
    p.obj.rotation.y = p.obj.rotation.y + angDiff(p.obj.rotation.y, Math.atan2(d.x, d.z)) * Math.min(1, dt * 8);
  }
  petPet(p) {
    const s = this.santa;
    if (p.type === 'dog') { s.busy = { t: 1.0, anim: 'place' }; p.state = 'eat'; p.t2 = 2.2; S.crunch(p.pos); this.G.ui.toast('Good dog! Back to bed', 1.8); }
    else { s.busy = { t: 1.0, anim: 'place' }; p.petted = true; p.follow = true; p.state = 'follow'; p.purr = new Spot('purr', [p.pos.x, 0.3, p.pos.z], { ref: 1, level: 0.8 }); S.meow(p.pos); this.G.ui.toast('Purrr... the cat follows you quietly', 2); }
  }

  // ---- Elfy
  updateElfy(dt) {
    const e = this.elfy; if (!e) return;
    const s = this.santa, d = Math.hypot(e.pos.x - s.pos.x, e.pos.z - s.pos.z);
    e.t += dt;
    if (e.state === 'hide') { animElf(e.obj, dt, 'idle'); if (d < 2.3) { e.state = 'peek'; S.elfHee(e.pos); this.G.ui.toast(`Psst! It's ${NAMES.elfy}!`, 2); } }
    else if (e.state === 'peek') { animElf(e.obj, dt, 'wave'); e.obj.lookAt(s.pos.x, e.pos.y, s.pos.z); }
    else if (e.state === 'gone') { e.obj.scale.multiplyScalar(Math.max(0, 1 - dt * 5)); if (e.obj.scale.x < 0.02) { this.scene.remove(e.obj); this.elfy = null; } }
  }
  takeElfy() {
    const e = this.elfy; if (!e || e.state !== 'peek') return;
    const offers = [
      { k: 'shh', t: 'Shh-boots! Your steps are silent for a while.', f: () => { this.hushT = Math.max(this.hushT, 20); } },
      { k: 'sand', t: 'Sand stopper! The hourglass waits for 20 seconds.', f: () => { this.sandT = 20; } },
      { k: 'snooze', t: 'Sleepy sparkle! Everyone sleeps a little deeper.', f: () => { this.noise = 0; this.snoozeT = 25; } },
      { k: 'eyes', t: 'Elf eyes! Creaky boards and traps light up.', f: () => { this.eyesT = 30; } },
    ];
    const o = offers[Math.floor(rand() * offers.length)];
    o.f(); this.elfyFound = true; this.G.save.elfy++; this.G.persist();
    S.newThing(); S.elfHee(e.pos);
    this.G.ui.bubble(`<b>${NAMES.elfy}:</b> ${o.t}`, null, null, c => drawElfFace(c, { tunic: '#2a9a54', hat: '#2a9a54', scarf: '#d42636', freckles: true }));
    setTimeout(() => this.active && this.G.ui.hideBubble(), 3200);
    e.state = 'gone';
    for (let i = 0; i < 30; i++) this.sparks.emit(e.pos.x, e.pos.y + 0.3, e.pos.z, (rand() - 0.5) * 2, rand() * 2, (rand() - 0.5) * 2, 0.1, 1, ['#60ff90', '#ffd040', '#ffffff'][i % 3], 0, 1);
  }
  // ---- the elves Santa has collected
  useElf(i) {
    if (i >= this.G.save.elves || this.elfUsed[i] || this.ended || this.seq) return;
    this.elfUsed[i] = true;
    const s = this.santa;
    const elf = makeElf(CREW[i]); elf.scale.setScalar(0.85); elf.position.copy(s.pos).add(new THREE.Vector3(0.7, 0, 0.3)); this.scene.add(elf);
    this.elfShow = { obj: elf, t: 2.2 };
    S.elfHee(elf.position);
    for (let k = 0; k < 24; k++) this.sparks.emit(elf.position.x, 0.6, elf.position.z, (rand() - 0.5) * 2, rand() * 2, (rand() - 0.5) * 2, 0.1, 1, '#ffffff', 0, 1);
    const nm = NAMES.elves[i];
    if (i === 0) { // squeaky toy: pets run off to play, then nap
      const far = this.freeSpot(this.roomAt(s.pos.x), 0.5, [[0.15, 0.7], [0.85, 0.7], [0.5, 0.85]]);
      const toy = this.prop('toy', s.pos.x + 0.5, 1.2, s.pos.z, {}); toy.body.wakeUp(); const dx = far.x - s.pos.x, dz = far.z - s.pos.z; toy.body.velocity.set(dx * 1.1, 4, dz * 1.1);
      this.pets.forEach(p => { if (p.type === 'dog') { p.state = 'play'; p.toy = far; p.playT = 10; } else { p.follow = false; p.petted = true; p.state = 'go'; p.goal = far; p.target = null; } });
      this.G.ui.toast(`${nm} throws a squeaky toy!`, 2);
    }
    if (i === 1) { this.hushT = 16; this.G.ui.toast(`${nm} sprinkles hush dust: tiptoe not needed!`, 2.4); }
    if (i === 2) { this.traps.forEach(tr => tr.disarm && tr.disarm(this)); this.G.ui.toast(`${nm} packs away the traps!`, 2.2); }
    if (i === 3) { this.noise = 0; this.snoozeT = 22; if (this.kid.state === 'stir') { this.kid.state = 'asleep'; this.kid.cool = 4; } this.pets.forEach(p => { if (p.type === 'dog' && p.state === 'awake') { p.state = 'home'; } }); this.G.ui.toast(`${nm} sings a lullaby...`, 2.2); }
    this.refreshHud();
  }
  elfRush() {
    const G = this.G;
    if (G.save.elves < 4 || G.save.magic < 1 || this.ended || this.seq) return;
    G.save.magic = 0; G.persist();
    this.rushT = 10; S.dash(); G.ui.toast('ELF RUSH!', 2.5);
    const todo = this.tasks.filter(t => !t.done && t.k !== 'chimney');
    todo.forEach((t, k) => {
      const elf = makeElf(CREW[k % 4]); elf.scale.setScalar(0.85); elf.position.copy(this.santa.pos); this.scene.add(elf);
      const from = this.santa.pos.clone(), to = t.pos.clone().setY(0); let st = 0;
      const step = dt => { st += dt; const u = Math.min(1, st / 0.9); elf.position.lerpVectors(from, to, u); elf.position.y = Math.sin(u * Math.PI) * 1.2; animElf(elf, dt, 'run'); if (u >= 1 && !t.done) { if (t.k === 'gifts') this.dropGifts(); this.finishTask(t); S.elfHee(to); } if (st > 1.6) { this.scene.remove(elf); this.fxList = this.fxList.filter(f => f !== step); } };
      this.fxList = (this.fxList || []).concat(step);
    });
    this.refreshHud();
  }
  updateNibbin(dt) {
    const n = this.nibbin; n.t -= dt;
    if (n.munch > 0) { n.munch -= dt; n.obj.userData.head.rotation.x = Math.sin(this.t * 22) * 0.12; if (Math.random() < dt * 8) S.crunch([n.pos.x, n.pos.y, n.pos.z]); }
    if (n.t <= 0) { n.t = 5 + rand() * 3; n.munch = 2.6; }
  }

  // ---- little moving things: flames, tree lights, markers, sparkles
  updateFx(dt, t) {
    const c = this.ctx, s = this.santa;
    const fl = c.spots.flames; if (fl) { fl.scale.set(1 + Math.sin(t * 13) * 0.08, 1 + Math.sin(t * 9) * 0.15 + Math.sin(t * 23) * 0.06, 1); }
    if (this.magicDoor) { this.fire.intensity = 4 + (this.doorGlow || 0); this.doorGlow = Math.max(0, (this.doorGlow || 0) - dt * 14); }
    else this.fire.intensity = 11 + Math.sin(t * 11) * 1.6 + Math.sin(t * 27) * 0.9 + (Math.random() - 0.5) * 0.9;
    const hue = (t * 0.05) % 1; this.treeLight.color.setHSL(hue, 0.8, 0.6); this.treeLight.intensity = 2.6 + Math.sin(t * 3) * 0.6;
    if (this.glowMesh) this.glowMesh.material.color.setScalar(1.8 + Math.sin(t * 4) * 0.4);
    const tob = c.spots.treeObj; if (tob && tob.userData.wobble) { tob.userData.wobble = Math.max(0, tob.userData.wobble - dt * 1.5); tob.rotation.z = Math.sin(t * 25) * 0.04 * tob.userData.wobble; }
    const tr = c.spots.train; if (tr) { const a = t * 0.8; tr.obj.position.set(tr.cx + Math.cos(a) * 0.6, tr.y, tr.cz + Math.sin(a) * 0.38); tr.obj.rotation.y = -a; }
    this.tasks.forEach((tk, i) => { if (!tk.marker) return; tk.marker.visible = !tk.done && !tk.locked && !this.ended; tk.marker.position.set(tk.pos.x, (tk.k === 'chimney' ? 1.6 : tk.pos.y + 0.75) + Math.sin(t * 3 + i) * 0.08, tk.pos.z); });
    // the outside snow
    const p = this.outSnow.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * (0.4 + (i % 5) * 0.08); if (y < 0) y += 2.8; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t + i) * dt * 0.05); } p.needsUpdate = true;
    // Elf eyes: creaky boards and traps glow
    this.creaks.forEach(cr => cr.glow.material.opacity = this.eyesT > 0 ? 0.35 + Math.sin(t * 6) * 0.15 : 0);
    // hush dust trails from Santa's boots
    if (this.hushT > 0 && s.pace !== 'idle' && Math.random() < 0.5) this.sparks.emit(s.pos.x, 0.1, s.pos.z, (rand() - 0.5) * 0.4, 0.3, (rand() - 0.5) * 0.4, 0.08, 0.8, '#b0d8ff', 0, -0.1);
    if (this.rushT > 0 && Math.random() < 0.6) this.sparks.emit(s.pos.x, 0.8, s.pos.z, (rand() - 0.5), rand(), (rand() - 0.5), 0.1, 0.8, ['#60ff90', '#ffd040', '#ff7080'][Math.floor(rand() * 3)], 0, 0);
    // hiding spots glow while someone's getting up
    const kidUp = this.kid.state === 'warn' || this.kid.state === 'out';
    if (!this.hideRings) { this.hideRings = c.hides.map(h => { const m = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.6, 0.8), transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(h.x, 0.03, h.z); this.scene.add(m); return m; }); }
    this.hideRings.forEach(m => m.material.opacity = kidUp ? 0.55 + Math.sin(t * 8) * 0.3 : 0);
    // the movement ring under Santa while a finger is down
    if (!this.ring) { this.ring = new THREE.Group(); const mk = (r0, r1, c) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35, depthWrite: false })); m.rotation.x = -Math.PI / 2; this.ring.add(m); }; mk(1.42, 1.5, '#7affb0'); mk(3.12, 3.2, '#ffb070'); this.scene.add(this.ring); }
    this.ring.visible = !!this.ringOn; this.ring.position.set(s.pos.x, 0.03, s.pos.z);
    if (this.elfShow) { this.elfShow.t -= dt; animElf(this.elfShow.obj, dt, 'cheer'); if (this.elfShow.t <= 0) { this.scene.remove(this.elfShow.obj); this.elfShow = null; } }
    (this.fxList || []).slice().forEach(f => f(dt));
    this.puffs.update(dt); this.sparks.update(dt);
    if (this.camFlash.intensity > 0) this.camFlash.intensity = Math.max(0, this.camFlash.intensity - dt * 500);
  }

  // ---- the camera frames the room Santa is in, between the buttons
  frame(snap, dt = 0.016) {
    if (!this.santa) return;
    const W = innerWidth, H = innerHeight, cam = this.camera;
    const bs = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bs')) || 1;
    const port = H > W;
    const u = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1;
    const left = port ? 12 : 120 * bs + 10, right = port ? 12 : 250 * bs + 10, top = port ? 12 + 150 * u : 20 + 76 * u, bottom = port ? 12 + 250 * bs : 12;
    const fw = Math.max(200, W - left - right), fh = Math.max(160, H - top - bottom);
    const R = this.roomAt(this.santa.pos.x);
    // on an upright phone the whole room would be tiny: show most of it and follow Santa across
    const needW = port ? Math.min(R.w + 1.2, 6.4) : R.w + 1.2;
    const half = needW / 2 - 0.6, mid = R.X0 + R.w / 2;
    let cx = lerp(mid, this.santa.pos.x, port ? 0.9 : 0.35);
    if (port && R.w / 2 > half) cx = clamp(cx, R.X0 + half, R.X0 + R.w - half);
    cx = clamp(cx, 3, this.W - 3);
    const pitch = 0.92;
    cam.aspect = W / H; cam.fov = 30;
    const vfov = cam.fov * Math.PI / 180, hfovTan = Math.tan(vfov / 2) * cam.aspect;
    const needD = D * Math.sin(pitch) + WH * Math.cos(pitch) + 0.6;
    const distW = needW / 2 / (hfovTan * fw / W), distH = needD / 2 / (Math.tan(vfov / 2) * fh / H);
    const dist = Math.max(distW, distH);
    const tgt = new THREE.Vector3(cx, 0.9, D * 0.52);
    const pos = tgt.clone().add(new THREE.Vector3(0, Math.sin(pitch) * dist, Math.cos(pitch) * dist));
    if (snap || !this.camPos) { this.camPos = pos.clone(); this.camTgt = tgt.clone(); }
    else { this.camPos.lerp(pos, 1 - Math.exp(-3 * dt)); this.camTgt.lerp(tgt, 1 - Math.exp(-3 * dt)); }
    cam.position.copy(this.camPos); cam.lookAt(this.camTgt);
    // shift the picture so the room sits in the middle of the free space
    const offX = -((left + fw / 2) - W / 2), offY = -((top + fh / 2) - H / 2);
    cam.setViewOffset(W, H, offX, offY, W, H);
    cam.updateProjectionMatrix();
  }

  // ---- HUD
  refreshHud() {
    const ui = this.G.ui; if (!this.tasks) return;
    const nm = this.L.buns ? NAMES.buns : `${this.h.kid}'s house`;
    ui.renderTasks(nm, this.tasks.map(t => ({ label: t.label, icon: t.icon, done: t.done, locked: t.locked })));
    const sv = this.G.save;
    ui.setElves(sv.elves, this.elfUsed, sv.elves >= 4 && sv.magic >= 1 && !this.ended);
    ui.setTiptoe(sv.settings.tiptoe);
  }
  hud(dt) {
    const ui = this.G.ui;
    ui.drawGlass(this.time / this.timeMax, this.t, this.sandT > 0 || this.ended);
    ui.setNoise(this.noise / 100, this.kid.state === 'stir' || this.kid.state === 'warn');
    this.hudT = (this.hudT || 0) - dt;
    if (this.hudT <= 0) { this.hudT = 0.5; const sv = this.G.save; ui.setElves(sv.elves, this.elfUsed, sv.elves >= 4 && sv.magic >= 1 && !this.ended); }
  }
}

const MAGIC_COLS = ['#ffd84a', '#ffffff', '#ffb0d8', '#a8e8ff'], DEER_COLS = ['#a8ffcf', '#ffffff', '#ffd84a', '#c8b0ff', '#80e0ff'];

// ================================================================ room layouts
const TEMPLATES = {
  living(R, c, o, H) {
    const { X0, w } = R, fx = X0 + w / 2;
    if (H.way === 'door') FURN.frontDoor(c, fx, 0, 0, { stockings: o.kid === 'door' || o.kid === 'sofa' ? 2 : 3, color: c.r.pick(['#8a2430', '#2a5a3a', '#2a4a7a']) });
    else if (H.way === 'window') FURN.windowNook(c, fx, 0, 0, { color: c.r.pick(['#2a5a8a', '#8a2a3a', '#3a6a3a']) });
    else if (H.way === 'deer') FURN.parlorPiano(c, fx, 0, 0, { color: c.r.pick(['#3a2218', '#1a1414', '#5a3420']) });
    else FURN.fireplace(c, fx, 0, 0, { stockings: o.kid === 'door' || o.kid === 'sofa' ? 2 : 3, stone: o.stone });
    const treeL = o.tree === 'L';
    const tx = treeL ? X0 + 1.05 : X0 + w - 1.05;
    FURN.tree(c, tx, 1.15, 0, { seed: c.seed + 5 });
    c.window(treeL ? X0 + 1.7 : X0 + w - 1.7);
    const sx = treeL ? (fx + 1.15 + X0 + w) / 2 : (X0 + fx - 1.15) / 2;
    if (o.kid === 'door') c.kidDoorAt(sx); else c.window(sx);
    const sofaC = c.r.pick(['#7a2a3a', '#2a4a6a', '#5a3a6a', '#3a5a3a']);
    if (!H.L.buns) {
      FURN.sofa(c, fx + 0.2, D - 1.6, 2, { color: sofaC });
      FURN.coffeeTable(c, fx + 0.2, D - 3.05, 0);
      FURN.rug(c, fx + 0.2, D - 2.75, 0, { w: 4.4, d: 2.9, color: c.r.pick(['#8a2a3a', '#2a4a7a', '#6a2a5a']), color2: '#e8c860' });
    } else FURN.rug(c, fx + 0.2, D - 3.4, 0, { w: 5, d: 2.2, color: '#c8783a', color2: '#2f9a4e' });
    const armX = treeL ? X0 + w - 0.75 : X0 + 0.75, door = treeL ? R.doorR : R.doorL;
    if (!door) { FURN.armchair(c, armX, 2.9, treeL ? 3 : 1, { color: c.r.pick(['#2a5a7a', '#7a5a2a', '#5a2a3a']) }); FURN.sideTable(c, armX, 1.75, 0); c.props.push({ kind: 'lamp', x: armX, y: 0.63, z: 1.75 }); if (o.clock) FURN.clock(c, armX, 0.02, 0); }
    else { FURN.plant(c, treeL ? X0 + w - 0.5 : X0 + 0.5, D - 0.6); c.hide(treeL ? X0 + w - 0.5 : X0 + 0.5, D - 1.25); }
    c.hide(tx + (treeL ? -0.55 : 0.55), 2.05);
    // things on the mantel and the coffee table that can fall
    if (H.way === 'door') c.props.push({ kind: 'candle', x: fx - 1.4, y: 0.87, z: 0.2 }, { kind: 'globe', x: fx - 1.12, y: 0.87, z: 0.26 }, { kind: 'candle', x: fx - 0.92, y: 0.87, z: 0.18 });
    else if (H.way === 'window') c.props.push({ kind: 'candle', x: fx - 0.7, y: 0.95, z: 0.16 }, { kind: 'globe', x: fx - 0.35, y: 0.95, z: 0.17 }, { kind: 'candle', x: fx + 0.45, y: 0.95, z: 0.16 });
    else if (H.way === 'deer') c.props.push({ kind: 'candle', x: fx - 1.3, y: 1.28, z: 0.3 }, { kind: 'globe', x: fx - 0.95, y: 1.28, z: 0.32 }, { kind: 'candle', x: fx - 0.15, y: 1.28, z: 0.3 });
    else c.props.push({ kind: 'candle', x: fx - 1.0, y: 1.42, z: 0.88 }, { kind: 'globe', x: fx + 0.95, y: 1.42, z: 0.88 }, { kind: 'candle', x: fx + 0.55, y: 1.42, z: 0.85 });
    if (H.L.buns) {} else if (!o.treats) c.props.push({ kind: 'books', x: fx + 0.1, y: 0.46, z: D - 3.05 }, { kind: 'mug', x: fx + 0.6, y: 0.46, z: D - 2.95 });
    else c.props.push({ kind: 'vase', x: fx + 0.75, y: 0.46, z: D - 3.12 });
  },
  kitchen(R, c, o) {
    const { X0, w } = R;
    const fridgeR = !R.doorR || R.doorL;
    const fxr = fridgeR ? X0 + w - 0.5 : X0 + 0.5;
    FURN.fridge(c, fxr, 0, 0);
    const len = Math.round(w * 0.52 * 10) / 10;
    const cx = fridgeR ? X0 + 0.3 + len / 2 : X0 + w - 0.3 - len / 2;
    FURN.counter(c, cx, 0, 0, { len, cab: o.island ? '#8a6a4a' : c.r.pick(['#e8dcc0', '#a8c8d8', '#d8e8c8']) });
    c.window(fridgeR ? (X0 + 0.3 + len + X0 + w - 0.95) / 2 : (X0 + 0.95 + X0 + w - 0.3 - len) / 2);
    if (o.island) FURN.island(c, X0 + w / 2, 3.3, 0);
    else FURN.kitchenTable(c, X0 + w / 2, 3.25, 0, { cloth: c.r.pick(['#c83a3a', '#3a7ac8', '#3a9a5a']) });
    const pz = D - 0.6, px = fridgeR ? X0 + 0.55 : X0 + w - 0.55;
    if (!(fridgeR ? R.doorL : R.doorR)) { FURN.plant(c, px, pz); c.hide(px + (fridgeR ? 0.6 : -0.6), pz - 0.1); }
    c.props.push({ kind: 'pot', x: cx + len * 0.18 + 0.3, y: 0.92, z: 0.3 }, { kind: 'mug', x: cx - len * 0.35, y: 0.92, z: 0.35 }, { kind: 'mug', x: cx - len * 0.28, y: 0.92, z: 0.45 });
    if (!o.treats) c.props.push({ kind: 'vase', x: X0 + w / 2 + 0.3, y: 0.8, z: 3.25 });
  },
  hall(R, c, o) {
    const { X0, w } = R;
    const stairsR = !R.doorR;
    if (o.kid === 'door') c.kidDoorAt(X0 + w * (stairsR ? 0.42 : 0.58)); else c.window(X0 + w * 0.42);
    FURN.stairs(c, stairsR ? X0 + w - 0.62 : X0 + 0.62, 2.95, 0);
    FURN.bench(c, stairsR ? X0 + 1.05 : X0 + w - 1.05, 0.3, 0);
    FURN.rug(c, X0 + w / 2, D * 0.62, 0, { w: w - 1.8, d: 1.3, color: '#2a4a7a', color2: '#c8a040' });
    if (!(stairsR ? R.doorL : R.doorR) || true) { const rx = stairsR ? X0 + w - 0.6 : X0 + 0.6; FURN.coatRack(c, rx, D - 0.85, 0); }
    c.hide(stairsR ? X0 + w - 1.65 : X0 + 1.65, 1.5);
    c.props.push({ kind: 'books', x: stairsR ? X0 + 1.3 : X0 + w - 1.3, y: 0.49, z: 0.3 });
  },
  playroom(R, c, o) {
    const { X0, w } = R;
    FURN.shelves(c, X0 + w / 2, 0, 0);
    if (o.kid === 'door') c.kidDoorAt(X0 + w - 1.4); else c.window(X0 + 1.3);
    FURN.toyChest(c, X0 + w * 0.32, D - 1.0, 0);
    FURN.rockingHorse(c, X0 + w - 1.1, 1.9, 1);
    FURN.trainTable(c, X0 + w / 2, 3.35, 0);
    if (!R.doorL) FURN.beanbag(c, X0 + 0.8, 1.5); else FURN.beanbag(c, X0 + 0.8, 1.3);
    FURN.rug(c, X0 + w / 2, D * 0.58, 0, { w: w - 1, d: D * 0.62, color: '#e86a9a', color2: '#5ab0ff' });
    c.hide(X0 + w * 0.32, D - 0.42);
    for (let i = 0; i < 6; i++) c.props.push({ kind: 'block', x: X0 + w / 2 - 1.3 + (i % 3) * 0.2, y: 0, z: 4.6 + Math.floor(i / 3) * 0.2, o: { c: ['#d42636', '#2a6ad8', '#f2c040', '#2f9a4e'][i % 4] } });
    c.props.push({ kind: 'block', x: X0 + w / 2 - 1.1, y: 0.15, z: 4.7, o: { c: '#e86a9a' } });
    c.props.push({ kind: 'ball', x: X0 + w - 1.6, y: 0, z: 4.8 });
  },
  dining(R, c, o) {
    const { X0, w } = R;
    FURN.hutch(c, X0 + w * 0.62, 0, 0);
    c.window(X0 + w * 0.22);
    FURN.kitchenTable(c, X0 + w / 2, 3.35, 0, { w: 2.2, d: 1.0, six: true, cloth: '#e8dcc0', name: 'dining' });
    const px = R.doorL ? X0 + w - 0.55 : X0 + 0.55; if (!(R.doorL && R.doorR)) { FURN.plant(c, px, D - 0.6); c.hide(px + (R.doorL ? -0.6 : 0.6), D - 0.75); }
    c.props.push({ kind: 'candle', x: X0 + w / 2 - 0.5, y: 0.8, z: 3.2 }, { kind: 'candle', x: X0 + w / 2 + 0.6, y: 0.8, z: 3.45 }, { kind: 'plate', x: X0 + w * 0.62 - 0.4, y: 0.95, z: 0.4 }, { kind: 'plate', x: X0 + w * 0.62 + 0.3, y: 0.95, z: 0.42 });
  },
};

// ================================================================ things that fall and clatter
const box = (hx, hy, hz) => () => new CANNON.Box(new CANNON.Vec3(hx, hy, hz));
const geoCache = {};
function cached(key, build) { if (!geoCache[key]) { const g = new Geo(500 + Object.keys(geoCache).length, 0.04); build(g); geoCache[key] = g.geometry(); } return new THREE.Mesh(geoCache[key], MAT.vc); }
const PROPS = {
  vase: { mass: 0.5, h: 0.32, mat: 'ceramic', shape: box(0.07, 0.16, 0.07), mesh: () => cached('vase', g => { g.cyl(0.06, 0.08, 0.26, 8, '#3a8ad8', T(0, 0, 0)); g.cyl(0.04, 0.06, 0.06, 8, '#3a8ad8', T(0, 0.15, 0)); g.ball(0.05, 0, '#d42636', T(0.02, 0.22, 0)); g.ball(0.04, 0, '#f4f1ea', T(-0.03, 0.24, 0.02)); }) },
  lamp: { mass: 0.9, h: 0.55, mat: 'ceramic', shape: box(0.1, 0.27, 0.1), mesh: () => cached('lamp', g => { g.cyl(0.08, 0.1, 0.3, 8, '#e8c860', T(0, -0.12, 0)); g.cyl(0.12, 0.2, 0.22, 8, '#f4ecd0', T(0, 0.15, 0)); }) },
  books: { mass: 0.6, h: 0.12, mat: 'soft', shape: box(0.15, 0.06, 0.11), mesh: () => cached('books', g => { g.box(0.3, 0.05, 0.22, '#a8323a', T(0, -0.03, 0)); g.box(0.28, 0.05, 0.2, '#2a5a8a', T(0.01, 0.02, 0, 0, 0.2)); g.box(0.26, 0.04, 0.2, '#e8c860', T(-0.01, 0.06, 0, 0, -0.15)); }) },
  mug: { mass: 0.25, h: 0.1, mat: 'ceramic', shape: box(0.045, 0.05, 0.045), mesh: () => cached('mug', g => { g.cyl(0.045, 0.04, 0.1, 8, '#f4f1ea', T(0, 0, 0)); g.torus(0.03, 0.008, 3, 6, '#f4f1ea', T(0.05, 0, 0)); g.cyl(0.04, 0.04, 0.02, 8, '#d42636', T(0, 0.01, 0)); }) },
  candle: { mass: 0.3, h: 0.3, mat: 'metal', shape: box(0.035, 0.15, 0.035), mesh: () => cached('candle', g => { g.cyl(0.05, 0.06, 0.03, 8, '#c8a040', T(0, -0.135, 0)); g.cyl(0.015, 0.02, 0.12, 6, '#c8a040', T(0, -0.07, 0)); g.cyl(0.025, 0.025, 0.14, 6, '#f4f1ea', T(0, 0.06, 0)); g.ball(0.02, 0, '#ffd040', T(0, 0.15, 0)); }) },
  globe: { mass: 0.4, h: 0.18, mat: 'glass', shape: box(0.07, 0.09, 0.07), mesh: () => cached('globe', g => { g.cyl(0.07, 0.08, 0.05, 8, '#5a3218', T(0, -0.065, 0)); g.ball(0.075, 1, '#bfe0ff', T(0, 0.03, 0)); g.cone(0.03, 0.07, 5, '#1f7a3e', T(0, 0.02, 0)); }) },
  block: { mass: 0.2, h: 0.14, mat: 'toy', shape: box(0.07, 0.07, 0.07), mesh: o => { const m = cached('block', g => g.box(0.14, 0.14, 0.14, '#ffffff', T(0, 0, 0))); m.material = new THREE.MeshLambertMaterial({ color: o.c || '#d42636' }); return m; } },
  ball: { mass: 0.3, h: 0.28, mat: 'soft', rest: 0.6, shape: () => new CANNON.Sphere(0.14), mesh: () => cached('ball', g => { g.ball(0.14, 1, '#e8403a', T(0, 0, 0)); g.torus(0.141, 0.02, 3, 12, '#f4f1ea', T(0, 0, 0, Math.PI / 2)); }) },
  marble: { mass: 0.03, h: 0.05, mat: 'marble', rest: 0.4, shape: () => new CANNON.Sphere(0.025), mesh: o => cached('marble' + (o.c || 0), g => g.ball(0.025, 1, ['#5ab0ff', '#ff5a7a', '#5aff9a', '#ffd04a'][o.c || 0], T(0, 0, 0))) },
  pot: { mass: 0.7, h: 0.16, mat: 'metal', shape: box(0.15, 0.08, 0.15), mesh: () => cached('pot', g => { g.cyl(0.15, 0.13, 0.16, 10, '#8a8a9a', T(0, 0, 0)); g.box(0.18, 0.025, 0.04, '#2a2a2a', T(0.24, 0.05, 0)); }) },
  plate: { mass: 0.3, h: 0.03, mat: 'ceramic', shape: box(0.12, 0.015, 0.12), mesh: () => cached('plate', g => g.cyl(0.13, 0.11, 0.03, 10, '#f4f1ea', T(0, 0, 0))) },
  present: { mass: 0.5, h: 0.3, mat: 'present', shape: o => new CANNON.Box(new CANNON.Vec3((o.w || 0.35) / 2, (o.w || 0.35) * 0.85 / 2, (o.w || 0.35) / 2)), mesh: o => { const m = makePresent(o.w || 0.35, o.c1, o.c2, 9); m.geometry.translate(0, -(o.w || 0.35) * 0.85 / 2, 0); const gg = new THREE.Group(); gg.add(m); return gg; } },
  toy: { mass: 0.2, h: 0.2, mat: 'toy', rest: 0.5, shape: () => new CANNON.Sphere(0.1), mesh: () => cached('toy', g => { g.ball(0.1, 1, '#ffd040', T(0, 0, 0)); g.ball(0.06, 1, '#ffd040', T(0.06, 0.08, 0)); g.cone(0.025, 0.06, 4, '#ff8a20', T(0.13, 0.08, 0, 0, 0, -Math.PI / 2)); }) },
  pan: { mass: 0.6, h: 0.1, mat: 'metal', shape: box(0.17, 0.05, 0.17), mesh: () => cached('pan', g => { g.cyl(0.17, 0.15, 0.1, 10, '#6a6a7a', T(0, 0, 0)); }) },
};

// ================================================================ the kids' traps
const TRAPS = {
  // a string with bells across a doorway: step over it on tiptoe
  bells: {
    build(H, R) {
      let x0, z0, x1, z1;
      const b = R.doorL ? R.X0 : R.doorR ? R.X0 + R.w : null;
      if (b != null) { x0 = b + (R.doorL ? 0.5 : -0.5); x1 = x0; z0 = DOOR_Z - 0.9; z1 = DOOR_Z + 0.9; }
      else { const tp = H.ctx.spots.tree; x0 = tp.x + (tp.x < R.X0 + R.w / 2 ? 1.2 : -1.2); x1 = x0; z0 = 1.6; z1 = 3.6; }
      const g = new Geo(601, 0.03); g.box(0.12, 0.3, 0.12, '#8a5a3a', T(x0, 0.15, z0)); g.box(0.12, 0.3, 0.12, '#8a5a3a', T(x1, 0.15, z1));
      const posts = g.mesh(); H.scene.add(posts);
      const len = Math.hypot(x1 - x0, z1 - z0);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, len, 4), new THREE.MeshBasicMaterial({ color: '#d42636' }));
      wire.position.set((x0 + x1) / 2, 0.22, (z0 + z1) / 2); wire.rotation.x = Math.PI / 2; wire.rotation.z = -Math.atan2(x1 - x0, z1 - z0); H.scene.add(wire);
      const bg = new Geo(602, 0); for (let i = 1; i < 4; i++) bg.ball(0.05, 0, '#f2c040', T(lerp(x0, x1, i / 4), 0.17, lerp(z0, z1, i / 4)));
      const bells = bg.mesh(); H.scene.add(bells);
      return {
        x: (x0 + x1) / 2, z: (z0 + z1) / 2, a: [x0, z0], b: [x1, z1], wire, bells, posts,
        cross(H, p0, p1, pace) {
          if (this.off || this.sprung) return;
          if (!segCross(p0.x, p0.z, p1.x, p1.z, this.a[0], this.a[1], this.b[0], this.b[1])) return;
          if (pace === 'tip') { if (H.t - (this.lastTip || -9) > 1.5) { this.lastTip = H.t; S.jingle([this.x, 0.2, this.z], 0.25, 2); H.G.ui.toast('You stepped over the bell string!', 1.5); } return; }
          this.sprung = true; S.bellsTrap([this.x, 0.2, this.z]); H.makeNoise(new THREE.Vector3(this.x, 0, this.z), 30, 'trap'); H.G.ui.toast('Jingle bells! Tiptoe over strings', 2);
          this.wire.rotation.x = 0; this.wire.position.y = 0.02; this.bells.position.y = -0.14;
        },
        disarm(H) { this.off = true; H.scene.remove(this.wire, this.bells); S.sparkle([this.x, 0.3, this.z], 0.6); },
      };
    },
  },
  // flour on the floor: it shows your footprints, and makes Santa sneeze unless he tiptoes
  flour: {
    build(H, R) {
      const tp = H.ctx.spots.tree, e = H.ctx.spots.entry;
      let x, z;
      if (tp.x >= R.X0 && tp.x <= R.X0 + R.w) { x = lerp(e.x, tp.x, 0.55); z = lerp(e.z, tp.z, 0.55) + 0.7; }
      else { const b = R.doorL ? R.X0 + 1.2 : R.X0 + R.w - 1.2; x = b; z = DOOR_Z; }
      const w = 1.5, d = 1.1;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: flourTexture(), transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.015, z); H.scene.add(m);
      return {
        x, z, m, inside: false,
        cross(H, p0, p1, pace) {
          if (this.off) return;
          const inside = Math.abs(p1.x - this.x) < w / 2 && Math.abs(p1.z - this.z) < d / 2;
          if (inside && !this.inside) {
            H.santa.flourSteps = 9;
            for (let i = 0; i < 16; i++) H.puffs.emit(p1.x, 0.1, p1.z, (rand() - 0.5) * 1.5, rand() * 1.2, (rand() - 0.5) * 1.5, 0.25, 1.2, '#f4f4f8', 0.4, 0.3);
            if (pace !== 'tip' && H.t - (this.last || -9) > 4) { this.last = H.t; setTimeout(() => { if (!H.active) return; S.sneeze([H.santa.pos.x, 1.5, H.santa.pos.z]); setTimeout(() => H.active && H.makeNoise(H.santa.pos, 34, 'trap'), 950); H.santa.stuck = 1.4; H.G.ui.toast('Ah... ah... CHOO! Flour! Tiptoe through it', 2.4); }, 300); }
            else if (pace === 'tip') H.G.ui.toast('Floury footprints... but no sneeze!', 1.6);
          }
          this.inside = inside;
        },
        disarm(H) { this.off = true; H.scene.remove(this.m); S.sparkle([this.x, 0.3, this.z], 0.6); },
      };
    },
  },
  // a box on a stick with a cookie under it. The real cookies are on a plate!
  box: {
    build(H, R) {
      const p = H.freeSpot(R, 0.7, [[0.25, 0.62], [0.75, 0.62], [0.5, 0.8], [0.3, 0.8]]);
      const g = new Geo(603, 0.04); g.box(0.75, 0.6, 0.06, '#c89a5a', T(0, 0.3, -0.35)); g.box(0.75, 0.6, 0.06, '#c89a5a', T(0, 0.3, 0.35)); g.box(0.06, 0.6, 0.75, '#c89a5a', T(-0.35, 0.3, 0)); g.box(0.06, 0.6, 0.75, '#c89a5a', T(0.35, 0.3, 0)); g.box(0.75, 0.06, 0.75, '#b8884a', T(0, 0.6, 0));
      const bx = g.mesh(); const pivot = new THREE.Group(); pivot.position.set(p.x, 0, p.z - 0.37); bx.position.set(0, 0, 0.37); pivot.add(bx); pivot.rotation.x = -0.55; H.scene.add(pivot);
      const sg = new Geo(604, 0); sg.cyl(0.015, 0.015, 0.45, 4, '#8a5a3a', T(0, 0.22, 0.1, 0.15)); const stick = sg.mesh(); stick.position.set(p.x, 0, p.z + 0.15); H.scene.add(stick);
      const cg = new Geo(605, 0.04); cg.cyl(0.07, 0.07, 0.025, 9, '#d8a050', T(0, 0.015, 0)); cg.ball(0.014, 0, '#4a2a12', T(0.02, 0.03, 0.01)); const ck = cg.mesh(); ck.position.set(p.x, 0, p.z + 0.05); H.scene.add(ck);
      return {
        x: p.x, z: p.z, bait: new THREE.Vector3(p.x, 0, p.z + 0.05), pivot, stick, ck,
        cross(H, p0, p1, pace) { if (!this.sprung && !this.off && Math.hypot(p1.x - this.x, p1.z - (this.z + 0.15)) < 0.4) this.spring(H); },
        spring(H) {
          if (this.sprung || this.off) return; this.sprung = true;
          const s = H.santa; s.pos.x = this.x; s.pos.z = this.z; s.path = null; s.act = null;
          this.stick.rotation.z = 1.4; this.stick.position.y = 0.02;
          this.fallT = 0; this.trapped = true;
          S.thump([this.x, 0.3, this.z], 1.2); H.makeNoise(new THREE.Vector3(this.x, 0, this.z), 18, 'trap');
          s.stuck = 2.4; H.G.ui.toast('A box trap! The real cookies are on a plate', 2.6);
        },
        update(H, dt) {
          if (!this.sprung) return;
          this.fallT += dt;
          if (this.trapped) { this.pivot.rotation.x = damp(this.pivot.rotation.x, 0, 20, dt); this.pivot.position.y = 0; H.santa.obj.visible = this.fallT > 2.4; if (this.fallT < 2.4) this.pivot.rotation.z = Math.sin(this.fallT * 30) * 0.03; else { this.trapped = false; H.santa.obj.visible = true; S.thump([this.x, 0.3, this.z], 0.5); } }
          else { this.pivot.position.x = damp(this.pivot.position.x, this.x + 1.0, 4, dt); this.pivot.rotation.z = damp(this.pivot.rotation.z, 1.5, 4, dt); this.ck.visible = false; }
        },
        disarm(H) { if (this.sprung) return; this.off = true; H.scene.remove(this.pivot, this.stick, this.ck); S.sparkle([this.x, 0.3, this.z], 0.6); },
      };
    },
  },
  // a motion camera with a red sensor beam: it snaps a picture of Santa
  camera: {
    build(H, R) {
      const tp = H.ctx.spots.tree, inRoom = tp.x >= R.X0 && tp.x <= R.X0 + R.w;
      const left = inRoom ? tp.x > R.X0 + R.w / 2 : R.doorR;
      const x = left ? R.X0 + 0.55 : R.X0 + R.w - 0.55, z = 2.2;
      const aim = inRoom ? Math.atan2(tp.x - x, (tp.z + 1.4) - z) : (left ? Math.PI / 2 : -Math.PI / 2);
      const g = new Geo(606, 0.03); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; g.cyl(0.015, 0.015, 0.9, 4, '#2a2a30', T(Math.sin(a) * 0.12, 0.42, Math.cos(a) * 0.12, Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25)); }
      const tripod = g.mesh(); tripod.position.set(x, 0, z); H.scene.add(tripod);
      const cg = new Geo(607, 0.03); cg.box(0.22, 0.15, 0.12, '#e84a8a', T(0, 0, 0)); cg.cyl(0.05, 0.05, 0.06, 8, '#222', T(0, 0, 0.08, Math.PI / 2)); cg.box(0.05, 0.03, 0.03, '#fff', T(0.06, 0.09, 0));
      const cam = cg.mesh(); cam.position.set(x, 0.92, z); cam.rotation.y = aim; H.scene.add(cam);
      const beamGeo = new THREE.CircleGeometry(4.2, 20, -0.45, 0.9); beamGeo.rotateX(-Math.PI / 2);
      const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.12, 0.18), transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.set(x, 0.025, z); H.scene.add(beam);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.2, 0.2) })); led.position.set(0.08, 0.05, 0.06); cam.add(led);
      return {
        x, z, cam, beam, led, aim, base: aim, cool: 0,
        update(H, dt) {
          if (this.off) return;
          this.aim = this.base + Math.sin(H.t * 0.5) * 0.35; this.cam.rotation.y = this.aim; this.beam.rotation.set(0, this.aim - Math.PI / 2, 0);
          this.led.material.color.setRGB(Math.sin(H.t * 6) > 0 ? 3 : 0.5, 0.2, 0.2);
          if (this.cool > 0) { this.cool -= dt; return; }
          const s = H.santa; if (s.hidden || H.ended || H.seq) return;
          const dx = s.pos.x - this.x, dz = s.pos.z - this.z, d = Math.hypot(dx, dz); if (d > 4.2) return;
          const ang = Math.abs(angDiff(this.aim, Math.atan2(dx, dz)));
          if (ang < 0.45 && s.pace !== 'idle') this.snap(H);
        },
        snap(H) {
          this.cool = 6; S.flash([this.x, 0.9, this.z]); H.camFlash.position.set(this.x, 1.2, this.z); H.camFlash.intensity = 90;
          H.makeNoise(new THREE.Vector3(this.x, 0, this.z), 24, 'trap'); H.G.ui.toast('Click! Caught on the kids\' camera!', 2.2);
          if (!H.photoCanvas) H.photoCanvas = takePhoto(H, new THREE.Vector3(this.x, 0.95, this.z));
        },
        disarm(H) { this.off = true; H.scene.remove(this.beam); this.led.visible = false; S.sparkle([this.x, 1, this.z], 0.6); },
      };
    },
  },
  // marbles spilled on the floor: every one that rolls makes a click
  marbles: {
    build(H, R) {
      const p = H.freeSpot(R, 0.8, [[0.5, 0.62], [0.35, 0.62], [0.65, 0.62], [0.5, 0.45]]);
      const list = [];
      for (let i = 0; i < 14; i++) { const d = H.prop('marble', p.x + (rand() - 0.5) * 1.1, 0, p.z + (rand() - 0.5) * 0.9, { c: i % 4 }); list.push(d); }
      return {
        x: p.x, z: p.z, list,
        cross(H, p0, p1, pace) {
          if (this.off) return;
          for (const d of this.list) { const b = d.body; if (Math.hypot(b.position.x - p1.x, b.position.z - p1.z) < 0.45) { b.wakeUp(); const k = pace === 'tip' ? 0.004 : pace === 'walk' ? 0.03 : 0.06; b.applyImpulse(new CANNON.Vec3((p1.x - p0.x) * 40 * k + (rand() - 0.5) * k, 0, (p1.z - p0.z) * 40 * k + (rand() - 0.5) * k), b.position); } }
        },
        disarm(H) { this.off = true; this.list.forEach(d => { d.gone = true; H.world.removeBody(d.body); H.scene.remove(d.mesh); }); S.sparkle([this.x, 0.3, this.z], 0.6); },
      };
    },
  },
  // a wobbly tower of pots by the doorway
  pots: {
    build(H, R) {
      const b = R.doorR ? R.X0 + R.w - 0.75 : R.doorL ? R.X0 + 0.75 : R.X0 + R.w / 2;
      const z = R.doorR || R.doorL ? DOOR_Z - 1.15 : D - 1.4;
      const list = [];
      for (let i = 0; i < 4; i++) { const d = H.prop(i % 2 ? 'pan' : 'pot', b + (rand() - 0.5) * 0.04, i * 0.165, z, { ry: rand() }); list.push(d); }
      H.ctx.obsL.push({ x0: b - 0.18, x1: b + 0.18, z0: z - 0.18, z1: z + 0.18, h: 0.1, kind: 'pots' });
      return {
        x: b, z, list,
        disarm(H) { this.off = true; this.list.forEach(d => { d.gone = true; H.world.removeBody(d.body); H.scene.remove(d.mesh); }); S.sparkle([this.x, 0.3, this.z], 0.6); },
      };
    },
  },
};
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
function segCross(ax, az, bx, bz, cx, cz, dx, dz) {
  const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (Math.abs(d) < 1e-9) return false;
  const u = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d, v = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1;
}
function surfPoint(s, fx, fz) { return new THREE.Vector3(lerp(s.x0, s.x1, fx), s.y, lerp(s.z0, s.z1, fz)); }
// the trap camera's picture, taken from where it stands
function takePhoto(H, from) {
  const r = H.G.gfx.renderer, w = 256, h = 180;
  const rt = new THREE.WebGLRenderTarget(w, h);
  const cam = new THREE.PerspectiveCamera(50, w / h, 0.1, 40); cam.position.copy(from); cam.lookAt(H.santa.pos.x, 1.0, H.santa.pos.z);
  const tm = r.toneMapping; r.setRenderTarget(rt); r.render(H.scene, cam); r.setRenderTarget(null); r.toneMapping = tm;
  const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px); rt.dispose();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const img = x.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let i = 0; i < w * 4; i++) { let v = px[(h - 1 - y) * w * 4 + i]; if (i % 4 !== 3) v = Math.min(255, Math.pow(v / 255, 1 / 2.2) * 255 * 1.4 + 30); img.data[y * w * 4 + i] = v; }
  x.putImageData(img, 0, 0);
  x.fillStyle = 'rgba(255,240,200,0.25)'; x.fillRect(0, 0, w, h);
  x.font = 'bold 16px monospace'; x.fillStyle = '#ff7a30'; x.fillText('12 25  2:14 AM', 10, h - 10);
  return c;
}
// ---- painted textures
const texCache = {};
function iconTexture(name) {
  if (texCache['i' + name]) return texCache['i' + name];
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = 'rgba(255,248,230,0.95)'; x.beginPath(); x.arc(64, 58, 48, 0, 7); x.fill();
  x.beginPath(); x.moveTo(50, 100); x.lineTo(78, 100); x.lineTo(64, 120); x.fill();
  x.strokeStyle = '#c8901a'; x.lineWidth = 6; x.beginPath(); x.arc(64, 58, 48, 0, 7); x.stroke();
  const draw = {
    gift: () => { x.fillStyle = '#2f9a4e'; x.fillRect(36, 48, 56, 40); x.fillStyle = '#d42636'; x.fillRect(60, 48, 9, 40); x.fillRect(32, 40, 64, 12); x.beginPath(); x.ellipse(54, 36, 10, 7, 0.5, 0, 7); x.ellipse(74, 36, 10, 7, -0.5, 0, 7); x.fill(); },
    cookie: () => { x.fillStyle = '#d8a050'; x.beginPath(); x.arc(64, 58, 28, 0, 7); x.fill(); x.fillStyle = '#5a3218'; [[54, 50], [72, 52], [62, 68], [76, 66], [50, 64]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); }); },
    milk: () => { x.fillStyle = '#b8c8e8'; x.beginPath(); x.moveTo(48, 28); x.lineTo(80, 28); x.lineTo(76, 90); x.lineTo(52, 90); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(50, 46); x.lineTo(78, 46); x.lineTo(76, 88); x.lineTo(52, 88); x.fill(); },
    carrot: () => { x.fillStyle = '#ff8a20'; x.beginPath(); x.moveTo(40, 86); x.lineTo(78, 46); x.lineTo(88, 56); x.fill(); x.fillStyle = '#2f9a4e'; x.beginPath(); x.moveTo(80, 48); x.lineTo(96, 26); x.lineTo(86, 54); x.fill(); x.beginPath(); x.moveTo(82, 50); x.lineTo(76, 24); x.lineTo(90, 46); x.fill(); },
    window: () => { x.fillStyle = '#bcd4ff'; x.fillRect(38, 26, 52, 62); x.strokeStyle = '#c8901a'; x.lineWidth = 7; x.strokeRect(38, 26, 52, 62); x.beginPath(); x.moveTo(64, 26); x.lineTo(64, 88); x.moveTo(38, 57); x.lineTo(90, 57); x.stroke(); x.fillStyle = '#ffd84a'; x.beginPath(); x.arc(78, 40, 5, 0, 7); x.fill(); },
    deer: () => { x.strokeStyle = '#7a4a2a'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(52, 48); x.lineTo(40, 24); x.moveTo(45, 34); x.lineTo(32, 30); x.moveTo(76, 48); x.lineTo(88, 24); x.moveTo(83, 34); x.lineTo(96, 30); x.stroke(); x.fillStyle = '#b07a4a'; x.beginPath(); x.ellipse(64, 66, 18, 24, 0, 0, 7); x.fill(); x.fillStyle = '#ff3040'; x.beginPath(); x.arc(64, 86, 8, 0, 7); x.fill(); x.fillStyle = '#2a1a10'; x.beginPath(); x.arc(57, 60, 3, 0, 7); x.arc(71, 60, 3, 0, 7); x.fill(); },
    key: () => { x.strokeStyle = '#c8901a'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.arc(50, 44, 16, 0, 7); x.stroke(); x.beginPath(); x.moveTo(62, 56); x.lineTo(92, 86); x.moveTo(82, 76); x.lineTo(74, 84); x.moveTo(90, 84); x.lineTo(84, 90); x.stroke(); x.fillStyle = '#d42636'; x.beginPath(); x.arc(50, 44, 6, 0, 7); x.fill(); },
    up: () => { x.fillStyle = '#d42636'; x.beginPath(); x.moveTo(64, 24); x.lineTo(92, 58); x.lineTo(74, 58); x.lineTo(74, 90); x.lineTo(54, 90); x.lineTo(54, 58); x.lineTo(36, 58); x.fill(); },
  };
  (draw[name] || draw.gift)();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache['i' + name] = t; return t;
}
function signTexture(name) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#f4d070'; x.beginPath(); x.roundRect(6, 6, 244, 84, 18); x.fill(); x.strokeStyle = '#a8701a'; x.lineWidth = 6; x.stroke();
  x.fillStyle = '#7a2a1a'; x.font = 'bold 44px Patrick Hand, Comic Sans MS, cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 128, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flourTexture() {
  if (texCache.flour) return texCache.flour;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 400; i++) { const r = 1 + Math.random() * 7, a = Math.random() * 6.28, d = Math.random() * 55; x.fillStyle = `rgba(250,250,255,${0.25 + Math.random() * 0.5})`; x.beginPath(); x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d * 0.8, r, 0, 7); x.fill(); }
  texCache.flour = new THREE.CanvasTexture(c); return texCache.flour;
}
function nightTexture(seed, buns) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); const r = rng(seed + 99);
  const sky = x.createLinearGradient(0, 0, 0, 340); sky.addColorStop(0, '#0a0e34'); sky.addColorStop(1, '#3a2e7a'); x.fillStyle = sky; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; x.fillRect(r() * 1024, r() * 280, 2, 2); }
  x.fillStyle = 'rgba(240,240,255,0.9)'; x.beginPath(); x.arc(820, 90, 34, 0, 7); x.fill();
  const halo = x.createRadialGradient(820, 90, 30, 820, 90, 140); halo.addColorStop(0, 'rgba(160,170,255,0.35)'); halo.addColorStop(1, 'rgba(160,170,255,0)'); x.fillStyle = halo; x.fillRect(600, 0, 424, 280);
  // far houses with warm windows
  for (let i = 0; i < 9; i++) {
    const hx = i * 120 + r() * 50, hw = 70 + r() * 40, hh = 60 + r() * 40, hy = 330 - hh;
    if (buns) { x.fillStyle = '#1a2a2a'; x.beginPath(); x.moveTo(hx, 340); x.lineTo(hx + hw / 2, 180 + r() * 60); x.lineTo(hx + hw, 340); x.fill(); continue; }
    x.fillStyle = '#1e1c3e'; x.fillRect(hx, hy, hw, hh); x.beginPath(); x.moveTo(hx - 8, hy); x.lineTo(hx + hw / 2, hy - 40); x.lineTo(hx + hw + 8, hy); x.fill();
    x.fillStyle = '#dfe6ff'; x.beginPath(); x.moveTo(hx - 8, hy); x.lineTo(hx + hw / 2, hy - 40); x.lineTo(hx + hw + 8, hy); x.lineTo(hx + hw / 2, hy - 30); x.fill();
    for (let k = 0; k < 2; k++) if (r() < 0.75) { x.fillStyle = '#ffb04a'; x.fillRect(hx + 12 + k * (hw - 36), hy + 18, 14, 18); }
  }
  // snowy yard and a few pines
  x.fillStyle = '#b8c4f0'; x.beginPath(); x.moveTo(0, 340); for (let i = 0; i <= 16; i++) x.lineTo(i * 64, 336 + Math.sin(i * 1.3) * 8); x.lineTo(1024, 512); x.lineTo(0, 512); x.fill();
  for (let i = 0; i < 7; i++) { const px = r() * 1024, ph = 90 + r() * 60; x.fillStyle = '#1a3a3a'; x.beginPath(); x.moveTo(px, 350 - ph); x.lineTo(px - 30, 360); x.lineTo(px + 30, 360); x.fill(); x.fillStyle = '#e8eeff'; x.beginPath(); x.moveTo(px, 350 - ph); x.lineTo(px - 10, 350 - ph * 0.7); x.lineTo(px + 10, 350 - ph * 0.7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
