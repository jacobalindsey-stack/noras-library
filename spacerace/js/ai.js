// Space Race: how the other drivers think. Ten times a second each one looks
// down the road, tries a dozen places it could be, and picks the best: clear of
// things it can't blast, near rocks and boost pads, and not too far to go.
import { clamp, wrapA, rnd, TAU } from './util.js';
import { wedge } from './race.js';
import { laneAt } from './course.js';
const PI = Math.PI, DIFF = [0.962, 0.994, 1.02];
const PICKY = { ast: 1, sat: 1, car: 1, comet: 1, tooth: 1, spire: 1 }, GOOD = { rock: 1, ammo: 2, cell: 3, letter: 0 };
const go = v => Math.sign(v) * Math.pow(Math.min(1, Math.abs(v)), 0.74); // how far to push the stick for a sideways speed
export function think(G, c, dt) {
  const A = c.ai, I = c.in, F = c.F, tube = F.T > 0.5, R = F.R, skill = c.p.skill ?? 1;
  if (c.done) { const k = 0.06; I.x = clamp((Math.sin(G.t * 0.5 + c.i * 2) * 9 - c.x) * k, -1, 1); I.y = tube ? 0 : clamp((Math.cos(G.t * 0.4 + c.i) * 4 - c.y) * k, -1, 1); I.fire = I.boost = I.missile = false; return; }
  // keep the race close: a little quicker when behind the players, a little slower when well ahead
  if (c.kind === 'bot') { let ref = null; for (const o of G.cars) if (o.kind !== 'bot') ref = ref === null ? o.s : Math.max(ref, o.s); if (ref !== null) { const gap = c.s - ref + ((G.o.diff ?? 1) ? 0 : c.i % 2 ? 230 : 90); const dv = G.o.diff ?? 1; c.band = DIFF[dv] * (1 + clamp(-gap / [1700, 3000, 5200][dv], [-0.16, -0.1, -0.055][dv], [0.03, 0.045, 0.05][dv])) * (c.i % 2 ? 1 : 0.996); } }
  A.t -= dt;
  if (A.t <= 0) {
    A.t = 0.1; const look = c.v * 1.7 + 40, L = []; for (const q of G.obj) if (q.live && q.s > c.s + 2 && q.s < c.s + look && q.t !== 'zebra' && q.t !== 'guard') L.push(q);
    const a0 = Math.atan2(c.x, -c.y), cand = [];
    if (tube) { for (let i = 0; i < 16; i++) { const a = a0 + (i - 8) / 16 * TAU * (F.K.rim ? 0.55 : 1); if (F.K.rim && Math.abs(a) > F.K.rim - 0.25) continue; cand.push({ a, x: Math.sin(a) * (R - 2), y: -Math.cos(a) * (R - 2), m: Math.abs(a - a0) * 0.9 }); } }
    else { cand.push({ x: c.x, y: c.y, m: 0 }, { x: 0, y: 0, m: 0.5 }); for (let i = 0; i < 12; i++) { const an = i / 12 * TAU, d = i % 3 === 0 ? 13 : i % 3 === 1 ? 27 : 46, x = c.x + Math.cos(an) * d, y = c.y + Math.sin(an) * d; if (Math.hypot(x, y) < R - 8) cand.push({ x, y, m: d * 0.02 }); } }
    for (const q of L) if (GOOD[q.t] && cand.length < 30 && rnd() < 0.5) cand.push({ x: q.x, y: q.y, a: tube ? a0 + wrapA(Math.atan2(q.x, -q.y) - a0) : 0, m: Math.hypot(q.x - c.x, q.y - c.y) * 0.02 }); else if (q.t === 'ring') cand.push({ x: q.x, y: q.y, m: 0.1 }); else if (q.t === 'pad' && Math.abs(wrapA(q.a - a0)) < 1.4) cand.push({ x: q.x, y: q.y, a: a0 + wrapA(q.a - a0), m: 0.1 });
    // side lanes: make up your mind once about each, then line up early
    let lane = c.lane; if (!tube && !lane) for (const q of G.lanes) if (q.a > c.s && q.a < c.s + look * 1.4) { if (A.lq !== q) { A.lq = q; A.lin = rnd() < (q.k === 'fast' ? 0.5 : 0.3); } if (A.lin) { const [x, y] = laneAt(q, q.a); cand.length = 0; cand.push({ x, y, m: 0 }); } break; }
    if (lane) { const [x, y] = laneAt(lane, c.s + 60); cand.length = 0; cand.push({ x, y, m: 0 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; cand.push({ x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 6, m: 0.15 }); } }
    let best = null, bs = 1e9;
    for (const k of cand) {
      let sc = k.m + rnd(0.25) * (2 - skill) + (F.kx * k.x - F.ky * k.y) * 6 * skill; // the inside line is the quick one
      if (!tube && !lane) for (const q of G.lanes) if (c.s + 120 > q.a && c.s < q.b) { const [x, y] = laneAt(q, c.s + 60); if (Math.hypot(k.x - x, k.y - y) < q.R + 5) sc += 5; }
      for (const q of L) {
        const ds = q.s - c.s, tt = ds / Math.max(60, c.v), nr = 1.6 - ds / look;
        if (q.t === 'gate') { const v = q.pat[wedge(k.x, k.y)]; sc += v === 2 ? 14 * nr : v === 1 ? 0.8 : 0; continue; }
        if (q.t === 'arm') { const an = q.ang + q.w * 1.7 * tt, a = Math.atan2(k.x, -k.y), d = Math.min(Math.abs(wrapA(a - an)), Math.abs(wrapA(a - an - PI))); if (d < 0.35) sc += 5 * nr; continue; }
        if (q.t === 'flare') { if (Math.atan2(k.x, -k.y) * q.side > -0.1) sc += 12 * nr; continue; }
        if (q.t === 'pad' || q.t === 'ring') { if (Math.hypot(q.x - k.x, q.y - k.y) < (q.t === 'ring' ? 7 : 3)) sc -= 2.2; continue; }
        const px = q.walk ? q.x + q.walk * tt : q.x, dd = Math.hypot(px - k.x, q.y - k.y);
        if (GOOD[q.t]) { if (dd < 4) sc -= 0.12 * GOOD[q.t]; continue; }
        if (q.t === 'haul') { if (Math.abs(px - k.x) < 22 && Math.abs(q.y - k.y) < 11) sc += 12 * nr; continue; }
        if (q.t === 'letter') continue; const sz = q.r * (q.sc || 1) + 3; if (dd < sz) sc += (q.big || q.t === 'alien' ? 12 : 2.6) * nr * (1.4 - dd / sz);
      }
      if (sc < bs) { bs = sc; best = k; }
    }
    if (best) { A.x = best.x; A.y = best.y; A.a = best.a ?? 0; }
  }
  const wob = Math.sin(G.t * 1.3 + A.seed * 5) * 0.12 * (1.6 - skill);
  if (tube) { const a = Math.atan2(c.x, -c.y); I.x = go(wrapA(A.a - a) * R * 5 / 56) + wob; I.y = 0; }
  else { const [ux, uy] = c.up, [rx, ry] = c.right, dx = A.x - c.x, dy = A.y - c.y; I.x = go((dx * rx + dy * ry) * 2.6 / 105) + wob * 0.6; I.y = go((dx * ux + dy * uy) * 2.6 / 88); }
  // fire at what's in the way, boost on the open road, and now and then a missile
  A.ft -= dt; if (A.ft <= 0) { A.ft = rnd(0.1, 0.35) / skill; const q = c.tgt; if (G.t > (A.mad || 0) + 2.5) { A.mad = G.t; A.cross = rnd() < [0, 0.25, 0.45][G.o.diff ?? 1]; } I.fire = !!q && (q.p ? A.cross && q.s - c.s < 200 : q.s - c.s < 430 && PICKY[q.t] === 1); if (!I.fire) for (const g of c.near || []) if (g.t === 'gate' && g.s > c.s && g.pat[wedge(c.x, c.y)] === 1) I.fire = true; }
  I.boost = false; A.bt -= dt; if (A.bt <= 0 && G.state === 'race') { A.bt = rnd(2, 5); if (!A.calm && c.charges > 0 && c.boostT <= 0 && c.padT <= 0 && !(c.kind === 'bot' && (G.o.diff ?? 1) < 2 && c.band < DIFF[G.o.diff ?? 1] * 0.97)) { I.boost = true; A.bt = rnd(2.5, 6); } }
  A.mt -= dt; if (A.mt <= 0 && G.state === 'race') { A.mt = rnd(9, 18); const ok = c.kind === 'me' || !(G.mAt > G.t - 10); if (c.missiles > 0 && c.place > 0 && ok && G.t > 14) { const t = c.lk.on && c.lk.q.s - c.s > 40 && c.lk.q.s - c.s < 520; if (t && rnd() < 0.35 + 0.2 * (G.o.diff ?? 1)) { I.missile = true; G.mAt = G.t; } } } 
}
