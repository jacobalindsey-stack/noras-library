// Christmas Dash: progress is kept in this browser under one key.
const KEY = 'christmasdash.save.v1';
const blankTown = () => ({ houses: {}, quests: {}, done: false });
export function fresh() {
  return {
    v: 1, town: 0, unlocked: 1, towns: [blankTown(), blankTown(), blankTown()],
    treats: 0, elves: 0, magic: 0, elfy: 0, elfySpots: [], photos: 0, caught: 0, ended: false, started: false,
    settings: { easy: false, sens: 1, size: 'M', ctl: 'touch', sound: true, music: true, layout: {}, tiptoe: false },
  };
}
export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!s || s.v !== 1) return fresh();
    const f = fresh();
    // fill in anything a newer version added
    s.settings = { ...f.settings, ...(s.settings || {}) };
    s.towns = (s.towns || []).concat([blankTown(), blankTown(), blankTown()]).slice(0, 3).map(t => ({ ...blankTown(), ...t }));
    for (const k in f) if (s[k] === undefined) s[k] = f[k];
    return s;
  } catch (e) { return fresh(); }
}
export function store(s) { try { s.savedAt = Date.now(); localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }
export function wipe() { try { localStorage.removeItem(KEY); } catch (e) {} }
