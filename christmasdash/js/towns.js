// Christmas Dash: the three towns and the North Pole. Each town has its own
// ground, streets, five houses on Santa's list, landmarks, three side quests
// that turn up as you go (after 2 houses, after 4, and after all 5), a lost
// reindeer to find and five snow globes hidden around it. The North Pole
// (index 3) is where the night starts and where the storm ends it.
import { NAMES } from './names.js';

const COAST = {
  snow: '#c8d2ff', snowShade: '#9aa6e4', rock: '#585676', sand: '#9690ba', street: '#3a3a5c', bank: '#8a8ab0',
  walls: ['#e8d8b8', '#c8d8e8', '#e8c4c4', '#f4f1ea', '#d4e6c4', '#b8c8ea', '#ece2a8', '#f0c8a0'],
  roofs: ['#3a4a7a', '#7a2a2a', '#2a5a4a', '#4a3a6a', '#8a4a2a', '#2a3a5a'], roofStyles: ['gable', 'gable', 'hip', 'steep'],
};
const MOUNT = {
  snow: '#ccd4ff', snowShade: '#9ea8e2', rock: '#5a5a7a', sand: '#9a9ab8', street: '#3e3a58', bank: '#8a8ab0',
  walls: ['#8a5a3a', '#7a4a2a', '#e8dcc0', '#a86a3a', '#f4f1ea', '#6a3a24'],
  roofs: ['#3a2a2a', '#2a3a4a', '#4a2a2a', '#5a2a2a'], roofStyles: ['steep', 'steep', 'gable'], pines: ['#1a4e3a', '#1f5a40', '#184634'],
};
const COUNTRY = {
  snow: '#cad2ff', snowShade: '#9ca6e4', rock: '#5e5a72', sand: '#9a94b8', street: '#45405a', bank: '#7a7aa0',
  walls: ['#f4f1ea', '#e8d8b8', '#e2b8b0', '#d8c8a8', '#a8bcd0', '#c8d8b0'],
  roofs: ['#5a3a2a', '#3a4a5a', '#6a2a2a', '#4a4a3a', '#2a4a3a'], roofStyles: ['gable', 'hip', 'gable', 'steep'],
};

const POLE = {
  snow: '#d0d8ff', snowShade: '#a8b2ea', rock: '#7a84b8', sand: '#a0a8d8', street: '#5a5a8a', bank: '#9aa2d8',
  walls: ['#e8283a', '#2f9a4e', '#f4f1ea', '#3a6ad8', '#f2c040', '#e86aa8'],
  roofs: ['#f4f1ea', '#c41e2e', '#1f6a3a', '#3a2a5a'], roofStyles: ['steep', 'steep', 'gable'], pines: ['#1a5a3e', '#1f6644', '#174a36'],
};

// how Santa gets into a house: down the 'chimney', or, for a house with none (magic:
// in the list below), by his magic key at the front 'door', through a 'window', or by
// reindeer magic ('deer'); and the colour the screen fades through on the way in
export function wayIn(h) { return !h || !(h.noChimney || h.magic) ? 'chimney' : typeof h.magic === 'string' ? h.magic : 'door'; }
export const WAY_FADE = { chimney: 'soot', door: 'magic', window: 'moon', deer: 'aurora' };

export const TOWNS = [
  {
    key: 'coast', style: 'coast', seed: 11, palette: COAST, song: 'jingle', radius: 250,
    sky: { top: '#050828', mid: '#1a1c5e', horizon: '#5a3f90', moonDir: [0.35, 0.42, -0.84], aur1: '#2bff9a', aur2: '#7a5cff' },
    fog: { color: '#1c1e56', density: 0.0026 }, hemi: ['#6a5cff', '#140f38', 0.75], moon: ['#a8b8ff', 1.25],
    start: [0, 70, 320], startYaw: 0,
    streets: [[-235, 0, 235, 0, 10], [0, -215, 0, 112, 9], [-205, -110, 205, -110, 9], [-150, 106, 140, 106, 9], [-120, -205, -120, 100, 8], [120, -205, 120, 100, 8], [100, 106, 180, 150, 8]],
    reserve: [[-60, -50, 30], [-60, -88, 9], [205, 175, 50], [150, -60, 16]],
    landmarks: [
      { type: 'square', at: [-60, -50], r: 28 }, { type: 'clocktower', at: [-60, -84], r: 9, h: 32 },
      { type: 'lighthouse', at: [205, 175], r: 20 }, { type: 'harbor', at: [-20, 138], r: 10 }, { type: 'rocks', at: [70, 265], r: 14 },
      { type: 'windmill', at: [-150, -250], r: 8, ry: 0.4 }, { type: 'windmill', at: [-80, -278], r: 8, ry: 0.1 }, { type: 'windmill', at: [40, -262], r: 8, ry: -0.3 },
      { type: 'church', at: [150, -62], r: 16 },
    ],
    caneSpirals: [[205, 175, 40, 75, 16], [-60, -84, 20, 55, 14]],
    houses: [
      { id: 'c1', at: [42, 22], ry: Math.PI, layout: 'c1', look: { w: 11, d: 9, floors: 2, wall: '#f4e2c0', roof: '#7a2a2a', style: 'gable' } },
      { id: 'c2', magic: 'door', at: [-152, 48], ry: Math.PI / 2, layout: 'c2', look: { w: 12, d: 9, floors: 2, wall: '#c8dcf0', roof: '#2a3a5a', style: 'hip' } },
      { id: 'c3', at: [100, -132], ry: 0, layout: 'c3', look: { w: 12, d: 10, floors: 2, wall: '#f0c8c8', roof: '#3a4a7a', style: 'gable' } },
      { id: 'c4', magic: 'deer', at: [-168, -132], ry: 0, layout: 'c4', look: { w: 13, d: 10, floors: 2, wall: '#ece2a8', roof: '#2a5a4a', style: 'steep' } },
      { id: 'c5', at: [150, 82], ry: 0, layout: 'c5', look: { w: 14, d: 10, floors: 2, wall: '#d4e6c4', roof: '#4a3a6a', style: 'gable' } },
    ],
    quests: [
      { id: 'cq1', type: 'dash', after: 2, title: 'Candy Cane Dash', time: 60 },
      { id: 'cq2', type: 'tree', after: 4, title: 'Decorate the town tree' },
      { id: 'cq3', type: 'pets', after: 5, title: 'Presents for the seals', animal: 'seal', at: 'rocks' },
    ],
    // the lost reindeer hops from spot to spot ([x, z, height or null for the ground]); the last one is where he waits
    lost: { r: 4, spots: [[-25, 150, 1.4], [70, 262, 2.6], [221, 157, null]], from: [-60, 40] },
    // snow globes: [x, z, height above the ground (or the sea)]
    globes: [[-60, -73.5, 35], [213, 166, 33], [-80, -268, 11.5], [-48, 128, 6], [158, -50, 27]],
  },
  {
    key: 'mountain', style: 'mountain', seed: 22, palette: MOUNT, song: 'wenceslas', radius: 200, trees: 900, treeLine: 120,
    treeMask: (x, z) => !(z < -140 && Math.abs(x + 20) < 60),
    sky: { top: '#040620', mid: '#161a58', horizon: '#4a3a8a', moonDir: [-0.4, 0.5, -0.77], aur1: '#3aff7a', aur2: '#ff5ab0' },
    fog: { color: '#1a1c52', density: 0.0024 }, hemi: ['#6a60ff', '#120e34', 0.75], moon: ['#b0bcff', 1.3],
    start: [0, 80, 300], startYaw: 0,
    streets: [[-175, 10, 55, 10, 10], [-40, -140, -40, 150, 9], [-155, -80, 55, -80, 8], [-150, 100, 45, 100, 8], [-120, -140, -120, 150, 8]],
    reserve: [[130, 50, 82], [-20, -175, 30], [-70, -150, 18]],
    landmarks: [
      { type: 'lodge', at: [-75, -150], r: 18 }, { type: 'skilift', at: [-20, -175], to: -420, r: 6 },
      { type: 'square', at: [-90, 45], r: 26 }, { type: 'church', at: [48, -128], r: 16 }, { type: 'kennel', at: [55, 135], r: 16 },
      { type: 'clocktower', at: [-90, 78], r: 8, h: 26 },
    ],
    caneSpirals: [[-20, -300, 120, 150, 18], [130, 50, 8, 30, 40]],
    houses: [
      { id: 'm1', at: [-5, 30], ry: Math.PI, layout: 'm1', look: { w: 11, d: 9, floors: 2, wall: '#8a5a3a', roof: '#3a2a2a', style: 'steep' } },
      { id: 'm2', magic: 'window', at: [-150, -38], ry: Math.PI / 2, layout: 'm2', look: { w: 12, d: 9, floors: 2, wall: '#e8dcc0', roof: '#5a2a2a', style: 'steep' } },
      { id: 'm3', at: [10, -100], ry: 0, layout: 'm3', look: { w: 12, d: 10, floors: 2, wall: '#a86a3a', roof: '#2a3a4a', style: 'steep' } },
      { id: 'm4', magic: 'deer', at: [-80, 122], ry: Math.PI, layout: 'm4', look: { w: 13, d: 10, floors: 2, wall: '#f4f1ea', roof: '#3a2a2a', style: 'gable' } },
      { id: 'm5', magic: 'door', at: [-150, 125], ry: Math.PI / 2, layout: 'm5', look: { w: 14, d: 10, floors: 2, wall: '#6a3a24', roof: '#4a2a2a', style: 'steep' } },
    ],
    quests: [
      { id: 'mq1', type: 'dash', after: 2, title: 'Candy Cane Dash', time: 60 },
      { id: 'mq2', type: 'bells', after: 4, title: 'The bell run' },
      { id: 'mq3', type: 'pets', after: 5, title: 'Presents for the sled dogs', animal: 'husky', at: 'kennel' },
    ],
    // the star gate sits above the ski slope (the default spot is inside the mountain)
    gate: [0, 150, -300],
    lost: { r: 5, spots: [[55, 145, null], [125, 40, 0.4], [-45, -250, null]], from: [-40, 60] },
    globes: [[-20, -350, 16], [138, 58, 5], [57, -116, 24], [-75, -170, 6], [-90, 84.5, 29]],
  },
  {
    key: 'country', style: 'country', seed: 33, palette: COUNTRY, song: 'wenceslas', radius: 230, trees: 800, forestR: 560,
    treeMask: (x, z) => x < -175 || Math.hypot(x, z) > 290 || ((Math.abs(x * 7 + z * 13) % 10) < 1.2),
    sky: { top: '#060824', mid: '#1c1a5a', horizon: '#5e3a86', moonDir: [0.1, 0.45, -0.88], aur1: '#5affc8', aur2: '#8a6aff' },
    fog: { color: '#1e1c54', density: 0.0024 }, hemi: ['#6e5cff', '#140f36', 0.75], moon: ['#a8b6ff', 1.25],
    start: [60, 75, 330], startYaw: 0,
    streets: [[-135, 0, 205, 0, 10], [40, -160, 40, 160, 9], [-30, -95, 190, -95, 8], [-20, 95, 175, 95, 8], [-165, 0, -135, 0, 9]],
    reserve: [[-150, 0, 20], [150, 135, 26], [120, -160, 34], [-260, -60, 30], [10, 48, 28], [80, -45, 16]],
    landmarks: [
      { type: 'barn', at: [150, 138], r: 24, ry: -0.3 }, { type: 'windmill', at: [225, -55], r: 9, ry: -0.5 }, { type: 'windmill', at: [210, 45], r: 9, ry: -0.2 },
      { type: 'orchard', at: [120, -165], r: 34 }, { type: 'coveredbridge', at: [-150, 0], r: 18 }, { type: 'church', at: [80, -48], r: 16 },
      { type: 'square', at: [10, 48], r: 26 }, { type: 'burrow', at: [-262, -60], r: 30 }, { type: 'pond', at: [100, 55], r: 15 },
    ],
    caneSpirals: [[225, -55, 18, 45, 12], [150, 138, 16, 40, 18]],
    houses: [
      { id: 'k1', magic: 'window', at: [-10, -22], ry: 0, layout: 'k1', look: { w: 11, d: 9, floors: 2, wall: '#f4f1ea', roof: '#6a2a2a', style: 'gable' } },
      { id: 'k2', at: [65, 122], ry: Math.PI, layout: 'k2', look: { w: 12, d: 9, floors: 2, wall: '#e2b8b0', roof: '#3a4a5a', style: 'hip' } },
      { id: 'k3', magic: 'deer', at: [150, -72], ry: Math.PI, layout: 'k3', look: { w: 12, d: 10, floors: 2, wall: '#a8bcd0', roof: '#5a3a2a', style: 'gable' } },
      { id: 'k4', at: [-80, -24], ry: 0, layout: 'k4', look: { w: 13, d: 10, floors: 2, wall: '#e8d8b8', roof: '#2a4a3a', style: 'steep' } },
      { id: 'k5', at: [120, 22], ry: Math.PI, layout: 'k5', look: { w: 14, d: 10, floors: 2, wall: '#c8d8b0', roof: '#4a4a3a', style: 'gable' } },
    ],
    quests: [
      { id: 'kq1', type: 'dash', after: 2, title: 'Candy Cane Dash', time: 60 },
      { id: 'kq2', type: 'pets', after: 4, title: 'Presents for the barn animals', animal: 'farm', at: 'barn' },
      { id: 'kq3', type: 'buns', after: 5, title: 'Presents for the Georgia Buns' },
    ],
    lost: { r: 6, spots: [[100, 70, null], [95, -72, null], [120.5, -160.5, null]], from: [40, 60] },
    globes: [[-172, 0, 4], [145, 153.5, 11.5], [225, -50.5, 11.5], [-280, -36, 9], [88, -28, 27]],
  },
  {
    // the North Pole: the prologue, and the storm at the end
    key: 'pole', style: 'pole', seed: 44, palette: POLE, song: 'deck', radius: 200, trees: 380, forestR: 520,
    treeMask: (x, z) => Math.hypot(x, z) > 200,
    sky: { top: '#04071f', mid: '#141a5a', horizon: '#3a4a9a', moonDir: [-0.3, 0.5, -0.81], aur1: '#3affa0', aur2: '#4a8aff' },
    fog: { color: '#1a2058', density: 0.0024 }, hemi: ['#6a70ff', '#141038', 0.8], moon: ['#b8c4ff', 1.3],
    start: [0, 70, 300], startYaw: 0, gate: [0, 85, 250],
    streets: [[-150, 30, 150, 30, 10], [0, -40, 0, 160, 10], [-130, 110, 120, 110, 8], [-120, -60, -120, 110, 8], [110, -50, 110, 110, 8]],
    reserve: [[0, -60, 26], [-70, 0, 40], [72, 22, 30], [-40, 82, 20], [0, 30, 26], [-48, -28, 14], [0, 230, 80]],
    landmarks: [
      { type: 'startower', at: [0, -60], r: 22 }, { type: 'workshop', at: [-70, 0], r: 34 }, { type: 'stables', at: [72, 22], r: 26 },
      { type: 'cottage', at: [-40, 82], r: 16 }, { type: 'plaza', at: [0, 30], r: 24 }, { type: 'bigtree', at: [-48, -28], r: 12 },
      { type: 'icespires', at: [0, 180], r: 1, list: [[-70, 250, 46], [60, 230, 52], [-25, 215, 30], [95, 170, 60], [-95, 175, 55], [10, 150, 38], [-55, 120, 34], [55, 105, 42], [120, 245, 40], [-130, 230, 48], [150, 120, 58], [-150, 120, 44], [30, 275, 34], [-35, 290, 40]] },
    ],
    caneSpirals: [[0, -60, 20, 60, 22], [-70, 0, 26, 50, 30]],
    houses: [],
    quests: [],
    // practice rings in the prologue: [x, y, z]
    rings: [[0, 58, 215], [-48, 48, 140], [-100, 40, 60], [-55, 56, -45], [40, 66, -100], [100, 46, -10], [60, 40, 90]],
    // the storm course home: lanterns, then the Star; the lost reindeer waits on spire 6
    lanterns: [[22, 58, 268], [-12, 52, 238], [-50, 46, 205], [-10, 44, 178], [40, 52, 150], [75, 60, 128], [30, 54, 96], [-30, 50, 70], [-25, 60, 15], [10, 66, -25]],
    lost: { r: 7, spire: 7 },
  },
];
TOWNS.forEach((t, i) => { t.idx = i; t.name = i < 3 ? NAMES.towns[i] : NAMES.pole; t.kind = i < 3 ? NAMES.townKind[i] : 'at the top of the world'; t.houses.forEach((h, j) => { h.kid = NAMES.kids[i][j]; h.town = i; }); });
