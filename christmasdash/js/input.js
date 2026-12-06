// Christmas Dash: touch, mouse, keyboard and game controllers in one place.
// A finger (or the mouse) held on the play view steers the sleigh or leads
// Santa around a house; a quick tap picks a thing to walk to. Buttons on the
// HUD sit above the view, so pressing them never steers.
export class Input {
  constructor(view) {
    this.view = view;
    this.keys = new Set();
    this.ptrs = new Map();
    this.taps = [];
    this.lastTouch = 0;
    this.pad = { on: false, btn: [], prev: [], x: 0, y: 0 };
    addEventListener('gamepadconnected', () => { this.pad.on = true; this.onPadConnect && this.onPadConnect(true); });
    addEventListener('gamepaddisconnected', () => { this.pad.on = false; this.pad.btn = []; this.onPadConnect && this.onPadConnect(false); });
    view.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { view.setPointerCapture(e.pointerId); } catch (_) {}
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: performance.now(), moved: 0, type: e.pointerType });
      if (e.pointerType === 'touch') this.lastTouch = performance.now();
      this.onDown && this.onDown(e.clientX, e.clientY);
    });
    view.addEventListener('pointermove', e => {
      const p = this.ptrs.get(e.pointerId); if (!p) { this.hover = { x: e.clientX, y: e.clientY }; return; }
      p.moved = Math.max(p.moved, Math.hypot(e.clientX - p.sx, e.clientY - p.sy)); p.x = e.clientX; p.y = e.clientY;
    });
    const up = e => {
      const p = this.ptrs.get(e.pointerId); if (!p) return;
      this.ptrs.delete(e.pointerId);
      if (e.type === 'pointerup' && p.moved < 14 && performance.now() - p.t0 < 280) this.taps.push({ x: p.x, y: p.y, t: performance.now() });
    };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up); view.addEventListener('lostpointercapture', up);
    view.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey) return;
      this.keys.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      this.onKey && this.onKey(e.code, e);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    // never let a lost finger-lift leave something held
    const clear = () => { this.keys.clear(); this.ptrs.clear(); this.pad.btn = []; this.onRelease && this.onRelease(); };
    addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    addEventListener('orientationchange', clear);
    document.addEventListener('fullscreenchange', clear);
    document.addEventListener('touchend', e => { if (e.touches.length === 0) { this.ptrs.clear(); this.onRelease && this.onRelease(); } }, { passive: true });
  }
  // the pointer currently held on the play view (the first one)
  get held() { for (const p of this.ptrs.values()) return p; return null; }
  key(...codes) { return codes.some(c => this.keys.has(c)); }
  axis() {
    let x = 0, y = 0;
    if (this.key('ArrowLeft', 'KeyA')) x -= 1; if (this.key('ArrowRight', 'KeyD')) x += 1;
    if (this.key('ArrowUp', 'KeyW')) y += 1; if (this.key('ArrowDown', 'KeyS')) y -= 1;
    if (x || y) return { x, y, mag: 1 };
    // a controller's left stick (or its d-pad)
    const P = this.pad; if (!P.on) return { x: 0, y: 0, mag: 0 };
    let px = P.x, py = P.y;
    if (P.btn[14]) px = -1; if (P.btn[15]) px = 1; if (P.btn[12]) py = 1; if (P.btn[13]) py = -1;
    const m = Math.hypot(px, py);
    if (m < 0.2) return { x: 0, y: 0, mag: 0 };
    return { x: px, y: py, mag: Math.min(1, m), analog: !(P.btn[12] || P.btn[13] || P.btn[14] || P.btn[15]) };
  }
  // ---- game controllers (standard layout: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Back, 9 Start, 12-15 d-pad)
  pollPad() {
    const P = this.pad; if (!P.on || !navigator.getGamepads) return;
    let gp = null; for (const g of navigator.getGamepads()) if (g && g.connected) { gp = g; break; }
    if (!gp) return;
    P.prev = P.btn; P.btn = gp.buttons.map(b => b.pressed || b.value > 0.5);
    const dz = v => (Math.abs(v) < 0.18 ? 0 : v);
    P.x = dz(gp.axes[0] || 0); P.y = -dz(gp.axes[1] || 0);
    P.btn.forEach((b, i) => { if (b && !P.prev[i]) this.onPad && this.onPad(i); });
    // the left stick can also move around menus
    const sx = gp.axes[0] || 0, sy = gp.axes[1] || 0, dir = Math.abs(sx) > 0.6 ? (sx > 0 ? 15 : 14) : Math.abs(sy) > 0.6 ? (sy > 0 ? 13 : 12) : -1;
    if (dir !== P.stick) { P.stick = dir; if (dir >= 0) this.onPadStick && this.onPadStick(dir); }
  }
  padHeld(...b) { const P = this.pad; return P.on && b.some(i => P.btn[i]); }
  takeTaps() { const t = this.taps; this.taps = []; return t; }
}

// an on-screen button that reports held/pressed, and never sticks
export function holdButton(el, onDown, onUp) {
  const st = { held: false, id: null };
  const down = e => { e.preventDefault(); e.stopPropagation(); if (st.id !== null) return; st.id = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) {} st.held = true; el.classList.add('on'); onDown && onDown(e); };
  const up = e => { if (e.pointerId !== st.id) return; st.id = null; st.held = false; el.classList.remove('on'); onUp && onUp(e); };
  el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  el.addEventListener('contextmenu', e => e.preventDefault());
  st.release = () => { if (st.held) { st.held = false; st.id = null; el.classList.remove('on'); onUp && onUp(); } };
  return st;
}
