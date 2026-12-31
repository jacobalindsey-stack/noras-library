// Christmas Dash: the very end of the Midnight Run. Once the new year is up in lights,
// Mrs. Claus's quilt is yours to fly: round the clock, over the roofs, through the big
// glowing numbers, for as long as you like.
//
// Steer with the thumb (or the arrows): left and right turn, up climbs, down dives.
// A tap is a puff from the two rockets, which lifts her. Twelve lucky lanterns float
// about, one for each month. Roofs bounce, the clock goes BONG, the big tree rustles.
// Touch the snow anywhere to land (a tap takes off again), or press LAND and she takes
// herself down to the gold star in the square. With hands off she sinks gently and
// lands by herself, so the run always ends.
import { THREE, Geo, T, MAT, haloTexture } from './gfx.js';
import { S } from './audio.js';
import { playSong } from './music.js';
import { holdButton } from './input.js';
import { clamp, lerp, damp, smooth } from './util.js';
import { V, UP, TAU, wrapA, orient } from './sled.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const GPTS = { lantern: 50, year: 500, number: 100, zero: 300, roof: 25, square: 250 };
const EDGE = 165, TOP = 172, FLOOR = -0.45;
// where the lanterns float, as she sees it coming in: [turn round the clock, metres out, metres up]
const SPOTS = [[0, 72, 34], [1, 104, 56], [2, 62, 22], [3, 138, 80], [4, 86, 44], [5, 118, 104], [6, 70, 28], [7, 124, 92], [8, 60, 20], [9, 134, 66], [10, 88, 50], [11, 112, 30]];
const _p = V(), _o = V(), _l = V(), _u = V(), _f = V(), _m = new THREE.Matrix4();

// soft round lights in the air, sized in metres; they thin out close to, so flying through a crowd of them costs nothing
export function glowPoints(pos, col, metres, gfx, time) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, uniforms: { time, px: { value: innerHeight * gfx.pr * 0.5 * metres }, top: { value: innerHeight * gfx.pr * 0.16 }, map: { value: haloTexture() } },
    vertexShader: 'uniform float time, px, top; varying vec3 vC; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = max(-mv.z, 1.0); vC = color * (0.75 + 0.45 * sin(time * 7.0 + position.x * 1.7 + position.y * 2.3)) * smoothstep(2.0, 26.0, d); gl_PointSize = min(px * projectionMatrix[1][1] / d, top); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vC; void main(){ gl_FragColor = vec4(vC, texture2D(map, gl_PointCoord).a); }',
  }));
  m.frustumCulled = false; m.renderOrder = 8; return m;
}
function lanternGeo() {
  const g = new Geo(1800, 0.02);
  g.cyl(1.55, 1.15, 2.6, 8, '#ff8a2a', T(0, 0, 0)); g.cyl(1.0, 1.56, 0.7, 8, '#ffb84a', T(0, 1.62, 0)); g.cyl(1.17, 1.02, 0.3, 8, '#a83a10', T(0, -1.4, 0));
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; g.box(0.12, 2.5, 0.12, '#d85a18', T(Math.sin(a) * 1.36, 0, Math.cos(a) * 1.36, Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15)); }
  g.ball(0.4, 1, '#fff6c8', T(0, -1.5, 0)); return g.geometry();
}

export class Glide {
  constructor(run) {
    const W = run.W, fw = run.fwH, V0 = W.village; this.run = run; this.t = 0;
    this.h = this.camH = Math.atan2(fw.x, fw.z); this.sp = Math.hypot(run.flyV.x, run.flyV.z); this.vx = run.flyV.x; this.vz = run.flyV.z; this.vy = run.flyV.y;
    this.bank = 0; this.pit = 0; this.puffT = 0; this.puffs = 0; this.state = 'fly'; this.quiet = {}; this.side = []; this.through = {}; this.smokeT = 0;
    this.square = V().copy(W.plaza); this.floor = V0.y + FLOOR; this.home = Math.atan2(W.tower.x - W.plaza.x, W.tower.z - W.plaza.z);
    run.G.input.takeTaps(); // (taps from watching the fireworks don't count)
    // the lanterns
    const n = SPOTS.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    this.lan = SPOTS.map(([k, d, y], i) => { const a = k / 12 * TAU; return { i, p: V().copy(V0).addScaledVector(fw, -Math.cos(a) * d).addScaledVector(run.sideH, Math.sin(a) * d).add(_p.set(0, y, 0)), got: false }; });
    this.lan.forEach((L, i) => { pos.set([L.p.x, L.p.y, L.p.z], i * 3); col.set([1.1, 0.55, 0.16], i * 3); });
    this.mesh = new THREE.InstancedMesh(lanternGeo(), MAT.glow, n); this.mesh.frustumCulled = false; run.dyn.add(this.mesh);
    this.halo = glowPoints(pos, col, 13, run.G.gfx, { value: 0 }); run.dyn.add(this.halo);
    // the top of the mountain is too far away to see from down here
    W.cull.forEach(e => { e.off = Math.hypot(e.c.x - V0.x, e.c.z - V0.z) - e.r > 800; });
    // the crew run out into the square with their sparklers
    run.elves.slice(0, 10).forEach((o, i) => {
      const a = i / 10 * TAU + 0.3; o.e.position.set(this.square.x + Math.sin(a) * 11.5, this.floor, this.square.z + Math.cos(a) * 11.5); o.e.rotation.set(0, a + Math.PI, 0); o.s = run.s;
      const c = run.cull.find(e => e.o === o.e); if (c) { c.c.copy(o.e.position); c.max = 260; }
    });
    this.hud(); this.count();
    this.tell(0.1, 'The quilt is yours. Fly anywhere!', 2.7);
    this.tell(3.1, run.touch ? 'Thumb to steer · tap for a rocket puff' : run.G.input.pad && run.G.input.pad.on ? 'Stick to steer · A for a rocket puff' : '← → turn · ↑ ↓ climb and dive · Space puff', 3.2);
    this.tell(6.6, 'Catch the 12 lucky lanterns!', 2.8);
    this.tell(19, 'Can you fly through the numbers?', 2.8);
  }
  tell(at, text, sec) { (this.lines || (this.lines = [])).push({ at, text, sec }); }
  // ---------------------------------------------------------------- the buttons
  hud() {
    const r = this.run, b = r.jumpBtn; b.hidden = false; b.querySelector('span').textContent = 'PUFF';
    b.querySelector('path').setAttribute('d', 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2.500-7 1.500 1 2.300 2.300 2.500 4C12.500 8.500 12.800 5 12 2z');
    const L = this.landBtn = document.createElement('button'); L.className = 'orn ctl green sh-land'; L.style.setProperty('--d', '80px'); L.setAttribute('aria-label', 'Land');
    L.innerHTML = '<svg viewBox="0 0 24 24" fill="#fff"><path d="M10 3h4v8h5l-7 7-7-7h5zM4 19.500h16V22H4z"/></svg><span>LAND</span>'; r.el.appendChild(L);
    r.G.ui.hold.sledLand = holdButton(L, () => this.land());
    r.ballEl.hidden = false; r.ballEl.classList.remove('close'); r.ballEl.classList.add('lan'); r.el.classList.add('glide');
    r.el.querySelector('.sh-keys').textContent = '← → turn · ↑ climb · ↓ dive · Space puff · L land';
    const m = this.mark = document.createElement('div'); m.className = 'sh-mark'; m.hidden = true; m.innerHTML = '<svg viewBox="-30 -30 60 60"><path d="M27 0 13 -9V9z" fill="#ffe070" stroke="#5a1a00" stroke-width="2" stroke-linejoin="round"/></svg><span>🏮</span>'; r.el.appendChild(m);
  }
  count() { const k = this.lan.filter(L => L.got).length, r = this.run; r.ballEl.querySelector('span').textContent = `🏮 ${k} of 12`; r.ballBar.style.width = k / 12 * 100 + '%'; return k; }
  // an arrow at the edge of the screen to the nearest lantern that isn't in the picture (or, when they're all caught, to the square)
  point() {
    const r = this.run, cam = r.camera, left = this.lan.filter(L => !L.got), m = this.mark;
    let to = null, best = 1e9; for (const L of left) { const d = L.p.distanceToSquared(r.flyP); if (d < best) { best = d; to = L.p; } }
    if (!left.length) to = this.square;
    const c = _p.copy(to).applyMatrix4(cam.matrixWorldInverse), z = -c.z, ty = Math.tan(cam.fov * Math.PI / 360), tx = ty * cam.aspect, nx = c.x / (Math.max(z, 0.1) * tx), ny = c.y / (Math.max(z, 0.1) * ty);
    m.hidden = this.state !== 'fly' || this.t < 4 || r.ended || (z > 0 && Math.abs(nx) < 0.94 && Math.abs(ny) < 0.9); if (m.hidden) return;
    const a = Math.atan2(z > 0 ? ny : -0.25, z > 0 ? nx : Math.sign(c.x || 1)), x = 0.5 + Math.cos(a) * 0.5, y = 0.5 - Math.sin(a) * 0.5, pad = 34;
    const X = clamp(x * innerWidth, pad, innerWidth - pad), low = X > innerWidth - 150 ? 250 : cam.aspect < 1 ? 96 : 84; // (clear of the buttons and the counter)
    m.style.left = X + 'px'; m.style.top = clamp(y * innerHeight, 100, Math.max(130, innerHeight - low)) + 'px';
    m.firstChild.style.transform = `rotate(${-a}rad)`; const w = left.length ? '🏮' : '⭐'; if (m.lastChild.textContent !== w) m.lastChild.textContent = w;
  }
  // ---------------------------------------------------------------- the rockets, and coming down
  puff() {
    const r = this.run; if (r.ended || this.puffT > 0.55) return;
    if (this.state !== 'fly') { const up = this.state === 'down'; this.state = 'fly'; this.face(); if (up) { r.cheer(0.9); r.say('Up again!', 1.4); this.vy = 3; } }
    this.vy = Math.min(21, Math.max(this.vy, 0) + 15); this.puffT = 0.9; this.puffs++;
    S.rocket(null, 0.55); if (this.puffs % 5 === 1) r.cheer(0.7);
  }
  land() {
    const r = this.run; if (r.ended) return; if (this.state === 'down') { r.finish(); return; }
    if (this.state === 'land') { this.state = 'fly'; this.face(); r.say('Still flying!', 1.4); return; }
    this.state = 'land'; this.face(); r.say('Down to the square we go!', 2);
  }
  face() { const L = this.landBtn, k = this.state, F = { fly: ['LAND', 'M10 3h4v8h5l-7 7-7-7h5zM4 19.500h16V22H4z'], land: ['FLY', 'M12 3l7 8h-5v8h-4v-8H5z'], down: ['DONE', 'M9.500 19 3 12.500l2.500-2.500 4 4L18.500 5 21 7.500z'] }[k]; L.querySelector('span').textContent = F[0]; L.querySelector('path').setAttribute('d', F[1]); this.run.jumpBtn.classList.toggle('pulse', this.state === 'down'); }
  touchdown() {
    const r = this.run, p = r.flyP, near = Math.hypot(p.x - this.square.x, p.z - this.square.z) < 13;
    this.wait = this.state === 'land' ? 2.8 : 3.8; this.state = 'down'; this.downT = 0; this.face(); p.y = this.floor;
    S.thump(null, 0.7); S.snowSlide(null); r.G.buzz && r.G.buzz(20);
    for (let i = 0; i < 16; i++) { const a = Math.random() * TAU; r.W.puffs.emit(p.x, p.y + 0.3, p.z, Math.cos(a) * 5 + this.vx * 0.5, 1 + Math.random() * 2, Math.sin(a) * 5 + this.vz * 0.5, 0.9, 1.1, '#f4f8ff', 2, 3); }
    if (near && !this.starred) { this.starred = true; r.parts.square = 1; r.setScore(GPTS.square, 'RIGHT ON THE STAR! +250', null, true); S.fanfare(); r.cheer(1); }
    else { S.chime(); r.cheer(0.8); }
    setTimeout(() => { if (r.el && this.state === 'down' && !r.ended) r.say(r.touch ? 'Tap to fly again!' : 'Space to fly again!', 2.4); }, 700);
  }
  once(k, sec) { if (this.quiet[k] > this.t) return false; this.quiet[k] = this.t + sec; return true; }
  // ---------------------------------------------------------------- every step
  step(dt) {
    const r = this.run, W = r.W, V0 = W.village, p = r.flyP; this.t += dt; this.puffT -= dt;
    while (this.lines.length && this.t >= this.lines[0].at) { const L = this.lines.shift(); if (this.state === 'fly' && !(L.at > 15 && Object.keys(this.through).length)) r.say(L.text, L.sec); }
    if (!this.waltz && this.t > 28) { this.waltz = true; playSong('danube', { fade: 1.5, restart: true }); }
    const I = r.ended ? { sx: 0, sy: 0 } : r.steer(dt), soft = smooth(clamp(this.t / 1.4, 0, 1)), sx = I.sx * soft, sy = I.sy * soft; let turn = 0;
    if (this.state === 'fly') {
      turn = -sx * 1.15;
      // at the edge of the valley the wind brings her round
      const dx = V0.x - p.x, dz = V0.z - p.z, out = clamp((Math.hypot(dx, dz) - EDGE) / 26, 0, 1);
      if (out > 0) { const q = wrapA(Math.atan2(dx, dz) - this.h); if (Math.abs(q) > 1) { turn = lerp(turn, (this.wind || (this.wind = Math.sign(q))) * 1.3, out); if (this.once('edge', 14)) { r.say('The wind blows you home!', 2); S.whoosh(); } } else this.wind = 0; } else this.wind = 0;
      this.h += turn * dt;
      const sink = this.t < 6 ? 0 : -1.5, vy = sy > 0.05 ? sy * 6.5 : sy < -0.05 ? sy * 13 : sink, sp = 15.5 - (sy < 0 ? sy * 9 : sy * 2.5) + (this.puffT > 0 ? 6 : 0);
      this.vy = damp(this.vy, vy, 2.1, dt); this.vy = Math.min(this.vy, (V0.y + TOP - p.y) * 0.6);
      this.sp = damp(this.sp, sp, 1.5, dt); this.vx = Math.sin(this.h) * this.sp; this.vz = Math.cos(this.h) * this.sp;
    } else if (this.state === 'land') {
      // over the roofs to the square, then straight down onto the star, turning to look at the clock
      const dx = this.square.x - p.x, dz = this.square.z - p.z, d = Math.hypot(dx, dz), up = p.y - V0.y, go = Math.min(19, d * 0.9), k = 1 - Math.exp(-1.9 * dt);
      this.vx += (dx / (d || 1) * go - this.vx) * k; this.vz += (dz / (d || 1) * go - this.vz) * k; this.sp = Math.hypot(this.vx, this.vz);
      this.vy = damp(this.vy, d > 17 ? clamp((27 - up) * 0.7, -10, 9) : -clamp(up * 0.7, 2.6, 12), 2.6, dt);
      const q = wrapA((d > 15 ? Math.atan2(dx, dz) : this.home) - this.h); turn = clamp(q * 1.8, -1.5, 1.5); this.h += turn * dt;
    } else {
      this.downT += dt; const k = Math.exp(-2.4 * dt); this.vx *= k; this.vz *= k; this.sp *= k; this.vy = 0;
      if (this.downT > this.wait && !r.ended) r.finish();
    }
    this.h = wrapA(this.h);
    p.x += this.vx * dt; p.z += this.vz * dt; p.y += this.vy * dt;
    if (this.state !== 'down') { this.bumps(dt); if (p.y <= this.floor) this.touchdown(); }
    this.pickups(dt); this.numbers(); this.smoke(dt);
    // leaning into the turn, nose up or down, swinging a little under the quilt
    const down = this.state === 'down', sway = down ? 0 : Math.sin(this.t * 1.5) * 0.07;
    this.bank = damp(this.bank, down ? 0 : -turn * 0.42, 4, dt); this.pit = damp(this.pit, down ? 0 : clamp(this.vy * 0.028, -0.42, 0.42), 4, dt);
    const c = Math.cos(this.pit), fwd = _f.set(Math.sin(this.h) * c, Math.sin(this.pit), Math.cos(this.h) * c), up = _u.set(-Math.sin(this.h) * Math.sin(this.pit), c, -Math.cos(this.h) * Math.sin(this.pit)).applyAxisAngle(fwd, this.bank + sway);
    r.rig.position.copy(p); orient(p, up, fwd, 1, _m); r.rig.quaternion.setFromRotationMatrix(_m); r.body.rotation.set(0, 0, 0); r.body.position.y = 0;
    // the quilt breathes with the air, fills on a puff and settles once she's down
    const q = this.fill = damp(this.fill ?? 1, down ? 0.3 : 1 + clamp(this.vy * 0.008, -0.1, 0.14), down ? 1.6 : 5, dt), fl = down ? 0.01 : 0.025;
    r.quilt.scale.set(1 + (1 - q) * 0.15 + Math.sin(this.t * 2.1) * fl, q + Math.sin(this.t * 3.1) * fl, 1 + Math.sin(this.t * 2.6 + 1) * fl); r.quilt.position.set(0, 0, Math.min(0, q - 0.9) * 8.5);
  }
  // things you can bump into, all of them friendly
  bumps(dt) {
    const r = this.run, W = r.W, V0 = W.village, p = r.flyP, tw = W.tower;
    // the clock tower
    let dx = p.x - tw.x, dz = p.z - tw.z, d = Math.hypot(dx, dz) || 0.01;
    if (p.y < tw.y - 1 && d < 11) {
      p.x = tw.x + dx / d * 11; p.z = tw.z + dz / d * 11; this.slide(Math.atan2(dx, dz), dt);
      if (this.state === 'land') { p.x += dz / d * 9 * dt; p.z -= dx / d * 9 * dt; }
      if (this.once('bong', 1.4)) { S.strike(0.8); r.pop('BONG!', null, 'big'); }
    }
    // the New Year's ball on top
    const b = r.ballMesh.position; dx = p.x - b.x; dz = p.z - b.z; const dy = p.y + 1 - b.y; d = Math.hypot(dx, dy, dz) || 0.01;
    if (d < 11.5) { const k = 11.5 / d; p.set(b.x + dx * k, b.y + dy * k - 1, b.z + dz * k); this.slide(Math.atan2(dx, dz), dt); if (dy > 4) this.vy = Math.max(this.vy, 10); if (this.once('ball', 1)) { S.jingle(null, 1.4, 9); S.sparkle(null, 1.4); r.burstAt(_p.copy(p), 26, 2.2, 16, UP, 6); } }
    // the big tree
    dx = p.x - V0.x - 10; dz = p.z - V0.z + 10; d = Math.hypot(dx, dz) || 0.01; const tr = 9.5 * (1 - (p.y - V0.y) / 31) + 1.4;
    if (p.y < V0.y + 31 && d < tr) { p.x += dx / d * (tr - d); p.z += dz / d * (tr - d); this.slide(Math.atan2(dx, dz), dt); if (this.once('tree', 1.2)) { S.jingle(null, 1.2, 7); S.snowSlide(null); for (let i = 0; i < 14; i++) W.puffs.emit(p.x, p.y + Math.random() * 3, p.z, (Math.random() - 0.5) * 6, -Math.random() * 3, (Math.random() - 0.5) * 6, 0.7, 1.2, '#f4f8ff', 3, 1.5); } }
    // the roofs: boing
    for (const h of W.roofs) {
      const ex = p.x - h.x, ez = p.z - h.z; if (ex * ex + ez * ez > 160) continue;
      const cs = Math.cos(h.ry), sn = Math.sin(h.ry), lx = ex * cs - ez * sn, lz = ex * sn + ez * cs, hw = h.w / 2 + 0.9, hd = h.w * 0.4 + 0.9; if (Math.abs(lx) > hw || Math.abs(lz) > hd) continue;
      const top = V0.y + h.h + 4 * (1 - Math.abs(lz) / hd) + 0.1; if (p.y > top) continue;
      if (p.y < V0.y + h.h - 1.2) { // low down, against a wall: out the nearest side and up along it
        const px = hw - Math.abs(lx), pz = hd - Math.abs(lz), qx = px < pz ? (lx < 0 ? -hw : hw) : lx, qz = px < pz ? lz : (lz < 0 ? -hd : hd), nx = px < pz ? Math.sign(lx || 1) : 0, nz = px < pz ? 0 : Math.sign(lz || 1);
        p.x = h.x + qx * cs + qz * sn; p.z = h.z - qx * sn + qz * cs; this.slide(Math.atan2(nx * cs + nz * sn, -nx * sn + nz * cs), dt); this.vy = Math.max(this.vy, 8); if (this.once('wall', 0.8)) { S.sproing(null); S.snowSlide(null); } continue;
      }
      p.y = Math.min(top, p.y + 26 * dt + 0.02); this.vy = Math.max(this.vy, 12);
      if (this.once('roof', 0.7)) {
        S.boing(null); S.sproing(null); const first = !h.hit; h.hit = r; if (first) { r.parts.roofs++; r.setScore(GPTS.roof, 'BOING! +25'); } else r.pop('BOING!');
        for (let i = 0; i < 12; i++) W.puffs.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 9, 2 + Math.random() * 3, (Math.random() - 0.5) * 9, 0.7, 0.9, '#f4f8ff', 2, 3);
      }
    }
  }
  // turn along whatever she's brushed against instead of pushing at it
  slide(out, dt) { const q = wrapA(out - this.h), a = Math.abs(q); if (a > Math.PI / 2) this.h += Math.sign(q) * (a - Math.PI / 2 + 0.1) * Math.min(1, 7 * dt); }
  pickups() {
    const r = this.run, p = r.flyP, pos = this.halo.geometry.attributes.position, col = this.halo.geometry.attributes.color; this.halo.material.uniforms.time.value = this.t * 0.3;
    this.lan.forEach((L, i) => {
      if (L.got) return; const y = L.p.y + Math.sin(this.t * 0.9 + i * 1.7) * 1.3;
      const dx = p.x - L.p.x, dy = p.y + 2 - y, dz = p.z - L.p.z;
      if (dx * dx + dz * dz < 62 && Math.abs(dy) < 8 && !r.ended) {
        // caught: it shoots up and becomes a firework
        L.got = true; this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); col.setXYZ(i, 0, 0, 0); col.needsUpdate = true; r.parts.lanterns++; const k = this.count();
        r.setScore(GPTS.lantern, `${MONTHS[k - 1]}! +50`, null, k === 12); S.pick(k); S.sparkle(null, 1.2); r.burstAt(_p.copy(L.p), 18, 1.8, 14, UP, 5);
        r.rockets.push({ p: V().copy(L.p), v: V(this.vx * 0.8, 66, this.vz * 0.8), t: 0, life: 1.25, sz: 1.5 });
        if (k === 12) setTimeout(() => { if (!r.el) return; r.setScore(GPTS.year, 'TWELVE LUCKY MONTHS! +500', null, true); S.fanfare(); r.cheer(1); for (let j = 0; j < 6; j++) r.rockets.push({ p: V().copy(r.W.village).add(_p.set(Math.sin(j) * 70, 20, Math.cos(j) * 70)), v: V(0, 66 + j * 3, 0), t: -j * 0.22, life: 1.3 }); }, 700);
        else if (k === 6) r.say('Half the year caught!', 1.8);
        return;
      }
      pos.setXYZ(i, L.p.x, y, L.p.z); this.mesh.setMatrixAt(i, _m.makeRotationY(this.t * 0.5 + i).setPosition(L.p.x, y, L.p.z));
    });
    pos.needsUpdate = true; this.mesh.instanceMatrix.needsUpdate = true;
  }
  // through a number: it scatters and springs back. Through the middle of the nought: well flown
  numbers() {
    const r = this.run, Y = r.digits, p = r.flyP, fw = r.fwH, sd = r.sideH, D = r.C.letters; if (!Y) return;
    Y.from.forEach((c, k) => {
      const dx = p.x - c.x, dz = p.z - c.z, s = dx * fw.x + dz * fw.z, was = this.side[k]; this.side[k] = s; if (was === undefined || (was < 0) === (s < 0) || Math.abs(s - was) > 6) return;
      const x = Math.abs(dx * sd.x + dz * sd.z), y = Math.abs(p.y + 2 - c.y); if (x > Y.gap / 2 || y > Y.H * 0.52) return;
      const hole = D[k] === '0' && x < Y.H * 0.17 && y < Y.H * 0.3, first = !this.through[k], h0 = hole && !this.holed; this.through[k] = true;
      Y.hit[k] = { t: Y.t, k: hole ? 0.25 : 1 }; S.sparkle(null, 1.6); S.whoosh();
      if (h0) { this.holed = true; r.parts.hole = 1; r.setScore(GPTS.zero, 'RIGHT THROUGH THE MIDDLE! +300', null, true); S.newThing(); r.cheer(1); }
      else if (first) r.setScore(GPTS.number, `Through the ${D[k]}! +100`, null, true);
    });
  }
  // chimneys smoking down below
  smoke(dt) {
    this.smokeT -= dt; if (this.smokeT > 0) return; this.smokeT = 0.16;
    const L = this.run.W.roofs, h = L[Math.floor(Math.random() * L.length)]; if (!h.chim || h.chim.distanceToSquared(this.run.camera.position) > 22500) return;
    this.run.W.puffs.emit(h.chim.x, h.chim.y, h.chim.z, 0.6 + Math.random(), 2.4, 0.4, 1.6, 2.6, '#c8c4e8', -0.4, 0.4);
  }
  // ---------------------------------------------------------------- the camera, behind and above, easing round after her
  camera(dt, aspect) {
    const r = this.run, cam = r.camera, rp = r.rig.position, V0 = r.W.village, tw = r.W.tower, tall = aspect < 1, down = this.state === 'down';
    // once she's down it swings round to the front, to see the two of them laughing
    this.swing = damp(this.swing || 0, down ? 2.55 : 0, down ? 2.3 : 3, dt); const w = this.swing / 2.55;
    this.camH = wrapA(this.camH + wrapA(this.h - this.camH) * (1 - Math.exp(-2.6 * dt)));
    const a = this.camH + this.swing, s = Math.sin(a), c = Math.cos(a), B = lerp(tall ? 20 : 17.5, tall ? 6.6 : 6, w), U = lerp(tall ? 8.4 : 7.6, 2.1, w), dive = clamp(this.vy, -12, 12) * (1 - w), A = lerp(14, 0, w);
    _o.set(-s * B, U - dive * 0.16, -c * B); _l.set(s * A, lerp(2.4, 1.5, w) + dive * 0.34, c * A);
    const k = 1 - Math.exp(-lerp(0.7, 8, smooth(clamp(this.t / 3, 0, 1))) * dt); r.camOff.lerp(_o, k); r.lookOff.lerp(_l, k);
    const cp = cam.position.copy(rp).add(r.camOff); cp.y = Math.max(cp.y, V0.y + 1.2);
    // never inside the clock
    const dx = cp.x - tw.x, dz = cp.z - tw.z, d = Math.hypot(dx, dz) || 0.01; if (cp.y < tw.y + 14 && d < 11.5) { cp.x = tw.x + dx / d * 11.5; cp.z = tw.z + dz / d * 11.5; }
    cam.up.lerp(_p.set(0, 1, 0), 1 - Math.exp(-4 * dt)); cam.lookAt(_p.copy(rp).add(r.lookOff)); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    this.point();
  }
  // the test pilot: every lantern, through the middle of the nought, then down
  pilot() {
    const r = this.run, p = r.flyP, Y = r.digits, z = r.C.letters.indexOf('0'); let to = null, best = 1e9;
    for (const L of this.lan) if (!L.got) { const d = L.p.distanceToSquared(p); if (d < best) { best = d; to = L.p; } }
    if (!to && z >= 0 && !this.holed && this.t < 150) { const c = Y.from[z], s = (p.x - c.x) * r.fwH.x + (p.z - c.z) * r.fwH.z, lat = (p.x - c.x) * r.sideH.x + (p.z - c.z) * r.sideH.z; if (this.lineUp === undefined) this.lineUp = true; if (this.lineUp && s < -70 && Math.abs(lat) < 40) this.lineUp = false; if (!this.lineUp && s > -8 && Math.abs(lat) > 8) this.lineUp = true; to = _p.copy(c).addScaledVector(r.fwH, this.lineUp ? -105 : 12); to.y -= 2; }
    if (!to) { if (this.state === 'fly') this.land(); return { sx: 0, sy: 0 }; }
    const q = wrapA(Math.atan2(to.x - p.x, to.z - p.z) - this.h), dy = to.y - 2 - p.y, d = Math.hypot(to.x - p.x, to.z - p.z);
    return { sx: clamp(-q * 1.6, -1, 1) * (Math.abs(q) > 1.2 && d < 26 ? 0 : 1), sy: clamp(dy * 0.25, -1, 1), jump: dy > 9 };
  }
}
const CSS = `
#sledHud .sh-land{right:calc(26px + var(--sr));bottom:calc(26px + var(--sb));display:flex}
#sledHud.touch .sh-land{right:calc(38px + var(--sr) - 26px * (1 - var(--bs)));bottom:calc(56px + 104px * var(--bs) + var(--sb))}
#sledHud .sh-ball.lan{font-size:20px}
#sledHud .sh-ball.lan b{width:110px}
#sledHud .sh-ball.lan i{background:linear-gradient(90deg,#ff8a2a,#ffe070)}
#sledHud:not(.touch) .sh-ball.lan{bottom:calc(38px + var(--sb))}
#sledHud .sh-mark{position:absolute;width:60px;height:60px;margin:-30px 0 0 -30px;pointer-events:none;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
#sledHud .sh-mark svg{position:absolute;inset:0;width:100%;height:100%}
#sledHud .sh-mark span{position:absolute;inset:0;display:grid;place-items:center;font-size:24px}
@media (orientation:portrait) and (max-width:600px){
  #sledHud .sh-ball.lan{left:calc(14px + var(--sl));bottom:calc(26px + var(--sb));transform:scale(var(--u));transform-origin:0 100%}
  #sledHud .sh-ball.lan b{width:78px}
}
`;
if (typeof document !== 'undefined' && !document.getElementById('glideCss')) { const st = document.createElement('style'); st.id = 'glideCss'; st.textContent = CSS; document.head.appendChild(st); }
