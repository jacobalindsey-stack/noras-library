// Space Race: showing the race. Where the camera sits (behind, in the driver's
// seat, or out on the nose), and drawing every car, rock, bolt and spark.
import { THREE, V, U, Lights, project } from './gfx.js';
import { clamp, lerp, damp, smooth, rnd, TAU, wrapA } from './util.js';
import { newFrame } from './track.js';
import { paletteAt, laneAt } from './course.js';
import { wedge } from './race.js';
import { makeCar, spinWheels, Cockpit } from './cars.js';

const PI = Math.PI, C = s => new THREE.Color(s), WHITE = C('#ffffff'), HOT = C('#ffe2b0'), ORG = C('#ff9a3c'), RED = C('#ff4a3a'), GOLD = C('#ffc060'), PUR = C('#b06cff'), ICE = C('#dff4ff'), HEAD = C('#fff2d8'), BOLT = C('#ffb060'), SIGHT = C('#ffb84e'), FREE = C('#e8d8c0'), DARK = C('#120600');
const DANGER = C('#ff3c28'), EMBER = C('#b04a20'), DODGE = new Set(['ast', 'giant', 'sat', 'spire', 'tooth', 'car', 'haul', 'comet', 'alien', 'gate', 'arm', 'flare']);
export const VIEWS = ['follow', 'cockpit', 'front'];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V(), _x = V(), _y = V(), _z = V(), _p = V(), _a = V(), _b = V(), _c = V(), _d = V(), _col = new THREE.Color(), _col2 = new THREE.Color();
export class Show {
  constructor(race, world, gfx, o = {}) {
    this.G = race; this.W = world; this.gfx = gfx; this.o = o; this.cam = new THREE.PerspectiveCamera(68, 1, 0.4, 2600); this.F = newFrame(); this.F2 = newFrame(); this.L = new Lights(); this.view = o.view || 0; this.t = 0; this.up = V(0, 1, 0); this.cx = 0; this.cy = 0; this.fov = 68; this.cut = null; this.demoT = 0; this.demoI = 0;
    this.cars = race.cars.map(c => { const m = makeCar(c.p.car, { lv: c.p.lv, glow: c.p.glow, wear: c.p.wear, road: true }); world.scene.add(m); m.trail = []; return m; });
    this.dust = Array.from({ length: 56 }, () => V(1e6, 0, 0)); this.tags = []; this.target = null; this.talk = 0;
    if (!o.demo) { const p = race.me.p; this.cock = new Cockpit(p.car, p.lv, p.glow); this.cock.setBugs(p.wear ? p.wear.glass : 0); }
  }
  free() { this.cars.forEach(m => m.removeFromParent()); }
  setView(i) { this.view = (i + 3) % 3; }
  // a matrix for a thing at (s, x, y): standing on `a` (0 = upright), turned about its own axes, scaled
  put(name, s, x, y, a, sc, rx, ry, rz, col, k = 1, hot = 0) {
    const F = this.W.T.at(s, this.F); _p.copy(F.P).addScaledVector(F.r, x).addScaledVector(F.u, y); _y.copy(F.u).multiplyScalar(Math.cos(a)).addScaledVector(F.r, -Math.sin(a)); _z.copy(F.t); _x.crossVectors(_y, _z);
    _m.makeBasis(_x, _y, _z); _q.setFromRotationMatrix(_m); if (rx || ry || rz) { _e.set(rx, ry, rz, 'YXZ'); _q.multiply(_q2.setFromEuler(_e)); } if (typeof sc === 'number') _s.set(sc, sc, sc); else _s.set(...sc); _m.compose(_p, _q, _s); this.W.flocks[name].put(_m, col.r * k, col.g * k, col.b * k, hot); return _p;
  }
  frame(dt) {
    const G = this.G, W = this.W; this.t += dt; const me = G.me; this.camera(dt);
    W.night = this.inCar() ? this.cock.nt : 0; W.update(dt, this.cam, this.camS, me.v); this.L.begin(); W.lines.begin(); W.over.begin(); W.glows.begin(); for (const k in W.flocks) W.flocks[k].begin();
    this.objects(dt); this.drawCars(dt); this.weapons(dt); this.fx(dt); if (!this.o.demo) { this.sights(dt); const k = U.uBand.value.y > 0.1 ? 0.5 : 0.22; this.L.add(me.pos.x + me.t.x * 34, me.pos.y + me.t.y * 34, me.pos.z + me.t.z * 34, 26, HEAD, k + (W.inn || 0) * 0.35); }
    for (const k in W.flocks) W.flocks[k].end(); W.lines.end(); W.over.end(); W.glows.end(); this.L.end(this.cam);
    const g = this.gfx, sp = clamp((me.v - 190) / 170, 0, 1); g.kick = Math.max(g.kick, me.shake * 1.6); g.streak = damp(g.streak, this.o.demo ? 0.2 : sp * (0.15 + 0.75 * W.F.T) + (me.boost ? 0.3 : 0) + (me.launchT > 0 ? 0.6 : 0), 6, dt);
    const layers = W.layers(this.cam); if (this.inCar()) { const c = this.cock; c.update(dt, { v: me.v, boost: me.boost || me.padT > 0, energy: me.energy, missiles: me.missiles, tubes: me.T.tubes, lock: me.lk.on ? 2 : me.lk.q ? 1 : 0, steer: me.in.x, lift: me.in.y, place: me.place, prog: clamp(me.s / G.C.finish, 0, 1), rocks: G.pts.rocks, warn: !!G.warned, talk: (this.talk = Math.max(0, this.talk - dt)) > 0, shake: me.shake + (me.boost ? 0.12 : 0.03), cam: this.cam, lights: this.L.list, s: me.s, tun: clamp(W.F.T, 0, 1), behind: G.cars.filter(o => o !== me && me.s - o.s > 1 && me.s - o.s < 260).sort((a, b) => a.s - b.s).map(o => ({ d: me.s - o.s, x: o.x - me.x, y: o.y - me.y, c: o.p.glow || '#ff9a3c' })) }); const a = g.w / g.h; c.camera.fov = a < 1 ? clamp(2 * Math.atan(Math.tan(0.66) / a) * 57.3, 70, 112) : 66; c.camera.aspect = a; c.camera.updateProjectionMatrix(); layers.push({ scene: c.scene, camera: c.camera }); }
    g.layers = layers;
  }
  inCar() { return !this.o.demo && this.cock && this.view === 1 && !this.cine; }
  // ------------------------------------------------------------------ the camera
  camera(dt) {
    const G = this.G, T = this.W.T, c = G.me, cam = this.cam, asp = this.gfx.w / this.gfx.h, [ux, uy] = c.up; this.cine = false;
    const base = asp < 1 ? clamp(2 * Math.atan(Math.tan(0.56) / asp) * 180 / PI, 68, 96) : 66; let fov = base + clamp((c.v - 150) * 0.11, 0, 16) + (c.boostT > 0 ? 6 + 9 * c.boostT / c.T.burst : c.padT > 0 ? 7 : 0) + (c.launchT > 0 ? 6 : 0);
    if (this.o.demo) return this.demoCam(dt, asp, base);
    if (G.state === 'count' || (c.launchT > 0 && c.launchT > 0.25) || c.done) { this.cine = true; this.cineCam(dt, c, asp, base); return; }
    if (this.view === 0) {
      const back = (asp < 1 ? 11.6 : 9.4) + c.v * 0.006 + (c.boost ? 1 : 0), h = asp < 1 ? 4.1 : 3.4; const k = 1 - Math.exp(-(c.F.T > 0.5 ? 13 : 10) * dt); this.cx += (c.x - this.cx) * k; this.cy += (c.y - this.cy) * k; { const dx = this.cx - c.x, dy = this.cy - c.y, d = Math.hypot(dx, dy); if (d > 6) { this.cx = c.x + dx / d * 6; this.cy = c.y + dy / d * 6; } }
      const [rx, ry] = c.right, tu = Math.tan(c.hx) * (c.F.T > 0.5 ? 14 : 21), tv = Math.tan(c.hy) * (c.F.T > 0.5 ? 0 : 19); // the camera swings part of the way round with the nose
      const s = c.s - back, F = T.at(s, this.F2), tb = F.T; let x = this.cx + ux * h, y = this.cy + uy * h; const e = Math.hypot(x, y), R = F.R - 0.8; if (tb > 0.4 && e > R) { x *= R / e; y *= R / e; } if (c.lane && s > c.lane.a) { const [lx, ly] = laneAt(c.lane, s), d = Math.hypot(x - lx, y - ly), m = c.lane.R - 1.2; if (d > m) { x = lx + (x - lx) * m / d; y = ly + (y - ly) * m / d; } }
      _p.copy(F.P).addScaledVector(F.r, x).addScaledVector(F.u, y); const A = T.at(c.s + 34, this.F); _a.copy(A.P).addScaledVector(A.r, c.x + ux * (1.6 + tv) + rx * tu).addScaledVector(A.u, c.y + uy * (1.6 + tv) + ry * tu); this.camS = s;
      _b.copy(c.u).addScaledVector(c.r, -c.bank * 0.16).normalize();
    } else {
      const f = this.view === 2; _p.copy(c.pos).addScaledVector(c.u, f ? 0.9 : 1.15).addScaledVector(c.t, f ? 2.6 : 0.2); const A = T.at(c.s + 46, this.F), [rx, ry] = c.right, tu = Math.tan(c.hx) * (c.F.T > 0.5 ? 20 : 34), tv = (f ? 0.8 : 1.1) + Math.tan(c.hy) * (c.F.T > 0.5 ? 8 : 34); _a.copy(A.P).addScaledVector(A.r, c.x + rx * tu + ux * tv).addScaledVector(A.u, c.y + ry * tu + uy * tv); this.camS = c.s; this.cx = c.x; this.cy = c.y;
      _b.copy(c.u).addScaledVector(c.r, -c.bank * 0.5).normalize(); if (c.spin > 0) _b.applyAxisAngle(c.t, Math.sin(c.spin * 9) * 0.5 * c.spin); fov += f ? 6 : 0;
    }
    this.up.lerp(_b, 1 - Math.exp(-14 * dt)).normalize(); cam.up.copy(this.up); cam.position.copy(_p); this.jolt(c, dt); cam.lookAt(_a); this.roll(c); this.fov = damp(this.fov, fov, 5, dt); this.setFov(this.fov, asp);
  }
  setFov(f, a) { const c = this.cam; c.fov = f; c.aspect = a; c.updateProjectionMatrix(); c.updateMatrixWorld(); }
  // the rumble: every knock shakes the picture, and speed keeps it humming
  jolt(c, dt) { const hum = clamp((c.v - 170) / 200, 0, 1) * 0.045 + (c.boost ? 0.05 : 0) + (c.scrape > 0 ? 0.12 : 0), a = c.shake * 0.85 + hum, t = this.t * 46; _c.set(Math.sin(t) + Math.sin(t * 2.3 + 1), Math.sin(t * 1.27 + 2) + Math.sin(t * 2.9), Math.sin(t * 0.9 + 4)).multiplyScalar(a * 0.5); this.cam.position.add(_c); _a.addScaledVector(_c, -1.1); this.rolled = Math.sin(t * 1.1) * c.shake * 0.03; }
  roll() { this.cam.rotateZ(this.rolled || 0); }
  cineCam(dt, c, asp, base) {
    const cam = this.cam; let off, look = _a.copy(c.pos).addScaledVector(c.u, 0.6), fov = base; const P = (r, u, t) => V().copy(c.r).multiplyScalar(r).addScaledVector(c.u, u).addScaledVector(c.t, t), wide = asp < 1 ? 1.25 : 1;
    if (this.G.state === 'count') { // from in front, with the planet behind the cars, round to the back bumper
      const e = smooth((this.G.cT - 0.5) / 3.1), th = lerp(-2.5, 0, e), d = lerp(15, 9.8, e) * wide; off = P(Math.sin(th) * d, lerp(4.4, 3.45, e) + Math.sin(e * PI) * 2, -Math.cos(th) * d); look.addScaledVector(c.t, e * 24).addScaledVector(c.u, e * 0.8);
    } else if (c.done) { const k = this.G.t - c.done, th = k * 0.16 + 2.4; off = P(Math.sin(th) * 13 * wide, 2.6 + Math.sin(k * 0.3) * 1.5, -Math.cos(th) * 13 * wide); look.addScaledVector(c.u, -0.6); }
    else { const k = 1.7 - c.launchT, e = smooth(k / 0.3) * smooth((c.launchT - 0.25) / 0.35), th = PI * 0.84; off = P(lerp(0, Math.sin(th) * 10, e), lerp(3.45, 2.4, e), lerp(-10.4, -Math.cos(th) * (11 + k * 5), e)); look.addScaledVector(c.t, (1 - e) * 30).addScaledVector(c.u, -e * 1.5); fov += 16; } // the burn: look back as the planet drops away
    cam.position.copy(c.pos).add(off); cam.up.copy(c.u); this.up.copy(c.u); this.cx = c.x; this.cy = c.y; this.camS = c.s - 12; this.jolt(c, dt); cam.lookAt(look); this.roll(c); this.fov = damp(this.fov, fov, 6, dt); this.setFov(this.fov, asp);
  }
  demoCam(dt, asp, base) {
    const G = this.G, cam = this.cam; this.demoT -= dt; if (this.demoT <= 0) { this.demoT = 7; this.demoI++; this.shot = this.demoI % 4; G.me = G.cars[this.demoI % G.cars.length]; } const c = G.me, k = 7 - this.demoT; const P = (r, u, t) => V().copy(c.r).multiplyScalar(r).addScaledVector(c.u, u).addScaledVector(c.t, t);
    const off = [() => P(6 - k * 0.7, 2.2, 10 - k * 0.5), () => P(-7, 1.6 + k * 0.2, -6 + k * 1.1), () => P(Math.sin(k * 0.3) * 4, 4.4, -13), () => P(5, 3.4, -8 + k * 0.9)][this.shot](); cam.position.copy(c.pos).add(off); const F = this.W.T.at(c.s + off.dot(c.t), this.F2), wall = () => { if (F.T > 0.4) { _d.copy(cam.position).sub(F.P); const e = _d.length(); if (e > F.R - 1.5) cam.position.copy(F.P).addScaledVector(_d, (F.R - 1.5) / e); } }; wall();
    for (const o of G.cars) { _d.copy(cam.position).sub(o.pos); const e = _d.length(); if (e < 7 && e > 0.01) { cam.position.copy(o.pos).addScaledVector(_d, 7 / e); wall(); } } // make room for a car coming past
    cam.up.copy(c.u); cam.lookAt(_a.copy(c.pos).addScaledVector(c.u, 0.5).addScaledVector(c.t, this.shot === 2 ? 14 : 1)); this.camS = c.s - 14; this.fov = base; this.setFov(base + 4, asp);
  }
  // ------------------------------------------------------------------ everything on the road
  objects(dt) {
    const G = this.G, t = this.t, s0 = this.camS - 50, s1 = this.camS + 1120, pal = paletteAt(G.C, this.camS + 200, _col).clone(), soft = _col2.copy(pal).lerp(WHITE, 0.62), L = this.W.lines, GL = this.W.glows, pulse = 0.95 + 0.35 * Math.sin(t * 9), cS = this.camS;
    for (const list of [G.obj, G.extra]) for (const q of list) {
      if (!q.live || q.s < s0 || q.s > s1) continue; const hot = q.flash > 0 ? 1 + q.flash * 6 : 1, H = this.heat(q, dt), ds = q.s - cS;
      switch (q.t) {
        case 'rock': this.put('rock', q.s, q.x, q.y, 0, clamp(1.35 + ds * 0.003, 1.35, 2.5), 0, q.rot + t * 2.2, 0.2, WHITE, 1.35 + 0.3 * Math.sin(t * 6 + q.rot)); GL.put(_p, 3.8, PUR, 0.95 + 0.25 * Math.sin(t * 6 + q.rot)); break;
        case 'ast': this.put('ast' + q.v + (q.s - cS > 260 ? '_' : ''), q.s, q.x, q.y, 0, q.r, q.rot * q.ax, q.rot * q.ay, 0, soft, hot, H); break;
        case 'giant': this.put('giant' + q.v, q.s, q.x, q.y, 0, q.r, q.rot * q.ax, q.rot * q.ay, 0, soft, hot, H); break;
        case 'sat': this.put('sat', q.s, q.x, q.y, 0, 1.45, q.rot * q.ax, q.rot * q.ay, 0, WHITE, hot, H); break;
        case 'spire': { const p = this.put('spire', q.s, q.x, q.y, 0, 5.4 * q.sc, q.rot * q.ax, q.rot * q.ay, 0, WHITE, hot, H); if (q.s - cS < 220) this.L.add(p.x, p.y, p.z, 22, PUR, 0.5); break; }
        case 'tooth': this.put('tooth', q.s, q.x, q.y, Math.atan2(q.x, -q.y), q.sc, 0, q.rot, 0, soft, hot, H); break;
        case 'car': { if (q.k < 0.03) break; this.put('car' + q.v, q.s, q.x, q.y, q.a, q.k, 0, 0, Math.sin(t * 2 + q.id) * 0.06, WHITE, hot, H); break; }
        case 'haul': if (q.k > 0.03) this.put(q.v ? 'haul' + (1 + Math.round(q.ph / 29) % 4) : 'haul0', q.s, q.x, q.y, 0, q.k, 0, q.walk > 0 ? PI : 0, 0, WHITE, hot, H); break;
        case 'comet': if (q.k > 0.03) { const p = this.put('comet', q.s, q.x, q.y, 0, q.r * q.k, t, t * 0.7, 0, WHITE, hot, H), F = this.F, dx = Math.cos(q.an), dy = Math.sin(q.an); this.L.add(p.x, p.y, p.z, 40, ICE, 0.8 * q.k); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t, r = q.r * 0.8, ln = (46 + 22 * Math.sin(i * 7 + t * 9)) * q.k; _a.copy(p).addScaledVector(F.r, -dy * Math.cos(a) * r).addScaledVector(F.u, dx * Math.cos(a) * r).addScaledVector(F.t, Math.sin(a) * r); _b.copy(p).addScaledVector(F.r, -dx * ln - dy * Math.cos(a) * r * 2.4).addScaledVector(F.u, -dy * ln + dx * Math.cos(a) * r * 2.4).addScaledVector(F.t, Math.sin(a) * r * 2.4); _c.lerpVectors(_a, _b, 0.35); L.vv(_a, _c, ICE, 0.9, 1.8); L.vv(_c, _b, ICE, 0.35, 1); } } break;
        case 'alien': case 'guard': { const g = q.t === 'guard', p = this.put(g ? 'guard' : 'alien' + q.v, q.s, q.x, q.y, 0, (g ? 1.9 : 1.6) * (q.k ?? 1), q.free ? q.rot : 0, q.free ? q.rot * 0.7 : 0, q.free ? 0 : Math.sin(t * 5 + q.id) * 0.1, WHITE, 1, H); if (q.flash > 0 || q.free) this.put('bubble', q.s, q.x, q.y + 1, 0, 1.7, t, t, 0, WHITE, q.free ? 0.8 : q.flash * 3); break; }
        case 'pad': this.put('pad', q.s, q.x, q.y, q.a, 1, 0, 0, 0, WHITE, pulse); break;
        case 'ring': this.put('ring', q.s, q.x, q.y, 0, 1, 0, 0, t * 0.7, WHITE, pulse); break;
        case 'ammo': this.put('ammo', q.s, q.x, q.y, q.a || 0, 1.5, 0, t * 2, 0, WHITE, 1.1); GL.put(_p, 6, GOLD, 0.55); break;
        case 'cell': this.put('cell', q.s, q.x, q.y, q.a || 0, 1.5, 0, t * 2, 0, WHITE, 1.1); GL.put(_p, 6, GOLD, 0.55); break;
        case 'letter': if (G.o.demo) break; { const p = this.put('L' + q.ch, q.s, q.x, q.y, q.a || 0, 1, 0, Math.sin(t * 1.6) * 0.5, 0, WHITE, 1.25); GL.put(p, 9, PUR, 0.5); this.L.add(p.x, p.y, p.z, 14, PUR, 0.8); } break;
        case 'gate': { const sc = this.W.T.at(q.s, this.F).R / 15; for (let w = 0; w < 8; w++) if (q.pat[w]) this.put(q.pat[w] === 2 ? 'paneS' : 'paneG', q.s, 0, 0, 0, sc, 0, 0, -w * PI / 4, WHITE, hot, q.pat[w] === 2 ? Math.max(0.3, w === this.hotW && H) : 0); break; }
        case 'arm': { const sc = this.W.T.at(q.s, this.F).R / 15; this.put('arm', q.s, 0, 0, 0, sc, 0, 0, -q.ang, WHITE, hot, Math.max(0.25, H)); break; }
        case 'flare': this.flare(q, t, L); break;
      }
    }
    this.warnRoad(L);
    for (const b of this.W.buoys || []) if (b.s > s0 && b.s < s1) this.put('buoy', b.s, b.x, b.y, 0, 0.8, 0, 0, Math.sin(t * 1.3 + b.s) * 0.08, WHITE, 1);
    if (G.pops) for (const a of G.pops) { _m.makeBasis(_x.copy(this.cam.up).cross(a.v).normalize(), this.cam.up, _z.copy(a.v).normalize()); _q.setFromRotationMatrix(_m); _m.compose(a.p, _q, _s.setScalar(Math.min(1, a.t * 5))); this.W.flocks.alien2.put(_m, 1, 1, 1); this.W.flocks.bubble.put(_m, 1, 1, 1); }
  }
  // How sure it is that you're about to hit this, 0 to 1: it glows red when it's on the
  // path you're steering, from about two and a half seconds out, and cools as you turn away.
  heat(q, dt) {
    const G = this.G, me = G.me; if (!DODGE.has(q.t)) return 0; let w = 0; const ds = q.s - me.s, tt = ds / Math.max(60, me.v - (q.vs || 0));
    if (!this.o.demo && G.state === 'race' && !me.done && ds > -4 && tt < 2.9) {
      const near = clamp((2.9 - tt) / 0.7, 0, 1), k = Math.min(tt, 0.7); let gap;
      if (me.F.T > 0.5) { const a0 = Math.atan2(me.x, -me.y), e = Math.max(4, Math.hypot(me.x, me.y)), a = a0 + (me.vx * Math.cos(a0) + me.vy * Math.sin(a0)) * k / e, x = Math.sin(a) * e, y = -Math.cos(a) * e;
        if (q.t === 'gate') { const v = wedge(x, y); this.hotW = v; gap = q.pat[v] === 2 ? 0 : 99; } else if (q.t === 'arm') { const an = q.ang + q.w * 1.7 * tt; gap = Math.min(Math.abs(wrapA(a - an)), Math.abs(wrapA(a - an - PI))) * e - 4; } else if (q.t === 'flare') gap = a * q.side > -0.12 ? 0 : 99; else gap = Math.hypot(q.x - x, q.y - y) - q.r * (q.sc || 1) - 2; }
      else if (q.t === 'gate' || q.t === 'arm' || q.t === 'flare') gap = 99;
      else { const x = me.x + me.vx * k, y = me.y + me.vy * k, px = q.x + (q.walk || 0) * tt; gap = q.t === 'haul' ? Math.max(Math.abs(px - x) - 18, Math.abs(q.y - y) - 9) : Math.hypot(px - x, q.y - y) - q.r * (q.sc || 1) - 2; }
      w = near * clamp(1 - gap / 5, 0, 1); if (w > 0.5 && tt > 0.25 && (!this.risk || ds < this.risk.s - me.s)) this.risk = q;
    }
    return (q.hot = damp(q.hot || 0, w, 14, dt)) < 0.02 ? 0 : q.hot;
  }
  // Round a bend you can't see what's coming, so the road shows you: red chevrons
  // stand on the wall a little ahead, pointing to the nearest way past it.
  warnRoad(L) {
    const q = this.risk, me = this.G.me; this.risk = null; if (!q || me.F.T < 0.6) return; const a0 = Math.atan2(me.x, -me.y), F = this.F2, P = (s, a, h) => { this.W.T.at(s, F); const r = F.R - h; return V().copy(F.P).addScaledVector(F.r, Math.sin(a) * r).addScaledVector(F.u, -Math.cos(a) * r); };
    let d = 1; if (q.t === 'flare') d = -q.side; else if (q.t === 'gate') { const w = wedge(me.x, me.y); for (let k = 1; k < 5; k++) { if (q.pat[(w + k) % 8] !== 2) break; if (q.pat[(w + 8 - k) % 8] !== 2) { d = -1; break; } } } else if (q.t === 'arm') d = -Math.sign(q.w) || 1; else d = Math.sign(wrapA(a0 - Math.atan2(q.x, -q.y))) || 1;
    if (this.turn && this.turn.q === q) d = this.turn.d; else this.turn = { q, d }; // no changing its mind
    const s = Math.min(me.s + 64, q.s - 4), R = this.W.T.at(s, F).R; if (s < me.s + 14) return;
    for (let i = 0; i < 3; i++) { const k = q.hot * (0.45 + 0.9 * Math.pow(0.5 + 0.5 * Math.sin(this.t * 12 - i * 1.5), 2)), a = a0 + d * (1 + i * 2.9) / R, T = P(s, a + d * 2.2 / R, 5.4); L.vv(P(s, a, 8.2), T, DANGER, k, -0.62); L.vv(P(s, a, 2.6), T, DANGER, k, -0.62); } // >>> like the sign on a sharp bend
  }
  flare(q, t, L) { // a curtain of fire from the rim to the middle of the road, with a striped warning ahead of it
    const F = this.W.T.at(q.s, this.F2), P = (a, h, z) => V().copy(F.P).addScaledVector(F.r, Math.sin(a) * (F.R - h)).addScaledVector(F.u, -Math.cos(a) * (F.R - h)).addScaledVector(F.t, z), sd = q.side;
    for (let m = 0; m < 3; m++) { let pr = null; for (let i = 0; i <= 14; i++) { const u = i / 14, a = sd * (0.06 + u * 1.66), h = Math.sin(Math.pow(1 - u, 0.8) * PI * 0.5 + 0.0) * 0 + Math.sin(u * PI * 0.94 + 0.06) * (9 - m * 2.2) + Math.sin(t * 7 + i * 1.3 + m * 2 + q.ph) * 0.9, p = P(a, Math.max(0.1, h), m * 0.8); if (pr) L.vv(pr, p, m ? EMBER : DANGER, 0.85 - m * 0.2, 3 - m * 0.7); pr = p; } }
    for (let i = 0; i < 26; i++) { const u = (i + 0.5) / 26, a = sd * (0.06 + u * 1.66), h = Math.sin(u * PI * 0.94 + 0.06) * 8.4, f = (t * 2.2 + i * 0.37) % 1; L.vv(P(a, 0.1, 0), P(a + 0.03 * Math.sin(t * 9 + i), h * (0.5 + 0.5 * Math.abs(Math.sin(t * 5 + i * 2))), 0), EMBER, 0.42, 1.4); L.vv(P(a, h * f, 0.5), P(a, h * Math.min(1, f + 0.16), 0.5), DANGER, 0.7 * (1 - f), 2); }
    for (let k = 1; k <= 4; k++) { const G2 = this.W.T.at(q.s - k * 26, this.F), pt = a => V().copy(G2.P).addScaledVector(G2.r, Math.sin(a) * (G2.R - 0.3)).addScaledVector(G2.u, -Math.cos(a) * (G2.R - 0.3)); let pr = null; for (let i = 0; i <= 8; i++) { const p = pt(sd * (0.06 + i / 8 * 1.6)); if (pr && i % 2) L.vv(pr, p, DANGER, 0.55 - k * 0.09 + 0.2 * Math.sin(t * 10 - k), 3); pr = p; } }
    const c = P(sd * 0.8, 5, 0); this.L.add(c.x, c.y, c.z, 30, EMBER, 0.8);
  }
  // ------------------------------------------------------------------ cars
  drawCars(dt) {
    const G = this.G, L = this.W.lines, t = this.t;
    G.cars.forEach((c, i) => {
      const m = this.cars[i], far = Math.abs(c.s - this.camS) > 1150, hide = c === G.me && !this.cine && this.view > 0 && !this.o.demo; m.visible = !far && !hide && !(this.o.demo && c.pos.distanceToSquared(this.cam.position) < 14); if (far) { m.trail.length = 0; return; }
      _x.copy(c.r).negate(); _m.makeBasis(_x, c.u, c.t); m.quaternion.setFromRotationMatrix(_m); const k = c.spin > 0 ? smooth(1 - c.spin) * TAU * c.spinD : 0, bob = Math.sin(t * 2.7 + i * 2) * 0.09; _e.set(-c.nose + Math.sin(t * 2.1 + i) * 0.012, -c.sway + k, c.bank + Math.sin(t * 1.7 + i * 3) * 0.02 + (c.hitT > 0 ? Math.sin(t * 50) * 0.1 * c.hitT : 0), 'YXZ'); m.quaternion.multiply(_q2.setFromEuler(_e)); m.position.copy(c.pos).addScaledVector(c.u, bob + 0.1); if (c.shake > 0.02) m.position.addScaledVector(c.r, rnd(-0.1, 0.1) * c.shake).addScaledVector(c.u, rnd(-0.1, 0.1) * c.shake); m.updateMatrixWorld(); spinWheels(m, t, c.v, c.in.x);
      if (hide) return;
      // thrusters: a flame that lengthens with speed and roars on a boost
      const A = m.A, gl = A.glow, pw = clamp(c.v / 260, 0.15, 1) + (c.boost ? 1.1 : 0) + (c.padT > 0 ? 0.7 : 0) + (c.launchT > 0 ? 2.4 : 0);
      for (const j of A.jets) { const ln = j.r * (3 + 7 * pw) * (0.85 + Math.random() * 0.3); _a.copy(j.p).applyMatrix4(m.matrixWorld); _b.copy(j.p).setZ(j.p.z - ln).applyMatrix4(m.matrixWorld); _c.copy(j.p).setZ(j.p.z - ln * 0.55).applyMatrix4(m.matrixWorld); L.vv(_a, _b, gl, 0.5, -j.r * 1.25); L.vv(_a, _c, WHITE, 0.5, -j.r * 0.6); for (let n = 0; n < 4; n++) { const an = n / 4 * TAU + t * 9; _d.set(j.p.x + Math.cos(an) * j.r * 0.9, j.p.y + Math.sin(an) * j.r * 0.9, j.p.z).applyMatrix4(m.matrixWorld); L.vv(_d, _b, gl, 0.5, 1); } }
      this.L.add(m.position.x - c.t.x * 10 - c.u.x * 1.5, m.position.y - c.t.y * 10 - c.u.y * 1.5, m.position.z - c.t.z * 10 - c.u.z * 1.5, 7 + pw * 1.6, gl, 0.4 + Math.min(pw, 2) * 0.35);
      // light left behind by the tail lamps
      const tr = m.trail, A0 = A.jets[0].p, A1 = A.jets[A.jets.length - 1].p; tr.push([V().copy(A0).applyMatrix4(m.matrixWorld), V().copy(A1).applyMatrix4(m.matrixWorld)]); if (tr.length > 20) tr.shift(); const on = pw > 1.05 ? 1 : c === G.me ? 0 : 0.5; if (on) for (let n = 1; n < tr.length; n++) for (const e of [0, 1]) L.vv(tr[n - 1][e], tr[n][e], gl, on * Math.pow(n / tr.length, 2) * 0.8, 1.5);
      // blasters: a star of light at whichever muzzle just went
      if (c.flashT > 0) { const z = A.muzzles[c.gun % A.muzzles.length]; _a.copy(z).applyMatrix4(m.matrixWorld); for (let n = 0; n < 5; n++) { const an = n / 5 * TAU + t * 31, r = 0.75 + 0.5 * Math.random(); _b.copy(z); _b.x += Math.cos(an) * r; _b.y += Math.sin(an) * r; _b.z += 0.5; _b.applyMatrix4(m.matrixWorld); L.vv(_a, _b, BOLT, 1.2, 1.5); } _b.copy(z).setZ(z.z + 2.4).applyMatrix4(m.matrixWorld); L.vv(_a, _b, WHITE, 1, -0.22); this.L.add(_a.x + c.t.x * 7, _a.y + c.t.y * 7, _a.z + c.t.z * 7, 13, BOLT, 1); }
    });
    // in the driver's seat you still see your own guns light up
    const me = G.me; if (this.view > 0 && !this.cine && me.flashT > 0) this.L.add(me.pos.x + me.t.x * 6, me.pos.y + me.t.y * 6, me.pos.z + me.t.z * 6, 22, BOLT, 1.6);
  }
  weapons() {
    const G = this.G, L = this.W.lines, T = this.W.T, at = (b, s, o) => { const F = T.at(s, this.F), k = (s - b.s) / b.v; return o.copy(F.P).addScaledVector(F.r, b.x + b.vx * k).addScaledVector(F.u, b.y + b.vy * k); };
    for (const b of G.bolts) { const tail = Math.max(b.s0, b.s - 30), mid = (tail + b.s) / 2; at(b, b.s, _a); at(b, mid, _b); at(b, tail, _c); L.vv(_a, _b, BOLT, 1, -0.34); L.vv(_b, _c, BOLT, 0.45, -0.24); L.vv(_a, _b, WHITE, 1, -0.13); L.vv(_a, _c, BOLT, 0.8, 1.2); if (b.lead) this.L.add(_b.x, _b.y, _b.z, 22, BOLT, 1.1 * clamp((b.s - b.s0) / 90, 0.15, 1)); }
    for (const m of G.missiles) { if (!m.dir) continue; _y.copy(this.cam.up); _z.copy(m.dir); _x.crossVectors(_y, _z).normalize(); _y.crossVectors(_z, _x); _m.makeBasis(_x, _y, _z); _q.setFromRotationMatrix(_m); _q.multiply(_q2.setFromEuler(_e.set(0, 0, this.t * 8))); _m.compose(m.pos, _q, _s.setScalar(1.3)); this.W.flocks.missile.put(_m, 1, 1, 1); for (let i = 1; i < m.tr.length; i++) { const u = i / m.tr.length; if (i % 3) L.vv(m.tr[i - 1], m.tr[i], i > m.tr.length - 4 ? ORG : WHITE, u * 0.7, 1 + u * 1.4); } this.L.add(m.pos.x, m.pos.y, m.pos.z, 18, ORG, 1.1); }
  }
  fx(dt) {
    const G = this.G, L = this.W.lines, me = G.me;
    for (const a of G.sparks) { const u = 1 - a.t / a.life; _b.copy(a.p).addScaledVector(a.v, -0.022); L.vv(a.p, _b, a.c, u * 1.1, 1 + u * 0.8); }
    for (const a of G.bits) { const u = clamp((a.life - a.t) / 0.5, 0, 1); _q.setFromAxisAngle(a.ax, a.a); _m.compose(a.p, _q, _s.setScalar(a.sz * u)); this.W.flocks[a.shape].put(_m, a.c.r, a.c.g, a.c.b); }
    for (const a of G.booms) { const u = a.t / a.life, c = _col.set(a.c); this.L.add(a.p.x, a.p.y, a.p.z, a.r * (1 + u), c, a.k * (1 - u)); if (a.ring) { const r = a.ring * (0.25 + 1.15 * smooth(u)), n = a.n; _x.set(n.z, 0, -n.x).normalize(); _y.crossVectors(n, _x); let pr = null; for (let i = 0; i <= 18; i++) { const an = i / 18 * TAU, p = V().copy(a.p).addScaledVector(_x, Math.cos(an) * r).addScaledVector(_y, Math.sin(an) * r); if (pr) L.vv(pr, p, c, (1 - u) * 1.1, 2.4 * (1 - u) + 0.8); pr = p; } } }
    // dust: specks that turn to streaks as you speed up
    const f = this.cam.position, k = clamp(me.v / 220, 0, 1.6), F = this.W.T.at(this.camS + 90, this.F2), tb = F.T > 0.5; for (const p of this.dust) { _a.subVectors(p, f); const z = _a.dot(me.t); if (z < -8 || z > 190 || _a.lengthSq() > 46000) { const a = rnd(TAU), r = tb ? F.R * rnd(0.55, 0.9) : 16 + Math.pow(Math.random(), 0.6) * 52; p.copy(F.P).addScaledVector(F.t, rnd(-60, 70)).addScaledVector(F.r, Math.cos(a) * r).addScaledVector(F.u, Math.sin(a) * r); continue; } _b.copy(p).addScaledVector(me.t, -0.3 - k * k * 4.2); L.vv(p, _b, WHITE, (0.1 + 0.1 * k) * (0.6 + 0.4 * F.T), 1); }
  }
  // The blaster's crosshair and the missile's ring. Both float just beyond the
  // nose, in front of everything, and slide over to whatever they've taken hold of.
  sights(dt) {
    const G = this.G, me = G.me, cam = this.cam, O = this.W.over; this.tags.length = 0; if (G.state === 'count' || me.done || this.cine) { this.xh = this.mh = null; return; }
    const Z = 20, asp = this.gfx.w / this.gfx.h, H = 2 * Z * Math.tan(cam.fov * PI / 360), u = H * Math.min(1, asp * 1.25), inv = cam.matrixWorldInverse;
    // where a place in the world falls on the glass in front of the camera, and how big r metres look there
    const seen = (p, r) => { _a.copy(p).applyMatrix4(inv); const k = Z / Math.max(2, -_a.z); return { x: _a.x * k, y: _a.y * k, r: r * k, ok: _a.z < -4 }; }, at = (s, x, y) => { const F = this.W.T.at(s, this.F); return _p.copy(F.P).addScaledVector(F.r, x).addScaledVector(F.u, y); };
    const glide = (o, w, k) => { if (!o) return { ...w }; for (const q of ['x', 'y', 'r']) o[q] = damp(o[q], w[q], k, dt); return o; };
    const pt = (x, y, o) => o.set(x, y, -Z).applyMatrix4(cam.matrixWorld), ln = (x0, y0, x1, y1, c, w = 1.5) => { pt(x0, y0, _a); pt(x1, y1, _b); O.vv(_a, _b, DARK, 1, w + 2); this.pend.push(_a.clone(), _b.clone(), c, w); }; this.pend = [];
    // ---- blasters
    const q = me.tgt, car = q && q.p, free = () => { const [x, y] = G.ray(me, 210), w = seen(at(me.s + 210, x, y), 0); w.r = u * 0.04; return w; };
    let w = q ? seen(car ? _p.copy(q.pos).addScaledVector(q.u, 0.5) : at(q.s, q.x, q.y), car ? 2 : q.r * (q.sc || 1) * 1.1) : free(); if (!w.ok) w = free(); w.r = clamp(w.r, u * 0.03, u * 0.17); this.held = damp(this.held || 0, q ? 1 : 0, 16, dt);
    const X = this.xh = glide(this.xh, w, q ? 24 : 11), hit = me.markT > 0, c = hit ? WHITE : q ? SIGHT : FREE, r = X.r, t = u * 0.021, h = this.held;
    for (let i = 0; i < 4; i++) { const ca = [1, 0, -1, 0][i], sa = [0, 1, 0, -1][i], g = lerp(r * 0.55, r * 1.02, h); ln(X.x + ca * g, X.y + sa * g, X.x + ca * (g + t), X.y + sa * (g + t), c, 2); } // four ticks
    ln(X.x - u * 0.0022, X.y, X.x + u * 0.0022, X.y, c, 2.4); // the middle
    if (h > 0.25) { const g = r * lerp(2, 1.02, h), k = g * 0.42; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ln(X.x + a * g, X.y + b * g, X.x + a * (g - k), X.y + b * g, c, 2.3); ln(X.x + a * g, X.y + b * g, X.x + a * g, X.y + b * (g - k), c, 2.3); } } // corners snap shut round a target
    if (hit) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) ln(X.x + a * t * 0.5, X.y + b * t * 0.5, X.x + a * t * 1.2, X.y + b * t * 1.2, WHITE, 2);
    // ---- the missile's ring: it turns as it closes, then sets into a red diamond
    const K = me.lk; if (K.q) {
      const m = seen(_p.copy(K.q.pos).addScaledVector(K.q.u, 0.5), 2.3); if (m.ok) {
        m.r = clamp(m.r, u * 0.03, u * 0.16); const M = this.mh = glide(this.mh && this.mhi === K.q.i ? this.mh : null, m, 26); this.mhi = K.q.i; const e = smooth(K.u), R = M.r * lerp(3.4, 1.5, e);
        if (!K.on) for (let i = 0; i < 4; i++) { const a0 = i * PI / 2 + (1 - e) * 2.4 + PI / 4; for (let j = 0; j < 3; j++) { const a = a0 - 0.42 + j * 0.28, b = a + 0.28; ln(M.x + Math.cos(a) * R, M.y + Math.sin(a) * R, M.x + Math.cos(b) * R, M.y + Math.sin(b) * R, GOLD, 1.8); } }
        else { const P = [[0, 1], [1, 0], [0, -1], [-1, 0]], pulse = 1 + 0.06 * Math.sin(this.t * 11); for (let i = 0; i < 4; i++) { const [a, b] = P[i], [a2, b2] = P[(i + 1) % 4], g = R * 1.15 * pulse; ln(M.x + a * g, M.y + b * g, M.x + a2 * g, M.y + b2 * g, RED, 2.4); ln(M.x + a * g, M.y + b * g, M.x + a * (g + t), M.y + b * (g + t), RED, 2.4); } }
      }
    } else this.mh = null;
    for (let i = 0; i < this.pend.length; i += 4) O.vv(this.pend[i], this.pend[i + 1], this.pend[i + 2], 1, this.pend[i + 3]); // the bright lines go over every dark edge
    // where the others are, always: on the glass if you can see them, otherwise which way to look (hud.js draws the markers)
    for (const o of G.cars) if (o !== me && !o.done) {
      const z = project(_p.copy(o.pos).addScaledVector(o.u, 2.2), cam, this.gfx.w, this.gfx.h, {}), v = _a.copy(o.pos).applyMatrix4(inv);
      this.tags.push({ i: o.i, name: o.name, x: z.x, y: z.y, vis: v.z < -3, lx: v.x, ly: v.y, d: o.s - me.s, lk: me.lk.on && me.lk.q === o });
    }
  }
}
