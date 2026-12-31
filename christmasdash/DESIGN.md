# Christmas Dash: design notes

Nora's game idea (her notebook, Dec 2026), shaped with Jacob on Dec 5 2026.
Nora's notes come first; the ChatGPT brief ("Santa's Christmas Eve") gave the
look: a first-person sleigh over a low-poly town at night (approved flight
reference "Bellhaven") and a three-quarter view inside the houses (approved
interior reference "Harbor View"). Neither ChatGPT name is used in the game.

## Nora's notes and how they're built

| Nora wrote | In the game |
|---|---|
| Santa delivers presents without the child waking up | The house stealth mode. A shared noise meter: at 50 the child stirs (light flickers under their door), at 85 they get up (3.4 s to hide), then sweep a flashlight. Seen = Christmas magic finishes the house with 1 star. No game over. |
| Side quests after a certain number of houses | Three per town, after 2, 4 and all 5 houses. The clock tower chimes and a NEW line appears on the paper list. |
| Obstacles such as pets or traps | Dogs (wake from noise or Santa walking close; a treat sends them back to bed), cats (meow when Santa passes, knock things off tables; petting makes them follow quietly). Traps set by the kids to catch Santa: bell string (tiptoe over it), flour (footprints, and a sneeze unless you tiptoe), box on a stick over a cookie (the real cookies are on a plate), motion camera (takes a photo shown on the results card), marbles, a tower of pots. |
| Elves after enough milk and cookies | Each cookie or milk counts. Elves join at 2, 6, 10 and 16. Each has one trick per house: Squeaky (squeaky toy: pets go play), Hush (silent footsteps), Fixit (packs away traps), Snooze (lullaby: noise to zero). With all four and a full candy meter: ELF RUSH. |
| Elfy, her Elf on the Shelf, appears at random and offers a boost | In flight he waves from a chimney or lamp ahead ("yoo-hoo!" from where he is); fly past and he hops on the dashboard with an offer (Jingle Jet, candy cane rain, candy magnet, reindeer snacks). In houses he's hidden on a mantel, shelf, fridge, clock or windowsill about 60% of the time (shh-boots, sand stopper, sleepy sparkle, elf eyes). He's his own design (green, striped scarf, freckles), not a copy of the store-bought elf. |
| Side quests (Jacob, Dec 5): present for a pet, decorate the town-square tree, super Christmassy things, candy cane dash, the Georgia Buns | Town 1: Candy Cane Dash, Decorate the town tree, Presents for the seals. Town 2: Candy Cane Dash, The bell run (12 floating bells play Jingle Bells), Presents for the sled dogs. Town 3: Candy Cane Dash, Presents for the barn animals, Presents for the Georgia Buns (their burrow, with Roof Bun on the roof). |

Names: Nora named the towns Candy Cane Corner (by the sea), Sugar Plum
Village (mountains) and Gingerbread City (country). She can rename anything
else; every name is in `js/names.js`.

## Physics, light, sound (Jacob's asks)

- **Physics.** cannon-es (`lib/cannon-es.min.js`) inside houses: every prop
  on a table, mantel or shelf is a rigid body; Santa and the pets are
  kinematic bodies that push them; bumping furniture shakes what's on top;
  tree ornaments wobble. Impact speed and material set both the sound and the
  noise added to the meter. Flight has its own simple physics: momentum,
  banking, rolls, bounce-along collisions, gifts on the dashboard on springs,
  the reindeer team leaning into turns.
- **Light.** Houses: moonlight comes only through the windows (an invisible
  ceiling casts the shadow), a flickering fire with shadows, colour-cycling
  tree lights, light under the child's door, the flashlight beam, the camera
  trap's flash. Towns: warm windows with pools of light on the snow, a
  lighthouse beam, aurora, a moon glitter path on the sea, the sleigh lamp on
  the team. Bloom and ACES tone mapping throughout.
- **Sound.** All synthesized (`js/audio.js`): HRTF 3D panning for everything
  in the world, a generated echo per place (big night air outside, wood rooms
  inside), wind and sleigh bells that follow speed, voices made from moving
  formants (ho ho ho, a sneeze, a child's gasp, barks, meows, Elfy). Music
  (`js/music.js`): pre-1900 carols arranged on the spot (Deck the Halls,
  Jingle Bells, Good King Wenceslas, Carol of the Bells for sneaking, We Wish
  You a Merry Christmas, Silent Night); a tension layer swells when a child
  stirs and the music ducks while they're up.

## The story (Dec 6 2026)

Jacob asked for a real game: a narrative arc, maps, depth and an ending.

- **Chapters** (`save.chapter`): 0 the North Pole after a storm (practice
  rings, then the star gate south); 1-3 one chapter per town, each with five
  houses and a lost reindeer to find before the star gate opens; 4 the storm
  over the North Pole (lanterns, the last reindeer, lighting the Christmas
  Star); 5 Christmas morning, fly anywhere. Story pages are read aloud if
  Settings says so. Saves from the first version get a one-page recap.
- **Depth.** Candy canes (from the sky, chimneys and houses) buy workshop
  upgrades (oats, bells, candy magnet, elf whistle, velvet boots); snow globes
  hidden in each town unlock sleigh paints; the team grows as reindeer come
  home.
- **Maps.** Town map (pause), world map between towns, a little round map
  while flying (`js/map.js`).
- **Three sleighs** (save slots): `christmasdash.save.v1` (the first
  version's key, carried over), `christmasdash.slot2.v1`,
  `christmasdash.slot3.v1`; device settings and which sleigh was last used in
  `christmasdash.meta.v1`.

## Quick games, races and the Hall of Fame (Dec 6 2026)

Jacob: keep the fire-off-and-play feeling. The title's big gold button is
**QUICK DASH**: one tap and the sleigh swoops into the town behind the title
for three minutes of night (presents down chimneys with combos and gold
chimneys, candy canes, houses on the list; the clock waits inside a house).
Arrows under it switch town. Quick games play on a throwaway save, never the
story sleighs (`js/run.js`).

- **Present Drop** (`js/drop.js`): presents are tossed forward in an arc; a
  ring on the snow shows where they'll land and turns green over a chimney;
  a gentle assist pulls a close throw in. In the story, chimneys pay candy
  canes and are remembered per town (`save.towns[i].chim`).
- **Races** (`js/race.js`, rivals in `js/rivals.js`): two laps through
  glowing rings against a rival from a Christmas story somewhere in the
  world, plus Jingle the elf on a toboggan. Mrs. Claus at the North Pole,
  the Yule Goat (with a tomte riding) at Candy Cane Corner, Grandfather
  Frost's troika at Sugar Plum Village, La Befana on her broom over
  Gingerbread City, and the secret Krampus Run. Rivals rubber-band (ease off
  ahead, push behind, much less in the last stretch). Speeds were set with a
  bot flying on Easy Flight with sensible BOOST: it wins every race by 2-5 s.
  Rings stay under 155 m (the sleigh can't climb past 175 m). In the story,
  race arches appear in towns already reached (first win: 25 candy canes).
- **Hall of Fame** (`js/scores.js`, key `christmasdash.scores.v1`): top ten
  per game with names; names used before come back as buttons.

## Christmas around the world (Dec 6 2026)

Visitors from Christmas stories turn up in the story towns (`js/world.js`),
each opening a page of the book *Christmas Around the World* (`BOOK` in
`js/names.js`, kept per device in `meta.book`; title button and pause menu,
pages read aloud): the tomte on the North Pole stable roof, St. Nicholas
boots on the doorsteps and licitar hearts round the square (Croatia) in
Candy Cane Corner, thirteen Yule Lads hiding on its roofs (Iceland; each 3
candy canes, all thirteen 30 more, kept in `save.world.lads`), St. Lucia's
candle parade in Sugar Plum Village, the seven-point piñata (once per
sleigh, 20 candy canes), the Christmas spider's web on the barn and parol
star lanterns in Gingerbread City, plus pages for each race rival and the
Christmas Star.

**Krampus** is glimpsed now and then on a rooftop ahead, in any game (more
often in the mountains), with a clank of iron bells. Fly close or look right
at him and he leaps away in soot (`meta.krampus` counts sightings). The third
time, a coal note: "SLEIGHS ARE SLOW. RACE ME. — K." That opens the Krampus
Run; beating him earns the Krampus Coal paint on every sleigh (`meta.coal`).
He's grumbly, never scary: no chains, no switches.

## Toy Wrap (Dec 6 2026)

A one-minute mini game in the elves' workshop (`js/wrap.js`, 2D canvas).
Toys ride a conveyor through the Wrap-o-Matic; each toy's tag shows the paper
its kid wished for (green trees, red stripes, blue snowflakes, gold stars: a
pattern on each so it reads without colour). Tap that paper while the toy is
under the machine. Five right in a row raises the bonus (up to x5), gold toys
count double, wrong paper just bounces off. Elfy sometimes rides the belt:
don't wrap him, let him by and he waves (+150). Keys 1-4 or A S D F;
controller A B X Y match the paper colours.

## Playing together (Dec 6 2026)

Jacob: multiplayer as Mrs. Claus.

- **Taking turns on one screen** (Games, "2 players", or Together): Player 1
  flies Santa's sleigh, then passes the iPad to Player 2 in Mrs. Claus's plum
  sleigh (plum sleeves on the reins); a card shows who won and both scores go
  in the Hall of Fame. Works for Toy Wrap, Present Drop and every race.
- **Online** (`js/online.js`, `js/net.js`): make a room, read out its four
  letters, up to three more join. Seats are roles: Santa (made the room),
  Mrs. Claus, Jingle, Tinsel, each with their own sleigh. Santa picks Present
  Drop together (two minutes, chimneys shared, one team score), a race (two
  laps, no computer racers) or Just fly (Easy Flight steers toward the nearest
  friend). Each sleigh sends where it is ten times a second; the others draw
  it smoothed. The relay is NUBBINS's (`worker/index.js`), in its own rooms:
  `SleighRoom`, path `/christmasdash-online/room2/CODE`, migration `v4`. No
  names are sent. The private Claude test link can't reach it; it works on
  noralindsey.com or locally (`npx wrangler dev --port 8770`).

## Jacob's three fixes (Dec 6 2026, evening)

- **Touch steering is a thumb stick that starts where the thumb lands.** The
  landing spot is the middle; sliding away from it steers, up to a full turn at
  the ring's edge (13% of the short side of the screen, 55-110 px, divided by
  the Steering setting). Slide past the ring and the middle follows the thumb,
  so turning back never needs a long slide. A thumb held still anywhere flies
  straight. The ring and a knob under the thumb show while steering.
- **Sound that doesn't drop out on iPhone and iPad.** Phones and tablets get
  equal-power panning (HRTF 3D panning on every bell, wave and fire was the
  heaviest load), a roomier buffer and an echo capped at 1.2 s. Sound changes
  made every frame (listener, wind, sea, moving spots) are spaced out to every
  40-80 ms, which cut them from about 1,400 to about 470 a second. Little
  sounds (bells, sparkles, hooves, crackles) are skipped when 56 are already
  playing. The music skips ahead after a hitch instead of piling every missed
  note into one moment, and starts afresh on a rebuilt sound. A watchdog
  resumes sound that iOS paused (calls, Siri, other apps) and rebuilds sound
  whose clock stopped or that was away over 30 s, at the next tap.
- **Full screen** from a corner button on the title and a button in every
  Paused menu. iPhone Safari has no full screen for web pages, so there the
  button explains Add to Home Screen (the page already says it can run as a
  home-screen app). Opened from the home screen, the button doesn't show.

## Phones upright or sideways, and walking with the stick (Dec 6 2026, late)

- **No turn-sideways card.** An iPhone plays held either way. Upright, the
  top row is EASY, the clock and pause; the list sits under EASY on the left,
  the meters and the little map under pause on the right, and messages go
  under them. The flight camera opens its view on a tall screen (the square
  root of how tall it is, capped at 112 degrees), so the sky ahead isn't a
  letterbox. The house camera shows up to 6.4 m of the room and follows Santa
  across it. House buttons: GIFTS bottom right, ELF RUSH above it, the four
  elves in a square between it and TIPTOE. Toy Wrap: bigger toys, the belt
  lower, nearer the paper buttons.
- **Small iPhones (Dec 7).** Jacob's screenshot: in Safari, with its bars and
  zoomed text, the game gets about 320 x 560 upright, and the HUD covered most
  of it. Now `--u` (from the screen's size) shrinks every corner panel into its
  corner, the round buttons and their gaps follow, the delivery list starts
  folded to its title line (tap to open), the house list is a row of pictures
  and the title's three big buttons sit side by side. Test at 320 x 560 and
  393 x 660 upright, 590 x 264 and 750 x 330 sideways, not only 390 x 844.
  The phone sections of the stylesheet sit at its very end, after every
  general rule, so they win; a phone rule written above a general one with
  the same selector silently loses (that is what kept the title too wide).
- **Small sideways phones** (Safari's bars and the notch leave about
  750 x 340): the title, cards, menus and settings are smaller, the round
  buttons shrink with the screen's height (`--bs` from 0.6 up), and messages
  go in the gap between the list and the little map.
- **Walking in houses is the flying stick.** Put a thumb down anywhere and
  slide: up to half the ring is a tiptoe, up to nine tenths a walk, the rim a
  run (the ring is 12% of the short side, 50-100 px). The middle follows the
  thumb past the rim. Up the screen is away from the camera. The Tiptoe button
  still keeps Santa at a tiptoe. Quick taps still pick something to walk over
  to and use, or a spot on the floor.
- **A more natural walk** (`animSanta()` in models.js). Walking: arms hang
  just clear of the belly and swing a little forward of it, the shoulders turn
  with the arms, the body rocks from foot to foot and the head keeps facing
  where he's going. Tiptoe: a hunched creep with the mittens tucked in front of
  the belly and the head turning to look around (it used to be both arms held
  straight out, which read as sleepwalking). The arms are one piece with no
  elbow, so poses that need a bent arm (a finger to the lips) look like an arm
  sticking out: avoid them.

## Files

`js/main.js` modes and saving · `js/flight.js` sleigh, landing, takeoff, Elfy
in the sky · `js/town.js` town builder (terrain, houses, landmarks, canes) ·
`js/towns.js` the three towns · `js/quests.js` side quests · `js/house.js`
house engine (rooms, physics, Santa, child, pets, traps, elves, scoring) ·
`js/houses.js` the 16 house layouts · `js/furniture.js` furniture ·
`js/models.js` characters and objects · `js/gfx.js` renderer, sky, snow,
particles · `js/ui.js` HUD and cards · `js/input.js` touch/keys ·
`js/audio.js` / `js/music.js` sound · `js/map.js` maps · `js/sleigh.js`
the sleigh and the dashboard · `js/run.js` quick games · `js/drop.js`
chimneys · `js/race.js` races · `js/rivals.js` rival racers and friends'
sleighs · `js/world.js` visitors and Krampus · `js/scores.js` Hall of Fame ·
`js/wrap.js` Toy Wrap · `js/sled.js` the Sled Run (and the ride itself) ·
`js/midnight.js` Mrs. Claus's Midnight Run · `js/glide.js` flying her quilt at the end · `js/online.js` / `js/net.js` playing together.

Keys: `christmasdash.save.v1`, `.slot2.v1`, `.slot3.v1` (sleighs),
`christmasdash.meta.v1` (settings, last sleigh, `quick` town, `book`,
`krampus`, `coal`, `sled`, `midnight`), `christmasdash.scores.v1` (Hall of Fame). Test hooks: `window.CD` (the game);
`CD.speed` runs several steps per frame; `CD.enterHouse(CD.flight.town.houses[i])`
jumps into a house; `CD.flight.pick(i)` picks a list item; `CD.noRender`
skips most frames; `CD.playGame('race-pole')`, `CD.quickDash(0)`, `CD.world`
(visitors; `CD.world.krT = 0` brings Krampus), `CD.net` (online).

## A smaller sleigh, and the PC flicker (Dec 7 2026)

- Jacob: the sleigh took up too much of the screen. The dashboard is now 0.75
  of its old size and lower (`makeDash()` at (0, -1.16, -1.75) under the
  camera), and Santa's eye sits up 0.35 and back 1.2 from the rig
  (`this.seat`), so the reindeer shrink a little too and more town shows.
- Black blocks flickering on the title on a PC: a NaN pixel spread by the
  bloom blur (a planted NaN patch blacks out the whole picture). The likely
  source was the sea's fresnel, `pow(1 - max(dot(N, V), 0), 3)`, where the
  dot can be a hair over 1 and the PC card's `pow()` of a negative number is
  NaN. Fixed at the source (clamped), in the beams too, and the bloom's
  bright pass now drops NaN and infinite pixels, so no future slip can do it.
  Rule: clamp every shader `pow()` base to 0 or more.
- The moon's shadow camera now follows the sleigh in whole shadow-map texels
  (`followMoon()`), so shadow edges don't crawl as the sleigh flies.

## Chimney holes, houses without chimneys, and smoother keys (Dec 8 2026)

Jacob: "Chimneys need a hole. Also, about half of the houses shouldn't have
chimneys; Santa has to enter a different way. Maybe his entry should be a bit
more magical? Also, while flying, and using keyboard especially, the sleigh
motion should be a bit smoother."

- **Holes.** `chimneyTop()` in `js/town.js` builds the top of every chimney as
  a rim of four bricks round a dark inside, with snow on the rim. The burrow's
  pipe and the workshop chimneys use it too.
- **Which houses have none.** Delivery houses with `magic: true` in
  `js/towns.js`: c2, c4, m2, m4, m5, k1, k3 (7 of 15). Ordinary houses: about
  4 in 10, picked by `hash01(def.seed * 131 + id * 977) < 0.4` so that the
  town's seeded `R()` calls stay in the same order and every town keeps its
  layout. A house with no chimney gets no rooftop perch or chimney smoke.
- **Present Drop saves.** `town.chimIds[k]` is each remaining chimney's old
  index among the ordinary houses; `save.towns[i].chim` stores those ids, so
  old saves still light the right chimneys, and ids of chimneys that are gone
  are ignored.
- **Getting in by magic (flight.js).** `keyIn()`: Santa holds up the glowing
  magic key (`makeMagicKey()` in models.js), spins into a gold comet (an
  additive glow sprite with a bright core and a sparkle trail) that arcs from
  the roof down to the front door (`h.door`), the door flashes, and the screen
  fades through gold (`#fade.magic`). The watching camera stands further out
  in front and lower for these houses so the roof and the door both show.
  `keyOut()` is the reverse after the house: the door flashes, the comet flies
  up to the sleigh and Santa pops out of it in his seat, waving.
- **Three ways in (Jacob, later: "maybe a window, maybe a door, maybe
  reindeer magic").** Each chimney-less delivery house names its way in
  `js/towns.js` (`magic: 'door' | 'window' | 'deer'`; c2 and m5 door, m2 and
  k1 window, c4, m4 and k3 reindeer magic), read by `wayIn(h)`; `WAY_FADE`
  picks the fade (gold `magic`, silver-blue `moon`, green `aurora`).
  - Window (`windowIn()`/`windowOut()`): a cloud of sparkles gathers under
    his boots and floats him, swaying like a snowflake, down to the upstairs
    front window (`h.win` from `buildHouse()`), which glows and takes him in.
    Inside, `FURN.windowNook()`: a wide window, a deep sill holding the
    candles and snow globe (`mantel`), a cushioned window seat holding the
    carrots (`hearth`); he grows on the sill and hops down (`spots.sill`),
    and leaves by hopping back up and twinkling away (`leaveByWindow()`).
  - Reindeer magic (`deerIn()`/`deerOut()`): the team glows green (`dglow`
    sprites), tosses their heads faster, and streams of sparkles arc from
    them to Santa (`deerStream()`), whirl round him (`whirl()`) and lift
    him; he twinkles down to a star that drops through the roof. Inside,
    `FURN.parlorPiano()`: an upright piano with candles on top (`mantel`), a
    bench, a round table with the carrots (`hearth`), and a picture of the
    team flying past the moon; he's set down in a green and gold whirl and
    leaves the same way, rising and spinning (`leaveByDeer()`). (There was
    already an unused `FURN.piano`, so the new one has its own name.)
- **Down a chimney (flight.js).** `chimneyIn()`: the hop, then a twinkle and a
  nod ("laying his finger aside of his nose"), then a spin down the chimney in
  a swirl of gold sparkles with a flash at the hole.
- **Inside.** `H.magicDoor` swaps the living room's fireplace for
  `FURN.frontDoor()` (a door with a lit glass panel, wreath, garland,
  stockings on hooks, a little table that holds the candles and snow globe as
  the `mantel`, a boot bench that holds the carrots as the `hearth`). Santa
  grows out of a burst of sparkles at the door, the fire light becomes a
  steady warm door lamp (`spots.lamp`), and the way out is "Out by magic"
  (key icon, act button MAGIC, `leaveByMagic()`).
- **Smoother keys.** Keys and the d-pad are all or nothing, so `fly()` eases
  the turn in (`damp` 3.6) and out (6) through `sxS`, and the climb through
  `syS`; a thumb or a controller stick gets a light smoothing (14). Easy
  Flight's autopilot is not smoothed, so race times are unchanged.

## Saved games, flashlights and human voices (Dec 17 2026)

- **Saved games.** Jacob found "sleighs" confusing for the save slots. Every screen now says saved games: the title button "💾 Saved games", the card "Saved games" with Game 1-3 (Empty for a free one), "Erase Game 2?", and in Settings "Erase this game". The save keys are unchanged. On upright phones the name gets the whole width and Play/Erase sit underneath.
- **Flashlights.** The children's beam used to start at their eye height, so it looked like light from their mouths. The flashlight now lies along the right arm with its lens past the fist (`lens`, `lensGlow` in `makeKid()`); the spotlight and the visible beam start at the lens (`beamFrom()` in house.js, the bun's pebble phone in the burrow), the search pose holds the arm level with the beam's dip, the lens glows while it's on, and once a child sees Santa the beam turns to him and stays.
- **Voices.** Santa's ho-ho-ho, his shh and the children's sounds were oscillators through filters and sounded synthetic. `js/voice.js` is a small formant synthesizer in the style of Dennis Klatt's: KLGLOTT88 throat pulses with jitter, shimmer and drifting pitch, breath noise that puffs with each pulse, a cascade of five resonances plus a nose branch (pole and zero) for m, and a band-passed hiss for sh. A sound is a `Score` of keyframed settings (pitch, voice, breath, resonances...) rendered once into samples. Santa: "HO ho HOOO" (sometimes "ho HOOO"), each with a breathy h and a firm voice onset, pitch hopping up and falling, rounding toward "oo", the last running out of air into a low, gravelly creak. Children (formants of a 6-9 year old, each take a slightly different size): a stirring "mm-hmm?" through the nose, a yawn (long breath in, the voice catching high and sliding down, lips closing to "mm"), and a caught gasp (a sharp breath in, a delighted "Oh!" or "Whoa!", a giggle). audio.js keeps a few takes of each (`say()`, made a few at a time after the first tap by `warmVoices()`), loudness matched to the old sounds. About 10 ms to make a take on a PC.

## The secret Sled Run (Dec 22 2026)

Jacob wanted a hidden level with a crazy adventure for Christmas Eve: a sled
run at the North Pole. It is its own little game in `js/sled.js`.

- **Finding it.** A small wooden sled pokes out of a snowdrift in the title's
  bottom-left corner (`.secretsled`, drawn as an inline SVG in ui.js). The
  first two taps wobble it and jingle; the third sends it skidding off and
  starts the run (`findSled()`, which sets `meta.sled`, so it stays in Games).
  Before that its Games entry is locked with a hint.
- **The track.** A centre line made by turtle steps from `SEGS` (length,
  turn, drop per metre, kind), sampled every metre and smoothed. The sled
  sits at `s` metres along it and angle `a` round the trough (0 at the
  bottom, + to the right); `Track.pt()` and `normal()` turn those into world
  space. Forest, workshop and chase are open troughs with candy-striped or
  wooden rims; the cave (`tube`) is a full circle, so the sled can go right
  round. `KICKERS` lift the track and launch the sled at their lips (the
  first is the frozen creek, with no floor, and always clears it); a hop just
  before a lip still gets the whole launch.
- **Steering.** The stick sets how fast the sled slides round the trough (9
  m/s open, 12 in the tube) and the sled follows quickly; gravity and the
  bends add a gentle drift, so it rides up the outside of turns. Forward
  tucks for speed, back brakes; a tap, Space or A hops. The first version
  used forces and felt like steering a bathtub: the walls were out of reach.
- **Stretches.** Forest (lit trees, logs to hop, snowmen to smash), the ice
  cave (candy canes spiral round the tube, crystals to smash, icicles at the
  top to dodge), the toy workshop (present piles to smash, giant toy
  soldiers, a wall of presents at the front door), the chase down the
  mountain (rocks, trees, candy-cane boost pads, kickers) with the snowball:
  it rolls off the workshop roof, grows, keeps its own pace, and if it
  catches the sled it gulps it and spits it out ahead with a boost. Landing
  zones after kickers are kept clear of things to crash into.
- **Points.** Candy canes 10, presents 100, golden bells 250, each letter of
  J O L L Y 500 (all five 2,500 more), smashes, barrel rolls 500, big air,
  1,000 for a ride with no tumbles. A tumble slows the sled and spins Santa
  into the snow; it never ends the run. A test bot proved every letter can
  be reached (`CD.run.plan`).
- **The end.** Off the ice cliff in slow motion, eight reindeer swoop in from
  the side, golden reins hook on, and they fly out over the North Pole
  village; rockets go up, and the snowball sails off the cliff and lands in
  the square as a giant snowman. Then the score card.
- **Look and sound.** A fixed light set (hemisphere, a moon that casts the
  sled's shadow, the sled's lantern, a fill light for the cave) whose
  colours and fog change by stretch; candy-cane lamp posts, light arches,
  lantern posts, lit trees, the aurora. Runner sounds change with the
  surface (snow hiss, ice sing, wooden rumble, `Runners`), the snowball
  rumbles closer (`Rumble`), the music speeds up with the sled and goes up a
  key for the chase, and the finale plays the wish song with fireworks.
- **Players.** Its own Hall of Fame board; two players take turns (Player 2
  is Mrs. Claus with plum runners). It runs on no save at all, so the story's
  saved games are never touched.

### Faster, easier to find, smoother on iPhone (Dec 23 2026)

Jacob played it and loved it, with three notes.

- **Hard to find.** The sled was mostly hidden behind its snowdrift. Now it
  sits on top of the drift, bigger, with presents on board and a golden glow;
  every five seconds it hops and two little stars twinkle, and the first two
  taps say "Tap again!" and "Once more!". On an upright phone the bottom
  corner is full of buttons, so it sits in the snowy picture just above QUICK
  DASH instead.
- **Brakes on.** It cruised at 23 m/s in the forest and 15 in the workshop.
  Now the slope pulls harder, drag and friction are lower, and the sled
  always pushes on to a cruising speed for each kind of track (42 forest, 46
  cave, 38 workshop, 50 mountain; tucking reaches about 64). Jumps fall
  faster (13 m/s² in the air) and take off at no more than 10.5 m/s, but
  still carry 40-110 m, so the mountain's rocks and trees were moved out of
  the landing zones and the candy-cane arcs redrawn for the new speeds. The
  camera used to be smoothed in world space, which left it further behind
  the faster the sled went; now its smoothing is an offset from the sled.
  The view widens up to 14 degrees with speed, wind streaks rush past from
  about 30 m/s, and the camera rises with the sled on big jumps.
- **Low-res and laggy.** The renderer lowered the resolution whenever frames
  were slow (as low as 0.75 of a screen point), but the time was going on
  draw calls: every stretch of track, all 700 trees in one list and every
  candy cane were drawn every frame, about 270 draws and 420k triangles. Now
  trees come in 120 m batches, anything whose ball lies past where the fog
  is 98% thick isn't drawn, and only the items 30 m behind to 320 m ahead go
  in their instance lists: about 75 draws and 60-140k triangles. Phones keep
  at least one pixel per screen point, and a resolution drop that doesn't
  make frames faster is undone.

## Mrs. Claus's Midnight Run (Dec 31 2026)

Jacob, New Year's Eve: "an even faster and longer sled run, but it's Mrs Claus." An Easter egg for
the new year, on its own mountain.

**The story.** Santa's asleep (you can hear him snoring in the garage at the top). Mrs. Claus has strapped two
firework rockets to her sled, pulled down her goggles and has till midnight to get to the village.

**Finding it.** A firework rocket stuck in the snow on the title, in the other corner from the sled: tap to light the
fuse, tap again, once more and it's away. It stands there December 30 to January 6 by the device's own calendar
(`?rocket` in the address puts it there on any day). The rest of the year, spelling JOLLY on Santa's Sled Run opens it.
After that it stays in Games. `meta.midnight` remembers.

**The way down** (4,624 m against Santa's 2,196; about 62 m/s on average against 41, 106 at the very most):

| Metres | Place | What happens |
|---|---|---|
| 0-740 | The silver forest | sweeps between trees with gold stars, a jump, then off the edge of the gorge |
| 740-1880 | The northern lights | a see-through road of light, two loop-the-loops, grumpy little clouds |
| 1940-2700 | The cider caves | a tube, a whole turn of a spiral, bubbles to pop, corks to dodge, out through the bottle's neck with the cork |
| 2880-3360 | The great clock | three swinging pendulums, brass rollers to hop, heaps of gears to smash, out through the face |
| 3360-4624 | Firework Mountain | the New Year's ball rolling after her, three big jumps, crates and racks of rockets, the ramp |

**The end.** The quilt opens, the ball sails over her and lands on the village clock, twelve strokes, Auld Lang Syne,
and the year bursts open one number at a time. The numbers to catch on the way are the new year's too, so the run is
right every year without anyone touching it (`newYear()`: from July on it means the next year).

**What we learned laying it out.** Trails of stars copied from Santa's run asked for a full crossing of the track in
half a second at her speed. They're long sweeps now (`wave()`, 220 to 340 m from side to side and back), and whatever could
knock her over stands on the far side of each crest, never on the outside of a bend, and never within 185 m of a
jump's edge. A test rider who's late and shaky tumbles about as often per minute as on Santa's run; one who follows the stars
doesn't tumble at all.

**One engine, two mountains.** `sled.js` holds the ride; a mountain is a course object (`SANTA`, `MIDNIGHT`) and a run is
a `SledRun` with some methods of its own. Only one mountain is kept in memory. Santa's track and everything on it came through
unchanged (checked piece by piece), except the valley floor: it used to be a shallow bowl that buried the cottages.

### Flying the quilt (Dec 31 2026, later)

Jacob: "Ability to fly the glider around at the end?" The year goes up in lights, "Happy New Year!", and then the quilt
is yours for as long as you like (`js/glide.js`).

- **Flying.** The same relative thumb stick as everywhere else: left and right turn, up climbs, down dives. A tap is a
  puff of the rockets (about 8 m up). Let go and she sinks 1.5 m a second, so the run always ends by itself. At the edge
  of the valley the wind turns her round.
- **Things to do.** Twelve lucky lanterns, one for each month: they count up January, February..., and each goes up as a
  firework. The numbers burst apart when she flies through and spring back; through the middle of the nought is the clever
  one. Roofs bounce, the clock goes BONG, the tree sheds its snow. All of it can only be scored once (about 2,700 at the
  very most), so the Hall of Fame still goes to whoever rode best.
- **Coming down.** Touch the snow anywhere, or press LAND and she flies herself to the gold star in the square, where the
  crew are waiting with sparklers. The camera swings round to the front: the only time in the run you see their faces.
  A tap takes off again; DONE (or a few seconds) brings up the score. Finish in the Paused menu keeps the score too.
- **Nobody had ever looked back.** The mountains round the village used to be sunk in the valley floor to their snow
  line; they stand on it now, in a ring, open where the run comes down. The houses got doors, chimneys that smoke and fir trees.

