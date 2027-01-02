// Space Race: the title, the map, the workshop, races, and the loop that runs it all.
import './nozoom.js';
import { Gfx, U } from './gfx.js';
import { $, el, clamp, isTouch, fmtT, num, ORD, damp, rnd } from './util.js';
import { textSVG } from './font.js';
import { GAME, CARS, RIVALS, STAGES, PLACES, PARTS, JOBS, GLOWS, PLANETS } from './names.js';
import { makeTrack, COURSES } from './course.js';
import { World } from './world.js';
import { Race } from './race.js';
import { Show, VIEWS } from './show.js';
import { Hud } from './hud.js';
import { Hangar } from './hangar.js';
import { Input } from './input.js';
import { S, Engine, play, scene, cue, musicTick, musicInfo, setPrefs, setHeat, suspend, audioInfo } from './audio.js';
import { ROAD } from './songs.js';
import { SPECS, PART_KEYS, COST, stock, fresh, tune } from './cars.js';
import { save, load, store, mine, wearOut, needs } from './save.js';
import { Room } from './online.js';

load();
const Q = new URLSearchParams(location.search), stageEl = $('#stage'), uiEl = $('#ui');
const gfx = new Gfx(stageEl), inp = new Input(gfx.canvas), G = { mode: 'boot', paused: false, speed: 1 };
const engine = new Engine(), touch = isTouch();
document.body.classList.toggle('touch', touch); setPrefs({ sound: save.opts.sound, music: save.opts.music }); inp.invert = save.opts.invert; inp.touched = touch;
let world = null, hangar = null, room = null, last = performance.now(), fadeTo = 1;
const hud = new Hud($('#hudroot'), inp, k => { if (k === 'view') nextView(); if (k === 'pause') pause(); });
if (touch) hud.touch(true); addEventListener('touchstart', () => { hud.touch(true); document.body.classList.add('touch'); }, { once: true, passive: true });

function getWorld(id) { if (world && world.C.id === id) return world; if (world) { world.free(); world = null; } return (world = new World(makeTrack(id))); }
function endRace() { if (G.show) G.show.free(); G.show = G.race = null; engine.stop(); hud.show(false); inp.racing = false; }
// ------------------------------------------------------------------ pages
// html with data-a="action" buttons; the first .go button answers Enter
function page(cls, html, acts = {}) {
  uiEl.className = cls; uiEl.innerHTML = html; G.acts = acts; G.focus = -1; const t = uiEl.querySelector('.scroll'); if (t) t.scrollTop = 0; return uiEl;
}
uiEl.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [a, v] = b.dataset.a.split(':'); const f = (G.over && G.over.acts[a]) || G.acts[a]; if (f) { if (!/^(job|buy)/.test(a)) S.ui(); f(v, b); } });
function over(html, acts) { closeOver(); const d = el('div', 'over', `<div class="card">${html}</div>`); uiEl.append(d); G.over = { d, acts }; G.focus = -1; }
function closeOver() { if (G.over) { G.over.d.remove(); G.over = null; } }
const buttons = () => [...((G.over && G.over.d) || uiEl).querySelectorAll('button:not(:disabled),input')].filter(b => b.offsetParent);
function moveFocus(d) { const B = buttons(); if (!B.length) return; const at = B.indexOf(document.activeElement); let n = at < 0 ? (d > 0 ? 0 : B.length - 1) : (at + d + B.length) % B.length; B[n].focus(); B[n].scrollIntoView({ block: 'nearest' }); }
const ic = { sound: '<path d="M10 24v16h10l14 12V12L20 24z"/><path class="w" d="M42 22c6 6 6 14 0 20M48 14c11 10 11 26 0 36"/>', help: '<path d="M22 24c0-14 22-14 22 0 0 9-12 8-12 18M32 50v2"/>', full: '<path d="M10 24V10h14M40 10h14v14M54 40v14H40M24 54H10V40"/>', home: '<path d="M10 30L32 12l22 18M16 26v26h32V26"/>', back: '<path d="M38 12L18 32l20 20"/>' };
const svg = k => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">${ic[k]}</svg>`;
const gem = '<svg class="gem" viewBox="0 0 24 28"><path d="M12 1l9 12-9 14L3 13zM3 13h18M12 1l-3 12 3 14M12 1l3 12-3 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const bank = () => `<span class="bank">${gem}<b>${num(save.bank)}</b></span>`;
const head = (t, back = 'back') => `<header><button class="ib" data-a="${back}" aria-label="Back">${svg('back')}</button><h2>${t}</h2>${bank()}</header>`;
const nx = f => { G.fadeCb = f; fadeTo = 0; };

// ---- the title: the cars race by themselves behind the name
function title() {
  endRace(); if (room) { room.close(); room = null; } G.mode = 'title'; U.uFar.value = 1100; const T = getWorld('mercury').T; const cars = ['dart', 'minnow', 'moose'];
  G.race = new Race(T, { id: 'mercury', seed: 11, players: cars.map((c, i) => ({ name: '', car: c, lv: { ...stock(), thrust: i, blast: 1 }, wear: fresh(), glow: GLOWS[['ember', 'mint', 'rose'][i]][1], kind: 'bot' })), diff: 1 });
  const s0 = [3500, 8500, 14400, 17000, 7300][Math.floor(Math.random() * 5)]; G.race.state = 'race'; G.race.t = s0 / 200; G.race.cars.forEach((c, i) => { c.s = s0 + i * 11; c.x = (i - 1) * 6; c.v = 170; }); G.show = new Show(G.race, world, gfx, { demo: true });
  play('menu'); setHeat(0.55);
  page('title', `<div class="logo"><h1 aria-label="${GAME}">${textSVG('SPACE', { w: 0.5, slant: 0.18, cls: 'l1' })}${textSVG('RACE', { w: 0.5, slant: 0.18, cls: 'l2' })}</h1></div>
    <nav><button class="btn go big" data-a="arcade">Race</button><button class="btn" data-a="versus">Play a friend</button><button class="btn" data-a="hangar">Workshop</button></nav>
    <div class="corner"><button class="ib snd ${save.opts.sound ? '' : 'off'}" data-a="sound" aria-label="Sound">${svg('sound')}</button><button class="ib" data-a="help" aria-label="How to play">${svg('help')}</button>${document.fullscreenEnabled ? `<button class="ib" data-a="full" aria-label="Full screen">${svg('full')}</button>` : ''}</div><a class="ib homelink" href="/" aria-label="Back to the library">${svg('home')}</a>`,
    { arcade: () => map(), versus: () => lobby(), hangar: () => shop('title'), sound: toggleSound, help: () => help(), full });
}
function toggleSound(_, b) { save.opts.sound = !save.opts.sound; store(); setPrefs({ sound: save.opts.sound }); uiEl.querySelectorAll('.snd').forEach(q => q.classList.toggle('off', !save.opts.sound)); }
function full() { const d = document; d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen().catch(() => {}); }
function help() {
  const t = document.body.classList.contains('touch'), row = (a, b) => `<tr><th>${a}</th><td>${b}</td></tr>`;
  over(`<h2>How to play</h2><p>Fly from one planet to the next and get there first. The car goes where you point it, and so do the blasters. Orange cages are short cuts, purple ones are full of rocks. Inside a highway you drive on the walls, all the way round; pull up to cross to the other side.</p><p>Purple is money. Orange makes you faster. Anything glowing red is in your way.</p><table>${t ? row('Steer', 'Put a thumb down anywhere and slide') + row('Blast', 'Hold it. The sight grabs what you point at') + row('Boost', 'Tap it. The ring fills up with three boosts and flashes when it\'s full') + row('Missile', 'Stay behind a car until the ring turns red, then tap') : row('Arrows or WASD', 'Steer') + row('Space', 'Hold to blast. The sight grabs what you point at') + row('Shift', 'Boost. Each press uses one of your three charges') + row('X', 'Missile. Stay behind a car until the ring turns red') + row('C', 'Change view') + row('Esc', 'Pause')}</table><p>Bumping is allowed. Tuck in behind another car to pick up speed. Purple rocks and blasted things earn rocks to spend in the workshop.</p><button class="btn go" data-a="ok">Got it</button>`, { ok: closeOver });
}
// ---- the map: eight planets on a line, one trip open so far
function map() {
  if (G.mode !== 'title') title(); G.mode = 'map'; const zo = save.letters === 63, b = save.best.mercury, z = save.best.zoozve, R = [13, 19, 20, 16, 34, 29, 24, 23];
  const ball = (r, on) => `<svg viewBox="-40 -40 80 80"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle r="${r}" stroke-width="2.4"/>${[-0.6, -0.2, 0.25, 0.65].map(k => `<ellipse cy="${(r * k).toFixed(1)}" rx="${(r * Math.sqrt(1 - k * k)).toFixed(1)}" ry="${(r * 0.1).toFixed(1)}"/>`).join('')}<ellipse rx="${(r * 0.45).toFixed(1)}" ry="${r}"/></g></svg>`;
  page('map', `${head('Where to?')}<div class="scroll"><div class="planets">${PLANETS.map((p, i) => `<div class="pl p${i} ${i < 2 ? 'on' : ''}">${ball(R[i])}<b>${p}</b></div>`).join('')}</div>
    <div class="trips"><section class="trip"><h3>Mercury to Venus</h3><p>${b ? `Best: ${ORD[b.place]}${b.pace === 3 ? ', ' + fmtT(b.time) : ''}` : 'Your first trip. About two minutes: pick your way through space, then flat out on the highways.'}</p><div class="seg" role="group" aria-label="How fast everyone drives">${['Easy', 'Normal', 'Hard'].map((n, i) => `<button data-a="diff:${i}" class="${save.opts.diff === i ? 'on' : ''}">${n}</button>`).join('')}</div><button class="btn go" data-a="go">Start</button></section>
    <section class="trip side ${zo ? '' : 'lock'}"><h3>${zo ? STAGES.zoozve.name : 'A side trip'}</h3>${zo ? `<p>${z ? `Most rocks in one trip: ${z.rocks}` : STAGES.zoozve.line}</p><button class="btn" data-a="zoo">Start</button>` : `<p>Six purple letters are floating between Mercury and Venus. Find them all and somewhere new turns up.</p><div class="letters">${[...'ZOOZVE'].map((c, i) => `<i class="${save.letters & (1 << i) ? 'on' : ''}">${save.letters & (1 << i) ? c : '?'}</i>`).join('')}</div>`}</section></div><p class="soon">Venus to Earth and the rest of the planets are still being built.</p></div>`,
    { back: title, diff: v => { save.opts.diff = +v; store(); uiEl.querySelectorAll('.seg button').forEach((q, i) => q.classList.toggle('on', i === +v)); }, go: () => shopOrRace('mercury'), zoo: () => shopOrRace('zoozve') });
}
function shopOrRace(id) { nx(() => arcade(id)); }
// ---- races
const mePlayer = (even) => ({ name: 'You', car: save.car, lv: { ...mine().lv }, wear: even ? fresh() : { ...mine().wear }, glow: GLOWS[mine().glow][1], kind: 'me' });
function arcade(id, seed) {
  const me = mePlayer(), others = Object.keys(SPECS).filter(k => k !== save.car), free = Object.keys(GLOWS).filter(k => k !== mine().glow), lvl = PART_KEYS.reduce((a, k) => a + me.lv[k], 0) / 18;
  // the others keep their cars up to date too, so getting better parts never makes it a walkover
  const P = COURSES[id].rivals ? [me, ...RIVALS.map((r, i) => ({ name: r.name, car: others[i], lv: Object.fromEntries(PART_KEYS.map(k => [k, clamp(Math.round(lvl * 3 * 0.8 + rnd(-0.6, 0.7)), 0, 3)])), wear: fresh(), glow: GLOWS[free[i]][1], kind: 'bot', skill: [0.8, 1, 1.25][save.opts.diff] }))] : [me];
  G.again = () => nx(() => arcade(id)); begin(id, P, { seed: seed || 1 + Math.floor(Math.random() * 1e6), diff: save.opts.diff });
}
function begin(id, players, o = {}) {
  endRace(); closeOver(); page('none', ''); G.mode = 'race'; G.paused = false; U.uFar.value = 1100; U.uDim.value = 1; const W = getWorld(id); gfx.noAdapt = false;
  const R = G.race = new Race(W.T, { id, seed: o.seed, players, diff: o.diff, net: o.net, on: {
    count: n => { if (n === 3) cue('grid', 8); if (!n) cue(id === 'mercury' ? 'orbit' : 'drift'); hud.big(n || 'GO', n ? 700 : 900, n ? '' : 'go'); }, pop: (t, sm) => hud.msg(t, sm), rumble: p => { if (save.opts.rumble) inp.rumble(p); gfx.kick = Math.max(gfx.kick, p * 1.3); }, hit: p => { gfx.flash = Math.max(gfx.flash, p * 0.22); }, launch: () => { cue('burn'); G.tune = 'burn'; hud.big('ESCAPE BURN', 1300, 'wide'); gfx.flash = 0.35; }, pad: () => { gfx.streak = Math.max(gfx.streak, 0.7); }, boost: () => { gfx.streak = Math.max(gfx.streak, 0.8); gfx.flash = Math.max(gfx.flash, 0.07); }, dry: () => hud.dry(), lane: k => hud.msg(k === 'fast' ? 'EXPRESS LANE' : 'ROCK LANE', 1), warn: w => { hud.warn(w); if (w) S.warn(); },
    place: (i, up) => { S.place(up); hud.place(up); G.show.talk = 1; }, letter: (i, m) => { save.letters |= 1 << i; store(); R.seen = save.letters; hud.letters(save.letters); hud.msg(save.letters === 63 ? 'ZOOZVE! A SIDE TRIP IS OPEN' : 'A LETTER!'); }, rivalDone: c => { if (!R.me.done) hud.msg(c.name + ' is there', 1); }, finish: p => finished(p),
  } });
  if (o.hold) R.hold = true; R.seen = save.letters; if (!o.net) R.obj.forEach(q => { if (q.t === 'letter' && save.letters & (1 << q.i)) q.live = false; }); if (Q.has('auto')) R.auto = true;
  G.show = new Show(R, W, gfx, { view: save.opts.view }); if (G.show.cock) G.show.cock.night = !!save.opts.night; hud.begin(R); inp.clear(); inp.racing = true; G.zone = ''; G.ended = 0; G.coach = save.seen.race ? 99 : 0; G.coachT = 0; play(id === 'mercury' ? 'race' : id); cue('grid'); setHeat(0.3); G.tune = ''; document.activeElement && document.activeElement.blur(); return R;
}
function nightPanel() { const c = G.show && G.show.cock; if (!c || !c.hasNight || !G.show.inCar()) return; c.night = !c.night; save.opts.night = c.night; store(); S.panel(c.night); hud.msg(c.night ? 'Night panel' : 'Lights on', 1); }
inp.onTap = (x, y) => { const s = G.show; if (G.mode !== 'race' || G.paused || G.over || !s || !s.inCar() || !s.cock.nightHit(x, y, innerWidth, innerHeight)) return false; nightPanel(); return true; };
function nextView() { if (!G.show || G.mode !== 'race') return; const v = (G.show.view + 1) % 3; G.show.setView(v); save.opts.view = v; store(); hud.msg({ follow: 'Behind the car', cockpit: 'In the driver\'s seat', front: 'On the nose' }[VIEWS[v]], 1); }
function pause() {
  if (G.mode !== 'race' || G.ended || G.over) return; const net = !!G.race.net; if (!net) { G.paused = true; suspend(true); }
  over(`<h2>${net ? 'The race is still going' : 'Paused'}</h2><button class="btn go" data-a="on">Keep racing</button>${net ? '' : '<button class="btn" data-a="re">Start again</button>'}<div class="opts">${opt('sound', 'Sound')}${opt('music', 'Music')}${opt('rumble', 'Shake')}${opt('invert', 'Flip up and down')}</div>${document.fullscreenEnabled ? '<button class="btn sm" data-a="full">Full screen</button>' : ''}<button class="btn sm" data-a="quit">${net ? 'Leave the race' : 'Give up'}</button>`,
    { on: resume, re: () => { resume(); G.again(); }, full, quit: () => { resume(); if (net) { room.close(); room = null; } nx(() => (net ? title() : map())); }, opt: k => { save.opts[k] = !save.opts[k]; store(); setPrefs({ sound: save.opts.sound, music: save.opts.music }); inp.invert = save.opts.invert; G.over.d.querySelector(`[data-a="opt:${k}"]`).classList.toggle('on', save.opts[k]); } });
}
const opt = (k, n) => `<button class="tog ${save.opts[k] ? 'on' : ''}" data-a="opt:${k}"><i></i>${n}</button>`;
function resume() { G.paused = false; suspend(false); closeOver(); inp.clear(); last = performance.now(); }
function finished(place) { G.ended = 0.001; const solo = !G.race.C.rivals; hud.big(solo ? 'MADE IT' : place === 0 ? 'FIRST!' : ORD[place].toUpperCase() + ' PLACE', 2600, 'go'); gfx.flash = 0.5; play(solo || place === 0 ? 'win' : 'done'); setHeat(0.7); hud.warn(false); }
function results() {
  const R = G.race, T = R.total(), sum = T.rockPts + T.blast + T.bonus + T.place, id = R.C.id, solo = !R.C.rivals, me = R.me, net = !!R.net; G.mode = 'results'; hud.show(false); inp.racing = false; engine.stop();
  save.bank += sum; save.races++; save.seen.race = true; if (!solo && me.place === 0) save.wins++; wearOut(save.car, me.wearAdd); const b = save.best[id] || {}, old = b.pace === 3 ? b.time : 0; /* times from before the roads were re-paced don't count */ let rec = ''; if (solo) { if (!(b.rocks >= T.rocks)) { save.best[id] = { rocks: T.rocks }; rec = 'Your most rocks yet'; } } else { if (!net && (!old || me.done < old)) rec = old ? 'Your fastest yet' : ''; if (!net) save.best[id] = { pace: 3, time: Math.min(old || 1e9, me.done), place: Math.min(b.place ?? 9, me.place) }; } store();
  const order = [...R.cars].sort((a, c) => a.place - c.place), bad = needs(save.car);
  page('results', `<div class="card res"><h2>${solo ? STAGES.zoozve.name : ['You won!', 'Second place', 'Third place', 'Fourth place'][me.place]}</h2><p class="rec">${fmtT(me.done)}${rec ? '. ' + rec + '!' : ''}</p>${solo ? '' : `<ol>${order.map(c => `<li class="${c === me ? 'me' : ''}" style="--g:${c.p.glow}"><b>${c.place + 1}</b><span>${c.name}</span><em>${CARS[c.p.car].name}</em><time>${c.done ? fmtT(c.done) : 'on the way'}</time></li>`).join('')}</ol>`}
    <table>${T.place ? `<tr><th>${ORD[me.place]} place</th><td data-n="${T.place}">0</td></tr>` : ''}<tr><th>${T.rocks} purple rock${T.rocks === 1 ? '' : 's'}</th><td data-n="${T.rockPts}">0</td></tr><tr><th>Things blasted</th><td data-n="${T.blast}">0</td></tr><tr><th>Fancy driving</th><td data-n="${T.bonus}">0</td></tr><tr class="sum"><th>${gem} Earned</th><td data-n="${sum}">0</td></tr></table>
    <div class="row">${net ? '<button class="btn go" data-a="room">Back to the room</button>' : `<button class="btn go" data-a="shop">Workshop</button><button class="btn" data-a="again">${solo ? 'Go again' : 'Race again'}</button>`}<button class="btn sm" data-a="${net ? 'leave' : 'map'}">${net ? 'Leave' : 'Map'}</button></div>${bad.length && !net ? `<p class="wear">Your car could use some care: ${bad.map(k => JOBS[k].name.toLowerCase()).join(', ')}.</p>` : ''}</div>`,
    { shop: () => nx(() => shop('map')), again: () => G.again(), map: () => nx(map), room: () => { room.toLobby(); }, leave: () => { room.close(); room = null; nx(title); } });
  const tds = [...uiEl.querySelectorAll('td[data-n]')], t0 = performance.now(); const run = () => { let busy = false; tds.forEach((d, i) => { const u = clamp((performance.now() - t0 - 250 - i * 330) / 420, 0, 1); d.textContent = num(+d.dataset.n * u); if (u < 1) busy = true; }); if (busy && G.mode === 'results') { if (Math.random() < 0.3) S.rock(Math.floor(rnd(0, 6))); requestAnimationFrame(run); } }; run();
}
// ------------------------------------------------------------------ the workshop
function shop(from = 'title', tab) {
  endRace(); G.mode = 'shop'; G.shopFrom = from; if (!hangar) hangar = new Hangar(gfx); hangar.enter(); play('shop'); setHeat(0.55); G.tab = tab || (needs(save.car).length ? 'fix' : 'car'); drawShop();
}
function drawShop() {
  const C = save.cars[save.car], bad = needs(save.car), tabs = [['car', 'Cars'], ['parts', 'Parts'], ['fix', 'Repairs' + (bad.length ? ` <u>${bad.length}</u>` : '')]], keep = uiEl.querySelector('.scroll') && G.drawn === G.tab ? uiEl.querySelector('.scroll').scrollTop : 0; let body = '';
  if (G.tab === 'car') {
    const T = Object.fromEntries(Object.keys(SPECS).map(k => [k, tune(k, save.cars[k].lv)])), bar = (v, a, b) => `<i style="--v:${clamp((v - a) / (b - a), 0.06, 1)}"></i>`;
    body = Object.keys(SPECS).map(k => `<button class="carrow ${k === save.car ? 'on' : ''}" data-a="pick:${k}"><b>${CARS[k].name}</b><span>${CARS[k].line}</span><dl><dt>Pick-up</dt><dd>${bar(T[k].acc, 40, 80)}</dd><dt>Top speed</dt><dd>${bar(T[k].top, 198, 224)}</dd><dt>Steering</dt><dd>${bar(T[k].grip, 0.7, 1.4)}</dd></dl></button>`).join('') + `<h3>Lights</h3><div class="glows">${Object.keys(GLOWS).map(g => `<button style="--g:${GLOWS[g][1]}" class="${C.glow === g ? 'on' : ''}" data-a="glow:${g}" aria-label="${GLOWS[g][0]}"></button>`).join('')}</div>`;
  } else if (G.tab === 'parts') {
    body = PART_KEYS.map(k => { const P = PARTS[k], l = C.lv[k], mx = l >= 3, c = COST[l]; return `<div class="part ${hangar.fk === k ? 'on' : ''}"><button class="look" data-a="look:${k}"><b>${P.name}</b><span class="pips">${[0, 1, 2].map(i => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span><span>${mx ? P.levels[3] + '. The best there is.' : P.does}</span></button>${mx ? '' : `<button class="btn buy" data-a="buy:${k}" ${save.bank < c ? 'disabled' : ''}><small>${P.levels[l + 1]}</small>${gem}${num(c)}</button>`}</div>`; }).join('');
  } else {
    const all = bad.length * 60; body = `<p class="lead">${bad.length ? 'Racing wears things out. Fix them yourself for free, or have the robot do it.' : 'All good. Nothing needs fixing.'}</p>` + Object.keys(JOBS).map(k => { const w = C.wear[k], b = w >= 0.5; return `<button class="job ${b ? 'bad' : ''}" data-a="job:${k}" ${w < 0.25 ? 'disabled' : ''}><b>${b ? JOBS[k].name : { tire: 'Tires', oil: 'Oil', dents: 'Body', glass: 'Windshield', plugs: 'Spark plugs' }[k]}</b><span>${b ? JOBS[k].slow : w < 0.25 ? 'Good as new' : 'Fine for now'}</span><em>${b ? 'Fix it' : w < 0.25 ? '' : 'Tune up'}</em><i class="w" style="--v:${1 - w}"></i></button>`; }).join('') + (bad.length ? `<button class="btn" data-a="all" ${save.bank < all ? 'disabled' : ''}>Robot, fix everything ${gem}${all}</button>` : '');
  }
  page('shop', `${head('Workshop')}<div class="panel"><div class="tabs">${tabs.map(([k, n]) => `<button data-a="tab:${k}" class="${G.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="scroll">${body}</div><footer><button class="btn go" data-a="race">${room ? 'Back to the room' : 'To the race'}</button></footer></div><div class="jobbar"></div>`, {
    back: leaveShop, tab: k => { G.tab = k; hangar.focus(null); endJob(); drawShop(); }, pick: k => { save.car = k; store(); hangar.build(); hangar.bounce = 1; S.clank(); drawShop(); }, glow: g => { C.glow = g; store(); hangar.build(); drawShop(); },
    look: k => { const same = hangar.fk === k; hangar.focus(same ? null : k); hangar.build(!same && C.lv[k] < 3 ? { ...C.lv, [k]: C.lv[k] + 1 } : undefined); drawShop(); }, buy: k => { const c = COST[C.lv[k]]; if (save.bank < c) return S.no(); save.bank -= c; C.lv[k]++; store(); S.buy(); hangar.focus(k); hangar.build(); hangar.hit('#ffe0a0', 34); drawShop(); },
    job: k => startJob(k), all: () => { const a = needs(save.car).length * 60; if (save.bank < a) return S.no(); save.bank -= a; for (const k in C.wear) C.wear[k] = 0; store(); hangar.focus('tire'); hangar.build(); hangar.hit('#bfe0ff', 50); S.buy(); drawShop(); }, race: () => (room ? leaveShop() : nx(() => (G.shopFrom === 'map' && save.races ? arcade('mercury') : map()))),
  }); G.drawn = G.tab; const sc = uiEl.querySelector('.scroll'); if (sc) sc.scrollTop = keep;
}
function leaveShop() { endJob(); hangar.leave(); if (room) { room.toLobby(); return; } nx(() => (G.shopFrom === 'map' ? map() : title())); }
// jobs by hand: each is a few seconds of doing the thing
const HOW = { tire: ['Tap to pump it up', 7], oil: ['Hold to pour', 1], dents: ['Tap to knock the dents out', 6], glass: ['Rub back and forth to wipe it', 1], plugs: ['Tap to tighten each plug', 5] };
function startJob(k) { const C = save.cars[save.car]; if (C.wear[k] < 0.25) return; G.job = { k, p: 0 }; hangar.focus(k); uiEl.classList.add('working'); const b = uiEl.querySelector('.jobbar'); b.innerHTML = `<b>${HOW[k][0]}</b><div><i></i></div><button class="btn sm" data-a="stop">Leave it</button>`; G.acts.stop = () => { endJob(); hangar.focus(null); }; S.ui(); }
function endJob() { G.job = null; uiEl.classList.remove('working'); }
function work(d) { const J = G.job; if (!J) return; J.p = Math.min(1, J.p + d); const i = uiEl.querySelector('.jobbar i'); if (i) i.style.width = J.p * 100 + '%'; if (J.p >= 1) { save.cars[save.car].wear[J.k] = 0; store(); hangar.build(); hangar.hit('#bfffe0', 30); S.buy(); endJob(); setTimeout(() => { if (G.mode === 'shop' && !G.job) { hangar.focus(null); drawShop(); } }, 650); } }
inp.onDown = () => { const J = G.job; if (G.mode !== 'shop' || !J) return; if (J.k === 'tire') { S.puff(); hangar.hit('#ffffff', 5); work(1 / 7); } if (J.k === 'dents') { S.clank(); hangar.hit('#ffd080', 18); work(1 / 6); } if (J.k === 'plugs') { S.ratchet(); hangar.hit('#ffb060', 8); work(1 / 5); } };
inp.onDrag = (dx, dy) => { if (G.mode !== 'shop') return; const J = G.job; if (J && J.k === 'glass') { const d = Math.hypot(dx, dy); work(d / 1500); J.q = (J.q || 0) + d; if (J.q > 130) { J.q = 0; S.squeak(); hangar.hit('#a8f0ff', 4); } } else if (!J) hangar.drag(dx); };
// ------------------------------------------------------------------ playing a friend
function lobby(code) {
  if (G.mode !== 'title') title(); G.mode = 'lobby'; const join = code || Q.get('join') || ''; page('lobby', `${head('Play a friend')}<div class="scroll"><div class="trips"><section class="trip"><h3>Start a room</h3><p>You get a four-letter code to share. Up to four can race.</p><button class="btn go" data-a="make">Make a room</button></section><section class="trip"><h3>Join a room</h3><p>Type the code you were given.</p><input class="code" maxlength="4" value="${join.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase()}" placeholder="ABCD" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"><button class="btn" data-a="join">Join</button></section></div><p class="soon err"></p></div>`,
    { back: title, make: () => openRoom(null), join: () => openRoom(uiEl.querySelector('input').value) });
}
function openRoom(code) { const err = t => { const e = uiEl.querySelector('.err'); if (e) e.textContent = t; }; err('Connecting...'); room = new Room(code, { api, fail: w => { room = null; if (G.mode === 'race' || G.mode === 'results' || G.mode === 'shop') { title(); } if (G.mode !== 'lobby') lobby(); else if (!uiEl.querySelector('.err')) { G.mode = 'x'; lobby(); } setTimeout(() => err(w), 30); } }); }
const api = { G, page, over, closeOver, head, svg, gem, nx, begin, mePlayer, title, shop: () => shop('room'), textSVG, hud, demo: () => { if (G.mode !== 'title') title0(); } };
function title0() { const r = room; room = null; title(); room = r; }

// ------------------------------------------------------------------ keys and controllers
inp.onKey = (c, e) => {
  if (G.mode === 'race') { if (G.paused || G.over) { if (c === 'Escape' || c === 'KeyP') resume(); } else { if (c === 'KeyC' || c === 'KeyV') nextView(); if (c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyK') inp.boost = true; if (c === 'KeyX' || c === 'KeyL' || c === 'KeyM' || c === 'Enter') inp.missile = true; if (c === 'Escape' || c === 'KeyP') pause(); if (c === 'KeyN') nightPanel(); return; } }
  if (c === 'ArrowDown' || c === 'ArrowRight') { moveFocus(1); e.preventDefault(); } if (c === 'ArrowUp' || c === 'ArrowLeft') { moveFocus(-1); e.preventDefault(); }
  if (c === 'Enter' && document.activeElement === document.body) { const b = ((G.over && G.over.d) || uiEl).querySelector('.go:not(:disabled)'); if (b) { b.click(); e.preventDefault(); } } if (c === 'Escape' && G.mode !== 'race') { if (G.over) closeOver(); else if (G.acts.back) { S.back(); G.acts.back(); } }
  if (c === 'Space' && G.job && G.job.k !== 'oil') { if (G.job.k === 'glass') inp.onDrag(150, 0); else inp.onDown(); e.preventDefault(); }
};
uiEl.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' && e.key === 'Enter') { const b = uiEl.querySelector('[data-a="join"]'); b && b.click(); } });
inp.onPad = i => { if (G.mode === 'race' && !G.over) { if (i === 1 || i === 5 || i === 6) inp.boost = true; if (i === 2 || i === 4) inp.missile = true; if (i === 3) nextView(); if (i === 9) pause(); return; } if (i === 0) { const a = document.activeElement; if (a && a !== document.body) a.click(); else { const b = ((G.over && G.over.d) || uiEl).querySelector('.go'); b && b.click(); } } if (i === 1) { if (G.over) { if (G.paused) resume(); else closeOver(); } else if (G.acts && G.acts.back) G.acts.back(); } if (i === 9 && G.over) resume(); };
inp.onPadStick = d => { if (G.mode !== 'race' || G.over) moveFocus(d === 12 || d === 14 ? -1 : 1); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.mode === 'race' && G.race && !G.race.net) pause(); else if (!G.race || !G.race.net) suspend(true); } else if (!G.paused) { suspend(false); last = performance.now(); } });

// ------------------------------------------------------------------ first race: a few words at the right moments
const COACH = [[() => G.race.state === 'race' && G.race.t > 0.6, t => t ? 'Slide your thumb to steer' : 'Steer with the arrow keys', 4.5], [() => G.race.me.s > 1000, t => t ? 'Hold BLAST. The sight grabs what you point at' : 'Hold SPACE to blast. The sight grabs what you point at', 4], [() => G.race.me.s > 2000 && G.race.me.charges > 0, t => t ? 'Tap BOOST for a burst of speed' : 'Press SHIFT for a burst of speed', 4], [() => G.race.me.s > 3780, () => 'You\'re on the walls now. Drive all the way round', 4.5], [() => G.race.me.s > 5300 && G.race.me.place > 0 && G.race.me.missiles > 0, t => t ? 'Stay behind a car till the ring turns red, then tap MISSILE' : 'Stay behind a car till the ring turns red, then press X', 4], [() => G.race.me.s > 8950, () => 'Keep away from the fire', 3.5]];
function coach(dt) { if (G.coach >= COACH.length) return; const c = COACH[G.coach], t = document.body.classList.contains('touch'); if (G.coachT > 0) { G.coachT -= dt; if (G.coachT <= 0) { hud.hint(''); G.coach++; } } else if (c[0]()) { hud.hint(c[1](t)); G.coachT = c[2]; } else if (G.race.me.s > 9400) { G.coach = 99; } }
// the music follows the road: it hears about the next stretch a moment early, so the change lands as you arrive
function band(R, me) {
  if (R.state !== 'race' || me.done) return; const C = R.C; let t = ROAD[R.T.zoneAt(me.s + me.v * 1.3).key]; if (C.launch && t === 'orbit' && me.s > C.launch) t = 'burn'; if (C.id === 'mercury' && me.s > C.finish - 1700) t = 'final';
  if (t && t !== G.tune) { G.tune = t; if (me.s > 300) scene(t); }
}
function runRace(dt) {
  const R = G.race, me = R.me; if (!R.auto) inp.read(dt, me.in); R.step(dt); const z = R.T.zoneAt(me.s); if (z.key !== G.zone) { G.zone = z.key; if (me.s > 60 && R.state === 'race') hud.msg(PLACES[z.key]); G.show.talk = 1.2; }
  coach(dt); engine.b = { minnow: 1.18, dart: 1, moose: 0.82 }[me.p.car]; engine.set(R.state === 'count' ? (me.revT < 0.35 ? 120 : 20) : me.v, me.boost || me.padT > 0, me.F.T > 0.5, me.in.y); setHeat(clamp(0.42 + (me.v - 160) / 220 + (me.boost ? 0.2 : 0) + (me.place === 0 ? 0.06 : 0) + (me.s > R.C.finish - 1500 ? 0.15 : 0), 0.2, 1)); band(R, me);
  if (R.warned && Math.floor(R.t * 2.5) !== G.wb) { G.wb = Math.floor(R.t * 2.5); S.warn(); }
  if (G.ended) { G.ended += dt; if (G.ended > 3.4 || (G.ended > 2.4 && R.cars.every(c => c.done))) { if (G.mode === 'race') results(); } }
}
let fps = 60; function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; fps = damp(fps, 1 / dt, 2, dt); inp.poll(); musicTick();
  if (gfx.fade !== fadeTo) { gfx.fade = fadeTo > gfx.fade ? Math.min(1, gfx.fade + dt * 3.2) : Math.max(0, gfx.fade - dt * 4.5); if (gfx.fade === 0 && G.fadeCb) { const f = G.fadeCb; G.fadeCb = null; f(); fadeTo = 1; last = performance.now(); } }
  const n = G.speed; if (!G.paused) for (let i = 0; i < n; i++) { if (G.mode === 'race' || (G.mode === 'results' && G.race)) { if (G.race) runRace(dt); } else if (G.race && ['title', 'map', 'lobby'].includes(G.mode)) { G.race.step(dt); const lead = Math.max(...G.race.cars.map(c => c.s)); if (lead > 23800 && !G.fadeCb) { G.race.cars.forEach((c, k) => { c.s = 3400 + k * 11; c.done = 0; }); G.race.obj.forEach(q => { if (!q.free) q.live = true; }); } } }
  if (G.mode === 'shop') { if (G.job && G.job.k === 'oil' && (inp.stick || inp.k('Space'))) { const J = G.job; J.q = (J.q || 0) + dt; if (J.q > 0.25) { J.q = 0; S.pour(); } work(dt / 1.8); } if (!G.noRender) hangar.frame(dt); }
  else if (G.show && !G.noRender && !G.paused) { G.show.frame(dt); if (G.mode === 'race') hud.tick(G.race, G.show); }
  if (room) room.tick(dt); if (!G.noRender) gfx.render(dt);
}
gfx.fade = 0; if (Q.has('join')) { title(); lobby(Q.get('join')); } else if (Q.has('race')) { title(); arcade(Q.get('race') || 'mercury', +Q.get('seed') || 0); } else title();
requestAnimationFrame(frame); window.SR = { G, gfx, inp, save, store, hud, get race() { return G.race; }, get show() { return G.show; }, get room() { return room; }, get hangar() { return hangar; }, arcade, title, map, shop, audioInfo, musicInfo, get fps() { return fps; }, set speed(v) { G.speed = v; }, set noRender(v) { G.noRender = v; } };
document.body.classList.add('ready'); if (document.fonts) for (const k of ['', 'italic ']) document.fonts.load(k + '700 20px "Chakra Petch"'); // the dashboard draws with it, so have it ready
