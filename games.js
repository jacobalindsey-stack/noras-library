/* =====================================================================
   Nora's Library — the list of games on the front page.

   The front page is a reading room with shelves. Each game sits on the
   shelf named by its  shelf  key (the shelves are listed just below), in the
   order it appears in this file. New tags look after themselves: at most
   three games ever have one (the newest by  made ), and a tag comes off by
   itself 60 days after the game was made. If a new game is also one of
   Nora's picks, it wears the tag on the top shelf only.

   To add a game: copy one entry, change it, save.

   key     short id, letters only
   title   shown on the shelf
   kind    the kind of game, shown under the title
   shelf   which shelf it sits on: a key from NORA_SHELVES below
   made    the day the game was made, 'YYYY-MM-DD' ('YYYY-MM' if only the
           month is known); shown as a library date stamp, and the newest
           three are the New Arrivals
   updated optional: the day new features went in, 'YYYY-MM-DD'; puts an
           "Updates" tag on the cover (in place of "New") for 60 days
   platforms  where it plays well, best first: 'PC', 'iPad', 'iPhone'
   blurb   ONE short line for the preview (about 15 words at most), in the
           game's own voice: the hook, not the rules. The preview shows only
           this, so keep it short; the game teaches its own controls.
   shots   preview images in previews/: gameplay first, then the title screen
   href    where the game lives (a file like "game.html" or a folder "game/")
   ground  the cameo's background color (from the game's own art)
   foil    the emblem's gold color (from the game's own art)
   emblem  the inside of a 64x64 SVG drawn in currentColor
   cloth   the color of the book on the shelf (lively, from the game's art)
   stamp   the color of the lettering and emblem stamped on that cloth
   face    the lettering: one of cinzel, cinzel-decorative, dm-serif, fell,
           fell-italic, pixelify, silkscreen, jersey, shrikhand, chango,
           lilita, mountains (files in fonts/)

   players optional short line for multiplayer, e.g. '2 players · online';
           shown as a small green chip on the card and in the preview
   beta    true adds a small "Beta" chip after the kind

   A game that isn't out yet: add  comingSoon: true  and leave out href and
   shots. It stands on its shelf with a "Soon" tag, and its book opens
   to its emblem and blurb with no Play button. When it's ready,
   remove comingSoon and add the rest.
   ===================================================================== */

/* Nora's picks: the top shelf, up to three game keys, left to right (the middle
   one stands taller). They stay up until this line is changed; there's no
   schedule to keep.
   why  is optional: a few words from Nora about a pick, shown inside its book:
        why: { nubbins: 'her words here' } */
window.NORA_PICKS = { games: ['christmasdash', 'blackthorn3', 'lifewithcats'], why: {} };

/* The gift shop. While  open  is false the page says it's opening soon, with
   no link. On launch day set open: true and the button appears. */
window.NORA_SHOP = { open: false, url: 'https://shop.noralindsey.com' };

/* The shelves, top to bottom, after Nora's picks. A game whose shelf isn't
   listed here goes on a "More games" shelf at the bottom. */
window.NORA_SHELVES = [
  { key: 'adventures', name: 'Adventures',   note: 'Haunted manors, mirror cities and long roads' },
  { key: 'action',     name: 'Action',       note: 'Slice, race, run and fly' },
  { key: 'cozy',       name: 'Cozy games',   note: 'Cats and a bakery' },
  { key: 'together',   name: 'Play together', note: 'Party games for the whole family' }
];

window.NORA_GAMES = [
  {
    key: 'blackthorn',
    title: 'Blackthorn Manor',
    kind: 'Spellcasting action adventure',
    shelf: 'adventures',
    made: '2026-09-30',
    platforms: ['PC', 'iPad'],
    blurb: "Juniper can cast only one spell, and every clock in the manor stopped at 11:59.",
    shots: ['previews/blackthorn-play.jpg', 'previews/blackthorn-title.jpg'],
    href: 'blackthorn.html',
    ground: '#1c1222',
    foil: '#e8a83a',
    cloth: '#4b2a72',
    stamp: '#f0a63c',
    face: 'jersey',
    emblem: '<path d="M8 56V32l12-10 12 10 12-10 12 10v24z"/><path d="M28 56v-7a4 4 0 0 1 8 0v7"/><rect x="14" y="38" width="5" height="6" fill="currentColor" stroke="none"/><rect x="45" y="38" width="5" height="6" fill="currentColor" stroke="none"/><path d="M46 4a8 8 0 1 0 9 11a6.5 6.5 0 1 1 -9 -11z" fill="currentColor" stroke="none"/>'
  },
  {
    key: 'blackthorn2',
    title: 'Blackthorn Manor II',
    kind: '3D platformer',
    shelf: 'adventures',
    made: '2026-10-22',
    beta: true,
    platforms: ['PC', 'iPad', 'iPhone'],
    blurb: "Wick, the littlest ghost, slept through the party. Climb the manor before sunrise.",
    shots: ['previews/blackthorn2-play.jpg', 'previews/blackthorn2-title.jpg'],
    href: 'blackthorn2.html',
    ground: '#1d2340',
    foil: '#f0b45a',
    cloth: '#2c3f86',
    stamp: '#f3c27a',
    face: 'jersey',
    emblem: '<path d="M19 58V30a13 13 0 0 1 26 0v28l-4.3-3.5-4.4 3.5-4.3-3.5-4.4 3.5-4.3-3.5z"/><ellipse cx="27" cy="32" rx="2" ry="3" fill="currentColor" stroke="none"/><ellipse cx="37" cy="32" rx="2" ry="3" fill="currentColor" stroke="none"/><path d="M23.5 38.5h2.5M38 38.5h2.5"/><path d="M19 45l-4-3M45 44l4-5"/><path d="M52 4v3M49 7h6v9h-6zM50 16h4"/>'
  },
  {
    key: 'blackthorn3',
    title: 'Blackthorn Manor III',
    kind: 'Time-hopping spell adventure',
    shelf: 'adventures',
    made: '2026-12-12',
    platforms: ['iPad', 'PC', 'iPhone'],
    blurb: "Old Tock strikes thirteen, and his hours scatter across five hundred years.",
    shots: ['previews/blackthorn3-play.jpg', 'previews/blackthorn3-title.jpg'],
    href: 'blackthorn3.html',
    ground: '#120f1c',
    foil: '#f2a53a',
    cloth: '#1c1822',
    stamp: '#ffbe55',
    face: 'jersey',
    emblem: '<path d="M14.500 25L12 6l13 9.500a24 24 0 0 1 14 0L52 6l-2.500 19a22 22 0 1 1-35 0z"/><path d="M32 21v2.500M32 52.500V55M15 38h2.500M46.500 38H49M20 26l1.700 1.700M44 26l-1.700 1.700M20 50l1.700-1.700M44 50l-1.700-1.700"/><path d="M32 38V27.500M32 38l7.500 4.500"/><circle cx="32" cy="38" r="2" fill="currentColor" stroke="none"/><path d="M56 44l1.700 4.300L62 50l-4.300 1.700L56 56l-1.700-4.300L50 50l4.300-1.700z" fill="currentColor" stroke="none"/>'
  },
  {
    key: 'catbakery',
    title: 'The Cat Bakery',
    kind: 'Cozy bakery sim',
    shelf: 'cozy',
    made: '2026-10-17',
    platforms: ['PC', 'iPad', 'iPhone'],
    blurb: "Bake living cat-pastries for a whole town of cats.",
    shots: ['previews/catbakery-play.jpg', 'previews/catbakery-title.jpg'],
    href: 'catbakery/',
    ground: '#2d1a35',
    foil: '#f2c14e',
    cloth: '#b9502c',
    stamp: '#ffe0a0',
    face: 'silkscreen',
    emblem: '<path d="M12 54c0-14 9-24 20-24s20 10 20 24z"/><path d="M19 37l1-10 7 5M45 37l-1-10-7 5"/><path d="M25 44q2 2 4 0M35 44q2 2 4 0"/><path d="M27 20c-3-3 3-5 0-8M37 20c-3-3 3-5 0-8"/>'
  },
  {
    key: 'algol',
    title: 'Mirror of Algol',
    kind: 'Retro turn-based RPG',
    shelf: 'adventures',
    made: '2026-10-17',
    platforms: ['PC', 'iPad', 'iPhone'],
    blurb: "Alys wakes in a city of mirror-stone, remembering only the word home.",
    shots: ['previews/algol-play.jpg', 'previews/algol-title.jpg'],
    href: 'algol.html',
    ground: '#0b0640',
    foil: '#e0a86a',
    cloth: '#8c2b7c',
    stamp: '#ffd2ab',
    face: 'pixelify',
    emblem: '<circle cx="32" cy="20" r="10"/><path d="M10 34h44"/><circle cx="32" cy="48" r="10" stroke-dasharray="2.5 3.5"/>'
  },
  {
    key: 'adriatica',
    title: 'Adriatica',
    kind: 'Top-down puzzle adventure',
    shelf: 'adventures',
    made: '2026-10-17',
    platforms: ['PC', 'iPad', 'iPhone'],
    blurb: "Follow the cats of Split’s old palace to thirteen hidden sphinx fragments.",
    shots: ['previews/adriatica-play.jpg', 'previews/adriatica-title.jpg'],
    href: 'adriatica/',
    ground: '#0f263b',
    foil: '#d8b67b',
    cloth: '#94571f',
    stamp: '#ffedc4',
    face: 'cinzel',
    emblem: '<path d="M14 58V32a18 18 0 0 1 36 0v26"/><path d="M22 58V32a10 10 0 0 1 20 0v26"/><path d="M29 9h6l-1 7h-4z" fill="currentColor"/><path d="M32 34l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill="currentColor" stroke="none"/>'
  },
  {
    key: 'adriatica2',
    title: 'Adriatica II',
    kind: 'Point-and-click adventure',
    shelf: 'adventures',
    made: '2026-10-17',
    platforms: ['iPad', 'PC'],
    blurb: "A giant note is rising from under the sea. Sail from island to island to find it.",
    shots: ['previews/adriatica2-play.jpg', 'previews/adriatica2-title.jpg'],
    href: 'adriatica2/',
    ground: '#1f4a55',
    foil: '#f7d094',
    cloth: '#26737a',
    stamp: '#f7d9a4',
    face: 'cinzel',
    emblem: '<path d="M32 8v34"/><path d="M35 11l15 27H35z"/><path d="M29 17L17 38h12z"/><path d="M12 44h40l-6 7H18z"/><path d="M6 58c4-3 8-3 12 0s8 3 12 0 8-3 12 0 8 3 12 0"/>'
  },
  {
    key: 'apprenticeship',
    title: 'The Long Apprenticeship',
    kind: 'Caravan survival strategy',
    shelf: 'adventures',
    made: '2026-10-17',
    platforms: ['PC', 'iPad', 'iPhone'],
    blurb: "Lead your caravan and its Beasts across six wildlands to Halois.",
    shots: ['previews/apprenticeship-play.jpg', 'previews/apprenticeship-title.jpg'],
    href: 'apprenticeship/',
    ground: '#1a1915',
    foil: '#d4a24c',
    cloth: '#55532c',
    stamp: '#e3bd6c',
    face: 'fell-italic',
    emblem: '<path d="M4 50l16-22 9 11 8-10 23 21z"/><path d="M31 50c-5 3 6 6-1 10"/><path d="M48 7v6M45 10h6"/>'
  },
  {
    key: 'pumpkinslash',
    title: 'Pumpkin Slash',
    kind: 'Swipe-to-slice arcade',
    shelf: 'action',
    made: '2026-10-18',
    platforms: ['iPhone', 'iPad', 'PC'],
    blurb: "Slice the flying pumpkins. Never cut a skull.",
    shots: ['previews/pumpkinslash-play.jpg', 'previews/pumpkinslash-title.jpg'],
    href: 'pumpkinslash.html',
    ground: '#120a24',
    foil: '#ff9a3a',
    cloth: '#cf5a14',
    stamp: '#ffe9bd',
    face: 'chango',
    emblem: '<path d="M32 24c-15 0-25 8-25 18s10 16 25 16 25-6 25-16-10-18-25-18z"/><path d="M32 24c0-4 1-6 4-8"/><path d="M21 38l4-6 4 6zM35 38l4-6 4 6z" fill="currentColor" stroke="none"/><path d="M22 46q10 6 20 0"/><path d="M6 15Q30 -1 58 13"/><path d="M50 4l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="currentColor" stroke="none"/>'
  },
  {
    key: 'holycity',
    title: 'Holy City Hustle',
    kind: 'RC-style errand racer',
    shelf: 'action',
    made: '2026-11-02',
    platforms: ['iPad', 'PC', 'iPhone'],
    blurb: "Race the family Volvo across Charleston and make it to ballet by four.",
    shots: ['previews/holycity-play.jpg', 'previews/holycity-title.jpg'],
    href: 'holycity.html',
    ground: '#1f2f5a',
    foil: '#f6d77a',
    cloth: '#2766a6',
    stamp: '#f6d77a',
    face: 'jersey',
    emblem: '<path d="M6 46h52"/><path d="M20 46V14M44 46V14"/><path d="M20 14L8 46M20 14l12 32M44 14L32 46M44 14l12 32"/><path d="M14 58h36"/><rect x="24" y="50" width="16" height="7" rx="2"/>'
  },
  {
    key: 'georgiabuns',
    title: 'Georgia Buns',
    kind: 'Family saga with side-scrolling runs',
    shelf: 'action',
    made: '2026-11-18',
    beta: true,
    platforms: ['iPad', 'PC', 'iPhone'],
    blurb: "Seventeen bunny cousins, one burrow, and a cookout every night.",
    shots: ['previews/georgiabuns-play.jpg', 'previews/georgiabuns-title.jpg'],
    href: 'georgiabuns.html',
    ground: '#2a2058',
    foil: '#f6c645',
    cloth: '#3d7a37',
    stamp: '#ffd968',
    face: 'jersey',
    emblem: '<path d="M25 29c-5-9-6-21-2-25 4 3 6 13 6 24"/><path d="M39 29c5-9 6-21 2-25-4 3-6 13-6 24"/><circle cx="32" cy="40" r="13"/><circle cx="27" cy="38" r="1.6" fill="currentColor" stroke="none"/><circle cx="37" cy="38" r="1.6" fill="currentColor" stroke="none"/><path d="M30 44l2 2 2-2"/><path d="M23 55q9 5 18 0"/><path d="M32 57v4"/>'
  },
  {
    key: 'lifewithcats',
    title: 'Life with Cats',
    kind: 'Cosy cat-care life sim',
    shelf: 'cozy',
    made: '2026-11-24',
    beta: true,
    platforms: ['iPad', 'PC', 'iPhone'],
    blurb: "Feed, pet and play with your cats before they knock something off the table.",
    shots: ['previews/lifewithcats-play.jpg', 'previews/lifewithcats-title.jpg'],
    href: 'lifewithcats/',
    ground: '#3b2f2a',
    foil: '#d4a737',
    cloth: '#6d7a45',
    stamp: '#f7e3ad',
    face: 'dm-serif',
    emblem: '<path d="M6 31L32 9l26 22"/><path d="M12 26v30h40V26"/><path d="M21 56v-6c0-6 5-10 11-10s11 4 11 10v6"/><path d="M23.5 43.5L22.5 34l6.5 5M40.5 43.5l1-9.5-6.5 5"/><circle cx="28" cy="48" r="1.5" fill="currentColor" stroke="none"/><circle cx="36" cy="48" r="1.5" fill="currentColor" stroke="none"/><path d="M43 54c5 0 8-2 8-7"/>'
  },
  {
    key: 'nubbins',
    title: 'NUBBINS',
    kind: 'Gummy bear fighting game',
    shelf: 'together',
    made: '2026-11-22',
    platforms: ['iPad', 'PC', 'iPhone'],
    players: '2-4 players · online',
    blurb: "Gummy bears fight all over the house. Nobody gets hurt.",
    shots: ['previews/nubbins-play.jpg', 'previews/nubbins-title.jpg'],
    href: 'nubbins/',
    ground: '#1a0820',
    foil: '#ffd34f',
    cloth: '#c92c70',
    stamp: '#ffe07a',
    face: 'chango',
    emblem: '<g fill="var(--ground)"><circle cx="22.5" cy="11" r="5"/><circle cx="41.5" cy="11" r="5"/><ellipse cx="17.5" cy="40" rx="4.6" ry="7.5" transform="rotate(20 17.5 40)"/><ellipse cx="47" cy="28.5" rx="4.6" ry="7.5" transform="rotate(-30 47 28.5)"/><ellipse cx="24.5" cy="56" rx="6.5" ry="4.8"/><ellipse cx="39.5" cy="56" rx="6.5" ry="4.8"/><ellipse cx="32" cy="42" rx="12.5" ry="13.5"/><ellipse cx="32" cy="20.5" rx="12" ry="10.5"/></g><ellipse cx="32" cy="25" rx="5" ry="3.6"/><ellipse cx="32" cy="23.2" rx="1.8" ry="1.3" fill="currentColor" stroke="none"/><circle cx="27" cy="18.5" r="1.5" fill="currentColor" stroke="none"/><circle cx="37" cy="18.5" r="1.5" fill="currentColor" stroke="none"/><path d="M53 14.5l2.5-4M56.5 19l4.5-1.5M51.5 12l-.5-4.5"/>'
  },
  {
    key: 'slaphappy',
    title: 'Slap Happy',
    kind: 'Family trivia game show',
    shelf: 'together',
    made: '2026-11-27',
    updated: '2026-12-22',
    platforms: ['iPad', 'PC', 'iPhone'],
    players: '1-8 teams · online',
    blurb: "A trivia game show. Play alone, on one screen, or with phones as buzzers near and far.",
    shots: ['previews/slaphappy-play.jpg', 'previews/slaphappy-title.jpg'],
    href: 'slaphappy/',
    ground: '#0e3640',
    foil: '#ffb81c',
    cloth: '#0d7078',
    stamp: '#ffc63d',
    face: 'shrikhand',
    emblem: '<path d="M8 54h48"/><path d="M12 54l3 6h34l3-6"/><path d="M17 54a15 15 0 0 1 30 0"/><path d="M24 47a8 8 0 0 1 5-5"/><path d="M32 31v-8M19.5 35.5l-6-6M44.5 35.5l6-6M12 45H5M52 45h7"/><path d="M32 4l1.8 4.2 4.2 1.8-4.2 1.8L32 16l-1.8-4.2L26 10l4.2-1.8z" fill="currentColor" stroke="none"/>'
  },
  {
    key: 'charades',
    title: 'Charades',
    kind: 'Forehead charades party game',
    shelf: 'together',
    made: '2026-11-27',
    platforms: ['iPhone', 'iPad', 'PC'],
    players: '2-16 players · online',
    blurb: "Phone on your forehead. Everyone else acts it out.",
    shots: ['previews/charades-play.jpg', 'previews/charades-title.jpg'],
    href: 'charades/',
    ground: '#2b1a6e',
    foil: '#ffc83d',
    cloth: '#4629a8',
    stamp: '#ffd257',
    face: 'lilita',
    emblem: '<rect x="12" y="20" width="40" height="25" rx="5"/><rect x="18" y="26" width="28" height="13" rx="2"/><path d="M24 32.5h16"/><path d="M57 34c4 4 4 10 0 14"/><path d="M52.5 45.5l4.5 3 3-4.5"/><path d="M7 30c-4-4-4-10 0-14"/><path d="M11.5 18.5L7 15.5l-3 4.5"/>'
  },
  {
    key: 'christmasdash',
    title: 'Christmas Dash',
    kind: '3D sleigh flight and sneaking adventure',
    shelf: 'action',
    made: '2026-12-05',
    updated: '2026-12-31',
    beta: true,
    platforms: ['iPad', 'PC', 'iPhone'],
    players: '1-4 players · online',
    blurb: "Fly Santa’s sleigh, sneak down chimneys and light the Christmas Star by morning.",
    shots: ['previews/christmasdash-play.jpg', 'previews/christmasdash-title.jpg'],
    href: 'christmasdash/',
    ground: '#141a4a',
    foil: '#f2c040',
    cloth: '#a01c2e',
    stamp: '#f7d169',
    face: 'mountains',
    emblem: '<path d="M5 48h42a8 8 0 0 0 8-8"/><path d="M15 48v-4M39 48v-4"/><path d="M9 44V28a4 4 0 0 1 4-4h3v8h20l8 6v6z"/><rect x="21" y="16" width="12" height="10"/><path d="M27 16v10M21 21h12"/><path d="M27 16c-2-4-6-4-5-1M27 16c2-4 6-4 5-1"/><path d="M51 4l1.8 4.2 4.2 1.8-4.2 1.8L51 16l-1.8-4.2L45 10l4.2-1.8z" fill="currentColor" stroke="none"/>'
  },
  {
    key: 'spacerace',
    title: 'Space Race',
    kind: 'Flying car racer',
    shelf: 'action',
    made: '2027-01-02',
    updated: '2027-01-02',
    beta: true,
    platforms: ['iPad', 'PC', 'iPhone'],
    players: '1-4 players · online',
    blurb: "Race a flying car from Mercury to Venus. Mind the aliens at the crossing.",
    shots: ['previews/spacerace-play.jpg', 'previews/spacerace-title.jpg'],
    href: 'spacerace/',
    ground: '#07121c',
    foil: '#ff9a3c',
    cloth: '#14222e',
    stamp: '#ff9a3c',
    face: 'jersey',
    emblem: '<path d="M6 41h7M25 41h15M52 41h5c2 0 3-1 3-3v-4c0-2-1-3-3-3l-10-2-8-9H22l-7 9-7 2c-2 0-3 2-3 4v3c0 2 0 3 1 3"/><path d="M15 29h32M31 20v9"/><ellipse cx="19" cy="45" rx="7" ry="2.5"/><ellipse cx="46" cy="45" rx="7" ry="2.5"/><path d="M11 53h10M27 53h16M49 53h6"/><path d="M50 6l1.8 4.2 4.2 1.8-4.2 1.8L50 18l-1.8-4.2L44 12l4.2-1.8z" fill="currentColor" stroke="none"/><circle cx="12" cy="11" r="4"/>'
  }
];
