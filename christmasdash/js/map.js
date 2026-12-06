// Christmas Dash: maps. The round map in the corner while flying, the town map
// (tap a house to set course for it) and the world map of Santa's route, where
// you can fly back to any place you've already reached.
import { TOWNS } from './towns.js';
import { NAMES } from './names.js';
import { el, $, clamp } from './util.js';
import { S } from './audio.js';

const SPAN = 380; // the map shows -SPAN..SPAN in x and z
const HAND = '"Patrick Hand", "Comic Sans MS", cursive';
const UI_FONT = 'Fredoka, "Arial Rounded MT Bold", sans-serif';

export class Maps {
  constructor(G) { this.G = G; this.base = {}; this.miniT = 0; this.open = null; }

  // ---------------------------------------------------------------- the ground of a town, painted once from above
  baseFor(F) {
    const key = F.townIdx; if (this.base[key]) return this.base[key];
    const N = 150, c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d'), img = x.createImageData(N, N), H = F.town.H, def = F.def, pal = def.palette;
    const lo = hex(pal.snowShade), hi = hex('#ffffff'), mid = hex(pal.snow), sea = hex('#2a3a7a'), ice = hex('#9ab8ec');
    const step = SPAN * 2 / N;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const wx = -SPAN + (i + 0.5) * step, wz = -SPAN + (j + 0.5) * step;
      const h = H(wx, wz), hx = H(wx + step, wz), hz = H(wx, wz + step);
      let col;
      if (def.style === 'coast' && h < 0.3) col = mixc(sea, hex('#3a4c96'), clamp(h + 6, 0, 6) / 6);
      else if (def.style === 'country' && h < -1.2) col = ice;
      else {
        const k = clamp(h / 60, 0, 1);
        col = mixc(mid, hi, k);
        const shade = clamp(0.5 + ((h - hx) + (h - hz)) * 0.18, 0, 1); // light from the top left
        col = mixc(mixc(lo, col, 0.35 + shade * 0.65), hi, Math.max(0, shade - 0.75));
      }
      col = [col[0] * 0.82, col[1] * 0.84, col[2] * 0.95];
      const o = (j * N + i) * 4; img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    // a bigger canvas for crisp streets and buildings
    const B = 760, b = document.createElement('canvas'); b.width = b.height = B;
    const bx = b.getContext('2d'); bx.imageSmoothingEnabled = true; bx.drawImage(c, 0, 0, B, B);
    const P = v => (v + SPAN) / (SPAN * 2) * B;
    bx.lineCap = 'round'; bx.strokeStyle = pal.street; bx.globalAlpha = 0.75;
    (def.streets || []).forEach(([x0, z0, x1, z1, w]) => { bx.lineWidth = Math.max(3, w / (SPAN * 2) * B); bx.beginPath(); bx.moveTo(P(x0), P(z0)); bx.lineTo(P(x1), P(z1)); bx.stroke(); });
    bx.globalAlpha = 1;
    // buildings and big things, darker the taller they are
    for (const bo of F.town.boxes) {
      const ht = bo.y1 - bo.y0; if (ht < 1.5) continue;
      bx.fillStyle = `rgba(${60 - Math.min(30, ht)},${50 - Math.min(25, ht)},${110 - Math.min(40, ht)},0.85)`;
      bx.fillRect(P(bo.x0), P(bo.z0), Math.max(2, P(bo.x1) - P(bo.x0)), Math.max(2, P(bo.z1) - P(bo.z0)));
    }
    bx.fillStyle = 'rgba(40,70,90,0.6)';
    for (const cy of F.town.cyls) { if (cy.r < 3.2) continue; bx.beginPath(); bx.arc(P(cy.x), P(cy.z), Math.max(2, cy.r / (SPAN * 2) * B), 0, Math.PI * 2); bx.fill(); }
    this.base[key] = b; return b;
  }
  forget() { this.base = {}; }

  // ---------------------------------------------------------------- draw a town (full map or minimap)
  // v: { cx, cz, scale (px per metre), rot (radians, 0 = north up), W, H, mini }
  drawTown(x, F, v) {
    const G = this.G, base = this.baseFor(F), def = F.def, sv = G.save, t = performance.now() / 1000;
    const toS = (wx, wz) => { const dx = (wx - v.cx) * v.scale, dz = (wz - v.cz) * v.scale, c = Math.cos(v.rot), s = Math.sin(v.rot); return [v.W / 2 + dx * c - dz * s, v.H / 2 + dx * s + dz * c]; };
    x.save();
    x.translate(v.W / 2, v.H / 2); x.rotate(v.rot); x.scale(v.scale, v.scale); x.translate(-v.cx, -v.cz);
    x.drawImage(base, -SPAN, -SPAN, SPAN * 2, SPAN * 2);
    x.restore();
    const spots = [];
    const icon = (k, wx, wz, opt = {}) => { const [sx, sy] = toS(wx, wz); spots.push({ sx, sy, ...opt }); return [sx, sy]; };
    const r = v.mini ? 9 : clamp(v.W / 46, 11, 20);
    // the star gate
    if (F.gateOpen()) { const g = F.gatePos(); const [sx, sy] = icon('gate', g.x, g.z, { kind: 'gate' }); ring(x, sx, sy, r * 1.1, t); }
    // houses on the list
    const st = sv.towns[F.townIdx];
    F.town.houses.forEach((h, k) => {
      const done = st && st.houses[def.houses[k].id] != null;
      const [sx, sy] = icon('house', h.roofTop.x, h.roofTop.z, { kind: 'house', k, done });
      if (done) drawStar(x, sx, sy, r * 0.9, '#ffd34a'); else drawGift(x, sx, sy, r * 0.85, F.target && F.target.kind === 'house' && F.target.k === k ? 1 + Math.sin(t * 6) * 0.12 : 1);
      if (!v.mini) label(x, def.houses[k].kid, sx, sy + r + 12, done ? 0.6 : 1);
    });
    // the burrow and other quest places
    const L = F.town.landmarks;
    if (L.tree && !v.mini) { const [sx, sy] = toS(L.tree.pos.x, L.tree.pos.z); drawTree(x, sx, sy, r * 0.8, !!L.tree.lit); }
    if (L.star && !v.mini) { const [sx, sy] = toS(L.star.pos.x, L.star.pos.z); drawStar(x, sx, sy, r * 1.1, L.star.lit > 0.5 ? '#fff2a0' : '#8a8ab0'); label(x, 'The Christmas Star', sx, sy + r + 14); }
    if (L.workshop && !v.mini) { const [sx, sy] = toS(L.workshop.x, L.workshop.z); label(x, 'Workshop', sx, sy + 6); }
    // whatever the quest wants you to fly to
    const qp = F.quest && F.quest.targetPos ? F.quest.targetPos() : null;
    if (qp) { const [sx, sy] = toS(qp.x, qp.z); diamond(x, sx, sy, r * (0.8 + Math.sin(t * 5) * 0.1)); }
    // snow globes already found
    if (!v.mini && def.globes) { const got = sv.globes[F.townIdx] || []; got.forEach(k => { const g = def.globes[k]; if (!g) return; const [sx, sy] = toS(g[0], g[1]); drawGlobe(x, sx, sy, r * 0.55); }); }
    // Elfy, when he's waving from a roof
    if (F.elfy && F.elfy.state === 'perch') { const p = F.elfyObj.position; const [sx, sy] = toS(p.x, p.z); x.fillStyle = '#4cd06e'; x.beginPath(); x.arc(sx, sy, r * 0.45, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); }
    // the sleigh
    const [px, py] = toS(F.pos.x, F.pos.z);
    const fx = -Math.sin(F.yaw), fz = -Math.cos(F.yaw), ang = Math.atan2(fz, fx) + v.rot;
    sleighArrow(x, px, py, r * 1.05, ang);
    return spots;
  }
  // ---------------------------------------------------------------- the round map in the corner
  tickMini(dt, canvas) {
    this.miniT -= dt; if (this.miniT > 0 || !canvas || canvas.offsetParent === null) return;
    this.miniT = 0.1;
    const F = this.G.flight; if (!F.town) return;
    const dpr = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    const x = canvas.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    x.save(); x.beginPath(); x.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); x.clip();
    // heading up: what's ahead of the sleigh is at the top
    this.drawTown(x, F, { cx: F.pos.x, cz: F.pos.z, scale: W / 300, rot: F.yaw, W, H, mini: true });
    x.restore();
    // an arrow at the rim for the target when it's off the little map
    const tp = F.navPos && F.navPos();
    if (tp) {
      const dx = tp.x - F.pos.x, dz = tp.z - F.pos.z, c = Math.cos(F.yaw), s = Math.sin(F.yaw);
      const sx = dx * c - dz * s, sy = dx * s + dz * c, d = Math.hypot(sx, sy) * W / 300;
      if (d > W / 2 - 10) { const a = Math.atan2(sy, sx), R = W / 2 - 9; x.save(); x.translate(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R); x.rotate(a + Math.PI / 2); x.fillStyle = '#ffd34a'; x.strokeStyle = '#5a2a00'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, -8); x.lineTo(7, 6); x.lineTo(-7, 6); x.closePath(); x.fill(); x.stroke(); x.restore(); }
    }
    x.strokeStyle = 'rgba(255,207,74,.9)'; x.lineWidth = 3; x.beginPath(); x.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); x.stroke();
  }
  // ---------------------------------------------------------------- the town map
  openTown() {
    const G = this.G, F = G.flight; if (!F.town || this.open) return;
    G.paused = true; G.input.onRelease(); S.page();
    const sv = G.save, def = F.def, st = sv.towns[F.townIdx];
    let info = '';
    if (def.style !== 'pole') {
      const n = Object.keys(st.houses).length, globes = (sv.globes[F.townIdx] || []).length, lost = def.lost && def.lost.spots ? def.lost.r : -1;
      info = `<span>🎁 ${n}/5 houses</span><span>❄️ ${globes}/5 snow globes</span>` + (lost >= 0 ? `<span>🦌 ${sv.found[lost] ? NAMES.reindeer[lost] + ' found' : 'find ' + NAMES.reindeer[lost]}</span>` : '');
    } else info = `<span>⭐ ${NAMES.star}</span>`;
    const w = el('div', 'screen mapscreen', `<div class="dim"></div><div class="mapcard"><div class="mapside"><div class="maphd"><h2>${def.name}</h2><div class="mapinfo">${info}</div></div><div class="maptip">Tap a house to fly there</div><div class="btns"><button class="btn small ghost" data-a="world">World map</button><button class="btn small green" data-a="close">Back to flying</button></div></div><canvas class="mapcv"></canvas></div>`);
    G.ui.scr.appendChild(w); this.open = w;
    const cv = $('.mapcv', w), card = $('.mapcard', w);
    const size = () => {
      const side = getComputedStyle(card).flexDirection === 'row';
      const avail = side ? Math.min(innerHeight - 44, card.clientWidth - $('.mapside', w).offsetWidth - 34) : Math.min(card.clientWidth - 8, innerHeight - $('.maphd', w).offsetHeight - $('.btns', w).offsetHeight - 90);
      return Math.max(180, Math.floor(avail));
    };
    let spots = [], raf = 0;
    const draw = () => {
      const S_ = size(), dpr = Math.min(2, devicePixelRatio || 1);
      cv.style.width = cv.style.height = S_ + 'px';
      if (cv.width !== Math.round(S_ * dpr)) { cv.width = cv.height = Math.round(S_ * dpr); }
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, S_, S_);
      spots = this.drawTown(x, F, { cx: 0, cz: 0, scale: S_ / (SPAN * 2), rot: 0, W: S_, H: S_, mini: false });
      raf = requestAnimationFrame(draw);
    };
    draw();
    const close = (resume = true) => { cancelAnimationFrame(raf); w.remove(); this.open = null; if (resume) { G.paused = false; G.last = performance.now(); } };
    cv.addEventListener('click', e => {
      e.stopPropagation();
      const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      let best = null, bd = 34;
      spots.forEach(s => { const d = Math.hypot(s.sx - mx, s.sy - my); if (d < bd && (s.kind === 'gate' || (s.kind === 'house' && !s.done))) { bd = d; best = s; } });
      if (!best) return;
      const items = F.items || F.listItems();
      const i = items.findIndex(it => best.kind === 'gate' ? it.kind === 'gate' : it.kind === 'house' && it.k === best.k);
      if (i >= 0) { S.click(); F.pick(i); G.ui.toast(best.kind === 'gate' ? 'Course set for the star gate' : `Course set for ${def.houses[best.k].kid}'s house`, 2.2); close(); }
    });
    w.querySelector('[data-a="close"]').addEventListener('click', e => { e.stopPropagation(); S.click(); close(); });
    w.querySelector('[data-a="world"]').addEventListener('click', e => { e.stopPropagation(); S.click(); close(false); this.openWorld(); });
  }
  // ---------------------------------------------------------------- the world map
  openWorld(o = {}) {
    const G = this.G, F = G.flight, sv = G.save; if (this.open) return;
    const fromTitle = !!o.fromTitle;
    if (!fromTitle) { G.paused = true; G.input.onRelease(); }
    S.page();
    const w = el('div', 'screen mapscreen', `<div class="dim"></div><div class="mapcard world"><div class="mapside"><div class="maphd"><h2>Santa's Route</h2><div class="mapinfo"><span>🦌 ${sv.team || 4}/8 reindeer</span><span>⭐ ${totalStars(sv)} stars</span><span>❄️ ${sv.globes.reduce((a, g) => a + g.length, 0)}/15 snow globes</span></div></div><div class="maptip">Tap a place you've been to fly there</div><div class="btns"><button class="btn small green" data-a="close">${fromTitle ? 'Back' : 'Back to flying'}</button></div></div><canvas class="mapcv"></canvas></div>`);
    G.ui.scr.appendChild(w); this.open = w;
    const cv = $('.mapcv', w), card = $('.mapcard', w);
    let places = [], raf = 0;
    const draw = () => {
      const side = getComputedStyle(card).flexDirection === 'row';
      const Wd = Math.max(240, Math.floor(side ? card.clientWidth - $('.mapside', w).offsetWidth - 34 : card.clientWidth - 8));
      const Hd = Math.max(180, Math.floor(side ? Math.min(Wd * 0.7, innerHeight - 44) : Math.min(Wd * 0.62, innerHeight - $('.maphd', w).offsetHeight - $('.btns', w).offsetHeight - 92)));
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.style.width = Wd + 'px'; cv.style.height = Hd + 'px';
      if (cv.width !== Math.round(Wd * dpr) || cv.height !== Math.round(Hd * dpr)) { cv.width = Math.round(Wd * dpr); cv.height = Math.round(Hd * dpr); }
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      places = drawWorld(x, Wd, Hd, G, performance.now() / 1000);
      raf = requestAnimationFrame(draw);
    };
    draw();
    const close = (resume = true) => { cancelAnimationFrame(raf); w.remove(); this.open = null; if (resume && !fromTitle) { G.paused = false; G.last = performance.now(); } };
    cv.addEventListener('click', e => {
      e.stopPropagation();
      const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      let best = null, bd = 1e9; places.forEach(p => { const d = Math.hypot(p.x - mx, p.y - my); if (d < p.r * 1.4 && d < bd) { bd = d; best = p; } });
      if (!best) return;
      if (!best.open) { S.oops(); G.ui.toast(best.i === 3 ? 'Not yet!' : 'Santa hasn\'t got that far yet', 2); return; }
      S.click(); close(false);
      if (fromTitle) { o.pick && o.pick(best.i); return; }
      if (best.i === F.townIdx) { G.paused = false; G.last = performance.now(); return; }
      G.travel(best.i);
    });
    w.querySelector('[data-a="close"]').addEventListener('click', e => { e.stopPropagation(); S.click(); close(); o.back && o.back(); });
  }
}

// ---------------------------------------------------------------- world map drawing
export function totalStars(sv) { let n = 0; sv.towns.forEach(t => { Object.values(t.houses).forEach(s => n += s); Object.values(t.quests).forEach(s => n += s); }); return n; }
export function canVisit(sv, i) { return i === 3 || sv.chapter >= i + 1 || (sv.ended && i <= 2); }
function drawWorld(x, W, H, G, t) {
  const sv = G.save, here = G.flight.townIdx, land = W >= H;
  // parchment
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f7e9c8'); g.addColorStop(1, '#e8d3a2'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(150,100,40,.10)'; for (let i = 0; i < 60; i++) { const a = (i * 97.3) % W, b = (i * 61.7) % H; x.beginPath(); x.arc(a, b, 1.5 + (i * 13) % 4, 0, 7); x.fill(); }
  const vg = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(120,70,20,0)'); vg.addColorStop(1, 'rgba(120,70,20,.28)'); x.fillStyle = vg; x.fillRect(0, 0, W, H);
  // the sea along the bottom, mountains, fields
  x.fillStyle = 'rgba(90,140,215,.55)'; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 20; i++) x.lineTo(i / 20 * W * 0.55, H * (0.86 + Math.sin(i * 1.3) * 0.02)); x.lineTo(W * 0.55, H); x.closePath(); x.fill();
  // where each place sits (left to right is the night's journey; the Pole is top left)
  const pos = land ? [[0.3, 0.72], [0.55, 0.38], [0.8, 0.7], [0.12, 0.25]] : [[0.3, 0.45], [0.72, 0.62], [0.35, 0.84], [0.5, 0.15]];
  const P = pos.map(([a, b]) => [a * W, b * H]);
  const R = Math.min(W, H) * (land ? 0.11 : 0.09);
  // the route: dashed red line pole → 1 → 2 → 3 → home
  const route = [3, 0, 1, 2, 3];
  x.lineWidth = 3; x.setLineDash([8, 8]); x.lineDashOffset = -t * 20;
  for (let k = 0; k < route.length - 1; k++) {
    const a = P[route[k]], b = P[route[k + 1]], reached = canVisit(sv, route[k + 1]) && (route[k + 1] !== 3 || sv.chapter >= 4);
    x.strokeStyle = reached ? 'rgba(200,30,40,.85)' : 'rgba(90,60,40,.3)';
    let mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.18, my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.18;
    if (k === route.length - 2) { mx = (a[0] + b[0]) / 2; my = land ? H * 0.02 : (a[1] + b[1]) / 2; if (!land) mx = W * 0.95; } // home again, over the top
    x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(mx, my, b[0], b[1]); x.stroke();
  }
  x.setLineDash([]);
  const places = [];
  [3, 0, 1, 2].forEach(i => {
    const [px, py] = P[i], open = canVisit(sv, i);
    x.save(); x.globalAlpha = open ? 1 : 0.35;
    if (i === 3) drawPole(x, px, py, R, sv.chapter >= 5, sv.chapter === 4, t);
    else if (i === 0) drawCoast(x, px, py, R, t); else if (i === 1) drawMountain(x, px, py, R); else drawCountry(x, px, py, R);
    x.restore();
    // name and how it's going
    const name = i === 3 ? NAMES.pole : NAMES.towns[i];
    x.font = `700 ${Math.round(R * 0.32)}px ${HAND}`; x.textAlign = 'center'; x.fillStyle = open ? '#3b2a1e' : 'rgba(59,42,30,.45)';
    x.fillText(open ? name : '?', px, py + R * 1.05);
    if (open && i < 3) {
      const st = sv.towns[i], n = Object.keys(st.houses).length, gl = (sv.globes[i] || []).length, lr = TOWNS[i].lost.r;
      x.font = `600 ${Math.round(R * 0.24)}px ${UI_FONT}`; x.fillStyle = '#5a3a22';
      x.fillText(`🎁${n}/5  ❄️${gl}/5  ${sv.found[lr] ? '🦌' : ''}`, px, py + R * 1.38);
    }
    if (i === here) { // Santa's sleigh bobbing beside where he is
      const bx = px + R * 0.95, by = py - R * 0.75 + Math.sin(t * 3) * 4;
      x.save(); x.translate(bx, by); x.scale(R / 60, R / 60);
      x.fillStyle = '#c41e2e'; x.beginPath(); x.moveTo(-22, -6); x.lineTo(16, -6); x.quadraticCurveTo(24, -6, 22, -18); x.lineTo(26, -18); x.quadraticCurveTo(28, 4, 12, 6); x.lineTo(-18, 6); x.closePath(); x.fill();
      x.strokeStyle = '#f2c040'; x.lineWidth = 3; x.beginPath(); x.moveTo(-24, 11); x.lineTo(20, 11); x.quadraticCurveTo(30, 11, 28, 2); x.stroke();
      x.fillStyle = '#f0bd98'; x.beginPath(); x.arc(-6, -14, 6, 0, 7); x.fill(); x.fillStyle = '#c41e2e'; x.beginPath(); x.moveTo(-12, -16); x.lineTo(0, -16); x.lineTo(-10, -28); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(-10, -28, 2.5, 0, 7); x.fill();
      x.restore();
      x.font = `700 ${Math.round(R * 0.22)}px ${UI_FONT}`; x.fillStyle = '#c41e2e'; x.fillText('You are here', bx, by - R * 0.42);
    }
    places.push({ i, x: px, y: py, r: R, open });
  });
  return places;
}
function drawPole(x, px, py, R, lit, storm, t) {
  x.fillStyle = '#eef2ff'; x.beginPath(); x.ellipse(px, py + R * 0.45, R * 0.95, R * 0.32, 0, 0, 7); x.fill();
  for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#f4f1ea' : '#d42636'; x.fillRect(px - R * 0.08, py - R * 0.5 + i * R * 0.16, R * 0.16, R * 0.17); }
  x.fillStyle = '#b81e2c'; x.fillRect(px - R * 0.75, py + R * 0.05, R * 0.45, R * 0.35); x.fillStyle = '#1f5a3a'; x.beginPath(); x.moveTo(px - R * 0.8, py + R * 0.06); x.lineTo(px - R * 0.525, py - R * 0.2); x.lineTo(px - R * 0.25, py + R * 0.06); x.fill();
  drawStar(x, px, py - R * 0.68, R * 0.32, lit ? '#ffd34a' : '#8a8ab0');
  if (lit) { x.save(); x.globalAlpha = 0.35 + Math.sin(t * 3) * 0.1; x.fillStyle = '#fff2a0'; x.beginPath(); x.arc(px, py - R * 0.68, R * 0.5, 0, 7); x.fill(); x.restore(); }
  if (storm) { x.save(); x.strokeStyle = 'rgba(60,60,110,.75)'; x.lineWidth = R * 0.08; for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(px, py - R * 0.2, R * (0.55 + k * 0.22), t * (1 + k * 0.3) + k, t * (1 + k * 0.3) + k + 3.6); x.stroke(); } x.restore(); }
}
function drawCoast(x, px, py, R, t) {
  x.fillStyle = 'rgba(60,100,190,.55)'; x.beginPath(); x.ellipse(px, py + R * 0.5, R, R * 0.3, 0, 0, 7); x.fill();
  x.fillStyle = '#f4f1ea'; x.beginPath(); x.moveTo(px + R * 0.3, py + R * 0.4); x.lineTo(px + R * 0.38, py - R * 0.5); x.lineTo(px + R * 0.56, py - R * 0.5); x.lineTo(px + R * 0.64, py + R * 0.4); x.fill();
  x.fillStyle = '#d42636'; for (let i = 0; i < 3; i++) x.fillRect(px + R * 0.355 + i * 0.0, py - R * 0.25 + i * R * 0.25, R * 0.25 + i * R * 0.03, R * 0.1);
  x.fillStyle = '#ffd34a'; x.beginPath(); x.arc(px + R * 0.47, py - R * 0.6, R * 0.1, 0, 7); x.fill();
  x.save(); x.globalAlpha = 0.25; x.fillStyle = '#fff2a0'; x.beginPath(); x.moveTo(px + R * 0.47, py - R * 0.6); const a = t * 0.8; x.lineTo(px + R * 0.47 + Math.cos(a) * R * 1.2, py - R * 0.6 + Math.sin(a) * R * 0.2 - R * 0.15); x.lineTo(px + R * 0.47 + Math.cos(a) * R * 1.2, py - R * 0.6 + Math.sin(a) * R * 0.2 + R * 0.15); x.fill(); x.restore();
  houses(x, px - R * 0.4, py + R * 0.15, R * 0.5, ['#e8c4c4', '#c8d8e8', '#ece2a8']);
}
function drawMountain(x, px, py, R) {
  [[-0.5, 0.75, '#8a92c8'], [0.35, 0.95, '#7a84b8'], [-0.05, 1.15, '#9aa2d8']].forEach(([dx, h, c]) => {
    x.fillStyle = c; x.beginPath(); x.moveTo(px + (dx - 0.5) * R, py + R * 0.45); x.lineTo(px + dx * R, py + R * (0.45 - h)); x.lineTo(px + (dx + 0.5) * R, py + R * 0.45); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(px + (dx - 0.17) * R, py + R * (0.45 - h * 0.66)); x.lineTo(px + dx * R, py + R * (0.45 - h)); x.lineTo(px + (dx + 0.17) * R, py + R * (0.45 - h * 0.66)); x.fill();
  });
  houses(x, px - R * 0.3, py + R * 0.3, R * 0.45, ['#8a5a3a', '#e8dcc0', '#a86a3a']);
}
function drawCountry(x, px, py, R) {
  x.fillStyle = '#e8eeff'; x.beginPath(); x.ellipse(px, py + R * 0.45, R, R * 0.3, 0, 0, 7); x.fill();
  x.strokeStyle = 'rgba(120,100,80,.5)'; x.lineWidth = 2; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(px + i * R * 0.25, py + R * 0.25); x.lineTo(px + i * R * 0.35, py + R * 0.7); x.stroke(); }
  x.fillStyle = '#b8282a'; x.fillRect(px - R * 0.1, py - R * 0.2, R * 0.6, R * 0.5); x.fillStyle = '#5a2a1a'; x.beginPath(); x.moveTo(px - R * 0.16, py - R * 0.18); x.lineTo(px + R * 0.2, py - R * 0.55); x.lineTo(px + R * 0.56, py - R * 0.18); x.fill();
  x.fillStyle = '#fff'; x.fillRect(px + R * 0.1, py + R * 0.02, R * 0.2, R * 0.28);
  x.fillStyle = '#9aa0b0'; x.fillRect(px + R * 0.62, py - R * 0.5, R * 0.18, R * 0.8); x.beginPath(); x.arc(px + R * 0.71, py - R * 0.5, R * 0.09, Math.PI, 0); x.fill();
  houses(x, px - R * 0.7, py + R * 0.2, R * 0.4, ['#f4f1ea', '#e2b8b0']);
}
function houses(x, px, py, s, cols) {
  cols.forEach((c, i) => { const hx = px + i * s * 0.55, hy = py - (i % 2) * s * 0.12; x.fillStyle = c; x.fillRect(hx, hy - s * 0.3, s * 0.42, s * 0.3); x.fillStyle = '#5a3a4a'; x.beginPath(); x.moveTo(hx - s * 0.05, hy - s * 0.3); x.lineTo(hx + s * 0.21, hy - s * 0.55); x.lineTo(hx + s * 0.47, hy - s * 0.3); x.fill(); x.fillStyle = '#ffd890'; x.fillRect(hx + s * 0.15, hy - s * 0.2, s * 0.1, s * 0.1); });
}
// ---------------------------------------------------------------- little icons
function drawGift(x, sx, sy, r, k = 1) {
  r *= k; x.fillStyle = '#d42636'; x.strokeStyle = '#3a0810'; x.lineWidth = 2;
  x.beginPath(); x.rect(sx - r, sy - r * 0.8, r * 2, r * 1.7); x.fill(); x.stroke();
  x.fillStyle = '#ffd34a'; x.fillRect(sx - r * 0.18, sy - r * 0.8, r * 0.36, r * 1.7); x.fillRect(sx - r, sy - r * 0.15, r * 2, r * 0.3);
  x.beginPath(); x.ellipse(sx - r * 0.35, sy - r * 1.0, r * 0.4, r * 0.25, -0.5, 0, 7); x.ellipse(sx + r * 0.35, sy - r * 1.0, r * 0.4, r * 0.25, 0.5, 0, 7); x.fill();
}
function drawStar(x, sx, sy, r, col) {
  x.fillStyle = col; x.strokeStyle = '#6a4000'; x.lineWidth = 1.6; x.beginPath();
  for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, a = i / 10 * Math.PI * 2 - Math.PI / 2; x.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); }
  x.closePath(); x.fill(); x.stroke();
}
function drawTree(x, sx, sy, r, lit) {
  x.fillStyle = '#1f6a3a'; x.beginPath(); x.moveTo(sx, sy - r * 1.3); x.lineTo(sx + r * 0.8, sy + r * 0.6); x.lineTo(sx - r * 0.8, sy + r * 0.6); x.closePath(); x.fill();
  if (lit) { ['#ff5050', '#ffd040', '#60a0ff'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(sx + (i - 1) * r * 0.35, sy + r * (0.1 - (i % 2) * 0.4), r * 0.14, 0, 7); x.fill(); }); }
}
function drawGlobe(x, sx, sy, r) {
  x.fillStyle = 'rgba(180,220,255,.9)'; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(sx, sy - r * 0.2, r, 0, 7); x.fill(); x.stroke();
  x.fillStyle = '#8a5a2a'; x.fillRect(sx - r * 0.9, sy + r * 0.6, r * 1.8, r * 0.5);
}
function diamond(x, sx, sy, r) {
  x.fillStyle = '#4cd06e'; x.strokeStyle = '#0b2a14'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(sx, sy - r); x.lineTo(sx + r * 0.75, sy); x.lineTo(sx, sy + r); x.lineTo(sx - r * 0.75, sy); x.closePath(); x.fill(); x.stroke();
}
function ring(x, sx, sy, r, t) {
  x.lineWidth = Math.max(2, r * 0.3); x.strokeStyle = '#ffe080'; x.beginPath(); x.arc(sx, sy, r, 0, 7); x.stroke();
  ['#ff5050', '#60ff90', '#60a0ff', '#ffd040'].forEach((c, i) => { const a = t + i / 4 * Math.PI * 2; x.fillStyle = c; x.beginPath(); x.arc(sx + Math.cos(a) * r, sy + Math.sin(a) * r, r * 0.22, 0, 7); x.fill(); });
}
function sleighArrow(x, sx, sy, r, ang) {
  x.save(); x.translate(sx, sy); x.rotate(ang + Math.PI / 2);
  x.fillStyle = '#ff4a5a'; x.strokeStyle = '#fff'; x.lineWidth = 2.5;
  x.beginPath(); x.moveTo(0, -r * 1.2); x.lineTo(r * 0.85, r * 0.8); x.lineTo(0, r * 0.35); x.lineTo(-r * 0.85, r * 0.8); x.closePath(); x.fill(); x.stroke();
  x.restore();
}
function label(x, text, sx, sy, a = 1) {
  x.font = `700 15px ${HAND}`; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = `rgba(20,20,50,${0.75 * a})`; x.fillStyle = `rgba(255,248,236,${a})`;
  x.strokeText(text, sx, sy); x.fillText(text, sx, sy);
}
function hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mixc(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
