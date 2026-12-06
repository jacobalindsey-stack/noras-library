// Christmas Dash: the racers Santa meets around the world, each from a
// Christmas story somewhere else:
//   Mrs. Claus in her own sleigh (the North Pole)
//   Julbocken, the straw Yule Goat, with a tomte riding him (Sweden and Norway)
//   Ded Moroz, Grandfather Frost, in his troika of three white horses (Russia and Ukraine)
//   La Befana on her broom (Italy)
//   Krampus in a coal-black sleigh behind two black goats (the Alps; St. Nicholas's grumbly helper)
//   an elf on a flying toboggan, who races everyone
// Every racer is a group whose front is local -z, like the sleigh.
import { THREE, Geo, T, MAT } from './gfx.js';
import { makeReindeer, animReindeer, makeMrsClaus, makeElf, animElf, makeSanta } from './models.js';
import { makeSleigh } from './sleigh.js';

const part = (build, seed = 1, mat = MAT.vc, jit = 0.05) => { const g = new Geo(seed, jit); build(g); return g.mesh(mat); };
const pivot = (x, y, z, child) => { const p = new THREE.Group(); p.position.set(x, y, z); if (child) p.add(child); return p; };
const glowMat = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2), toneMapped: false });

// four legs on pivots so a goat or a horse can gallop through the sky
function legs(root, pts, build, seed) {
  return pts.map(([x, y, z], i) => { const p = pivot(x, y, z, part(build, seed + i)); root.add(p); return p; });
}
function gallop(u, dt, rate = 1) {
  u.t = (u.t || 0) + dt * rate;
  const a = u.t * 9;
  if (u.legs) u.legs.forEach((l, i) => { l.rotation.x = Math.sin(a + (i < 2 ? 0 : Math.PI) + (i % 2) * 0.6) * 0.75; });
  if (u.body) u.body.position.y = Math.abs(Math.sin(a)) * 0.08;
}

// ------------------------------------------------------------------ a goat: straw (the Yule Goat) or black (Krampus's)
export function makeGoat(o = {}) {
  const straw = !o.black, c = straw ? '#f2cc66' : '#2a2224', c2 = straw ? '#d8a840' : '#16121a', rib = straw ? '#d42636' : '#8a1a1a', horn = straw ? '#e0b050' : '#6a5a48';
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  body.add(part(g => {
    g.sphere(0.52, 10, 8, c, T(0, 0.9, 0, 0, 0, 0, 0.9, 0.85, 1.35));
    if (straw) for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; g.cyl(0.025, 0.025, 1.25, 3, c2, T(Math.cos(a) * 0.43, 0.9 + Math.sin(a) * 0.4, 0, Math.PI / 2)); } // bundled straw
    else for (let i = 0; i < 16; i++) g.cone(0.09, 0.26, 4, c2, T(Math.sin(i * 1.3) * 0.4, 1.05 + Math.cos(i * 2.1) * 0.14, -0.55 + i * 0.07, 0.6, 0, 0)); // shaggy fur
    g.torus(0.47, 0.07, 5, 16, rib, T(0, 0.9, 0.32, 0, 0, 0, 1, 0.92, 1)); g.torus(0.47, 0.07, 5, 16, rib, T(0, 0.9, -0.32, 0, 0, 0, 1, 0.92, 1)); // ribbons round the body
    g.cyl(0.15, 0.2, 0.55, 7, c, T(0, 1.25, 0.6, -0.5)); // neck
    g.box(0.3, 0.3, 0.44, c, T(0, 1.55, 0.86, 0.3)); // head
    g.cone(0.08, 0.26, 5, straw ? '#fff6e0' : '#4a3a3a', T(0, 1.3, 1.0, Math.PI)); // beard
    g.ball(0.045, 0, straw ? '#3a1a10' : '#ffb020', T(-0.13, 1.63, 1.0)); g.ball(0.045, 0, straw ? '#3a1a10' : '#ffb020', T(0.13, 1.63, 1.0));
    g.box(0.07, 0.15, 0.2, c2, T(-0.19, 1.66, 0.74, 0, 0, 0.7)); g.box(0.07, 0.15, 0.2, c2, T(0.19, 1.66, 0.74, 0, 0, -0.7)); // ears
    for (const s of [-1, 1]) g.torus(0.22, 0.06, 5, 12, horn, T(s * 0.14, 1.84, 0.64, 0, s * 1.2, 0), Math.PI * 1.35); // curly horns
    g.cone(0.09, 0.28, 5, c, T(0, 1.05, -0.72, -0.9)); // tail
    if (straw) { g.torus(0.15, 0.045, 4, 10, rib, T(0, 1.32, 0.66, -0.55)); g.ball(0.08, 1, '#f2b838', T(0, 1.18, 0.84)); } // bow and bell
  }, o.seed || 501, MAT.vc));
  const lg = legs(body, [[-0.24, 0.62, 0.42], [0.24, 0.62, 0.42], [-0.24, 0.62, -0.42], [0.24, 0.62, -0.42]], g => { g.cyl(0.085, 0.065, 0.55, 5, c, T(0, -0.27, 0)); g.box(0.12, 0.1, 0.14, '#3a2414', T(0, -0.57, 0.02)); }, (o.seed || 501) + 10);
  root.userData = { body, legs: lg };
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return root;
}
// ------------------------------------------------------------------ a horse for the troika (white, grey or dapple)
export function makeHorse(coat = '#eef0f8', mane = '#c8ccdc', seed = 520) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  body.add(part(g => {
    g.sphere(0.5, 10, 7, coat, T(0, 1.35, 0, 0, 0, 0, 0.8, 0.8, 1.7));
    g.cyl(0.18, 0.26, 0.85, 7, coat, T(0, 1.85, 0.8, -0.6)); g.box(0.28, 0.3, 0.62, coat, T(0, 2.2, 1.18, 0.35));
    g.box(0.1, 0.75, 0.3, mane, T(0, 2.0, 0.7, -0.6)); g.cone(0.12, 0.7, 5, mane, T(0, 1.2, -0.95, -0.5));
    g.ball(0.04, 0, '#1a1a2a', T(-0.14, 2.3, 1.26)); g.ball(0.04, 0, '#1a1a2a', T(0.14, 2.3, 1.26));
    g.box(0.06, 0.14, 0.08, coat, T(-0.09, 2.42, 1.0)); g.box(0.06, 0.14, 0.08, coat, T(0.09, 2.42, 1.0));
    g.box(0.84, 0.1, 0.5, '#c41e2e', T(0, 1.75, 0.1)); g.ball(0.07, 0, '#f2b838', T(0, 1.7, 0.4)); // harness and a bell
  }, seed));
  const lg = legs(body, [[-0.24, 1.0, 0.6], [0.24, 1.0, 0.6], [-0.24, 1.0, -0.6], [0.24, 1.0, -0.6]], g => { g.cyl(0.08, 0.06, 0.95, 5, coat, T(0, -0.48, 0)); g.box(0.12, 0.1, 0.14, '#3a3a4a', T(0, -0.97, 0.02)); }, seed + 10);
  root.userData = { body, legs: lg };
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return root;
}
// ------------------------------------------------------------------ the tomte: a little grey farm gnome with a red hat
function makeTomte() {
  return part(g => {
    g.cone(0.22, 0.5, 8, '#7a7a8a', T(0, 0.25, 0)); // tunic
    g.ball(0.13, 1, '#f0bd98', T(0, 0.58, 0)); g.ball(0.05, 0, '#e88a7a', T(0, 0.56, 0.12)); // face and nose
    g.cone(0.12, 0.34, 7, '#f4f1ea', T(0, 0.38, 0.06, Math.PI)); // beard
    g.cone(0.15, 0.55, 8, '#c41e2e', T(0, 0.88, -0.04, -0.25)); g.ball(0.04, 0, '#f4f1ea', T(0, 1.13, -0.13)); // hat
    g.box(0.08, 0.2, 0.08, '#4a3a2a', T(-0.1, -0.02, 0.08)); g.box(0.08, 0.2, 0.08, '#4a3a2a', T(0.1, -0.02, 0.08));
  }, 530);
}
// ------------------------------------------------------------------ Grandfather Frost: long blue coat, tall hat, long beard, a crystal staff
function makeFrost() {
  const root = new THREE.Group();
  root.add(part(g => {
    g.cone(0.42, 1.0, 10, '#2a5ab8', T(0, 0.5, 0)); g.cyl(0.43, 0.44, 0.1, 10, '#fbf8f2', T(0, 0.04, 0));
    g.box(0.06, 0.9, 0.05, '#fbf8f2', T(0, 0.5, 0.26, -0.38)); // fur down the front
    g.sphere(0.25, 9, 7, '#2a5ab8', T(0, 1.05, 0));
    g.ball(0.17, 1, '#f0bd98', T(0, 1.4, 0.02)); g.ball(0.05, 0, '#e88a7a', T(0, 1.38, 0.18));
    g.cone(0.17, 0.6, 8, '#fbf8f2', T(0, 1.06, 0.1, Math.PI)); // beard
    g.cyl(0.17, 0.19, 0.3, 9, '#2a5ab8', T(0, 1.66, 0)); g.cyl(0.2, 0.2, 0.09, 9, '#fbf8f2', T(0, 1.54, 0)); g.sphere(0.17, 9, 5, '#2a5ab8', T(0, 1.8, 0, 0, 0, 0, 1, 0.6, 1));
    g.cyl(0.03, 0.03, 1.6, 5, '#d8e0f0', T(0.45, 1.0, 0.1, 0, 0, -0.1)); // staff
  }, 540));
  const top = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), glowMat('#9ad8ff')); top.position.set(0.53, 1.82, 0.1); root.add(top);
  return root;
}
// ------------------------------------------------------------------ La Befana: headscarf, shawl, patched skirt, a sack of sweets, on her broom
export function makeBefana() {
  const root = new THREE.Group();
  root.add(part(g => {
    // the broom, front at -z
    g.cyl(0.035, 0.035, 2.6, 5, '#7a5a3a', T(0, 0.5, -0.2, Math.PI / 2));
    g.cone(0.32, 0.8, 9, '#d8b060', T(0, 0.5, 1.4, -Math.PI / 2)); g.torus(0.1, 0.03, 4, 8, '#8a3a2a', T(0, 0.5, 1.0));
    // Befana riding sidesaddle
    g.cone(0.38, 0.75, 9, '#3a2a4a', T(0.05, 0.62, 0.15)); g.box(0.2, 0.16, 0.02, '#8a6a2a', T(0.3, 0.55, 0.15, 0, 1.3, 0)); g.box(0.16, 0.14, 0.02, '#4a7a3a', T(-0.2, 0.5, 0.35, 0, -0.6, 0)); // patches
    g.sphere(0.22, 8, 6, '#7a3a2a', T(0.05, 1.05, 0.15)); // shawl
    g.ball(0.15, 1, '#e8b088', T(0.05, 1.33, 0.1)); g.cone(0.05, 0.16, 5, '#e09a78', T(0.05, 1.3, -0.07, -Math.PI / 2)); // face and her big nose
    g.sphere(0.17, 8, 6, '#5a6a2a', T(0.05, 1.4, 0.13, 0, 0, 0, 1, 0.9, 1.05)); g.cone(0.08, 0.2, 5, '#5a6a2a', T(0.05, 1.28, 0.3, 0.9)); // headscarf and its knot
    g.ball(0.025, 0, '#1a1010', T(-0.02, 1.36, -0.03)); g.ball(0.025, 0, '#1a1010', T(0.12, 1.36, -0.03));
    g.ball(0.07, 0, '#f4f1ea', T(-0.08, 1.3, 0.05)); g.ball(0.07, 0, '#f4f1ea', T(0.18, 1.3, 0.05)); // hair
    g.sphere(0.26, 8, 6, '#8a6a4a', T(0.05, 1.05, 0.45, 0, 0, 0, 1, 1.1, 0.9)); g.box(0.1, 0.06, 0.1, '#c41e2e', T(0.05, 1.32, 0.45)); // sack
    g.box(0.08, 0.35, 0.08, '#3a2a4a', T(0.25, 0.3, -0.05, 0.3)); g.box(0.12, 0.08, 0.18, '#2a1a1a', T(0.25, 0.14, -0.1)); // a dangling boot
  }, 550));
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return root;
}
// ------------------------------------------------------------------ Krampus: shaggy, horned, bells on his belt, a bundle of birch twigs, tongue out
export function makeKrampus() {
  const root = new THREE.Group();
  root.add(part(g => {
    g.sphere(0.4, 9, 7, '#3a2a22', T(0, 0.55, 0, 0, 0, 0, 1, 1.2, 0.9));
    for (let i = 0; i < 26; i++) { const a = i * 2.39, y = 0.2 + (i % 7) * 0.12; g.cone(0.09, 0.3, 4, i % 3 ? '#2a1e18' : '#4a3426', T(Math.cos(a) * 0.38, y, Math.sin(a) * 0.32, Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6)); }
    g.torus(0.39, 0.04, 4, 14, '#5a3a20', T(0, 0.45, 0, Math.PI / 2));
    for (let i = 0; i < 5; i++) g.ball(0.07, 0, '#e0b040', T(Math.cos(i * 1.2 - 2.4) * 0.4, 0.4, Math.sin(i * 1.2 - 2.4) * 0.34)); // bells
    g.sphere(0.24, 8, 6, '#4a2a22', T(0, 1.08, -0.05)); g.box(0.2, 0.14, 0.18, '#5a3228', T(0, 1.0, -0.22)); // head and snout
    for (const s of [-1, 1]) { g.torus(0.18, 0.05, 5, 10, '#d8c8a8', T(s * 0.18, 1.32, 0.02, 0.3, s * 1.0, 0), Math.PI * 1.4); g.cone(0.07, 0.2, 4, '#2a1e18', T(s * 0.25, 1.14, 0.08, 0, 0, s * 1.2)); }
    g.box(0.07, 0.24, 0.03, '#e84a6a', T(0, 0.86, -0.3, 0.3)); // the long silly tongue
    g.cyl(0.02, 0.05, 0.9, 5, '#8a6a3a', T(0.42, 0.75, -0.1, 0.4, 0, -0.3)); for (let i = 0; i < 5; i++) g.cyl(0.008, 0.012, 0.7, 3, '#a88a5a', T(0.47 + Math.sin(i) * 0.04, 1.2, -0.3 + Math.cos(i) * 0.04, 0.5, 0, -0.3)); // birch twigs
  }, 560));
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), glowMat('#ffb020')); e.position.set(s * 0.09, 1.12, -0.25); root.add(e); }
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return root;
}
// ------------------------------------------------------------------ a toboggan for an elf
function makeToboggan(c = '#c41e2e') {
  return part(g => {
    g.box(0.7, 0.08, 1.7, '#a8743e', T(0, 0.15, 0)); g.torus(0.28, 0.06, 5, 10, '#a8743e', T(0, 0.42, -0.85, 0, Math.PI / 2, 0), Math.PI);
    g.box(0.06, 0.08, 1.5, c, T(-0.36, 0.25, 0)); g.box(0.06, 0.08, 1.5, c, T(0.36, 0.25, 0));
  }, 570);
}

// ------------------------------------------------------------------ the racers, ready to fly
// make(key) returns { obj, tick(dt, speed), name, who }
export function makeRacer(key, o = {}) {
  const obj = new THREE.Group();
  const team = (n, build, gap = 3.2, y = 0.15, first = -4.6, cols = [-0.85, 0.85]) => {
    const list = [];
    for (let i = 0; i < n; i++) { const d = build(i); const row = Math.floor(i / cols.length), col = i % cols.length; d.position.set(cols[col], y, first - row * gap); d.rotation.y = Math.PI; obj.add(d); list.push(d); }
    return list;
  };
  let tick = () => {}, name = '', who = '';
  if (key === 'mrs') {
    name = o.name || 'Mrs. Claus'; who = 'Mrs. Claus';
    const s = makeSleigh(o.paint || 'plum'); obj.add(s);
    const m = makeMrsClaus(); m.scale.setScalar(1.05); m.position.set(0, 0.48, 0.42); m.rotation.y = Math.PI; obj.add(m);
    const u = m.userData; u.legL.rotation.x = u.legR.rotation.x = -1.45; u.armL.rotation.x = u.armR.rotation.x = -0.9;
    const deer = team(4, i => { const d = makeReindeer(60 + i); d.scale.setScalar(1.1); return d; });
    tick = (dt, sp) => deer.forEach(d => animReindeer(d, dt, sp / 24));
  } else if (key === 'santa' || key === 'elfsleigh') {
    // a friend's sleigh in a game together: Santa, or an elf driving a two-deer sleigh
    const elf = key === 'elfsleigh';
    name = o.name || (elf ? 'Elf' : 'Santa'); who = name;
    const s = makeSleigh(o.paint || (elf ? 'candy' : 'classic')); obj.add(s);
    let d;
    if (elf) { d = makeElf(o.elf || { tunic: '#2f9a4e', hat: '#c41e2e' }); d.scale.setScalar(1.35); d.position.set(0, 0.5, 0.42); }
    else { d = makeSanta(); d.userData.seated = true; d.position.set(0, 0.42, 0.42); }
    d.rotation.y = Math.PI; obj.add(d);
    const u = d.userData; if (u.legL && u.legR) u.legL.rotation.x = u.legR.rotation.x = -1.45; if (u.armL && u.armR) u.armL.rotation.x = u.armR.rotation.x = -0.9;
    const deer = team(elf ? 2 : 4, i => { const r = makeReindeer(70 + i + (elf ? 10 : 0)); r.scale.setScalar(1.1); return r; });
    tick = (dt, sp) => deer.forEach(r => animReindeer(r, dt, sp / 24));
  } else if (key === 'goat') {
    name = 'The Yule Goat'; who = 'Julbocken and the tomte';
    const g = makeGoat({ seed: 501 }); g.scale.setScalar(1.6); g.rotation.y = Math.PI; obj.add(g);
    const t = makeTomte(); t.scale.setScalar(1.35); t.position.set(0, 2.05, 0.15); t.rotation.y = Math.PI; obj.add(t);
    tick = (dt, sp) => gallop(g.userData, dt, sp / 26);
  } else if (key === 'troika') {
    name = 'Grandfather Frost'; who = 'Ded Moroz and his troika';
    const s = makeSleigh('aurora'); obj.add(s);
    const f = makeFrost(); f.position.set(0, 0.48, 0.45); f.rotation.y = Math.PI; obj.add(f);
    const hs = team(3, i => makeHorse(['#eef0f8', '#d8dce8', '#eef0f8'][i], '#b8bccc', 520 + i * 20), 0, 0.05, -4.4, [-1.25, 0, 1.25]);
    const duga = part(g => { g.torus(0.75, 0.07, 5, 16, '#c41e2e', T(0, 1.75, -4.4, 0, 0, 0), Math.PI); g.ball(0.14, 1, '#f2b838', T(0, 2.48, -4.4)); }, 590);
    obj.add(duga);
    tick = (dt, sp) => hs.forEach((h, i) => gallop(h.userData, dt + i * 0.001, sp / 26));
  } else if (key === 'befana') {
    name = 'La Befana'; who = 'La Befana';
    const b = makeBefana(); b.scale.setScalar(1.7); obj.add(b);
    let t = 0; tick = (dt) => { t += dt; b.position.y = Math.sin(t * 2.2) * 0.25; b.rotation.z = Math.sin(t * 1.3) * 0.08; };
  } else if (key === 'krampus') {
    name = 'Krampus'; who = 'Krampus';
    const s = makeSleigh('coal'); obj.add(s);
    const k = makeKrampus(); k.scale.setScalar(1.25); k.position.set(0, 0.45, 0.4); obj.add(k);
    const gs = team(2, i => { const g = makeGoat({ black: true, seed: 600 + i * 7 }); g.scale.setScalar(1.25); return g; });
    tick = (dt, sp) => gs.forEach(g => gallop(g.userData, dt, sp / 26));
  } else if (key === 'elf') {
    name = 'Jingle'; who = 'Jingle the elf';
    const t = makeToboggan('#2f9a4e'); t.scale.setScalar(1.6); obj.add(t);
    const e = makeElf({ tunic: '#c41e2e', hat: '#2f9a4e' }); e.scale.setScalar(1.7); e.position.set(0, 0.5, 0.3); e.rotation.y = Math.PI; obj.add(e);
    tick = (dt) => animElf(e, dt, 'idle');
  }
  // a soft glow so racers can be spotted far ahead
  return { obj, tick, name, who };
}
