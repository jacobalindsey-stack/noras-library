// Christmas Dash: starts everything and moves between the title, the story
// pages, the sky, the houses and the cards in between. Three sleighs (save
// slots) live side by side; the game saves after every delivery, every find,
// and every half minute of flying.
//
// The night, chapter by chapter (save.chapter):
//   0  the North Pole, after the storm: practice rings, then the star gate south
//   1  Candy Cane Corner     2  Sugar Plum Village     3  Gingerbread City
//      (each: five houses and a lost reindeer open the star gate)
//   4  the storm over the North Pole: lanterns, the last reindeer, the Star
//   5  Christmas morning: the story is done, fly anywhere
import { Gfx, initMaterials, makeEnv } from './gfx.js';
import { UI, drawElfFace } from './ui.js';
import { Input } from './input.js';
import * as SV from './save.js';
import { Flight } from './flight.js';
import { House } from './house.js';
import { Maps, totalStars, canVisit } from './map.js';
import { tickLoops, setPrefs, S } from './audio.js';
import { musicTick, playSong } from './music.js';
import { TOWNS } from './towns.js';
import { NAMES, STORY, PAINTS, LEVELS, UPGRADES, tell } from './names.js';
import { CREW } from './models.js';
import { $, clamp } from './util.js';

const ELF_AT = [2, 6, 10, 16]; // milk and cookies it takes for each new elf
const GLOBE_PAINT = ['candy', 'plum', 'ginger'];

class Game {
  constructor() {
    this.meta = SV.meta();
    this.settings = this.meta.settings;
    this.slot = clamp(this.meta.last | 0, 0, SV.SLOTS - 1);
    this.save = SV.load(this.slot); this.save.settings = this.settings;
    this.gfx = new Gfx($('#view'));
    initMaterials();
    makeEnv(this.gfx.renderer);
    this.input = new Input($('#view'));
    this.ui = new UI(this);
    this.maps = new Maps(this);
    this.easy = !!this.settings.easy;
    this.listMini = innerHeight < 520;
    this.flight = new Flight(this);
    this.house = new House(this);
    this.mode = 'loading'; this.paused = false; this.t = 0; this.speed = 1;
    this.applySettings();
    this.input.onKey = (c) => this.key(c);
    this.input.onPad = b => this.pad(b);
    this.input.onPadStick = d => this.ui.padMenu(d);
    this.input.onPadConnect = on => { if (on && this.mode !== 'loading') this.ui.toast('Controller ready!', 2); };
    // save whenever the page is put away (switching apps, closing the tab, the iPad sleeping)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.persist(); });
    addEventListener('pagehide', () => this.persist());
    // and every half minute while flying, so candy canes, globes and Elfy finds are kept
    setInterval(() => { if ((this.mode === 'flight' || this.mode === 'house') && !this.paused) this.persist(); }, 30000);
    this.input.onRelease = () => { Object.values(this.ui.hold).forEach(h => h.release && h.release()); };
    window.CD = this;
  }
  get level() { return LEVELS[this.save.level] || LEVELS.merry; }
  async boot() {
    this.ui.loading(0.2);
    await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1500))]);
    this.ui.loading(0.5);
    await new Promise(r => setTimeout(r, 30));
    this.flight.enter({ from: 'title', town: this.save.started ? this.save.town : 3 });
    this.ui.loading(1);
    this.titleScreen();
    this.last = performance.now();
    const loop = ts => { requestAnimationFrame(loop); this.frame(ts); };
    requestAnimationFrame(loop);
  }
  frame(ts) {
    let dt = clamp((ts - this.last) / 1000, 0, 0.05); this.last = ts;
    this.input.pollPad();
    if (!this.paused) {
      const steps = this.speed || 1;
      for (let i = 0; i < steps; i++) {
        this.t += dt;
        if (this.mode === 'flight' || this.mode === 'title' || this.mode === 'story') this.flight.update(dt, this.t);
        else if (this.mode === 'house') this.house.update(dt, this.t);
      }
      if ((this.mode === 'flight' || this.mode === 'house') && this.save.started) this.save.play = (this.save.play || 0) + dt * steps;
    }
    if (!this.noRender || Math.floor(this.t * 10) % 20 === 0) this.gfx.render(dt);
    musicTick(); tickLoops(dt);
  }
  // ---------------------------------------------------------------- the story so far
  poleMode() { const c = this.save.chapter; return c === 0 ? 'prologue' : c === 4 ? 'storm' : 'free'; }
  // the Christmas Eve clock on the dashboard: 8 PM at the start, nearly 6 AM at the end
  storyHours() {
    const sv = this.save; if (sv.chapter >= 5) return 30.5;
    let n = 0; sv.towns.forEach(t => n += Object.keys(t.houses).length);
    return 20 + n / 15 * 8.6 + (sv.chapter >= 4 ? 0.6 : 0) + Math.min(0.5, (this.flight.tsec || 0) / 1800);
  }
  chapterName(sv = this.save) {
    if (!sv.started) return '';
    if (sv.chapter >= 5) return 'Christmas morning';
    if (sv.chapter === 0) return NAMES.pole;
    const c = STORY.chapters[sv.chapter - 1]; return `${c.title}: ${c.name}`;
  }
  // ---------------------------------------------------------------- screens
  titleScreen() {
    this.mode = 'title'; this.ui.mode(null); this.paused = false;
    playSong('deck', { fade: 1 });
    this.titleEl = this.ui.title({
      cont: this.save.started, line: this.save.started ? this.slotLine(this.save, this.slot) : '',
      any: [0, 1, 2].some(i => SV.peek(i)),
      play: () => this.save.started ? this.startPlay() : this.newGame(this.slot),
      sleighs: () => this.slotPicker(),
      settings: () => { this.titleEl.style.display = 'none'; this.ui.settings(() => { this.titleEl.style.display = ''; }); },
    });
  }
  slotLine(sv, i) {
    const h = Math.floor((sv.play || 0) / 3600), m = Math.floor((sv.play || 0) / 60) % 60;
    return { head: `Sleigh ${i + 1} · ${this.chapterName(sv)}`, sub: `⭐ ${totalStars(sv)} · 🦌 ${sv.team || 4}/8 · ❄️ ${sv.globes.reduce((a, g) => a + g.length, 0)}/15 · ${(LEVELS[sv.level] || LEVELS.merry).name} · ${h ? h + ' h ' : ''}${m} min` };
  }
  slotPicker() {
    if (this.titleEl) this.titleEl.style.display = 'none';
    const back = () => { if (this.titleEl) this.titleEl.style.display = ''; };
    const slots = [0, 1, 2].map(i => { const s = SV.peek(i); return s ? this.slotLine(s, i) : null; });
    this.ui.slots({
      slots, current: this.slot,
      pick: i => { if (SV.peek(i)) this.switchSlot(i); else this.newGame(i, () => this.slotPicker()); },
      erase: i => this.ui.card({ title: `Erase Sleigh ${i + 1}?`, html: '<p>Every delivery, star, reindeer and snow globe on this sleigh will be gone.</p>', buttons: [{ label: 'Keep it', cls: 'green', fn: () => this.slotPicker() }, { label: 'Erase', fn: () => { SV.wipe(i); if (i === this.slot) { this.save = SV.fresh(); this.save.settings = this.settings; } this.slotPicker(); } }] }),
      back,
    });
  }
  switchSlot(i) {
    this.slot = i; this.meta.last = i; SV.storeMeta(this.meta);
    this.save = SV.load(i); this.save.settings = this.settings;
    this.flight.setPaint(this.save.paint); this.flight.setTeam(this.save.team || 4);
    this.flight.loadTown(this.save.started ? this.save.town : 3, true);
    this.flight.enter({ from: 'title' });
    this.ui.clearScreens(); this.titleScreen();
  }
  newGame(slot, back) {
    if (this.titleEl) this.titleEl.style.display = 'none';
    this.ui.levelPick({
      pick: level => {
        this.ui.primeSpeech();
        if (SV.peek(slot)) SV.wipe(slot);
        this.slot = slot; this.meta.last = slot; SV.storeMeta(this.meta);
        this.save = SV.fresh(level); this.save.settings = this.settings; this.save.started = true;
        this.persist();
        this.flight.setPaint('classic'); this.flight.setTeam(4);
        this.prologue();
      },
      back: () => { if (back) back(); else if (this.titleEl) this.titleEl.style.display = ''; },
    });
  }
  startPlay() {
    this.ui.clearScreens(); this.titleEl = null;
    const sv = this.save;
    if (!sv.story.prologue) { this.prologue(); return; }
    if (sv.story.prologue === 'recap') { this.recap(); return; }
    this.mode = 'flight';
    playSong(this.flight.def.song, { fade: 1.2 });
    this.flight.play();
  }
  // saves from the first version of the game: tell the new story in one page and carry on
  recap() {
    const sv = this.save; sv.story.prologue = 'seen'; this.persist();
    const found = Object.keys(sv.found).map(k => NAMES.reindeer[k]);
    this.ui.card({
      title: 'Christmas Dash has grown!',
      html: `<p>There's a story now. A storm blew out ${NAMES.star} and scattered four reindeer across the sky. Every present Santa delivers puts a little light back into the Star.</p>` +
        (found.length ? `<p>You've already found <b>${found.join(', ')}</b>${sv.ended ? '. Christmas is saved: fly anywhere you like!' : '. Keep going: there\'s more to find.'}</p>` : '') +
        '<p>New: snow globes to find, an elf workshop for candy canes, maps, and three sleighs to save in.</p>',
      buttons: [{ label: 'Let\'s fly!', cls: 'green', fn: () => this.startPlay() }],
    });
  }
  // ---------------------------------------------------------------- story pages, told over pictures set up in the 3D world
  storybook(pages, done, o = {}) {
    this.mode = 'story'; this.paused = false; this.ui.mode(null);
    let i = 0;
    const show = () => {
      const p = pages[i];
      const go = () => {
        if (p.shot) this.flight.storyShot(p.shot);
        this.ui.story({
          text: tell(p.text), i, n: pages.length, last: i === pages.length - 1,
          next: () => { i++; if (i < pages.length) { if (pages[i].shot && pages[i].shot !== p.shot) this.fadeTo(true, '', show); else show(); } else { this.ui.endStory(); done(); } },
          skip: o.skip ? () => { this.ui.endStory(); done(); } : null,
        });
      };
      go();
    };
    show();
  }
  prologue() {
    this.ui.clearScreens(); this.titleEl = null;
    this.fadeTo(true, '', () => {
      this.flight.loadTown(3, true);
      this.flight.enter({ from: 'story', town: 3 });
      playSong('silent', { fade: 1.2, restart: true });
      const seen = this.save.story.prologue === 'seen';
      this.storybook(STORY.prologue, () => {
        this.save.story.prologue = 'seen'; this.persist();
        this.fadeTo(true, '', () => {
          this.ui.clearScreens();
          this.flight.endShot(); this.flight.setStorm(0); this.flight.setDawn(0);
          this.mode = 'flight';
          this.flight.enter({ from: 'town', town: 3 });
          setTimeout(() => this.elfySays('Let\'s practise! Fly through the glowing rings.', 5), 900);
        });
      }, { skip: seen });
    });
  }
  elfySays(text, sec = 4) {
    this.ui.bubble(`<b>${NAMES.elfy}:</b> ${text}`, null, null, c => drawElfFace(c, { tunic: '#2a9a54', hat: '#2a9a54', scarf: '#d42636', freckles: true }));
    clearTimeout(this._elfyT); this._elfyT = setTimeout(() => this.ui.hideBubble(), sec * 1000);
  }
  chapterCard(i, cb) {
    const c = STORY.chapters[i]; if (!c) { cb && cb(); return; }
    this.paused = true; S.chime();
    this.ui.chapter({ title: c.title, name: c.name, text: tell(c.text), go: () => { this.paused = false; this.last = performance.now(); cb && cb(); } });
  }
  pause() {
    if (this.paused || !(this.mode === 'flight' || this.mode === 'house')) return;
    this.paused = true; this.input.onRelease();
    const resume = () => { this.paused = false; this.last = performance.now(); };
    const btns = [{ label: 'Keep going', cls: 'green', fn: resume }];
    if (this.mode === 'flight') btns.push({ label: 'Map', cls: 'ghost', fn: () => { this.paused = false; this.maps.openTown(); } });
    btns.push({ label: 'Workshop', cls: 'gold', fn: () => this.workshop(() => this.pausedCardAgain()) });
    btns.push({ label: 'Settings', cls: 'ghost', fn: () => this.ui.settings(() => this.pausedCardAgain()) });
    btns.push({ label: 'Title', cls: 'ghost', fn: () => { this.persist(); this.paused = false; if (this.mode === 'house') this.house.exit(); this.flight.loadTown(this.save.town); this.flight.enter({ from: 'title' }); this.titleScreen(); } });
    const sv = this.save;
    this.ui.card({ title: 'Paused', html: `<p class="small">${this.chapterName()} · 🍬 ${sv.canes} candy canes · ⭐ ${totalStars(sv)}</p>` + (this.mode === 'house' ? '<p>The house is holding its breath.</p>' : ''), buttons: btns });
  }
  pausedCardAgain() { this.paused = false; this.pause(); }
  // ---------------------------------------------------------------- the elf workshop: upgrades and paint
  workshop(onClose) {
    this.ui.workshop({
      buy: k => {
        const u = UPGRADES.find(x => x.k === k), sv = this.save, lv = sv.upgrades[k] || 0, cost = u.cost[lv];
        if (lv >= u.cost.length || sv.canes < cost) { S.oops(); return false; }
        sv.canes -= cost; sv.upgrades[k] = lv + 1; this.persist(); S.newThing();
        return true;
      },
      paint: k => { if (!this.save.paints.includes(k)) { S.oops(); return false; } this.save.paint = k; this.flight.setPaint(k); this.persist(); S.sparkle(null, 1.5); return true; },
      close: onClose,
    });
  }
  // ---------------------------------------------------------------- controls
  key(c) {
    if (c === 'Escape' || c === 'KeyP') { if (this.paused) return; this.pause(); return; }
    if (c === 'Enter' && this.ui.padMenu(0, true)) return;
    if (this.paused) return;
    if (this.mode === 'flight') {
      if (c === 'KeyX') this.press('roll');
      if (c === 'KeyC') this.press(this.flight.quest && this.flight.quest.canDrop && this.flight.quest.canDrop() ? 'drop' : 'dash');
      if (c === 'KeyQ') this.toggleEasy();
      if (c === 'KeyM') this.maps.openTown();
    }
    if (this.mode === 'house') {
      if (c === 'Space' || c === 'KeyE' || c === 'Enter') this.press('act');
      if (c === 'Digit1' || c === 'Digit2' || c === 'Digit3' || c === 'Digit4') this.press('elf', +c.slice(5) - 1);
      if (c === 'KeyR') this.press('rush');
      if (c === 'KeyT') this.toggleTiptoe();
    }
  }
  // game controller buttons (standard layout)
  pad(b) {
    if (this.ui.padMenu(b)) return;
    if (b === 9) { this.pause(); return; }
    if (this.paused) return;
    if (this.mode === 'flight') {
      if (b === 0 && this.flight.elfy && this.flight.elfy.state === 'dash') this.flight.elfyTake();
      if (b === 2) this.press('roll');
      if (b === 3) this.press(this.flight.quest && this.flight.quest.canDrop && this.flight.quest.canDrop() ? 'drop' : 'dash');
      if (b === 8) this.maps.openTown();
    } else if (this.mode === 'house') {
      if (b === 0) this.press('act');
      if (b === 1) this.toggleTiptoe();
      if (b === 3) this.press('rush');
      if (b >= 4 && b <= 7) this.press('elf', b - 4);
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
  toggleTiptoe() { this.settings.tiptoe = !this.settings.tiptoe; this.ui.setTiptoe(this.settings.tiptoe); S.click(); }
  applySettings() {
    const st = this.settings;
    setPrefs({ sound: st.sound, music: st.music });
    this.ui.applySize(); this.ui.applyLayout(); this.ui.setTiptoe(st.tiptoe); this.ui.setMini(st.minimap !== false);
    SV.storeMeta(this.meta);
  }
  refreshHud() { if (this.mode === 'flight') this.flight.refreshHud(); if (this.mode === 'house') this.house.refreshHud(); }
  eraseSlot() { SV.wipe(this.slot); location.reload(); }
  persist() {
    this.meta.settings = this.settings; SV.storeMeta(this.meta);
    if (!this.save.started) return true;
    this.save.settings = this.settings;
    return SV.store(this.slot, this.save);
  }
  saveNow() { const ok = this.persist(); this.ui.toast(ok ? 'Game saved!' : 'Couldn\'t save on this device', 2); return ok; }
  fadeTo(on, style, cb) {
    const f = $('#fade'); f.className = 'on' + (style ? ' ' + style : '');
    setTimeout(() => { cb && cb(); requestAnimationFrame(() => requestAnimationFrame(() => { f.className = style ? style : ''; })); }, 420);
  }
  // fly to another place on the world map
  travel(i) {
    if (!canVisit(this.save, i)) return;
    this.fadeTo(true, '', () => {
      if (this.mode === 'house') this.house.exit();
      this.save.town = i; this.persist();
      this.mode = 'flight'; this.paused = false; this.last = performance.now();
      this.flight.loadTown(i); this.flight.enter({ from: 'town', town: i });
    });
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
    sv.treats += r.treats;
    const elvesBefore = sv.elves;
    sv.elves = ELF_AT.filter(n => sv.treats >= n).length;
    if (r.photo) sv.photos++;
    if (r.caught) sv.caught++;
    let prev = 0;
    if (r.house.burrow) { const q = this.flight.def.quests.find(q => q.type === 'buns'); prev = ts.quests[q.id] || 0; ts.quests[q.id] = Math.max(prev, r.stars); if (this.flight.quest) { this.flight.quest.end(true); this.flight.quest = null; } }
    else { prev = ts.houses[r.house.id] || 0; ts.houses[r.house.id] = Math.max(prev, r.stars); }
    // candy canes for every new star
    const canes = Math.max(0, r.stars - prev) * 5;
    sv.canes += canes; sv.canesAll += canes;
    this.persist();
    // the results card
    const ui = this.ui;
    const lines = r.tally.map(([ok, txt]) => `<span>${ok ? '✅' : '➖'}</span><b>${txt}</b>`).join('') + (canes ? `<span>🍬</span><b>+${canes} candy canes</b>` : '');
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
      this.flight.afterHouse = () => this.afterHouseNews();
      this.flight.enter({ from: 'house', house: h });
    });
  }
  afterHouseNews() {
    const F = this.flight, st = this.save.towns[F.townIdx], n = Object.keys(st.houses).length;
    const newQ = F.def.quests.find(q => q.after === n && st.quests[q.id] == null);
    if (n >= 5 && !st.done) {
      st.done = true; this.persist(); S.newThing();
      if (F.gateOpen()) { this.ui.toast(this.gateToast(), 4); F.target = null; F.refreshHud(); const gi = F.items.findIndex(it => it.kind === 'gate'); if (gi >= 0) F.pick(gi); }
      else { const r = F.def.lost.r; this.ui.toast(`Every house delivered! Now find ${NAMES.reindeer[r]}`, 4); F.refreshHud(); }
    } else if (newQ) { setTimeout(() => { this.ui.toast(`New on your list: ${newQ.title}`, 3.5); S.clockBells(F.town.landmarks.clock || F.pos, 3); }, 600); }
    if (F.target && F.target.kind === 'house' && st.houses[F.def.houses[F.target.k].id] != null) { F.pickDefaultTarget(); F.refreshHud(); }
  }
  gateToast() { const i = this.flight.townIdx; return i < 2 ? 'The star gate is open! Fly through it' : this.save.chapter >= 5 ? 'The star gate is open! Fly home' : 'The star gate is open! Fly home, into the storm'; }
  questCard(def, stars, cb) {
    const ui = this.ui; S.fanfare();
    this.paused = true;
    ui.card({ title: def.title, html: ui.stars(stars) + '<p>Ho ho ho! Lovely work.</p>' + (def.type === 'dash' ? '<p class="small">🍬 10 candy canes for every new star</p>' : ''), buttons: [{ label: 'Keep flying', cls: 'green', fn: () => { this.paused = false; this.last = performance.now(); cb && cb(); } }], onShow: c => ui.popStars(c, stars) });
  }
  // ---------------------------------------------------------------- things found along the way
  ringsDone() {
    const sv = this.save; sv.pole.rings = true; this.persist();
    S.fanfare(); this.flight.refreshHud();
    const gi = this.flight.items.findIndex(it => it.kind === 'gate'); if (gi >= 0) this.flight.pick(gi);
    this.elfySays(`Good flying! Now through the star gate, south to ${NAMES.towns[0]}.`, 6);
  }
  reindeerFound(r, wp, storm) {
    const sv = this.save; if (sv.found[r]) return;
    sv.found[r] = true; sv.team = 4 + Object.keys(sv.found).length;
    this.flight.setTeam(sv.team); S.reindeer(wp); this.persist();
    this.paused = true; this.input.onRelease();
    this.ui.storyCard({
      title: `${NAMES.reindeer[r]}!`, text: tell(STORY.found[r - 4]), deer: r,
      go: () => {
        this.paused = false; this.last = performance.now();
        const F = this.flight; F.refreshHud();
        if (storm) { this.ui.toast('Now: through the lanterns to the Star!', 3); return; }
        const n = Object.keys(sv.towns[F.townIdx].houses).length;
        if (F.gateOpen()) { this.ui.toast(this.gateToast(), 4); const gi = F.items.findIndex(it => it.kind === 'gate'); if (gi >= 0) F.pick(gi); }
        else { this.ui.toast(`${5 - n} more ${5 - n === 1 ? 'house' : 'houses'}, then the star gate opens`, 3.5); F.pickDefaultTarget(); F.refreshHud(); }
      },
    });
  }
  globeFound(ti, count) {
    const sv = this.save;
    this.ui.toast(`Snow globe! ${count}/5 here · +25 🍬`, 3);
    const unlock = k => { if (sv.paints.includes(k)) return; sv.paints.push(k); setTimeout(() => { this.ui.toast(`New sleigh paint: ${PAINTS[k].name}! Try it in the Workshop`, 4); S.fanfare(); }, 3200); };
    if (count >= 5) unlock(GLOBE_PAINT[ti]);
    if (sv.globes.reduce((a, g) => a + g.length, 0) >= 15) unlock('aurora');
    this.persist();
  }
  // ---------------------------------------------------------------- next town
  nextTown() {
    const sv = this.save, from = this.flight.townIdx;
    const to = from === 3 ? 0 : from < 2 ? from + 1 : 3;
    let card = -1;
    if (to <= 2 && sv.chapter < to + 1) { sv.chapter = to + 1; card = to; }
    if (to === 3 && sv.chapter === 3) { sv.chapter = 4; card = 3; }
    sv.town = to; sv.unlocked = Math.max(sv.unlocked || 1, Math.min(3, Math.max(1, sv.chapter)));
    this.persist();
    this.flight.loadTown(to);
    this.flight.enter({ from: 'town', town: to });
    if (card >= 0) this.chapterCard(card, () => { if (to === 3) this.elfySays('Hold on tight! Follow the lanterns.', 5); });
  }
  // ---------------------------------------------------------------- the end of the night
  stormDone(stars) {
    const sv = this.save;
    sv.chapter = 5; sv.ended = true; sv.town = 3; sv.unlocked = 3;
    if (!sv.paints.includes('gold')) sv.paints.push('gold');
    this.persist();
    this.storybook([{ text: STORY.starLit }, ...STORY.ending], () => this.credits(stars));
  }
  credits(stormStars) {
    const sv = this.save, h = Math.floor((sv.play || 0) / 3600), m = Math.floor((sv.play || 0) / 60) % 60;
    playSong('wish', { fade: 1, restart: true });
    this.mode = 'story';
    this.ui.card({
      title: 'Merry Christmas!',
      html: `<p>Every present delivered, all eight reindeer home, and ${NAMES.star} shining again.</p>
        <div class="tally"><span>⭐</span><b>${totalStars(sv)} stars</b><span>🌩️</span><b>The storm: ${'★'.repeat(stormStars)}${'☆'.repeat(3 - stormStars)}</b><span>❄️</span><b>${sv.globes.reduce((a, g) => a + g.length, 0)} of 15 snow globes</b><span>🍬</span><b>${sv.canesAll} candy canes collected</b><span>🧝</span><b>${sv.elves} elves in the crew</b><span>🎄</span><b>${NAMES.elfy} found ${sv.elfy} times</b><span>🕰️</span><b>${h ? h + ' h ' : ''}${m} min · ${this.level.name}</b></div>
        <p class="credits">${NAMES.credits.join('<br>')}</p>
        <p class="small">New sleigh paint: <b>${PAINTS.gold.name}</b>. Try it in the Workshop!</p>`,
      buttons: [{ label: 'Christmas morning!', cls: 'green', fn: () => this.morning() }],
    });
  }
  morning() {
    this.fadeTo(true, '', () => {
      this.ui.clearScreens(); this.flight.endShot();
      this.mode = 'flight'; this.paused = false;
      this.flight.enter({ from: 'town', town: 3 });
      this.flight.setStorm(0); this.flight.setDawn(0.75);
      setTimeout(() => this.elfySays('Christmas morning! Fly anywhere: find every snow globe and win every star.', 6), 800);
    });
  }
}
const G = new Game();
G.boot();
