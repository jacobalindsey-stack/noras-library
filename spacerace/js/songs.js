// Space Race: the music, written out. All of it is original.
// A song is a set of scenes at one speed. A scene is some bars of chords and who
// plays what over them. The band (music.js) moves between scenes on the bar line,
// so a race is one long piece that follows you from planet to planet.
//
// ch     a chord for each bar; 'F:8 G:8' splits a bar.
// drums  sixteen steps to a bar: x hard, o medium, - light, . nothing. A list goes
//        bar by bar. '>0.5' after a drum's name: only when things are that heated.
// bass   0 root, o octave up, 5 fifth, 7 seventh, 3 third, 2 a step above, - hold on.
// arp    which note of the chord, counting up (0-9, then a b c...).
// stab   x a chord that lasts as long as the dashes after it.
// lead   note:sixteenths, . is a rest. leadB takes over the second time round.
const GALLOP = '0.00o.0.00o.0.o.', FOUR = 'x...x...x...x...', BACK = '....x.......x...', OFF = '..x...x...x...x.', SIX = 'x-o-x-o-x-o-x-o-';
const THEME = 'A4:3 C5:3 E5:4 D5:2 C5:2 D5:2 | B4:6 G4:2 B4:4 D5:4 | C5:3 A4:3 F5:6 E5:4 | E5:4 D5:4 C5:2 B4:6 | A4:3 C5:3 E5:4 G5:2 A5:4 | G5:6 E5:2 G5:4 E5:4 | F5:3 E5:3 D5:6 F5:4 | E5:8 G#5:4 B5:4';
const THEME2 = 'E5:3 A5:3 C6:4 B5:2 A5:2 B5:2 | D5:6 B4:2 D5:4 G5:4 | A5:3 F5:3 C6:6 A5:4 | A5:4 F5:4 G5:2 D5:6 | C5:3 E5:3 A5:4 B5:2 C6:4 | E6:6 C6:2 G5:4 C6:4 | D6:3 C6:3 A5:6 D6:4 | B5:8 D6:4 G#5:4';
const RIDE_ON = ['Am', 'G', 'F', 'F:8 G:8', 'Am', 'C', 'Dm', 'E'];
const pike = { ch: RIDE_ON, drums: { kick: FOUR, snare: BACK, clap: BACK, hat: 'x.o.x.o.x.o.x.o.', 'hat>0.5': '-.-o.-.o-.-o.-.o', open: OFF, 'ride>0.78': 'x.x.x.x.x.x.x.x.' }, bass: { i: 'bass', p: GALLOP }, arp: { p: '0246420246864202' }, stab: { p: 'x--x--x---x--x--', v: 0.8 }, pad: { i: 'saws', v: 0.5 }, lead: { i: 'lead', n: THEME, v: 1, top: 1 }, leadB: { i: 'lead', n: THEME2, v: 0.95, under: THEME } };
export const SONGS = {
  // ---------------------------------------------------------------- the front page and the map: the theme, late at night
  menu: { bpm: 96, start: 'a', scenes: {
    a: { next: 'b', ch: ['Am9', 'G6', 'Fmaj7', 'F:8 G:8', 'Am9', 'Cmaj7', 'Dm7', 'E7'], drums: { kickS: 'x.........x.....', rim: '............o...', shaker: '..-...-...-...-.' }, bass: { i: 'round', p: '0-----..0-..5-..' }, arp: { p: '0.2.4.2.5.4.2.4.', v: 0.9 }, pad: { i: 'saws', v: 0.8 }, lead: { i: 'glass', n: 'E5:8 .:8 | D5:8 .:4 B4:4 | C5:8 .:8 | A4:4 B4:4 D5:8 | E5:8 .:8 | G5:8 E5:8 | F5:6 E5:2 D5:8 | E5:16', v: 0.8 } },
    b: { next: 'c', ch: ['Am9', 'G6', 'Fmaj7', 'F:8 G:8', 'Am9', 'Cmaj7', 'Dm7', 'E7'], drums: { kick: 'x.....x...x.....', snare: BACK, hat: 'o.-.o.-.o.-.o.-.', open: '..............o.' }, bass: { i: 'bass', p: '0..0..0.0..0..o.' }, arp: { p: '0.2.4.2.5.4.2.4.' }, pad: { i: 'saws', v: 0.8 }, lead: { i: 'lead', n: THEME, v: 0.85 } },
    c: { next: 'a', ch: ['Fmaj7', 'G6', 'Em7', 'Am9', 'Fmaj7', 'G6', 'Am9', 'E7'], drums: { kick: 'x.....x...x.....', snare: BACK, hat: SIX, open: '......o.......o.' }, bass: { i: 'bass', p: '0..0..0.o..0..5.' }, arp: { p: '0123456543210123' }, pad: { i: 'choir', v: 0.9 }, lead: { i: 'lead', n: 'A5:6 G5:2 E5:8 | D5:6 E5:2 G5:8 | B5:6 A5:2 G5:4 E5:4 | C5:4 D5:4 E5:8 | A5:6 G5:2 C6:8 | B5:6 A5:2 G5:4 D5:4 | E5:6 D5:2 C5:4 A4:4 | G#4:8 B4:8', v: 0.85 } },
  } },
  // ---------------------------------------------------------------- the workshop: something on the radio while you work
  shop: { bpm: 104, swing: 0.17, start: 'a', scenes: {
    a: { next: 'b', ch: ['Dm9', 'G13', 'Cmaj9', 'A7', 'Dm9', 'G13', 'Em7', 'A7'], drums: { kickS: 'x..x....x.x.....', snap: BACK, shaker: 'o-x-o-x-o-x-o-x-', rim: '.......-..o..-..' }, bass: { i: 'round', p: '0..0..5.o..7..2.' }, stab: { i: 'keys', p: '..x--.x-..x--x..', v: 0.66 }, lead: { i: 'glass', n: 'F5:3 E5:3 C5:2 A4:4 .:4 | B4:3 D5:3 F5:2 E5:8 | G5:4 E5:2 D5:2 B4:4 C5:4 | C#5:6 E5:2 G5:4 .:4 | A5:3 G5:3 F5:2 E5:4 C5:4 | D5:6 F5:2 A5:4 B5:4 | G5:4 B5:4 D5:4 E5:4 | C#5:8 .:8', v: 0.8 } },
    b: { next: 'a', ch: ['Fmaj7', 'Em7', 'Dm9', 'Cmaj9', 'Fmaj7', 'Em7', 'Dm9', 'G13'], drums: { kickS: 'x..x....x.x...-.', snap: BACK, shaker: 'o-x-o-x-o-x-o-x-', hat: '..x...x...x...x.' }, bass: { i: 'round', p: '0..0..o.0..5..7.' }, stab: { i: 'keys', p: 'x--..x--..x-.x--', v: 0.6 }, arp: { i: 'wood', p: '..4..2..5..4..2.', v: 0.9 }, pad: { i: 'saws', v: 0.35 }, lead: { i: 'keys', n: 'C6:3 A5:3 G5:2 A5:8 | B5:3 G5:3 E5:2 D5:8 | F5:4 A5:4 C6:4 D6:4 | E6:6 D6:2 B5:8 | C6:3 A5:3 G5:2 E5:8 | G5:4 B5:4 E6:8 | D6:4 C6:2 A5:2 F5:8 | E5:4 F5:4 B4:8', v: 0.9 } },
  } },
  // ---------------------------------------------------------------- Mercury to Venus
  race: { bpm: 150, start: 'grid', scenes: {
    // on the line, engines ticking over
    grid: { ch: ['Am', 'Am'], drums: { kick: 'o.......o.......', 'hat': '..-...-...-...-.', tom: ['................', '........-.-.o.o.'] }, bass: { i: 'bass', p: '0...0...0...0...', v: 0.7 }, pad: { i: 'choir', v: 0.7 } },
    // round Mercury: off you go
    orbit: { ch: ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'Dm', 'E'], drums: { kick: FOUR, clap: BACK, hat: 'x.o.x.o.x.o.x.o.', open: OFF, 'shaker>0.5': SIX }, bass: { i: 'bass', p: '0.00.0o.0.00.0o.' }, arp: { p: '0.2.4.5.4.2.4.2.', v: 0.9 }, stab: { p: '..x...x...x..x..', v: 0.7 }, lead: { i: 'lead', n: 'A5:2 .:1 G5:1 E5:2 .:2 D5:2 E5:2 G5:4 | E5:6 .:2 C5:2 D5:2 E5:4 | A5:2 .:1 G5:1 F5:2 .:2 E5:2 F5:2 A5:4 | G5:6 .:2 D5:2 E5:2 G5:4 | A5:2 .:1 G5:1 E5:2 .:2 D5:2 E5:2 G5:4 | C6:6 B5:2 A5:4 G5:4 | F5:3 E5:3 D5:4 F5:3 A5:3 | G#5:6 B5:2 E5:8', v: 0.85 } },
    // the escape burn: everything opens out
    burn: { ch: ['F', 'G', 'Am', 'C', 'F', 'G', 'Em', 'E'], drums: { kick: 'x.........x..x..', snare: '........x.......', hat: SIX, open: '..............x.', 'tom>0.5': '............o.o.' }, bass: { i: 'bass', p: '0.0.0.0.0.0.0.o.' }, arp: { p: '0246864202468642', v: 1.1 }, pad: { i: 'saws', v: 1 }, lead: { i: 'choir', n: 'A5:8 C6:8 | B5:8 D6:8 | C6:6 B5:2 A5:8 | G5:8 E5:8 | A5:8 C6:8 | D6:8 B5:4 G5:4 | B5:8 G5:8 | G#5:8 B5:8', v: 1.1, oct: -12, with: 'lead' } },
    pike,
    // the alien crossing: mind how you go
    xing: { ch: ['Dm7', 'G7', 'Dm7', 'G7', 'Dm7', 'G7', 'Fmaj7', 'Em7'], drums: { kick: 'x..x..x...x.x...', snap: BACK, clap: '............x...', bell: 'o.o.-o.o..o.-.o.', shaker: SIX }, bass: { i: 'bass', p: '0..0.o..7.5.0.3.' }, stab: { i: 'keys', p: 'x-..x-.x-..x-...', v: 0.72 }, arp: { i: 'wood', p: '4..2..5..4..2..1', v: 1 }, lead: { i: 'spook', glide: 0.07, n: 'D5:4 F5:2 A5:6 G5:2 F5:2 | G5:6 B5:4 A5:2 G5:4 | D5:4 F5:2 A5:6 C6:4 | B5:8 G5:8 | D6:4 C6:2 A5:6 G5:2 A5:2 | B5:6 G5:4 F5:2 D5:4 | C5:4 E5:2 A5:6 G5:4 | E5:16', v: 0.75 } },
    // beside the sun: the big bright tune
    sun: { ch: ['D', 'A', 'Bm', 'G', 'D', 'A', 'Em', 'G:8 A:8'], drums: { kick: FOUR, clap: BACK, snare: BACK, hat: 'x.o.x.o.x.o.x.o.', open: OFF, shaker: SIX, 'ride>0.7': 'x...x...x...x...' }, bass: { i: 'bass', p: '0.0o..0o0.0o..0o' }, stab: { p: '..x-..x-..x-.x--', v: 1 }, arp: { p: '0123456576543210', v: 0.9 }, pad: { i: 'saws', v: 0.6 }, lead: { i: 'lead', n: 'F#5:4 E5:2 D5:2 A5:8 | E5:4 C#5:4 E5:8 | D5:4 F#5:4 B5:6 A5:2 | G5:8 F#5:4 E5:4 | F#5:4 E5:2 D5:2 A5:6 B5:2 | C#6:6 B5:2 A5:8 | G5:4 B5:4 E5:4 G5:4 | B5:6 A5:2 C#6:8', v: 1, top: 1 } },
    // the big rocks and the cave: heavy, dark, all elbows
    rocks: { ch: ['Em', 'Em', 'F', 'Em', 'Em', 'Em', 'C', 'B7'], drums: { kick: ['x.....x...x.....', 'x..x..x...x..x..'], snare: ['....x..-.-..x...', '....x..-.-..x.oo'], hat: 'x.x.x.x.x.x.x.x.', 'hat>0.5': '.-.-.-.-.-.-.-.-', tom: ['................', '..............o.'], 'clap>0.7': BACK }, bass: { i: 'reese', p: '0-----0---0---2-', v: 0.95 }, riff: { i: 'chug', p: ['0.00..0.0.00..o.', '0.00..0.0.3.2.0.'] }, pad: { i: 'choir', v: 0.7 }, lead: { i: 'glass', n: 'E5:3 G5:3 B5:2 .:8 | A#5:3 B5:3 G5:2 .:8 | C6:3 A5:3 F5:2 .:8 | B5:8 .:8 | E5:3 G5:3 B5:2 .:8 | D6:3 B5:3 G5:2 E5:8 | E6:6 D6:2 C6:4 G5:4 | D#6:8 B5:4 A5:4', v: 1.1, with: 'lead' } },
    // warp: everything running
    warp: { ch: ['F#m', 'D', 'A', 'E', 'F#m', 'D', 'Bm', 'C#7'], drums: { kick: FOUR, clap: BACK, hat: SIX, open: OFF, 'ride>0.6': '..x...x...x...x.', 'snare>0.85': BACK }, bass: { i: 'bass', p: '.00o.00o.00o.00o' }, arp: { p: '0246135724683579', v: 1.35 }, stab: { p: 'x-x-.x-x-.x-x-x-', v: 0.75 }, pad: { i: 'choir', v: 0.75 }, lead: { i: 'lead', n: 'C#6:12 B5:4 | A5:8 F#5:8 | E5:4 A5:4 C#6:8 | B5:12 G#5:4 | C#6:12 E6:4 | F#6:8 D6:8 | D6:6 C#6:2 B5:8 | C#6:8 F6:4 G#6:4', v: 0.9 } },
    // Venus ahead: the theme again, higher, and higher still for the last stretch
    home: { ...pike, tr: 2, pad: { i: 'choir', v: 0.8 } },
    final: { ...pike, tr: 4, drums: { ...pike.drums, ride: 'x.x.x.x.x.x.x.x.', shaker: SIX }, pad: { i: 'choir', v: 0.9 }, lead: { ...pike.leadB }, leadB: { ...pike.lead } },
  } },
  // ---------------------------------------------------------------- Zoozve: small, purple and a bit odd
  zoozve: { bpm: 116, start: 'grid', scenes: {
    grid: { ch: ['Gmaj7', 'Gmaj7'], drums: { shaker: 'o.-.o.-.o.-.o.-.' }, arp: { i: 'wood', p: '0.2.4.2.0.2.4.2.' }, pad: { i: 'choir', v: 0.6 } },
    drift: { ch: ['Gmaj7', 'Bm7', 'Cmaj7', 'D6', 'Em7', 'Bm7', 'Cmaj7', 'D6'], drums: { kickS: 'x.....x.x.......', snap: BACK, shaker: SIX, rim: '...-..-....-..-.' }, bass: { i: 'round', p: '0..0..5.0...o.5.' }, arp: { i: 'wood', p: '0.24.2540.24.256', v: 1.2 }, pad: { i: 'choir', v: 0.7 }, lead: { i: 'glass', n: 'B5:6 D6:2 A5:8 | F#5:4 A5:4 D6:8 | E6:6 D6:2 B5:4 G5:4 | A5:12 .:4 | G5:6 B5:2 E6:8 | D6:4 B5:4 F#5:8 | G5:4 A5:4 B5:4 D6:4 | A5:12 .:4', v: 1, with: 'spook' } },
    hollow: { ch: ['Em', 'C', 'Am7', 'B7', 'Em', 'C', 'G', 'D'], drums: { kick: 'x.....x.x.......', snap: BACK, shaker: SIX, tom: ['................', '..........o..o..'] }, bass: { i: 'bass', p: '0.0.0.0.0.0.0.o.' }, arp: { i: 'wood', p: '0123420123456420', v: 1.2 }, pad: { i: 'saws', v: 0.55 }, lead: { i: 'spook', glide: 0.06, n: 'E5:8 G5:4 B5:4 | C6:8 G5:8 | A5:6 G5:2 E5:8 | F#5:8 D#5:8 | E5:8 G5:4 B5:4 | E6:8 C6:8 | D6:6 B5:2 G5:8 | A5:16', v: 0.6 } },
  } },
  // ---------------------------------------------------------------- over the line
  win: { bpm: 128, start: 'fan', scenes: {
    fan: { next: 'cruise', ch: ['C', 'Bb', 'F', 'G'], drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x.oo', hat: SIX, crash: ['x...............', '................'] }, bass: { i: 'bass', p: '0..0..0.0..0..o.' }, stab: { p: 'x--x--x-x--x----', v: 1.2 }, pad: { i: 'choir', v: 1 }, arp: { p: '0246420246864202' }, lead: { i: 'lead', n: 'G5:2 G5:1 G5:1 C6:4 E6:4 D6:2 C6:2 | D6:4 Bb5:4 F5:8 | A5:4 C6:4 F6:6 E6:2 | D6:8 G6:8', v: 1.1, top: 1 } },
    cruise: { ch: ['Cmaj7', 'Am7', 'Fmaj7', 'G6', 'Cmaj7', 'Am7', 'Dm7', 'G6'], drums: { kick: 'x..x....x.x.....', clap: BACK, hat: 'x.o.x.o.x.o.x.o.', open: '..............o.', shaker: SIX }, bass: { i: 'bass', p: '0..0..o.0..0.5o.', v: 0.9 }, stab: { i: 'keys', p: 'x-..x-.x-..x-...', v: 0.66 }, arp: { p: '0.2.4.2.5.4.2.4.', v: 0.8 }, pad: { i: 'saws', v: 0.45 }, lead: { i: 'glass', n: 'G5:6 E5:2 C5:4 D5:4 | E5:12 .:4 | A5:6 G5:2 E5:4 C5:4 | D5:12 .:4 | G5:6 B5:2 E6:8 | C6:6 B5:2 A5:8 | F5:4 A5:4 C6:4 D6:4 | B5:12 .:4', v: 0.8 } },
  } },
};
SONGS.done = { ...SONGS.win, start: 'cruise' }; // not first this time: straight to the easy part
// which part of the race piece goes with which stretch of road
export const ROAD = { orbit: 'orbit', junk: 'burn', pike: 'pike', xing: 'xing', sun: 'sun', comets: 'sun', belt: 'rocks', cave: 'rocks', warp: 'warp', approach: 'home', arrive: 'home', z0: 'drift', z1: 'hollow', z2: 'drift', z3: 'hollow' };
