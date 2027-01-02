# Context for Claude: Nora's Library (noralindsey.com)

Read this first in any new chat about the site or its games. README.md has
the player-facing details of each game. This file covers how the work gets
done.

## Who and what

- **Nora** is Jacob's daughter. She dreams up the games, and some of the art
  comes from her own drawings (Wick in Blackthorn Manor II is one of them).
  Jacob (jacob.a.lindsey@gmail.com) runs the site and talks to Claude.
- **noralindsey.com** is a storybook library: a vaulted hall at night, then a
  wooden bookcase where every game is a book, cover to the reader (redesigned
  Dec 22 2026 with Jacob, draft by draft; README "The front page" has it all).
  Each game opens in a new tab.
- **Who plays it:** the games are played mostly on an **iPad**, and also on
  iPhone and PC. Every change gets checked on iPad landscape/portrait,
  phone and desktop.
- **How Jacob likes to work:** plain language, no jargon. He wants finished,
  tested work rather than questions about how to do it. He says "go" when a
  plan is fine.

## The repos

| Repo | What it is | Branch |
|---|---|---|
| `jacobalindsey-stack/noras-library` | The website itself. Static files, no build step, plus a tiny worker (`worker/index.js`) that serves them and runs the NUBBINS online relay, the charades rooms and the Slap Happy relay. | `main` (every push deploys live) |
| `jacobalindsey-stack/reimagined-chainsaw` | Source for Blackthorn Manor, Blackthorn Manor II and Blackthorn Manor III | BM1: `claude/haunted-witch-game-prompt-9t1z47` · BM2: `claude/affectionate-ramanujan-3ld4ce` · BM3: `claude/blackthorn3-v2` (folder `blackthorn3/`; version 1 is `claude/blackthorn3-thirteenth-hour`) |

**Hosting:** Cloudflare Workers with static assets, connected to
`noras-library`. Every push to `main` goes live in about a minute.

- `wrangler.jsonc` publishes the repo root through `worker/index.js`, which
  passes every request to the files except `/nubbins-online/` (the NUBBINS
  online relay, a Durable Object called `NubbinsRoom`, switched on Nov 23
  2026), `/christmasdash-online/` (Christmas Dash sleighs flying together: the
  NUBBINS relay in its own Durable Object `SleighRoom`, migration `v4`, added
  Dec 6 2026), `/spacerace-online/` (Space Race rooms: the NUBBINS relay again, in its own
  Durable Object `RaceRoom`, migration `v5`, added Jan 1 2027),
  `/charades-online/` (charades rooms, a Durable Object called
  `CharadesRoom`, migration `v2`, added Nov 27 2026; it imports
  `charades/js/rules.js`, so that file must stay free of page code) and
  `/slaphappy-online/` (the Slap Happy relay in `worker/slaphappy.js`, a
  Durable Object called `SlapRoom`, migration `v3`, added Nov 27 2026). Each
  new kind of room needs the next migration tag. Keep that pass-through
  intact: the whole site goes through it.
  `npx wrangler dev --port 8770` from the repo root runs the site and the
  relay locally.
- `.assetsignore` keeps `.git`, the README, this file and the config files
  off the site.
- Cloudflare rejects any single file over 25 MiB.
- After a push, check the build with `gh api "repos/jacobalindsey-stack/noras-library/commits/<sha>/check-runs?filter=all"`.
  Each branch a commit is pushed to gets its own build with the same name, and without
  `filter=all` you only see the latest. Builds for branches other than `main` (preview
  builds) have failed every time since Nov 22 2026; they don't touch the live site. Only
  the `main` build matters: push to `main` alone, or match the build to the push by time.
  If no build shows up after a few minutes, Cloudflare missed the push (happened Nov 3 2026):
  Jacob can click Retry on the latest deployment in the Cloudflare dashboard (Workers & Pages → noras-library).
- `_redirects` sends the old `catbakery.html`, `apprenticeship.html` and
  `adriatica.html` addresses to the new folders.

### Commit rules

- Commit as Jacob:
  `git -c user.name="Jacob Lindsey" -c user.email="jacob.a.lindsey@gmail.com" commit ...`
- End every message with the Co-Authored-By and Claude-Session lines the
  session gives you.
- Before every push, run `git fetch origin main`, then rebase on
  `origin/main`. Other sessions push to this repo too.
- Write commit subjects in plain words with the game name first, e.g.
  `Cat Bakery: playtested; New Game asks before erasing`.
- Push straight to `main`. That is the normal flow here; there are no PRs.

## Layout of the site repo

```
index.html        the reading-room front page (never needs editing to add a game)
games.js          the list of games and shelves: the front page builds itself from this
art/              reading-room.svg, the front page's hall (drawn by tools/reading-room.py)
tools/            reading-room.py (kept off the site by .assetsignore)
fonts/            the front page's lettering, self-hosted
previews/         two JPEG screenshots per game, ~1000 px wide (play, title)
README.md         the shelf table and how to add a game
CLAUDE.md         this file
blackthorn.html   Blackthorn Manor        (built single file, copied from reimagined-chainsaw)
blackthorn2.html  Blackthorn Manor II     (built single file, copied from reimagined-chainsaw)
blackthorn3.html  Blackthorn Manor III    (version 2; built single file, copied from reimagined-chainsaw)
blackthorn3-v1.html  its version 1, kept for games already begun (not on the front page; don't delete)
pumpkinslash.html Pumpkin Slash           (single file, three.js r128 from cdnjs)
holycity.html     Holy City Hustle        (single file, canvas 2D, no libraries)
nubbins/          NUBBINS                 (ES modules in js/, three.js r160 vendored in lib/)
lifewithcats/     Life with Cats          (ES modules in js/, three.js r160 vendored in lib/, no build step)
charades/         Charades                (ES modules in js/, one deck per file in topics/)
slaphappy/        Slap Happy              (ES modules in js/, fonts self-hosted in fonts/, topics in topics/*.json)
christmasdash/    Christmas Dash          (ES modules in js/, three.js r160 + cannon-es vendored in lib/)
spacerace/        Space Race              (ES modules in js/, three.js r160 vendored in lib/)
algol.html        Mirror of Algol         (single file)
shared/           steady-sound.js: iPhone/iPad sound fixes every Web Audio game loads first (see README)
catbakery/        Cat Bakery              (React + Babel from unpkg, .jsx compiled in the browser)
apprenticeship/   The Long Apprenticeship (React + Babel from unpkg; code in src/)
adriatica/        Adriatica               (title page index.html, game in play.html)
adriatica2/       Adriatica II            (folder build, ~19 MB; React + three.js from unpkg)
```

## The games

The front page puts each game on its `shelf` in games.js order (below), under
a top shelf of Nora's picks (`NORA_PICKS`):

| Game | Where | Save key | Notes |
|---|---|---|---|
| Blackthorn Manor | `blackthorn.html` | `blackthornmanor.` prefix | SNES-style 3/4 top-down action adventure. **Don't edit it in this repo:** edit it in reimagined-chainsaw and sync it in. |
| Blackthorn Manor II | `blackthorn2.html` | `bm2.save.v1` | 3D platformer (raw WebGL2), **beta**. Same rule: build it in reimagined-chainsaw and sync it in. |
| Cat Bakery | `catbakery/` | `catbakery.save.v2` | Cozy bakery sim. Playtested Nov 1 2026. |
| Mirror of Algol | `algol.html` | `mirror-save` | Dev menu only with `?dev`. Audited and battles reworked Nov 16 2026 (see README). Plays by tap as well as keys: screens register tappable areas with `hot()` as they draw. Enemy art is cached per enemy by `enemyArt()`; battle backdrops are in `BBG_PAINT`. Battle damage rules were left alone. |
| Adriatica | `adriatica/` | `sq_save_v1` | "Thirteen Sphinxes". Jump panels only with `?dev`. |
| Adriatica II | `adriatica2/` | `adriatica-save-v2` | Dev panel only with `?dev`. Also still served at adriatica2.noralindsey.com until that subdomain is retired. |
| The Long Apprenticeship | `apprenticeship/` | `wilderlore:save:v1` | "Wilderlore" caravan journey. Difficulty values live in `src/app.jsx`. |
| Pumpkin Slash | `pumpkinslash.html` | — | **Jacob says it's perfect. Do not change it.** |
| Georgia Buns | `georgiabuns.html` | `georgiabuns.save.v1` (saga under `saga`) | Family saga with side-scroller runs, **beta**, iPad, PC and iPhone held sideways. Source is in `georgiabuns-src/` (kept off the live site by `.assetsignore`); run `python3 georgiabuns-src/build.py` from the repo root to rebuild `georgiabuns.html`. Since Nov 19 2026 the levels are places in a saga: burrow hub, Want List, errands, map, shops, stash, nightly cookout (`j_saga.js` data, `k_ui.js` canvas menus with `hot()` tap spots, `l_screens.js` rules and screens, `m_mission.js` mission modes inside runs). The old days are the scrapbook (`enterScrapbook()`). Test hooks: `window.GB` (`hots()` lists tappable spots with labels) and `window.GBSPEED` to run faster in bots. Six days plus a burrow hub and a secret Day 7 (Boulder, behind the burrow window); level data in `g2_levels.js`, the drive in `h_drive.js`, backdrops and foreground in `b2_bg.js`. Lore lives in the Game Bible: `georgiabuns-src/BIBLE.md` here, and the project's "Georgia Buns Game Bible". When one changes, update the other. |
| Life with Cats | `lifewithcats/` | `lifewithcats.save.v1` (photos in `lifewithcats.photos.v1`) | Nora's cosy cat-care life sim, **beta**, added Nov 24 2026. Set on Nine Lives Lane across from the Cat Bakery (you can see the bakery through the living room window), in its own look: fully 3D, Shape Island-style miniature sets. 3D with three.js r160 in `lifewithcats/lib/` (no CDN). Every texture (plaster, wallpaper, floorboards, weaves, knits, quilts, rugs, tiles, the window views) is painted on canvases at load in `js/tex.js` and `js/backdrop.js`; furniture in `js/furniture.js`, cat gear, messes and presents in `js/catstuff.js`, the house, rooms, slots, sun shafts, lamp pool and the cats' walking grid in `js/house.js`; the camera look (tilt-shift miniature blur, film grade, grain) in `js/post.js`. Cats are felted shapes with painted coats and hand-written poses in `js/catmodel.js`; their needs, decisions and mischief in `js/cats.js`; breeds, coats, personalities, names and the meme list in `js/catdata.js`; money, clock (a day is 7am to 11pm, about two minutes), goals, levels, weather and saving in `js/game.js`; shop in `js/items.js`; the world, input, camera and day cycle in `js/main.js`; paper interface in `js/ui.js`; mini-games (petting with a patience meter and belly trap, wand or laser play, brushing, claw trims) and the photo scrapbook in `js/play.js` (each new cat moment earns a sticker and bleps; Jacob asked for no social media: no posting, likes, fans or followers); synthesized sound in `js/audio.js`. Five rooms (living room free, then kitchen, bedroom, sunroom, playroom), two cats per room. Cats arrive from a stray at the window (the Cat Distribution System), the shelter, Clementine's Cat Café or Featherstone Pedigrees (level 5). Only one real light per lamp slot near the camera (a pool of four point lights), so add lamps as light spots, not new lights. **Mind the iPad's memory:** it reloads the page when a tab uses too much (Nov 26 2026: entering the kitchen did it at ~520 MB of textures). Painters in `js/tex.js` paint big then keep a small copy through `done(c, b, { mapMax, bumpMax })` (256 by default, 512 for walls, floors and rugs) and free the big canvas; check the total with the texture-memory sum before adding big textures. Only the room in view shows its window backdrop, so neighbouring backdrops never overlap. Test hooks: `window.LWC` (the world), `window.LWC_SPEED` (sim steps per frame) and `window.LWC_NORENDER` (skip most frames so bots run fast). No mean jokes on the cats: the cucumber only rolls off the counter by itself. |
| NUBBINS | `nubbins/` | `nubbins.save.v1` | Nora's gummy bear fighting game ("Mortal Kombat, but gummy bears"; brutal but nonviolent). **On the front page since Nov 24 2026** (act XII, with a `players: '2-4 players · online'` chip). Parties (Nov 26): a match takes `cfg.bears` (2-4 keys; `M.party` when more than 2); each bear's `opp` is the nearest bear still in the round (`pickTargets()`, fixed order); pushes and hits run over every pair, with hit boxes frozen at one instant (`freezeBoxes()`) so trades land both ways, and decisions read `F.seen` (start-of-step picture) so no slot gets a head start; a knocked-out party bear is `outPending` then `out` (`eliminate()`, `goOut()`); `cfg.ctl` maps each bear to a player's controls (players 1-2: touch, keys halves, pads 1-2; 3-4: pads 3-4). Online rooms hold 4 seats (`worker/index.js`, path `/nubbins-online/room2/`, `PROTO` 2): the relay labels each message with the sender's seat and passes it to everyone; `js/online.js` has a waiting room, the maker's START fixes the `roster`, and the lockstep (`js/net.js`) tracks every roster player's presses, acks and slack. 3D with three.js r160 in `nubbins/lib/` (no CDN). Bears are grown at load from soft shapes (`js/gummy.js`: SDF + surface nets + skinning + jelly material), costumes in `js/dress.js`, poses in `js/anim.js`, combat in `js/fighter.js` + `js/match.js`, fighters and specials in `js/roster.js`, finishers in `js/finishers.js`, arenas in `js/stages.js`, CPU in `js/ai.js`. Online play (Nov 23) is `js/net.js` (room link with auto-reconnect, lockstep button exchange, fingerprint and repair) and `js/online.js` (rooms, picks, rematch); the two sides keep equal slack (`slack`/`peerSlack` in the lockstep, see `netUpdate()`; the side that is ahead runs at 90% until even; `G.noBalance` switches it off for tests); the fight logic must stay exact so two devices agree: no `Math.random`, trig, `Math.hypot` or screen-clock time in anything that changes the fight (visual-only effects are fine), and arena effects that push bears go through `stage.simStep(M)`. The private Claude test link can't reach the relay; online play only works from noralindsey.com or locally. Arenas (Nov 22 later) are real places at gummy scale, built in `js/stages.js` with helpers in `js/stagekit.js` (static soft shadows computed once per arena, soft-focus painted backdrops, flames, light beams, caustics); each arena sets its own `look` (exposure and bloom) and can hook the fight through `slowZones` (theater soda), `wind` (cake gust) and `bearGlow` (fridge lights out). The camera only sees a few bear-widths either side of the fighters, so big props go behind the fighting lane, not beside it. Test hooks: `window.NUBBINS` (`testAuto` makes both sides CPU, `testSteps` fast-forwards, `noRender`, `testBoost`). Gummoth unlocks after an Arcade clear. Since Nov 23 2026 the bears are bare moulded gummies (Jacob's call): faces are sculpted into the shape in `sculptFace()` in `js/gummy.js` (snout, nose bead, eye beads, cupped ears), painted eyes are off (`FACE_PAINT` in gummy.js) and costumes are off except Gummoth's crown (`COSTUMES` in dress.js); the jelly is satin, not glossy. Since Nov 25 the bodies have jelly follow-through: springs in `GummyBear.update()` (bend, twist, forward stretch, per-limb stretch) are kicked by sudden pose changes and hits, and bend the mesh in the vertex shader (`uBend`, `uTwist`); `JELLY.k` scales it (0 = off). Visual only, never read by the fight logic. The round-winning call is JELLIED! (was K.O.). An arena can set `R.ceiling` (the couch does) to keep the camera and flung bears under it. Keep it nonviolent: no blood, no deaths; finishers squish, shrink, wrap or stick, and the loser is always fine. |
| Charades | `charades/` | `charades.save.v1` | Forehead charades for 10-12 year olds (Nov 27 2026), **on the front page since Nov 27 evening** (act XIV, `players: '2-16 players · online'`) under the plain name "Charades" (Jacob had said not to invent a name; to rename it, change the `TITLE` constant at the top of `js/main.js`, the page `<title>` and the `games.js` entry). The game is moves applied by `reduce()` in `js/rules.js`, used as-is on one phone and by `CharadesRoom` in `worker/index.js` online (no page code, clock or randomness in it: the caller passes `now`, and the device that marks a card sends the next word with the mark). Tilt in `js/tilt.js` works from the phone's up-direction (from deviceorientation beta/gamma), `NodReader` learns the head's level during the 3-2-1, and a pass (tip up) needs less tilt than a got it (nod down): `NOD` in `js/main.js` holds both angles per Nod size (Jacob, Nov 27: up took too much movement); `contentTurn()` turns the card when rotation lock keeps the page upright. **Motion permission (Nov 27 fix):** `tilt.js` listens from page load; `tiltTap()` in `main.js` calls `askMotion()` first thing in every tap (capture-phase touchend and click, before the sound unlock) once a game is on its way; on iPhone (`NEEDS_ASK`) the forehead screen never falls back to tap mode by itself: it shows Turn on tilt / Use taps instead (`R.needAsk`), with Safari help when refused. `NodReader` re-arms within -60%/+75% of the angles and drifts its level slowly toward how the head is held. Sounds, buzz (iOS 18 switch trick) and wake lock in `js/sfx.js` (sound unlock copied from Slap Happy: `audioSession.type = 'playback'`, a silent sample per tap, the silent `<audio>` loop only where `navigator.audioSession` is missing, and a fresh AudioContext if one stays stuck past 1.2 s; `startUnlocking()` is called after the tilt listeners so the motion question comes first in a tap; both ignore untrusted clicks from the buzz switch); online link in `js/net.js`; screens in `js/main.js` (stage roles: forehead, judge, blind, watch). **Decks:** one file per deck in `topics/`, listed in `topics/index.js`; guide in `topics/README.md` (kept off the site), checker `node charades/tools/check-topics.mjs` (duplicates across decks, length, words to look at). Content rules: actable, timeless, no real people, brands, franchises or adult themes. Test hooks: `window.CH` (`CH.hold(pitch)` fakes a phone on a forehead, `CH.handlers`, `CH.app`). Chromium now has the iPhone-style motion prompt: grant `accelerometer`/`gyroscope` in Playwright or it falls back to tap mode. |
| Slap Happy | `slaphappy/` | `slaphappy.host.v1`, `slaphappy.team.v1`, `slaphappy.seen.v1`, `slaphappy.solo.v1` (best scores), `slaphappy.howto.v1` | **Dec 22 2026 rework (this wins over older notes in this row):** `js/main.js` asks who's playing and on what, then `startHost(app, { mode, far })`: `solo`, `one` (no relay for either), `screen`, `each` (host plays too). Links: `?join=` (QR, straight to buzzer, `&full=1` in `each`), `?room=` (invite: asks buzzer / big screen / both), `?watch=`, `?host[=mode]` (tests skip the questions). `js/guide.js` has the how-to pictures and invite links. A phone with `T.full` shows the question (`v.fq`), and with `T.loud` reads it aloud and joins `g.readers`. **Sync:** `Clock` in `js/net.js` asks the relay for the time (`{clk}` → `{t:'clk'}`) and keeps the quickest round trip; `countIn()` fixes `g.goAt` and sends it on the shared clock (`toShared()`); phones (`countDown()`) and watch screens (`applyShow()`) schedule the unlock themselves; phase `count` sits between `ready`/`steal` and `armed`. `slapWindow()` is gone: after the first slap `askSlaps()` sends `chk`, each phone answers `clr` (messages stay in order, so no earlier slap can still be coming), 1.2 s at most. `speak()` watches the voice itself because Safari often never fires `onend`. Sound: `health()`/`rebuild()`/`soundBlocked()` in `js/sound.js`. Older notes: Family trivia game show (Nov 27 2026). One device hosts (`js/host.js`: lobby, every game rule, scores), each team's phone is a buzzer (`js/team.js`); they talk through the relay (`js/net.js` ↔ `worker/slaphappy.js`, rooms of four consonants, the host holds a secret key so it can come back after a reload). The relay only forwards: phone → host, host → one phone or all; phones send `join`, `slap` (with reaction time `rt`) and `pick` (A-D as 0-3); the host sends each phone a `view`. Answering (Nov 27 late): the first slapper gets a `pick` view with the choices and picks on its phone (teams on the big screen tap `.choice.tappable` on the board, or press A-D); phases `up` → `checking` (drumroll) → `result` if right, else `miss` (choice into `g.gone`, team into `g.out`) → `steal` (a locked moment, `g.att` goes up so phones reset; slaps and picks carry `a: att`) → `armed` again for teams that can still play (`canPlay()`), or `answer` when nobody is left, one choice is left, or nobody steals. No self-judging anymore. Phones only make sounds for their own taps (several phones echoing the big screen sounded like dripping); haptics stay. Every question must have choices (`clean()` in `js/topics.js` and the checker reject ones without; `startGame()` drops them from an old saved show). Languages (Nov 28): `js/i18n.js` holds every on-screen word in English and Croatian (`t()`, `tn()` for Croatian plurals, `placeText()`), the device's language (`lang()`, saved under `slaphappy.lang.v1`, defaulting to Croatian when the device is), `setLang()`/`onLang()` (screens redraw quietly, without replaying sounds), `langSwitch()` (the EN | HR buttons, `data-act="lang"`) and `qx()`/`loc()` to pick a question's or answer's translation. Questions carry `hr` blocks (`clean()` keeps them as `q.tr.hr`, `pickQuestions()` shuffles their choices in the same order); phones get `tr` and every-language `said`/`answer` in their views, watch screens get `q.tr` in the snapshot. Reading aloud: `readQuestion()` puts every watch screen in `g.readers`; each reads in its own language (`mirrorRead()`, `SND.speak(text, done, lang)`, quiet if the device has no voice for it) and sends `{t:'read', r: seq}`; `readDone()` unlocks once the big screen and every reader are done (the fallback limit and reading time use the longest language). Fredoka's č ć đ were composed into the font files by `slaphappy/tools/croatian_fredoka.py` (c/C + its caron or acute, d + its hyphen bar, Đ = Ð); Shrikhand uses `fonts/shrikhand-ext.woff2` for Latin Extended. To add a language: a `LANGS` entry and dictionary in i18n.js, the code in `LANGS` in `tools/check_topics.py`, translations in the topic files. Slaps are judged by reaction time measured on each phone from when its buzzer lit up, collected for 260 ms after the first one. Teams on the big screen itself are `local` and use the same views. Watch screens (Nov 27, for family far away): `startMirror()` in `js/host.js` joins the room as a non-playing phone (id `w…`), sends `{t:'watch'}`, and the host keeps them in `H.screens` and sends them `snapshot()` (screen, teams, settings, phase, time left, current question) on every change via `syncScreens()`, plus `fx` for lobby test buzzes; the watch side sets `H.mirror` and redraws with the host's own screens (`applyShow()`, sounds and moments replayed by `mirrorPhase()`), with host buttons hidden by the `.mirror` class. No relay change was needed. The host pings phones every 4 s (`ping`/`pong`, `t.rtt`) and waits `slapWindow()` after the first slap (260-700 ms). The slap window (Nov 27): `readQuestion()` keeps the buzzers locked in the `ready` phase while `SND.speak()` reads the question (voice on by default; `settings.voiceSet` marks a deliberate Off), unlocking 350 ms after the voice ends (at least 2.5 s in), at `readTime()` if the voice fails, or at a fallback limit if it stalls; phones get a `get` view with no timer and unlock only on the `slap` view. `.show.locked`/`.show.live` drive the red/green look; `goFlash()` marks the unlock. iPads only let a page talk after it talked during a tap, so `primeSpeech()` runs on the Host, Watch and Start taps. Sounds and music are synthesized in `js/sound.js`; haptics in `js/haptics.js` (vibrate on Android, hidden switch trick on iPhone). Topics: one JSON file each in `topics/`, listed in `topics/manifest.json`; format and content rules (ages 10-12 with adults, nothing adult-only) in `slaphappy/TOPICS.md`, checker `python3 slaphappy/tools/check_topics.py`. Test hooks: `?speed=4` runs the clock 4x faster, `?relay=` points at another relay, `window.SLAP` exposes host and team state. The private Claude test link can't reach the relay; online buzzers only work from noralindsey.com or locally. |
| Christmas Dash | `christmasdash/` | `christmasdash.save.v1` (slots 2-3 `christmasdash.slot2.v1`/`slot3.v1`; `christmasdash.meta.v1`, `christmasdash.scores.v1`) | Nora's Santa game, **beta**, added Dec 5 2026 (act XV, New). First-person sleigh flight over three towns (`js/towns.js`, built by `js/town.js`) and three-quarter-view stealth inside 15 houses plus the Georgia Buns' burrow (`js/houses.js`, engine `js/house.js`, furniture `js/furniture.js`). Design notes: `christmasdash/DESIGN.md` (kept off the site). Nora names things: every name is in `js/names.js`; she named the towns Candy Cane Corner (by the sea), Sugar Plum Village (mountains) and Gingerbread City (country). Physics is cannon-es inside houses (props are rigid bodies; impacts set sound and noise); flight physics is hand-written in `js/flight.js` (the reindeer hold their place in rig space and lean into turns; don't make them follow in world space, they trail metres behind at speed). Houses keep a fixed light set (hemi, fill, moon through windows with an invisible shadow-casting ceiling, fire, tree, door, flashlight, camera flash) so shaders never recompile mid-house. Elfy is drawn as his own elf (green, striped scarf, freckles), not the store-bought Elf on the Shelf look. All sound and carols are synthesized (`js/audio.js`, `js/music.js`; carols are pre-1900). Test hooks: `window.CD` (`CD.speed` steps per frame, `CD.noRender`, `CD.enterHouse(CD.flight.town.houses[i])`, `CD.flight.pick(i)`, `CD.playGame('race-pole')`, `CD.quickDash(0)`, `CD.world.krT = 0` brings Krampus, `CD.net` online). Phones play upright or sideways (Dec 6 late; the turn-sideways card is gone): upright rules are in `index.html` under `@media (orientation:portrait) and (max-width:600px)`, short sideways screens under `@media (max-height:520px) and (orientation:landscape)` (and `max-height:360px`), and these phone sections stay at the very end of the stylesheet so they win over the general rules; `applySize()` in ui.js sets `--u` (the HUD panels' scale: upright `min(W/400, H/780)`, sideways `min(H/430, W/900)`, 0.55-1; panels shrink into their corners with `transform: scale(var(--u))` and their offsets use it too) and `--bs` (the round buttons, from `--u`; button gaps on phones are written as `Npx * var(--bs)`); Safari on Jacob's iPhone leaves only about 320 x 560 upright (Dec 7 screenshot), so test there too; the delivery list starts folded on upright phones (`listMini` in main.js); the flight camera opens its view on tall screens (the `updateProjectionMatrix` wrapper in flight.js, so taps and markers stay lined up); the house camera `frame()` shows most of the room and follows Santa when upright; Toy Wrap `size()` has bigger toys upright. House walking is the same relative thumb stick as flying (`moveSanta()` in house.js: `held.hx`/`held.hy` is the middle, a little slide tiptoes, all the way runs; quick taps still go and use things; the stick ring and knob now live at the HUD's top level so both modes can show them). **Dec 6 2026, a real game:** story chapters in `save.chapter` (0 North Pole prologue, 1-3 the towns with a lost reindeer each, 4 the storm and the Christmas Star, 5 Christmas morning); maps in `js/map.js`; the sleigh and dashboard in `js/sleigh.js`; three sleighs (save slots) `christmasdash.save.v1`, `christmasdash.slot2.v1`, `christmasdash.slot3.v1`, device settings and extras in `christmasdash.meta.v1` (`quick` town, `book` pages, `krampus` sightings, `coal` paint won). The title's big gold button is QUICK DASH (keep it one tap: Jacob wants the fire-off-and-play feeling). Quick games run on a throwaway save, never a story sleigh (`js/run.js`: `startRun()`/`endRun()` in main.js). Present Drop chimneys in `js/drop.js` (story remembers them in `save.towns[i].chim`); races in `js/race.js` with rivals in `js/rivals.js` (speeds tuned so a bot on Easy Flight with sensible BOOST wins each by 2-5 s and Krampus by a hair; rings stay under 155 m because the sleigh can't climb past 175 m); Hall of Fame `js/scores.js` (`christmasdash.scores.v1`); Toy Wrap (2D canvas, `js/wrap.js`); visitors from world Christmas stories, the *Christmas Around the World* book and Krampus glimpses in `js/world.js` (book text `BOOK` in names.js; Yule Lads and the piñata in `save.world`); taking turns on one screen (`takeTurns()` in main.js, Player 2 is Mrs. Claus in plum) and online (`js/online.js`, `js/net.js`; up to four seats played as Santa, Mrs. Claus, Jingle, Tinsel; NUBBINS's relay in its own Durable Object `SleighRoom`, path `/christmasdash-online/room2/CODE`, migration `v4`). Krampus stays grumbly, never scary (no chains or switches). **Dec 6 evening:** touch steering is relative: the spot where the thumb lands is the stick's middle (`fly()` in `js/flight.js` keeps the middle on the pointer as `ox`/`oy` and drags it along past the rim; `ui.stick()` draws the ring and knob). Sound is light on phones and tablets (`LIGHT` in `js/audio.js`: equal-power panning instead of HRTF, `latencyHint: 'balanced'`, a shorter echo, at most 56 little sounds at once via `busy()`), every per-frame sound change is throttled (`due()`: listener, wind, sea, moving spots), a watchdog resumes sound iOS paused and rebuilds sound whose clock stopped or that was away over 30 s (at the next tap); `musicTick()` restarts the tune on a rebuilt sound and skips ahead after a hitch instead of scheduling every missed note at once; the tension strings only play while tense. **Dec 7:** the first-person sleigh is `makeDash()` at scale 0.75 under the camera, and Santa's eye sits at `this.seat` (up 0.35, back 1.2 from the rig; `firstPerson()` and `blendToSeat()` use it). Black blocks flickering on PCs came from a NaN pixel (the sea's fresnel `pow()` of a hair-negative number) spreading through the bloom blur: `gfx.js` patches the bloom's bright pass to drop NaN/Inf pixels, and every shader `pow()` base must be clamped to 0 or more. The moon shadow follows the sleigh in whole texel steps (`followMoon()`). **Dec 8:** chimneys are hollow (`chimneyTop()` in town.js); houses flagged `magic: 'door' | 'window' | 'deer'` in `js/towns.js` (c2 and m5 door, m2 and k1 window, c4, m4 and k3 reindeer magic; `wayIn(h)` and `WAY_FADE` there) and about 4 in 10 ordinary houses (`hash01(seed*131 + id*977) < 0.4`, so the seeded `R()` layout sequence is unchanged) have no chimney (`h.noChimney`); Present Drop keys chimneys by stable ids (`town.chimIds`, the old ordinary-house index) so saved `save.towns[i].chim` stays valid. Landing runs `keyIn()` (door: magic key, gold comet to `h.door`, `#fade.magic`), `windowIn()` (floats down to `h.win`, `#fade.moon`) or `deerIn()` (the team glows, `dglow` sprites, sparkle streams and a whirl, `#fade.aurora`) in flight.js, and leaving runs `keyOut()`/`windowOut()`/`deerOut()`; down a chimney is `chimneyIn()`. Inside, `H.way` swaps the fireplace for `FURN.frontDoor()`, `FURN.windowNook()` or `FURN.parlorPiano()` (all set the same spots: `entry`, `mantel`, `hearth`, plus `lamp`, and `sill` for the window; the fire light becomes a steady lamp), and the exit task is "Out by magic" / "Out the window" / "Reindeer magic" (icons `key`, `window`, `deer`; `leaveByMagic()`, `leaveByWindow()`, `leaveByDeer()`). An older, unused `FURN.piano` exists: don't reuse the name. **Dec 17:** save slots are "saved games" in every screen (title button `data-a="sleighs"` kept as the hook, Game 1-3); kids' flashlight beams start at the lens in the hand (`lens`/`lensGlow` in `makeKid()`, `beamFrom()` in house.js; the bun uses its pebble) and stay on Santa once caught; Santa's laugh and shh and the kids' voices are rendered by `js/voice.js` (a Klatt-style formant synthesizer: `Score` keyframes, `render()`, `VOICES` takes) into buffers that `say()` in audio.js plays; takes are made a few at a time after the first tap (`warmVoices()`, `voiceInfo()` test hook). The elves, the sneeze, Krampus and animals still use the older `vox()`. Keyboard/d-pad steering eases in and out (`sxS`/`syS`, `keyed` in `fly()`). Full screen: `ui.toggleFull()`, corner button `.fscorner` on the title and `ui.fsBtn()` in every Paused menu; iPhone (no Fullscreen API) gets the Add to Home Screen card (`fsHelp()`); hidden when already opened from the home screen. **Dec 22 2026, the secret Sled Run** (`js/sled.js`, class `SledRun`, `G.mode = 'sled'`, run kind `'sled'`, Hall of Fame board `sled`): found by tapping the `.secretsled` in the title's snowdrift three times (`findSled()` in main.js sets `meta.sled`; until then its Games entry is locked with a hint). The run has its own scene, built once and kept in `WORLD` (about 430k triangles); the track is a centre line from `SEGS` (length, turn, grade, kind), the sled is at `s` along it and angle `a` round the trough (a full tube in the cave), and the stick sets how fast it slides round (`VL`), with gravity and bends adding drift; kickers in `KICKERS`, places in `ZONES`, things on the track in `populate()`, the finale (reindeer catch, reins, fireworks, the snowball turning into a snowman) in `launch()`/`finale()`. Its HUD (`#sledHud`) and CSS live in sled.js; sounds `Runners`, `Rumble`, `S.firework`, `S.poof` in audio.js. Test hooks: `CD.playGame('sled')`, `CD.run.auto = true` (test pilot), `CD.run.autoRoll`, `CD.run.plan = [[s0, s1, a], ...]` (hold a line), `CD.run.log` (tumbles). **Dec 23 (Jacob: hard to spot, low-res and laggy on iPhone, "brakes on"):** the title sled hops and twinkles (`sledidle`/`sledtw` in index.html, `.bub` tap bubbles in `ui.title()`; on upright phones `place()` puts it above QUICK DASH). Speed: `PULL`, `DRAG`, `FRIC`, `VMAX`, `BOOSTV`, `GA` (gravity in the air) at the top of the run code, plus a cruise push towards `KINDS[kind].vc`; a slow ride is about 52 s. Jumps go 40-110 m, so crash obstacles are kept out of `[lip - 8, lip + 125]`; `hopArc()` lays canes for a given speed. Collisions and pickups check the whole stretch covered in a frame (`s0`). The camera's smoothing is an offset from the sled (`camPos`), so it never trails further back at speed; wind streaks are `makeLines()`/`windLines()`. Drawing: forest trees are instanced per 120 m, `fogCull()` hides world pieces (`W.cull`, built once, with static matrices) and track things (`this.cull`) past `2.15 / fog.density`, and items are packed into their instance lists each frame (`itemMeshes`). In `gfx.js` (whole game): phones never go below pixel ratio 1 (`prLow`), and a resolution drop that didn't speed frames up is undone and becomes the floor (`tried`, `prFloor`, reset by `use()`). **Dec 31 2026, the Midnight Run** (`js/midnight.js`, class `MidnightRun extends SledRun`, `makeRun('midnight')`, board `midnight`, still `kind`/`mode` `'sled'`): Mrs. Claus's own secret run, found by the `.secretrocket` on the title (three taps; `rocketSeason()` shows it Dec 30 to Jan 6 by the device's date, `?rocket` in the address any time) or by spelling JOLLY on the Sled Run (`jollyPrize()` in main.js); both set `meta.midnight`. `sled.js` now holds any mountain: a course is an object (`SANTA` there, `MIDNIGHT` in midnight.js: `segs`, `kickers`, `phys`, `looks`, `letters`, `ball`, and optional `ground`/`surf`/`lip`/`decorate`/`trackMat`/`noGround`), a segment can loop the loop (`{ loop: 1, lat }`), and `getWorld(C)` keeps one mountain in memory at a time. SledRun's hooks (`riders`, `layout`, `props`, `wallAndCrew`, `enter`, `extra`, `smash`, `launch`/`finale`/`flyCamera`, `spellText`...) are what a new run overrides. At her speed, star trails are long sweeps (`wave()`), with crash things on the far side of each crest: keep it so. Small things are only drawn up to `e.max` metres (`fogCull()`). `newYear()` gives the year from the date. The flying at the end is `js/glide.js` (class `Glide`, `run.glide`, made in `afterMidnight()` 4.6 s after midnight; the run ends in `finish()`, called once she has landed): bumps against `W.roofs` (filled by `addVillage()`), the tower, ball and tree; the village extras (star, chimneys, doors, firs) are in `tower()` in midnight.js; `glowPoints()` draws the numbers and lantern glows and fades them close to, so flying through costs an iPhone nothing; world pieces far up the mountain are switched off with `e.off`. Test hooks: `CD.playGame('midnight')` and the same `CD.run` ones as the sled (`auto` also flies the quilt, catches everything and lands). |
| Space Race | `spacerace/` | `spacerace.save.v1` | Jacob's racing game (Jan 1 2027), **off the front page since Jan 2 2027 until Jacob says it's fully ready** (it was up for a few hours as a beta); live for testing at noralindsey.com/spacerace/, shelf entry kept in `spacerace/DESIGN.md`. First level only. He plans the rest (Venus to Neptune) after testing it. Design rules and how to add a planet: `spacerace/DESIGN.md` (kept off the site). All names are in `js/names.js` (placeholders until Nora or Jacob rename them). Files: `gfx.js` (the renderer: lit paint plus glowing lines, `Poly` shape builder), `shapes.js` (everything on the road, planets, sun, sky), `track.js` and `course.js` (the road and what's on it), `world.js` (scenery), `cars.js` (cars, parts, cockpit), `race.js` (the rules; runs in node too), `ai.js` (rivals), `show.js` (cameras and drawing), `hangar.js` (workshop), `synth.js`/`songs.js`/`music.js` (instruments, written music, the band; `audio.js` has the effects), `online.js`/`net.js` (rooms at `/spacerace-online/room5/`; raise the number in `net.js` and in `worker/index.js`, both places there, when courses or messages change: every device drives its own car, the lowest seat present runs the room and any spare cars, and takes over from anyone who drops), `main.js` (screens). Cars are after a Mini Cooper, a Saab 900 and a Volvo XC70 (Jacob's request), under made-up names. Keep vehicles white, readouts orange, and purple for rocks only. In `race.js` a Car's `r` is its right-hand direction, not a radius. Test hooks: `?race=mercury&seed=5&auto`, `window.SR`. |
| Holy City Hustle | `holycity.html` | `holycity.save.v1` | SNES-style RC Pro-Am errand racer across Charleston (11 errands incl. secret King Tide race, plus Free Drive). Save also holds `stickers` and `dog` (added Nov 2; old saves fill them in on load). **Jacob called it done on Nov 3 2026**; since then steering moved to touch-to-drive with an Easy Steering (follow GPS) button (Nov 9), because the car was hard for Nora to control, and Crazy Mode (stars and coin streaks make the car flip over whatever it hits) went in Nov 10, after which Jacob called it done again. Source is the built file; no real people in the game (Jacob asked for Bill Murray; declined). |
| Blackthorn Manor III | `blackthorn3.html` | version 2: `bm3v2.` prefix; version 1: `bm3.` prefix (`bm3.save.v1.slot0`-`2` with `.bak1`/`.bak2`, `bm3.opts.v1`, `bm3.layout.v1`; an IndexedDB copy in `blackthorn3`) | **Version 2 (2.0.0) launched Jan 1 2027** from `claude/blackthorn3-v2`: twelve places, one hour each, about double the game, and the Lantern Road after the credits (DESIGN.md "VERSION 2" and NEXT.md there). Version 1 is kept at `blackthorn3-v1.html`; the Files screen links to it when it finds a `bm3.` save. Version 1's story: "The Thirteenth Hour", **launched Dec 26 2026** (v1.4.2) after two weeks as a hidden test page; players now have real saves. 3/4 top-down three.js game (r160 inlined) where Hester (1893), Juniper (now) and Wren (2193) share one manor across three times, with Soot the cat carrying things between them through his cat-flap. Since Dec 17 2026 (v0.2.0) it has a prologue in the Foyer and Chapter One, "The Gaiety Theatre" (the story is `blackthorn3/src/23_story.js`, the rooms `22_gaiety.js`), with Soot playable on gold paw prints, two new cats (Footlights, Ticket) and the Encore boss; since v0.3.0 (Dec 17 later) the people and cats are 3D toy figures (`blackthorn3/src/08b_figures.js`, `makeFigure()`) and the picture renders finer than the art grid (`Gfx.S`, auto-lowered by `Gfx.adapt()`); since v0.4.0 (Dec 18) Chapter Two, "Saltwhistle Pier", is behind the Foyer's east door (rooms `24_pier_art.js` and `25_pier.js`, story and the Great Gull boss `26_pier_story.js`, the Fetch spell in `11_magic.js`, cats Barnacle and Pebble; `botplay.js --ch2` starts at the pier); since v0.5.0 (Dec 18 later) Chapter Three, "The Clockmaker's Shop", is up the stairs behind the Foyer's landing door (art `27_clock_art.js`, rooms `28_clock.js`, story and the Cuckoo boss `29_clock_story.js`, the Wind spell in `11_magic.js`, cats Mainspring and Pip; `botplay.js --ch3` starts there); since v0.6.0 (Dec 18 later) Chapter Four, "Merriweather's Fair", is out the Foyer's front door (art `30_fair_art.js`, rooms `31_fair.js`, story and the Galloper boss `32_fair_story.js`, the Balloon spell in `11_magic.js`, cats Candyfloss and Tuppence; `botplay.js --ch4` starts there); since v0.7.0 (Dec 18 later) Chapter Five, "Sloe's Cottage", is through Soot's cat-flap and then the old door behind the wallpaper beside Old Tock (art `33_sloe_art.js`, rooms `34_sloe.js`, story and the Old Glim boss `35_sloe_story.js`, the Bloom spell in `11_magic.js`, cats Bramble and Thimble; `botplay.js --ch5` starts there); since v0.8.0 (Dec 18 later) Chapter Six, "the Museum", is through the door in Old Tock's case (art `36_museum_art.js`, rooms `37_museum.js`, story and the Umbra boss `38_museum_story.js`, the Flashlight spell `flash` in `11_magic.js`, cats Curio and Pixel; `botplay.js --ch6` starts there); since v0.9.0 (Dec 18 later) the Finale, "The Thirteenth Hour", is behind the Foyer fireplace (rooms `39_well.js`, story, the Hour13 boss, ending and credits `40_well_story.js`; `botplay.js --fin` starts there), so the whole story plays to The End, and every era's colour grade has deeper blacks and more colour (`GRADES` in `06_gfx.js`); since v1.0.0 (Dec 18 later) each room and time has a measured light level (`MOOD` in `09_world.js`: moody, normal or bright; places brighten as they are put right), lamps share lights by position so none blink out as you walk, and `?dev` shows a DEV tab that jumps anywhere in the game on the dev save `bm3.save.v1.dev` (`src/41_dev.js`, test hook `BM3.jump`); since Dec 19 `?sandbox` shows five Juniper and five Soot faces side by side to choose from (`src/42_sandbox.js`, `FIG_STYLE` in `08b_figures.js`); Jacob picked round two's D for both, now the game's faces through `FIG_PICKED` in `08b_figures.js`; since v1.1.0 (Dec 21) the camera is closer (`minT` in `05_screen.js`, `Opts.wide`), each world has its own sky, light and grade (`src/09b_look.js`, `LOOKS`), and `src/12b_toys.js` holds the toys, clockwork mice, room secrets and Soot's wardrobe (`WEAR`; save fields `own` and `wear`); since v1.2.0 (Dec 22) the Moor (`src/34b_moor.js`) is a land room with a real shape: one description in `src/33b_land.js` (`Land`: paths, clearings, heights) gives the ground, edges, hedges, camera zones and map drawing (`R.land`, `R.off`, `R.camAt`), with a secret garden Soot shows you, as a trial Jacob is walking through before the theatre and pier get the same; since v1.3.0 (Dec 24) the theatre has its own shape: a gallery passage and a balcony over the auditorium (`src/21b_gallery.js`, `GAL`), backstage scenery on wheels that you push to move the way through, and Soot's hidden dressing room (`src/21c_flats.js`, `Flats`, `Dressing`; test hook `BM3.Flats`); since v1.4.0 (Dec 24 later) the pier has its own shape: the Long Planks (`pier_neck`) and Among the Legs (`pier_legs`) between the boardwalk and the pier head, both in `src/25b_finger.js` with `Beneath`, the shared underneath-the-boards kit; the Book's map (`src/15b_map.js`) is one joined-up plan (`MAP_AT`, `MAP_VIA`, wide and tall arrangements); `guiaudit.js --sizes a,b` runs part of the screen audit; since v1.4.1 `textscan.js` checks that every goal, card, message and page fits at every size and `booktest.js` works the Book and the map with real touches (run both after adding words); since v1.5.0 (Dec 26) the title is the manor in a thunderstorm (`src/17b_storm.js`, `Storm`; its own scene, lights and camera; `titletest.js` checks it; no spoilers there); since v1.5.1 the title plays its own song (`THEME` in `src/14b_theme.js`) and Soot hops up onto whatever he is walked into (`leapAim()`, `pushT`, `edgeT` in `10_entities.js`; check with `cattest.js`); since v1.6.0 (Dec 27) Ask Soot (`src/40b_help.js`, `Help`) searches the real way to the story's next step and lays gold paw prints to it; it is also the easy mode (`Help.lucky()`; no Easy button, Jacob didn't like one), Pounce is tap to hop or hold to leap to a gold ring (`aim()`, `leapTo()` in `10_entities.js`), and `cruxtest.js` plays the 20 spots that need a sequence or an exact move with a clumsy thumb (add new ones to its list); since v1.7.0 (Dec 28) only the stick moves you (Nora: "moving around when I'm not asking it to"; taps act only in reach unless "Tap to walk" is on; `controltest.js` checks it with real touches), every place has its own song (`src/14c_songs.js`, `TUNES`/`SONGS`/`Songs.pick()`; `songtest.js`, `--out dir` writes wavs), and help waits to be asked (Jacob found it heavy-handed): the screen shows only what you are after (`src/40c_aim.js`, `AIMS`: a new story step needs a line there), Ask Soot once gives `Story.goal()` as the hint, again shows the paw prints; pick-up notes are in `blackthorn3/NEXT.md` there. Same rule as the other Blackthorn games: edit it in reimagined-chainsaw and sync it in (see below). Design notes in `blackthorn3/DESIGN.md` there; test tools in `blackthorn3/tools/` (`guiaudit.js` every screen at 12 sizes, `botplay.js` plays the whole milestone, `perf.js`, `savefuzz.js`, `touchtest.js`). Reads BM1 and BM2 saves for small callbacks but never writes them. Test hook `window.BM3`; `?dev` for the dev menu. |

**Sound on iPhone and iPad:** every game that makes its own Web Audio sound
loads `/shared/steady-sound.js` first (right after `<meta charset>`), except
Christmas Dash, Charades and Slap Happy (their own tuned unlock; Charades must
ask for motion before sound in a tap) and Pumpkin Slash (don't touch). It wraps
`AudioContext` to set `audioSession.type = 'playback'`, resume and play a silent
sample on every real tap, resume after iOS pauses (`statechange`, visibility,
a 1 s watchdog), suspend-and-resume sound whose clock froze, and ask for a
`'balanced'` buffer on phones and tablets. A game's own `suspend()` is
respected until it calls `resume()`. Test hook: `steadySound.info()`,
`steadySound.osPause()`. Give any new game the same line. Blackthorn Manor I, II and III carry a copy (`src/00_steady_sound.js`, `blackthorn2/src/00_steady_sound.js` and `blackthorn3/src/00_steady_sound.js` in reimagined-chainsaw, built first into their single files): when the shared file changes, copy it there, rebuild and sync all three. The file must never contain a closing script tag, even in a comment, or it ends Blackthorn's script early. Music schedulers
must skip ahead after a hitch (`if (next < now - 0.3) next = now + 0.05`)
rather than schedule every missed note at once.

**Saves must never break.** Players have progress in browser storage. Never
rename a save key or change a save's shape without migrating the old save.
The sync steps below check the Blackthorn save keys on every update.

Every game was originally a Claude Design export. All of them have been
migrated here. Standalone Claude Design closes December 14 2026, and nothing
on the site depends on it.

## Adding a new game

The full steps are in README.md under "Adding a game". In short:

1. Put the game in the repo: a single file in the root, or a folder with its
   own `index.html`.
2. Add an entry to `games.js` with these fields:
   - `key`, `title`, `kind`, `platforms`;
   - `shelf` (a key from `NORA_SHELVES`) and `made` (`'YYYY-MM-DD'`);
   - `blurb`: one short line, about 15 words at most (the preview card's only
     text since Dec 10 2026: Jacob wanted no wall of text, so there is no
     `howto` or `note` any more);
   - two `shots`;
   - `href`;
   - `ground` and `foil`, two colors from the game's own art;
   - `cloth`, `stamp` and `face`: the book's color, the color stamped on it and
     its lettering (choose a cloth unlike its neighbors on the shelf);
   - a 64×64 line-drawn `emblem`.
3. Optional flags:
   - `updated: 'YYYY-MM-DD'` puts a green Updates tag on the cover for 60 days,
     in place of New. **Set it whenever you ship new features to a game**;
   - `beta: true` says "(still being tested)" inside the book;
   - `comingSoon: true` (and no href or shots) stands it on its shelf as "Soon";
   - `players: '2 players · online'` (any short line) shows inside the book.
   New looks after itself: the three newest by `made`, for 60 days (Jacob:
   never more than three).
4. Take the two screenshots (gameplay, then the title screen) and save them
   as JPEGs in `previews/`.
5. Playtest the game (see below). Update the README shelf table, then commit
   and push.

## Syncing the Blackthorn Manor games onto the site

Each Blackthorn game is a folder of numbered source files (`src/*.js`). A
script (`tools/build.py` for BM1, `blackthorn2/tools/build.py` for BM2,
`blackthorn3/tools/build.py` for BM3, which also has `--check`) joins
them into a single `index.html`. The site gets a copy of that built file.

To update the site:

1. Clone or fetch reimagined-chainsaw. Check out the game's branch.
2. Copy the committed `index.html` aside. Run the build. Make sure the rebuilt
   file is **identical** to the committed one. If it differs, the branch
   needs a rebuild commit first; stop and fix that.
3. Check the save key is unchanged:
   - BM1: `SAVE_PREFIX = 'blackthornmanor.'`
   - BM2: `SAVE_KEY = 'bm2.save.v1'`
   - BM3: `SAVE_PREFIX = 'bm3v2.'` (version 1 was `'bm3.'`)
4. Copy the file over:
   - BM1: `index.html` → `blackthorn.html`
   - BM2: `blackthorn2/index.html` → `blackthorn2.html`
   - BM3: `blackthorn3/index.html` (branch `claude/blackthorn3-v2`) → `blackthorn3.html`
5. Smoke-test it in a browser: the game loads, there are no console errors,
   and the game saves.
6. Update the commit hash in the README shelf row, e.g. "(0558efc)". For BM1,
   also update the version.
7. Commit as `Blackthorn Manor II: update to <hash>`, listing the new commit
   subjects in the message. Rebase, then push.

Blackthorn II's own design notes are in `blackthorn2/DESIGN.md` and
`blackthorn2/NEXT.md` in reimagined-chainsaw. Its test tools are in
`blackthorn2/tools/` (route bots, `fullrun.js`, `physics.js`, iPad and iPhone
checks).

## How to playtest

The container has Chromium and Playwright (Python and Node) pre-installed;
don't reinstall them.

1. Serve the repo locally: `python3 -m http.server 8770` from the repo root,
   run in the background. (If a background server isn't allowed in the
   session, serve the files straight from disk with Playwright's `page.route`
   on a made-up host like `http://cd.test/`: that's how Christmas Dash was
   tested on Dec 5 2026.)
2. Drive the game with Playwright at these sizes:
   - iPhone portrait 390×844 and landscape 844×390;
   - iPad landscape 1180×820 and portrait 820×1180;
   - desktop 1440×900.
3. Use `has_touch`/`is_mobile` for the phone and iPad sizes. Look at the
   screenshots yourself.
4. Write a bot that plays through the real UI by clicking the same buttons a
   player would. Run it end to end at every difficulty. Check for:
   - dead ends, stuck states and runaway economies;
   - endings you can't reach;
   - console errors.
5. Things that have needed fixing before:
   - overlays and cards that don't scroll on short phone screens;
   - keyboard hints showing on touch devices;
   - choices the player can't afford still being clickable;
   - saves surviving after an ending;
   - a game freezing after the iPad sleeps (lost WebGL or audio).
6. Before claiming something works, take a screenshot and check it.

## After every change

- Update the README shelf row with what changed and the date.
- Write the updated files to the claude.ai Project "NoraLindsey.com" under
  `site/`: `README.md` every time, plus `index.html` or `games.js` when they
  change. Also write this file as `site/CLAUDE.md` when it changes.
- Tell Jacob what changed in a sentence or two. Don't walk him through the
  steps.

## Open threads (as of Nov 2 2026)

- **Front page (Dec 22 2026):** the redesign is live. Waiting on Jacob for new
  descriptive text for each game (about 25 words, goes in `blurb`). Nora's picks
  are Christmas Dash, Blackthorn Manor III (middle) and Life with Cats; Jacob
  (Dec 26): keep Christmas Dash in the top three for the whole holiday season,
  so don't move it until he says. On gift shop launch day set `open: true` in
  `NORA_SHOP`.
- **Charades (Nov 27 2026):** on the front page as "Charades". Jacob tried
  it on an iPhone (tip up to pass was made easier). Still unknown: whether
  the iPhone buzz works. More decks to come as Jacob researches topics
  (the Project's `site/charades-decks.md` has the format and every card).

- **Life with Cats (Nov 24 2026):** new, on the front page as a beta. Waiting on
  Jacob's and Nora's first play on the iPad.

- **NUBBINS (Nov 24 2026):** launched on the front page with online play.
  Waiting on how Nora's first online fights go.

- **Slap Happy (Nov 27 2026):** new trivia game show with phones as buzzers.
  Teams pick A-D on their phones; wrong answers open steals. Every screen
  can be English or Croatian (for the in-laws in Croatia). Twelve topics:
  Cats (45 questions) and eleven starter topics of 10 each from a research
  run, to grow to about 45 each in later runs. New topics come from research runs as JSON files
  (see `slaphappy/TOPICS.md`; the same guide is in the Project as
  `site/slaphappy-TOPICS.md`). The Croatia test felt out of sync; reworked Dec 22 2026 (shared clock, 3-2-1
  lights, new start and invites). Waiting on another try with Croatia and on
  whether the countdown buzz works on a real iPhone.

- **Christmas Dash (Dec 6 2026):** a real game now: story with an ending,
  maps, save slots, QUICK DASH, races, Toy Wrap, the Christmas Around the
  World book, Krampus, and playing together (turns on one iPad, or online by
  room code). Waiting on Nora's first play on the iPad, the first online game
  between two devices on noralindsey.com, and any renames in `js/names.js`.
- **Space Race (testing at noralindsey.com/spacerace/, not on the front page):** Mercury to Venus is built. Don't put it back on the shelf until Jacob says. New look the
  same day (Jacob: cars should balance solid paint and glowing lines, see DESIGN.md "The look"). After his first drive (Jan 2): one-tap boost, lock-on blasters and missiles, steering that
  goes where you point with lanes to choose, and all-new music. Third round (Jan 2): quiet scenery with
  bright things that matter, red for what you're about to hit, slower space and faster highways, closer camera, a boost ring
  and new lettering (DESIGN.md "What stands out" and "Pace"). Fourth round (Jan 2): wide funnels into the highways, a hair slower,
  dimmer scenery, and rival markers that never leave the screen. Waiting on his next
  drive on the iPad (feel, difficulty, how the music sounds, and whether it runs smoothly: it draws far more than the first version),
  then the other planets.
- **New games:** Jacob is asking Nora for new game ideas. That is the next
  big piece of work.
- **Blackthorn Manor III (version 2 launched Jan 1 2027):** 2.0.0 is the big middle book of Nora's picks. Waiting on
  Nora's play-through: is it hard enough, are the lantern riddles too hard or too soft, which place did she want to stay in
  longer. Work on it goes on `claude/blackthorn3-v2`; version 1 (`blackthorn3-v1.html`) is left alone. Adding ?dev to the
  address gives a DEV tab that jumps anywhere in the game. Don't mention the museum chapter on the front page: it's a surprise.
- **Blackthorn Manor II, on hold until Jacob says go:** pause and settings
  pages, and secrets.
- **Blackthorn Manor II freeze report:** waiting on a photo of the screen
  where the game stopped. The game now shows a "Wick got tangled" message
  instead of looking frozen, so the photo should show what went wrong.
- **Adriatica II:** the old adriatica2.noralindsey.com subdomain is still up.
  Retire it whenever Jacob wants.
