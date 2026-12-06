// Christmas Dash: Toy Wrap, a mini game in the elves' workshop.
//
// Toys ride a conveyor belt through the Wrap-o-Matic. Each toy has a tag
// showing the paper its kid wished for (green trees, red stripes, blue
// snowflakes, gold stars). Tap that paper while the toy is under the machine.
// Five right in a row raises the bonus (up to x5); a gold toy is worth double.
// Wrong paper just bounces off (look at the tag and try again), a toy that
// slips past unwrapped breaks the streak. And now and then Elfy rides the belt,
// grinning: don't wrap him! Let him by and he waves (bonus).
//
// One minute on the clock, faster and faster. Plays by tap, keys (1-4 or
// A S D F) and a game controller (A green, B red, X blue, Y gold: the colours
// on the buttons themselves).
import { S } from './audio.js';
import { playSong } from './music.js';
import { drawElfFace } from './ui.js';
import { clamp, lerp, isTouch } from './util.js';

export const PAPERS = [
  { name: 'green', c: '#2f9a4e', d: '#1f6a34', key: '1', pat: 'tree' },
  { name: 'red', c: '#d42636', d: '#8a1420', key: '2', pat: 'stripe' },
  { name: 'blue', c: '#2f6ab8', d: '#1c4278', key: '3', pat: 'flake' },
  { name: 'gold', c: '#e8b030', d: '#a87a18', key: '4', pat: 'star' },
];
const TOYS = ['teddy', 'train', 'ball', 'duck', 'robot', 'drum', 'rocket', 'boat', 'blocks', 'horse'];
const LIMIT = 60;

export class WrapRun {
  constructor(G, o = {}) {
    this.G = G; this.kind = 'wrap'; this.board = 'wrap'; this.title = 'Toy Wrap';
    this.score = 0; this.player = o.player || null; this.turn = o.turn || null;
    this.parts = { wrapped: 0, perfect: 0, best: 0, elfy: 0, missed: 0 };
  }
  where() { return 'the Elf Workshop'; }
  again() { return new WrapRun(this.G, { player: this.player }); }
  tally() {
    const p = this.parts, L = [['🎁', `${p.wrapped} ${p.wrapped === 1 ? 'toy' : 'toys'} wrapped`]];
    if (p.perfect) L.push(['✨', `${p.perfect} perfect`]);
    if (p.best > 1) L.push(['🔥', `Best streak ${p.best}`]);
    if (p.elfy) L.push(['🧝', `Waved to Elfy ${p.elfy === 1 ? 'once' : p.elfy + ' times'}`]);
    if (p.missed) L.push(['🙈', `${p.missed} slipped by`]);
    return L;
  }
  overTitle() { return this.score >= 8000 ? 'Head Elf!' : this.score >= 4000 ? 'Wrapping star!' : 'All wrapped up!'; }
  // ---------------------------------------------------------------- the game itself
  begin() {
    const G = this.G;
    this.el = document.createElement('div'); this.el.id = 'wrap';
    this.el.innerHTML = '<canvas></canvas><button class="wpause" aria-label="Pause">❚❚</button>';
    document.body.appendChild(this.el);
    this.cv = this.el.querySelector('canvas'); this.x = this.cv.getContext('2d');
    this.toys = []; this.fx = []; this.t = -2.4; this.time = LIMIT; this.streak = 0; this.spawnT = 0; this.over = false; this.paused = false;
    this.pressed = [0, 0, 0, 0]; this.shake = 0; this.lastKind = null; this.elfyIn = 8 + Math.random() * 10; this.goldIn = 6;
    this.size(); this.onResize = () => this.size(); addEventListener('resize', this.onResize);
    this.cv.addEventListener('pointerdown', e => this.tap(e));
    this.el.querySelector('.wpause').addEventListener('click', e => { e.stopPropagation(); S.click(); this.pause(); });
    this.elfyImg = document.createElement('canvas'); this.elfyImg.width = this.elfyImg.height = 160;
    drawElfFace(this.elfyImg, { tunic: '#2a9a54', hat: '#2a9a54', scarf: '#d42636', freckles: true });
    playSong('jingle', { fade: 1, restart: true });
    this.touch = isTouch(); G.ui.mode(null); G.mode = 'wrap';
  }
  close() {
    if (!this.el) return;
    removeEventListener('resize', this.onResize); this.el.remove(); this.el = null;
  }
  size() {
    const r = Math.min(2, devicePixelRatio || 1); this.W = innerWidth; this.H = innerHeight;
    this.cv.width = Math.round(this.W * r); this.cv.height = Math.round(this.H * r); this.cv.style.width = this.W + 'px'; this.cv.style.height = this.H + 'px';
    this.x.setTransform(r, 0, 0, r, 0, 0);
    const W = this.W, H = this.H;
    const port = H > W;                                     // an upright phone: bigger toys, the belt nearer the buttons
    this.bs = Math.min(W / (port ? 5.1 : 5.6), H * 0.19, 132); // paper buttons
    this.ts = Math.min(H * 0.17, W * (port ? 0.17 : 0.13), 150); // toy size
    this.by = Math.min(H * (port ? 0.66 : 0.6), H - this.bs * 1.35 - this.ts * 0.2); // top of the belt
    this.zx = W / 2; this.zw = this.ts * 1.7;               // the Wrap-o-Matic
    this.btns = PAPERS.map((p, i) => ({ i, x: W / 2 + (i - 1.5) * this.bs * 1.18, y: H - this.bs * 0.62, r: this.bs * 0.46 }));
  }
  pause() {
    if (this.over || this.paused) return;
    this.paused = true; this.G.input.onRelease();
    this.G.ui.card({ title: 'Paused', html: '<p class="small">Toy Wrap · the Elf Workshop</p>', buttons: [
      { label: 'Keep going', cls: 'green', fn: () => { this.paused = false; } },
      { label: 'Stop', cls: 'ghost', fn: () => { this.paused = false; this.G.quitRun(); } },
    ] });
  }
  tap(e) {
    e.preventDefault(); if (this.paused || this.over) return;
    const b = this.btns.find(b => Math.hypot(e.clientX - b.x, e.clientY - b.y) < b.r * 1.15);
    if (b) this.paper(b.i);
  }
  key(c) {
    const m = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };
    if (m[c] != null) this.paper(m[c]);
  }
  pad(b) { const m = { 0: 0, 1: 1, 2: 2, 3: 3 }; if (m[b] != null) this.paper(m[b]); }
  // a paper button pressed: wrap whatever is under the machine
  paper(i) {
    if (this.paused || this.over || this.t < 0) return;
    this.pressed[i] = 0.18;
    const toy = this.toys.filter(t => t.state === 'ride' && Math.abs(t.x - this.zx) < this.zw / 2).sort((a, b) => Math.abs(a.x - this.zx) - Math.abs(b.x - this.zx))[0];
    if (!toy) { S.click(); return; }
    if (toy.elfy) {
      // oh no
      toy.state = 'pop'; toy.t = 0; this.streak = 0; S.elfHee(null); S.boing(null);
      this.say('Hey! Not me!', toy.x, '#7affb0'); return;
    }
    if (i !== toy.paper) {
      toy.wrong = 0.4; this.streak = 0; S.oops(); this.shake = 0.2;
      this.say('Look at the tag!', toy.x, '#ffb0a0'); return;
    }
    toy.state = 'wrap'; toy.t = 0;
    this.streak++; this.parts.best = Math.max(this.parts.best, this.streak); this.parts.wrapped++;
    const mult = Math.min(5, 1 + Math.floor(this.streak / 5)), perfect = Math.abs(toy.x - this.zx) < this.zw * 0.14;
    let pts = (toy.gold ? 200 : 100) * mult; if (perfect) { pts += 50; this.parts.perfect++; }
    this.score += pts;
    S.rustle(null); S.pick(Math.min(this.streak, 12));
    if (this.streak % 5 === 0 && mult <= 5) { S.newThing(); this.say(`x${mult}!`, this.zx, '#ffd040', true); }
    this.say(`${perfect ? 'Perfect! ' : ''}+${pts}`, toy.x, perfect ? '#fff2a0' : '#ffffff');
    for (let k = 0; k < 14; k++) this.fx.push({ k: 'spark', x: toy.x, y: this.by - this.ts * 0.5, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 260, t: 0.7, c: [PAPERS[i].c, '#fff', '#ffd040'][k % 3] });
  }
  say(text, x, c, big) {
    // stack words that land on top of each other
    const near = this.fx.filter(f => f.k === 'text' && Math.abs(f.x - x) < this.ts * 1.5 && f.t > 0.3).length;
    this.fx.push({ k: 'text', text, x, y: this.by - this.ts * (big ? 1.95 : 1.25) - near * this.ts * 0.32, t: big ? 1.1 : 0.9, c, big });
  }
  spawn() {
    const p = clamp((LIMIT - this.time) / LIMIT, 0, 1);
    let kind; do { kind = TOYS[Math.floor(Math.random() * TOYS.length)]; } while (kind === this.lastKind);
    this.lastKind = kind;
    const toy = { x: -this.ts, kind, paper: Math.floor(Math.random() * 4), state: 'ride', t: 0, wrong: 0, bob: Math.random() * 6 };
    this.elfyIn -= 1; this.goldIn -= 1;
    if (this.elfyIn <= 0 && p > 0.1) { toy.elfy = true; this.elfyIn = 7 + Math.random() * 7; }
    else if (this.goldIn <= 0) { toy.gold = true; toy.paper = 3; this.goldIn = 5 + Math.floor(Math.random() * 5); }
    this.toys.push(toy);
  }
  update(dt) {
    if (!this.el || this.paused) return;
    this.t += dt;
    for (let i = 0; i < 4; i++) this.pressed[i] = Math.max(0, this.pressed[i] - dt);
    this.shake = Math.max(0, this.shake - dt);
    const W = this.W;
    if (this.t < 0) {
      const c = Math.ceil(-this.t / 0.8);
      if (c !== this.cd) { this.cd = c; if (c <= 3 && c > 0) S.bell(null, 660, 0.6); }
    } else if (!this.over) {
      if (!this.go) { this.go = true; S.bell(null, 1320, 0.9); }
      this.time -= dt;
      if (this.time < 10 && !this.rush) { this.rush = true; this.say('Rush hour!', this.zx, '#ffd040', true); S.clockBells(null, 2); }
      const p = clamp((LIMIT - this.time) / LIMIT, 0, 1);
      this.v = W * lerp(0.12, 0.25, p);
      this.spawnT -= dt;
      const last = this.toys[this.toys.length - 1];
      if (this.spawnT <= 0 && (!last || last.x > this.ts * 0.9)) { this.spawn(); this.spawnT = lerp(1.9, 0.9, p) * (0.8 + Math.random() * 0.4); }
      if (this.time <= 0) { this.time = 0; this.over = true; this.say('Time!', this.zx, '#ffffff', true); S.clockBells(null, 3); setTimeout(() => this.G.runOver(this), 1300); }
    }
    const v = this.v || W * 0.12;
    for (const t of this.toys) {
      t.wrong = Math.max(0, t.wrong - dt); t.t += dt;
      if (t.state === 'pop') { t.y = (t.y || 0) + dt * 2; continue; }
      if (!this.over || t.state !== 'ride') t.x += v * dt;
      if (t.state === 'ride' && t.x > this.zx + this.zw / 2 && !t.passed) {
        t.passed = true;
        if (t.elfy) { this.score += 150; this.parts.elfy++; S.elfHee(null); this.say('Hi Elfy! +150', t.x, '#7affb0'); }
        else { this.streak = 0; this.parts.missed++; S.squeak(null); this.say('Oops!', t.x, '#c8c0ff'); }
      }
    }
    this.toys = this.toys.filter(t => t.x < W + this.ts * 1.5 && !(t.state === 'pop' && t.t > 1.2));
    for (const f of this.fx) { f.t -= dt; if (f.k === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 600 * dt; } else f.y -= 40 * dt; }
    this.fx = this.fx.filter(f => f.t > 0);
    this.draw();
  }
  // ---------------------------------------------------------------- drawing
  draw() {
    const x = this.x, W = this.W, H = this.H, ts = this.ts, by = this.by, zx = this.zx, zw = this.zw;
    x.save();
    if (this.shake) x.translate((Math.random() - 0.5) * 8 * this.shake / 0.2, 0);
    // the workshop: warm wood wall, a window full of snow, shelves of toys
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5a2e1c'); g.addColorStop(0.6, '#7a4226'); g.addColorStop(1, '#3a1c10');
    x.fillStyle = g; x.fillRect(-10, 0, W + 20, H);
    x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 2; for (let px = 0; px < W; px += 46) { x.beginPath(); x.moveTo(px, 0); x.lineTo(px, by); x.stroke(); }
    const wx = W * 0.08, wy = H * 0.08, ww = Math.min(W * 0.2, 220), wh = Math.min(H * 0.26, 200);
    x.fillStyle = '#1a2a5a'; x.fillRect(wx, wy, ww, wh);
    x.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 26; i++) { const sx = wx + ((i * 53 + this.t * 20 * (1 + i % 3)) % ww), sy = wy + ((i * 37 + this.t * 30 * (1 + i % 2)) % wh); x.beginPath(); x.arc(sx, sy, 1.5 + i % 2, 0, 7); x.fill(); }
    x.fillStyle = '#f4f1ea'; x.fillRect(wx, wy + wh - 10, ww, 10);
    x.strokeStyle = '#3a1c10'; x.lineWidth = 8; x.strokeRect(wx, wy, ww, wh); x.lineWidth = 5; x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.moveTo(wx, wy + wh / 2); x.lineTo(wx + ww, wy + wh / 2); x.stroke();
    // shelves on the right with little finished presents
    for (let r = 0; r < 2; r++) {
      const sy = H * 0.14 + r * H * 0.17, sx0 = W * 0.7, sx1 = W * 0.95;
      x.fillStyle = '#3a1c10'; x.fillRect(sx0, sy, sx1 - sx0, 8);
      for (let k = 0; k < 5; k++) { const s = Math.min(34, H * 0.05); this.box(sx0 + 18 + k * (sx1 - sx0 - 30) / 5, sy - s / 2, s, PAPERS[(k + r * 2) % 4]); }
    }
    // garland across the top
    x.strokeStyle = '#2a6a3a'; x.lineWidth = 10; x.beginPath(); for (let px = -20; px <= W + 20; px += 10) x.lineTo(px, 14 + Math.sin(px / W * Math.PI * 4) * 10 + 10); x.stroke();
    for (let px = 30; px < W; px += 70) { x.fillStyle = ['#ff4050', '#ffd040', '#60a0ff', '#7aff8a'][(px / 70 | 0) % 4]; x.beginPath(); x.arc(px, 26 + Math.sin(px / W * Math.PI * 4) * 10, 6, 0, 7); x.fill(); }
    // the belt
    const bh = Math.max(26, ts * 0.32);
    x.fillStyle = '#2a2a34'; x.fillRect(-10, by, W + 20, bh);
    x.fillStyle = '#3a3a48'; const off = ((this.v || 0) * Math.max(0, this.t) % 40); for (let px = -40 + off; px < W + 40; px += 40) x.fillRect(px, by + 4, 18, bh - 8);
    x.fillStyle = '#6a6a7a'; x.fillRect(-10, by - 4, W + 20, 5); x.fillRect(-10, by + bh, W + 20, 5);
    for (let px = 20; px < W; px += 80) { x.fillStyle = '#4a4a58'; x.beginPath(); x.arc(px, by + bh + 16, 12, 0, 7); x.fill(); x.fillStyle = '#8a8a9a'; x.beginPath(); x.arc(px, by + bh + 16, 4, 0, 7); x.fill(); }
    // legs and the floor
    x.fillStyle = '#2a1410'; x.fillRect(-10, by + bh + 30, W + 20, H);
    x.strokeStyle = 'rgba(255,200,150,.06)'; x.lineWidth = 2; for (let fy = by + bh + 50, k = 0; fy < H; fy += 34, k++) { x.beginPath(); x.moveTo(0, fy); x.lineTo(W, fy); x.stroke(); for (let fx = (k % 2) * 90; fx < W; fx += 180) { x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx, fy + 34); x.stroke(); } }
    // the Wrap-o-Matic, behind the toys: two posts and a hood
    const mh = ts * 1.75, top = by - mh;
    x.fillStyle = '#b82a3a'; x.fillRect(zx - zw / 2 - 16, top, 16, mh + bh); x.fillRect(zx + zw / 2, top, 16, mh + bh);
    // the zone glows when a toy is in it
    const inZone = this.toys.some(t => t.state === 'ride' && Math.abs(t.x - zx) < zw / 2);
    x.fillStyle = inZone ? 'rgba(255,230,140,.22)' : 'rgba(255,230,140,.07)'; x.fillRect(zx - zw / 2, top + ts * 0.3, zw, mh - ts * 0.3);
    x.setLineDash([8, 8]); x.strokeStyle = inZone ? '#ffe28a' : 'rgba(255,226,138,.35)'; x.lineWidth = 3; x.strokeRect(zx - zw / 2, top + ts * 0.3, zw, mh - ts * 0.3 + 2); x.setLineDash([]);
    // toys
    for (const t of this.toys) this.drawToy(t);
    // the hood in front
    x.fillStyle = '#d43a4a'; this.round(zx - zw / 2 - 26, top - ts * 0.05, zw + 52, ts * 0.42, 14); x.fill();
    x.fillStyle = '#f2c84a'; x.font = `700 ${Math.round(ts * 0.17)}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('WRAP-O-MATIC', zx, top + ts * 0.16);
    for (let k = 0; k < 5; k++) { x.fillStyle = (Math.floor(this.t * 6) + k) % 5 === 0 ? '#fff6c0' : '#8a2a2a'; x.beginPath(); x.arc(zx - zw / 2 + (k + 0.5) * zw / 5, top + ts * 0.32, 4, 0, 7); x.fill(); }
    // sparkles and words
    for (const f of this.fx) {
      if (f.k === 'spark') { x.globalAlpha = clamp(f.t / 0.5, 0, 1); x.fillStyle = f.c; x.fillRect(f.x - 3, f.y - 3, 6, 6); x.globalAlpha = 1; }
      else { x.globalAlpha = clamp(f.t / 0.4, 0, 1); x.font = `700 ${Math.round(ts * (f.big ? 0.4 : 0.24))}px Fredoka, sans-serif`; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = '#2a0a10'; x.strokeText(f.text, f.x, f.y); x.fillStyle = f.c; x.fillText(f.text, f.x, f.y); x.globalAlpha = 1; }
    }
    x.restore();
    // paper buttons
    for (const b of this.btns) {
      const P = PAPERS[b.i], d = this.pressed[b.i] > 0 ? 4 : 0;
      x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(b.x, b.y + 6, b.r, 0, 7); x.fill();
      x.save(); x.beginPath(); x.arc(b.x, b.y + d, b.r, 0, 7); x.clip();
      this.paperFill(b.x - b.r, b.y + d - b.r, b.r * 2, b.r * 2, P, b.r / 46); x.restore();
      x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.arc(b.x, b.y + d, b.r, 0, 7); x.stroke();
      if (!this.touch) { x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.arc(b.x + b.r * 0.66, b.y + d - b.r * 0.66, b.r * 0.26, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = `700 ${Math.round(b.r * 0.3)}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(P.key, b.x + b.r * 0.66, b.y + d - b.r * 0.66); }
    }
    // the clock, the score, the streak
    x.textBaseline = 'middle';
    const tl = Math.ceil(this.time), hud = Math.round(clamp(H * 0.05, 18, 30));
    x.font = `700 ${hud}px Fredoka, sans-serif`; x.textAlign = 'left';
    this.pill(16, 56, `⏱ 0:${String(Math.max(0, tl)).padStart(2, '0')}`, this.time < 10 ? '#ffb0a0' : '#fff', hud);
    x.textAlign = 'center'; this.pill(W / 2, 56, `🎁 ${Math.round(this.score).toLocaleString('en-US')}`, '#ffe6a0', hud, true);
    if (this.streak >= 2) { const m = Math.min(5, 1 + Math.floor(this.streak / 5)); x.font = `700 ${Math.round(hud * 0.8)}px Fredoka, sans-serif`; x.fillStyle = '#ffd040'; x.fillText(`🔥 ${this.streak} in a row${m > 1 ? ` · x${m}` : ''}`, W / 2, 56 + hud * 1.3); }
    if (this.player) { x.font = `700 ${Math.round(hud * 0.8)}px Fredoka, sans-serif`; x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText(this.player, 18, 56 + hud * 1.3); }
    // countdown and the how-to line
    if (this.t < 0) {
      x.fillStyle = 'rgba(10,6,30,.45)'; x.fillRect(0, 0, W, H);
      x.textAlign = 'center'; x.font = `700 ${Math.round(ts * 0.75)}px Fredoka, sans-serif`; x.fillStyle = '#ffd040'; x.lineWidth = 8; x.strokeStyle = '#3a0810';
      const c = Math.ceil(-this.t / 0.8); const s = c > 3 ? 'Toy Wrap' : String(c);
      x.strokeText(s, W / 2, H * 0.36); x.fillText(s, W / 2, H * 0.36);
      x.font = `600 ${Math.round(clamp(ts * 0.19, 15, 26))}px Fredoka, sans-serif`; x.fillStyle = '#fff';
      x.fillText('Tap the paper on each toy\'s tag when it\'s under the machine.', W / 2, H * 0.36 + ts * 0.62);
      x.fillText('Don\'t wrap Elfy!', W / 2, H * 0.36 + ts * 0.9);
    }
  }
  pill(px, py, text, col, hud, center) {
    const x = this.x, w = x.measureText(text).width + hud * 1.2, h = hud * 1.5, lx = center ? px - w / 2 : px;
    x.fillStyle = 'rgba(20,10,40,.6)'; this.round(lx, py - h / 2, w, h, h / 2); x.fill();
    x.fillStyle = col; x.textAlign = 'center'; x.fillText(text, lx + w / 2, py + 1);
  }
  round(px, py, w, h, r) { const x = this.x; x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); }
  // wrapping paper: a colour and a pattern, so it reads without colour too
  paperFill(px, py, w, h, P, k = 1) {
    const x = this.x; x.fillStyle = P.c; x.fillRect(px, py, w, h);
    x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.fillStyle = 'rgba(255,255,255,.85)'; x.strokeStyle = 'rgba(255,255,255,.85)';
    const s = 16 * k;
    if (P.pat === 'stripe') { x.lineWidth = 5 * k; for (let i = -h; i < w + h; i += s * 1.3) { x.beginPath(); x.moveTo(px + i, py); x.lineTo(px + i - h, py + h); x.stroke(); } }
    else for (let yy = 0, r = 0; yy < h + s; yy += s, r++) for (let xx = (r % 2) * s / 2; xx < w + s; xx += s) {
      const cx = px + xx, cy = py + yy;
      if (P.pat === 'tree') { x.beginPath(); x.moveTo(cx, cy - 5 * k); x.lineTo(cx + 4 * k, cy + 4 * k); x.lineTo(cx - 4 * k, cy + 4 * k); x.fill(); }
      else if (P.pat === 'flake') { x.lineWidth = 1.5 * k; x.beginPath(); for (let a = 0; a < 3; a++) { const t = a * Math.PI / 3; x.moveTo(cx - Math.cos(t) * 4 * k, cy - Math.sin(t) * 4 * k); x.lineTo(cx + Math.cos(t) * 4 * k, cy + Math.sin(t) * 4 * k); } x.stroke(); }
      else { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r2 = i % 2 ? 2 * k : 5 * k; x.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); } x.fill(); }
    }
    x.restore();
  }
  box(cx, cy, s, P) {
    const x = this.x; this.paperFill(cx - s / 2, cy - s / 2, s, s, P, s / 60);
    x.fillStyle = '#f4f1ea'; x.fillRect(cx - s * 0.07, cy - s / 2, s * 0.14, s); x.fillRect(cx - s / 2, cy - s * 0.07, s, s * 0.14);
    x.beginPath(); x.ellipse(cx - s * 0.16, cy - s / 2 - s * 0.06, s * 0.17, s * 0.1, -0.4, 0, 7); x.ellipse(cx + s * 0.16, cy - s / 2 - s * 0.06, s * 0.17, s * 0.1, 0.4, 0, 7); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; x.strokeRect(cx - s / 2, cy - s / 2, s, s);
  }
  drawToy(t) {
    const x = this.x, ts = this.ts, by = this.by;
    const cx = t.x + (t.wrong ? Math.sin(t.wrong * 60) * 6 : 0), cy = by - ts * 0.5 + (t.state === 'ride' ? Math.abs(Math.sin(t.t * 5 + t.bob)) * -2 : 0);
    if (t.state === 'pop') { // Elfy hops off the belt, waving
      x.save(); x.globalAlpha = clamp(1.2 - t.t, 0, 1); const s = ts * 1.0; x.drawImage(this.elfyImg, cx - s / 2, cy - s / 2 - t.t * ts * 1.5, s, s); x.restore(); return;
    }
    if (t.state === 'wrap') {
      // the paper sweeps down from the hood, then it's a present
      const u = clamp(t.t / 0.22, 0, 1);
      if (u < 1) { this.drawThing(t, cx, cy); x.save(); x.beginPath(); x.rect(cx - ts * 0.55, cy - ts * 0.55, ts * 1.1, ts * 1.1 * u); x.clip(); this.paperFill(cx - ts * 0.55, cy - ts * 0.55, ts * 1.1, ts * 1.1, PAPERS[t.paper], ts / 90); x.restore(); }
      else { const pop = 1 + Math.max(0, 0.15 - (t.t - 0.22)) * 2; this.box(cx, cy + ts * 0.05, ts * 0.92 * pop, PAPERS[t.paper]); if (t.gold) { x.fillStyle = 'rgba(255,240,150,.8)'; x.font = `${Math.round(ts * 0.3)}px sans-serif`; x.textAlign = 'center'; x.fillText('✨', cx + ts * 0.4, cy - ts * 0.4); } }
      return;
    }
    if (t.elfy) { const s = ts * 1.05; x.drawImage(this.elfyImg, cx - s / 2, cy - s / 2 - ts * 0.08, s, s); x.fillStyle = '#2a9a54'; this.round(cx - ts * 0.3, cy + ts * 0.3, ts * 0.6, ts * 0.2, 6); x.fill(); return; }
    this.drawThing(t, cx, cy);
    // the tag on a string
    const tx = cx + ts * 0.42, ty = cy - ts * 0.62;
    x.strokeStyle = '#f4f1ea'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(cx + ts * 0.2, cy - ts * 0.3); x.lineTo(tx, ty + ts * 0.16); x.stroke();
    x.fillStyle = '#fbf6e6'; this.round(tx - ts * 0.2, ty - ts * 0.16, ts * 0.4, ts * 0.34, 6); x.fill();
    x.save(); this.round(tx - ts * 0.15, ty - ts * 0.11, ts * 0.3, ts * 0.24, 4); x.clip(); this.paperFill(tx - ts * 0.15, ty - ts * 0.11, ts * 0.3, ts * 0.24, PAPERS[t.paper], ts / 110); x.restore();
    x.strokeStyle = PAPERS[t.paper].d; x.lineWidth = 2; this.round(tx - ts * 0.2, ty - ts * 0.16, ts * 0.4, ts * 0.34, 6); x.stroke();
    if (t.gold) { x.save(); x.globalAlpha = 0.5 + Math.sin(t.t * 8) * 0.3; x.fillStyle = '#fff6b0'; x.font = `${Math.round(ts * 0.26)}px sans-serif`; x.textAlign = 'center'; x.fillText('✨', cx - ts * 0.42, cy - ts * 0.45); x.restore(); }
  }
  // the toys themselves, drawn in a box about ts wide
  drawThing(t, cx, cy) {
    const x = this.x, s = this.ts / 100;
    x.save(); x.translate(cx, cy); x.scale(s, s); x.lineJoin = 'round';
    if (t.gold) { x.shadowColor = '#ffd040'; x.shadowBlur = 20; }
    const C = (c, f) => { x.fillStyle = c; x.beginPath(); f(); x.fill(); };
    const circ = (px, py, r) => x.arc(px, py, r, 0, Math.PI * 2);
    switch (t.kind) {
      case 'teddy':
        C('#a8703e', () => { circ(-24, -34, 12); circ(24, -34, 12); }); C('#a8703e', () => x.ellipse(0, 18, 30, 30, 0, 0, 7)); C('#a8703e', () => circ(0, -18, 26));
        C('#e8c8a0', () => x.ellipse(0, -10, 12, 9, 0, 0, 7)); C('#e8c8a0', () => x.ellipse(0, 22, 17, 18, 0, 0, 7)); C('#2a1a10', () => { circ(-9, -24, 3.5); circ(9, -24, 3.5); circ(0, -13, 4); });
        C('#d42636', () => { x.moveTo(0, 6); x.lineTo(-14, -2); x.lineTo(-14, 14); x.closePath(); x.moveTo(0, 6); x.lineTo(14, -2); x.lineTo(14, 14); x.closePath(); }); break;
      case 'train':
        C('#d42636', () => x.rect(-42, -6, 62, 32)); C('#2f6ab8', () => x.rect(4, -36, 32, 34)); C('#2a2a34', () => x.rect(-34, -30, 14, 26)); C('#ffd040', () => x.rect(10, -30, 20, 14));
        C('#2a2a34', () => { circ(-28, 32, 11); circ(0, 32, 11); circ(26, 32, 13); }); C('#c8c8d0', () => { circ(-28, 32, 4); circ(0, 32, 4); circ(26, 32, 5); });
        C('#ffd040', () => x.moveTo(-42, 26) || x.lineTo(-54, 34) || x.lineTo(-42, 34)); break;
      case 'ball':
        C('#f4f1ea', () => circ(0, 4, 40)); x.save(); x.beginPath(); circ(0, 4, 40); x.clip();
        C('#d42636', () => x.rect(-40, -36, 80, 22)); C('#2f6ab8', () => x.rect(-40, 4, 80, 14)); C('#ffd040', () => x.rect(-40, 26, 80, 20)); x.restore();
        C('rgba(255,255,255,.5)', () => x.ellipse(-14, -14, 10, 6, -0.6, 0, 7)); break;
      case 'duck':
        C('#ffd040', () => x.ellipse(4, 18, 40, 24, 0, 0, 7)); C('#ffd040', () => circ(-14, -14, 20)); C('#ff8a20', () => x.ellipse(-36, -10, 12, 6, 0, 0, 7));
        C('#2a1a10', () => circ(-20, -18, 3.5)); C('#e8b030', () => x.ellipse(14, 12, 18, 10, -0.3, 0, 7)); break;
      case 'robot':
        C('#9aa4b8', () => x.rect(-26, -4, 52, 42)); C('#b8c2d4', () => x.rect(-22, -40, 44, 34)); C('#2a2a34', () => x.rect(-16, -32, 32, 16));
        C('#7affd0', () => { circ(-8, -24, 4); circ(8, -24, 4); }); C('#d42636', () => circ(0, -50, 5)); x.strokeStyle = '#6a7488'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -40); x.lineTo(0, -46); x.stroke();
        C('#ffd040', () => { circ(-10, 14, 5); circ(10, 14, 5); }); C('#6a7488', () => { x.rect(-36, 0, 10, 28); x.rect(26, 0, 10, 28); }); break;
      case 'drum':
        C('#d42636', () => x.rect(-36, -16, 72, 46)); C('#f4f1ea', () => x.ellipse(0, -16, 36, 11, 0, 0, 7)); C('#d42636', () => x.ellipse(0, 30, 36, 11, 0, 0, 7));
        x.strokeStyle = '#ffd040'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 6; i++) x.lineTo(-36 + i * 12, i % 2 ? 26 : -8); x.stroke();
        x.strokeStyle = '#a8703e'; x.lineWidth = 4; x.beginPath(); x.moveTo(-10, -20); x.lineTo(-34, -48); x.moveTo(12, -20); x.lineTo(34, -48); x.stroke(); C('#a8703e', () => { circ(-34, -48, 5); circ(34, -48, 5); }); break;
      case 'rocket':
        C('#f4f1ea', () => { x.moveTo(0, -50); x.quadraticCurveTo(24, -20, 18, 30); x.lineTo(-18, 30); x.quadraticCurveTo(-24, -20, 0, -50); }); C('#d42636', () => { x.moveTo(0, -50); x.quadraticCurveTo(12, -38, 15, -26); x.lineTo(-15, -26); x.quadraticCurveTo(-12, -38, 0, -50); });
        C('#2f6ab8', () => circ(0, -6, 9)); C('#d42636', () => { x.moveTo(-18, 14); x.lineTo(-32, 38); x.lineTo(-16, 32); x.closePath(); x.moveTo(18, 14); x.lineTo(32, 38); x.lineTo(16, 32); x.closePath(); });
        C('#ff8a20', () => { x.moveTo(-10, 30); x.lineTo(0, 48 + Math.sin(this.t * 30) * 4); x.lineTo(10, 30); }); break;
      case 'boat':
        C('#2f6ab8', () => { x.moveTo(-44, 14); x.lineTo(44, 14); x.lineTo(32, 38); x.lineTo(-32, 38); x.closePath(); }); C('#a8703e', () => x.rect(-3, -46, 6, 60));
        C('#f4f1ea', () => { x.moveTo(4, -44); x.lineTo(38, 8); x.lineTo(4, 8); x.closePath(); }); C('#d42636', () => { x.moveTo(-4, -36); x.lineTo(-30, 8); x.lineTo(-4, 8); x.closePath(); }); break;
      case 'blocks':
        [['#d42636', -24, 12, 'A'], ['#2f9a4e', 22, 12, 'B'], ['#2f6ab8', 0, -28, 'C']].forEach(([c, bx, byy, l]) => { C(c, () => x.rect(bx - 20, byy - 20, 40, 40)); x.fillStyle = '#fff'; x.font = '700 28px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(l, bx, byy + 1); }); break;
      case 'horse':
        x.strokeStyle = '#8a4a20'; x.lineWidth = 6; x.beginPath(); x.moveTo(-44, 38); x.quadraticCurveTo(0, 54, 44, 38); x.stroke();
        C('#e8c8a0', () => x.ellipse(0, 6, 32, 16, 0, 0, 7)); C('#e8c8a0', () => { x.moveTo(20, 0); x.lineTo(34, -36); x.lineTo(48, -30); x.lineTo(34, 4); x.closePath(); });
        C('#8a4a20', () => { x.moveTo(24, -6); x.lineTo(30, -36); x.lineTo(22, -30); x.lineTo(16, -6); x.closePath(); }); C('#2a1a10', () => circ(40, -28, 2.5));
        C('#d42636', () => x.rect(-14, -12, 22, 8)); x.strokeStyle = '#e8c8a0'; x.lineWidth = 6; x.beginPath(); x.moveTo(-18, 16); x.lineTo(-26, 40); x.moveTo(18, 16); x.lineTo(26, 40); x.stroke(); break;
    }
    x.restore();
  }
}
