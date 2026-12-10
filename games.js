/* =====================================================================
   Nora's Library — the list of games on the front page.

   The front page is a reading room with shelves. Each game sits on the
   shelf named by its  shelf  key (the shelves are listed just below), in the
   order it appears in this file. The three newest games (by  made ) also
   go on the New Arrivals shelf at the top and get the sparkly "New" badge
   by themselves: there is no flag to add or take off.

   To add a game: copy one entry, change it, save.

   key     short id, letters only
   title   shown on the shelf
   kind    the kind of game, shown under the title
   shelf   which shelf it sits on: a key from NORA_SHELVES below
   made    the day the game was made, 'YYYY-MM-DD' ('YYYY-MM' if only the
           month is known); shown as a library date stamp, and the newest
           three are the New Arrivals
   platforms  where it plays well, best first: 'PC', 'iPad', 'iPhone'
   blurb   two or three sentences for the preview, in the game's own voice
   howto   one line on controls
   shots   preview images in previews/: gameplay first, then the title screen
   href    where the game lives (a file like "game.html" or a folder "game/")
   ground  the cameo's background color (from the game's own art)
   foil    the emblem's gold color (from the game's own art)
   emblem  the inside of a 64x64 SVG drawn in currentColor

   players optional short line for multiplayer, e.g. '2 players · online';
           shown as a small green chip on the card and in the preview
   beta    true adds a small "Beta" chip after the kind
   note    optional extra line in the preview, shown as "From the workshop"

   A game that isn't out yet: add  comingSoon: true , leave out href and
   shots, and give it a  note  (shown as "From the workshop") instead of
   howto. It goes at the front of New Arrivals marked "On order", and its
   preview has no Open button. When it's ready, remove comingSoon and add
   the rest.
   ===================================================================== */

/* The shelves, top to bottom, after New Arrivals. A game whose shelf isn't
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
    blurb: "Juniper, a witch who can only cast Spark, is summoned to Blackthorn Manor with one instruction: bring the cat. Inside, every clock has read 11:59 for thirty years.",
    howto: "Arrow keys to move, J to cast, K to act, L to dash, I for the cat. A gamepad or the on-screen buttons work too.",
    shots: ['previews/blackthorn-play.jpg', 'previews/blackthorn-title.jpg'],
    href: 'blackthorn.html',
    ground: '#1c1222',
    foil: '#e8a83a',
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
    blurb: "The party's over and every ghost has crossed the Lantern Road, except Wick, the smallest ghost in the house, who slept through it. He has until sunrise to climb the manor and catch up.",
    howto: "WASD to move, Space to jump (hold to float), E to plop, F to fade, Shift to duck, arrows or the mouse to look, H for a hint. A gamepad or the on-screen buttons work too.",
    note: "Wick comes straight from one of Nora's own drawings: a bedsheet ghost with pink cheeks, glowing in a window.",
    shots: ['previews/blackthorn2-play.jpg', 'previews/blackthorn2-title.jpg'],
    href: 'blackthorn2.html',
    ground: '#1d2340',
    foil: '#f0b45a',
    emblem: '<path d="M19 58V30a13 13 0 0 1 26 0v28l-4.3-3.5-4.4 3.5-4.3-3.5-4.4 3.5-4.3-3.5z"/><ellipse cx="27" cy="32" rx="2" ry="3" fill="currentColor" stroke="none"/><ellipse cx="37" cy="32" rx="2" ry="3" fill="currentColor" stroke="none"/><path d="M23.5 38.5h2.5M38 38.5h2.5"/><path d="M19 45l-4-3M45 44l4-5"/><path d="M52 4v3M49 7h6v9h-6zM50 16h4"/>'
  },
  {
    key: 'catbakery',
    title: 'The Cat Bakery',
    kind: 'Cozy bakery sim',
    shelf: 'cozy',
    made: '2026-10-17',
    platforms: ['PC', 'iPad', 'iPhone'],
    blurb: "Bake living cat-pastries, serve a town of cats, and journey toward the legendary Cinnamon Roll Cat.",
    howto: "Click or tap. On a phone, turn it sideways. Your bakery saves automatically.",
    shots: ['previews/catbakery-play.jpg', 'previews/catbakery-title.jpg'],
    href: 'catbakery/',
    ground: '#2d1a35',
    foil: '#f2c14e',
    emblem: '<path d="M12 54c0-14 9-24 20-24s20 10 20 24z"/><path d="M19 37l1-10 7 5M45 37l-1-10-7 5"/><path d="M25 44q2 2 4 0M35 44q2 2 4 0"/><path d="M27 20c-3-3 3-5 0-8M37 20c-3-3 3-5 0-8"/>'
  },
  {
    key: 'algol',
    title: 'Mirror of Algol',
    kind: 'Retro turn-based RPG',
    shelf: 'adventures',
    made: '2026-10-17',
    platforms: ['PC', 'iPad', 'iPhone'],
    blurb: "Alys wakes in Glass Camineet, a city of mirror-stone under one moon and its impossible reflection, remembering nothing but the word home.",
    howto: "Arrow keys to move, Z to confirm, X to go back. On a touch screen, tap where you want to walk and tap what you want to use; a pad and buttons appear too.",
    shots: ['previews/algol-play.jpg', 'previews/algol-title.jpg'],
    href: 'algol.html',
    ground: '#0b0640',
    foil: '#e0a86a',
    emblem: '<circle cx="32" cy="20" r="10"/><path d="M10 34h44"/><circle cx="32" cy="48" r="10" stroke-dasharray="2.5 3.5"/>'
  },
  {
    key: 'adriatica',
    title: 'Adriatica',
    kind: 'Top-down puzzle adventure',
    shelf: 'adventures',
    made: '2026-10-17',
    platforms: ['PC', 'iPad', 'iPhone'],
    blurb: "At midnight in Split’s ancient palace, Mira Novak follows her Nona’s old book and the city’s cats in search of thirteen hidden sphinx fragments.",
    howto: "Arrow keys or WASD to walk, Space to look and talk, J for Mira’s sketchbook. Tap and drag on a touch screen.",
    shots: ['previews/adriatica-play.jpg', 'previews/adriatica-title.jpg'],
    href: 'adriatica/',
    ground: '#0f263b',
    foil: '#d8b67b',
    emblem: '<path d="M14 58V32a18 18 0 0 1 36 0v26"/><path d="M22 58V32a10 10 0 0 1 20 0v26"/><path d="M29 9h6l-1 7h-4z" fill="currentColor"/><path d="M32 34l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill="currentColor" stroke="none"/>'
  },
  {
    key: 'adriatica2',
    title: 'Adriatica II',
    kind: 'Point-and-click adventure',
    shelf: 'adventures',
    made: '2026-10-17',
    platforms: ['iPad', 'PC'],
    blurb: "Floating off the Croatian coast, Mira hears one enormous held note rising from under the sea, and follows four voices from island to island.",
    howto: "Click or tap: pick a verb, then something in the painting. Best on an iPad held sideways.",
    shots: ['previews/adriatica2-play.jpg', 'previews/adriatica2-title.jpg'],
    href: 'adriatica2/',
    ground: '#1f4a55',
    foil: '#f7d094',
    emblem: '<path d="M32 8v34"/><path d="M35 11l15 27H35z"/><path d="M29 17L17 38h12z"/><path d="M12 44h40l-6 7H18z"/><path d="M6 58c4-3 8-3 12 0s8 3 12 0 8-3 12 0 8 3 12 0"/>'
  },
  {
    key: 'apprenticeship',
    title: 'The Long Apprenticeship',
    kind: 'Caravan survival strategy',
    shelf: 'adventures',
    made: '2026-10-17',
    platforms: ['PC', 'iPad', 'iPhone'],
    blurb: "Caravans are vanishing on the road to Halois. Lead yours and its bonded Beasts across six wildlands before the Hollowing dims the Lore.",
    howto: "Click or tap to choose. Three difficulties: Apprentice, Keeper and Grand Keeper.",
    shots: ['previews/apprenticeship-play.jpg', 'previews/apprenticeship-title.jpg'],
    href: 'apprenticeship/',
    ground: '#1a1915',
    foil: '#d4a24c',
    emblem: '<path d="M4 50l16-22 9 11 8-10 23 21z"/><path d="M31 50c-5 3 6 6-1 10"/><path d="M48 7v6M45 10h6"/>'
  },
  {
    key: 'pumpkinslash',
    title: 'Pumpkin Slash',
    kind: 'Swipe-to-slice arcade',
    shelf: 'action',
    made: '2026-10-18',
    platforms: ['iPhone', 'iPad', 'PC'],
    blurb: "Slice flying pumpkins, candy apples and eyeballs as the night darkens from harvest moon to total eclipse. Just never cut a cursed skull.",
    howto: "Swipe, or drag with the mouse, through the treats. Treat mode has no skulls; Max only gets faster.",
    shots: ['previews/pumpkinslash-play.jpg', 'previews/pumpkinslash-title.jpg'],
    href: 'pumpkinslash.html',
    ground: '#120a24',
    foil: '#ff9a3a',
    emblem: '<path d="M32 24c-15 0-25 8-25 18s10 16 25 16 25-6 25-16-10-18-25-18z"/><path d="M32 24c0-4 1-6 4-8"/><path d="M21 38l4-6 4 6zM35 38l4-6 4 6z" fill="currentColor" stroke="none"/><path d="M22 46q10 6 20 0"/><path d="M6 15Q30 -1 58 13"/><path d="M50 4l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="currentColor" stroke="none"/>'
  },
  {
    key: 'holycity',
    title: 'Holy City Hustle',
    kind: 'RC-style errand racer',
    shelf: 'action',
    made: '2026-11-02',
    platforms: ['iPad', 'PC', 'iPhone'],
    blurb: "Ballet at four, groceries in the back, and two drawbridges between you and Ashley Hall. Race a navy blue Volvo across Charleston before the bell, the tide, or the Commodore.",
    howto: "Arrow keys or WASD to drive, Space for a sweet tea boost, H to honk. On a touch screen, point the stick where you want to go.",
    shots: ['previews/holycity-play.jpg', 'previews/holycity-title.jpg'],
    href: 'holycity.html',
    ground: '#1f2f5a',
    foil: '#f6d77a',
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
    blurb: "Seventeen bunny cousins share one burrow in the forest, and every morning somebody wakes up wanting something. Haul a grill to the creek, round up the whole family, race the sundown, cruise Peachtree for ice, shop in Paris, make peace with the bobcat. Get a cousin what he wants and he earns his name. Every day ends with a cookout.",
    howto: "In the burrow, tap a cousin with a bubble to hear what he wants, then GO. You get three suns a day; each run spends one. The mailbox sends cousins on errands (they come back with whatever they think you asked for), the Escalade opens the map and the shops, and the grill ends the day. In a run: arrow keys or WASD and Space, or on an iPad a thumb on the left and the JUMP button (the EASY switch lets you just hold where you want to go). On an iPhone, turn it sideways.",
    note: "Sega-style covers of the Georgia Buns album. The original six days are in the scrapbook on the burrow wall, golden carrots and stickers and all.",
    shots: ['previews/georgiabuns-play.jpg', 'previews/georgiabuns-title.jpg'],
    href: 'georgiabuns.html',
    ground: '#2a2058',
    foil: '#f6c645',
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
    blurb: "A little house on Nine Lives Lane, right across from the Cat Bakery. Feed them, play with them, brush them and love them, because a bored cat will push your water glass off the table and a cat with itchy claws will find the sofa.",
    howto: "Tap a cat to pet, play, brush, treat or trim claws. Tap the bowls, the litter box and any mess to look after the house. Swipe or use the arrows to change rooms, and tap a cat with a yellow ! to stop mischief. Saves automatically.",
    note: "The cats are little felted models and every wall, rug and cushion is painted fresh each time the game loads. Through the living room window you can see the Cat Bakery across the lane.",
    shots: ['previews/lifewithcats-play.jpg', 'previews/lifewithcats-title.jpg'],
    href: 'lifewithcats/',
    ground: '#3b2f2a',
    foil: '#d4a737',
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
    blurb: "Six gummy bears and one grudge, fought across a whole house at one inch tall: under the couch, the movie theater floor, the windowsill, the birthday cake, inside the fridge and up top, where Gummoth rules the candy jar. It's brutal. Nobody gets hurt. The loser gets inflated, frozen into babies, rolled up, wrapped, stickered or sat on, and is completely fine. Fight the computer or a friend, or throw a party: up to four bears on the floor at once, last bear standing wins. Play together on one iPad, or with up to three friends on their own iPads anywhere.",
    howto: "Stick or arrow keys to move, then PUNCH, KICK, ★ for a special and BLOCK; RUSH when the rainbow bar fills, and ↓ + ★ at the end to NUB 'EM. For a party, pick VERSUS, then PARTY: two players share the iPad, players 3 and 4 use game controllers, and the computer fills any empty spots. To play friends far away, everyone presses ONLINE: one makes a room and reads out its four letters, the others type them in, and the room maker presses START.",
    note: "Nora's idea: \u201cMortal Kombat, but gummy bears.\u201d Every bear is moulded from soft see-through jelly each time the game loads.",
    shots: ['previews/nubbins-play.jpg', 'previews/nubbins-title.jpg'],
    href: 'nubbins/',
    ground: '#1a0820',
    foil: '#ffd34f',
    emblem: '<g fill="var(--ground)"><circle cx="22.5" cy="11" r="5"/><circle cx="41.5" cy="11" r="5"/><ellipse cx="17.5" cy="40" rx="4.6" ry="7.5" transform="rotate(20 17.5 40)"/><ellipse cx="47" cy="28.5" rx="4.6" ry="7.5" transform="rotate(-30 47 28.5)"/><ellipse cx="24.5" cy="56" rx="6.5" ry="4.8"/><ellipse cx="39.5" cy="56" rx="6.5" ry="4.8"/><ellipse cx="32" cy="42" rx="12.5" ry="13.5"/><ellipse cx="32" cy="20.5" rx="12" ry="10.5"/></g><ellipse cx="32" cy="25" rx="5" ry="3.6"/><ellipse cx="32" cy="23.2" rx="1.8" ry="1.3" fill="currentColor" stroke="none"/><circle cx="27" cy="18.5" r="1.5" fill="currentColor" stroke="none"/><circle cx="37" cy="18.5" r="1.5" fill="currentColor" stroke="none"/><path d="M53 14.5l2.5-4M56.5 19l4.5-1.5M51.5 12l-.5-4.5"/>'
  },
  {
    key: 'slaphappy',
    title: 'Slap Happy',
    kind: 'Family trivia game show',
    shelf: 'together',
    made: '2026-11-27',
    platforms: ['iPad', 'PC', 'iPhone'],
    players: '2-8 teams · phones are buzzers',
    blurb: "Lights up, buzzers live! The iPad becomes the game show and every team's phone becomes one giant glossy buzzer. Slap first, flood the stage with your color, and pick your answer before the clock runs out.",
    howto: "On the iPad, press Host the show. Each team scans the code (or types the four letters) on a phone and picks a name, a color and a buzzer sound. The host's voice reads each question while the buzzers stay locked. When your phone lights up, slap it: the fastest team picks A, B, C or D on its phone. Wrong? That answer is crossed out and the other teams can slap to steal it. No phones handy? Add teams on the iPad, slap their podiums and tap the answer on the board. Every screen and phone has an EN | HR switch for English or Croatian, so the big screen can be in English while a TV in Croatia and the phones there show Croatian. Family far away? On their TV or iPad, tap Watch on another screen and type the letters: they see the whole show live and buzz on their own phones.",
    note: "Ten buzzer sounds, from a cowbell to a duck. Every answer comes with a fun fact, and every fifth question pays double. Twelve topics, every question in English and Croatian.",
    shots: ['previews/slaphappy-play.jpg', 'previews/slaphappy-title.jpg'],
    href: 'slaphappy/',
    ground: '#0e3640',
    foil: '#ffb81c',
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
    blurb: "Hold the phone on your forehead while everyone else acts out the word on the screen. Nod down when you guess it, tip up to pass, and beat the clock. Eight decks, from Animals and Jobs to Fantasy & Fairy Tales, gold cards worth double, streaks, and a scorecard for every game.",
    howto: "Press Play, type everyone's names and pick how long each turn lasts. On your turn, pick a deck and put the phone on your forehead: the countdown starts by itself. Nod down for Got it, tip up to Pass. On an iPad or computer, someone else holds it and taps Got it or Pass. Family far away? Press Play online: one person makes a room, the others type its four letters, and whoever's guessing tilts their own phone while everyone else sees the word on theirs.",
    note: "Every card is something a 10-year-old can act out: no grown-up trivia, no famous people.",
    shots: ['previews/charades-play.jpg', 'previews/charades-title.jpg'],
    href: 'charades/',
    ground: '#2b1a6e',
    foil: '#ffc83d',
    emblem: '<rect x="12" y="20" width="40" height="25" rx="5"/><rect x="18" y="26" width="28" height="13" rx="2"/><path d="M24 32.5h16"/><path d="M57 34c4 4 4 10 0 14"/><path d="M52.5 45.5l4.5 3 3-4.5"/><path d="M7 30c-4-4-4-10 0-14"/><path d="M11.5 18.5L7 15.5l-3 4.5"/>'
  },
  {
    key: 'christmasdash',
    title: 'Christmas Dash',
    kind: '3D sleigh flight and sneaking adventure',
    shelf: 'action',
    made: '2026-12-05',
    beta: true,
    platforms: ['iPad', 'PC', 'iPhone'],
    players: '1-4 players · online',
    blurb: "It's Christmas Eve, a storm has scattered Santa's reindeer and the Christmas Star has gone dark. Fly the sleigh over snowy towns by night, slip down chimneys without waking anyone, find the lost reindeer and light the Star by morning. Or tap QUICK DASH for three minutes of presents down chimneys, race Mrs. Claus, the Yule Goat and Grandfather Frost, wrap toys in the workshop, and keep an eye on the rooftops: somebody shaggy is watching.",
    howto: "Put a thumb down anywhere on the sky (or hold the mouse) and slide it to steer; BOOST, ROLL and SLOW are on the buttons, DROP tosses a present, and EASY lets the sleigh fly itself. Fly through the gold ring over a house to land. Inside, it's the same thumb stick: slide a little to tiptoe, all the way to run, or tap something to go and use it. Play together: take turns on one iPad, or make a room online and read out its code. Works with a game controller too.",
    note: "From Nora's notebook: deliver the presents without waking anyone, traps set by the kids, and elves you earn with milk and cookies. Her own elf, Elfy, turns up when you least expect him.",
    shots: ['previews/christmasdash-play.jpg', 'previews/christmasdash-title.jpg'],
    href: 'christmasdash/',
    ground: '#141a4a',
    foil: '#f2c040',
    emblem: '<path d="M5 48h42a8 8 0 0 0 8-8"/><path d="M15 48v-4M39 48v-4"/><path d="M9 44V28a4 4 0 0 1 4-4h3v8h20l8 6v6z"/><rect x="21" y="16" width="12" height="10"/><path d="M27 16v10M21 21h12"/><path d="M27 16c-2-4-6-4-5-1M27 16c2-4 6-4 5-1"/><path d="M51 4l1.8 4.2 4.2 1.8-4.2 1.8L51 16l-1.8-4.2L45 10l4.2-1.8z" fill="currentColor" stroke="none"/>'
  }
];
