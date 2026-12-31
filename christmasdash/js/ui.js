// Christmas Dash: everything on screen that isn't the 3D world. The paper
// list, ornament buttons, meters, the hourglass, cards and settings.
import { el, $, isTouch } from './util.js';
import { holdButton } from './input.js';
import { NAMES, PAINTS, UPGRADES, LEVELS } from './names.js';
import { S } from './audio.js';

export const ICON = {
  boost: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>',
  roll: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M17 2v4h-4"/></svg>',
  dash: '<svg viewBox="0 0 24 24" fill="none" stroke-width="3.2" stroke-linecap="round"><path d="M8 22V8a4 4 0 0 1 8 0v1" stroke="#fff"/><path d="M8 20v-3M8 13v-3M11 5l3 2" stroke="#e8203a"/></svg>',
  brake: '<svg viewBox="0 0 24 24" fill="#fff"><rect x="5" y="5" width="5" height="14" rx="1.5"/><rect x="14" y="5" width="5" height="14" rx="1.5"/></svg>',
  gift: '<svg viewBox="0 0 24 24"><rect x="3" y="10" width="18" height="11" rx="1.5" fill="#fff"/><rect x="2" y="7" width="20" height="4" rx="1" fill="#fff"/><path d="M11 7h2v14h-2z" fill="#d42636"/><path d="M12 7c-2-4-6-4-6-1 0 1 2 1 6 1zM12 7c2-4 6-4 6-1 0 1-2 1-6 1z" fill="#d42636"/></svg>',
  cookie: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#e0a860"/><circle cx="9" cy="9" r="1.6" fill="#5a3218"/><circle cx="15" cy="10" r="1.4" fill="#5a3218"/><circle cx="11" cy="15" r="1.5" fill="#5a3218"/><circle cx="16" cy="15" r="1.1" fill="#5a3218"/></svg>',
  milk: '<svg viewBox="0 0 24 24"><path d="M7 3h10l-1.5 18h-7z" fill="#fff"/><path d="M7.6 9h8.8l-1 12H8.6z" fill="#dfe8ff"/></svg>',
  carrot: '<svg viewBox="0 0 24 24"><path d="M4 20 15 9l2 2L6 22z" fill="#ff8a20"/><path d="M15 9c1-3 3-5 5-5-1 2-1 3-3 6M15 9c-1-2-1-5 1-7 1 2 1 4 1 7" fill="#2f9a4e"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 3 4 12h5v9h6v-9h5z"/></svg>',
  window: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="1.5" fill="#bcd4ff" stroke="#fff" stroke-width="2"/><path d="M12 3v18M4 12h16" stroke="#fff" stroke-width="2"/><path d="M15 6l1 1.5 1.6.3-1.2 1 .3 1.6-1.7-.8" fill="#ffe27a"/></svg>',
  deer: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M8 9C6 7 5 5 6 2M6 5 3 4M16 9c2-2 3-4 2-7M18 5l3-1"/><ellipse cx="12" cy="14" rx="4.2" ry="5.5" fill="#b07a4a"/><circle cx="12" cy="19" r="1.8" fill="#ff4050" stroke="none"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><circle cx="8" cy="8" r="4.5"/><path d="M11.2 11.2 20 20M16.5 16.5l2.5-2.5M14 14l2-2"/></svg>',
  hide: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M3 11c3 4 15 4 18 0"/><path d="M6 14l-2 3M12 15v3M18 14l2 3"/></svg>',
  paw: '<svg viewBox="0 0 24 24" fill="#fff"><ellipse cx="12" cy="16" rx="5" ry="4"/><circle cx="6" cy="10" r="2"/><circle cx="10" cy="7" r="2"/><circle cx="14" cy="7" r="2"/><circle cx="18" cy="10" r="2"/></svg>',
  elf: '<svg viewBox="0 0 24 24"><path d="M4 18 13 2l3 12z" fill="#2f9a4e"/><rect x="3" y="16" width="16" height="4" rx="2" fill="#fff"/><circle cx="13" cy="3" r="2" fill="#f2b838"/></svg>',
  squeak: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="15" rx="8" ry="6" fill="#ffd040"/><circle cx="15" cy="8" r="4.5" fill="#ffd040"/><path d="M19 8l4 1-4 1.5z" fill="#ff8a20"/><circle cx="16" cy="7" r="1" fill="#222"/></svg>',
  hush: '<svg viewBox="0 0 24 24" fill="#fff"><circle cx="12" cy="13" r="8" fill="#f0bd98"/><rect x="11" y="4" width="3" height="13" rx="1.5" fill="#fff"/><path d="M8 16h8" stroke="#8a3a2a" stroke-width="1.6"/></svg>',
  fix: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M21 6.5a5 5 0 0 1-6.6 4.7L6 19.6a2 2 0 0 1-2.8-2.8l8.4-8.4A5 5 0 0 1 16.3 2l-2.8 2.8 1.4 3.3 3.3 1.4z"/></svg>',
  snooze: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M14 3a8 8 0 1 0 7 11 7 7 0 0 1-7-11z"/><path d="M5 4h4L5 8h4" stroke="#fff" stroke-width="1.6" fill="none"/></svg>',
  rush: '<svg viewBox="0 0 24 24"><path d="M3 18 10 4l2 10z" fill="#2f9a4e"/><path d="M9 20 15 6l2 10z" fill="#d42636"/><path d="M15 21 20 9l2 9z" fill="#3a6ad8"/></svg>',
  tiptoe: '<svg viewBox="0 0 24 24" fill="#fff"><ellipse cx="8" cy="9" rx="3" ry="5"/><ellipse cx="16" cy="15" rx="3" ry="5"/><circle cx="8" cy="2.5" r="1.3"/><circle cx="16" cy="8.5" r="1.3"/></svg>',
  house: '<svg viewBox="0 0 24 24" fill="#3b2a1e"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="#d89a10"><path d="m12 2 3 7 7 .6-5.4 4.7 1.7 7.2L12 17.8 5.7 21.5l1.7-7.2L2 9.6 9 9z"/></svg>',
  candy: '<svg viewBox="0 0 24 24" fill="none" stroke-width="3.4" stroke-linecap="round"><path d="M9 22V8a4 4 0 0 1 8 0v1" stroke="#fff"/><path d="M9 20v-2.5M9 14v-2.5M12 5l3 1.8" stroke="#e8203a"/></svg>',
  deer: '<svg viewBox="0 0 24 24" fill="#c8945a"><ellipse cx="12" cy="15" rx="5" ry="6"/><path d="M8 9 5 3M6 6 3 5M16 9l3-6M18 6l3-1" stroke="#d8bf8e" stroke-width="1.8" fill="none"/><circle cx="12" cy="19" r="1.8" fill="#222"/></svg>',
  glass: '<svg viewBox="0 0 24 24"><path d="M6 2h12v2l-5 8 5 8v2H6v-2l5-8-5-8z" fill="#ffd34a" stroke="#7a4a24" stroke-width="1.4"/><path d="M8.5 19h7l-3.5-4z" fill="#c88a14"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><rect x="5" y="9" width="14" height="11" rx="1.5" fill="#fff"/><path d="M11 9h2v11h-2z" fill="#d42636"/><path d="M12 2v5M9 4.5l3 3 3-3" stroke="#fff" stroke-width="2" fill="none"/></svg>',
};
// the little sled in the snow on the title screen (the way into the Sled Run)
const SLED_SVG = '<svg viewBox="0 0 64 40" width="64" height="40"><g transform="rotate(-14 32 20)"><path d="M6 27h40q8 0 8-8" fill="none" stroke="#d42636" stroke-width="3.4" stroke-linecap="round"/><path d="M8 21h38" stroke="#7a4a24" stroke-width="2" /><rect x="8" y="14" width="40" height="5" rx="1.5" fill="#c88a4c" stroke="#7a4a24" stroke-width="1.2"/><path d="M14 19v8M28 19v8M42 19v7" stroke="#d42636" stroke-width="2.4"/><circle cx="54" cy="18" r="2.4" fill="#f2b838"/><rect x="12" y="5" width="11" height="9" rx="1" fill="#2f9a4e" stroke="#1a5a2c" stroke-width=".8"/><path d="M17.5 5v9M12 9.5h11" stroke="#f2b838" stroke-width="1.6"/><path d="M17.5 5q-4-4-5 0M17.5 5q4-4 5 0" fill="none" stroke="#f2b838" stroke-width="1.4"/><rect x="26" y="8" width="8" height="6" rx="1" fill="#e8203a" stroke="#8a1020" stroke-width=".8"/><path d="M30 8v6" stroke="#fff" stroke-width="1.4"/></g></svg>';
// the firework rocket stuck in the snow around New Year (the way into Mrs. Claus's Midnight Run)
const ROCKET_SVG = '<svg viewBox="0 0 48 84" width="48" height="84"><g transform="rotate(9 24 80)"><path d="M30 40v44" stroke="#9a6a3a" stroke-width="2.6" stroke-linecap="round"/><path d="M15 50q-5 4-2 9" fill="none" stroke="#e8d8b0" stroke-width="1.8" stroke-linecap="round"/><path d="M13 19h16v31H13z" fill="#7a3aa8"/><path d="M13 25l16-6v7l-16 6zM13 38l16-6v7l-16 6zM13 50v-1l16-5v6z" fill="#f2b838"/><path d="M13 19h16v31H13z" fill="none" stroke="#3a1460" stroke-width="1.3"/><path d="M10 20 21 3l11 17z" fill="#d42636" stroke="#7a1020" stroke-width="1.3" stroke-linejoin="round"/><path d="m21 8 1.4 3 3.2.3-2.4 2.1.7 3.2-2.9-1.7-2.9 1.7.7-3.2-2.4-2.1 3.2-.3z" fill="#ffe070"/><path d="M17 50h8l1.5 3.4h-11z" fill="#3a2a2a"/></g></svg>';
const STAR_URL = "url('data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#ffd34a" stroke="#8a4a00" stroke-width="1.2" d="m12 2 3 7 7 .6-5.4 4.7 1.7 7.2L12 17.8 5.7 21.5l1.7-7.2L2 9.6 9 9z"/></svg>') + "')";
const ELF_ICONS = ['squeak', 'hush', 'fix', 'snooze'];

// full screen: iPad Safari and computers can; iPhone Safari can't, so there the
// button explains Add to Home Screen (that opens the game with no browser bars)
const fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const fsCan = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const standalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
const IPHONE = /iPhone|iPod/.test(navigator.userAgent);
const FS_ICON = on => `<svg class="fsi" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${on ? '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>' : '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'}</svg>`;
const fsLabel = () => `${FS_ICON(fsOn())} ${fsOn() ? 'Leave full screen' : 'Full screen'}`;
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => {
  document.querySelectorAll('.fsb').forEach(b => { b.innerHTML = fsLabel(); });
  document.querySelectorAll('.fscorner').forEach(b => { b.innerHTML = FS_ICON(fsOn()); b.setAttribute('aria-label', fsOn() ? 'Leave full screen' : 'Full screen'); });
}));

export class UI {
  constructor(G) {
    this.G = G;
    this.hud = $('#hud'); this.scr = $('#screens');
    if (isTouch()) document.body.classList.add('touch');
    this.build();
    this.applySize();
    addEventListener('resize', () => { this.applySize(); this.applyLayout(); this.checkRotate(); });
    this.checkRotate();
  }
  build() {
    const h = this.hud;
    h.innerHTML = '';
    // ---- shared
    this.pauseBtn = el('button', 'ctl', ''); this.pauseBtn.id = 'pauseBtn'; this.pauseBtn.setAttribute('aria-label', 'Pause'); h.appendChild(this.pauseBtn);
    this.pauseBtn.addEventListener('click', e => { e.stopPropagation(); S.click(); this.G.pause(); });
    this.toastEl = el('div', '', ''); this.toastEl.id = 'toast'; h.appendChild(this.toastEl);
    // ---- flight
    const f = this.fl = el('div', ''); f.id = 'flightHud'; h.appendChild(f);
    this.easyBtn = el('button', 'ctl', '<span class="sw"></span>EASY'); this.easyBtn.id = 'easyBtn'; this.easyBtn.dataset.id = 'easy'; f.appendChild(this.easyBtn);
    this.easyBtn.addEventListener('click', e => { e.stopPropagation(); S.click(); this.G.toggleEasy(); });
    this.list = el('div', 'paper panel', ''); this.list.id = 'list'; f.appendChild(this.list);
    this.meters = el('div', '', `<div class="meter" id="magicM"><span class="ico">${ICON.candy}</span><span class="bar"><i></i></span></div><div class="meter" id="boostM"><span class="ico">${ICON.deer}</span><span class="bar"><i></i></span></div>`);
    this.meters.id = 'meters'; f.appendChild(this.meters);
    this.magicBar = $('#magicM i', this.meters); this.boostBar = $('#boostM i', this.meters); this.magicM = $('#magicM', this.meters);
    this.arrowEl = el('div', '', '<svg viewBox="0 0 24 24"><path d="M12 2 22 20 12 15 2 20z" fill="#ffd34a" stroke="#5a2a00" stroke-width="1.5"/></svg>'); this.arrowEl.id = 'arrow'; f.appendChild(this.arrowEl);
    this.reticleEl = el('div'); this.reticleEl.id = 'reticle'; h.appendChild(this.reticleEl);
    this.knobEl = el('div'); this.knobEl.id = 'knob'; h.appendChild(this.knobEl);
    this.mini = el('canvas', 'panel', ''); this.mini.id = 'mini'; this.mini.setAttribute('aria-label', 'Map'); f.appendChild(this.mini);
    this.mini.addEventListener('click', e => { e.stopPropagation(); this.G.maps.openTown(); });
    this.qchip = el('div', 'chip', ''); this.qchip.id = 'qchip'; this.qchip.style.cssText = 'left:50%;top:calc(12px + var(--st));transform:translateX(-50%)'; this.qchip.hidden = true; f.appendChild(this.qchip);
    const orn = (id, cls, icon, label, parent) => { const b = el('button', 'orn ctl ' + cls, `${ICON[icon] || ''}<span>${label}</span>`); b.id = id; b.dataset.id = id; parent.appendChild(b); return b; };
    this.boostBtn = orn('boostBtn', 'gold', 'boost', 'BOOST', f);
    this.rollBtn = orn('rollBtn', 'blue', 'roll', 'ROLL', f);
    this.dashBtn = orn('dashBtn', 'candy', 'dash', 'DASH', f);
    this.brakeBtn = orn('brakeBtn', '', 'brake', 'SLOW', f); this.brakeBtn.style.setProperty('--c1', '#9aa0c8'); this.brakeBtn.style.setProperty('--c2', '#3a3f70');
    this.dropBtn = orn('dropBtn', 'green', 'drop', 'DROP', f);
    this.hold = {
      boost: holdButton(this.boostBtn), brake: holdButton(this.brakeBtn),
      roll: holdButton(this.rollBtn, () => this.G.press('roll')), dash: holdButton(this.dashBtn, () => this.G.press('dash')), drop: holdButton(this.dropBtn, () => this.G.press('drop')),
    };
    this.bubbleEl = el('div', 'panel', ''); this.bubbleEl.id = 'bubble'; this.bubbleEl.hidden = true; h.appendChild(this.bubbleEl);
    // ---- house
    const hh = this.hh = el('div', ''); hh.id = 'houseHud'; h.appendChild(hh);
    this.tasksEl = el('div', 'paper panel', ''); this.tasksEl.id = 'tasks'; hh.appendChild(this.tasksEl);
    this.houseTop = el('div', '', `<canvas id="glass" width="112" height="168"></canvas><div id="noiseM"><span class="lbl">NOISE</span><span class="pips">${'<i></i>'.repeat(10)}</span></div>`);
    this.houseTop.id = 'houseTop'; hh.appendChild(this.houseTop);
    this.glass = $('#glass', this.houseTop); this.noiseEl = $('#noiseM', this.houseTop); this.pips = [...this.noiseEl.querySelectorAll('i')];
    this.actBtn = orn('actBtn', 'gold', 'gift', 'GIFTS', hh);
    this.hold.act = holdButton(this.actBtn, () => this.G.press('act'));
    this.rushBtn = orn('rushBtn', 'green', 'rush', 'ELF RUSH', hh); this.rushBtn.style.setProperty('--d', '96px');
    this.hold.rush = holdButton(this.rushBtn, () => this.G.press('rush'));
    this.elfBtns = [0, 1, 2, 3].map(i => { const b = orn('elf' + i, 'green elfb', ELF_ICONS[i], NAMES.elves[i].toUpperCase(), hh); b.insertAdjacentHTML('beforeend', '<span class="uses">1</span>'); holdButton(b, () => this.G.press('elf', i)); return b; });
    this.tipBtn = el('button', 'orn ctl blue', `${ICON.tiptoe}<span>TIPTOE</span>`); this.tipBtn.id = 'tipBtn'; this.tipBtn.dataset.id = 'tipBtn';
    this.tipBtn.style.cssText = '--d:96px;left:calc(22px + var(--sl));bottom:calc(26px + var(--sb))';
    hh.appendChild(this.tipBtn);
    this.tipBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.G.toggleTiptoe(); });
    this.hideCue = el('div', '', 'HIDE!'); this.hideCue.id = 'hideCue'; this.hideCue.hidden = true; hh.appendChild(this.hideCue);
    this.mode(null);
  }
  mode(m) {
    this.hud.dataset.mode = m || '';
    this.fl.hidden = m !== 'flight';
    this.hh.hidden = m !== 'house';
    this.pauseBtn.hidden = !(m === 'flight' || m === 'house');
    this.bubbleEl.hidden = true;
    this.curMode = m;
    this.applyLayout();
  }
  applySize() {
    const k = { S: 0.82, M: 1, L: 1.18 }[this.G.save.settings.size] || 1;
    // phones and small windows: the buttons shrink with the screen (by its height
    // when sideways, by its width when upright), so every one stays on it
    // --u scales the HUD panels in the corners, --bs the round buttons. A phone in
    // Safari (bars, notch, maybe zoomed text) can leave only about 320 x 560
    // upright or 590 x 260 sideways, so both follow the screen's size.
    const W = innerWidth, H = innerHeight, port = H > W;
    const u = Math.min(1, Math.max(0.55, port ? Math.min(W / 400, H / 780) : Math.min(H / 430, W / 900)));
    const small = u >= 1 ? 1 : Math.max(0.56, u * (port ? 0.85 : 0.8));
    document.documentElement.style.setProperty('--u', u.toFixed(3));
    document.documentElement.style.setProperty('--bs', (k * small).toFixed(3));
  }
  checkRotate() {
    // phones play upright or sideways now: clear the old turn-sideways card
    const r = $('#rotate'); if (r) r.remove();
    document.body.classList.toggle('phone', isTouch() && Math.min(screen.width, screen.height) < 600);
    document.body.classList.toggle('upright', innerHeight > innerWidth);
  }
  // ---------------------------------------------------------------- flight
  setMini(on) { this.mini.hidden = !on; }
  setEasy(on) { this.easyBtn.classList.toggle('on', !!on); }
  setMeters(magic, boost, dashReady) {
    this.magicBar.style.width = Math.round(magic * 100) + '%'; this.boostBar.style.width = Math.round(boost * 100) + '%';
    this.magicM.classList.toggle('full', magic >= 1);
  }
  setFlightButtons(o) {
    this.dashBtn.hidden = !o.dash; this.dashBtn.classList.toggle('ready', !!o.dash);
    this.dropBtn.hidden = !o.drop;
    this.boostBtn.classList.toggle('off', o.boostEmpty);
  }
  renderList(items, head, mini) {
    const l = this.list;
    l.classList.toggle('mini', !!mini);
    l.innerHTML = `<div class="hd"><span class="town">${head.title}</span><span class="count">${head.count}</span></div><ul>${items.map((it, i) =>
      `<li data-i="${i}" class="${it.done ? 'done' : ''} ${it.sel ? 'sel' : ''} ${it.quest ? 'quest' : ''} ${it.isNew ? 'new' : ''}"><span class="bx"></span><span class="nm">${it.label}</span>${it.stars != null ? `<span class="st">${'★'.repeat(it.stars)}</span>` : ''}</li>`).join('')}</ul>`;
    $('.hd', l).addEventListener('click', e => { e.stopPropagation(); S.page(); this.G.toggleList(); });
    l.querySelectorAll('li').forEach(li => li.addEventListener('click', e => { e.stopPropagation(); S.page(); this.G.pickTarget(+li.dataset.i); }));
  }
  arrow(x, y, ang, on) {
    const a = this.arrowEl; a.style.display = on ? 'block' : 'none'; if (!on) return;
    // keep clear of the paper list in the corner
    const lr = !this.list.hidden && this.list.getBoundingClientRect();
    if (lr && x > lr.left - 20 && x < lr.right + 20 && y > lr.top - 20 && y < lr.bottom + 20) { if (y < lr.bottom) x = lr.right + 34; else y = lr.bottom + 34; }
    a.style.left = x + 'px'; a.style.top = y + 'px'; a.style.transform = `rotate(${ang}rad)`;
  }
  questChip(text) { if (!text) { this.qchip.hidden = true; return; } this.qchip.hidden = false; if (this.qchip._t !== text) { this.qchip._t = text; this.qchip.textContent = text; } }
  reticle(x, y, on) { const r = this.reticleEl; r.classList.toggle('on', !!on); this.knobEl.classList.remove('on'); if (on) { r.style.width = r.style.height = r.style.marginLeft = r.style.marginTop = ''; r.style.left = x + 'px'; r.style.top = y + 'px'; } }
  // the steering stick: a ring where the thumb landed, a dot under the thumb
  stick(ox, oy, x, y, k) {
    const r = this.reticleEl, n = this.knobEl, on = k > 0;
    r.classList.toggle('on', on); n.classList.toggle('on', on);
    if (!on) return;
    const d = Math.round(k * 2);
    r.style.width = r.style.height = d + 'px'; r.style.marginLeft = r.style.marginTop = -d / 2 + 'px';
    r.style.left = ox + 'px'; r.style.top = oy + 'px';
    n.style.left = x + 'px'; n.style.top = y + 'px';
  }
  toast(text, sec = 2.2) {
    const t = this.toastEl; t.textContent = text; t.classList.add('on');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), sec * 1000);
  }
  bubble(html, btn, fn, face) {
    const b = this.bubbleEl; b.hidden = false;
    b.innerHTML = `${face ? '<canvas width="112" height="112"></canvas>' : ''}<span>${html}</span>${btn ? `<button class="btn green small">${btn}</button>` : ''}`;
    if (face) face($('canvas', b));
    if (btn) $('button', b).addEventListener('click', e => { e.stopPropagation(); S.click(); fn && fn(); });
  }
  hideBubble() { this.bubbleEl.hidden = true; }
  // ---------------------------------------------------------------- house
  renderTasks(title, tasks) {
    this.tasksEl.innerHTML = `<div class="town">${title}</div><ul>${tasks.map(t => `<li class="${t.done ? 'done' : ''} ${t.locked ? 'locked' : ''}"><span class="bx"></span><span class="ic">${ICON[t.icon]}</span><span class="nm">${t.label}</span></li>`).join('')}</ul>`;
  }
  setAct(label, icon, on, calm) {
    const b = this.actBtn;
    if (b._l !== label || b._i !== icon) { b._l = label; b._i = icon; b.innerHTML = `${ICON[icon] || ICON.gift}<span>${label}</span>`; }
    b.classList.toggle('off', !on);
    b.classList.toggle('ready', !!on && !calm && label !== '');
  }
  setElves(have, used, rush) {
    this.elfBtns.forEach((b, i) => { b.hidden = i >= have; b.classList.toggle('off', !!used[i]); $('.uses', b).textContent = used[i] ? '0' : '1'; });
    this.rushBtn.hidden = !rush; this.rushBtn.classList.toggle('ready', !!rush);
  }
  setTiptoe(on) { this.tipBtn.classList.toggle('ready', !!on); this.tipBtn.style.setProperty('--c1', on ? '#7affb0' : '#5ab0ff'); this.tipBtn.style.setProperty('--c2', on ? '#0f7a3a' : '#173a8e'); }
  setNoise(v, warn) {
    const n = Math.round(v * 10);
    this.pips.forEach((p, i) => { p.style.background = i < n ? (i < 4 ? '#4cd06e' : i < 7 ? '#ffd040' : '#ff5040') : ''; });
    this.noiseEl.classList.toggle('warn', !!warn);
  }
  drawGlass(frac, t, paused) {
    // an hourglass with real falling sand
    const c = this.glass, x = c.getContext('2d'), W = c.width, H = c.height;
    x.clearRect(0, 0, W, H);
    const top = 14, mid = H / 2, bot = H - 14, cx = W / 2, hw = W * 0.36;
    x.fillStyle = '#7a4a24'; x.fillRect(6, 2, W - 12, 12); x.fillRect(6, H - 14, W - 12, 12);
    x.fillStyle = '#5a3218'; x.fillRect(10, 14, 6, H - 28); x.fillRect(W - 16, 14, 6, H - 28);
    const shape = new Path2D(); shape.moveTo(cx - hw, top); shape.lineTo(cx + hw, top); shape.quadraticCurveTo(cx + hw, mid - 16, cx + 5, mid); shape.quadraticCurveTo(cx + hw, mid + 16, cx + hw, bot); shape.lineTo(cx - hw, bot); shape.quadraticCurveTo(cx - hw, mid + 16, cx - 5, mid); shape.quadraticCurveTo(cx - hw, mid - 16, cx - hw, top); shape.closePath();
    x.fillStyle = 'rgba(200,220,255,0.18)'; x.fill(shape);
    x.save(); x.clip(shape);
    const sand = frac <= 0.25 ? '#ff7050' : '#ffc84a';
    x.fillStyle = sand;
    const topH = (mid - top - 6) * frac; x.fillRect(0, mid - 6 - topH, W, topH + 6 * frac);
    const botH = (bot - mid - 4) * (1 - frac); x.beginPath(); x.moveTo(cx - hw, bot); x.lineTo(cx + hw, bot); x.lineTo(cx + hw, bot - botH * 0.7); x.quadraticCurveTo(cx, bot - botH * 1.25 - 2, cx - hw, bot - botH * 0.7); x.fill();
    if (frac > 0 && frac < 1 && !paused) { x.fillRect(cx - 1.5, mid - 2, 3, bot - mid - botH); for (let i = 0; i < 6; i++) { const yy = mid + ((t * 120 + i * 17) % (bot - mid - botH)); x.fillRect(cx - 2 + Math.sin(i * 7 + t * 9), yy, 2, 2); } }
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 3; x.stroke(shape);
  }
  // ---------------------------------------------------------------- screens
  clearScreens() { this.scr.innerHTML = ''; }
  screen(html, id, cls = 'screen') { const s = el('div', cls, html); if (id) s.id = id; this.scr.appendChild(s); return s; }
  loading(p) { const i = $('#loading .loadbar i'); if (i) i.style.width = Math.round(p * 100) + '%'; }
  // ---------------------------------------------------------------- full screen
  fsWanted() { return !standalone() && (fsCan() || IPHONE); }
  toggleFull() {
    const d = document, root = d.documentElement, fail = () => this.fsHelp();
    try {
      if (fsOn()) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      if (!fsCan()) { fail(); return; }
      if (root.requestFullscreen) { const r = root.requestFullscreen({ navigationUI: 'hide' }); if (r && r.catch) r.catch(fail); }
      else { root.webkitRequestFullscreen(); setTimeout(() => { if (!fsOn()) fail(); }, 600); }
    } catch (e) { fail(); }
  }
  fsHelp() {
    this.card({
      title: 'Full screen',
      html: IPHONE
        ? '<p>iPhone Safari can\'t make a web page fill the screen. To play with no browser bars: tap the Share button, then <b>Add to Home Screen</b>, and start Christmas Dash from its new icon.</p><p class="small">The icon keeps its own saved games and Hall of Fame, separate from Safari\'s.</p>'
        : '<p>This browser won\'t let the game go full screen. Try opening it in a tab of its own.</p>',
      buttons: [{ label: 'OK', cls: 'green' }],
    });
  }
  // a button for the Paused menus
  fsBtn() { return { label: fsLabel(), cls: 'ghost fsb', keep: true, fn: () => this.toggleFull() }; }
  title(o) {
    this.clearScreens();
    const s = this.screen(`${this.fsWanted() ? `<button class="fscorner" aria-label="${fsOn() ? 'Leave full screen' : 'Full screen'}">${FS_ICON(fsOn())}</button>` : ''}<h1 class="title-type">${NAMES.game}</h1><div class="go">
      <button class="btn gold play quick">⚡ QUICK DASH</button>
      <div class="qtown"><button class="arw" data-a="prevTown" aria-label="Other town">◀</button><span><b>${o.town}</b><small>${o.best}</small></span><button class="arw" data-a="nextTown" aria-label="Other town">▶</button></div>
      <div class="row main"><button class="btn green tb" data-a="story"><b>📖 Story</b><small>${o.storyLine}</small></button><button class="btn ghost tb" data-a="games"><b>🎮 Games</b><small>Races &amp; more</small></button><button class="btn ghost tb" data-a="together"><b>🤝 Together</b><small>With Mrs. Claus</small></button></div>
      <div class="row"><button class="btn small ghost" data-a="fame">🏆 Hall of Fame</button><button class="btn small ghost" data-a="book">📖 Book</button>${o.any ? '<button class="btn small ghost" data-a="sleighs">💾 Saved games</button>' : ''}<button class="btn small ghost" data-a="settings">Settings</button></div>
      <div class="kbd">Click or press Enter · works with a game controller too</div></div>
      <button class="secretsled" aria-label="Something in the snow"><span class="drift"></span>${SLED_SVG}<i class="tw">✦</i><i class="tw t2">✦</i><span class="bub"></span></button>${o.rocket ? `<button class="secretrocket" aria-label="Something in the snow"><span class="drift"></span>${ROCKET_SVG}<i class="fz"></i><i class="tw">✦</i><i class="tw t2">✦</i><span class="bub"></span></button>` : ''}`, 'title');
    $('.play', s).addEventListener('click', e => { e.stopPropagation(); S.click(); o.quick(); });
    const fc = $('.fscorner', s); if (fc) fc.addEventListener('click', e => { e.stopPropagation(); S.click(); this.toggleFull(); });
    s.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); S.click(); o[b.dataset.a](); }));
    // a sled poking out of a snowdrift: tap it, tap it again, and once more...
    const sl = $('.secretsled', s), bub = $('.bub', sl); let taps = 0, tt = 0;
    const speak = (bub, t) => { bub.textContent = t; bub.classList.remove('on'); void bub.offsetWidth; bub.classList.add('on'); }, say = t => speak(bub, t);
    // and around New Year a firework rocket: light the fuse, fan it, and off it goes
    const rk = $('.secretrocket', s);
    if (rk) {
      const rb = $('.bub', rk); let n = 0;
      rk.addEventListener('click', e => {
        e.stopPropagation(); if (n >= 3) return; n++;
        rk.classList.remove('wob1', 'wob2'); void rk.offsetWidth;
        if (n === 1) { rk.classList.add('wob1', 'lit'); S.sparkle(null, 1); S.jingle(null, 0.6, 3); speak(rb, 'Tap again!'); }
        else if (n === 2) { rk.classList.add('wob2', 'lit2'); S.sparkle(null, 1.4); S.boing(null); speak(rb, 'Once more!'); }
        else {
          rk.classList.add('gone'); rb.classList.remove('on'); S.rocket(null, 1);
          const b = rk.getBoundingClientRect(), f = el('div', 'rkburst', Array.from({ length: 26 }, (_, i) => `<i style="--a:${i * 360 / 13 + (i % 2) * 14}deg;--r:${i % 2 ? 70 : 120}px;--c:${['#ffd040', '#ff60b8', '#60d0ff', '#ffffff', '#b080ff'][i % 5]}"></i>`).join(''));
          f.style.left = b.left + b.width / 2 + 'px'; f.style.top = Math.max(70, b.top - innerHeight * 0.55) + 'px'; rk.style.setProperty('--up', Math.min(0, Math.max(70, b.top - innerHeight * 0.55) - b.top - 30) + 'px');
          setTimeout(() => { if (rk.isConnected) { s.appendChild(f); S.firework(null); } }, 620); setTimeout(() => o.rocket(), 1250);
        }
      });
    }
    sl.addEventListener('click', e => {
      e.stopPropagation(); const now = performance.now(); if (now - tt > 4000) taps = 0; tt = now; taps++;
      sl.classList.remove('wob1', 'wob2'); void sl.offsetWidth;
      if (taps === 1) { sl.classList.add('wob1'); S.jingle(null, 0.8, 4); say('Tap again!'); }
      else if (taps === 2) { sl.classList.add('wob2'); S.jingle(null, 1.2, 7); S.boing(null); say('Once more!'); }
      else { sl.classList.add('gone'); bub.classList.remove('on'); S.whee(); setTimeout(() => o.sled(), 450); }
    });
    // on an upright phone the bottom corner is full of buttons: the sled sits in the snowy picture instead, just above QUICK DASH
    const place = () => {
      if (!sl.isConnected) { removeEventListener('resize', place); return; }
      if (innerWidth < 600 && innerHeight > innerWidth) {
        const q = $('.play', s).getBoundingClientRect(), b = s.getBoundingClientRect();
        sl.style.top = Math.max(6, q.top - b.top - 80) + 'px'; sl.style.bottom = 'auto';
        if (rk) { rk.style.top = Math.max(6, q.top - b.top - 110) + 'px'; rk.style.bottom = 'auto'; }
      } else { sl.style.top = ''; sl.style.bottom = ''; if (rk) { rk.style.top = ''; rk.style.bottom = ''; } }
    };
    requestAnimationFrame(place); setTimeout(place, 400); addEventListener('resize', place);
    return s;
  }
  // names for the Hall of Fame: the ones used before, or a new one
  namePicker(cur, label = 'Who flew?', extra = []) {
    const names = [...new Set([...(this.G.hofNames ? this.G.hofNames() : []), ...extra])];
    return `<div class="names"><span class="nl">${label}</span>${names.map(n => `<button class="nm ${n === cur ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}<button class="nm new" data-new="1">+ New name</button></div>`;
  }
  wireNamePicker(c, set) {
    const box = c.querySelector('.names'); if (!box) return;
    const sel = b => { box.querySelectorAll('.nm').forEach(x => x.classList.toggle('on', x === b)); };
    box.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); S.click(); sel(b); set(b.dataset.n); }));
    const nb = box.querySelector('[data-new]');
    nb.addEventListener('click', e => {
      e.stopPropagation(); S.click();
      const inp = el('input', 'nmin'); inp.maxLength = 14; inp.placeholder = 'Name'; inp.autocapitalize = 'words'; inp.enterKeyHint = 'done';
      nb.replaceWith(inp); inp.focus();
      let took = false;
      const take = () => { if (took) return; const v = inp.value.replace(/[<>&"']/g, '').trim().slice(0, 14); if (!v) return; took = true; const b = el('button', 'nm on', v); b.dataset.n = v; box.querySelectorAll('.nm').forEach(x => x.classList.remove('on')); inp.replaceWith(b); b.addEventListener('click', ev => { ev.stopPropagation(); sel(b); set(v); }); set(v); };
      inp.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') take(); });
      inp.addEventListener('input', () => set(inp.value.replace(/[<>&"']/g, '').trim().slice(0, 14)));
      inp.addEventListener('blur', take);
    });
  }
  // the games menu: races, mini games, each with its best score
  games(o) {
    const fmtBest = g => g.best ? `<span class="gb">🏆 ${g.bestText || g.best.s} · ${g.best.n}</span>` : '';
    const w = this.card({
      title: 'Games',
      html: `<div class="games">${o.games.map(g => `<div class="game ${g.locked ? 'locked' : ''}"><span class="gi">${g.icon}</span><div class="gt"><b>${g.locked ? '🔒 ' : ''}${g.name}</b><span>${g.locked ? g.how : g.what}</span>${g.locked ? '' : fmtBest(g)}</div><div class="gp">${g.locked ? '' : (g.towns ? [0, 1, 2].map(t => `<button class="btn small ${t === 0 ? 'green' : 'ghost'}" data-g="${g.k}" data-t="${t}">${['Coast', 'Peaks', 'Country'][t]}</button>`).join('') : `<button class="btn small green" data-g="${g.k}">Play</button>`) + (g.turns ? `<button class="btn small gold" data-g="${g.k}" data-turns="1">2 players</button>` : '')}</div></div>`).join('')}</div>`,
      buttons: [{ label: 'Back', cls: 'ghost', fn: o.back }],
    });
    w.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); S.click(); w.remove(); o.play(b.dataset.g, { town: b.dataset.t != null ? +b.dataset.t : undefined, turns: !!b.dataset.turns }); }));
    return w;
  }
  // the big 3, 2, 1, GO! in the middle of the screen
  countdown(text) {
    const c = el('div', 'count', text); this.hud.appendChild(c);
    setTimeout(() => c.remove(), 900);
  }
  // a little "+100" that floats up from a spot in the world
  pop(text, at, cls = '') {
    const cam = this.G.flight && this.G.flight.camera; if (!cam || !at) return;
    const v = at.clone().project(cam); if (v.z > 1 || v.z < -1) return;
    const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
    if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) return;
    const p = el('div', 'pop ' + cls, text); p.style.left = x + 'px'; p.style.top = y + 'px'; this.hud.appendChild(p);
    setTimeout(() => p.remove(), 1100);
  }
  // the three saved games (save slots)
  slots(o) {
    const w = this.card({
      title: 'Saved games',
      html: `<div class="slots">${o.slots.map((sl, i) => `<div class="slot ${i === o.current ? 'cur' : ''}"><div class="sl-n">${i + 1}</div><div class="sl-i">${sl ? `<b>${sl.head.replace(/^Game \d · /, '')}</b><span>${sl.sub}</span>` : '<b>Empty</b><span>Start a new Christmas Eve</span>'}</div><div class="sl-b"><button class="btn small green" data-p="${i}">${sl ? 'Play' : 'New'}</button>${sl ? `<button class="btn small ghost" data-e="${i}">Erase</button>` : ''}</div></div>`).join('')}</div>`,
      buttons: [{ label: 'Back', cls: 'ghost', fn: o.back }],
    });
    w.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); S.click(); w.remove(); o.pick(+b.dataset.p); }));
    w.querySelectorAll('[data-e]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); S.click(); w.remove(); o.erase(+b.dataset.e); }));
    return w;
  }
  levelPick(o) {
    const w = this.card({
      title: 'A new night',
      html: `<p>How tricky should Christmas Eve be?</p><div class="levels">${Object.entries(LEVELS).map(([k, l]) => `<button class="lvl ${k}" data-l="${k}"><b>${l.name}</b><span>${l.what}</span></button>`).join('')}</div><p class="small">This game keeps the same setting all night.</p>`,
      buttons: [{ label: 'Back', cls: 'ghost', fn: o.back }],
    });
    w.querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); S.click(); w.remove(); o.pick(b.dataset.l); }));
    return w;
  }
  // a page of the story, at the bottom of the screen over a picture set up in the 3D world
  story(o) {
    let s = $('#story');
    if (!s) s = this.screen('', 'story', 'screen storyscreen');
    const st = this.G.settings;
    s.innerHTML = `<div class="storypage"><p class="sp-text">${o.text}</p><div class="sp-row"><button class="sp-read ${st.read ? 'on' : ''}">🔊 <span>Read to me</span></button><span class="sp-dots">${Array.from({ length: o.n }, (_, i) => i === o.i ? '●' : '○').join(' ')}</span>${o.skip ? '<button class="sp-skip">Skip</button>' : ''}<button class="btn small green sp-next">${o.last ? 'Let\'s go!' : 'Next ›'}</button></div></div>`;
    S.page();
    if (st.read) this.speak(o.text);
    $('.sp-next', s).addEventListener('click', e => { e.stopPropagation(); S.click(); this.hush(); o.next(); });
    $('.sp-read', s).addEventListener('click', e => { e.stopPropagation(); st.read = !st.read; e.currentTarget.classList.toggle('on', st.read); this.G.persist(); if (st.read) this.speak(o.text); else this.hush(); });
    if (o.skip) $('.sp-skip', s).addEventListener('click', e => { e.stopPropagation(); S.click(); this.hush(); o.skip(); });
  }
  endStory() { const s = $('#story'); if (s) s.remove(); this.hush(); }
  chapter(o) {
    const w = this.card({ html: `<div class="chap"><div class="ch-num">${o.title}</div><h2>${o.name}</h2><p>${o.text}</p></div>`, buttons: [{ label: 'Let\'s go!', cls: 'green', fn: () => { this.hush(); o.go(); } }] });
    if (this.G.settings.read) this.speak(`${o.title}. ${o.name}. ${o.text}`);
    return w;
  }
  storyCard(o) {
    const w = this.card({ title: o.title, html: `<canvas class="deerface" width="160" height="160"></canvas><p>${o.text}</p>`, buttons: [{ label: 'Hooray!', cls: 'green', fn: () => { this.hush(); o.go(); } }], onShow: c => drawDeerFace($('.deerface', c), o.deer) });
    if (this.G.settings.read) this.speak(o.text);
    return w;
  }
  // ---------------------------------------------------------------- reading aloud (the device's own voice)
  primeSpeech() { try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {} }
  speak(text) {
    try {
      if (!window.speechSynthesis) return; speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/<[^>]+>/g, '')); u.rate = 0.92; u.pitch = 1.05;
      const v = speechSynthesis.getVoices().find(v => /^en(-|_)/i.test(v.lang) && /female|samantha|karen|moira|serena|google uk/i.test(v.name)) || speechSynthesis.getVoices().find(v => /^en/i.test(v.lang));
      if (v) u.voice = v; speechSynthesis.speak(u);
    } catch (e) {}
  }
  hush() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }
  // ---------------------------------------------------------------- the elf workshop
  workshop(o) {
    const G = this.G;
    const w = this.card({ title: 'Elf Workshop', html: '<div class="shop"></div>', buttons: [{ label: 'Done', cls: 'green', fn: o.close }] });
    const box = $('.shop', w);
    const render = (note = '') => {
      const sv = G.save;
      box.innerHTML = `<div class="purse">🍬 <b>${sv.canes}</b> candy canes</div>
        <div class="ups">${UPGRADES.map(u => { const lv = sv.upgrades[u.k] || 0, max = lv >= u.cost.length, cost = u.cost[lv]; return `<div class="up"><span class="uic">${ICON[u.icon] || ''}</span><div class="ut"><b>${u.name}</b><span>${u.what}</span><i class="pips">${u.cost.map((_, j) => `<em class="${j < lv ? 'on' : ''}"></em>`).join('')}</i></div><button class="btn small ${max ? 'ghost' : 'gold'}" data-buy="${u.k}" ${max || sv.canes < cost ? 'disabled' : ''}>${max ? 'All done' : `${cost} 🍬`}</button></div>`; }).join('')}</div>
        <h3>Sleigh paint</h3><div class="paints">${Object.entries(PAINTS).map(([k, p]) => { const have = sv.paints.includes(k); return `<button class="paint ${sv.paint === k ? 'on' : ''} ${have ? '' : 'locked'}" data-paint="${k}" style="--b:${p.body};--t:${p.trim};--s:${p.stripe || p.dark}"><i></i><span>${have ? p.name : '🔒 ' + p.name}</span></button>`; }).join('')}</div>
        <p class="note">${note || 'Collect candy canes while you fly and earn stars in houses. Find snow globes for new paints.'}</p>`;
      box.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const k = b.dataset.buy; if (o.buy(k)) render(`${UPGRADES.find(u => u.k === k).name}: the elves fixed it up!`); }));
      box.querySelectorAll('[data-paint]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const k = b.dataset.paint; if (o.paint(k)) render(`${PAINTS[k].name}: looking good!`); else render(`🔒 ${PAINTS[k].name}: ${PAINTS[k].how}.`); }));
    };
    render();
    return w;
  }
  // ---------------------------------------------------------------- moving around menus with a controller (or Enter)
  padMenu(b, direct) {
    const screens = [...this.scr.children].filter(x => x.id !== 'loading' && x.style.display !== 'none' && x.getClientRects().length);
    const top = screens[screens.length - 1]; if (!top) return false;
    const btns = [...top.querySelectorAll('button')].filter(x => !x.disabled && x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
    if (!btns.length) return false;
    let cur = btns.includes(this.padFocus) ? this.padFocus : null;
    const focus = x => { if (this.padFocus) this.padFocus.classList.remove('padfocus'); this.padFocus = x; x.classList.add('padfocus'); try { x.scrollIntoView({ block: 'nearest' }); } catch (e) {} };
    // the obvious choice on this screen: the big button, the next page, or the only green one
    const greens = btns.filter(x => x.classList.contains('green'));
    const def = top.querySelector('.play, .sp-next') || (greens.length === 1 ? greens[0] : null);
    if (b >= 12 && b <= 15) {
      if (!cur) { cur = def || btns[0]; focus(cur); if (!def) return true; }
      const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dir = { 12: [0, -1], 13: [0, 1], 14: [-1, 0], 15: [1, 0] }[b];
      let best = null, bs = 1e9;
      btns.forEach(x => { if (x === cur) return; const q = x.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy; const along = dx * dir[0] + dy * dir[1], across = Math.abs(dx * dir[1] - dy * dir[0]); if (along <= 4) return; const sc = along + across * 2.2; if (sc < bs) { bs = sc; best = x; } });
      if (best) { focus(best); S.click(); }
      return true;
    }
    if (b === 0) {
      if (cur) { cur.click(); return true; }
      if (def) { def.click(); return true; }
      if (direct) { btns[0].click(); return true; }
      focus(btns[0]); return true;
    }
    if (b === 1 || b === 9) { const back = btns.find(x => /^(back|done|keep going|keep it|back to flying|close)/i.test(x.textContent.trim())); if (back) back.click(); return true; }
    return true;
  }
  card(o) {
    const wrap = el('div', 'screen', ''); const dim = el('div', 'dim'); wrap.appendChild(dim);
    const c = el('div', 'card', `${o.title ? `<h2>${o.title}</h2>` : ''}${o.html || ''}<div class="btns">${(o.buttons || []).map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div>`);
    c.style.zIndex = 12; wrap.appendChild(c); this.scr.appendChild(wrap);
    c.querySelectorAll('.btns button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); S.click(); const bt = o.buttons[+b.dataset.i]; if (!bt.keep) wrap.remove(); bt.fn && bt.fn(); }));
    wrap.close = () => wrap.remove();
    if (o.onShow) o.onShow(c);
    return wrap;
  }
  stars(n) { return `<div class="stars">${[0, 1, 2].map(i => `<i data-s="${i}" style="background-image:${STAR_URL}"></i>`).join('')}</div>`; }
  popStars(root, n) { [0, 1, 2].forEach(i => setTimeout(() => { if (i < n) { root.querySelector(`[data-s="${i}"]`).classList.add('on'); S.star(i); } }, 350 + i * 380)); }
  settings(onClose) {
    const st = this.G.save.settings;
    const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(st[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const w = this.card({
      title: 'Settings',
      html: `<div style="text-align:left">
        <div class="setrow"><div><span class="lbl">Easy Flight</span><span class="note">Start every flight with Easy on: the sleigh flies itself to the house you pick.</span></div>${seg('easy', [[true, 'On'], [false, 'Off']])}</div>
        <div class="setrow"><div><span class="lbl">Steering</span><span class="note">How far your finger moves for a full turn. Higher turns more with less.</span></div><input class="dial" type="range" min="0.6" max="1.8" step="0.1" value="${st.sens}" data-k="sens"></div>
        <div class="setrow"><div><span class="lbl">Button size</span><span class="note">Makes the round buttons bigger or smaller.</span></div>${seg('size', [['S', 'S'], ['M', 'M'], ['L', 'L']])}</div>
        <div class="setrow"><div><span class="lbl">Move buttons</span><span class="note">Drag any button to where your thumbs like it. Saved separately for sideways and upright.</span></div><div class="seg"><button data-a="edit">Move</button><button data-a="reset">Reset</button></div></div>
        <div class="setrow"><div><span class="lbl">Little map</span><span class="note">The round map in the corner while flying. Tap it to see the whole town.</span></div>${seg('minimap', [[true, 'On'], [false, 'Off']])}</div>
        <div class="setrow"><div><span class="lbl">Read the story aloud</span><span class="note">The device reads every story page out loud.</span></div>${seg('read', [[true, 'On'], [false, 'Off']])}</div>
        <div class="setrow"><div><span class="lbl">Sound</span></div>${seg('sound', [[true, 'On'], [false, 'Off']])}</div>
        <div class="setrow"><div><span class="lbl">Music</span></div>${seg('music', [[true, 'On'], [false, 'Off']])}</div>
        <div class="setrow"><div><span class="lbl">Save game</span><span class="note">This game's deliveries, stars, reindeer, snow globes and candy canes. The game also saves by itself after every house, every find and every half minute. A house counts once Santa is back in the sleigh.</span><span class="note" data-k="saved">${savedLine(this.G.save.savedAt)}</span></div><div class="seg"><button data-a="save">Save now</button></div></div>
        <div class="setrow"><div><span class="lbl">Controls</span><span class="note">${isTouch() ? 'Put a thumb down anywhere on the sky and slide it to steer: the spot where it lands is the middle. In houses, put a thumb down and slide it to walk: a little to tiptoe, all the way to run. Tap something to walk over and use it.' : 'Fly: arrows or W A S D, Space boost, Z slow, F or Enter drop a present, X roll, C dash, M map, Q easy, Esc pause. Houses: arrows to walk, Shift tiptoe, Space use, 1-4 elves, R rush. Toy Wrap: 1-4 or A S D F.'} Game controller: left stick steers, hold A (or the right trigger) to boost and tap A to drop a present, B slow, X roll, Y dash, Back map, Start pause. In houses: push the stick gently to tiptoe, A use, B tiptoe, Y elf rush, bumpers and triggers for the elves. Toy Wrap: A green, B red, X blue, Y gold.</span></div></div>
        <div class="setrow"><div><span class="lbl">Erase this game</span><span class="note">Starts this game over. The other two saved games are kept.</span></div><div class="seg"><button data-a="erase">Erase</button></div></div>
      </div>`,
      buttons: [{ label: 'Done', cls: 'green', fn: onClose }],
    });
    const c = w.querySelector('.card');
    c.querySelectorAll('.seg[data-k]').forEach(sg => sg.querySelectorAll('button').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation(); S.click(); const k = sg.dataset.k; let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false;
      st[k] = v; sg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); this.G.applySettings();
    })));
    c.querySelector('.dial').addEventListener('input', e => { st.sens = parseFloat(e.target.value); this.G.applySettings(); });
    c.querySelector('[data-a="edit"]').addEventListener('click', e => { e.stopPropagation(); w.remove(); this.editLayout(onClose); });
    c.querySelector('[data-a="reset"]').addEventListener('click', e => { e.stopPropagation(); S.click(); st.layout = {}; this.G.applySettings(); this.applyLayout(true); this.toast('Buttons back where they started'); });
    c.querySelector('[data-a="save"]').addEventListener('click', e => {
      e.stopPropagation(); S.click(); const ok = this.G.saveNow();
      const ln = c.querySelector('[data-k="saved"]'); ln.textContent = ok ? savedLine(this.G.save.savedAt) : 'This device wouldn\'t let the game save.';
      const b = e.currentTarget; b.textContent = ok ? 'Saved ✓' : 'Try again'; setTimeout(() => { b.textContent = 'Save now'; }, 1600);
    });
    c.querySelector('[data-a="erase"]').addEventListener('click', e => {
      e.stopPropagation(); S.click(); w.remove();
      this.card({ title: 'Erase this game?', html: '<p>Every delivery, star, reindeer and snow globe in this game will be gone.</p>', buttons: [{ label: 'Keep it', cls: 'green', fn: onClose }, { label: 'Erase', fn: () => this.G.eraseSlot() }] });
    });
    return w;
  }
  // ---------------------------------------------------------------- layout editor
  layoutKey() { return innerWidth >= innerHeight ? 'land' : 'port'; }
  applyLayout(reset) {
    const lay = (this.G.save.settings.layout || {})[this.layoutKey()] || {};
    this.hud.querySelectorAll('.ctl').forEach(b => {
      const id = b.dataset.id || b.id; const p = lay[id];
      if (reset || !p) { b.style.left = b.style.top = ''; if (b.id !== 'tipBtn') { b.style.right = b.style.bottom = ''; } else { b.style.left = 'calc(22px + var(--sl))'; b.style.bottom = 'calc(26px + var(--sb))'; b.style.top = ''; b.style.right = ''; } return; }
      b.style.left = (p[0] * innerWidth - b.offsetWidth / 2) + 'px'; b.style.top = (p[1] * innerHeight - b.offsetHeight / 2) + 'px'; b.style.right = 'auto'; b.style.bottom = 'auto';
    });
  }
  editLayout(onDone) {
    const G = this.G, prevMode = this.curMode;
    document.body.classList.add('editing');
    // show both sets of controls so every button can be placed
    this.fl.hidden = false; this.hh.hidden = false;
    [this.dashBtn, this.dropBtn, this.rushBtn, ...this.elfBtns].forEach(b => b.hidden = false);
    this.list.style.visibility = this.tasksEl.style.visibility = 'hidden';
    const bar = el('div', '', '<b>Drag the buttons</b><button class="btn small green">Done</button>'); bar.id = 'editBar'; document.body.appendChild(bar);
    const st = G.save.settings; st.layout = st.layout || {}; const key = this.layoutKey(); st.layout[key] = st.layout[key] || {};
    const handlers = [];
    this.hud.querySelectorAll('.ctl').forEach(b => {
      let drag = null;
      const down = e => { e.preventDefault(); e.stopPropagation(); const r = b.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId }; try { b.setPointerCapture(e.pointerId); } catch (_) {} };
      const move = e => { if (!drag || e.pointerId !== drag.id) return; b.style.left = (e.clientX - drag.dx) + 'px'; b.style.top = (e.clientY - drag.dy) + 'px'; b.style.right = 'auto'; b.style.bottom = 'auto'; };
      const up = e => { if (!drag) return; drag = null; const r = b.getBoundingClientRect(); st.layout[key][b.dataset.id || b.id] = [(r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight]; };
      b.addEventListener('pointerdown', down, true); b.addEventListener('pointermove', move, true); b.addEventListener('pointerup', up, true);
      handlers.push(() => { b.removeEventListener('pointerdown', down, true); b.removeEventListener('pointermove', move, true); b.removeEventListener('pointerup', up, true); });
    });
    bar.querySelector('button').addEventListener('click', e => {
      e.stopPropagation(); S.click(); handlers.forEach(f => f()); bar.remove(); document.body.classList.remove('editing');
      this.list.style.visibility = this.tasksEl.style.visibility = '';
      G.applySettings(); this.mode(prevMode); G.refreshHud && G.refreshHud(); onDone && onDone();
    });
  }
}
function savedLine(at) {
  if (!at) return 'Not saved yet.';
  const d = new Date(at), today = new Date().toDateString() === d.toDateString();
  return 'Last saved ' + (today ? 'today' : d.toLocaleDateString([], { month: 'short', day: 'numeric' })) + ' at ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.';
}
// a little picture of an elf for cards and bubbles (drawn in 2D)
export function drawElfFace(c, o = {}) {
  const x = c.getContext('2d'), W = c.width;
  x.clearRect(0, 0, W, W);
  const s = W / 112;
  x.save(); x.scale(s, s);
  x.fillStyle = o.tunic || '#2a9a54'; x.beginPath(); x.ellipse(56, 104, 30, 18, 0, 0, Math.PI * 2); x.fill();
  if (o.scarf) { x.fillStyle = o.scarf; x.fillRect(32, 82, 48, 10); x.fillStyle = '#fff'; x.fillRect(40, 82, 6, 10); x.fillRect(56, 82, 6, 10); x.fillRect(72, 82, 6, 10); }
  x.fillStyle = '#f0bd98'; x.beginPath(); x.arc(56, 62, 24, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.moveTo(32, 58); x.lineTo(14, 48); x.lineTo(34, 68); x.fill(); x.beginPath(); x.moveTo(80, 58); x.lineTo(98, 48); x.lineTo(78, 68); x.fill();
  x.fillStyle = '#222'; x.beginPath(); x.arc(48, 62, 3, 0, 7); x.arc(64, 62, 3, 0, 7); x.fill();
  x.fillStyle = '#ec8a86'; x.beginPath(); x.arc(42, 70, 4, 0, 7); x.arc(70, 70, 4, 0, 7); x.fill();
  x.strokeStyle = '#8a3a2a'; x.lineWidth = 2.5; x.beginPath(); x.arc(56, 70, 7, 0.2, Math.PI - 0.2); x.stroke();
  if (o.freckles) { x.fillStyle = '#a85a3a'; [[44, 67], [47, 70], [41, 71], [68, 67], [65, 70], [71, 71]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 1.1, 0, 7); x.fill(); }); }
  x.fillStyle = '#fff'; x.fillRect(30, 40, 52, 9);
  x.fillStyle = o.hat || '#2a9a54'; x.beginPath(); x.moveTo(30, 41); x.lineTo(82, 41); x.lineTo(92, 6); x.closePath(); x.fill();
  x.fillStyle = '#f2b838'; x.beginPath(); x.arc(92, 7, 6, 0, 7); x.fill();
  x.restore();
}
// a reindeer's face for the card when one comes home (each a little different)
export function drawDeerFace(c, k = 4) {
  const x = c.getContext('2d'), W = c.width, s = W / 160; x.clearRect(0, 0, W, W); x.save(); x.scale(s, s);
  const fur = ['#a8743e', '#8a5a2e', '#b88a52', '#7a4a24'][k % 4], ant = '#e8d4a8';
  x.strokeStyle = ant; x.lineWidth = 7; x.lineCap = 'round';
  for (const d of [-1, 1]) { x.beginPath(); x.moveTo(80 + d * 22, 52); x.quadraticCurveTo(80 + d * 40, 30, 80 + d * 46, 8); x.moveTo(80 + d * 36, 32); x.lineTo(80 + d * 58, 26); x.moveTo(80 + d * 42, 18); x.lineTo(80 + d * 30, 6); x.stroke(); }
  x.fillStyle = fur; for (const d of [-1, 1]) { x.beginPath(); x.ellipse(80 + d * 40, 68, 16, 8, d * 0.5, 0, 7); x.fill(); }
  x.beginPath(); x.ellipse(80, 86, 34, 40, 0, 0, 7); x.fill();
  x.fillStyle = '#e8d0a8'; x.beginPath(); x.ellipse(80, 108, 22, 18, 0, 0, 7); x.fill();
  x.fillStyle = '#2a1a14'; x.beginPath(); x.ellipse(80, 98, 9, 7, 0, 0, 7); x.fill();
  x.fillStyle = '#1a1010'; for (const d of [-1, 1]) { x.beginPath(); x.arc(80 + d * 14, 76, 5, 0, 7); x.fill(); }
  x.fillStyle = '#fff'; for (const d of [-1, 1]) { x.beginPath(); x.arc(80 + d * 14 + 1.5, 74.5, 1.6, 0, 7); x.fill(); }
  x.strokeStyle = '#5a2a1a'; x.lineWidth = 2.5; x.beginPath(); x.arc(80, 110, 7, 0.3, Math.PI - 0.3); x.stroke();
  x.fillStyle = '#d42636'; x.fillRect(48, 122, 64, 12); x.fillStyle = '#f2c040'; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(56 + i * 16, 134, 5, 0, 7); x.fill(); }
  x.restore();
}
