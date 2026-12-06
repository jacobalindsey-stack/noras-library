// Christmas Dash: the quick games that start in one tap and end with a score.
//
//   Quick Dash    one town, three minutes of night: presents down chimneys,
//                 candy canes, gold chimneys, and the houses on the list
//                 (the clock waits while Santa is inside a house)
//   Present Drop  ninety seconds, chimneys only
//
// A run plays on a throwaway save (never stored), so the story sleighs are
// never touched. The score goes to the Hall of Fame (scores.js).
import { S } from './audio.js';
import { NAMES } from './names.js';
import { Race, RACES, fmtT, ord } from './race.js';

export class QuickRun {
  constructor(G, o = {}) {
    this.G = G; this.kind = o.kind || 'quick';
    this.town = o.town ?? 0;
    this.drops = true; this.houses = this.kind === 'quick';
    this.time = this.limit = o.time || (this.kind === 'quick' ? 180 : 90);
    this.board = this.kind === 'quick' ? `quick-${this.town}` : 'drop';
    this.score = 0; this.parts = { chim: 0, gold: 0, canes: 0, houses: 0, combo: 0 };
    this.player = o.player || null; this.turn = o.turn || null; this.paint = o.paint; this.driver = o.driver;
    this.over = false; this.warned = false; this.started = false;
  }
  get title() { return this.kind === 'quick' ? 'Quick Dash' : 'Present Drop'; }
  // called once the sleigh is flying in the town
  start() {
    const G = this.G, F = G.flight;
    this.started = true;
    if (F.chim) { F.chim.score = (pts, c, mult) => this.onChimney(pts, c, mult); F.chim.setGold(3); }
    G.ui.toast(this.kind === 'quick' ? 'Deliver all you can before dawn!' : 'Presents down the chimneys! Look for the green ring', 3.5);
    S.newThing();
  }
  onChimney(pts, c, mult) {
    this.score += pts; if (c.gold) this.parts.gold++; else this.parts.chim++;
    this.parts.combo = Math.max(this.parts.combo, mult);
    this.G.ui.pop(`+${pts}${mult > 1 && !c.gold ? ' x' + mult : ''}`, c.p, c.gold || mult > 2 ? 'big' : '');
  }
  onCane() { this.score += 10; this.parts.canes++; }
  onHouse(r) { const pts = r.stars * 500 + (!r.caught && r.stars === 3 ? 500 : 0); this.score += pts; this.parts.houses++; return pts; }
  chip() {
    const t = Math.max(0, this.time), m = Math.floor(t / 60), s = Math.floor(t % 60);
    const who = this.player ? `${this.player} · ` : '';
    return `${who}🌙 ${m}:${s < 10 ? '0' : ''}${s} · 🎁 ${Math.round(this.score).toLocaleString('en-US')}`;
  }
  tick(dt) {
    if (this.over) return;
    if (!this.started) this.start();
    const G = this.G, F = G.flight;
    this.time -= dt;
    G.ui.questChip(this.chip());
    // the sky starts to lighten in the last half minute
    if (this.time < 30) F.setDawn(Math.min(0.7, (30 - this.time) / 30 * 0.7));
    if (this.time < 30 && !this.warned) { this.warned = true; G.ui.toast('The sky is getting light! Hurry!', 3); S.clockBells(F.pos, 2); }
    if (this.time <= 0) this.end();
  }
  end() {
    if (this.over) return; this.over = true;
    const G = this.G, F = G.flight;
    F.setDawn(0.85); G.ui.questChip(null);
    S.clockBells(F.pos, 4);
    setTimeout(() => G.runOver(this), 900);
  }
  // the lines on the score card
  tally() {
    const p = this.parts, L = [];
    L.push(['🎁', `${p.chim} ${p.chim === 1 ? 'chimney' : 'chimneys'}`]);
    if (p.gold) L.push(['🌟', `${p.gold} gold ${p.gold === 1 ? 'chimney' : 'chimneys'}`]);
    if (this.houses) L.push(['🏠', `${p.houses} ${p.houses === 1 ? 'house' : 'houses'} visited`]);
    L.push(['🍬', `${p.canes} ${p.canes === 1 ? 'candy cane' : 'candy canes'}`]);
    if (p.combo > 1) L.push(['🔥', `Best combo x${p.combo}`]);
    return L;
  }
  where() { return NAMES.towns[this.town]; }
}

// ------------------------------------------------------------------ a race, as a quick game
export class RaceRun {
  constructor(G, o = {}) {
    this.G = G; this.kind = 'race'; this.key = o.key || 'pole'; this.def = RACES[this.key];
    this.town = this.def.town; this.drops = false; this.houses = false;
    this.board = `race-${this.key}`; this.score = 0; this.player = o.player || null; this.turn = o.turn || null;
    this.paint = o.paint; this.driver = o.driver; this.team = 8; this.fromStory = !!o.fromStory;
  }
  get title() { return this.def.name; }
  where() { return NAMES.towns[this.town] || NAMES.pole; }
  tick() {
    if (this.race || this.over) return;
    const G = this.G, F = G.flight;
    this.race = new Race(F, this.key, { onDone: r => { this.result = r; this.score = r.time; this.over = true; G.runOver(this); } });
    F.race = this.race;
    G.fadeTo(true, '', () => this.race.start());
    F.hold = true;
  }
  again() { return new RaceRun(this.G, { key: this.key, player: this.player, paint: this.paint, fromStory: this.fromStory }); }
  overTitle() { const p = this.result.place; return p === 1 ? '🥇 You won!' : p === 2 ? '🥈 Second place!' : '🥉 Third place'; }
  big() { return fmtT(this.result.time); }
  tally() { return this.result.rivals.map(r => ['🏁', `${r.name}: ${fmtT(r.time)}`]); }
}
