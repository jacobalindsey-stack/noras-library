// Christmas Dash: starts everything and moves between the title, the sky,
// the houses and the cards in between. Saves after every delivery.
import { Gfx, initMaterials } from './gfx.js';
import { UI, drawElfFace } from './ui.js';
import { Input } from './input.js';
import * as SV from './save.js';
import { Flight } from './flight.js';
import { House } from './house.js';
import { tickLoops, setPrefs, S } from './audio.js';
import { musicTick, playSong } from './music.js';
import { TOWNS } from './towns.js';
import { NAMES } from './names.js';
import { CREW } from './models.js';
import { $, clamp } from './util.js';

const ELF_AT = [2, 6, 10, 16]; // milk and cookies it takes for each new elf

class Game {
  constructor() {
    this.save = SV.load();
    this.gfx = new Gfx($('#view'));
    initMaterials();
    this.input = new Input($('#view'));
    this.ui = new UI(this);
    this.easy = !!this.save.settings.easy;
    this.listMini = innerHeight < 520;
    this.flight = new Flight(this);
    this.house = new House(this);
    this.mode = 'loading'; this.paused = false; this.t = 0; this.speed = 1;
    this.applySettings();
    this.input.onKey = (c) => this.key(c);
    // save whenever the page is put away (switching apps, closing the tab, the iPad sleeping)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.persist(); });
    addEventListener('pagehide', () => this.persist());
    // and every half minute while flying, so candy magic and Elfy finds are kept
    setInterval(() => { if (this.mode === 'flight' && !this.paused) this.persist(); }, 30000);
    this.input.onRelease = () => { Object.values(this.ui.hold).forEach(h => h.release && h.release()); };
    window.CD = this;
  }
  async boot() {
    this.ui.loading(0.2);
    await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1500))]);
    this.ui.loading(0.5);
    await new Promise(r => setTimeout(r, 30));
    this.flight.enter({ from: 'title', town: this.save.town });
    this.ui.loading(1);
    this.titleScreen();
    this.last = performance.now();
    const loop = ts => { requestAnimationFrame(loop); this.frame(ts); };
    requestAnimationFrame(loop);
  }
  frame(ts) {
    let dt = clamp((ts - this.last) / 1000, 0, 0.05); this.last = ts;
    if (!this.paused) {
      const steps = this.speed || 1;
      for (let i = 0; i < steps; i++) {
        this.t += dt;
        if (this.mode === 'flight' || this.mode === 'title') this.flight.update(dt, this.t);
        else if (this.mode === 'house') this.house.update(dt, this.t);
      }
    }
    if (!this.noRender || Math.floor(this.t * 10) % 20 === 0) this.gfx.render(dt);
    musicTick(); tickLoops(dt);
  }
  // ---------------------------------------------------------------- screens
  titleScreen() {
    this.mode = 'title'; this.ui.mode(null);
    playSong('deck', { fade: 1 });
    const towns = this.save.unlocked;
    this.titleEl = this.ui.title({
      cont: this.save.started, towns,
      play: () => this.startPlay(),
      settings: () => { this.titleEl.style.display = 'none'; this.ui.settings(() => { this.titleEl.style.display = ''; }); },
      towns: () => this.townPicker(),
    });
  }
  startPlay() {
    this.ui.clearScreens(); this.titleEl = null;
    this.save.started = true; this.persist();
    this.mode = 'flight';
    playSong(this.flight.def.song, { fade: 1.2 });
    this.flight.play();
  }
  townPicker() {
    this.titleEl.style.display = 'none';
    const btns = TOWNS.slice(0, this.save.unlocked).map((t, i) => ({ label: `${t.name}`, cls: i === this.save.town ? 'gold' : 'ghost', fn: () => { this.save.town = i; this.persist(); this.flight.loadTown(i); this.flight.enter({ from: 'title', town: i }); this.ui.clearScreens(); this.titleScreen(); } }));
    btns.push({ label: 'Back', cls: 'green', fn: () => { this.titleEl.style.display = ''; } });
    this.ui.card({ title: 'Towns', html: '<p>Fly over any town you\'ve reached.</p>', buttons: btns });
  }
  pause() {
    if (this.paused || !(this.mode === 'flight' || this.mode === 'house')) return;
    this.paused = true; this.input.onRelease();
    const resume = () => { this.paused = false; this.last = performance.now(); };
    const btns = [
      { label: 'Keep going', cls: 'green', fn: resume },
      { label: 'Settings', cls: 'ghost', fn: () => this.ui.settings(() => this.pausedCardAgain()) },
      { label: 'Title', cls: 'ghost', fn: () => { this.paused = false; if (this.mode === 'house') this.house.exit(); this.flight.loadTown(this.save.town); this.flight.enter({ from: 'title' }); this.titleScreen(); } },
    ];
    this.ui.card({ title: 'Paused', html: this.mode === 'house' ? '<p>The house is holding its breath.</p>' : '', buttons: btns });
  }
  pausedCardAgain() { this.paused = false; this.pause(); }
  // ---------------------------------------------------------------- controls
  key(c) {
    if (c === 'Escape' || c === 'KeyP') { if (this.paused) return; this.pause(); return; }
    if (this.mode === 'title' && (c === 'Enter' || c === 'Space') && this.titleEl && this.titleEl.style.display !== 'none' && !document.querySelector('.card')) { this.startPlay(); return; }
    if (this.paused) return;
    if (this.mode === 'flight') {
      if (c === 'KeyX') this.press('roll');
      if (c === 'KeyC') this.press(this.flight.quest && this.flight.quest.canDrop && this.flight.quest.canDrop() ? 'drop' : 'dash');
      if (c === 'KeyQ') this.toggleEasy();
    }
    if (this.mode === 'house') {
      if (c === 'Space' || c === 'KeyE' || c === 'Enter') this.press('act');
      if (c === 'Digit1' || c === 'Digit2' || c === 'Digit3' || c === 'Digit4') this.press('elf', +c.slice(5) - 1);
      if (c === 'KeyR') this.press('rush');
      if (c === 'KeyT') this.toggleTiptoe();
    }
  }
  press(what, arg) {
    if (this.paused) return;
    if (this.mode === 'flight') {
      if (what === 'roll') this.flight.roll();
      if (what === 'dash') this.flight.dashGo();
      if (what === 'drop' && this.flight.quest && this.flight.quest.drop) this.flight.quest.drop();
    } else if (this.mode === 'house') this.house.press(what, arg);
  }
  toggleEasy() { this.easy = !this.easy; this.ui.setEasy(this.easy); S.click(); this.ui.toast(this.easy ? 'Easy Flight: the sleigh flies to the gold ring' : 'Easy Flight off', 2); }
  toggleList() { this.listMini = !this.listMini; this.flight.refreshHud(); }
  pickTarget(i) { this.flight.pick(i); }
  toggleTiptoe() { this.save.settings.tiptoe = !this.save.settings.tiptoe; this.ui.setTiptoe(this.save.settings.tiptoe); S.click(); }
  applySettings() {
    const st = this.save.settings;
    setPrefs({ sound: st.sound, music: st.music });
    this.ui.applySize(); this.ui.applyLayout(); this.ui.setTiptoe(st.tiptoe);
    this.persist();
  }
  refreshHud() { if (this.mode === 'flight') this.flight.refreshHud(); if (this.mode === 'house') this.house.refreshHud(); }
  eraseAll() { SV.wipe(); location.reload(); }
  persist() { return SV.store(this.save); }
  saveNow() { const ok = this.persist(); this.ui.toast(ok ? 'Game saved!' : 'Couldn\'t save on this device', 2); return ok; }
  fadeTo(on, style, cb) {
    const f = $('#fade'); f.className = 'on' + (style ? ' ' + style : '');
    setTimeout(() => { cb && cb(); requestAnimationFrame(() => requestAnimationFrame(() => { f.className = style ? style : ''; })); }, 420);
  }
  // ---------------------------------------------------------------- houses
  enterHouse(h) {
    this.flight.exit();
    this.mode = 'house';
    this.house.enter(h, this.flight.townIdx);
  }
  // called by the house when Santa goes back up the chimney (or gets caught, or time's up)
  houseDone(r) {
    const sv = this.save, ts = sv.towns[this.flight.townIdx];
    const treatsBefore = sv.treats;
    sv.treats += r.treats;
    const elvesBefore = sv.elves;
    sv.elves = ELF_AT.filter(n => sv.treats >= n).length;
    if (r.photo) sv.photos++;
    if (r.caught) sv.caught++;
    let firstTime = false;
    if (r.house.burrow) { const q = this.flight.def.quests.find(q => q.type === 'buns'); ts.quests[q.id] = Math.max(ts.quests[q.id] || 0, r.stars); if (this.flight.quest) { this.flight.quest.end(true); this.flight.quest = null; } }
    else { firstTime = ts.houses[r.house.id] == null; ts.houses[r.house.id] = Math.max(ts.houses[r.house.id] || 0, r.stars); }
    this.persist();
    // the results card
    const ui = this.ui;
    const lines = r.tally.map(([ok, txt]) => `<span>${ok ? '✅' : '➖'}</span><b>${txt}</b>`).join('');
    let extra = '';
    if (r.photoCanvas) extra += '<div class="photo"><canvas width="256" height="180"></canvas>Caught on camera!</div>';
    const newElf = sv.elves > elvesBefore ? sv.elves - 1 : -1;
    if (newElf >= 0) extra += `<div class="newelf"><canvas width="112" height="112"></canvas><div><b>${NAMES.elves[newElf]} joined your crew!</b><br>${['Throws a squeaky toy so pets run off to play.', 'Sprinkles hush dust: no footstep makes a sound.', 'Packs away every trap in the house.', 'Sings a lullaby: everyone sleeps tight.'][newElf]}</div></div>`;
    else if (sv.elves < 4) { const need = ELF_AT[sv.elves] - sv.treats; extra += `<p style="font-size:17px;opacity:.85">🍪 ${need} more milk & cookies for the next elf</p>`; }
    if (sv.elves >= 4 && elvesBefore < 4) extra += '<p><b>All four elves! Fill the candy meter for an ELF RUSH.</b></p>';
    const title = r.caught ? 'Ho ho... caught!' : r.timeUp ? 'Christmas magic!' : r.stars === 3 ? 'Perfect!' : 'Delivered!';
    S.fanfare();
    ui.card({
      title,
      html: `${ui.stars(r.stars)}<div class="tally">${lines}</div>${extra}`,
      buttons: [{ label: 'Back to the sleigh!', cls: 'green', fn: () => this.backToSleigh(r.house) }],
      onShow: c => {
        ui.popStars(c, r.stars);
        const pc = c.querySelector('.photo canvas'); if (pc && r.photoCanvas) pc.getContext('2d').drawImage(r.photoCanvas, 0, 0, 256, 180);
        const ec = c.querySelector('.newelf canvas'); if (ec) drawElfFace(ec, { tunic: CREW[newElf].tunic, hat: CREW[newElf].hat });
        if (newElf >= 0) setTimeout(() => S.newThing(), 1500);
      },
    });
  }
  backToSleigh(h) {
    this.fadeTo(true, 'soot', () => {
      this.house.exit();
      this.mode = 'flight';
      const before = Object.keys(this.save.towns[this.flight.townIdx].houses).length;
      this.flight.afterHouse = () => this.afterHouseNews();
      this.flight.enter({ from: 'house', house: h });
    });
  }
  afterHouseNews() {
    const F = this.flight, st = this.save.towns[F.townIdx], n = Object.keys(st.houses).length;
    const newQ = F.def.quests.find(q => q.after === n && st.quests[q.id] == null);
    if (n >= 5 && !st.done) { st.done = true; this.persist(); this.ui.toast(F.townIdx < 2 ? 'Every house delivered! Fly through the star gate' : 'Every house delivered! Fly home through the star gate', 4); S.newThing(); F.target = null; F.refreshHud(); const gi = F.items.findIndex(it => it.kind === 'gate'); if (gi >= 0) F.pick(gi); }
    else if (newQ) { setTimeout(() => { this.ui.toast(`New on your list: ${newQ.title}`, 3.5); S.clockBells(F.town.landmarks.clock || F.pos, 3); }, 600); }
    if (F.target && F.target.kind === 'house' && st.houses[F.def.houses[F.target.k].id] != null) { F.pickDefaultTarget(); F.refreshHud(); }
  }
  questCard(def, stars, cb) {
    const ui = this.ui; S.fanfare();
    this.paused = true;
    ui.card({ title: def.title, html: ui.stars(stars) + '<p>Ho ho ho! Lovely work.</p>', buttons: [{ label: 'Keep flying', cls: 'green', fn: () => { this.paused = false; this.last = performance.now(); cb && cb(); } }], onShow: c => ui.popStars(c, stars) });
  }
  nextTown() {
    const sv = this.save;
    if (this.flight.townIdx >= 2) { this.ending(); return; }
    sv.town = this.flight.townIdx + 1; sv.unlocked = Math.max(sv.unlocked, sv.town + 1); this.persist();
    this.flight.loadTown(sv.town);
    this.flight.enter({ from: 'town', town: sv.town });
  }
  ending() {
    const sv = this.save; sv.ended = true; this.persist();
    playSong('silent', { restart: true, fade: 1 });
    let stars = 0; sv.towns.forEach(t => { Object.values(t.houses).forEach(s => stars += s); Object.values(t.quests).forEach(s => stars += s); });
    this.flight.enter({ from: 'town', town: 2 });
    this.paused = true;
    this.ui.card({
      title: 'Merry Christmas!',
      html: `<p>Every present delivered, and back to the North Pole before sunrise.</p><div class="tally"><span>⭐</span><b>${stars} stars</b><span>🧝</span><b>${sv.elves} elves in the crew</b><span>🎄</span><b>${NAMES.elfy} found ${sv.elfy} times</b><span>🍪</span><b>${sv.treats} milk & cookies</b></div>`,
      buttons: [{ label: 'Keep flying', cls: 'green', fn: () => { this.paused = false; this.last = performance.now(); } }, { label: 'Title', cls: 'ghost', fn: () => { this.paused = false; this.flight.enter({ from: 'title' }); this.titleScreen(); } }],
    });
  }
}
const G = new Game();
G.boot();
