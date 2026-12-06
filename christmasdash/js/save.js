// Christmas Dash: progress is kept in this browser, three sleighs (save slots)
// side by side. Sleigh 1 keeps the game's original key, christmasdash.save.v1,
// so nobody's progress from the first version is lost; old saves are filled
// in to the new shape when they're loaded. Settings belong to the device and
// are shared by all three sleighs.
const KEYS = ['christmasdash.save.v1', 'christmasdash.slot2.v1', 'christmasdash.slot3.v1'];
const META = 'christmasdash.meta.v1';
export const SLOTS = KEYS.length;

const blankTown = () => ({ houses: {}, quests: {}, done: false, seen: {}, chim: [] });
export function defaultSettings() {
  return { easy: false, sens: 1, size: 'M', ctl: 'touch', sound: true, music: true, layout: {}, tiptoe: false, minimap: true, read: false };
}
export function fresh(level = 'merry') {
  return {
    v: 2, level, chapter: 0, town: 3, unlocked: 1, towns: [blankTown(), blankTown(), blankTown()],
    treats: 0, elves: 0, magic: 0, elfy: 0, elfySpots: [], photos: 0, caught: 0, ended: false, started: false,
    // new in v2
    team: 4, found: {}, canes: 0, canesAll: 0, globes: [[], [], []], upgrades: {}, paint: 'classic', paints: ['classic'],
    story: {}, pole: { rings: false }, storm: { best: 0, stars: 0 }, play: 0, pos: null,
    // visitors from Christmas stories around the world: Yule Lads found, the piñata, races won
    world: { lads: [], pinata: false, won: [] },
    settings: defaultSettings(),
  };
}
// bring any save (v1 from the first version, or v2) up to the current shape
export function upgrade(s) {
  if (!s || typeof s !== 'object' || (s.v !== 1 && s.v !== 2)) return null;
  const f = fresh(s.level || 'merry');
  const wasV1 = s.v === 1;
  s.settings = { ...f.settings, ...(s.settings || {}) };
  s.towns = (s.towns || []).concat([blankTown(), blankTown(), blankTown()]).slice(0, 3).map(t => ({ ...blankTown(), ...t }));
  for (const k in f) if (s[k] === undefined) s[k] = f[k];
  s.world = { ...f.world, ...(s.world || {}) };
  if (wasV1 && !s.started) { const n = fresh(); n.settings = s.settings; return n; }
  if (wasV1) {
    // the first version had three towns and no story: pick up where they were
    s.v = 2;
    const done = s.towns.filter(t => t.done).length;
    s.found = {};
    s.towns.forEach((t, i) => { if (t.done) s.found[4 + i] = true; });
    s.team = 4 + Object.keys(s.found).length;
    s.chapter = s.ended ? 5 : Math.max(1, Math.min(3, s.unlocked || 1));
    if (s.ended && done === 3) { s.chapter = 5; s.found[7] = true; s.team = 8; }
    if (!(s.town >= 0 && s.town <= 2)) s.town = s.chapter >= 1 && s.chapter <= 3 ? s.chapter - 1 : 0;
    s.pole = { rings: true };
    s.story = { prologue: 'recap' };
    let canes = 0; s.towns.forEach(t => { Object.values(t.houses).forEach(n => canes += 5 * n); });
    s.canes = canes; s.canesAll = canes;
    s.pos = null;
  }
  if (!Array.isArray(s.globes)) s.globes = [[], [], []];
  while (s.globes.length < 3) s.globes.push([]);
  if (!s.paints.includes('classic')) s.paints.unshift('classic');
  return s;
}
function read(i) { try { return JSON.parse(localStorage.getItem(KEYS[i]) || 'null'); } catch (e) { return null; } }
export function meta() {
  let m = null; try { m = JSON.parse(localStorage.getItem(META) || 'null'); } catch (e) {}
  if (!m) { m = { last: 0, settings: null }; const s0 = read(0); if (s0 && s0.settings) m.settings = s0.settings; }
  m.settings = { ...defaultSettings(), ...(m.settings || {}) };
  return m;
}
export function storeMeta(m) { try { localStorage.setItem(META, JSON.stringify(m)); return true; } catch (e) { return false; } }
// a short summary of each sleigh for the title screen (null when empty)
export function peek(i) { const s = upgrade(read(i)); return s && s.started ? s : null; }
export function load(i) { return upgrade(read(i)) || fresh(); }
export function store(i, s) { try { s.savedAt = Date.now(); localStorage.setItem(KEYS[i], JSON.stringify(s)); return true; } catch (e) { return false; } }
export function wipe(i) { try { localStorage.removeItem(KEYS[i]); } catch (e) {} }
