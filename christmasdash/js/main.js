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
import { TOWNS, wayIn, WAY_FADE } from './towns.js';
import { NAMES, STORY, PAINTS, LEVELS, UPGRADES, BOOK, tell } from './names.js';
import { CREW } from './models.js';
import { QuickRun, RaceRun } from './run.js';
import { RACES, fmtT } from './race.js';
import * as HOF from './scores.js';
import { Chimneys } from './drop.js';
import { World } from './world.js';
import { WrapRun } from './wrap.js';
import { SledRun } from './sled.js';
import { MidnightRun, rocketSeason } from './midnight.js';
import { Together } from './online.js';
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
    // small screens start with the list folded to its title line (tap it to open)
    this.listMini = innerHeight < 520 || (innerHeight > innerWidth && innerWidth < 600);
    this.world = new World(this);
    this.net = new Together(this);
    this.flight = new Flight(this);
    this.house = new House(this);
    this.mode = 'loading'; this.paused = false; this.t = 0; this.speed = 1;
    this.run = null; this.quickTown = clamp(this.meta.quick | 0, 0, 2);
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
    this.flight.enter({ from: 'title', town: this.quickTown });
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
        else if ((this.mode === 'wrap' || this.mode === 'sled') && this.run && this.run.update) this.run.update(dt);
      }
      if ((this.mode === 'flight' || this.mode === 'house') && this.save.started) this.save.play = (this.save.play || 0) + dt * steps;
    } else if (this.mode === 'sled' && this.run && this.run.ended) this.run.update(dt); // fireworks keep going behind the score card
    if (this.mode !== 'wrap' && (!this.noRender || Math.floor(this.t * 10) % 20 === 0)) this.gfx.render(dt);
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
    const sv = this.save, b = HOF.best(`quick-${this.quickTown}`);
    this.titleEl = this.ui.title({
      town: NAMES.towns[this.quickTown], best: b ? `Best ${HOF.fmt('quick-' + this.quickTown, b.s)} · ${b.n}` : 'Three minutes till dawn',
      storyLine: sv.started ? `Continue · ${this.chapterName(sv)}` : 'A new Christmas Eve',
      any: [0, 1, 2].some(i => SV.peek(i)),
      quick: () => this.quickDash(this.quickTown),
      prevTown: () => this.titleTown(-1), nextTown: () => this.titleTown(1),
      story: () => sv.started ? this.startPlay() : this.newGame(this.slot),
      games: () => this.gamesMenu(),
      together: () => this.togetherMenu(),
      fame: () => this.hallOfFame(),
      book: () => this.book(),
      sleighs: () => this.slotPicker(),
      sled: () => this.findSled(),
      rocket: rocketSeason() && (() => this.findMidnight()),
      settings: () => { this.titleEl.style.display = 'none'; this.ui.settings(() => { this.titleEl.style.display = ''; }); },
    }, sv.started ? this.slotLine(sv, this.slot) : null);
  }
  // the town behind the title, where Quick Dash flies
  titleTown(d) {
    this.quickTown = (this.quickTown + d + 3) % 3; this.meta.quick = this.quickTown; SV.storeMeta(this.meta);
    this.fadeTo(true, '', () => { this.flight.loadTown(this.quickTown); this.flight.enter({ from: 'title', town: this.quickTown }); this.titleScreen(); });
  }
  // a hidden-away menu screen goes away and comes back
  hideTitle() { if (this.titleEl) this.titleEl.style.display = 'none'; return () => { if (this.titleEl) this.titleEl.style.display = ''; }; }
  slotLine(sv, i) {
    const h = Math.floor((sv.play || 0) / 3600), m = Math.floor((sv.play || 0) / 60) % 60;
    return { head: `Game ${i + 1} · ${this.chapterName(sv)}`, sub: `⭐ ${totalStars(sv)} · 🦌 ${sv.team || 4}/8 · ❄️ ${sv.globes.reduce((a, g) => a + g.length, 0)}/15 · ${(LEVELS[sv.level] || LEVELS.merry).name} · ${h ? h + ' h ' : ''}${m} min` };
  }
  slotPicker() {
    if (this.titleEl) this.titleEl.style.display = 'none';
    const back = () => { if (this.titleEl) this.titleEl.style.display = ''; };
    const slots = [0, 1, 2].map(i => { const s = SV.peek(i); return s ? this.slotLine(s, i) : null; });
    this.ui.slots({
      slots, current: this.slot,
      pick: i => { if (SV.peek(i)) this.switchSlot(i); else this.newGame(i, () => this.slotPicker()); },
      erase: i => this.ui.card({ title: `Erase Game ${i + 1}?`, html: '<p>Every delivery, star, reindeer and snow globe in this game will be gone.</p>', buttons: [{ label: 'Keep it', cls: 'green', fn: () => this.slotPicker() }, { label: 'Erase', fn: () => { SV.wipe(i); if (i === this.slot) { this.save = SV.fresh(); this.save.settings = this.settings; } this.slotPicker(); } }] }),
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
    if (this.flight.townIdx !== sv.town) {
      this.fadeTo(true, '', () => { this.mode = 'flight'; this.flight.loadTown(sv.town); this.flight.enter({ from: 'town', town: sv.town }); });
      return;
    }
    this.mode = 'flight'; this.world.reload();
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
        '<p>New: snow globes to find, an elf workshop for candy canes, maps, and three games to save in.</p>',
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
    if ((this.mode === 'wrap' || this.mode === 'sled') && this.run) { this.run.pause(); return; }
    if (this.paused || !(this.mode === 'flight' || this.mode === 'house')) return;
    this.paused = true; this.input.onRelease();
    const resume = () => { this.paused = false; this.last = performance.now(); };
    const btns = [{ label: 'Keep going', cls: 'green', fn: resume }];
    if (this.run && this.run.kind === 'net') {
      const net = this.net;
      btns.push({ label: 'Back to the room', cls: 'gold', fn: () => { this.paused = false; if (net.host) net.send({ t: 'lobby' }); this.fadeTo(true, '', () => { this.endRun(); this.toTitle(); net.lobby(); }); } });
      btns.push({ label: 'Leave', cls: 'ghost', fn: () => { this.paused = false; net.leave(); } });
      if (this.ui.fsWanted()) btns.push(this.ui.fsBtn());
      this.ui.card({ title: 'Paused', html: `<p class="small">${this.run.title} · ${this.run.where()} · Room ${net.link ? net.link.code : ''}</p><p class="small">The others keep flying.</p>`, buttons: btns });
      return;
    }
    if (this.run) {
      btns.push({ label: 'Settings', cls: 'ghost', fn: () => this.ui.settings(() => this.pausedCardAgain()) });
      btns.push({ label: 'Stop', cls: 'ghost', fn: () => { this.paused = false; this.quitRun(); } });
      if (this.ui.fsWanted()) btns.push(this.ui.fsBtn());
      this.ui.card({ title: 'Paused', html: `<p class="small">${this.run.title} · ${this.run.where()}</p>`, buttons: btns });
      return;
    }
    if (this.mode === 'flight') btns.push({ label: 'Map', cls: 'ghost', fn: () => { this.paused = false; this.maps.openTown(); } });
    btns.push({ label: 'Workshop', cls: 'gold', fn: () => this.workshop(() => this.pausedCardAgain()) });
    btns.push({ label: '📖 Book', cls: 'ghost', fn: () => this.book(() => this.pausedCardAgain()) });
    btns.push({ label: 'Settings', cls: 'ghost', fn: () => this.ui.settings(() => this.pausedCardAgain()) });
    btns.push({ label: 'Title', cls: 'ghost', fn: () => { this.persist(); this.paused = false; if (this.mode === 'house') this.house.exit(); this.flight.loadTown(this.save.town); this.flight.enter({ from: 'title' }); this.titleScreen(); } });
    if (this.ui.fsWanted()) btns.push(this.ui.fsBtn());
    const sv = this.save;
    this.ui.card({ title: 'Paused', html: `<p class="small">${this.chapterName()} · 🍬 ${sv.canes} candy canes · ⭐ ${totalStars(sv)}</p>` + (this.mode === 'house' ? '<p>The house is holding its breath.</p>' : ''), buttons: btns });
  }
  pausedCardAgain() { this.paused = false; this.pause(); }
  // ---------------------------------------------------------------- the elf workshop: upgrades and paint
  workshop(onClose) {
    // the Krampus Coal paint is won once for every sleigh on this device
    if (this.meta.coal && !this.save.paints.includes('coal')) { this.save.paints.push('coal'); this.persist(); }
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
    if (this.mode === 'wrap' || this.mode === 'sled') { this.run.key(c); return; }
    if (this.mode === 'flight') {
      if (c === 'KeyX') this.press('roll');
      if (c === 'KeyC') this.press(this.flight.quest && this.flight.quest.canDrop && this.flight.quest.canDrop() ? 'drop' : 'dash');
      if (c === 'KeyF' || c === 'Enter' || c === 'KeyV') this.press('drop');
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
    if (this.mode === 'wrap' || this.mode === 'sled') { this.run.pad(b); return; }
    if (this.mode === 'flight') {
      if (b === 0) { if (this.flight.elfy && this.flight.elfy.state === 'dash') this.flight.elfyTake(); else this.press('drop'); }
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
      if (what === 'drop') { const q = this.flight.quest; if (q && q.drop && q.canDrop && q.canDrop()) q.drop(); else if (this.flight.chim) this.flight.chim.drop(); }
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
  // ---------------------------------------------------------------- quick games (Quick Dash, Present Drop, races)
  quickDash(town) { this.startRun(new QuickRun(this, { kind: 'quick', town })); }
  // swap in a throwaway save so the story sleighs are never touched, then fly
  startRun(run) {
    this.ui.clearScreens(); this.titleEl = null; this.ui.primeSpeech();
    if (run.kind === 'wrap') { this.run = run; this.paused = false; this.ui.questChip(null); run.begin(); return; }
    if (run.kind === 'sled') {
      // the first time, the mountain takes a moment to build: do it behind a fade
      this.run = run; this.paused = false; this.ui.questChip(null);
      if ($('#fade').classList.contains('on')) run.begin(); else this.fadeTo(true, '', () => { if (this.run === run) run.begin(); });
      return;
    }
    if (!this.run) this.storySlot = this.slot;
    const a = SV.fresh('merry'); a.settings = this.settings; a.chapter = 5; a.unlocked = 3; a.team = run.team || 6; a.town = run.town;
    const own = SV.peek(this.slot); a.paint = run.paint || (own && own.paint) || 'classic'; a.paints = [a.paint]; a.magic = 0.4;
    this.save = a; this.run = run; this.paused = false;
    this.flight.setPaint(a.paint); this.flight.setTeam(a.team); this.flight.setDriver(run.driver);
    const F = this.flight;
    if (F.townIdx === run.town && F.state === 'attract') {
      // already circling this town behind the title: swoop straight in
      this.resetTownForRun();
      this.mode = 'flight'; playSong(F.def.song, { fade: 1.2 }); F.play();
      return;
    }
    this.fadeTo(true, '', () => {
      this.mode = 'flight';
      if (F.townIdx === run.town) this.resetTownForRun();
      F.loadTown(run.town); F.enter({ from: 'town', town: run.town });
    });
  }
  resetTownForRun() {
    const F = this.flight;
    if (F.quest) { F.quest.end(false); F.quest = null; }
    F.globeObjs.forEach(o => F.scene.remove(o.g)); F.globeObjs = [];
    if (F.chim) F.chim.dispose(); F.chim = F.town.chimneys.length ? new Chimneys(F) : null;
    F.setDawn(0); F.setStorm(0); F.target = null; F.refreshDelivered(); F.pickDefaultTarget(); F.refreshHud();
    this.world.reload();
  }
  // back to the story save after a quick game
  endRun() {
    if (!this.run) return;
    if (this.run.kind === 'wrap' || this.run.kind === 'sled') { this.run.close(); this.run = null; return; }
    if (this.run.kind === 'net') this.net.clearRemotes();
    if (this.mode === 'house') this.house.exit();
    if (this.flight.race) { this.flight.race.end(); this.flight.race = null; }
    this.flight.hold = false;
    this.run = null;
    this.save = SV.load(this.slot); this.save.settings = this.settings;
    this.flight.setPaint(this.save.paint); this.flight.setTeam(this.save.team || 4); this.flight.setDriver(null);
    this.flight.setDawn(0); this.ui.questChip(null);
  }
  quitRun() {
    const t = this.run ? this.run.town : this.quickTown;
    this.fadeTo(true, '', () => { this.endRun(); this.toTitle(t); });
  }
  toTitle(town) {
    this.ui.clearScreens(); this.paused = false;
    if (town != null && town <= 2) { this.quickTown = town; this.meta.quick = town; SV.storeMeta(this.meta); }
    this.flight.loadTown(this.quickTown, true); this.flight.enter({ from: 'title', town: this.quickTown }); this.titleScreen();
  }
  // the end of a quick game: the score, and a place in the Hall of Fame
  runOver(run) {
    if (this.run !== run) return;
    this.paused = true; this.input.onRelease(); S.fanfare();
    const prize = this.jollyPrize(run).concat(this.racePrize(run));
    if (run.turn) { run.prize = prize; run.turn.done(run); return; }
    const place = HOF.rank(run.board, run.score);
    const again = () => { save(); this.fadeTo(true, '', () => { this.endRun(); this.startRun(run.again ? run.again() : new QuickRun(this, { kind: run.kind, town: run.town })); }); };
    let picked = HOF.names()[0] || '';
    const save = () => { if (place >= 0 && !run.saved) { run.saved = true; HOF.add(run.board, picked || run.hero || 'Santa', run.score); } };
    const btns = [{ label: run.kind === 'race' ? 'Race again!' : 'Again!', cls: 'green', fn: again }];
    if (run.openedMidnight) btns.push({ label: '🎆 Ride it now!', cls: 'gold', fn: () => { save(); this.fadeTo(true, '', () => { this.endRun(); this.startRun(new MidnightRun(this)); }); } });
    if (run.fromStory) btns.push({ label: 'Back to flying', cls: 'gold', fn: () => { save(); this.backToStory(run, prize); } });
    if (run.kind === 'quick') btns.push({ label: `Next town ›`, cls: 'gold', fn: () => { save(); const t = (run.town + 1) % 3; this.fadeTo(true, '', () => { this.endRun(); this.startRun(new QuickRun(this, { kind: 'quick', town: t })); }); } });
    if (!run.fromStory) btns.push({ label: 'Title', cls: 'ghost', fn: () => { save(); this.fadeTo(true, '', () => { this.endRun(); this.toTitle(run.town); }); } });
    this.ui.card({
      title: run.overTitle ? run.overTitle() : 'Dawn!',
      html: `<div class="bigscore">${run.big ? run.big() : Math.round(run.score).toLocaleString('en-US')}</div>
        <div class="tally">${run.tally().map(([i, t]) => `<span>${i}</span><b>${t}</b>`).join('')}</div>
        ${prize.map(p => `<p class="prize">${p}</p>`).join('')}
        ${place >= 0 ? `<div class="newbest">${place === 0 ? '🏆 New record!' : `🏆 #${place + 1} in the Hall of Fame`}</div>${this.ui.namePicker(picked, run.who || undefined)}` : this.bestLine(run.board)}`,
      buttons: btns,
      onShow: c => this.ui.wireNamePicker(c, n => { picked = n; }),
    });
  }
  // what a race opens up: the rival's page in the book, and (in the story) candy canes the first win;
  // beating Krampus earns the Krampus Coal paint, on every sleigh
  racePrize(run) {
    const out = []; if (run.kind !== 'race' || !run.result) return out;
    const page = { mrs: 'mrsclaus', goat: 'yulegoat', troika: 'frost', befana: 'befana', krampus: 'krampus' }[run.def.rival];
    if (page && this.world.page(page, true)) { const b = BOOK.find(p => p.k === page); out.push(`📖 New page in the book: <b>${b.title}</b>`); }
    if (run.result.place === 1) {
      if (run.key === 'krampus' && !this.meta.coal) { this.meta.coal = true; SV.storeMeta(this.meta); out.push(`🎨 New sleigh paint: <b>${PAINTS.coal.name}</b>!`); }
      if (run.fromStory) { const st = SV.load(this.slot); if (!st.world.won.includes(run.key)) { run.canes = 25; out.push('🍬 +25 candy canes for your first win!'); } }
    }
    return out;
  }
  // a race started from an arch in the story: back to the story sleigh, where the race began
  backToStory(run) {
    this.fadeTo(true, '', () => {
      this.endRun();
      const sv = this.save;
      if (run.canes) { sv.canes += run.canes; sv.canesAll += run.canes; }
      if (run.result && run.result.place === 1 && !sv.world.won.includes(run.key)) sv.world.won.push(run.key);
      this.persist();
      this.ui.clearScreens(); this.mode = 'flight'; this.paused = false; this.last = performance.now();
      this.flight.loadTown(sv.town, true); this.flight.enter({ from: 'town', town: sv.town });
    });
  }
  // flying through a race arch in the story
  offerRace(key) {
    if (this.paused || this.mode !== 'flight' || this.run) return;
    const R = RACES[key]; if (!R) return;
    this.paused = true; this.input.onRelease();
    const won = (this.save.world.won || []).includes(key), b = HOF.best('race-' + key);
    this.ui.card({
      title: `🏁 ${R.name}`,
      html: `<p>${R.intro}</p><p class="small">Two laps through the rings.${won ? ' You beat them once already!' : ' Win for 25 candy canes.'}${b ? ` Best: ${HOF.fmt('race-' + key, b.s)} by ${b.n}` : ''}</p>`,
      buttons: [
        { label: 'Race!', cls: 'green', fn: () => { this.persist(); this.paused = false; this.startRun(new RaceRun(this, { key, fromStory: true, paint: this.save.paint })); } },
        { label: 'Not now', cls: 'ghost', fn: () => { this.paused = false; this.last = performance.now(); } },
      ],
    });
  }
  // the third time Santa spots Krampus, a lump of coal lands in the sleigh with a note
  krampusNote() {
    this.world.page('krampus', true);
    if (this.mode !== 'flight' || this.paused) { this.krampusLater = true; return; }
    this.paused = true; this.input.onRelease(); S.krampus(null);
    const story = !this.run;
    this.ui.card({
      title: '',
      html: `<div class="coalnote"><div class="coal">🪨</div><p class="scrawl">SLEIGHS ARE SLOW.<br>RACE ME.<br>— K.</p></div><p class="small">Krampus is the shaggy helper of St. Nicholas. His race is open: up the mountain in ${NAMES.towns[1]}${story ? ', or from Games on the title' : ', or here in Games'}. There's a new page in the book, too.</p>`,
      buttons: [{ label: 'Ha! Later.', cls: 'gold', fn: () => { this.paused = false; this.last = performance.now(); } }],
    });
  }
  // Christmas Around the World: one page for every visitor found
  book(back) {
    const done = back || this.hideTitle(), got = this.meta.book || {};
    const n = BOOK.filter(p => got[p.k]).length;
    const w = this.ui.card({
      title: 'Christmas Around the World',
      html: `<p class="small">${n} of ${BOOK.length} pages · fly close to visitors in the story, race the rivals, and keep your eyes open</p>
        <div class="book">${BOOK.map(p => got[p.k] ? `<button class="bp" data-k="${p.k}"><span>${p.icon}</span><b>${p.title}</b><small>${p.where}</small></button>` : `<div class="bp locked"><span>?</span><b>???</b><small>${p.how}</small></div>`).join('')}</div>`,
      buttons: [{ label: 'Back', cls: 'ghost', fn: done }],
    });
    w.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation(); S.page(); w.remove();
      const p = BOOK.find(q => q.k === b.dataset.k);
      this.ui.card({
        title: `${p.icon} ${p.title}`, html: `<p class="small where">${p.where}</p><p class="booktext">${p.text}</p>`,
        buttons: [{ label: '🔊 Read it', cls: 'ghost', keep: true, fn: () => this.ui.speak(`${p.title}. ${p.text}`) }, { label: 'Back', cls: 'green', fn: () => { this.ui.hush(); this.book(done); } }],
      });
    }));
  }
  hofNames() { return HOF.names(); }
  krampusReady() { return (this.meta.krampus || 0) >= 3; }
  bestLine(b) { const e = HOF.best(b); return e ? `<p class="small">Best: ${HOF.fmt(b, e.s)} by ${e.n}</p>` : ''; }
  hallOfFame(back) {
    const done = back || this.hideTitle();
    const boards = Object.entries(HOF.BOARDS).map(([k, B]) => ({ k, name: B.name, rows: HOF.board(k) })).filter(b => b.rows.length);
    this.ui.card({
      title: 'Hall of Fame',
      html: boards.length ? `<div class="hof">${boards.map(b => `<div class="hofb"><h3>${b.name}</h3><ol>${b.rows.map((r, i) => `<li class="${i === 0 ? 'top' : ''}"><span>${r.n}</span><b>${HOF.fmt(b.k, r.s)}</b></li>`).join('')}</ol></div>`).join('')}</div>`
        : '<p>No scores yet. Play a Quick Dash, a race or a mini game and your best ones land here.</p>',
      buttons: [{ label: 'Back', cls: 'ghost', fn: done }],
    });
  }
  gamesMenu() {
    const done = this.hideTitle();
    this.ui.games({
      games: this.gamesList(),
      play: (k, o) => this.playGame(k, o),
      back: done,
    });
  }
  gamesList() {
    const fm = (b) => { const e = HOF.best(b); return e ? { best: e, bestText: HOF.fmt(b, e.s) } : {}; };
    const L = [];
    const icons = { pole: '🎅', coast: '🐐', mountain: '🐴', country: '🧹', krampus: '👹' };
    L.push({ k: 'wrap', name: 'Toy Wrap', what: 'One minute in the workshop: match the paper to the tag. Don\'t wrap Elfy!', icon: '🧸', turns: true, ...fm('wrap') });
    L.push({ k: 'drop', name: 'Present Drop', what: 'Ninety seconds. Down the chimneys, as many as you can.', icon: '🎁', towns: true, turns: true, ...fm('drop') });
    Object.entries(RACES).forEach(([k, R]) => {
      const locked = R.secret && !this.krampusReady();
      L.push({ k: 'race-' + k, name: R.name, what: R.intro.split('. ').slice(-1)[0].replace(/!$/, '!'), icon: icons[k], locked, how: 'Somebody shaggy is watching from the rooftops. Spot him three times...', turns: true, ...fm('race-' + k) });
    });
    L.push({ k: 'sled', name: 'Sled Run', what: 'Down the North Pole on Santa\'s old sled. Watch out for the snowball!', icon: '🛷', locked: !this.meta.sled, how: 'Something old and wooden is buried in the snow on the title screen...', turns: true, ...fm('sled') });
    L.push({ k: 'midnight', name: NAMES.midnight, what: 'Mrs. Claus, two rockets, and five minutes till the new year. Twice as long and much, much faster!', icon: '🎆', locked: !this.meta.midnight, how: 'Around New Year\'s Eve, a rocket lands in the snow on the title screen. Or spell JOLLY on the Sled Run...', turns: true, ...fm('midnight') });
    return L.concat(this.extraGames ? this.extraGames() : []);
  }
  // the little sled in the snow on the title: three taps and it's found
  findSled() {
    const first = !this.meta.sled;
    if (first) { this.meta.sled = true; SV.storeMeta(this.meta); }
    S.newThing(); S.ho(null, 0.8);
    this.startRun(new SledRun(this, { found: first }));
  }
  // the firework rocket in the snow on the title, from New Year's Eve to January 6: Mrs. Claus's own secret run
  findMidnight() {
    const first = !this.meta.midnight;
    if (first) { this.meta.midnight = true; SV.storeMeta(this.meta); }
    S.newThing(); S.giggle(null, 1);
    this.startRun(new MidnightRun(this, { found: first }));
  }
  // the way in at any time of year: spell JOLLY on Santa's run
  jollyPrize(run) {
    if (run.board !== 'sled' || this.meta.midnight || !run.parts.letters.every(Boolean)) return [];
    this.meta.midnight = true; SV.storeMeta(this.meta); run.openedMidnight = true;
    return [`🎆 You spelled JOLLY! Mrs. Claus's secret <b>${NAMES.midnight}</b> is in Games now.`];
  }
  makeRun(k, o = {}) {
    if (k === 'wrap') return new WrapRun(this, o);
    if (k === 'sled') return new SledRun(this, o);
    if (k === 'midnight') return new MidnightRun(this, o);
    if (k === 'drop' || k === 'quick') return new QuickRun(this, { ...o, kind: k, town: o.town ?? this.quickTown });
    if (k.startsWith('race-')) return new RaceRun(this, { ...o, key: k.slice(5) });
    return null;
  }
  playGame(k, o = {}) {
    if (o.turns) { this.takeTurns(k, o); return; }
    const run = this.makeRun(k, o); if (run) this.startRun(run);
  }
  // ---------------------------------------------------------------- two players on one iPad: Santa's turn, then Mrs. Claus's
  takeTurns(k, o = {}) {
    const mid = k === 'midnight', who = mid ? ['Mrs. Claus', 'Elfy'] : ['Santa', 'Mrs. Claus'], rides = mid ? ['🤶 Player 1 · the plum sled', '🤶 Player 2 · the teal sled'] : ['🎅 Player 1 · Santa\'s sleigh', '🤶 Player 2 · Mrs. Claus\'s sleigh'];
    const names = HOF.names(), lp = this.lastPair || []; let a = lp[0] || names[0] || who[0], b = lp[1] || names.find(n => n !== a) || who[1];
    const g = this.gamesList().find(x => x.k === k), town = o.town != null && k === 'drop' ? ` · ${NAMES.towns[o.town]}` : '';
    this.ui.card({
      title: 'Two players',
      html: `<p class="small">${g ? g.name : ''}${town} · take turns on this screen, best score wins</p>
        <div class="pl"><h3>${rides[0]}</h3>${this.ui.namePicker(a, 'Name', [who[0]])}</div>
        <div class="pl"><h3>${rides[1]}</h3>${this.ui.namePicker(b, 'Name', [who[1]])}</div>`,
      buttons: [
        { label: 'Go!', cls: 'green', fn: () => this.startTurns(k, o, [a || who[0], b || who[1]]) },
        { label: 'Back', cls: 'ghost', fn: () => this.gamesMenu() },
      ],
      onShow: c => { const [p1, p2] = c.querySelectorAll('.pl'); this.ui.wireNamePicker(p1, n => { a = n; }); this.ui.wireNamePicker(p2, n => { b = n; }); },
    });
  }
  startTurns(k, o, names) {
    const T = { k, o, names, runs: [], i: 0 }, mid = k === 'midnight'; this.lastPair = names;
    const prizes = run => (run.prize || []).map(p => `<p class="prize">${p}</p>`).join('');
    const low = (HOF.BOARDS[k.startsWith('race-') ? k : k === 'drop' ? 'drop' : k] || {}).unit === 'time';
    const show = run => run.big ? run.big() : Math.round(run.score).toLocaleString('en-US');
    T.next = () => this.startRun(this.makeRun(k, { ...o, turns: false, player: names[T.i], turn: T, paint: T.i === 1 ? 'plum' : undefined, driver: T.i === 1 ? '#7a3aa8' : undefined }));
    T.done = run => {
      T.runs[T.i] = run;
      if (T.i === 0) {
        this.ui.card({
          title: `${names[0]}: ${show(run)}`,
          html: `<div class="tally">${run.tally().map(([ic, t]) => `<span>${ic}</span><b>${t}</b>`).join('')}</div>${prizes(run)}<p class="turnnext">Now pass it to <b>${names[1]}</b>.<br>${mid ? 'The teal rocket sled' : `Mrs. Claus's plum ${run.vehicle || 'sleigh'}`} is ready! 🤶</p>`,
          buttons: [{ label: `${names[1]}, go!`, cls: 'green', fn: () => { T.i = 1; this.fadeTo(true, '', () => { this.endRun(); T.next(); }); } }],
        });
        return;
      }
      const [r0, r1] = T.runs, s0 = r0.score, s1 = r1.score;
      const win = s0 === s1 ? -1 : (low ? (s0 < s1 ? 0 : 1) : (s0 > s1 ? 0 : 1));
      // both go in the Hall of Fame, if they make it
      T.runs.forEach((r, i) => { if (HOF.rank(r.board, r.score) >= 0) HOF.add(r.board, names[i], r.score); });
      S.fanfare(); setTimeout(() => mid ? S.woohoo(null, 0.9) : S.ho(null, 0.8), 400);
      this.ui.card({
        title: win < 0 ? 'A tie!' : `${names[win]} wins!`,
        html: `<div class="versus">${T.runs.map((r, i) => `<div class="vs ${i === win ? 'win' : ''}"><span>${i === 0 && !mid ? '🎅' : '🤶'}</span><b>${names[i]}</b><em>${show(r)}</em>${i === win ? '<i>🏆</i>' : ''}</div>`).join('')}</div>${prizes(run)}`,
        buttons: [
          { label: 'Rematch!', cls: 'green', fn: () => this.fadeTo(true, '', () => { this.endRun(); this.startTurns(k, o, names); }) },
          { label: 'Games', cls: 'gold', fn: () => this.fadeTo(true, '', () => { const t = run.town; this.endRun(); this.toTitle(t); this.gamesMenu(); }) },
          { label: 'Title', cls: 'ghost', fn: () => this.fadeTo(true, '', () => { const t = run.town; this.endRun(); this.toTitle(t); }) },
        ],
      });
    };
    this.ui.clearScreens();
    T.next();
  }
  togetherMenu() { this.net.menu(); }
  // the end of a game played together online
  netOver(run) {
    if (this.run !== run) return;
    const net = this.net, race = run.mode === 'race';
    this.paused = true; this.input.onRelease(); S.fanfare();
    let title, big;
    if (race) {
      const order = net.seats().filter(s => net.fins[s] != null).sort((a, b) => net.fins[a] - net.fins[b]), p = order.indexOf(net.seat) + 1;
      title = p === 1 ? '🥇 You won!' : p === 2 ? '🥈 Second!' : p === 3 ? '🥉 Third!' : 'Finished!'; big = fmtT(run.score);
      const nm = HOF.names()[0] || run.player; if (HOF.rank(`race-${run.key}`, run.score) >= 0) HOF.add(`race-${run.key}`, nm, run.score);
    } else {
      const T = run.team_(); run.score = T.s;
      title = 'Together!'; big = Math.round(T.s).toLocaleString('en-US');
      if (HOF.rank('together', T.s) >= 0) HOF.add('together', run.teamName(), T.s);
    }
    const toRoom = () => this.fadeTo(true, '', () => { this.endRun(); this.toTitle(); net.lobby(); });
    const btns = net.host ? [{ label: 'Again!', cls: 'green', fn: () => net.start() }, { label: 'Back to the room', cls: 'gold', fn: () => { net.send({ t: 'lobby' }); toRoom(); } }]
      : [{ label: 'Back to the room', cls: 'gold', fn: toRoom }];
    btns.push({ label: 'Leave', cls: 'ghost', fn: () => net.leave() });
    this.ui.card({
      title, html: `<div class="bigscore">${big}</div>${race ? '' : `<p class="small">${run.team_().n} chimneys, all of you together</p>`}
        <div class="tally">${run.lines().map(([i, t]) => `<span>${i}</span><b>${t}</b>`).join('')}</div>
        ${net.host ? '' : `<p class="small">${'Santa'} can start the next one.</p>`}`,
      buttons: btns,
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
    const runPts = this.run ? this.run.onHouse(r) : 0;
    const lines = r.tally.map(([ok, txt]) => `<span>${ok ? '✅' : '➖'}</span><b>${txt}</b>`).join('') + (this.run ? `<span>🎁</span><b>+${runPts.toLocaleString('en-US')} points</b>` : canes ? `<span>🍬</span><b>+${canes} candy canes</b>` : '');
    let extra = '';
    if (r.photoCanvas) extra += '<div class="photo"><canvas width="256" height="180"></canvas>Caught on camera!</div>';
    const newElf = sv.elves > elvesBefore && !this.run ? sv.elves - 1 : -1;
    if (this.run) {} else if (newElf >= 0) extra += `<div class="newelf"><canvas width="112" height="112"></canvas><div><b>${NAMES.elves[newElf]} joined your crew!</b><br>${['Throws a squeaky toy so pets run off to play.', 'Sprinkles hush dust: no footstep makes a sound.', 'Packs away every trap in the house.', 'Sings a lullaby: everyone sleeps tight.'][newElf]}</div></div>`;
    else if (sv.elves < 4) { const need = ELF_AT[sv.elves] - sv.treats; extra += `<p style="font-size:17px;opacity:.85">🍪 ${need} more milk & cookies for the next elf</p>`; }
    if (sv.elves >= 4 && elvesBefore < 4 && !this.run) extra += '<p><b>All four elves! Fill the candy meter for an ELF RUSH.</b></p>';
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
    this.fadeTo(true, WAY_FADE[wayIn(h)], () => {
      this.house.exit();
      this.mode = 'flight';
      this.flight.afterHouse = () => this.afterHouseNews();
      this.flight.enter({ from: 'house', house: h });
    });
  }
  afterHouseNews() {
    if (this.run) { this.flight.pickDefaultTarget(); this.flight.refreshHud(); return; }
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
    this.world.page('firststar', true);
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
