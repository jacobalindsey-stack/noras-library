// Space Race: the race itself. Every car lives on the track as (s, x, y): how
// far along, and where across. In open space you fly; where the road closes
// into a tunnel the wall pulls the car to it and you drive on any side, held by
// speed and magnets, flung outward by the bends. T blends one into the other,
// so entering a highway at full speed is a slide, not a switch.
import { THREE, V } from './gfx.js';
import { clamp, lerp, damp, smooth, wrapA, rnd, TAU, rng } from './util.js';
import { newFrame } from './track.js';
import { COURSES } from './course.js';
import { tune } from './cars.js';
import { S } from './audio.js';
import { think } from './ai.js';

const PI = Math.PI;
export const PLACE_PTS = [1500, 900, 500, 300];
export const wedge = (x, y) => Math.floor(((Math.atan2(x, -y) + TAU + PI / 8) % TAU) / (PI / 4)) % 8; // which eighth of the tunnel
const WEAPON_V = 1250;

export class Car {
  constructor(i, p) {
    this.i = i; this.p = p; this.T = tune(p.car, p.tlv || p.lv, p.wear); this.name = p.name; this.kind = p.kind; // 'me' | 'bot' | 'net'
    this.s = 0; this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.v = 0; this.ua = 0; this.px = 0; // ua: which way is up
    this.energy = 60; this.missiles = Math.min(2, this.T.tubes); this.boost = false; this.padT = 0; this.launchT = 0; this.draft = 0;
    this.fireT = 0; this.chargeT = -1; this.mCool = 0; this.spin = 0; this.spinD = 1; this.bank = 0; this.nose = 0; this.sway = 0; this.shake = 0; this.hitT = 0; this.scrape = 0;
    this.in = { x: 0, y: 0, fire: false, boost: false, missile: false }; this.place = i; this.done = 0; this.gun = 0;
    this.pos = V(); this.t = V(0, 0, 1); this.u = V(0, 1, 0); this.r = V(-1, 0, 0); this.F = newFrame(); this.ai = { t: 0, x: 0, y: 0, a: 0, mt: rnd(6, 12), ft: 0, bt: rnd(3, 8), seed: i * 1.7 };
    this.wearAdd = { tire: 0, oil: 0, dents: 0, glass: 0, plugs: 0 }; this.rocks = 0;
  }
  get up() { return [-Math.sin(this.ua), Math.cos(this.ua)]; }
  get right() { return [Math.cos(this.ua), Math.sin(this.ua)]; }
  get local() { return this.kind !== 'net'; }
}

export class Race {
  // o: { id, seed, players, diff (0 easy, 1 normal, 2 hard), on (things to tell the screen), net }
  constructor(track, o) {
    this.T = track; this.C = COURSES[o.id]; this.o = o; this.on = o.on || {}; this.net = o.net || null; this.seed = o.seed || 1; this.R = rng(this.seed + 5);
    this.cars = o.players.map((p, i) => new Car(i, p)); this.me = this.cars.find(c => c.kind === 'me') || this.cars[0];
    this.obj = this.C.lay(track, this.seed); this.obj.forEach(q => { q.s0 = q.s; q.x0 = q.x; q.y0 = q.y; q.live = true; q.rot = this.R() * TAU; });
    this.extra = []; this.bolts = []; this.missiles = []; this.sparks = []; this.bits = []; this.booms = [];
    this.state = 'count'; this.t = 0; this.cT = 0; this.cN = 4; this.pts = { rocks: 0, blast: 0, bonus: 0 }; this.letters = 0; this.F = newFrame(); this.hitStop = 0; this.polite = true; this.sendT = 0;
    const n = this.cars.length, gx = n > 3 ? [-13.5, -4.5, 4.5, 13.5] : n === 1 ? [0] : n === 2 ? [-5, 5] : [-9, 0, 9];
    // the player starts in the middle when it's three of them
    const order = this.cars.map((_, i) => i); if (n === 3 && !this.net) { order[0] = 1; order[1] = 0; }
    this.cars.forEach((c, i) => { c.s = 30; c.x = gx[order[i]]; c.y = 0; this.pose(c, 0); });
  }
  tell(k, ...a) { const f = this.on[k]; f && f(...a); }
  // ------------------------------------------------------------------ one frame
  step(dt) {
    if (this.state === 'count') this.count(dt);
    else this.t += dt;
    this.objects(dt);
    const n = Math.max(1, Math.ceil(dt / 0.0112)), h = dt / n;
    for (const c of this.cars) {
      if (c.kind === 'bot' || (c.kind === 'me' && (this.auto || c.done))) think(this, c, dt);
      c.near = this.obj.filter(q => q.live && Math.abs(q.s - c.s) < 70 + q.r); for (const q of this.extra) if (Math.abs(q.s - c.s) < 60) c.near.push(q);
    }
    if (this.state !== 'count') for (let k = 0; k < n; k++) { for (const c of this.cars) if (c.local) this.drive(c, h); this.jostle(h); }
    for (const c of this.cars) { if (!c.local) this.follow(c, dt); this.weapons(c, dt); this.pose(c, dt); }
    this.shots(dt); this.flyMissiles(dt); this.fx(dt); this.ranks(); this.netOut(dt);
  }
  count(dt) {
    const hold = this.hold; if (hold) return; this.cT += dt; const n = 3 - Math.floor((this.cT - 1.4) / 0.9);
    if (n < this.cN && n <= 3) { this.cN = n; if (n > 0) { S.count(n); this.tell('count', n); } else { this.state = 'race'; S.go(); this.tell('count', 0); for (const c of this.cars) { c.v = 30; if (c.kind === 'me' && c.in.boost && !this.auto) { c.v = 110; c.padT = 0.8; this.tell('pop', 'PERFECT START'); this.bonus(100); } else if (c.kind === 'bot') c.v = 40 + 40 * this.R(); } } }
  }
  ranks() {
    const q = [...this.cars].sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.s - a.s)); q.forEach((c, i) => { if (c.place !== i) { if (c === this.me && this.state === 'race' && this.t > 4) this.tell('place', i, i < c.place); c.place = i; } });
  }
  // ------------------------------------------------------------------ driving
  drive(c, dt) {
    const F = this.T.at(c.s, c.F), T = F.T, K = F.K, I = c.in, tn = c.T, ctl = c.spin > 0 ? 0.35 : 1;
    // ---- speed
    c.padT = Math.max(0, c.padT - dt); c.launchT = Math.max(0, c.launchT - dt); c.hitT = Math.max(0, c.hitT - dt); c.spin = Math.max(0, c.spin - dt); c.mCool = Math.max(0, c.mCool - dt);
    const want = I.boost && !c.done && this.state === 'race'; c.boost = want && c.energy > (c.boost ? 0 : 8); if (c.boost) { c.energy = Math.max(0, c.energy - tn.drain * dt); c.wearAdd.plugs += dt * 0.02; } else c.energy = Math.min(100, c.energy + 5.5 * dt);
    let top = tn.top * F.vk * (c.band || 1) + c.draft * 16, acc = tn.acc; if (c.boost) { top += tn.boost; acc *= 2.1; } if (c.padT > 0) { top += 62; acc *= 3.4; } if (c.launchT > 0) { top = 380; acc = 260; } if (c.done) { top = 110; }
    if (c.v < top) c.v = Math.min(top, c.v + acc * clamp((top - c.v) / 46, 0.06, 1) * dt); else c.v += (top - c.v) * (c.done ? 0.9 : 1.15) * dt;
    const s0 = c.s; c.s += c.v * dt;
    // ---- across: up and right as the car sees them
    const [ux, uy] = c.up, [rx, ry] = c.right, flyV = 56, wallV = 42, sq = a => Math.sign(a) * Math.pow(Math.abs(a), 1.25);
    const ix = clamp(sq(I.x) * ctl + tn.pull * Math.sin(this.t * 2.2 + c.i), -1, 1), iy = sq(I.y) * ctl, k = 6.2 * tn.grip * (c.hitT > 0 ? 0.35 : 1);
    const tx = lerp(ix * flyV * rx + iy * flyV * ux, ix * wallV * rx, T), ty = lerp(ix * flyV * ry + iy * flyV * uy, ix * wallV * ry, T);
    // split into along the wall and off it, so the wall's pull only acts one way
    let vr = c.vx * rx + c.vy * ry, vu = c.vx * ux + c.vy * uy; const tr = tx * rx + ty * ry, tu = tx * ux + ty * uy;
    vr += (tr - vr) * k * dt;
    const d = Math.hypot(c.x, c.y), R = F.R - 1.15, hgt = d > 0.5 ? R - d : R, h0 = T > 0.5 ? Math.max(0, iy) * 7 : 0;
    vu += lerp((tu - vu) * k, (h0 - Math.max(-2, hgt)) * 46 - vu * 11, T) * dt;
    c.vx = rx * vr + ux * vu; c.vy = ry * vr + uy * vu;
    // the bends throw everyone outward
    const fl = lerp(0.3, 0.62, T) * c.v * c.v / (tn.grip * 0.5 + 0.5); c.vx += F.kx * fl * dt; c.vy -= F.ky * fl * dt * lerp(1, 0.4, T);
    c.x += c.vx * dt; c.y += c.vy * dt;
    // ---- the edge: a wall in a tunnel, a springy limit in open space
    let e = Math.hypot(c.x, c.y); const rim = K.rim;
    if (T < 0.4) { const lim = F.R - 4; if (e > lim) { const q = (e - lim), nx = c.x / e, ny = c.y / e; c.vx -= nx * q * 26 * dt; c.vy -= ny * q * 26 * dt; if (e > lim + 7) { c.x = nx * (lim + 7); c.y = ny * (lim + 7); } } }
    else if (e > R) {
      const nx = c.x / e, ny = c.y / e, out = c.vx * nx + c.vy * ny; c.x = nx * R; c.y = ny * R;
      if (out > 0) { c.vx -= nx * out * (out > 14 ? 1.35 : 1); c.vy -= ny * out * (out > 14 ? 1.35 : 1); if (out > 14) { this.thud(c, clamp(out / 60, 0.15, 0.7)); this.sparkle(c, 8, '#fff0d0'); c.wearAdd.tire += 0.02; } }
    }
    if (rim && T > 0.6) { const a = Math.atan2(c.x, -c.y); if (Math.abs(a) > rim - 0.1 && e > 4) { const b = Math.sign(a) * (rim - 0.1); c.x = Math.sin(b) * e; c.y = -Math.cos(b) * e; const out = (c.vx * Math.cos(b) + c.vy * Math.sin(b)) * Math.sign(a); if (out > 0) { c.vx -= Math.cos(b) * out * Math.sign(a) * 1.3; c.vy -= Math.sin(b) * out * Math.sign(a) * 1.3; } c.scrape = 0.15; c.v -= c.v * 0.1 * dt; } }
    if (c.scrape > 0) { c.scrape -= dt; if (rnd() < 0.5) this.sparkle(c, 1, '#ffe0a0'); }
    // which way is up: the middle of the tunnel, or the top of the sky
    const wantA = T > 0.45 && e > 2.5 ? Math.atan2(c.x, -c.y) : T > 0.45 ? c.ua : 0; c.ua = wrapA(c.ua + wrapA(wantA - c.ua) * (1 - Math.exp(-(T > 0.45 ? 11 : 2.6) * dt)));
    // ---- how the body leans
    c.bank = damp(c.bank, ix * lerp(0.75, 0.3, T) + clamp(vr / 90, -0.3, 0.3), 9, dt); c.nose = damp(c.nose, lerp(iy * 0.28, iy * 0.12, T) + (c.boost || c.padT > 0 ? 0.05 : 0), 8, dt); c.sway = damp(c.sway, clamp(vr / 150, -0.4, 0.4), 7, dt);
    // slipstream: tucked in behind another car
    let dr = 0; for (const o of this.cars) if (o !== c) { const g = o.s - c.s; if (g > 6 && g < 75 && Math.hypot(o.x - c.x, o.y - c.y) < 6) dr = 1; } c.draft = damp(c.draft, dr, dr ? 2.2 : 1.4, dt);
    c.wearAdd.oil += dt * 0.0028; c.wearAdd.tire += dt * T * 0.0022;
    this.touch(c, s0, F);
    if (c.s > this.T.L - 30) c.s = this.T.L - 30;
  }
  follow(c, dt) { // a car driven from another screen
    const q = c.q; if (!q) return; const age = Math.min(0.6, performance.now() / 1000 - q.at + 0.05), s = q.s + q.v * age; c.v = damp(c.v, q.v, 8, dt); if (Math.abs(s - c.s) > 120) c.s = s; else c.s += c.v * dt + (s - c.s) * (1 - Math.exp(-5 * dt));
    const x = q.x + q.vx * age, y = q.y + q.vy * age, k = 1 - Math.exp(-10 * dt); c.vx = (x - c.x) * k / Math.max(dt, 1e-3); c.vy = (y - c.y) * k / Math.max(dt, 1e-3); c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.ua = wrapA(c.ua + wrapA(q.ua - c.ua) * k); c.bank = damp(c.bank, q.bank, 8, dt); c.boost = q.boost; c.spin = Math.max(0, c.spin - dt); c.launchT = Math.max(0, c.launchT - dt); c.mCool = 1;
    this.T.at(c.s, c.F);
  }
  // where the car is in the world, and which way it points
  pose(c, dt) {
    const F = this.T.at(c.s, c.F); c.pos.copy(F.P).addScaledVector(F.r, c.x).addScaledVector(F.u, c.y); const [ux, uy] = c.up; c.u.copy(F.r).multiplyScalar(ux).addScaledVector(F.u, uy); c.t.copy(F.t);
    c.r.crossVectors(c.t, c.u).normalize(); c.shake *= Math.exp(-4.5 * dt); c.at0 = performance.now();
  }
  // ------------------------------------------------------------------ cars against cars: no damage, lots of shoving
  jostle(dt) {
    const A = this.cars; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
      const a = A[i], b = A[j]; if (a.done || b.done) continue; const ds = b.s - a.s, L = (a.T.L + b.T.L) * 0.5; if (Math.abs(ds) > L) continue;
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); const W = (a.T.w + b.T.w) * 0.5 + 0.3; if (d > W) continue; if (d < 0.05) { dx = 1; dy = 0; d = 1; } dx /= d; dy /= d;
      const ma = a.T.mass, mb = b.T.mass, close = (a.vx - b.vx) * dx + (a.vy - b.vy) * dy, pen = W - d;
      const push = (c, sgn, share) => { if (!c.local) return; c.x += dx * sgn * pen * share; c.y += dy * sgn * pen * share; };
      push(a, -1, mb / (ma + mb)); push(b, 1, ma / (ma + mb));
      const nose = Math.abs(ds) > L * 0.72 && Math.abs(a.v - b.v) > 4;
      if (nose) { const back = ds > 0 ? a : b, fr = ds > 0 ? b : a; if (back.v > fr.v) { const dv = (back.v - fr.v); if (fr.local) fr.v += dv * 0.45; if (back.local) back.v -= dv * 0.5; if (!(back.nb > this.t)) { back.nb = this.t + 0.4; this.clash(back, fr, clamp(dv / 60, 0.12, 0.8), dx, dy); } } }
      if (close > 0) {
        // a proper sideswipe: whoever was pushing harder wins it
        const J = close * 1.55 + 5, pa = (a.vx * dx + a.vy * dy) * ma * a.T.shove, pb = -(b.vx * dx + b.vy * dy) * mb * b.T.shove, hit = pa > pb ? b : a, by = hit === a ? b : a;
        const wa = J * mb / (ma + mb) * (pa > pb ? 0.6 : 1.3), wb = J * ma / (ma + mb) * (pa > pb ? 1.3 : 0.6);
        if (a.local) { a.vx -= dx * wa; a.vy -= dy * wa; } if (b.local) { b.vx += dx * wb; b.vy += dy * wb; }
        if (close > 9 && !(hit.nb > this.t)) { hit.nb = this.t + 0.35; const p = clamp(close / 70, 0.15, 1); if (hit.local) { hit.v *= 1 - 0.07 * p * by.T.shove * hit.T.steady; hit.hitT = 0.25 * p; } this.clash(by, hit, p, dx, dy); if (by === this.me && close > 20) { this.tell('pop', 'BUMP!'); this.bonus(20); } }
      }
    }
  }
  clash(a, b, p) { const q = V().addVectors(a.pos, b.pos).multiplyScalar(0.5); this.spray(q, Math.round(10 + p * 26), 30 + p * 40, '#fff4dc', a.t, a.v * 0.8); this.booms.push({ p: q, c: '#ffe8c0', r: 9, k: 1.1 * p + 0.3, life: 0.16, t: 0 }); for (const c of [a, b]) { this.thud(c, 0.25 + p * 0.55, true); c.wearAdd.dents += 0.03 * p; } if (this.net && !b.local && a.local) this.net.send({ t: 'b', i: b.i, p: +p.toFixed(2) }); }
  // shake and rumble for whoever felt it
  thud(c, p, metal) { c.shake = Math.min(1.5, c.shake + p); const near = c === this.me ? 1 : clamp(1 - Math.abs(c.s - this.me.s) / 220, 0, 1) * 0.5; if (near > 0.05) S.bump(p * near, metal, this.pan(c)); if (c === this.me) this.tell('rumble', p); }
  pan(c) { const m = this.me; if (c === m) return 0; const [rx, ry] = m.right; return clamp(((c.x - m.x) * rx + (c.y - m.y) * ry) / 20, -1, 1); }
  heard(q) { const d = Math.abs(q.s - this.me.s); return clamp(1 - d / 620, 0, 1); }
  // ------------------------------------------------------------------ things on the road
  objects(dt) {
    const t = this.t;
    for (const q of this.obj) {
      if (!q.live) continue; if (q.rotV !== undefined) q.rot += q.rotV * dt; else if (q.sp) q.rot += q.sp * dt; if (q.flash > 0) q.flash -= dt;
      if (q.free) { q.s += q.fs * dt; q.x += q.fx * dt; q.y += q.fy * dt; continue; }
      if (q.t === 'car') { const span = q.hi - q.lo, u = (((q.s0 - q.lo + q.vs * (t - q.s0 / 200)) % span) + span) % span; q.s = q.lo + u; q.k = smooth(Math.min(u, span - u) / 90); const R = this.T.at(q.s, this.F).R - q.h; q.a = q.a0 ?? (q.a0 = q.a); q.a = q.a0 + Math.sin(t * 0.5 + q.id) * 0.25; q.x = Math.sin(q.a) * R; q.y = -Math.cos(q.a) * R; }
      else if (q.walk) { const u = (((q.ph + q.walk * t) % q.span) + q.span) % q.span; q.x = u - q.span / 2; q.k = smooth(Math.min(u, q.span - u) / 12); if (q.t === 'alien') q.y = q.y0 + Math.abs(Math.sin(t * 5 + q.id)) * 0.7; }
      else if (q.t === 'comet') { const u = (((t + q.ph) / q.per) % 1) * 2 - 1; q.x = Math.cos(q.an) * u * 120 - Math.sin(q.an) * q.off; q.y = Math.sin(q.an) * u * 120 + Math.cos(q.an) * q.off; q.k = smooth((1 - Math.abs(u)) * 5); q.cv = 240 / q.per; }
      else if (q.t === 'arm') q.ang = q.ph + q.w * t * 1.7;
      else if (q.t === 'ast') { q.x = q.x0 + Math.sin(t * 0.3 + q.id) * q.dx; q.y = q.y0 + Math.cos(t * 0.27 + q.id) * q.dy; }
      else if (q.t === 'giant') { q.x = q.x0 + Math.sin(t * 0.12 + q.id) * 2; }
    }
    // loose rocks drift to whoever is nearest
    for (const q of this.extra) { q.life -= dt; q.s += q.fs * dt; q.x += q.fx * dt; q.y += q.fy * dt; q.fx *= 1 - 1.2 * dt; q.fy *= 1 - 1.2 * dt; q.rot += 3 * dt; if (q.life <= 0) q.live = false; }
    if (this.extra.some(q => !q.live)) this.extra = this.extra.filter(q => q.live);
    // rocks lean towards you as you come close
    const m = this.me; for (const L of [m.near || [], this.extra]) for (const q of L) if (q.t === 'rock' && q.live) { const ds = q.s - m.s, d = Math.hypot(q.x - m.x, q.y - m.y); if (ds > -6 && ds < 46 && d < 10) { const k = 1 - Math.exp(-7 * dt); q.x += (m.x - q.x) * k; q.y += (m.y - q.y) * k; } }
  }
  touch(c, s0, F) {
    const mine = c === this.me;
    for (const q of c.near) {
      if (!q.live || c.done) continue;
      const cross = q.s > s0 && q.s <= c.s;
      switch (q.t) {
        case 'launch': if (cross) { c.launchT = 1.7; c.energy = 100; if (mine) { S.launch(); this.tell('launch'); this.tell('rumble', 1); c.shake = 1.1; } break; } break;
        case 'finish': if (cross) this.finish(c); break;
        case 'zebra': break;
        case 'xend': if (cross && mine && this.polite) { this.bonus(200); this.tell('pop', 'POLITE DRIVER +200'); } break;
        case 'pad': if (cross) { const d = this.T.at(q.s, this.F).R * Math.abs(wrapA(Math.atan2(c.x, -c.y) - q.a)); if (d < 4 && Math.hypot(c.x, c.y) > this.F.R - 5) this.pad(c); } break;
        case 'ring': if (cross && Math.hypot(c.x - q.x, c.y - q.y) < q.r + 0.6) this.pad(c, true); break;
        case 'gate': if (cross) this.gate(c, q); break;
        case 'arm': if (cross) { const a = Math.atan2(c.x, -c.y), d = Math.min(Math.abs(wrapA(a - q.ang)), Math.abs(wrapA(a - q.ang - PI))) * Math.hypot(c.x, c.y); if (d < 2.3) { this.knock(c, 0.42, 0.9); const sg = Math.sign(q.w) || 1; c.vx += Math.cos(a) * 30 * sg; c.vy += Math.sin(a) * 30 * sg; this.smash(q, c); } } break;
        case 'flare': if (cross) { const a = Math.atan2(c.x, -c.y), h = this.T.at(q.s, this.F).R - Math.hypot(c.x, c.y); if (a * q.side > 0.06 && h < 10) { this.knock(c, 0.34, 0.8); c.vx -= Math.cos(a) * 34 * q.side; c.vy -= Math.sin(a) * 34 * q.side; this.spray(c.pos, 30, 60, '#ffd890', c.t, c.v * 0.7); c.wearAdd.dents += 0.05; if (mine) { S.sizzle(); this.tell('pop', 'TOO HOT!'); } } } break;
        default: {
          const long = q.t === 'haul' ? 6.5 : q.r, ds = q.s > c.s ? q.s - c.s : q.s < s0 ? s0 - q.s : 0; if (ds > long + (q.t === 'rock' ? 2 : 1.6)) break;
          let dx = c.x - q.x, dy = c.y - q.y, d = Math.hypot(dx, dy);
          if (q.t === 'haul') { const hx = q.v ? 17.5 : 16, hy = 7.5; if (Math.abs(dx) > hx + 1 || Math.abs(dy) > hy + 0.9) break; d = 0; if (Math.abs(dx) / hx > Math.abs(dy) / hy) { dx = Math.sign(dx); dy = 0; } else { dx = 0; dy = Math.sign(dy) || 1; } }
          else if (q.t === 'rock' || q.t === 'ammo' || q.t === 'cell' || q.t === 'letter') { if (d < q.r + (mine ? 2.9 : 2.2)) this.take(c, q); break; }
          else { if (d > q.r * (q.sc || 1) * 0.92 + 1.15) { if (q.big && mine && d < q.r + 5 && !q.near1 && ds === 0) { q.near1 = true; this.bonus(50); this.tell('pop', 'CLOSE SHAVE +50'); S.whoosh(); } break; } if (d < 0.01) { dx = 0; dy = 1; d = 1; } dx /= d; dy /= d; }
          this.ram(c, q, dx, dy);
        }
      }
    }
  }
  pad(c, ring) { c.padT = ring ? 1.25 : 1.0; c.energy = Math.min(100, c.energy + (ring ? 22 : 10)); if (c === this.me) { S.pad(ring); this.tell('pad'); c.shake += 0.16; } this.booms.push({ p: c.pos.clone(), c: '#ff9a3c', r: 16, k: 1, life: 0.3, t: 0 }); }
  knock(c, loss, sh) { c.v *= 1 - loss * c.T.steady; c.hitT = 0.3; this.thud(c, sh, true); c.wearAdd.dents += 0.07 * sh; if (c === this.me) this.tell('hit', sh); }
  // a car meets something solid
  ram(c, q, dx, dy) {
    if (q.hitBy === c.i && q.hitAt > this.t - 0.6) return; q.hitBy = c.i; q.hitAt = this.t; const mine = c === this.me;
    if (q.t === 'alien' || q.t === 'guard') { // nobody is ever hurt: they bounce, and so do you
      if (!q.free) { q.free = true; q.fs = c.v * 0.9 + 20; q.fx = -dx * 30 + rnd(-6, 6); q.fy = 26; q.rotV = 9; } c.v *= 0.86; this.thud(c, 0.35); if (mine) { S.boink(); this.polite = false; this.pts.bonus = Math.max(0, this.pts.bonus - 50); this.tell('pop', 'BOING! MIND THE ALIENS'); c.wearAdd.glass += 0.12; } return;
    }
    const away = (k, v) => { c.vx += dx * v; c.vy += dy * v; };
    if (q.big) { const loss = q.t === 'giant' ? 0.5 : 0.45; this.knock(c, loss, 1.1); const e = q.t === 'giant' ? q.r + 1.5 : 0; if (e) { c.x = q.x + dx * e; c.y = q.y + dy * e; } away(1, 46); this.spray(c.pos, 36, 55, '#ffffff', c.t, c.v * 0.5); q.flash = 0.3; if (q.t === 'haul' && mine) S.honk(); return; }
    // small things break on the bumper; bigger ones cost you more
    const heavy = q.t === 'ast' ? clamp(q.r / 6.6, 0.25, 1) : q.t === 'car' ? 0.6 : q.t === 'comet' ? 0.9 : q.t === 'sat' ? 0.5 : 0.65; this.knock(c, 0.12 + 0.24 * heavy, 0.35 + 0.55 * heavy); away(1, 12 + 24 * heavy); this.smash(q, c, true); if (mine) c.wearAdd.glass += 0.05;
  }
  gate(c, q) {
    const w = wedge(c.x, c.y), v = q.pat[w]; if (!v) return;
    if (v === 1) { this.pane(q, w, c); c.v *= 0.93; this.thud(c, 0.3); if (c === this.me) this.tell('hit', 0.2); if (this.net && c.local) this.net.send({ t: 'g', i: q.id, w }); return; }
    // solid: bounce towards the nearest way through
    this.knock(c, 0.5, 1.1); let dir = 1; for (let k = 1; k < 5; k++) { if (q.pat[(w + k) % 8] !== 2) { dir = 1; break; } if (q.pat[(w + 8 - k) % 8] !== 2) { dir = -1; break; } }
    const a = Math.atan2(c.x, -c.y), e = Math.hypot(c.x, c.y), n = a + dir * 0.5; c.x = Math.sin(n) * e; c.y = -Math.cos(n) * e; c.vx = Math.cos(n) * 26 * dir; c.vy = Math.sin(n) * 26 * dir; this.spray(c.pos, 30, 55, '#ffffff', c.t, c.v * 0.5);
  }
  pane(q, w, c) { // one wedge of glass goes
    if (q.pat[w] !== 1) return; q.pat[w] = 0; const F = this.T.at(q.s, this.F), a = w * PI / 4, n = q.rock ? 16 : 14, col = q.rock ? '#c8c0cc' : '#d8f4ff';
    for (let i = 0; i < n; i++) { const b = a + rnd(-0.38, 0.38), r = rnd(2, F.R - 1), p = V().copy(F.P).addScaledVector(F.r, Math.sin(b) * r).addScaledVector(F.u, -Math.cos(b) * r); this.bit(p, q.rock ? 'shard' : 'glass', rnd(0.4, 1.5), col, F.t, rnd(60, 190), 26); if (i % 2) this.spark(p, V().copy(F.t).multiplyScalar(rnd(40, 200)).addScaledVector(F.r, rnd(-30, 30)).addScaledVector(F.u, rnd(-30, 30)), rnd(0.3, 0.7), col); }
    const h = this.heard(q); if (h > 0.05) S.glass(h); if (c === this.me) { this.pts.blast += q.pts; }
  }
  take(c, q) {
    q.live = false; const mine = c === this.me;
    if (q.t === 'rock') { c.rocks++; if (mine) { this.pts.rocks++; this.chain = this.t - (this.lastRock || -9) < 0.7 ? (this.chain || 0) + 1 : 0; this.lastRock = this.t; S.rock(this.chain); c.energy = Math.min(100, c.energy + 1.2); this.tell('rock'); } for (let i = 0; i < (mine ? 5 : 2); i++) this.spark(c.pos, V().copy(c.t).multiplyScalar(c.v * 0.86).addScaledVector(c.r, rnd(-16, 16)).addScaledVector(c.u, rnd(-4, 18)), 0.35, '#c89aff'); }
    else if (q.t === 'ammo') { if (c.missiles < c.T.tubes) c.missiles++; else if (mine) this.bonus(50); if (mine) { S.pickup(); this.tell('pop', 'MISSILE'); } }
    else if (q.t === 'cell') { c.energy = 100; if (mine) { S.pickup(); this.tell('pop', 'FULL BOOST'); } }
    else if (q.t === 'letter') { if (!mine) { q.live = true; return; } this.letters |= 1 << q.i; S.letter(); this.bonus(100); this.tell('letter', q.i, this.letters); this.spray(c.pos, 24, 30, '#c89aff', c.t, c.v); }
  }
  // something comes apart
  smash(q, c, rammed) {
    if (!q.live) return; q.live = false; const F = this.T.at(q.s, this.F), p = V().copy(F.P).addScaledVector(F.r, q.x).addScaledVector(F.u, q.y), r = q.r || 5, tint = q.t === 'spire' ? '#b06cff' : q.t === 'comet' ? '#dff4ff' : q.tint || '#c8d4dc', fast = c ? c.v : 120;
    if (q.t === 'arm') { for (let i = -3; i <= 3; i++) { const e = i / 3.4 * F.R; this.bit(V().copy(F.P).addScaledVector(F.r, Math.sin(q.ang) * e).addScaledVector(F.u, -Math.cos(q.ang) * e), 'box', 1.5, '#ffb060', F.t, fast * rnd(0.5, 0.9), 26); } }
    const n = Math.round(clamp(r * 2.6, 6, 22)); for (let i = 0; i < n; i++) { const o = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(r * 0.6); this.bit(V().copy(p).add(o), q.t === 'car' || q.t === 'sat' ? (i % 3 ? 'box' : 'shard') : 'shard', r * rnd(0.12, 0.34), tint, F.t, fast * rnd(0.45, 0.95), 14 + r * 3, o); }
    this.spray(p, Math.round(14 + r * 5), 40 + r * 7, tint, F.t, fast * 0.6); this.booms.push({ p, c: q.t === 'spire' ? '#b06cff' : '#ffd8a0', r: 10 + r * 3.2, k: 1.6, life: 0.3, t: 0, ring: r * 2.4, n: F.t.clone() });
    const h = this.heard(q); if (h > 0.05) { S.boom(clamp(r / 7, 0.25, 1), h, 0); const near = clamp(1 - Math.abs(q.s - this.me.s) / 130, 0, 1); if (near > 0 && !rammed) { this.me.shake += near * 0.3 * clamp(r / 6, 0.3, 1); this.tell('rumble', near * 0.35); } }
    if (q.t === 'car') { if (h > 0.05) S.honk(h); this.pops = this.pops || []; this.pops.push({ p: p.clone(), v: V().copy(F.t).multiplyScalar(fast * 0.75).addScaledVector(F.u, 10), t: 0 }); } // the driver floats off in a bubble, waving
    for (let i = 0; i < (q.drop || 0); i++) this.extra.push({ t: 'rock', s: q.s, x: q.x + rnd(-2, 2), y: q.y + rnd(-2, 2), r: 1.1, fs: fast * 0.55, fx: rnd(-14, 14), fy: rnd(-14, 14), rot: rnd(6), live: true, life: 6 });
    if (c === this.me) { const pt = rammed ? Math.round(q.pts / 2) : q.pts; this.pts.blast += pt; if (pt >= 60) this.tell('pop', '+' + pt, 1); }
    if (this.net && c && c.local && q.id !== undefined) this.net.send({ t: 'k', i: q.id, c: c.i });
  }
  // ------------------------------------------------------------------ blasters and missiles
  // what the sights settle on
  aim(c) {
    let best = null, bs = 1e9; const tube = c.F.T > 0.5, test = (q, r) => { const ds = q.s - c.s; if (ds < 14 || ds > 640) return; const d = Math.hypot(q.x - c.x, q.y - c.y), lim = (tube ? 4.5 : 7) + r * 0.5 + ds * (tube ? 0.014 : 0.03); if (d > lim) return; const sc = d / lim + ds / 420; if (sc < bs) { bs = sc; best = q; } };
    for (const q of this.obj) if (q.live && !q.big && !q.free && (q.t === 'ast' || q.t === 'sat' || q.t === 'car' || q.t === 'comet' || q.t === 'tooth' || q.t === 'spire')) test(q, q.r);
    return best;
  }
  weapons(c, dt) {
    if (this.state === 'count' || c.done) { c.chargeT = -1; return; } c.fireT = Math.max(0, c.fireT - dt); c.flashT = Math.max(0, (c.flashT || 0) - dt);
    if (!c.local) return;
    if (c.chargeT < 0 && c.in.fire && c.fireT <= 0) { c.chargeT = 0; if (c === this.me) S.charge(c.T.charge); }
    if (c.chargeT >= 0) { c.chargeT += dt; if (c.chargeT >= c.T.charge) { c.chargeT = -1; c.fireT = c.T.reload; this.fire(c); } }
    if (c.in.missile && c.mCool <= 0 && c.missiles > 0) { c.in.missile = false; c.mCool = 0.7; c.missiles--; this.launch(c); } else if (c.in.missile && c === this.me && c.missiles <= 0 && c.mCool <= 0) { c.mCool = 0.5; S.empty(); this.tell('pop', 'NO MISSILES'); c.in.missile = false; }
  }
  fire(c, q = this.aim(c), far) {
    c.flashT = 0.09; const ds = q ? q.s - c.s : 0, tt = q ? Math.max(0.02, ds / WEAPON_V) : 1, [ux, uy] = c.up, [rx, ry] = c.right, w = c.T.w * 0.5; if (c === this.me) { S.laser(); c.shake += 0.07; this.tell('rumble', 0.08); } else { const h = this.heard(c); if (h > 0.3) S.laser(h * 0.4); }
    for (const sd of [-1, 1]) { const x = c.x + rx * w * sd + ux * 0.1, y = c.y + ry * w * sd + uy * 0.1; this.bolts.push({ c, s: c.s + 3, s0: c.s + 3, x, y, vx: q ? (q.x - x) / tt : 0, vy: q ? (q.y - y) / tt : 0, v: WEAPON_V + c.v, life: 0.72, q, lead: sd < 0, pw: c.T.power, ghost: far }); }
    if (this.net && c.local) this.net.send({ t: 'z', i: c.i, q: q && q.id !== undefined ? q.id : -1 });
  }
  shots(dt) {
    for (const b of this.bolts) {
      b.life -= dt; const s0 = b.s; b.s += b.v * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.life <= 0) { b.dead = true; continue; } if (b.ghost) { if (b.q && !b.q.live && b.s > b.q.s) b.dead = true; continue; }
      const F = this.T.at(b.s, this.F); if (F.T > 0.6) { const e = Math.hypot(b.x, b.y), m = F.R - 0.8; if (e > m) { b.x *= m / e; b.y *= m / e; } }
      for (const q of this.obj) {
        if (!q.live || q.s < s0 - q.r || q.s > b.s + q.r) continue; const d = Math.hypot(q.x - b.x, q.y - b.y);
        if (q.t === 'gate') { if (q.s < s0 || q.s > b.s) continue; const w = wedge(b.x, b.y), v = q.pat[w]; if (v === 1) { this.pane(q, w, b.c); if (this.net) this.net.send({ t: 'g', i: q.id, w }); b.dead = true; break; } if (v === 2) { this.ping(b, q); b.dead = true; break; } continue; }
        if (q.t === 'arm') { if (q.s < s0 || q.s > b.s) continue; const a = Math.atan2(b.x, -b.y), dd = Math.min(Math.abs(wrapA(a - q.ang)), Math.abs(wrapA(a - q.ang - PI))) * Math.hypot(b.x, b.y); if (dd < 4) { this.hurt(q, b); b.dead = true; break; } continue; }
        if (q.t === 'alien' || q.t === 'guard') { if (d < q.r + 0.6 && !q.free) { q.flash = 0.5; if (b.c === this.me) S.tink(); b.dead = true; break; } continue; } // it bounces off their bubble
        if (q.t === 'giant') { if (d < q.r * 0.9) { this.ping(b, q); b.dead = true; break; } continue; }
        if (q.t === 'haul') { if (Math.abs(q.x - b.x) < 17 && Math.abs(q.y - b.y) < 7.5) { this.ping(b, q); b.dead = true; break; } continue; }
        if (['ast', 'sat', 'car', 'comet', 'tooth', 'spire'].includes(q.t) && d < q.r * (q.sc || 1) + 1.1) { this.hurt(q, b); b.dead = true; break; }
      }
      if (b.dead) continue;
      for (const o of this.cars) if (o !== b.c && !o.done && o.s > s0 - 2 && o.s < b.s + 2 && Math.hypot(o.x - b.x, o.y - b.y) < 2.1) { b.dead = true; if (o.local) { o.v *= 0.985; o.shake += 0.22; } this.spray(o.pos, 8, 40, '#ffe0b0', o.t, o.v); if (o === this.me) { S.bump(0.25, true, 0); this.tell('rumble', 0.2); } break; }
    }
    this.bolts = this.bolts.filter(b => !b.dead);
  }
  spot(b) { const F = this.T.at(b.s, this.F); return V().copy(F.P).addScaledVector(F.r, b.x).addScaledVector(F.u, b.y); }
  ping(b, q) { b.s = q.t === 'giant' ? q.s - q.r * 0.8 : q.s - 1; const p = this.spot(b); this.spray(p, 10, 50, '#fff0d8', this.F.t, 20); this.booms.push({ p, c: '#ffc080', r: 14, k: 0.9, life: 0.14, t: 0 }); q.flash = 0.15; if (b.lead) { const h = this.heard(q); if (h > 0.2) S.tink(h); } }
  hurt(q, b) { q.hp -= b.pw; q.flash = 0.16; b.s = q.s; const p = this.spot(b); this.spray(p, 10, 60, '#fff0d8', this.F.t, 40); this.booms.push({ p, c: '#ffc080', r: 16, k: 1, life: 0.14, t: 0 }); if (q.hp <= 0) this.smash(q, b.c); else { q.fx0 = 1; if (b.lead) S.tink(this.heard(q) * 0.6); } }
  launch(c, tgt, far) {
    if (tgt === undefined) { // the nearest car ahead, or whatever's in the sights
      tgt = null; let bd = 900; for (const o of this.cars) { const d = o.s - c.s; if (o !== c && !o.done && d > 8 && d < bd) { bd = d; tgt = o; } } if (!tgt) tgt = this.aim(c);
    }
    const [ux, uy] = c.up; this.missiles.push({ c, q: tgt, s: c.s + 2, x: c.x + ux * 1.5, y: c.y + uy * 1.5, v: c.v + 40, life: 6, t: 0, ghost: far, pos: V(), tr: [] }); const h = c === this.me ? 1 : this.heard(c) * 0.7; if (h > 0.1) S.missile(h); if (c === this.me) { c.shake += 0.2; this.tell('rumble', 0.3); }
    if (this.net && c.local) this.net.send({ t: 'm', i: c.i, q: tgt ? (tgt instanceof Car ? 'c' + tgt.i : 'o' + tgt.id) : '' });
  }
  flyMissiles(dt) {
    let warn = false;
    for (const m of this.missiles) {
      m.t += dt; m.life -= dt; m.v = Math.min(m.v + 420 * dt, 390); const s0 = m.s; m.s += m.v * dt; const q = m.q, alive = q && (q instanceof Car ? !q.done : q.live);
      if (alive) { const ds = q.s - m.s, sp = ds < 60 ? 46 : 70, dx = q.x - m.x, dy = q.y - m.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, sp * dt / d); m.x += dx * k; m.y += dy * k; if (q === this.me) warn = true; if (q instanceof Car && ds < 0 && ds > -30) m.v = Math.max(m.v, q.v + 30); if (q.s <= m.s + 3 && q.s >= s0 - 3) { if (d < (q instanceof Car ? 2 : q.r) + 3.4) { this.burst(m, q); continue; } if (q instanceof Car) { m.q = null; if (q === this.me) { this.tell('pop', 'DODGED! +100'); this.bonus(100); } } } }
      if (m.life <= 0 || m.s > this.T.L - 40) { this.burst(m, null); continue; } const F = this.T.at(m.s, this.F); if (F.T > 0.6) { const e = Math.hypot(m.x, m.y), R = F.R - 1.2; if (e > R) { m.x *= R / e; m.y *= R / e; } } m.pos.copy(F.P).addScaledVector(F.r, m.x).addScaledVector(F.u, m.y); m.dir = F.t.clone(); m.tr.push(m.pos.clone()); if (m.tr.length > 14) m.tr.shift();
      if (!alive) for (const o of this.obj) if (o.live && !o.big && ['ast', 'sat', 'car', 'comet', 'tooth', 'spire'].includes(o.t) && Math.abs(o.s - m.s) < 8 && Math.hypot(o.x - m.x, o.y - m.y) < o.r + 2) { this.burst(m, o); break; }
    }
    this.missiles = this.missiles.filter(m => !m.dead); if (warn !== !!this.warned) { this.warned = warn; this.tell('warn', warn); }
  }
  burst(m, q) {
    m.dead = true; const p = m.pos.clone(), F = this.T.at(m.s, this.F), f = q instanceof Car ? q.v : 120; this.spray(p, 60, 80, '#ffd090', F.t, f * 0.9); this.booms.push({ p, c: '#ffb060', r: 46, k: 2.6, life: 0.45, t: 0, ring: 22, n: F.t.clone() }); const h = this.heard(m); if (h > 0.05) S.boom(1, h, 0);
    if (q instanceof Car) { if (q.local) { q.v *= 1 - 0.42 * q.T.steady; q.spin = 1.0; q.spinD = rnd() < 0.5 ? -1 : 1; q.hitT = 0.5; const a = rnd(TAU); q.vx += Math.cos(a) * 24; q.vy += Math.sin(a) * 24; } else q.spin = 1; this.thud(q, 1.2, true); if (q === this.me) this.tell('hit', 1); else if (m.c === this.me) { this.bonus(150); this.tell('pop', 'DIRECT HIT +150'); } }
    else if (q && q.live && !m.ghost) this.smash(q, m.c);
  }
  // ------------------------------------------------------------------ bits, sparks and light
  bit(p, shape, sz, col, t, fwd, sp, o) { if (this.bits.length > 200) this.bits.shift(); this.bits.push({ p, shape, sz, c: new THREE.Color(col), v: V().copy(t).multiplyScalar(fwd).add(o ? V().copy(o).normalize().multiplyScalar(sp * rnd(0.5, 1.3)) : V(rnd(-sp, sp), rnd(-sp, sp), rnd(-sp, sp))), ax: V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), a: rnd(6), w: rnd(2, 9), life: rnd(1.1, 2.4), t: 0 }); }
  spark(p, v, life, col) { if (this.sparks.length > 900) this.sparks.shift(); this.sparks.push({ p: p.clone(), v, life, t: 0, c: new THREE.Color(col) }); }
  spray(p, n, sp, col, t, fwd) { for (let i = 0; i < n; i++) { const v = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(sp * Math.pow(Math.random(), 0.6)); v.addScaledVector(t, fwd * rnd(0.5, 1.05)); this.spark(p, v, rnd(0.25, 0.95), i % 4 ? col : '#ffffff'); } }
  sparkle(c, n, col) { const p = V().copy(c.pos).addScaledVector(c.u, -0.9); for (let i = 0; i < n; i++) this.spark(p, V().copy(c.t).multiplyScalar(c.v * rnd(0.6, 0.95)).addScaledVector(c.r, rnd(-14, 14)).addScaledVector(c.u, rnd(0, 20)), rnd(0.2, 0.5), col); }
  fx(dt) {
    for (const a of this.sparks) { a.t += dt; a.p.addScaledVector(a.v, dt); } this.sparks = this.sparks.filter(a => a.t < a.life);
    for (const a of this.bits) { a.t += dt; a.p.addScaledVector(a.v, dt); a.a += a.w * dt; } this.bits = this.bits.filter(a => a.t < a.life);
    for (const a of this.booms) { a.t += dt; } this.booms = this.booms.filter(a => a.t < a.life);
    if (this.pops) { for (const a of this.pops) { a.t += dt; a.p.addScaledVector(a.v, dt); } this.pops = this.pops.filter(a => a.t < 4); }
  }
  bonus(n) { this.pts.bonus += n; }
  finish(c) { if (c.done) return; c.done = this.t - clamp((c.s - this.C.finish) / Math.max(60, c.v), 0, 0.05); this.ranks(); if (c === this.me) { S.finish(c.place === 0); this.state = 'race'; this.tell('finish', c.place); } else this.tell('rivalDone', c); if (this.net && c.local) this.net.send({ t: 'f', i: c.i, at: +c.done.toFixed(4) }); }
  total() { const p = this.pts; return { rocks: p.rocks, rockPts: p.rocks * 10, blast: p.blast, bonus: p.bonus, place: this.C.rivals ? PLACE_PTS[this.me.place] : 0 }; }
  // ------------------------------------------------------------------ racing with friends
  netOut(dt) {
    if (!this.net || (this.sendT += dt) < 1 / 15) return; this.sendT = 0; const f = (v, n = 2) => +v.toFixed(n);
    this.net.send({ t: 'p', at: f(this.t), c: this.cars.filter(c => c.local).map(c => [c.i, f(c.s, 1), f(c.x), f(c.y), f(c.v, 1), f(c.vx, 1), f(c.vy, 1), f(c.ua), f(c.bank), (c.boost || c.padT > 0 ? 1 : 0) | (c.launchT > 0 ? 2 : 0)]) });
  }
  netIn(m) {
    const num = v => typeof v === 'number' && Number.isFinite(v), car = i => { const c = this.cars[i]; return c && !c.local ? c : null; };
    if (m.t === 'p' && Array.isArray(m.c)) for (const a of m.c) { if (!Array.isArray(a) || !a.every(num)) continue; const c = car(a[0]); if (c) { c.q = { s: clamp(a[1], 0, this.T.L), x: clamp(a[2], -60, 60), y: clamp(a[3], -60, 60), v: clamp(a[4], 0, 500), vx: clamp(a[5], -90, 90), vy: clamp(a[6], -90, 90), ua: a[7], bank: clamp(a[8], -2, 2), boost: !!(a[9] & 1), at: performance.now() / 1000 }; if (a[9] & 2 && c.launchT <= 0) c.launchT = 0.3; } }
    if (m.t === 'k') { const q = this.obj[m.i]; if (q && q.live && !q.big) this.smash(q, car(m.c)); }
    if (m.t === 'g') { const q = this.obj[m.i]; if (q && q.t === 'gate' && m.w >= 0 && m.w < 8) this.pane(q, m.w, null); }
    if (m.t === 'z') { const c = car(m.i); if (c) this.fire(c, this.obj[m.q] || null, true); }
    if (m.t === 'm') { const c = car(m.i), q = String(m.q || ''), tg = q[0] === 'c' ? this.cars[+q.slice(1)] : q[0] === 'o' ? this.obj[+q.slice(1)] : null; if (c) this.launch(c, tg || null, true); }
    if (m.t === 'b') { const c = this.cars[m.i]; if (c && c.local && num(m.p)) { c.v *= 1 - 0.05 * clamp(m.p, 0, 1); this.thud(c, 0.25 + 0.4 * clamp(m.p, 0, 1), true); } }
    if (m.t === 'f') { const c = car(m.i); if (c && !c.done && num(m.at)) { c.done = m.at; this.ranks(); this.tell('rivalDone', c); } }
  }
}
