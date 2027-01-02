# Space Race: design notes (kept off the site)

Jacob's brief (Jan 1 2027): a racing game in space, planet to planet, part space
flight, part driving. Arcade, and rooms to race friends. Three racers is the
standard race. Eight planets in all; the first trip, Mercury to Venus, is built
in full as the test before the rest.

## The look
- Solid, painted, lit things drawn in glowing lines, slightly pixelated. (First
  version was lines on black; Jacob, Jan 2 2027: too black, objects need colour,
  light and detail to stand off from space.) The picture is drawn 680 rows tall
  (520 on phones) and scaled up (`gfx.js`).
- **The cars are the balance to keep** (Jacob, same day, after an all-solid
  version overshot): halfway between a solid render and a glowing vector drawing.
  Their paint is turned down (`neon` in `MAT.carFill`) and the lit lines lead
  (`MAT.carLine`, `contour()` and the pillar lines in `cabin()` in `cars.js`).
  Fine lines fade with distance (`fine`), or a small car burns to a white blur.
- Light: a sun, a cool fill, an ambient and a haze (`U.uKeyC`, `uFillC`, `uAmbC`,
  `uHaze`), set for each stretch of road by `World.mood()` and for the workshop in
  `hangar.js`. Space is a dim coloured nebula (`sky()` in `shapes.js`), never
  flat black, and always darker than the things in it.
- Painting a facet (`Poly`): `k` is paint strength (0.05 dark metal, 0.2 plain,
  0.5 bright, 0.7 and up a lamp), `g` gloss, `e` how much it glows by itself,
  `cf` a colour per corner, `sm: true` shaded round with only an outline,
  `sm: 'facet'` crisp facets with only an outline.
- Outlines are heavier than inner lines. The line shader knows both facets of an
  edge, so the silhouette is found on the graphics chip as things turn.
- Cars are white, readouts are orange, purple is only rocks (and Zoozve).
  A trip's other colours come from its planets (`pal` in `course.js`).
- Each car has its own cockpit trim (`CABIN` in `cars.js`): cream and walnut,
  Saab blue, tan and wood. The mirror works, and the alien on the dash wobbles.
- No pictures or models: everything is built from `Poly` shapes, lettering too
  (`font.js`). Things on the road, planets and sky are in `shapes.js`; they are
  built once and kept (`shape()`, `planet()`, `sun()`, `sky()`).
- **Mind the iPad's memory:** about 60 MB of shapes now. `put()` packs corners
  small and lets go of them once drawn. A view is 40-110 draws and up to 270
  thousand triangles; asteroids far off use their plain versions (`ast0_`).

## What stands out
Jacob (Jan 2 2027, third round): too much clutter; targets and rocks must stand out.
Brightness and colour now mean something, so keep to this:
- **Purple** glows: rocks. **Orange** glows: boosts (pads, rings, express lanes).
  **White**: cars. **Gold**: the sight. **Red**: about to hit you, and nothing else
  (the missile lock is the one exception).
- **Scenery is quiet.** Every piece of road, sign and hoop goes through `quiet()` in
  `gfx.js`: pulled towards one colour for the stretch (`uTone`) and turned down
  (`uQuiet`, set in `World.mood()`). `piece(..., look)` picks how quiet: `scene`, `half`
  (mouths and signs), `cage` (lanes) or `''` (bright: lane mouths, launch, finish).
  Rocks and traffic use `calm`. The sun and planets step back where there's dodging.
- **Scenery has a ceiling.** `quiet()` squashes anything over about 0.42 of its level, so
  lamps, hoops and the sun can't glow however they were painted (Jacob, fourth round: still
  too luminous). Sun flares are ember red because they're a hazard; orange is for boosts.
- `heat()` in `show.js` works out what's on the path you're steering, up to 2.9 seconds
  out, and turns it red. In a highway `warnRoad()` puts three red chevrons ahead,
  pointing the quickest way past, because you can't see round a bend.
- **Rivals always have a marker** (`markers()` in `hud.js`): a chip in their colour with the
  gap in seconds. In view it floats over the car with a line down to it; out of view it sits
  at the edge with an arrow; behind you it runs along the bottom on the side they're on, and
  turns solid when they're close. It keeps clear of the buttons and never overlaps another.
- Changes of place jump the big number at the
  top left, and messages sit at the top. Nothing goes over the road.
- Lettering is Chakra Petch (Jacob asked for cooler fonts), slanted for anything short.
  The title is `font.js` and he likes it: leave it alone.

## The night panel (a secret)
Jacob asked for a Saab-style night button as an Easter egg. In the driver's seat of the Turbo
there's a small NIGHT PANEL button by the warning lights (tap it, or press N). Every light in
the cabin goes out but the speedometer, the readouts on the glass and the scenery fade, and the
other dials wake only when they have something to say (`nt`, `wB`, `wS` in `cars.js`). It stays
how you left it (`opts.night`). Only the Turbo has it, and nothing in the game mentions it.

## Pace
Jacob: no time to react. Measured, most things could be seen for only about a second
before you reached them. `vk` in `track.js` sets the pace of each kind of road: open space
0.72, highways 1.1, warp 1.42. Boosts are gentler in space too, driving onto a highway
gives a surge, and the nose turns further in space so slower doesn't mean clumsier. Easy
is slower for everyone, Hard faster (`PACE` in `race.js`). A trip is about 115
seconds on Normal at first, about 122 since the fourth round (`PACE` is now 0.86, 0.94, 1).
Best times carry `pace: 3`; older ones are ignored, so raise it whenever the pace changes.

**Going into a highway** (Jacob: too hard to enter, coming up too fast). `track.js` makes
the first `FUN` (220) metres of every highway a funnel, `MOUTH` (36) across at the start; you
still fly there, and the wheels go down part of the way in. Everyone slows to `EASE` from 300
metres out, and the surge waits until you're through. `Layer.done()` clears the last 260
metres of obstacles and lays rocks down the middle. Put nothing on the walls in the first 200
metres. Coming in wide or high slides you onto the road, never a jolt.

## How a race works
- Every car is at (s, x, y) on the course's centre line. In open space you fly.
  In a highway the wall pulls you in and you drive all the way round it.
  `track.js` blends one into the other (F.T).
- **You choose the line** (Jacob, Jan 2 2027: it felt on rails). The stick turns
  the nose and the car goes where the nose points. Open space is wide (`R` 72 in
  `track.js`), the inside of a bend is shorter, and pulling up in a highway lifts
  you off the wall to cross to the other side. Side lanes (`lanes` in `course.js`,
  `cage()` in `race.js`): orange express lanes are quick, purple rock lanes pay.
  `put()` keeps solid things out of lanes.
- **Boost is one tap, one burst** (`burn()`): three charges, never a hold. The meter is a
  ring in three parts round the button (in the row at the bottom on a computer). A part
  blinks as it fills, and the whole button flashes when all three are ready.
- **Blasters** (`aim()`, `fire()`): hold for about ten shots a second. The sight
  grabs what is near where you point and bolts bend a little towards it. A dozen
  hits rattle a rival: it costs them a wobble, never damage.
- **Missiles** (`seek()`): keep a rival in front until the ring turns red. Tapped
  early, it waits for the lock; tapped twice, it goes straight.
- Blasters get through nearly everything. Only the giant rocks, haulers and
  solid gate panes have to be dodged, and there is always a way past.
- Contact never damages; it shoves and slows a little. Every knock shakes the
  picture and the controller (`thud()`).
- Rivals ease off when ahead and push when behind (`c.band` in `ai.js`). On Easy
  someone who never boosts should win about half the time; on Normal and Hard
  good driving is decided by tenths.
- Points are place, rocks (10 each), things blasted and fancy driving. They are
  the money in the workshop.

## The music
`synth.js` makes every instrument (off to one side in `synth-worker.js`, about 9 MB),
`songs.js` is the written music, `music.js` plays it. The race is one piece at 150
beats a minute in scenes, one per stretch of road (`ROAD` in `songs.js`), and it
changes on the bar line with a roll into it. The countdown is timed so GO lands on a
beat. Speed, boosting and place (`setHeat()`) open up the sound and bring players in.
A new planet wants its own scenes and `ROAD` entries. A scene whose chords, tune or
patterns are the wrong length throws an error as the song loads.
Check `SR.musicInfo()`.

## The cars
Minnow (Mini Cooper), Turbo (Saab 900), Moose (Volvo XC70). Six parts with three
upgrades each, all visible on the car. Wear: tire, oil, dents, glass, plugs; fix
by hand for free or pay the robot.

## Zoozve
Six letters float along Mercury to Venus. All six open a side trip to Zoozve,
Venus's real quasi-moon, for rocks. Each later planet should hide a side trip too.

## Adding the next planet
A new entry in `COURSES` (`course.js`): zones, `lay()` for what's on the road,
palette; the stage in `names.js`; the planet in `world.js`; the map card in
`map()` in `main.js`.

## Testing
`?race=mercury&seed=5` starts a race, `&auto` drives itself. `window.SR`: `SR.race`,
`SR.race.auto`, `SR.speed`, `SR.noRender`, `SR.save`, `SR.room`. `Race` also runs in
plain node (give it a stub `document`), which is how the balance was measured.

## Putting it on the front page
Jacob took it off on Jan 2 2027 until it is fully ready; it stays live at
noralindsey.com/spacerace/ for testing. When he says go: put this entry back at the
end of the list in `games.js` with that day's date in `made` (drop `updated`), and
take the `robots` line out of `index.html`. Its two pictures are in `previews/`
(from before the third round: take new ones).

```js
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
```
