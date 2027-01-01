// Space Race: rooms. Someone makes a room and shares its code or link; up to
// four people join, each in their own car. The one who made it sets the rules
// and starts. Every device drives its own car; the maker's also drives any
// extra cars. If somebody's connection drops, their car is driven for them
// until they're back.
import { Link, newCode, cleanCode, validCode } from './net.js';
import { CARS, RIVALS, GLOWS } from './names.js';
import { SPECS, PART_KEYS, stock, fresh } from './cars.js';
import { S } from './audio.js';
import { clamp } from './util.js';
const WHY = { noroom: 'There\'s no room with that code. Check it with your friend.', full: 'That room already has four racers.', taken: 'That code is busy. Try again.', net: 'Couldn\'t reach the room. Is this device online?', lost: 'The connection was lost.', csp: 'Rooms only work at noralindsey.com.', old: 'This copy is out of date. Reload the page.' };
const okCar = c => c && SPECS[c.car] && GLOWS[c.glow] ? { car: c.car, glow: c.glow, lv: Object.fromEntries(PART_KEYS.map(k => [k, clamp(Math.round(+((c.lv || {})[k]) || 0), 0, 3)])) } : null;
export class Room {
  constructor(code, o) {
    this.o = o; this.A = o.api; this.who = {}; this.rules = { even: true, fill: true, diff: 1 }; this.state = 'lobby'; const make = !code; const c = make ? newCode() : cleanCode(code); if (!validCode(c)) { setTimeout(() => this.fail('A code is four letters.'), 0); return; }
    this.code = c; this.link = new Link(c, make ? 'make' : 'join', { onMsg: (m, f) => this.msg(m, f), onPeer: (s, on, left) => this.peer(s, on, left), onFail: w => this.fail(WHY[w] || WHY.lost), onDrop: () => { this.A.hud.msg('Reconnecting...'); }, onBack: () => { this.hello(); this.A.hud.msg('Back again'); } });
    this.link.ready.then(() => { this.seat = this.link.seat; this.hello(); this.draw(); S.pickup(); }, e => this.fail(WHY[e.message] || WHY.net));
  }
  // whoever has the lowest seat runs the room, so it carries on if its maker goes
  get boss() { return this.seats()[0]; }
  get host() { return this.seat === this.boss; }
  fail(w) { if (this.dead) return; this.dead = true; if (this.link) this.link.shut(); this.o.fail(w); }
  close() { this.dead = true; if (this.link) this.link.close(); }
  card() { const p = this.A.mePlayer(true), s = Object.keys(GLOWS).find(k => GLOWS[k][1] === p.glow); return { car: p.car, lv: p.lv, glow: s }; }
  hello() { this.link.send({ t: 'me', c: this.card(), st: this.state }); if (this.host) this.link.send({ t: 'rules', r: this.rules }); }
  peer(s, on, left) { if (!on) { if (left || this.state === 'lobby') delete this.who[s]; } else this.hello(); this.owners(); if (this.state === 'lobby') this.draw(); if (!on && this.state === 'race' && this.names) this.A.hud.msg(`${this.names[s] || 'A racer'} dropped out`, 1); }
  msg(m, f) {
    if (m.t === 'me') { const c = okCar(m.c); if (c) { const isNew = !this.who[f]; this.who[f] = c; if (isNew) S.pickup(); if (this.state === 'lobby') this.draw(); } }
    else if (m.t === 'rules' && f === this.boss && m.r) { this.rules = { even: !!m.r.even, fill: !!m.r.fill, diff: clamp(m.r.diff | 0, 0, 2) }; if (this.state === 'lobby') this.draw(); }
    else if (m.t === 'start' && f === this.boss) this.start(m);
    else if (m.t === 'set' && this.host) { this.ready.add(f); this.maybeGo(); }
    else if (m.t === 'go' && f === this.boss) { if (this.race) this.race.hold = false; }
    else if (this.race && (this.state === 'race')) this.race.netIn(m);
  }
  seats() { return [this.seat, ...this.link.peers].sort((a, b) => a - b); }
  toLobby() { this.state = 'lobby'; this.race = null; this.A.demo(); this.hello(); this.draw(); }
  draw() {
    if (this.dead || this.seat === undefined) return; const A = this.A, me = this.card(), L = this.seats(), H = this.host, url = `${location.origin}${location.pathname}?join=${this.code}`, r = this.rules, n = L.length;
    A.G.mode = 'lobby'; const row = s => { const c = s === this.seat ? me : this.who[s]; return `<li style="--g:${c ? GLOWS[c.glow][1] : '#888'}"><b>${s + 1}</b><span>${s === this.seat ? 'You' : 'Racer ' + (s + 1)}</span><em>${c ? CARS[c.car].name : 'joining...'}</em></li>`; };
    const tog = (k, t) => `<button class="tog ${r[k] ? 'on' : ''}" data-a="rule:${k}" ${H ? '' : 'disabled'}><i></i>${t}</button>`;
    A.page('lobby', `${A.head('Room')}<div class="scroll"><div class="trips"><section class="trip"><h3>Room code</h3><div class="bigcode" aria-label="${[...this.code].join(' ')}">${A.textSVG(this.code, { w: 0.55 })}</div><button class="btn" data-a="copy">Share the link</button></section>
      <section class="trip"><h3>On the grid</h3><ol class="who">${L.map(row).join('')}</ol><div class="opts col">${tog('even', 'Same parts for everyone')}${tog('fill', 'Add cars to make three')}</div><button class="btn sm" data-a="car">Change my car</button>${H ? `<button class="btn go" data-a="start" ${n < 2 && !r.fill ? 'disabled' : ''}>${n < 2 ? 'Start without waiting' : 'Start the race'}</button>` : `<p class="wait">Racer ${this.boss + 1} starts the race.</p>`}</section></div></div>`, {
      back: () => { this.close(); A.title(); }, copy: async (_, b) => { try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: 'Space Race', text: `Race me! Room ${this.code}`, url }); else { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } } catch (e) { if (e.name !== 'AbortError') b.textContent = 'Code: ' + this.code; } },
      rule: k => { if (!H) return; r[k] = !r[k]; this.link.send({ t: 'rules', r }); this.draw(); }, car: () => { A.shop(); }, start: () => this.launch() });
  }
  launch() { // the maker sets the grid and tells everyone
    const L = this.seats().filter(s => s === this.seat || this.who[s]), ros = L.map(s => ({ s, c: s === this.seat ? this.card() : this.who[s] })), used = new Set(ros.map(q => q.c.glow)), cars = Object.keys(SPECS).sort((a, b) => ros.filter(q => q.c.car === a).length - ros.filter(q => q.c.car === b).length), free = Object.keys(GLOWS).filter(g => !used.has(g)), bots = []; if (this.rules.fill) for (let i = 0; ros.length + i < 3; i++) bots.push({ n: RIVALS[i].name, c: { car: cars[i], glow: free[i], lv: stock() } });
    const m = { t: 'start', seed: 1 + Math.floor(Math.random() * 1e6), ros, bots, r: this.rules }; this.ready = new Set([this.seat]); this.link.send(m); this.start(m);
  }
  start(m) {
    const ros = (Array.isArray(m.ros) ? m.ros : []).slice(0, 4).map(q => ({ s: q.s | 0, c: okCar(q.c) })).filter(q => q.c), bots = (Array.isArray(m.bots) ? m.bots : []).slice(0, 2).map((b, i) => ({ n: RIVALS[i].name, c: okCar(b.c) })).filter(b => b.c); if (!ros.some(q => q.s === this.seat)) return;
    const even = !!(m.r && m.r.even), P = [], lv = c => c.lv; this.names = {};
    for (const q of ros) { const name = q.s === this.seat ? 'You' : 'Racer ' + (q.s + 1); this.names[q.s] = name; P.push({ name, car: q.c.car, lv: lv(q.c), tlv: even ? stock() : null, wear: fresh(), glow: GLOWS[q.c.glow][1], kind: q.s === this.seat ? 'me' : 'net', seat: q.s }); } for (const b of bots) P.push({ name: b.n, car: b.c.car, lv: lv(b.c), wear: fresh(), glow: GLOWS[b.c.glow][1], kind: 'net', seat: -1 });
    // two racers in the same colour are told apart by their lights
    const seen = new Set(); for (const p of P) { if (seen.has(p.glow)) { const f = Object.values(GLOWS).find(g => !seen.has(g[1]) && !P.some(q => q !== p && q.glow === g[1])); if (f) p.glow = f[1]; } seen.add(p.glow); }
    this.state = 'race'; this.race = this.A.begin('mercury', P, { seed: clamp(m.seed | 0, 1, 1e7), diff: 1, hold: true, net: { send: o => this.link.send(o) } }); this.owners(); this.heldT = 0; if (this.host) this.maybeGo(); else setTimeout(() => this.link.send({ t: 'set' }), 400);
  }
  maybeGo() { if (!this.race || !this.race.hold) return; if (this.seats().every(s => this.ready.has(s)) || this.heldT > 12) { this.link.send({ t: 'go' }); this.race.hold = false; } }
  // who drives what: your own car, and if you're the first one here, every car without a driver
  owners() { if (!this.race) return; const on = this.seats(), boss = on[0] === this.seat; for (const c of this.race.cars) { if (c.p.seat === this.seat) continue; const was = c.kind; c.kind = on.includes(c.p.seat) ? 'net' : boss ? 'bot' : 'net'; if (was === 'net' && c.kind === 'bot' && c.q) c.v = c.q.v; } }
  tick(dt) { if (this.state === 'race' && this.race && this.race.hold) { this.heldT = (this.heldT || 0) + dt; if (this.host) this.maybeGo(); else if (this.heldT > 15) this.race.hold = false; } }
}
