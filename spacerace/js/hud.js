// Space Race: what's on the screen during a race: place, time, the road ahead,
// speed, boost, missiles and the touch buttons.
import { $, el, clamp, fmtT, ORD, num } from './util.js';
import { textSVG } from './font.js';
import { S } from './audio.js';
const I = { fire: '<path d="M6 32h18M6 24l10 8-10 8M30 32h28M44 26l14 6-14 6"/>', boost: '<path d="M14 12l18 20-18 20M32 12l18 20-18 20"/>', missile: '<path d="M32 6c7 8 8 18 8 30H24C24 24 25 14 32 6zM24 36l-9 12h9M40 36l9 12h-9M28 48l4 10 4-10"/>', view: '<path d="M6 32s10-16 26-16 26 16 26 16-10 16-26 16S6 32 6 32z"/><circle cx="32" cy="32" r="7"/>', pause: '<path d="M23 14v36M41 14v36"/>' };
export const icon = k => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">${I[k]}</svg>`;
// the boost meter: a ring in three parts, one for each boost saved up. It fills clockwise.
const arc = i => { const q = d => { const a = d * Math.PI / 180; return (50 + 46 * Math.sin(a)).toFixed(2) + ' ' + (50 - 46 * Math.cos(a)).toFixed(2); }; return `M${q(i * 120 + 5)}A46 46 0 0 1 ${q(i * 120 + 115)}`; };
const RING = `<svg class="ring" viewBox="0 0 100 100">${[0, 1, 2].map(i => `<path class="t" d="${arc(i)}"/>`).join('')}${[0, 1, 2].map(i => `<path class="f" pathLength="100" stroke-dasharray="0 300" d="${arc(i)}"/>`).join('')}</svg>`;
export class Hud {
  constructor(root, inp, on) {
    this.inp = inp; this.e = el('div', 'hud'); root.append(this.e); this.msgT = 0; this.last = {};
    this.e.innerHTML = `<div class="h-tl"><div class="h-place"></div><div class="h-time"></div></div>
      <div class="h-road"><span class="h-a"></span><div class="h-line"><i></i></div><span class="h-b"></span></div>
      <div class="h-tr"><button class="ib" data-k="view" aria-label="Change view">${icon('view')}</button><button class="ib" data-k="pause" aria-label="Pause">${icon('pause')}</button></div>
      <div class="h-zoo"></div><div class="h-msg"></div><div class="h-big"></div><div class="h-hint"></div><div class="h-warn">MISSILE BEHIND YOU</div>
      <div class="h-dash"><div class="h-spd"><b>000</b><span>thousand mph</span></div><div class="h-bst">${RING}${icon('boost')}</div><div class="h-ms"></div><div class="h-rk"><svg viewBox="0 0 24 28"><path d="M12 1l9 12-9 14L3 13zM3 13h18M12 1l-3 12 3 14M12 1l3 12-3 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg><b>0</b></div></div>
      <div class="h-stick"><i></i></div><div class="h-tags"></div>
      <div class="h-btns"><button class="tb b-fire" aria-label="Blast">${icon('fire')}<span>Blast</span></button><button class="tb b-boost" aria-label="Boost">${RING}${icon('boost')}<span>Boost</span></button><button class="tb b-mis" aria-label="Missile">${icon('missile')}<span>Missile</span></button></div>`;
    const hold = (q, k) => { const b = $(q, this.e); let id = null; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; try { b.setPointerCapture(id); } catch (_) {} b.classList.add('on'); if (k === 'fire') inp.btn.fire = true; else inp[k] = true; }); const up = e => { if (e.pointerId !== id) return; id = null; b.classList.remove('on'); if (k === 'fire') inp.btn.fire = false; }; ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, up)); b.addEventListener('contextmenu', e => e.preventDefault()); };
    hold('.b-fire', 'fire'); hold('.b-boost', 'boost'); hold('.b-mis', 'missile'); this.e.querySelectorAll('.ib').forEach(b => b.addEventListener('click', () => { S.ui(); on(b.dataset.k); })); this.bB = $('.b-boost', this.e); this.bD = $('.h-bst', this.e); this.arcs = [this.bB, this.bD].map(b => [...b.querySelectorAll('.f')]); this.bM = $('.b-mis', this.e); this.tg = {}; this.touch(false);
  }
  touch(on) { this.e.classList.toggle('touch', on); }
  show(on) { this.e.classList.toggle('show', on); if (!on) { this.set('.h-big', ''); this.set('.h-hint', ''); this.set('.h-msg', ''); this.last = {}; } }
  set(q, h) { if (this.last[q] !== h) { this.last[q] = h; $(q, this.e).innerHTML = h; } }
  begin(G) { // rivals' dots on the road strip, missiles, letters
    this.show(true); this.set('.h-a', G.C.from); this.set('.h-b', G.C.to); const L = $('.h-line', this.e); L.querySelectorAll('b').forEach(b => b.remove()); this.dots = G.cars.map(c => { const b = el('b', c === G.me ? 'me' : ''); b.style.color = c.p.glow; L.append(b); return b; }); $('.h-tags', this.e).innerHTML = ''; this.tg = {}; this.warn(false); this.letters(G.seen || 0, false); this.e.classList.toggle('solo', !G.C.rivals); this.e.classList.toggle('zoo', G.C.id === 'mercury');
  }
  letters(m, pop = true) { $('.h-zoo', this.e).classList.toggle('none', !m); this.set('.h-zoo', [...'ZOOZVE'].map((c, i) => `<i class="${m & (1 << i) ? 'on' : ''}">${c}</i>`).join('')); if (pop) { const z = $('.h-zoo', this.e); z.classList.remove('pop'); void z.offsetWidth; z.classList.add('pop'); } }
  big(txt, ms = 800, cls = '') { const b = $('.h-big', this.e); this.last['.h-big'] = null; b.className = 'h-big ' + cls; this.set('.h-big', txt ? textSVG(txt, { w: 0.62, slant: 0.12 }) : ''); clearTimeout(this.bt); if (txt) this.bt = setTimeout(() => this.set('.h-big', ''), ms); }
  msg(txt, small) { const m = $('.h-msg', this.e), d = el('div', small ? 'sm' : '', txt); m.append(d); while (m.children.length > 2) m.firstChild.remove(); setTimeout(() => d.remove(), 1500); this.last['.h-msg'] = null; }
  place(up) { const p = $('.h-place', this.e); p.classList.remove('up', 'down'); void p.offsetWidth; p.classList.add(up ? 'up' : 'down'); } // the big number jumps, so nothing has to cover the road
  dry() { const b = $('.h-bst', this.e); for (const q of [b, this.bB]) { q.classList.remove('dry'); void q.offsetWidth; q.classList.add('dry'); } } // tapped with no charge ready
  hint(t) { this.set('.h-hint', t || ''); }
  warn(on) { $('.h-warn', this.e).classList.toggle('on', on); }
  // A marker for every other car, always somewhere on the screen. In view: a chip over the car with a
  // line down to it. Out of view: at the edge with an arrow. Behind you: along the bottom, on the side they're on.
  measure() {
    const r = q => $(q, this.e).getBoundingClientRect(), W = innerWidth, H = innerHeight, t = this.e.classList.contains('touch'), c = { l: W, t: H }, u = parseFloat(getComputedStyle(this.e).getPropertyValue('--u')) || 1;
    if (t) for (const q of ['.b-fire', '.b-boost', '.b-mis']) { const b = r(q); c.l = Math.min(c.l, b.left); c.t = Math.min(c.t, b.top); }
    const d = r('.h-dash'), ins = this.e.classList.contains('inside'), low = !ins && d.top > H / 2 ? d.top : H; this.geo = { W, H, c, h: Math.max(28, 38 * u), ins, row: ins ? H * 0.5 : t && H > W ? c.t - 28 : low - 26 * Math.max(0.8, u), top: 92 * Math.max(0.8, u) + (d.top < H / 2 && !ins ? d.bottom : 0) * 0.8 };
  }
  markers(G, show) {
    if (!this.geo || this.geo.W !== innerWidth || this.geo.H !== innerHeight || this.n % 90 === 0 || this.geo.ins !== (show.view === 1)) this.measure();
    const g = this.geo, { W, H } = g, c = G.me, box = $('.h-tags', this.e), seen = new Set(), put = [], list = show.tags.slice().sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
    for (const t of list) {
      seen.add(t.i); let m = this.tg[t.i]; if (!m) { const e = el('div', 'tag', '<i></i><b></b><span></span>'), l = el('u'); box.append(l, e); m = this.tg[t.i] = { e, l, ar: e.children[0], nm: e.children[1], gap: e.children[2], len: -1, w: 120, sg: t.lx < 0 ? -1 : 1 }; e.style.setProperty('--g', G.cars[t.i].p.glow); l.style.background = G.cars[t.i].p.glow; m.nm.textContent = t.name; }
      const sec = Math.abs(t.d) / Math.max(80, c.v), txt = t.lk ? 'LOCKED' : sec < 0.1 ? '' : sec.toFixed(1) + 's'; if (this.n % 6 === 0 || m.len < 0 || t.lk !== m.lk) { m.gap.textContent = txt; m.lk = t.lk; if (txt.length !== m.len) { m.len = txt.length; m.w = m.e.offsetWidth; } }
      const pad = 10 + m.w / 2, yMax = g.ins ? H * 0.52 : g.row, far = clamp(Math.abs(t.d) / 220, 0, 1); let x, y, st;
      if (t.vis && t.x > 4 && t.x < W - 4 && t.y > 0 && t.y < (g.ins ? H * 0.56 : H)) { st = 'see'; x = t.x; y = t.y - g.h * (1 + 1.5 * far); }
      else if (t.d < 0) { st = 'back'; if (Math.abs(t.lx) > 3) m.sg = Math.sign(t.lx); x = W / 2 + m.sg * W * (g.ins ? 0.38 : 0.2 + 0.13 * clamp(Math.abs(t.lx) / 30, 0, 1)); y = g.row; }
      else { const k = Math.max(Math.abs(t.lx) / (W / 2), Math.abs(t.ly) / (H / 2)) || 1; x = W / 2 + t.lx / k; y = H / 2 - t.ly / k; st = x < W * 0.12 ? 'left' : x > W * 0.88 ? 'right' : y < H / 2 ? 'up' : 'down'; }
      x = clamp(x, pad, W - pad); y = clamp(y, g.top, yMax); if (x + m.w / 2 > g.c.l - 8 && y + g.h / 2 > g.c.t - 6) { if (st === 'right' || st === 'see') y = g.c.t - 6 - g.h / 2; else x = g.c.l - 8 - m.w / 2; }
      for (let n = 0; n < 3; n++) for (const q of put) if (Math.abs(q.x - x) < (q.w + m.w) / 2 + 6 && Math.abs(q.y - y) < g.h + 3) y = q.y - g.h - 4; // never one on top of another
      put.push({ x, y, w: m.w }); const k = m.x === undefined || m.off ? 1 : 0.3; m.off = false; m.x = (m.x ?? x) + (x - (m.x ?? x)) * k; m.y = (m.y ?? y) + (y - (m.y ?? y)) * k; if (k === 1) { m.x = x; m.y = y; }
      m.e.style.display = ''; m.e.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px) translate(-50%,-50%)`; const cls = 'tag ' + st + (t.lk ? ' lk' : '') + (st === 'back' && sec < 0.7 ? ' near' : ''); if (cls !== m.cls) m.e.className = m.cls = cls;
      if (st === 'see') { const x0 = m.x, y0 = m.y + g.h / 2, dx = t.x - x0, dy = t.y - y0, L = Math.hypot(dx, dy); m.l.style.display = dy > 2 ? '' : 'none'; m.l.style.width = L.toFixed(1) + 'px'; m.l.style.transform = `translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`; } else m.l.style.display = 'none';
    }
    for (const k in this.tg) if (!seen.has(+k)) { const m = this.tg[k]; m.e.style.display = m.l.style.display = 'none'; m.off = true; }
  }
  tick(G, show) {
    const c = G.me, v = Math.round(c.v); this.n = (this.n || 0) + 1; if (this.n % 3 === 0) { $('.h-spd b', this.e).textContent = String(v).padStart(3, '0'); this.set('.h-time', fmtT(G.t)); const p = c.place; this.set('.h-place', G.C.rivals ? `<b>${p + 1}</b><sup>${ORD[p].slice(1)}</sup><small>/${G.cars.length}</small>` : ''); $('.h-rk b', this.e).textContent = G.pts.rocks; }
    if (this.last.v !== show.view) { this.last.v = show.view; this.e.classList.toggle('inside', show.view === 1); }
    const on = Math.round(c.energy), ch = c.charges; if (on !== this.last.bst || ch !== this.last.ch) { const more = ch > this.last.ch; if (more) S.charged(); this.last.bst = on; this.last.ch = ch; for (const A of this.arcs) A.forEach((f, i) => { const u = i < ch ? 100 : clamp(c.energy * 3 - i * 100, 0, 100); f.setAttribute('stroke-dasharray', `${u.toFixed(1)} 300`); f.classList.toggle('on', i < ch); f.classList.toggle('new', i < ch && (more ? i === ch - 1 : f.classList.contains('new'))); }); for (const b of [this.bB, this.bD]) { b.classList.toggle('dim', !ch); b.classList.toggle('full', ch === 3); } } this.e.classList.toggle('boosting', c.boost || c.padT > 0);
    const lk = !c.missiles ? 'dim' : c.lk.on ? 'lock' : c.askM > 0 ? 'wait' : ''; if (lk !== this.last.lk) { this.last.lk = lk; for (const k of ['dim', 'lock', 'wait']) this.bM.classList.toggle(k, k === lk); $('.h-ms', this.e).classList.toggle('lock', lk === 'lock'); }
    const ms = c.missiles + '/' + c.T.tubes; if (ms !== this.last.ms) { this.last.ms = ms; $('.h-ms', this.e).innerHTML = Array.from({ length: c.T.tubes }, (_, i) => `<svg viewBox="0 0 12 26" class="${i < c.missiles ? 'on' : ''}"><path d="M6 1c3 4 4 8 4 15H2C2 9 3 5 6 1zM2 16l-1 6h10l-1-6" fill="currentColor"/></svg>`).join(''); }
    const fin = G.C.finish; this.dots.forEach((d, i) => { d.style.left = clamp(G.cars[i].s / fin, 0, 1) * 100 + '%'; }); $('.h-line i', this.e).style.width = clamp(c.s / fin, 0, 1) * 100 + '%';
    const st = $('.h-stick', this.e), s = this.inp.stick; if (s && this.e.classList.contains('touch')) { st.style.cssText = `display:block;left:${s.ox}px;top:${s.oy}px`; st.firstChild.style.transform = `translate(${s.x - s.ox}px,${s.y - s.oy}px)`; } else st.style.display = 'none';
    { const n = show.inCar() && show.cock.night && show.cock.hasNight; if (n !== this.last.night) { this.last.night = n; this.e.classList.toggle('night', !!n); } }
    this.markers(G, show);
  }
}
