// Space Race: the workshop. Your car floats in the middle of the bay, never
// quite still; the other two hang further back. Here you choose a car, bolt on
// better parts and put right whatever the last race did to it, by hand or by
// paying the workshop robot to do it.
import { THREE, V, Poly, Lines, Lights, U, MAT } from './gfx.js';
import { makeCar, spinWheels, SPECS } from './cars.js';
import { GLOWS } from './names.js';
import { clamp, damp, rng, rnd, TAU, lerp, smooth } from './util.js';
import { save } from './save.js';
import { S } from './audio.js';
import { writeOn } from './font.js';
const PI = Math.PI, ST = '#7f93a4', LO = '#4c5a68', OR = '#ff9a3c';
export class Hangar {
  constructor(gfx) {
    this.gfx = gfx; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 1, 0.3, 400); this.lines = new Lines(this.scene, 900); this.L = new Lights(); this.t = 0; this.yaw = 0.7; this.yv = 0; this.pitch = 0.2; this.dist = 11; this.sparks = []; this.bounce = 0; this.look = V(0, 0.7, 0); this.want = V(0, 0.7, 0); this.zoom = 1; this.room(); this.gems = [];
  }
  room() {
    const p = new Poly(), r = rng(12); p.fillK = 0.09;
    for (let x = -28; x <= 28; x += 4) p.wire([x, -2.2, -26], [x, -2.2, 22], x % 8 ? LO : ST, x % 8 ? 0.5 : 0.8); for (let z = -26; z <= 22; z += 4) p.wire([-28, -2.2, z], [28, -2.2, z], z % 8 ? LO : ST, z % 8 ? 0.5 : 0.8);
    p.face([[-28, -2.25, -26], [28, -2.25, -26], [28, -2.25, 22], [-28, -2.25, 22]], ST, { line: false, k: 0.04 });
    // the turntable
    p.at(0, -2.1, 0).cyl(5.4, 5.2, 0.24, 16, ST); p.path(Array.from({ length: 24 }, (_, i) => [Math.cos(i / 24 * TAU) * 4.4, 0.14, Math.sin(i / 24 * TAU) * 4.4]), OR, 1.5, true); p.home();
    // the back wall with the bay door standing open on space, ribs overhead
    const Z = -26; for (const s of [-1, 1]) { p.at(s * 20, 5, Z).box(16, 15, 0.6, ST).home(); p.at(s * 11.6, 5, Z + 0.4).box(1.2, 15, 1, ST, { k: 0.16 }).home(); } p.at(0, 13.2, Z).box(56, 2, 0.8, ST).home(); for (let i = 0; i < 6; i++) p.face([[-11 + i * 4, 12.4, Z + 0.9], [-9 + i * 4, 12.4, Z + 0.9], [-10 + i * 4, 11.6, Z + 0.9], [-12 + i * 4, 11.6, Z + 0.9]], OR, { k: 0.4, w: 0.6 });
    writeOn(p, 'BAY 7', V(-20, 9.4, Z + 0.5), V(1, 0, 0), V(0, 1, 0), 2, OR, 1.6);
    for (let z = -20; z <= 16; z += 9) { p.path([[-26, -2.2, z], [-26, 9, z], [-18, 14, z], [18, 14, z], [26, 9, z], [26, -2.2, z]], ST, 1); p.path([[-25, -2.2, z], [-25, 8.6, z], [-17.6, 13, z], [17.6, 13, z], [25, 8.6, z], [25, -2.2, z]], LO, 0.6); }
    // strip lights
    for (const x of [-7, 7]) for (let z = -16; z <= 8; z += 12) { p.at(x, 11, z).box(0.5, 0.2, 7, '#ffffff', { k: 0.9 }).home(); p.wire([x, 11.1, z - 3], [x, 13, z - 3], LO, 0.7); p.wire([x, 11.1, z + 3], [x, 13, z + 3], LO, 0.7); }
    // shelves, a stack of hover tires, drums of oil, a tool board
    for (let k = 0; k < 3; k++) p.at(-22, -0.4 + k * 2.6, -6).box(3, 0.14, 12, ST).home(); for (let i = 0; i < 9; i++) p.at(-22 + r() * 0.6, 0.35 + Math.floor(i / 3) * 2.6, -10 + (i % 3) * 4 + r()).box(1 + r() * 1.4, 1.2, 1.2 + r(), LO, { k: 0.14 }).home();
    for (let i = 0; i < 4; i++) p.at(-15 + (i % 2) * 0.1, -1.95 + i * 0.5, -14).cyl(1.1, 1.1, 0.42, 12, ST).home(); for (let i = 0; i < 3; i++) p.at(-12 + (i - 1) * -2.3, -1.9 + 0, -16.6).cyl(1.1, 1.1, 0.42, 12, ST).home();
    for (const [x, z] of [[17, -14], [19.4, -13], [18, -11.2]]) { p.at(x, -1, z).cyl(0.95, 0.95, 2.4, 10, ST).home(); for (const y of [-0.5, 0.4]) p.path(Array.from({ length: 10 }, (_, i) => [x + Math.cos(i / 10 * TAU), y - 1, z + Math.sin(i / 10 * TAU)]), OR, 0.9, true); }
    p.at(22, 4, -4, 0, -PI / 2).box(10, 6, 0.3, ST).home(); for (let i = 0; i < 9; i++) { const z = -8.2 + i * 1.05, y = 5.6 - (i % 3) * 0.5, h = 1.4 + r() * 1.6; p.wire([21.8, y, z], [21.8, y - h, z], '#c8d4dc', 1.5); const q = [[0.3, 0], [0.3, 0.5], [-0.3, 0.5], [-0.3, 0]]; p.path(q.map(([a, b]) => [21.8, y + b, z + a]), '#c8d4dc', 1.2, i % 2 === 0); }
    // the lift arms at the turntable's edge
    for (const s of [-1, 1]) { p.at(s * 7.6, 1.4, -2.4).box(0.8, 7.2, 0.9, ST, { k: 0.12 }).home(); p.wire([s * 7.6, 4.6, -2.4], [s * 5.2, 4.9, -1], ST, 1.6); p.wire([s * 5.2, 4.9, -1], [s * 4.4, 3.7, -0.4], ST, 1.3); p.at(s * 4.4, 3.5, -0.4).box(0.4, 0.5, 0.4, OR, { k: 0.5 }).home(); }
    const m = p.mesh(); this.scene.add(m);
    // stars through the door
    const sp = new Poly(); for (let i = 0; i < 170; i++) { const x = rnd(-110, 110), y = rnd(-40, 70), k = 0.1 + Math.random() * 0.3; sp.wire([x, y, -180], [x + k, y, -180], '#ffffff', 1); } this.scene.add(sp.mesh({ lineMat: MAT.newLine({ far: true, near: 300 }) }));
    const pl = new Poly(); pl.fillK = 0.2; const q = (a, b) => V(Math.cos(a) * Math.cos(b) * 46, Math.sin(a) * 46, Math.cos(a) * Math.sin(b) * 46); for (let i = 0; i < 12; i++) for (let j = 0; j < 24; j++) { const a0 = -PI / 2 + i / 12 * PI, a1 = a0 + PI / 12, b0 = j / 24 * TAU, b1 = b0 + TAU / 24, f = [q(a0, b0), q(a0, b1), q(a1, b1), q(a1, b0)].filter((v, n, A) => A.findIndex(z => z.distanceTo(v) < 0.1) === n); pl.out(f, V(), '#93a6b4', { k: 0.1 + 0.06 * Math.random() }); } this.planet = pl.mesh({ fillMat: MAT.newFill({ far: true, amb: 0.25 }), lineMat: MAT.newLine({ far: true, near: 150 }) }); this.planet.position.set(22, 16, -170); this.scene.add(this.planet);
    // the robot who does the work
    const b = new Poly(); b.fillK = 0.2; b.ball(0.62, 1, '#dfe8f0', { flat: 0.85 }); b.at(0, 0.1, 0.5).box(0.66, 0.24, 0.2, OR, { k: 0.8 }).home(); b.wire([0, 0.5, 0], [0, 1.0, 0], ST, 1); b.at(0, 1.05, 0).ball(0.1, 0, OR, { k: 1 }).home(); for (const s of [-1, 1]) b.path([[0.55 * s, -0.1, 0], [0.95 * s, -0.5, 0.3], [0.8 * s, -0.7, 0.8]], '#dfe8f0', 1.4); b.path([[0.8, -0.7, 0.8], [0.7, -0.5, 1.1], [0.95, -0.5, 1.15]], '#ffffff', 1.6); this.bot = b.mesh(); this.scene.add(this.bot); this.botAt = V(5, 2, 2); this.botTo = this.botAt.clone();
    const g = new Poly(); g.fillK = 0.5; const rr = Array.from({ length: 5 }, (_, i) => V(Math.cos(i / 5 * TAU) * 0.3, 0, Math.sin(i / 5 * TAU) * 0.3)); for (let i = 0; i < 5; i++) { g.out([rr[i], rr[(i + 1) % 5], V(0, 0.5, 0)], V(), '#b06cff'); g.out([rr[i], rr[(i + 1) % 5], V(0, -0.5, 0)], V(), '#b06cff'); } this.gem = g;
  }
  // the pile of purple rocks grows with what you've saved
  pile() { const n = clamp(Math.round(save.bank / 130), save.bank > 0 ? 3 : 0, 46); if (this.pn === n) return; this.pn = n; if (this.gemG) this.gemG.removeFromParent(); this.gemG = new THREE.Group(); const r = rng(5); const one = this.gem.build(); for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (0.6 + n * 0.035), g = new THREE.Group(); g.add(new THREE.Mesh(one.fill, MAT.fill), new THREE.Mesh(one.line, MAT.line)); g.position.set(10.5 + Math.cos(a) * d, -1.9 + Math.max(0, (1.9 - d)) * 0.5 * r() * Math.min(1, n / 20), -7 + Math.sin(a) * d); g.rotation.set(r() * 3, r() * 6, r() * 3); this.gemG.add(g); } this.scene.add(this.gemG); }
  build(peek) { // peek: a part to show before buying it
    for (const k of ['car', 'b1', 'b2']) if (this[k]) { this[k].removeFromParent(); this[k] = null; }
    const mk = (id, lv) => makeCar(id, { lv: lv || save.cars[id].lv, glow: GLOWS[save.cars[id].glow][1], wear: save.cars[id].wear }); this.car = mk(save.car, peek); this.scene.add(this.car); this.id = save.car;
    Object.keys(SPECS).filter(k => k !== save.car).forEach((k, i) => { const c = this['b' + (i + 1)] = mk(k); c.home = V(i ? 9.5 : -9.5, 0.2, -13.5); c.rotation.y = i ? -0.6 : 0.6; this.scene.add(c); }); this.pile();
  }
  enter() { U.uSun.value.set(0.3, 0.9, 0.4).normalize(); U.uFar.value = 1e5; U.uDim.value = 1; this.build(); this.job = null; this.focus(null); this.yaw = 0.75; }
  leave() { U.uFar.value = 1100; }
  // turn the car so the part being worked on faces you
  focus(k) { const S0 = SPECS[this.id || save.car], F = { tire: [-1, -0.2, S0.L * 0.3, 2.2, 0.0, 0.62], dents: [-1.1, 0.45, 0, 1.5, 0.12, 0.72], oil: [0, 0.9, S0.L * 0.3, 0.5, 0.36, 0.66], plugs: [0, 0.9, S0.L * 0.3, -0.5, 0.36, 0.66], glass: [0, 1.1, 0.6, 0.15, 0.3, 0.66], engine: [0, 0.9, 1.2, 0.5, 0.34, 0.78], thrust: [0, 0.5, -2, PI - 0.5, 0.2, 0.84], tires: [0, 0, 0, 0.9, 0.02, 0.9], blast: [1, 0.4, 0.8, -0.9, 0.14, 0.8], rack: [0, 1.4, -0.4, 0.8, 0.5, 0.8], bumper: [0, 0.3, 2.2, 0.35, 0.12, 0.84] }[k]; this.fk = k; if (!F) { this.want.set(0, 0.7, 0); this.zoom = 1; this.aimYaw = null; this.aimPitch = 0.2; return; } this.want.set(0, F[1] * 0.7 + 0.2, 0); this.aimYaw = F[3]; this.aimPitch = F[4]; this.zoom = F[5]; this.spot = V(F[0], F[1], F[2]); }
  drag(dx) { this.yv = clamp(this.yv + dx * 0.0016, -0.2, 0.2); this.aimYaw = null; }
  hit(col = '#ffe0a0', n = 16) { if (!this.spot) return; const p = this.spot.clone().applyMatrix4(this.car.matrixWorld); for (let i = 0; i < n; i++) this.sparks.push({ p: p.clone(), v: V(rnd(-5, 5), rnd(-1, 7), rnd(-5, 5)), t: 0, life: rnd(0.3, 0.8), c: new THREE.Color(col) }); this.bounce = 1; this.glow = { p, t: 0.2 }; }
  frame(dt) {
    const t = this.t += dt, c = this.car, asp = this.gfx.w / this.gfx.h, wide = asp > 1.1; this.bounce *= Math.exp(-5 * dt);
    if (this.aimYaw != null) { let d = (this.aimYaw - this.yaw) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; this.yaw += d * (1 - Math.exp(-4 * dt)); this.yv = 0; } else { this.yaw += this.yv + (this.fk ? 0 : dt * 0.1); this.yv *= Math.exp(-4 * dt); } this.pitch = damp(this.pitch, this.aimPitch ?? 0.2, 4, dt); this.look.lerp(this.want, 1 - Math.exp(-4 * dt)); this.zz = damp(this.zz || 1, this.zoom, 4, dt);
    // alive: it breathes, drifts and leans, and dips when it's worked on
    const A = (g, k, am) => { g.position.y += Math.sin(t * 1.15 + k) * 0.16 * am + Math.sin(t * 2.7 + k * 2) * 0.03; g.rotation.x = Math.sin(t * 0.8 + k) * 0.022 * am; g.rotation.z = Math.sin(t * 0.95 + k * 3) * 0.032 * am; }; c.position.set(Math.sin(t * 0.5) * 0.08, 0.1 - this.bounce * 0.14 * Math.cos(this.bounce * 14), Math.cos(t * 0.43) * 0.08); A(c, 0, 1); c.rotation.z += Math.sin(this.bounce * 20) * 0.03 * this.bounce; spinWheels(c, t * 0.5, 0, 0); c.updateMatrixWorld();
    [this.b1, this.b2].forEach((b, i) => { b.position.copy(b.home); A(b, 2 + i * 1.7, 1.2); spinWheels(b, t * 0.5, 0, 0); b.updateMatrixWorld(); });
    const L = this.lines; L.begin(); this.L.begin();
    for (const b of [c, this.b1, this.b2]) { const gl = b.A.glow; for (const j of b.A.jets) { const p = j.p.clone().applyMatrix4(b.matrixWorld), q = j.p.clone().setZ(j.p.z - 0.25 - 0.14 * Math.sin(t * 20) * Math.random()).applyMatrix4(b.matrixWorld); L.vv(p, q, gl, 0.6, -j.r * 1.1); } for (const w of b.A.wheels) { if (w.flat) continue; const p = V(0, -0.18, 0).applyMatrix4(w.matrixWorld), k = (t * 1.1 + w.position.x) % 1, r = 0.5 * (1 - k * 0.3); let pr = null; for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU, q = V(p.x + Math.cos(a) * r, p.y - k * 0.8, p.z + Math.sin(a) * r); if (pr) L.vv(pr, q, gl, 0.4 * (1 - k), 1); pr = q; } } this.L.add(b.position.x, b.position.y - 1.4, b.position.z, 3.4, gl, 0.9); }
    // smoke from a tired engine, drips of oil
    const wr = save.cars[save.car].wear; if (wr.plugs > 0.5 || wr.oil > 0.5) { const h = V(0, 0.9, SPECS[save.car].L * 0.3).applyMatrix4(c.matrixWorld); if (wr.plugs > 0.5) for (let i = 0; i < 4; i++) { const k = (t * 0.5 + i / 4) % 1, x = Math.sin(t * 2 + i * 2) * 0.3 * k; L.seg(h.x + x, h.y + k * 2, h.z, h.x + x + 0.25 * k, h.y + k * 2 + 0.3, h.z, 0.3 * (1 - k), 0.32 * (1 - k), 0.36 * (1 - k), 2); } if (wr.oil > 0.5) { const k = (t * 0.9) % 1; L.seg(h.x, -0.2 - k * k * 1.8, h.z, h.x, -0.35 - k * k * 1.8, h.z, 0.7, 0.45, 0.2, 2.2); } }
    for (const s of this.sparks) { s.t += dt; s.v.y -= 12 * dt; s.p.addScaledVector(s.v, dt); const q = s.p.clone().addScaledVector(s.v, -0.03); L.vv(s.p, q, s.c, 1 - s.t / s.life, 1.5); } this.sparks = this.sparks.filter(s => s.t < s.life); if (this.glow) { this.glow.t -= dt; if (this.glow.t <= 0) this.glow = null; else this.L.add(this.glow.p.x, this.glow.p.y, this.glow.p.z + 0.5, 5, new THREE.Color('#ffd090'), this.glow.t * 9); }
    // the robot drifts to whatever needs doing, and now and then welds something at the back
    if (this.fk && this.spot) this.botTo.copy(this.spot).applyMatrix4(c.matrixWorld).multiplyScalar(1.5).add(V(0, 1.1, 0)); else this.botTo.set(Math.cos(t * 0.23) * 6.4, 2.1 + Math.sin(t * 0.7) * 0.5, Math.sin(t * 0.23) * 6.4 - 1); this.botAt.lerp(this.botTo, 1 - Math.exp(-1.8 * dt)); this.bot.position.copy(this.botAt); this.bot.position.y += Math.sin(t * 2.3) * 0.12; this.bot.lookAt(c.position.x, c.position.y + 0.5, c.position.z); if (Math.sin(t * 0.7) > 0.72 && Math.random() < 0.5) { const p = V(9, 0.6, -12); this.sparks.push({ p, v: V(rnd(-3, 3), rnd(0, 5), rnd(0, 4)), t: 0, life: 0.5, c: new THREE.Color('#bfe0ff') }); this.L.add(p.x, p.y, p.z, 5, new THREE.Color('#bfe0ff'), 1.4); }
    this.planet.rotation.y = t * 0.02; this.L.add(0, 7, 2, 9, new THREE.Color('#dfe8ff'), 0.16);
    const d = (wide ? 10.6 : 10.6 / Math.min(1, asp * 1.25)) * this.zz * (save.car === 'moose' ? 1.1 : 1); this.cam.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * d, this.look.y + Math.sin(this.pitch) * d, Math.cos(this.yaw) * Math.cos(this.pitch) * d); this.cam.up.set(0, 1, 0); this.cam.lookAt(this.look);
    const w = this.gfx.w, h = this.gfx.h; this.cam.aspect = asp; if (wide) this.cam.setViewOffset(w, h, w * 0.19, -h * 0.02, w, h); else this.cam.setViewOffset(w, h, 0, h * 0.24, w, h); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); L.end(); this.L.end(this.cam); this.gfx.streak = 0; this.gfx.layers = [{ scene: this.scene, camera: this.cam }];
  }
}
