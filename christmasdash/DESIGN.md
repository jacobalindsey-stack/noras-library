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

## Files

`js/main.js` modes and saving · `js/flight.js` sleigh, landing, takeoff, Elfy
in the sky · `js/town.js` town builder (terrain, houses, landmarks, canes) ·
`js/towns.js` the three towns · `js/quests.js` side quests · `js/house.js`
house engine (rooms, physics, Santa, child, pets, traps, elves, scoring) ·
`js/houses.js` the 16 house layouts · `js/furniture.js` furniture ·
`js/models.js` characters and objects · `js/gfx.js` renderer, sky, snow,
particles · `js/ui.js` HUD and cards · `js/input.js` touch/keys ·
`js/audio.js` / `js/music.js` sound.

Save key `christmasdash.save.v1`. Test hooks: `window.CD` (the game);
`CD.speed` runs several steps per frame; `CD.enterHouse(CD.flight.town.houses[i])`
jumps into a house; `CD.flight.pick(i)` picks a list item.
