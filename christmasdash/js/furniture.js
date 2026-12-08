// Christmas Dash: furniture for the houses. Each piece draws itself into the
// house's shared geometry and reports what it means for play: where Santa
// can't walk, surfaces that hold things (and wobble when bumped), places to
// hide, and spots where Elfy might be perched.
import { THREE, Geo, T, MAT } from './gfx.js';
import { makeTree } from './models.js';

// ctx: { g, glow, add(obj), obs(o), surf(o), hide(x,z), elfy(x,y,z), spot(name, v), r (rng) }
// every piece is built facing +z (toward the camera) and turned by rot quarter-turns
function placer(x, z, rot) {
  const a = rot * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
  const W = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const M = (lx, ly, lz, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => T(x, 0, z, 0, a, 0).multiply(T(lx, ly, lz, rx, ry, rz, sx, sy, sz));
  const R = (lx0, lz0, lx1, lz1) => { const p = [W(lx0, lz0), W(lx1, lz0), W(lx0, lz1), W(lx1, lz1)]; return { x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), z0: Math.min(...p.map(q => q[1])), z1: Math.max(...p.map(q => q[1])) }; };
  return { W, M, R, a };
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const FURN = {
  fireplace(ctx, x, z, rot, o = {}) {
    const { g, glow } = ctx, { M, R, W } = placer(x, z, rot);
    const brick = o.stone ? '#8a7a6a' : '#9a4a3a', brick2 = o.stone ? '#6a5a4a' : '#7a3428', wh = o.wh || 3.2;
    g.box(0.6, wh, 0.75, brick, M(-0.85, wh / 2, 0.375)); g.box(0.6, wh, 0.75, brick, M(0.85, wh / 2, 0.375));
    g.box(1.1, wh - 1.15, 0.75, brick, M(0, 1.15 + (wh - 1.15) / 2, 0.375));
    g.box(1.1, 1.15, 0.2, '#1a0e0c', M(0, 0.575, 0.1));
    for (let i = 0; i < 6; i++) g.box(0.28, 0.08, 0.02, brick2, M(-0.85 + (i % 2) * 1.7, 0.4 + Math.floor(i / 2) * 0.8, 0.76));
    g.box(2.7, 0.12, 0.38, o.stone ? '#5a4a3a' : '#5a3218', M(0, 1.36, 0.85)); // mantel
    g.box(2.6, 0.1, 0.75, '#5a5866', M(0, 0.05, 1.1)); // hearth
    g.box(0.5, 0.12, 0.12, '#4a2a1a', M(-0.15, 0.12, 0.35, 0, 0.4)); g.box(0.5, 0.12, 0.12, '#4a2a1a', M(0.15, 0.18, 0.35, 0, -0.5)); // logs
    // flames: animated by the house
    const fg = new Geo(301, 0); fg.cone(0.22, 0.6, 5, '#ff8a20', T(-0.12, 0.3, 0)); fg.cone(0.18, 0.5, 5, '#ffd040', T(0.14, 0.25, 0.02)); fg.cone(0.12, 0.35, 5, '#fff0a0', T(0, 0.18, 0.05));
    const flames = fg.mesh(MAT.glow, false); const [flx, flz] = W(0, 0.38); flames.position.set(flx, 0.12, flz); ctx.add(flames);
    // stockings and garland
    const n = o.stockings || 2;
    for (let i = 0; i < n; i++) { const sx = -0.9 + i * (1.8 / Math.max(1, n - 1 || 1)) * (n > 1 ? 1 : 0) + (n === 1 ? 0.9 : 0); g.box(0.2, 0.36, 0.1, ['#d42636', '#2f9a4e', '#3a6ad8', '#d42636'][i % 4], M(sx, 1.06, 1.02)); g.box(0.24, 0.1, 0.12, '#f4f1ea', M(sx, 1.25, 1.03)); g.box(0.22, 0.12, 0.1, ['#d42636', '#2f9a4e', '#3a6ad8', '#d42636'][i % 4], M(sx + 0.08, 0.92, 1.02)); }
    for (let i = 0; i < 9; i++) { g.ball(0.09, 0, '#1f7a3e', M(-1.3 + i * 0.325, 1.44, 1.0)); if (i % 2 === 0) glow.ball(0.035, 0, ['#ff4040', '#ffd040', '#40a0ff'][i % 3], M(-1.3 + i * 0.325, 1.5, 1.08)); }
    ctx.obs({ ...R(-1.15, 0, 1.15, 0.8), h: wh, tall: true, kind: 'fireplace' });
    const mantel = { ...R(-1.25, 0.72, 1.25, 1.02), y: 1.42, name: 'mantel' }; ctx.surf(mantel);
    ctx.surf({ ...R(0.75, 1.0, 1.25, 1.4), y: 0.1, name: 'hearth' });
    const [ex, ez] = W(0, 1.3), [fx, fz] = W(0, 0.45);
    ctx.spot('entry', V(ex, 0, ez)); ctx.spot('fire', V(fx, 0.55, fz)); ctx.spot('flames', flames);
    ctx.elfyAt(W(-1.0, 0.86), 1.42); ctx.elfyAt(W(0.95, 0.86), 1.42);
    return { mantel };
  },
  // a house with no chimney: Santa comes and goes by magic through the front door
  frontDoor(ctx, x, z, rot, o = {}) {
    const { g, glow } = ctx, { M, R, W } = placer(x, z, rot);
    const trim = '#efe8da', door = o.color || '#8a2430', dk = new THREE.Color(door).offsetHSL(0, 0, -0.07).getStyle(), wood = o.wood || '#6a4226';
    g.box(0.16, 2.5, 0.16, trim, M(-0.7, 1.25, 0.08)); g.box(0.16, 2.5, 0.16, trim, M(0.7, 1.25, 0.08)); g.box(1.6, 0.18, 0.18, trim, M(0, 2.56, 0.09));
    g.box(1.24, 2.4, 0.08, door, M(0, 1.2, 0.05));
    for (const px of [-0.28, 0.28]) { g.box(0.42, 0.78, 0.03, dk, M(px, 0.55, 0.1)); g.box(0.42, 0.42, 0.03, dk, M(px, 1.3, 0.1)); }
    glow.box(0.86, 0.42, 0.02, '#b88a48', M(0, 1.98, 0.1)); g.box(0.04, 0.42, 0.03, trim, M(0, 1.98, 0.115)); g.box(0.86, 0.04, 0.03, trim, M(0, 1.98, 0.115)); // the lit glass at the top
    g.ball(0.05, 0, '#e0b040', M(0.46, 1.05, 0.15)); // knob
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; g.ball(0.075, 0, i % 2 ? '#1f7a3e' : '#2a8a48', M(Math.cos(a) * 0.25, 1.55 + Math.sin(a) * 0.25, 0.15)); if (i % 3 === 0) glow.ball(0.028, 0, '#ff3040', M(Math.cos(a) * 0.25, 1.55 + Math.sin(a) * 0.25, 0.22)); }
    g.box(0.18, 0.1, 0.06, '#d42636', M(0, 1.3, 0.2)); g.box(0.06, 0.2, 0.04, '#d42636', M(-0.05, 1.18, 0.2, 0, 0, 0.3)); g.box(0.06, 0.2, 0.04, '#d42636', M(0.05, 1.18, 0.2, 0, 0, -0.3)); // wreath and bow
    for (let i = 0; i < 9; i++) { g.ball(0.09, 0, '#1f7a3e', M(-0.84 + i * 0.21, 2.7, 0.16)); if (i % 2 === 0) glow.ball(0.035, 0, ['#ff4040', '#ffd040', '#40a0ff'][i % 3], M(-0.84 + i * 0.21, 2.76, 0.24)); }
    g.box(1.1, 0.02, 0.55, '#7a4a2a', M(0, 0.012, 0.5)); g.box(0.9, 0.022, 0.38, '#a8743a', M(0, 0.014, 0.5)); // doormat
    // a little table on one side (things that can fall), a boot bench on the other
    g.box(0.72, 0.06, 0.42, wood, M(-1.18, 0.84, 0.24)); for (const [lx, lz] of [[-1.48, 0.07], [-0.88, 0.07], [-1.48, 0.41], [-0.88, 0.41]]) g.box(0.05, 0.81, 0.05, wood, M(lx, 0.405, lz));
    g.box(0.72, 0.08, 0.4, wood, M(1.18, 0.42, 0.22)); g.box(0.72, 0.38, 0.06, wood, M(1.18, 0.19, 0.05)); g.box(0.06, 0.38, 0.38, wood, M(0.84, 0.19, 0.22)); g.box(0.06, 0.38, 0.38, wood, M(1.52, 0.19, 0.22));
    g.box(0.16, 0.22, 0.3, '#3a2a22', M(1.06, 0.11, 0.62)); g.box(0.16, 0.22, 0.3, '#3a2a22', M(1.28, 0.11, 0.66, 0, 0.2)); // boots
    // stockings on hooks beside the door
    const n = o.stockings || 2;
    for (let i = 0; i < n; i++) { const sx = -0.95 - i * 0.28; g.box(0.18, 0.34, 0.1, ['#d42636', '#2f9a4e', '#3a6ad8'][i % 3], M(sx, 1.55, 0.1)); g.box(0.22, 0.09, 0.12, '#f4f1ea', M(sx, 1.74, 0.1)); g.box(0.03, 0.06, 0.06, '#c8a040', M(sx, 1.82, 0.05)); }
    ctx.obs({ ...R(-1.56, 0, -0.8, 0.48), h: 0.9, kind: 'table', jolt: true });
    ctx.obs({ ...R(0.8, 0, 1.56, 0.45), h: 0.46, kind: 'bench' });
    const mantel = { ...R(-1.52, 0.05, -0.84, 0.43), y: 0.87, name: 'mantel' }; ctx.surf(mantel);
    ctx.surf({ ...R(0.86, 0.05, 1.5, 0.4), y: 0.46, name: 'hearth' });
    const [ex, ez] = W(0, 1.3), [lx, lz] = W(0, 1.3);
    ctx.spot('entry', V(ex, 0, ez)); ctx.spot('lamp', V(lx, 2.5, lz)); 
    ctx.elfyAt(W(-1.3, 0.24), 0.87); ctx.elfyAt(W(1.3, 0.22), 0.46);
    return { mantel };
  },
  // a house with no chimney, where Santa floats in at the window: a big window with a
  // deep sill (candles) and a cushioned window seat (the carrots) under it
  windowNook(ctx, x, z, rot, o = {}) {
    const { g, glow } = ctx, { M, R, W } = placer(x, z, rot);
    const wood = o.wood || '#ece4d4', cush = o.color || '#2a5a8a';
    ctx.wins.push({ x, w: 1.7, sill: 0.95, top: 2.5 });
    g.box(2.1, 0.07, 0.34, wood, M(0, 0.91, 0.14)); // deep sill shelf
    g.box(2.0, 0.42, 0.5, wood, M(0, 0.21, 0.42)); g.box(1.9, 0.1, 0.46, cush, M(0, 0.47, 0.42)); // window seat and cushion
    for (const [lx, c] of [[-0.62, '#d42636'], [0.6, '#e8c860'], [0.05, '#f4f1ea']]) g.box(0.36, 0.3, 0.12, c, M(lx, 0.66, 0.24, -0.25)); // pillows
    for (let i = 0; i < 3; i++) g.box(0.5, 0.03, 0.42, '#c8a060', M(-0.6 + i * 0.6, 0.02, 0.42)); // drawer lines
    for (let i = 0; i < 7; i++) glow.ball(0.035, 0, ['#ff4040', '#ffd040', '#40a0ff', '#40ff80'][i % 4], M(-0.75 + i * 0.25, 2.62, 0.16)); // lights over the window
    g.box(0.22, 0.32, 0.22, '#a83232', M(0.9, 1.11, 0.14)); g.ball(0.2, 0, '#2f7a3e', M(0.9, 1.4, 0.14)); // a little poinsettia
    ctx.obs({ ...R(-1.0, 0.1, 1.0, 0.68), h: 0.52, kind: 'bench' });
    const mantel = { ...R(-1.0, 0.0, 1.0, 0.3), y: 0.95, name: 'mantel', high: true }; ctx.surf(mantel);
    ctx.surf({ ...R(-0.8, 0.22, 0.8, 0.62), y: 0.52, name: 'hearth' });
    const [ex, ez] = W(0, 1.3), [sx, sz] = W(0, 0.2);
    ctx.spot('entry', V(ex, 0, ez)); ctx.spot('lamp', V(ex, 2.5, ez)); ctx.spot('sill', V(sx, 0.95, sz));
    ctx.elfyAt(W(-0.8, 0.15), 0.95);
    return { mantel };
  },
  // a house with no chimney, where the reindeer magic Santa in: an upright piano with
  // candles on top, its bench, a little round table (the carrots) and a picture of the team
  parlorPiano(ctx, x, z, rot, o = {}) {
    const { g, glow } = ctx, { M, R, W } = placer(x, z, rot);
    const body = o.color || '#3a2218', hi = new THREE.Color(body).offsetHSL(0, 0, 0.06).getStyle();
    const px = -0.7;
    g.box(1.55, 1.22, 0.58, body, M(px, 0.61, 0.29)); g.box(1.6, 0.06, 0.62, hi, M(px, 1.25, 0.3)); // case and lid
    g.box(1.45, 0.08, 0.3, body, M(px, 0.72, 0.68)); g.box(1.36, 0.03, 0.2, '#f4f1ea', M(px, 0.775, 0.71)); // keyboard
    for (let i = 0; i < 18; i++) if (i % 7 !== 2 && i % 7 !== 6) g.box(0.04, 0.03, 0.11, '#141014', M(px - 0.64 + i * 0.075 + 0.037, 0.795, 0.66));
    g.box(0.07, 0.62, 0.07, body, M(px - 0.66, 0.31, 0.72)); g.box(0.07, 0.62, 0.07, body, M(px + 0.66, 0.31, 0.72)); // legs
    g.box(0.5, 0.32, 0.02, '#f8f4e8', M(px, 1.0, 0.6, -0.25)); // music
    g.box(0.9, 0.08, 0.36, body, M(px, 0.48, 1.08)); for (const lx of [-0.4, 0.4]) for (const lz of [0.93, 1.23]) g.box(0.05, 0.46, 0.05, body, M(px + lx, 0.23, lz)); // bench
    g.box(0.95, 0.66, 0.05, '#c8a040', M(px, 1.9, 0.03)); g.box(0.85, 0.56, 0.02, '#1a2450', M(px, 1.9, 0.06)); // a picture of the team flying past the moon
    glow.ball(0.09, 0, '#fff4c0', M(px + 0.25, 2.02, 0.08));
    for (let i = 0; i < 4; i++) g.box(0.1, 0.06, 0.02, '#8a5a32', M(px - 0.3 + i * 0.12, 1.82 + i * 0.03, 0.08));
    g.cyl(0.32, 0.32, 0.04, 14, '#6a4226', M(1.1, 0.62, 0.42)); g.cyl(0.04, 0.04, 0.6, 6, '#6a4226', M(1.1, 0.31, 0.42)); g.cyl(0.2, 0.2, 0.03, 10, '#6a4226', M(1.1, 0.02, 0.42)); // round table
    ctx.obs({ ...R(px - 0.8, 0, px + 0.8, 0.8), h: 1.3, tall: true, kind: 'piano', jolt: true });
    ctx.obs({ ...R(px - 0.47, 0.9, px + 0.47, 1.26), h: 0.52, kind: 'bench' });
    ctx.obs({ ...R(0.78, 0.1, 1.42, 0.74), h: 0.64, kind: 'table', jolt: true });
    const mantel = { ...R(px - 0.76, 0.05, px + 0.76, 0.56), y: 1.28, name: 'mantel' }; ctx.surf(mantel);
    ctx.surf({ ...R(0.86, 0.18, 1.34, 0.66), y: 0.64, name: 'hearth' });
    const [ex, ez] = W(0.45, 1.45);
    ctx.spot('entry', V(ex, 0, ez)); const [lx, lz] = W(px, 1.0); ctx.spot('lamp', V(lx, 2.3, lz));
    ctx.elfyAt(W(px + 0.55, 0.3), 1.28); ctx.elfyAt(W(1.1, 0.42), 0.64);
    return { mantel };
  },
  tree(ctx, x, z, rot, o = {}) {
    const t = makeTree(o.h || 2.5, { seed: o.seed || 131, pot: '#a83232' }); t.position.set(x, 0, z); t.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); ctx.add(t);
    ctx.obs({ x0: x - 0.6, x1: x + 0.6, z0: z - 0.6, z1: z + 0.6, h: 2.5, tall: true, kind: 'tree', soft: true });
    ctx.spot('tree', V(x, 0, z)); ctx.spot('treeObj', t);
    ctx.elfyAt([x + 0.2, z + 0.55], 1.3);
    return t;
  },
  sofa(ctx, x, z, rot, o = {}) {
    const { g } = ctx, { M, R, W } = placer(x, z, rot), c = o.color || '#7a2a3a', c2 = new THREE.Color(c).offsetHSL(0, 0, 0.08).getStyle();
    g.box(2.3, 0.42, 0.9, c, M(0, 0.21, 0)); g.box(2.3, 0.55, 0.25, c, M(0, 0.7, -0.33)); g.box(0.25, 0.62, 0.9, c, M(-1.15, 0.31, 0)); g.box(0.25, 0.62, 0.9, c, M(1.15, 0.31, 0));
    g.box(1.0, 0.14, 0.62, c2, M(-0.52, 0.49, 0.08)); g.box(1.0, 0.14, 0.62, c2, M(0.52, 0.49, 0.08));
    g.box(0.36, 0.3, 0.12, '#e8c860', M(-0.75, 0.68, -0.15, -0.3)); g.box(0.36, 0.3, 0.12, '#2f9a4e', M(0.8, 0.68, -0.15, -0.3)); // cushions
    ctx.obs({ ...R(-1.28, -0.47, 1.28, 0.47), h: 0.95, kind: 'sofa', jolt: true });
    if (o.hide !== false) ctx.hide(...W(0.4, -0.95));
    const [sx, sz] = W(0, 0.05); ctx.spot('sofaSeat', V(sx, 0.56, sz)); ctx.spot('sofaRot', rot);
    ctx.elfyAt(W(1.0, -0.3), 0.98); const [px, pz] = W(-0.6, 0.1); ctx.perch(V(px, 0.56, pz));
    return {};
  },
  armchair(ctx, x, z, rot, o = {}) {
    const { g } = ctx, { M, R, W } = placer(x, z, rot), c = o.color || '#2a5a7a';
    g.box(0.95, 0.42, 0.9, c, M(0, 0.21, 0)); g.box(0.95, 0.6, 0.22, c, M(0, 0.72, -0.34)); g.box(0.2, 0.6, 0.9, c, M(-0.47, 0.3, 0)); g.box(0.2, 0.6, 0.9, c, M(0.47, 0.3, 0));
    g.box(0.6, 0.12, 0.6, new THREE.Color(c).offsetHSL(0, 0, 0.1).getStyle(), M(0, 0.48, 0.06));
    ctx.obs({ ...R(-0.55, -0.47, 0.55, 0.47), h: 0.95, kind: 'chair', jolt: true });
    ctx.perch(V(W(0, 0.05)[0], 0.55, W(0, 0.05)[1]));
    ctx.elfyAt(W(0, 0.05), 0.55);
  },
  coffeeTable(ctx, x, z, rot, o = {}) {
    const { g } = ctx, { M, R } = placer(x, z, rot);
    g.box(1.3, 0.08, 0.66, '#6a3a1e', M(0, 0.42, 0)); for (const [a, b] of [[-0.58, -0.27], [0.58, -0.27], [-0.58, 0.27], [0.58, 0.27]]) g.box(0.07, 0.4, 0.07, '#4a2812', M(a, 0.2, b));
    g.box(1.1, 0.04, 0.5, '#5a3018', M(0, 0.12, 0));
    ctx.obs({ ...R(-0.68, -0.36, 0.68, 0.36), h: 0.46, kind: 'table', jolt: true });
    ctx.surf({ ...R(-0.6, -0.28, 0.6, 0.28), y: 0.46, name: 'coffee' });
  },
  sideTable(ctx, x, z, rot, o = {}) {
    const { g } = ctx, { M, R } = placer(x, z, rot);
    g.cyl(0.3, 0.3, 0.06, 10, '#6a3a1e', M(0, 0.6, 0)); g.cyl(0.05, 0.08, 0.58, 6, '#4a2812', M(0, 0.29, 0)); g.cyl(0.22, 0.22, 0.04, 8, '#4a2812', M(0, 0.02, 0));
    ctx.obs({ ...R(-0.3, -0.3, 0.3, 0.3), h: 0.63, kind: 'table', jolt: true });
    ctx.surf({ ...R(-0.2, -0.2, 0.2, 0.2), y: 0.63, name: 'side' });
  },
  bookshelf(ctx, x, z, rot, o = {}) {
    const { g } = ctx, { M, R, W } = placer(x, z, rot), w = o.w || 1.5, r = ctx.r;
    g.box(w, 2.0, 0.08, '#4a2812', M(0, 1.0, 0.04)); g.box(0.07, 2.0, 0.4, '#5a3218', M(-w / 2, 1.0, 0.2)); g.box(0.07, 2.0, 0.4, '#5a3218', M(w / 2, 1.0, 0.2));
    for (let s = 0; s < 5; s++) { g.box(w, 0.05, 0.4, '#5a3218', M(0, s * 0.48 + 0.04, 0.2)); if (s < 4) { let bx = -w / 2 + 0.08; while (bx < w / 2 - 0.15) { const bw = 0.05 + r() * 0.07, bh = 0.26 + r() * 0.14; g.box(bw, bh, 0.28, r.pick(['#a8323a', '#2a5a8a', '#3a7a4a', '#c89a3a', '#6a3a7a', '#e8dcc0']), M(bx + bw / 2, s * 0.48 + 0.07 + bh / 2, 0.22, 0, 0, r() < 0.15 ? 0.2 : 0)); bx += bw + 0.01; } } }
    g.box(w + 0.06, 0.06, 0.42, '#5a3218', M(0, 2.0, 0.21));
    ctx.obs({ ...R(-w / 2 - 0.05, 0, w / 2 + 0.05, 0.45), h: 2.0, tall: true, kind: 'shelf', jolt: true });
    ctx.surf({ ...R(-w / 2 + 0.1, 0.05, w / 2 - 0.1, 0.38), y: 2.03, name: 'shelftop', high: true });
    ctx.elfyAt(W(0, 0.22), 2.03);
  },
  clock(ctx, x, z, rot) {
    const { g, glow } = ctx, { M, R, W } = placer(x, z, rot);
    g.box(0.6, 2.1, 0.4, '#5a3218', M(0, 1.05, 0.2)); g.box(0.66, 0.12, 0.46, '#4a2812', M(0, 2.12, 0.2)); g.box(0.5, 0.12, 0.44, '#4a2812', M(0, 0.06, 0.2));
    g.cyl(0.22, 0.22, 0.04, 14, '#f4ecd8', M(0, 1.7, 0.41, Math.PI / 2)); g.box(0.02, 0.16, 0.02, '#111', M(0.03, 1.74, 0.44, 0, 0, -0.4)); g.box(0.02, 0.11, 0.02, '#111', M(-0.03, 1.72, 0.44, 0, 0, 0.9));
    g.box(0.36, 0.7, 0.03, '#2a1a10', M(0, 0.95, 0.41)); g.ball(0.07, 1, '#e8b83a', M(0, 0.75, 0.43));
    ctx.obs({ ...R(-0.33, 0, 0.33, 0.42), h: 2.1, tall: true, kind: 'clock' });
    const [cx, cz] = W(0, 0.3); ctx.spot('clock', V(cx, 1.5, cz)); ctx.elfyAt(W(0, 0.2), 2.18);
  },
  rug(ctx, x, z, rot, o = {}) {
    const { g } = ctx, { M, R } = placer(x, z, rot), w = o.w || 3, d = o.d || 2, c = o.color || '#8a2a3a', c2 = o.color2 || '#e8c860';
    g.box(w, 0.025, d, c, M(0, 0.013, 0)); g.box(w - 0.3, 0.03, d - 0.3, c2, M(0, 0.014, 0)); g.box(w - 0.45, 0.035, d - 0.45, c, M(0, 0.016, 0));
    for (let i = 0; i < 3; i++) g.box(0.3, 0.04, 0.3, c2, M(-w / 4 + i * w / 4, 0.018, 0, 0, Math.PI / 4));
    ctx.rug({ ...R(-w / 2, -d / 2, w / 2, d / 2) });
  },
  counter(ctx, x, z, rot, o = {}) {
    const { g, glow } = ctx, { M, R, W } = placer(x, z, rot), L = o.len || 3.5;
    g.box(L, 0.86, 0.62, o.cab || '#e8dcc0', M(0, 0.43, 0.31)); g.box(L + 0.04, 0.06, 0.66, '#3a3a4a', M(0, 0.89, 0.33));
    for (let i = 0; i < Math.floor(L / 0.6); i++) { g.box(0.5, 0.6, 0.02, new THREE.Color(o.cab || '#e8dcc0').offsetHSL(0, 0, -0.06).getStyle(), M(-L / 2 + 0.33 + i * 0.6, 0.42, 0.63)); g.box(0.12, 0.03, 0.03, '#c8c8d0', M(-L / 2 + 0.33 + i * 0.6, 0.62, 0.65)); }
    g.box(0.6, 0.04, 0.42, '#b8c0d0', M(-L * 0.2, 0.93, 0.3)); g.cyl(0.03, 0.03, 0.3, 5, '#c8c8d0', M(-L * 0.2, 1.06, 0.08)); // sink
    for (const [a, b] of [[0.25, 0.18], [0.55, 0.18], [0.25, 0.45], [0.55, 0.45]]) g.cyl(0.1, 0.1, 0.02, 10, '#1a1a1a', M(L * 0.18 + a, 0.93, b));
    glow.box(0.1, 0.03, 0.03, '#ff5030', M(L * 0.18 + 0.4, 0.8, 0.63));
    g.box(L, 0.7, 0.35, o.cab || '#e8dcc0', M(0, 2.05, 0.18)); // cupboards
    ctx.obs({ ...R(-L / 2, 0, L / 2, 0.68), h: 0.92, kind: 'counter', jolt: true });
    ctx.surf({ ...R(-L / 2 + 0.1, 0.1, L / 2 - 0.1, 0.58), y: 0.92, name: 'counter' });
    ctx.perch(V(W(-L / 2 + 0.3, 0.35)[0], 0.95, W(-L / 2 + 0.3, 0.35)[1]));
  },
  fridge(ctx, x, z, rot) {
    const { g } = ctx, { M, R, W } = placer(x, z, rot);
    g.box(0.8, 1.9, 0.7, '#e8eef4', M(0, 0.95, 0.35)); g.box(0.78, 0.02, 0.02, '#a8b0c0', M(0, 1.25, 0.71)); g.box(0.04, 0.4, 0.04, '#a8b0c0', M(0.3, 1.55, 0.73)); g.box(0.04, 0.4, 0.04, '#a8b0c0', M(0.3, 0.9, 0.73));
    g.box(0.18, 0.22, 0.01, '#f4e060', M(-0.15, 1.5, 0.71, 0, 0, 0.1)); g.box(0.16, 0.2, 0.01, '#a0d0ff', M(0.05, 1.0, 0.71, 0, 0, -0.1)); // drawings on the fridge
    ctx.obs({ ...R(-0.42, 0, 0.42, 0.72), h: 1.9, tall: true, kind: 'fridge' });
    const [hx, hz] = W(0, 0.4); ctx.spot('fridge', V(hx, 1.0, hz)); ctx.elfyAt(W(0, 0.35), 1.92);
  },
  kitchenTable(ctx, x, z, rot, o = {}) {
    const { g } = ctx, { M, R, W } = placer(x, z, rot), w = o.w || 1.6, d = o.d || 1.0, cl = o.cloth || '#c83a3a';
    g.box(w, 0.06, d, '#7a4a2a', M(0, 0.74, 0)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(0.07, 0.72, 0.07, '#5a3218', M(a * (w / 2 - 0.1), 0.36, b * (d / 2 - 0.1)));
    g.box(w + 0.1, 0.02, d + 0.1, cl, M(0, 0.78, 0)); for (let i = 0; i < 6; i++) g.box((w + 0.1) / 6 * 0.5, 0.021, d + 0.1, '#f4f1ea', M(-w / 2 + (i + 0.25) * (w + 0.1) / 6, 0.781, 0));
    g.box(w + 0.1, 0.3, 0.02, cl, M(0, 0.63, d / 2 + 0.05)); g.box(w + 0.1, 0.3, 0.02, cl, M(0, 0.63, -d / 2 - 0.05));
    const chair = (cx, cz, ry) => { g.box(0.42, 0.05, 0.42, '#8a5a3a', M(cx, 0.45, cz, 0, ry)); const bz = 0.19; g.box(0.42, 0.5, 0.05, '#8a5a3a', M(cx - Math.sin(ry) * bz, 0.72, cz - Math.cos(ry) * bz, 0, ry)); for (const [a, b] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) g.box(0.04, 0.45, 0.04, '#6a3a1e', M(cx + a, 0.22, cz + b)); };
    if (o.chairs !== false) { chair(-w / 4, -d / 2 - 0.35, 0); chair(w / 4, -d / 2 - 0.35, 0); chair(-w / 4, d / 2 + 0.35, Math.PI); chair(w / 4, d / 2 + 0.35, Math.PI); if (o.six) { chair(-w / 2 - 0.4, 0, Math.PI / 2); chair(w / 2 + 0.4, 0, -Math.PI / 2); } }
    const cz = o.chairs === false ? 0 : 0.6;
    ctx.obs({ ...R(-w / 2 - (o.six ? 0.6 : 0.05), -d / 2 - cz, w / 2 + (o.six ? 0.6 : 0.05), d / 2 + cz), h: 0.8, kind: 'table', jolt: true });
    ctx.surf({ ...R(-w / 2 + 0.12, -d / 2 + 0.1, w / 2 - 0.12, d / 2 - 0.1), y: 0.8, name: o.name || 'table' });
    ctx.hide(...W(w / 2 + (o.six ? 1.0 : 0.45), 0));
    ctx.perch(V(W(-w / 4, -d / 2 - 0.35)[0], 0.48, W(-w / 4, -d / 2 - 0.35)[1]));
  },
  hutch(ctx, x, z, rot) {
    const { g } = ctx, { M, R, W } = placer(x, z, rot);
    g.box(1.6, 0.9, 0.5, '#5a3218', M(0, 0.45, 0.25)); g.box(1.6, 1.1, 0.3, '#5a3218', M(0, 1.45, 0.15)); g.box(1.7, 0.06, 0.55, '#4a2812', M(0, 0.92, 0.27)); g.box(1.7, 0.08, 0.34, '#4a2812', M(0, 2.04, 0.16));
    for (let i = 0; i < 5; i++) { g.cyl(0.13, 0.13, 0.02, 10, '#f4f1ea', M(-0.6 + i * 0.3, 1.45, 0.28, Math.PI / 2 - 0.2)); g.cyl(0.13, 0.13, 0.02, 10, '#a8c8e8', M(-0.6 + i * 0.3, 1.8, 0.28, Math.PI / 2 - 0.2)); }
    ctx.obs({ ...R(-0.82, 0, 0.82, 0.55), h: 2.0, tall: true, kind: 'hutch', jolt: true });
    ctx.surf({ ...R(-0.7, 0.32, 0.7, 0.5), y: 0.95, name: 'hutch' });
    ctx.elfyAt(W(0.4, 0.16), 2.08);
  },
  stairs(ctx, x, z, rot, o = {}) {
    // a staircase along a side wall, climbing toward the back and up out of sight
    const { g } = ctx, { M, R, W } = placer(x, z, rot), n = 9, depth = 0.34, w = 1.1;
    for (let i = 0; i < n; i++) { g.box(w, 0.25 * (i + 1), depth, '#7a4a2a', M(0, 0.125 * (i + 1), -i * depth)); g.box(w, 0.04, depth + 0.02, '#8a2a3a', M(0, 0.25 * (i + 1) + 0.02, -i * depth)); }
    g.box(0.08, 1.0, 0.08, '#4a2812', M(-w / 2, 0.75, 0.1)); g.ball(0.07, 1, '#4a2812', M(-w / 2, 1.28, 0.1));
    for (let i = 0; i < n; i += 2) g.box(0.04, 0.9, 0.04, '#f4f1ea', M(-w / 2, 0.25 * (i + 1) + 0.45, -i * depth));
    g.box(0.06, 0.06, n * depth, '#4a2812', M(-w / 2, 0.25 * n / 2 + 1.0, -n * depth / 2 + 0.1, Math.atan2(0.25, depth)));
    ctx.obs({ ...R(-w / 2 - 0.06, -n * depth + depth / 2, w / 2, depth / 2 + 0.12), h: 2.4, tall: true, kind: 'stairs' });
    ctx.elfyAt(W(-w / 2, 0.1), 1.36);
  },
  coatRack(ctx, x, z, rot) {
    const { g } = ctx, { M, R, W } = placer(x, z, rot);
    g.cyl(0.04, 0.05, 1.8, 6, '#4a2812', M(0, 0.9, 0)); g.cyl(0.22, 0.25, 0.05, 8, '#4a2812', M(0, 0.03, 0));
    g.box(0.4, 0.8, 0.2, '#3a5a8a', M(0.12, 1.3, 0.05, 0, 0, 0.1)); g.box(0.38, 0.75, 0.2, '#8a3a2a', M(-0.12, 1.32, -0.05, 0, 0, -0.1)); g.torus(0.14, 0.05, 4, 8, '#d42636', M(0, 1.6, 0.08, Math.PI / 2));
    ctx.obs({ ...R(-0.3, -0.3, 0.3, 0.3), h: 1.9, kind: 'rack', jolt: true });
    ctx.hide(...W(0, -0.55)); ctx.elfyAt(W(0, 0), 1.85);
  },
  bench(ctx, x, z, rot) {
    const { g } = ctx, { M, R } = placer(x, z, rot);
    g.box(1.4, 0.08, 0.45, '#7a4a2a', M(0, 0.45, 0)); g.box(0.08, 0.42, 0.4, '#5a3218', M(-0.6, 0.21, 0)); g.box(0.08, 0.42, 0.4, '#5a3218', M(0.6, 0.21, 0));
    g.box(0.3, 0.2, 0.12, '#3a2a2a', M(-0.4, 0.06, 0.1)); g.box(0.3, 0.2, 0.12, '#5a3a2a', M(-0.05, 0.06, 0.12)); // boots
    ctx.obs({ ...R(-0.72, -0.24, 0.72, 0.24), h: 0.5, kind: 'bench', jolt: true });
    ctx.surf({ ...R(-0.6, -0.15, 0.6, 0.15), y: 0.49, name: 'bench' });
  },
  toyChest(ctx, x, z, rot) {
    const { g } = ctx, { M, R, W } = placer(x, z, rot);
    g.box(1.0, 0.5, 0.55, '#3a7ac8', M(0, 0.25, 0)); g.box(1.04, 0.08, 0.6, '#f2c040', M(0, 0.53, 0)); g.box(0.6, 0.2, 0.02, '#f4f1ea', M(0, 0.3, 0.28));
    ctx.obs({ ...R(-0.52, -0.3, 0.52, 0.3), h: 0.57, kind: 'chest', jolt: true });
    ctx.surf({ ...R(-0.42, -0.2, 0.42, 0.2), y: 0.57, name: 'chest' }); ctx.elfyAt(W(0, 0), 0.58); const [qx, qz] = W(0.2, 0); ctx.perch(V(qx, 0.6, qz));
  },
  rockingHorse(ctx, x, z, rot) {
    const { g } = ctx, { M, R } = placer(x, z, rot);
    g.torus(0.55, 0.04, 4, 12, '#a83232', M(0, 0.55, 0, 0, Math.PI / 2, 0), Math.PI); g.box(0.25, 0.3, 0.8, '#f4e8d0', M(0, 0.7, 0)); g.box(0.2, 0.4, 0.25, '#f4e8d0', M(0, 0.95, 0.4, -0.4)); g.box(0.06, 0.35, 0.2, '#8a3a1a', M(0, 1.0, 0.25, -0.4)); g.box(0.27, 0.06, 0.3, '#d42636', M(0, 0.86, -0.05));
    ctx.obs({ ...R(-0.25, -0.55, 0.25, 0.55), h: 1.1, kind: 'toy', jolt: true });
  },
  trainTable(ctx, x, z, rot) {
    const { g } = ctx, { M, R, W } = placer(x, z, rot);
    g.box(1.6, 0.06, 1.0, '#6a9a4a', M(0, 0.42, 0)); for (const [a, b] of [[-0.7, -0.4], [0.7, -0.4], [-0.7, 0.4], [0.7, 0.4]]) g.box(0.07, 0.4, 0.07, '#5a3218', M(a, 0.2, b));
    g.torus(0.38, 0.03, 3, 20, '#5a4a3a', M(0, 0.46, 0, Math.PI / 2, 0, 0, 1.6, 1, 1));
    const tg = new Geo(302, 0.03); tg.box(0.16, 0.12, 0.1, '#d42636', T(0, 0.06, 0)); tg.box(0.06, 0.08, 0.06, '#222', T(0.05, 0.15, 0)); tg.box(0.14, 0.1, 0.1, '#2a5ab8', T(-0.2, 0.05, 0)); tg.box(0.14, 0.1, 0.1, '#2f9a4e', T(-0.38, 0.05, 0));
    const train = tg.mesh(); ctx.add(train); ctx.spot('train', { obj: train, cx: x, cz: z, y: 0.47, a: rot * Math.PI / 2 });
    ctx.obs({ ...R(-0.82, -0.52, 0.82, 0.52), h: 0.5, kind: 'table', jolt: true });
    ctx.surf({ ...R(-0.7, -0.4, 0.7, 0.4), y: 0.46, name: 'train' });
  },
  beanbag(ctx, x, z) { const { g } = ctx; g.sphere(0.5, 8, 5, '#e86a9a', T(x, 0.25, z, 0, 0, 0, 1, 0.55, 1)); ctx.obs({ x0: x - 0.45, x1: x + 0.45, z0: z - 0.45, z1: z + 0.45, h: 0.5, kind: 'soft' }); ctx.perch(V(x, 0.45, z)); },
  shelves(ctx, x, z, rot) {
    const { g } = ctx, { M, R, W } = placer(x, z, rot), r = ctx.r;
    g.box(1.4, 1.4, 0.06, '#f4f1ea', M(0, 0.7, 0.03)); for (let s = 0; s < 4; s++) g.box(1.4, 0.04, 0.35, '#f4f1ea', M(0, s * 0.45 + 0.02, 0.18));
    for (let s = 0; s < 3; s++) for (let i = 0; i < 4; i++) { const c = r.pick(['#d42636', '#2a6ad8', '#f2c040', '#2f9a4e', '#e86a9a']); if (r() < 0.5) g.box(0.2, 0.2, 0.2, c, M(-0.5 + i * 0.33, s * 0.45 + 0.14, 0.18, 0, r())); else g.ball(0.11, 1, c, M(-0.5 + i * 0.33, s * 0.45 + 0.15, 0.18)); }
    ctx.obs({ ...R(-0.72, 0, 0.72, 0.38), h: 1.4, kind: 'shelf', jolt: true });
    ctx.surf({ ...R(-0.6, 0.08, 0.6, 0.3), y: 1.42, name: 'toyshelf', high: true }); ctx.elfyAt(W(0.3, 0.18), 1.42);
  },
  plant(ctx, x, z) { const { g } = ctx; g.cyl(0.22, 0.17, 0.4, 7, '#c86a3a', T(x, 0.2, z)); g.ball(0.35, 1, '#2f7a3e', T(x, 0.75, z)); g.ball(0.25, 1, '#3a8a4a', T(x + 0.12, 1.05, z - 0.05)); ctx.obs({ x0: x - 0.28, x1: x + 0.28, z0: z - 0.28, z1: z + 0.28, h: 1.1, kind: 'plant', jolt: true }); },
  piano(ctx, x, z, rot) {
    const { g } = ctx, { M, R, W } = placer(x, z, rot);
    g.box(1.5, 1.2, 0.55, '#1a1418', M(0, 0.6, 0.27)); g.box(1.4, 0.06, 0.25, '#f4f1ea', M(0, 0.72, 0.62)); for (let i = 0; i < 10; i++) g.box(0.05, 0.03, 0.14, '#111', M(-0.6 + i * 0.13, 0.76, 0.58));
    ctx.obs({ ...R(-0.76, 0, 0.76, 0.78), h: 1.2, kind: 'piano', jolt: true }); ctx.surf({ ...R(-0.6, 0.1, 0.6, 0.45), y: 1.22, name: 'piano' }); ctx.elfyAt(W(-0.5, 0.25), 1.22);
  },
  strawBed(ctx, x, z) { // a Georgia Buns bed: a pile of pine straw
    const { g } = ctx, r = ctx.r;
    g.sphere(0.6, 8, 4, '#c8963a', T(x, 0, z, 0, 0, 0, 1.2, 0.35, 0.9));
    for (let i = 0; i < 14; i++) g.box(0.5, 0.015, 0.03, r.pick(['#d8a84a', '#b8862a', '#e8c06a']), T(x + (r() - 0.5) * 1.1, 0.16 + r() * 0.06, z + (r() - 0.5) * 0.8, 0, r() * 3, 0));
  },
  island(ctx, x, z, rot) {
    const { g } = ctx, { M, R } = placer(x, z, rot);
    g.box(2.0, 0.88, 0.9, '#8a6a4a', M(0, 0.44, 0)); g.box(2.1, 0.06, 1.0, '#e8dcc0', M(0, 0.91, 0));
    ctx.obs({ ...R(-1.05, -0.5, 1.05, 0.5), h: 0.94, kind: 'counter', jolt: true }); ctx.surf({ ...R(-0.9, -0.38, 0.9, 0.38), y: 0.94, name: 'island' });
  },
};
