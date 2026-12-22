// Slap Happy: the title, the two questions that set up a game (who's playing,
// and on what), and the way in for people who were invited.
//   ?join=ABCD   from the QR code: straight to being a buzzer (&full=1 when
//                there's no big screen, so the phone shows the questions too)
//   ?room=ABCD   from a text or email invite: asks what this device is for
//   ?watch=ABCD  a big screen that was reloaded

import { $, q, isPhone, blockZoom, esc, bindTaps } from './common.js';
import { isCode } from './net.js';
import { unlock, play, primeSpeech } from './sound.js';
import { startHost, savedShow, startMirror } from './host.js';
import { startTeam, savedTeam } from './team.js';
import { howHTML } from './guide.js';
import { t, lang, setLang, onLang, langSwitch } from './i18n.js';

blockZoom();
const app = $('#app');
const setPhone = () => document.documentElement.classList.toggle('phone', isPhone());
setPhone(); addEventListener('resize', setPhone);

// the setup screens redraw themselves in a new language
let draw = null, mine = null;
onLang(() => { if (draw && mine && mine.isConnected) draw(); });
function show(f, html, acts) {
  draw = f;
  app.innerHTML = html;
  mine = app.firstElementChild;
  bindTaps(mine, { lang: id => { play('pop'); setLang(id); }, ...acts });
}

function title() {
  const team = savedTeam(), saved = savedShow();
  show(title, `
  <div class="screen title">
    <div class="rays turn"></div>
    ${langSwitch('corner')}
    <div class="title-wrap">
      <div class="marquee chase"><h1 class="logo"><span class="w1">Slap</span><span class="w2">Happy</span></h1></div>
      <div class="title-btns">
        <button class="btn big gold" data-act="start">${t('start_game')}</button>
        <button class="btn big pink" data-act="join">${t('join_game')}</button>
      </div>
      <div class="title-more">
        <button class="btn ghost small" data-act="how">${t('how_btn')}</button>
        ${team ? `<button class="btn ghost small resume" data-act="rejoin">${t('rejoin', { name: esc(team.name), room: esc(team.room) })}</button>` : ''}
        ${saved ? `<button class="btn ghost small resume" data-act="resume">${t('resume', { room: esc(saved.room) })}</button>` : ''}
      </div>
    </div>
  </div>`, {
    start: () => { play('pop'); who(); },
    join: () => { play('pop'); letters(); },
    how: () => { play('pop'); how(); },
    resume: () => { play('pop'); primeSpeech('', lang()); startHost(app, { fresh: false }); },
    rejoin: () => { play('pop'); startTeam(app, { code: team.room, back: title }); },
  });
}

// ---------- big picture buttons ----------
const D = {
  phone: (x, y, c = '') => `<rect x="${x}" y="${y}" width="17" height="30" rx="4" class="${c}"/><circle cx="${x + 8.5}" cy="${y + 15}" r="5" class="b"/>`,
  screen: (x, y, w = 48, h = 34) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/><path d="M${x + 9} ${y + 10}h${w - 18}M${x + 9} ${y + 18}h${w - 26}"/>`,
};
const PIC = {
  solo: `<circle cx="60" cy="22" r="10"/><path d="M42 54a18 16 0 0 1 36 0"/>`,
  here: `<circle cx="42" cy="22" r="9"/><path d="M26 54a16 15 0 0 1 32 0"/><circle cx="78" cy="22" r="9"/><path d="M62 54a16 15 0 0 1 32 0"/>`,
  far: `<path d="M10 34L28 18l18 16v20H10z"/><path d="M74 34l18-16 18 16v20H74z"/><path d="M50 26c6-8 14-8 20 0" class="b2" stroke-dasharray="4 5"/>`,
  one: `<rect x="32" y="8" width="56" height="46" rx="6"/><circle cx="48" cy="42" r="6" class="b"/><circle cx="72" cy="42" r="6" class="b"/><path d="M42 18h36M42 26h24"/>`,
  screen: D.screen(10, 8, 58, 42) + D.phone(76, 22) + D.phone(97, 22),
  each: D.phone(22, 14) + D.phone(51, 14) + D.phone(80, 14),
  buzz: `<rect x="46" y="4" width="30" height="54" rx="6"/><circle cx="61" cy="31" r="10" class="b"/>`,
  tv: D.screen(24, 6, 72, 46),
  both: `<rect x="44" y="4" width="34" height="54" rx="6"/><path d="M51 14h20M51 21h14"/><circle cx="61" cy="40" r="9" class="b"/>`,
};
const card = (act, pic, key, arg = '') => `<button class="pickcard" data-act="${act}" data-arg="${arg}"><svg viewBox="0 0 120 62" aria-hidden="true">${PIC[pic]}</svg><span><b>${t(key)}</b><small>${t(key + '_s')}</small></span></button>`;
const ask = (head, sub, cards) => `
  <div class="screen join ask scroll">
    <div class="rays"></div>
    ${langSwitch('corner')}
    <div class="inner wide">
      <h2>${head}</h2>${sub ? `<p class="hint">${sub}</p>` : ''}
      <div class="cards">${cards}</div>
      <button class="btn ghost small back" data-act="back">${t('back')}</button>
    </div>
  </div>`;

const go = (mode, far) => { play('pop'); primeSpeech('', lang()); startHost(app, { fresh: true, mode, far }); };
function who() {
  show(who, ask(t('who_q'), '', card('solo', 'solo', 'who_solo') + card('here', 'here', 'who_here') + card('far', 'far', 'who_far')), {
    solo: () => go('solo', false),
    here: () => { play('pop'); onWhat(false); },
    far: () => { play('pop'); onWhat(true); },
    back: title,
  });
}
function onWhat(far) {
  const list = far ? [card('screen', 'screen', 'on_screen'), card('each', 'both', 'on_each_far')]
    : [card('one', 'one', 'on_one'), card('screen', 'screen', 'on_screen'), card('each', 'each', 'on_each')];
  if (isPhone()) list.push(list.splice(far ? 0 : 1, 1)[0]);     // a phone makes a poor big screen: list that last
  show(() => onWhat(far), ask(t(far ? 'on_q_far' : 'on_q'), '', list.join('')), {
    one: () => go('one', false),
    screen: () => go('screen', far),
    each: () => go('each', far),
    back: who,
  });
}
function how() {
  show(how, `
  <div class="screen join scroll"><div class="rays"></div>${langSwitch('corner')}
    <div class="inner howpage">${howHTML(false)}<button class="btn big gold go" data-act="start">${t('start_game')}</button><button class="btn ghost small back" data-act="back">${t('back')}</button></div>
  </div>`, { start: () => { play('pop'); who(); }, back: title });
}

// ---------- joining ----------
function letters(code = '') {
  show(() => letters(($('.letters', app) || {}).value || ''), `
  <div class="screen join scroll"><div class="rays"></div>${langSwitch('corner')}
    <div class="inner">
      <h2>${t('join_game')}</h2>
      <p class="hint">${t('type_letters')}</p>
      <input class="letters" maxlength="4" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="ABCD" value="${esc(code)}" aria-label="${t('room_letters')}">
      <p class="err"></p>
      <button class="btn big pink go" data-act="go">${t('join')}</button>
      <button class="btn ghost small back" data-act="back">${t('back')}</button>
    </div>
  </div>`, { go: () => ok(), back: title });
  const inp = $('.letters', app);
  const ok = () => {
    const c = inp.value.toUpperCase();
    if (!isCode(c)) { $('.err', app).textContent = c.length < 4 ? t('err_four') : t('err_vowels', { code: c }); return; }
    play('pop'); inp.blur(); role(c, false);
  };
  inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
  setTimeout(() => { if (inp.isConnected) inp.focus(); }, 60);
}
// What is this device for? (Its tap also lets Safari play sound.)
function role(code, invited) {
  const c = [card('buzz', 'buzz', 'role_buzz'), card('screen', 'tv', 'role_screen'), card('both', 'both', 'role_both')];
  const list = isPhone() ? [c[2], c[0], c[1]] : [c[1], c[2], c[0]];
  show(() => role(code, invited), ask(invited ? t('role_q') : t('role_q2'), invited ? `${t('role_room', { room: code })}. ${t('role_q2')}` : t('role_room', { room: code }), list.join('')), {
    buzz: () => { play('pop'); startTeam(app, { code, back: title, full: false }); },
    both: () => { play('pop'); primeSpeech('', lang()); startTeam(app, { code, back: title, full: true, loud: true }); },
    screen: () => { play('pop'); primeSpeech('', lang()); startMirror(app, { code, back: title }); },
    back: title,
  });
}

const code = k => (q.get(k) || '').toUpperCase();
if (isCode(code('join'))) startTeam(app, { code: code('join'), back: title, full: q.has('full') ? true : null });
else if (isCode(code('room'))) { const s = savedTeam(); if (s && s.room === code('room')) startTeam(app, { code: s.room, back: title }); else role(code('room'), true); }
else if (isCode(code('watch'))) startMirror(app, { code: code('watch'), back: title });
else if (q.get('host') !== null) startHost(app, { fresh: !savedShow(), mode: ['solo', 'one', 'each'].includes(q.get('host')) ? q.get('host') : 'screen', far: q.has('far') });
else title();

window.SLAP = window.SLAP || {};
window.SLAP.title = title;
window.SLAP.unlock = unlock;
