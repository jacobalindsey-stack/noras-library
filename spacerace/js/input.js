// Space Race: touch, keys and controllers in one place. On a touch screen the
// spot where your thumb lands is the middle of the stick; slide from there.
import { clamp, damp } from './util.js';
export class Input {
  constructor(view) {
    this.view = view; this.keys = new Set(); this.stick = null; this.x = 0; this.y = 0; this.btn = { fire: false, boost: false }; this.missile = false; this.pad = { on: false, b: [], p: [], x: 0, y: 0 }; this.invert = false; this.R = 62;
    view.addEventListener('pointerdown', e => { e.preventDefault(); if (this.stick) return; try { view.setPointerCapture(e.pointerId); } catch (_) {} this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }; this.onDown && this.onDown(e); });
    view.addEventListener('pointermove', e => { const s = this.stick; if (!s || s.id !== e.pointerId) return; if (this.onDrag) this.onDrag(e.clientX - s.x, e.clientY - s.y); s.x = e.clientX; s.y = e.clientY; const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy), m = this.R * 1.25; if (d > m) { s.ox = s.x - dx / d * m; s.oy = s.y - dy / d * m; } });
    const up = e => { if (this.stick && this.stick.id === e.pointerId) { this.stick = null; this.onUp && this.onUp(e); } }; ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(k => view.addEventListener(k, up)); view.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.target && e.target.tagName === 'INPUT') return; if (!e.repeat) this.onKey && this.onKey(e.code, e); this.keys.add(e.code); if (this.racing && /^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => this.keys.delete(e.code));
    const clear = () => this.clear(); addEventListener('blur', clear); document.addEventListener('visibilitychange', clear); addEventListener('orientationchange', clear);
    document.addEventListener('touchend', e => { if (!e.touches.length) { this.stick = null; this.btn.fire = this.btn.boost = false; document.querySelectorAll('.tb.on').forEach(b => b.classList.remove('on')); } }, { passive: true });
    addEventListener('gamepadconnected', () => { this.pad.on = true; }); addEventListener('gamepaddisconnected', () => { this.pad.on = false; this.pad.b = []; });
  }
  clear() { this.keys.clear(); this.stick = null; this.btn.fire = this.btn.boost = false; this.missile = false; this.pad.b = []; }
  k(...c) { return c.some(q => this.keys.has(q)); }
  poll() {
    const P = this.pad; if (!P.on || !navigator.getGamepads) return; let g = null; for (const q of navigator.getGamepads()) if (q && q.connected) { g = q; break; } if (!g) return; this.gp = g; P.p = P.b; P.b = g.buttons.map(b => b.pressed || b.value > 0.4); const dz = v => (Math.abs(v) < 0.14 ? 0 : v); P.x = dz(g.axes[0] || 0); P.y = -dz(g.axes[1] || 0); P.b.forEach((b, i) => { if (b && !P.p[i]) this.onPad && this.onPad(i); });
    const d = P.y > 0.6 ? 12 : P.y < -0.6 ? 13 : P.x < -0.6 ? 14 : P.x > 0.6 ? 15 : -1; if (d !== P.d) { P.d = d; if (d > 0) this.onPadStick && this.onPadStick(d); }
  }
  read(dt, out) {
    const P = this.pad, s = this.stick; let x = 0, y = 0, soft = true;
    if (s) { x = clamp((s.x - s.ox) / this.R, -1, 1); y = clamp(-(s.y - s.oy) / this.R, -1, 1); soft = false; }
    else if (P.on && (P.x || P.y || P.b[12] || P.b[13] || P.b[14] || P.b[15])) { x = P.b[14] ? -1 : P.b[15] ? 1 : P.x; y = P.b[12] ? 1 : P.b[13] ? -1 : P.y; soft = false; }
    else { if (this.k('ArrowLeft', 'KeyA')) x--; if (this.k('ArrowRight', 'KeyD')) x++; if (this.k('ArrowUp', 'KeyW')) y++; if (this.k('ArrowDown', 'KeyS')) y--; }
    if (this.invert) y = -y; const k = soft ? 9 : 26; this.x = damp(this.x, x, k, dt); this.y = damp(this.y, y, k, dt);
    out.x = this.x; out.y = this.y; out.fire = this.btn.fire || this.k('Space', 'KeyJ') || !!(P.b[0] || P.b[7]); out.boost = this.btn.boost || this.k('ShiftLeft', 'ShiftRight', 'KeyK') || !!(P.b[1] || P.b[6] || P.b[5]); if (this.missile) { out.missile = true; this.missile = false; }
  }
  rumble(p) { const g = this.gp; try { if (this.pad.on && g && g.vibrationActuator) g.vibrationActuator.playEffect('dual-rumble', { duration: 60 + 260 * p, strongMagnitude: clamp(p, 0, 1), weakMagnitude: clamp(p * 0.8, 0, 1) }).catch(() => {}); else if (navigator.vibrate && p > 0.12 && this.touched) navigator.vibrate(Math.round(12 + 70 * p)); } catch (e) {} }
}
