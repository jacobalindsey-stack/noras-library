// Christmas Dash: flying together, each player on their own iPad, phone or computer.
//
// One player makes a room and reads out its four-letter code; up to three more
// join with it. Whoever made the room is Santa; the next is Mrs. Claus in her
// plum sleigh, then the elves Jingle and Tinsel. Santa picks the game:
//
//   Present Drop together  two minutes, one town, every chimney shared: a
//                          present from any sleigh lights it for everyone, and
//                          the team score is everybody's together
//   Race                   the same rings for everyone, two laps, fastest wins
//   Just fly               a town to fly around in together; Easy Flight steers
//                          toward the nearest friend
//
// Each sleigh sends where it is ten times a second; the others draw it there,
// smoothed. Chimneys lit and race finishes are sent as they happen. The room
// (worker/index.js) only passes messages along: no names, nothing kept.
import { THREE, labelSprite, haloTexture } from './gfx.js';
import { Link, newCode, cleanCode, validCode } from './net.js';
import { makeRacer } from './rivals.js';
import { Race, RACES, fmtT, ord } from './race.js';
import { NAMES } from './names.js';
import * as HOF from './scores.js';
import { S } from './audio.js';
import { angDiff, damp, clamp } from './util.js';

export const ROLES = [
  { name: 'Santa', icon: '🎅', model: 'santa', paint: 'classic', sleeve: null },
  { name: 'Mrs. Claus', icon: '🤶', model: 'mrs', paint: 'plum', sleeve: '#7a3aa8' },
  { name: 'Jingle', icon: '🧝', model: 'elfsleigh', paint: 'candy', sleeve: '#c41e2e', elf: { tunic: '#c41e2e', hat: '#2f9a4e' } },
  { name: 'Tinsel', icon: '🧚', model: 'elfsleigh', paint: 'ginger', sleeve: '#2f6ab8', elf: { tunic: '#2f6ab8', hat: '#f2b838' } },
];
const LANES = [-6, 6, -14, 14];
const MODES = {
  drop: { name: 'Present Drop together', icon: '🎁', what: 'Two minutes. Every chimney in town, all of you together.' },
  race: { name: 'Race', icon: '🏁', what: 'Two laps through the rings. Fastest sleigh wins.' },
  fly: { name: 'Just fly', icon: '❄️', what: 'Fly around town together. No clock.' },
};

export class Together {
  constructor(G) { this.G = G; this.link = null; this.remote = {}; this.scores = {}; this.fins = {}; this.ready = new Set(); this.pick = { mode: 'drop', town: 0, race: 'pole' }; this.n = 0; }
  get seat() { return this.link ? this.link.seat : -1; }
  get host() { return this.seat === 0; }
  get role() { return ROLES[Math.max(0, this.seat)]; }
  seats() { return this.link ? [this.seat, ...[...this.link.peers]].sort() : []; }
  send(o) { return this.link ? this.link.send(o) : false; }
  // ---------------------------------------------------------------- the Together menu
  menu(back) {
    const G = this.G, done = back || G.hideTitle();
    const w = G.ui.card({
      title: 'Play together',
      html: `<div class="tg"><h3>On this screen, taking turns</h3><p class="small">Player 1 flies Santa's sleigh, then passes it to Player 2 in Mrs. Claus's.</p>
        <div class="tgb"><button class="btn small gold" data-turn="wrap">🧸 Toy Wrap</button><button class="btn small gold" data-turn="drop">🎁 Present Drop</button><button class="btn small gold" data-turn="race-pole">🏁 Race</button></div></div>
        <div class="tg"><h3>Online, each on your own screen</h3><p class="small">Up to four sleighs: Santa, Mrs. Claus, Jingle and Tinsel. Make a room and tell the others its code.</p>
        <div class="tgb"><button class="btn small green" data-on="make">Make a room</button><button class="btn small green" data-on="join">Join a room</button></div></div>`,
      buttons: [{ label: 'Back', cls: 'ghost', fn: done }],
    });
    w.querySelectorAll('[data-turn]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); S.click(); w.remove(); G.takeTurns(b.dataset.turn, { town: G.quickTown }); }));
    w.querySelectorAll('[data-on]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); S.click(); w.remove(); b.dataset.on === 'make' ? this.make(done) : this.joinCard(done); }));
  }
  // ---------------------------------------------------------------- making and joining
  handlers() {
    return {
      onMsg: (m, f) => this.onMsg(m, f),
      onPeer: (seat, on, left) => this.onPeer(seat, on, left),
      onDrop: () => this.G.ui.toast('Lost the room for a moment… reconnecting', 2.5),
      onBack: () => { this.G.ui.toast('Back in the room!', 1.8); this.hi(); },
      onFail: why => this.failed(why),
    };
  }
  async make(back, tries = 0) {
    const G = this.G, wait = G.ui.card({ title: 'Making a room…', html: '<p class="small">One moment.</p>', buttons: [] });
    const code = newCode();
    try {
      this.link = new Link(code, 'make', this.handlers());
      await this.link.ready;
      wait.remove(); this.back = back; this.hi(); this.lobby();
    } catch (e) {
      wait.remove(); this.link = null;
      if (e.message === 'taken' && tries < 4) return this.make(back, tries + 1);
      this.oops(e.message, back);
    }
  }
  joinCard(back, msg = '') {
    const G = this.G;
    const w = G.ui.card({
      title: 'Join a room',
      html: `<p>Type the four letters from the other screen.</p>${msg ? `<p class="small warn">${msg}</p>` : ''}<input class="codein" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD" inputmode="text">`,
      buttons: [{ label: 'Join', cls: 'green', keep: true, fn: () => go() }, { label: 'Back', cls: 'ghost', fn: () => this.menu(back) }],
    });
    const inp = w.querySelector('.codein');
    const go = () => { const c = cleanCode(inp.value); if (!validCode(c)) { S.oops(); inp.focus(); return; } w.remove(); this.join(c, back); };
    inp.addEventListener('input', () => { const c = cleanCode(inp.value); if (c !== inp.value) inp.value = c; });
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); });
    setTimeout(() => inp.focus(), 50);
  }
  async join(code, back) {
    const G = this.G, wait = G.ui.card({ title: `Joining ${code}…`, html: '<p class="small">One moment.</p>', buttons: [] });
    try {
      this.link = new Link(code, 'join', this.handlers());
      await this.link.ready;
      wait.remove(); this.back = back; this.hi(); this.lobby();
    } catch (e) {
      wait.remove(); this.link = null;
      const why = { noroom: `There's no room called ${code} right now. Check the letters?`, full: `Room ${code} already has four sleighs.`, old: 'This copy of the game is out of date: reload the page.' }[e.message];
      if (why) this.joinCard(back, why); else this.oops(e.message, back);
    }
  }
  oops(why, back) {
    const G = this.G;
    const text = why === 'csp' || why === 'net' ? 'The room server can\'t be reached from here. Playing together online works on noralindsey.com, with the internet on.' : `Something went wrong (${why}). Try again in a moment.`;
    G.ui.card({ title: 'Can\'t go online', html: `<p>${text}</p>`, buttons: [{ label: 'Back', cls: 'ghost', fn: () => this.menu(back) }] });
  }
  failed(why) {
    const G = this.G; this.link = null; this.clearRemotes();
    if (G.run && G.run.kind === 'net') G.endRun();
    this.closeLobby();
    G.ui.card({ title: 'The room closed', html: `<p>${why === 'lost' ? 'The connection was lost.' : 'The room isn\'t there any more.'}</p>`, buttons: [{ label: 'OK', cls: 'green', fn: () => G.toTitle() }] });
  }
  leave() {
    const G = this.G;
    if (this.link) { this.link.close(); this.link = null; }
    this.clearRemotes(); this.closeLobby();
    if (G.run && G.run.kind === 'net') G.fadeTo(true, '', () => { G.endRun(); G.toTitle(); });
    else G.toTitle();
  }
  // tell the others which seat this is (the room only knows seats)
  hi() { this.send({ t: 'hi' }); }
  // ---------------------------------------------------------------- the room
  lobby() {
    const G = this.G; this.closeLobby();
    if (!this.link) return;
    G.mode = G.run ? G.mode : 'title';
    const me = this.seat, P = this.pick;
    const seats = this.seats();
    const list = seats.map(s => `<div class="rp ${s === me ? 'me' : ''}"><span>${ROLES[s].icon}</span><b>${ROLES[s].name}</b>${s === me ? '<small>you</small>' : ''}</div>`).join('');
    const where = P.mode === 'race' ? RACES[P.race].name : NAMES.towns[P.town];
    const hostBit = this.host ? `<div class="modes">${Object.entries(MODES).map(([k, M]) => `<button class="mb ${P.mode === k ? 'on' : ''}" data-mode="${k}"><span>${M.icon}</span><b>${M.name}</b><small>${M.what}</small></button>`).join('')}</div>
        <div class="qtown lob"><button class="arw" data-d="-1">◀</button><span><b>${where}</b><small>${P.mode === 'race' ? 'the course' : 'the town'}</small></span><button class="arw" data-d="1">▶</button></div>`
      : `<p class="small">${ROLES[0].name} picks the game. Get ready!</p>`;
    this.lob = G.ui.card({
      title: `Room <span class="code">${this.link.code}</span>`,
      html: `<p class="small">You're ${this.role.icon} <b>${this.role.name}</b>${this.host ? '. Tell the others the code: they choose Together, then Join a room.' : '.'}</p>
        <div class="roster">${list}${seats.length < 2 ? '<div class="rp wait"><span>⏳</span><b>Waiting for friends…</b></div>' : ''}</div>${hostBit}`,
      buttons: this.host ? [{ label: 'Start!', cls: 'green', fn: () => this.start() }, { label: 'Leave', cls: 'ghost', fn: () => this.leave() }] : [{ label: 'Leave', cls: 'ghost', fn: () => this.leave() }],
    });
    this.lob.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); S.click(); P.mode = b.dataset.mode; if (P.mode === 'drop' && P.town > 2) P.town = 0; this.lobby(); }));
    this.lob.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation(); S.click(); const d = +b.dataset.d;
      if (P.mode === 'race') { const ks = Object.keys(RACES).filter(k => !RACES[k].secret || G.krampusReady()); P.race = ks[(ks.indexOf(P.race) + d + ks.length) % ks.length]; }
      else { const nT = P.mode === 'fly' ? 4 : 3; P.town = (P.town + d + nT) % nT; }
      this.lobby();
    }));
  }
  closeLobby() { if (this.lob) { this.lob.remove(); this.lob = null; } }
  // Santa starts a game for everyone
  start() {
    if (!this.host) return;
    const P = this.pick; this.n++;
    const o = { t: 'go', mode: P.mode, town: P.town, race: P.race, n: this.n };
    this.send(o); this.begin(o);
  }
  begin(o) {
    const G = this.G; this.closeLobby();
    this.n = o.n; this.scores = {}; this.fins = {}; this.ready = new Set(); this.counted = false;
    const go = () => { G.ui.clearScreens(); G.startRun(new NetRun(G, this, o)); };
    if (G.run) G.fadeTo(true, '', () => { G.endRun(); go(); }); else go();
  }
  // ---------------------------------------------------------------- messages from the others
  onMsg(m, f) {
    const G = this.G, run = G.run && G.run.kind === 'net' ? G.run : null;
    switch (m.t) {
      case 'hi': if (this.lob) this.lobby(); if (this.host && run) this.send({ t: 'go', mode: run.mode, town: run.town, race: run.key, n: run.n, late: true }); break;
      case 'go': if (f === 0 && !(m.late && run && run.n === m.n)) { this.pick = { mode: m.mode, town: m.town | 0, race: RACES[m.race] ? m.race : 'pole' }; this.begin({ mode: m.mode, town: m.town | 0, race: this.pick.race, n: m.n | 0 }); } break;
      case 'p': this.pose(f, m.p); break;
      case 'ready': this.ready.add(f); if (this.host && run) run.checkReady(); break;
      case 'count': if (run && f === 0) run.count(); break;
      case 'lit': if (run && run.mode === 'drop') { if (G.flight.chim) G.flight.chim.lightRemote(m.i | 0); this.scores[f] = { s: +m.s || 0, n: +m.c || 0 }; } break;
      case 'end': if (run && f === 0 && run.mode === 'drop') run.end(); break;
      case 'fin': this.fins[f] = +m.time || 0; if (run && run.mode === 'race') run.onFin(f); break;
      case 'lobby': if (f === 0) { if (run) G.fadeTo(true, '', () => { G.endRun(); G.toTitle(null, true); this.lobby(); }); else this.lobby(); } break;
    }
  }
  onPeer(seat, on, left) {
    const G = this.G, R = ROLES[seat];
    if (on) { G.ui.toast(`${R.icon} ${R.name} is here!`, 2); S.jingle(null, 1.5, 7); this.hi(); }
    else {
      G.ui.toast(left ? `${R.icon} ${R.name} left` : `${R.icon} ${R.name} lost the connection…`, 2.5);
      if (left) this.dropRemote(seat);
      if (left && seat === 0) { this.failed('gone'); return; }
    }
    if (this.lob) this.lobby();
    const run = G.run && G.run.kind === 'net' ? G.run : null;
    if (run && run.mode === 'race' && !on) run.onFin(seat);
    if (run && this.host && !on) run.checkReady();
  }
  // ---------------------------------------------------------------- friends' sleighs
  makeRemote(seat) {
    const F = this.G.flight, R = ROLES[seat];
    const r = makeRacer(R.model, { paint: R.paint, name: R.name, elf: R.elf });
    const lab = labelSprite(`${R.icon} ${R.name}`, { h: 1.6, depthTest: true }); lab.position.set(0, 3.6, 0); r.obj.add(lab);
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(1.1, 1.0, 1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g.scale.setScalar(9); g.position.y = 1.2; r.obj.add(g);
    r.obj.visible = false; F.scene.add(r.obj);
    return this.remote[seat] = { ...r, seat, last: null, vel: new THREE.Vector3(), yaw: 0, pitch: 0, bank: 0, sp: 0, prog: 0, seen: 0 };
  }
  dropRemote(seat) { const r = this.remote[seat]; if (r) { this.G.flight.scene.remove(r.obj); delete this.remote[seat]; } }
  clearRemotes() { Object.keys(this.remote).forEach(s => this.dropRemote(+s)); }
  pose(f, p) {
    const run = this.G.run; if (!run || run.kind !== 'net' || !Array.isArray(p) || p.length < 7 || p[8] !== run.n) return;
    const r = this.remote[f] || this.makeRemote(f), now = performance.now() / 1000;
    const pos = new THREE.Vector3(p[0], p[1], p[2]);
    if (r.last && now - r.last.t > 0.02 && now - r.last.t < 1) r.vel.copy(pos).sub(r.last.pos).divideScalar(now - r.last.t);
    r.last = { pos, t: now, yaw: p[3], pitch: p[4], bank: p[5] }; r.sp = p[6]; r.prog = p[7] || 0;
    if (!r.obj.visible) { r.obj.visible = true; r.obj.position.copy(pos); r.yaw = p[3]; }
  }
  tick(dt) {
    const F = this.G.flight, run = this.G.run, now = performance.now() / 1000;
    // where this sleigh is, ten times a second
    this.sendT = (this.sendT || 0) - dt;
    if (this.sendT <= 0 && run) {
      this.sendT = 0.1; const q = v => Math.round(v * 100) / 100;
      this.send({ t: 'p', p: [q(F.pos.x), q(F.pos.y), q(F.pos.z), q(F.yaw), q(F.pitch), q(F.bank), q(F.speed), Math.round(F.race && F.race.prog || 0), run.n] });
    }
    for (const r of Object.values(this.remote)) {
      if (!r.last) continue;
      const age = Math.min(0.35, now - r.last.t);
      if (now - r.last.t > 4) { r.obj.visible = false; continue; }
      const want = r.last.pos.clone().addScaledVector(r.vel, age);
      r.obj.position.lerp(want, 1 - Math.exp(-12 * dt));
      r.yaw += angDiff(r.yaw, r.last.yaw) * Math.min(1, dt * 10); r.pitch = damp(r.pitch, r.last.pitch, 8, dt); r.bank = damp(r.bank, r.last.bank, 8, dt);
      r.obj.rotation.set(r.pitch, r.yaw, r.bank, 'YXZ');
      r.tick(dt, r.sp);
    }
  }
  nearest() {
    const F = this.G.flight; let best = null, bd = 1e9;
    for (const r of Object.values(this.remote)) if (r.obj.visible) { const d = r.obj.position.distanceTo(F.pos); if (d < bd) { bd = d; best = r; } }
    return best ? { r: best, d: bd } : null;
  }
}

// ------------------------------------------------------------------ one game together
export class NetRun {
  constructor(G, net, o) {
    this.G = G; this.net = net; this.kind = 'net'; this.mode = o.mode; this.n = o.n;
    this.town = clamp(o.town | 0, 0, 3); this.key = o.race || 'pole';
    this.houses = false; this.drops = this.mode === 'drop'; this.team = 6;
    const R = ROLES[Math.max(0, net.seat)]; this.paint = R.paint; this.player = R.name; this.driver = R.sleeve;
    this.score = 0; this.mine = 0; this.lit = 0; this.board = 'together';
    this.time = this.limit = 120; this.state = this.mode === 'fly' ? 'play' : 'wait';
    if (this.mode === 'race') { this.def = RACES[this.key]; this.town = this.def.town; this.team = 8; }
  }
  get title() { return this.mode === 'race' ? this.def.name : MODES[this.mode].name; }
  where() { return NAMES.towns[this.town] || NAMES.pole; }
  start() {
    const G = this.G, F = G.flight, net = this.net;
    this.started = true;
    for (const s of net.link ? net.link.peers : []) if (!net.remote[s]) net.makeRemote(s);
    if (this.mode === 'drop' && F.chim) { F.chim.score = (pts, c, mult) => this.onChimney(pts, c, mult); F.chim.setGold(2); }
    if (this.mode === 'race') {
      this.race = new Race(F, this.key, { noRivals: true, wait: true, lane: LANES[Math.max(0, net.seat)], place: me => this.place(me), onDone: r => this.finished(r) });
      F.race = this.race;
      G.fadeTo(true, '', () => { this.race.start(); this.readyUp(); });
      F.hold = true;
    } else if (this.mode === 'drop') { F.hold = true; this.readyUp(); }
    else G.ui.toast(`Flying together in ${this.where()}! Easy Flight steers to your friends.`, 4);
  }
  // waiting on the line until every sleigh has arrived in town
  readyUp() { this.net.send({ t: 'ready', n: this.n }); this.net.ready.add(this.net.seat); this.waitT = 0; if (this.net.host) this.checkReady(); }
  checkReady() {
    const net = this.net; if (!net.host || this.state !== 'wait' || !this.started) return;
    const all = net.seats().every(s => net.ready.has(s));
    if (all || this.waitT > 10) { net.send({ t: 'count', n: this.n }); this.count(); }
  }
  count() {
    if (this.state !== 'wait') return;
    this.state = 'play';
    if (this.race) this.race.go();
    else { this.G.flight.hold = false; this.G.ui.countdown('GO!'); S.bell(null, 1320, 1); this.G.ui.toast('Presents down the chimneys, all together!', 3); }
  }
  onChimney(pts, c, mult) {
    this.mine += pts; this.lit++;
    this.net.send({ t: 'lit', i: c.i, s: this.mine, c: this.lit });
    this.G.ui.pop(`+${pts}${mult > 1 && !c.gold ? ' x' + mult : ''}`, c.p, c.gold || mult > 2 ? 'big' : '');
  }
  onCane() { if (this.mode === 'drop') this.mine += 10; }
  team_() { let s = this.mine, n = this.lit; for (const v of Object.values(this.net.scores)) { s += v.s; n += v.n; } return { s, n }; }
  place(me) { let p = 1; for (const r of Object.values(this.net.remote)) if (this.net.fins[r.seat] || r.prog > me) p++; return p; }
  navPos() { if (this.mode !== 'fly') return null; const n = this.net.nearest(); return n && n.d > 45 ? n.r.obj.position : null; }
  tick(dt) {
    if (this.over && this.mode !== 'race') return;
    const G = this.G, F = G.flight, net = this.net;
    if (!this.started) this.start();
    net.tick(dt);
    if (this.state === 'wait') { this.waitT = (this.waitT || 0) + dt; F.hold = true; if (net.host) this.checkReady(); if (this.mode === 'drop') G.ui.questChip('🤝 Waiting for everyone to get here…'); return; }
    if (this.mode === 'drop') {
      this.time -= dt;
      const t = Math.max(0, this.time), m = Math.floor(t / 60), s = Math.floor(t % 60), T = this.team_();
      G.ui.questChip(`🤝 ${m}:${s < 10 ? '0' : ''}${s} · 🎁 ${T.n} · ${Math.round(T.s).toLocaleString('en-US')}`);
      if (this.time < 20) F.setDawn(Math.min(0.7, (20 - this.time) / 20 * 0.7));
      if (this.time <= 0 && net.host) { net.send({ t: 'end', n: this.n }); this.end(); }
      if (this.time < -3) this.end(); // the host may have gone quiet
    }
    if (this.mode === 'fly') { const n = net.seats().length; G.ui.questChip(`🤝 Room ${net.link ? net.link.code : ''} · ${n} ${n === 1 ? 'sleigh' : 'sleighs'}`); }
    if (this.mode === 'race' && this.done) { this.waitFin += dt; if (this.waitFin > 25 || net.seats().every(s => s === net.seat || net.fins[s] != null || !net.link.peers.has(s))) this.showRace(); }
  }
  end() {
    if (this.over) return; this.over = true;
    const G = this.G; G.flight.setDawn(0.85); G.ui.questChip(null); S.clockBells(G.flight.pos, 3);
    setTimeout(() => G.netOver(this), 1200);
  }
  finished(r) {
    this.result = r; this.score = r.time; this.done = true; this.waitFin = 0;
    this.net.fins[this.net.seat] = r.time; this.net.send({ t: 'fin', time: r.time, n: this.n });
    this.G.ui.toast(`${fmtT(r.time)}! Waiting for the others to finish…`, 3);
  }
  onFin() { /* checked every frame in tick */ }
  showRace() { if (this.over) return; this.over = true; this.G.netOver(this); }
  // the lines for the end card
  lines() {
    const net = this.net;
    if (this.mode === 'race') {
      const L = net.seats().map(s => ({ s, t: net.fins[s] })).sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9));
      return L.map((e, i) => [ROLES[e.s].icon, `${e.t != null ? `${ord(i + 1)} · ${fmtT(e.t)}` : 'still flying…'} · ${ROLES[e.s].name}${e.s === net.seat ? ' (you)' : ''}`]);
    }
    const L = [[this.net.role.icon, `${this.lit} ${this.lit === 1 ? 'chimney' : 'chimneys'} · ${ROLES[net.seat].name} (you)`]];
    for (const [s, v] of Object.entries(net.scores)) L.push([ROLES[s].icon, `${v.n} ${v.n === 1 ? 'chimney' : 'chimneys'} · ${ROLES[s].name}`]);
    return L;
  }
  teamName() { return this.net.seats().map(s => ROLES[s].name).join(' & '); }
}
