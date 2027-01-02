// Space Race: every name in the game, in one place, so Nora can rename anything.
export const GAME = 'Space Race';
export const PLANETS = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
export const CARS = {
  minnow: { name: 'Minnow', line: 'Small, nimble, quick off the mark' },       // after the classic Mini Cooper
  dart: { name: 'Turbo', line: 'Shovel nose, big heart, good at everything' }, // after the classic Saab 900
  moose: { name: 'Moose', line: 'Big, heavy, hard to catch at full speed' },    // after the Volvo XC70
};
// the two cars you race against in Arcade
export const RIVALS = [
  { name: 'Roxy', line: 'never lifts off the throttle' },
  { name: 'Bolt', line: 'always looking for a shortcut' },
];
export const STAGES = {
  mercury: { from: 'Mercury', to: 'Venus', name: 'Mercury to Venus' },
  zoozve: { name: 'Zoozve', line: 'A tiny wandering moon-that-isn\'t, keeping Venus company' },
};
export const PLACES = { // what the signs say as you reach each stretch
  orbit: 'Mercury orbit', junk: 'Scrapyard drift', pike: 'Mercury Turnpike', xing: 'Alien crossing', sun: 'Sunside Parkway', comets: 'Comet alley', belt: 'The big rocks', cave: 'Through the hollow rock', warp: 'Warp lane', approach: 'Venus approach', arrive: 'Venus orbit',
  z0: 'Zoozve ahead', z1: 'The crust', z2: 'The crystal heart', z3: 'Out the other side',
};
export const PARTS = {
  engine: { name: 'Engine', does: 'Quicker off the mark', levels: ['Stock motor', 'Hood scoop', 'Star blower', 'Twin-turbine V8'] },
  thrust: { name: 'Boosters', does: 'Higher top speed, longer bursts of boost', levels: ['Twin jets', 'Ring jets', 'Quad jets', 'Big Bertha'] },
  tires: { name: 'Tires', does: 'Sharper steering', levels: ['Street hovers', 'Grip rings', 'Mag rings', 'Gravity slicks'] },
  blast: { name: 'Blasters', does: 'Fire faster, hit harder', levels: ['Single coil', 'Long coil', 'Twin coil', 'Nova coil'] },
  rack: { name: 'Missile rack', does: 'Carry more missiles, lock on sooner', levels: ['Two-tube rack', 'Three-tube rack', 'Four-tube rack', 'Six-tube rack'] },
  bumper: { name: 'Bumpers', does: 'Shove harder, wobble less', levels: ['Chrome trim', 'Push bar', 'Side rails', 'Ram plate'] },
};
export const JOBS = { // wear and tear
  tire: { name: 'Flat tire', slow: 'Pulls to one side' },
  oil: { name: 'Needs oil', slow: 'Slow to speed up' },
  dents: { name: 'Dented body', slow: 'Lower top speed' },
  glass: { name: 'Bugs on the windshield', slow: 'Hard to see in cockpit view' },
  plugs: { name: 'Worn spark plugs', slow: 'Boost runs out sooner' },
};
export const GLOWS = { ember: ['Ember', '#ff9a3c'], ice: ['Ice', '#9fd8ff'], mint: ['Mint', '#8af0c0'], rose: ['Rose', '#ff8fae'], lilac: ['Lilac', '#c3a0ff'], lemon: ['Lemon', '#f4e07a'] };
