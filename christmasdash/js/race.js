// Christmas Dash: sleigh races. A loop of glowing rings through a town, a
// rival from a Christmas story somewhere in the world (and Jingle the elf on
// his toboggan), a 3-2-1 start and a finish through the first ring again.
//
// Rivals follow a smooth line through the rings. They ease off when they're
// far ahead and push when they're behind, so the race stays close; in the
// last stretch they fly their own true speed.
import { THREE, Geo, T, haloTexture } from './gfx.js';
import { makeRacer } from './rivals.js';
import { S } from './audio.js';
import { clamp, lerp, damp, angDiff } from './util.js';

// each course: which town, who you race, how fast they are, and the shape of the loop
export const RACES = {
  pole: { town: 3, name: 'Mrs. Claus\'s Loop', rival: 'mrs', speed: 25, intro: 'Mrs. Claus has her own sleigh, and she is not slow. Once round the North Pole, through every ring!', shape: { cx: 0, cz: 30, rx: 150, rz: 125, lobes: 3, amp: 22, ph: 0.4, h: 24, hw: 9, n: 12 } },
  coast: { town: 0, name: 'The Yule Goat', rival: 'goat', speed: 27, intro: 'Long before Santa, the Yule Goat brought presents in Sweden and Norway. Tonight he has a tomte on his back and wants a race round Candy Cane Corner.', shape: { cx: 0, cz: -40, rx: 195, rz: 140, lobes: 2, amp: 28, ph: 1.2, h: 22, hw: 8, n: 14 } },
  mountain: { town: 1, name: 'The Frost Troika', rival: 'troika', speed: 28, intro: 'Grandfather Frost drives three white horses, side by side, with a bell over the middle one. Race him round Sugar Plum Village!', shape: { cx: -40, cz: 0, rx: 140, rz: 150, lobes: 3, amp: 18, ph: 2.1, h: 22, hw: 10, n: 13 } },
  country: { town: 2, name: 'Befana\'s Rooftops', rival: 'befana', speed: 29, intro: 'In Italy, La Befana flies her broom over the rooftops with a sack of sweets. She says she can beat a sleigh. Low and fast over Gingerbread City!', shape: { cx: 30, cz: 0, rx: 165, rz: 115, lobes: 4, amp: 16, ph: 0.7, h: 11, hw: 4, n: 16 } },
  krampus: { town: 1, name: 'Krampus Run', rival: 'krampus', speed: 24.8, secret: true, intro: 'Krampus, the shaggy helper of St. Nicholas, grumbles that sleighs are slow. Up the mountain and back, if you dare!', shape: { cx: -20, cz: -125, rx: 80, rz: 155, lobes: 2, amp: 18, ph: 0.2, h: 16, hw: 6, n: 15 } },
};
const RING_R = 7.5, PASS = 10;

function hoop(r, seed, cols, finish) {
  const g = new Geo(seed, 0); g.torus(r, 0.45, 6, 32, finish ? '#f4e8c8' : '#ffd860', T(0, 0, 0));
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; g.ball(0.6, 0, finish ? (i % 2 ? '#1a1a2a' : '#f4f1ea') : cols[i % cols.length], T(Math.cos(a) * r, Math.sin(a) * r, 0)); }
  return g.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15), fog: false }), false);
}
const halo = (color, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; };

export class Race {
  constructor(F, key, o = {}) {
    this.F = F; this.G = F.G; this.key = key; this.def = RACES[key]; this.o = o;
    this.objs = []; this.t = 0; this.state = 'ready'; this.next = 0; this.done = false;
    this.k = o.level || 1; this.laps = this.def.laps || 2;
  }
  add(o) { this.F.scene.add(o); this.objs.push(o); return o; }
  // ---------------------------------------------------------------- the course
  build() {
    const F = this.F, sh = this.def.shape, top = (x, z) => Math.max(Math.max(F.town.H(x, z), F.def.style === 'coast' ? 0 : -3), F.obstacleHeight(x, z));
    const pts = [];
    for (let i = 0; i < sh.n; i++) {
      const a = i / sh.n * Math.PI * 2 + sh.ph, r = 1 + Math.sin(a * sh.lobes + sh.ph * 2) * sh.amp / Math.max(sh.rx, sh.rz);
      const x = sh.cx + Math.cos(a) * sh.rx * r, z = sh.cz + Math.sin(a) * sh.rz * r;
      pts.push(new THREE.Vector3(x, top(x, z) + sh.h + Math.sin(a * 3) * sh.hw, z));
    }
    // lift any stretch that would scrape a roof, a tree-topped hill or a tower
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      let need = 0;
      for (let k = 1; k < 10; k++) { const u = k / 10, x = lerp(a.x, b.x, u), z = lerp(a.z, b.z, u), y = lerp(a.y, b.y, u); need = Math.max(need, top(x, z) + 9 - y); }
      if (need > 0) { a.y += need; b.y += need; }
    }
    // the sleigh won't climb past 175 m, so keep every ring well under that
    for (const q of pts) q.y = Math.min(q.y, 155);
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    // arc length along the line, so rivals move at a steady speed
    const N = 800; this.samples = []; let L = 0, prev = this.curve.getPoint(0);
    for (let i = 0; i <= N; i++) { const p = this.curve.getPoint(i / N); L += p.distanceTo(prev); prev = p; this.samples.push(L); }
    this.L = L;
    this.ringS = pts.map((_, k) => this.sAtT(k / pts.length));
    this.pts = pts;
    const cols = ['#ff5050', '#60ff90', '#60a0ff', '#ffd040'];
    this.rings = pts.map((p, i) => {
      const grp = new THREE.Group(); grp.position.copy(p);
      const ring = hoop(RING_R, 900 + i, cols, i === 0); grp.add(ring);
      const h = halo(new THREE.Color(0.9, 0.7, 0.3), 13); grp.add(h);
      // rings face along the course
      const tan = this.curve.getTangent(i / pts.length); grp.lookAt(p.clone().add(tan));
      this.add(grp); return { grp, ring, h, p };
    });
  }
  sAtT(t) { const N = this.samples.length - 1; return this.samples[Math.round(clamp(t, 0, 1) * N)]; }
  tAtS(s) {
    s = ((s % this.L) + this.L) % this.L;
    const A = this.samples; let lo = 0, hi = A.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] < s) lo = m; else hi = m; }
    const f = (s - A[lo]) / Math.max(1e-6, A[hi] - A[lo]);
    return (lo + f) / (A.length - 1);
  }
  posAt(s, lane = 0, out = new THREE.Vector3()) {
    const t = this.tAtS(s); out.copy(this.curve.getPoint(t));
    if (lane) { const tan = this.curve.getTangent(t); out.x += -tan.z * lane; out.z += tan.x * lane; }
    return out;
  }
  // ---------------------------------------------------------------- start
  start() {
    const F = this.F;
    this.build();
    // the racers: the story's rival and Jingle on his toboggan
    const lv = this.k;
    // (racing friends online: no computer racers, each sleigh in its own lane)
    this.rivals = this.o.noRivals ? [] : [
      { ...makeRacer(this.def.rival), base: this.def.speed * lv, lane: -8, s: -16, seed: 1.3 },
      { ...makeRacer('elf'), base: (this.def.speed - 2.5) * lv, lane: 8, s: -18, seed: 4.1 },
    ];
    this.rivals.forEach(r => { r.obj.scale.setScalar(1); this.add(r.obj); r.yaw = 0; r.bank = 0; r.pitch = 0; r.fin = 0; r.v = 0; r.glow = halo(new THREE.Color(1.2, 1.0, 0.6), 7); r.glow.position.y = 1.5; r.obj.add(r.glow); });
    // Santa on the line, between them
    const ln = this.o.lane || 0, p = this.posAt(-26, ln), q = this.posAt(-20, ln);
    F.pos.copy(p); F.yaw = Math.atan2(-(q.x - p.x), -(q.z - p.z)); F.pitch = 0; F.bank = 0; F.speed = 0; F.hold = true; F.applyRig(); F.snapDeer();
    this.rivals.forEach(r => this.placeRival(r, 0));
    this.state = this.o.wait ? 'wait' : 'count'; this.t = 0; this.shown = -1;
    this.G.ui.toast(this.def.name, 2.5);
  }
  // online: everyone is on the line, start the countdown
  go() { if (this.state === 'wait') { this.state = 'count'; this.t = 0; this.shown = -1; } }
  placeRival(r, dt) {
    const p = this.posAt(r.s, r.lane), ahead = this.posAt(r.s + 6, r.lane);
    const d = ahead.sub(p), yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    const turn = dt > 0 ? angDiff(r.yaw, yaw) / dt : 0;
    r.yaw = dt > 0 ? r.yaw + angDiff(r.yaw, yaw) * Math.min(1, dt * 6) : yaw; r.pitch = dt > 0 ? damp(r.pitch, pitch, 4, dt) : pitch;
    r.bank = damp(r.bank, clamp(-turn * 0.5, -0.6, 0.6), 3, dt || 1);
    r.obj.position.copy(p); r.obj.rotation.set(r.pitch, r.yaw, r.bank, 'YXZ');
  }
  // how far along the course Santa is (metres), from the next ring
  progress() {
    const n = this.rings.length, k = this.next;
    const lap = Math.floor(k / n), sNext = lap * this.L + this.ringS[k % n];
    const target = this.rings[k % n].p;
    const prev = k === 0 ? -26 : Math.floor((k - 1) / n) * this.L + this.ringS[(k - 1) % n];
    return Math.max(prev, sNext - this.F.pos.distanceTo(target));
  }
  // ---------------------------------------------------------------- every frame
  update(dt) {
    if (!this.rings) return;
    const F = this.F, G = this.G;
    const cw = F.camera.getWorldPosition(new THREE.Vector3());
    const n = this.rings.length;
    this.rings.forEach((r, i) => {
      const idx = this.next % n, nextUp = i === idx, soon = (i - idx + n) % n <= 2;
      r.grp.visible = this.state !== 'done';
      r.h.material.opacity = nextUp ? 1 : soon ? 0.35 : 0.12;
      r.ring.scale.setScalar(nextUp ? 1 + Math.sin(this.t * 6) * 0.06 : 0.9);
    });
    if (this.state === 'wait') { F.hold = true; G.ui.questChip('🏁 Waiting for everyone to get to the line…'); return; }
    if (this.state === 'count') {
      this.t += dt; F.hold = true;
      const c = 3 - Math.floor(this.t / 0.9);
      if (c !== this.shown) { this.shown = c; if (c > 0) { G.ui.countdown(String(c)); S.bell(null, 660, 0.7); } else { G.ui.countdown('GO!'); S.bell(null, 1320, 1); S.boost(); this.state = 'race'; this.t = 0; F.hold = false; F.speed = 30; } }
      this.rivals.forEach(r => r.tick(dt, 0));
      G.ui.questChip(`🏁 ${this.def.name}`);
      return;
    }
    if (this.state === 'race') {
      this.t += dt;
      const me = this.progress();
      // rivals
      for (const r of this.rivals) {
        if (r.fin) { r.s += r.base * dt; this.placeRival(r, dt); r.tick(dt, r.base); continue; }
        const total = this.L * this.laps, gap = r.s - me, late = r.s > total * 0.85;
        let k = gap > 0 ? 1 - Math.min(gap, 130) / 130 * 0.24 : 1 + Math.min(-gap, 160) / 160 * 0.32;
        if (late) k = lerp(k, 1, 0.7);
        const v = r.base * k * (1 + Math.sin(this.t * 0.7 + r.seed) * 0.05) * (this.t < 1.2 ? this.t / 1.2 : 1);
        r.v = v; r.s += v * dt; this.placeRival(r, dt); r.tick(dt, v);
        if (r.s >= total) { r.fin = this.t; if (!this.firstFin) { this.firstFin = r; G.ui.toast(`${r.name} crossed the line!`, 2.2); } }
      }
      // Santa through the rings, in order
      const k = this.next, target = this.rings[k % n];
      if (target && F.pos.distanceTo(target.p) < PASS) {
        S.bell(target.p, [784, 880, 988, 1047, 1175, 1319, 1568][k % 7], 1.1);
        for (let i = 0; i < 18; i++) F.sparks.emit(F.pos.x, F.pos.y, F.pos.z, (Math.random() - 0.5) * 8, Math.random() * 5, (Math.random() - 0.5) * 8, 0.6, 0.9, ['#ffd040', '#ff5050', '#60ff90'][i % 3], 0, 2);
        this.next++;
        if (k > 0 && k % n === 0 && this.next <= n * this.laps) { G.ui.toast(`Lap ${k / n + 1} of ${this.laps}!`, 1.8); }
        if (this.next > n * this.laps) { this.finish(); return; }
      }
      const place = this.o.place ? this.o.place(me) : 1 + this.rivals.filter(r => r.fin || r.s > me).length;
      this.place = place; this.prog = me;
      const left = n * this.laps + 1 - this.next, lapNow = Math.min(this.laps, Math.floor(Math.max(0, this.next - 1) / n) + 1);
      const who = G.run && G.run.player ? `${G.run.player} · ` : '';
      G.ui.questChip(`${who}🏁 Lap ${lapNow}/${this.laps} · ${fmtT(this.t)} · ${ord(place)}`);
      if (left === 1 && !this.lastToast) { this.lastToast = true; G.ui.toast('Last ring: the finish!', 2); }
      return;
    }
    if (this.state === 'done') { for (const r of this.rivals) { r.s += r.base * dt; this.placeRival(r, dt); r.tick(dt, r.base); } }
  }
  finish() {
    const G = this.G, F = this.F;
    this.state = 'done'; this.time = this.t;
    // racers still on the course: where they'd come in at their speed
    const me = this.t;
    this.rivals.forEach(r => { if (!r.fin) r.fin = me + Math.max(0.1, (this.L * this.laps - r.s) / Math.max(10, r.base)); });
    const place = 1 + this.rivals.filter(r => r.fin < me).length;
    this.place = place;
    S.fanfare(); if (place === 1) S.ho(null, 0.8);
    G.ui.countdown(this.o.noRivals ? 'Finish!' : place === 1 ? '1st!' : ord(place));
    G.ui.questChip(null);
    for (let i = 0; i < 60; i++) F.sparks.emit(F.pos.x, F.pos.y, F.pos.z, (Math.random() - 0.5) * 12, Math.random() * 8, (Math.random() - 0.5) * 12, 0.8, 1.4, ['#ffd040', '#ff5050', '#60ff90', '#60a0ff', '#ffffff'][i % 5], 0, 1);
    const res = { key: this.key, time: this.time, place, rivals: this.rivals.map(r => ({ name: r.name, time: r.fin })) };
    setTimeout(() => this.o.onDone && this.o.onDone(res), 1400);
  }
  end() { this.F.hold = false; this.objs.forEach(o => this.F.scene.remove(o)); this.objs = []; this.G.ui.questChip(null); }
  targetPos() { if (this.state === 'done' || !this.rings) return null; return this.rings[this.next % this.rings.length].p; }
}
export function fmtT(s) { const m = Math.floor(s / 60), x = s - m * 60; return `${m}:${x < 10 ? '0' : ''}${x.toFixed(1)}`; }
export const ord = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
