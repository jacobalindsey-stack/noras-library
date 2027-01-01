# Space Race: design notes (kept off the site)

Jacob's brief (Jan 1 2027): a racing game in space, planet to planet, part space
flight, part driving. Arcade, and rooms to race friends. Three racers is the
standard race. Eight planets in all; the first trip, Mercury to Venus, is built
in full as the test before the rest.

## The look
- Glowing vector lines on black (AutoCAD, Asteroids, Tron), slightly pixelated.
  The picture is drawn 600 rows tall (470 on phones) and scaled up (`gfx.js`).
- Outlines are heavier than inner lines. The line shader knows both facets of an
  edge, so the silhouette is found on the graphics chip as things turn.
- Solids are filled with a dim version of their line colour (`fillK`).
- Cars are white, readouts are orange, purple is only rocks (and Zoozve).
  A trip's other colours come from its planets (`pal` in `course.js`).
- No pictures or models: everything is built from `Poly` shapes, lettering too
  (`font.js`).

## How a race works
- Every car is at (s, x, y) on the course's centre line. In open space you fly.
  In a highway the wall pulls you in and you drive all the way round it.
  `track.js` blends one into the other (F.T).
- Blasters get through nearly everything. Only the giant rocks, haulers and
  solid gate panes have to be dodged, and there is always a way past.
- Contact never damages; it shoves and slows a little. Every knock shakes the
  picture and the controller (`thud()`).
- Rivals ease off when ahead and push when behind (`c.band` in `ai.js`). On Easy
  someone who never boosts should win about half the time; on Normal and Hard
  good driving is decided by tenths.
- Points are place, rocks (10 each), things blasted and fancy driving. They are
  the money in the workshop.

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
