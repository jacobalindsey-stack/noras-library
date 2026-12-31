// Christmas Dash: the Midnight Run, Mrs. Claus's own secret sled run, for New Year's Eve.
// It's found by tapping the firework rocket stuck in the snow on the title screen
// three times (it stands there from New Year's Eve to January 6), or at any time of
// year by spelling JOLLY on Santa's Sled Run. After that it stays in Games.
//
// Santa's asleep. Mrs. Claus has strapped two firework rockets to her sled and has
// till midnight to get down the mountain. Twice as long as Santa's run and half as
// fast again: down through the silver forest, off the edge of the gorge onto a road
// of northern lights (which loops the loop, twice), into the sparkling cider caves,
// round and round and out through the neck of the bottle like a cork, through the
// works of the great clock and out through its face, then down Firework Mountain with
// the New Year's ball rolling after her. Off the ramp at the bottom her patchwork
// quilt opens as a parachute, the ball lands on top of the village clock, it strikes
// twelve, and the new year is written across the sky. Then the quilt is yours to fly
// (glide.js) until you land.
//
// The ride itself (sliding round the trough, jumps, bumps, picking things up, the
// chase, the camera) is SledRun's, in sled.js. This file is the mountain, the things
// on it and the ending. The letters are the new year's numbers: catch all four.
import { THREE, Geo, T, MAT, haloTexture, labelSprite } from './gfx.js';
import { animSanta, makeMrsClaus, makeSanta, makeElfy, makeElf, animElf, makePresent, GIFT_COLORS, CREW } from './models.js';
import { S, Spot, setReverb } from './audio.js';
import { playSong, setTempo, setKey } from './music.js';
import { clamp, lerp, damp, rng, fbm, smooth } from './util.js';
import { NAMES } from './names.js';
import {
  SledRun, SLED, V, UP, TAU, wrapA, OFF, G_, GA, PTS, addKinds, newFrame, orient, bar, look, fmtT, W_fog,
  addForest, addPortal, addStart, addVillage, makeSledModel, makeSnowman, makeRock, makeBell,
} from './sled.js';
import { Glide, glowPoints } from './glide.js';

// ------------------------------------------------------------------ the course
addKinds({
  top: { R: 9, tm: 1.05, surf: 'snow', vc: 46 },
  silver: { R: 9.5, tm: 1.05, surf: 'snow', vc: 56 },
  aurora: { R: 9, tm: 1.05, surf: 'ice', vc: 62, bare: true },
  ledge: { R: 9, tm: 1.05, surf: 'snow', vc: 60 },
  cider: { R: 6.5, tm: Math.PI, surf: 'ice', tube: true, vc: 62 },
  square: { R: 9, tm: 1.0, surf: 'snow', vc: 60 },
  works: { R: 8, tm: 0.95, surf: 'wood', vc: 58, bare: true },
  sparks: { R: 10.5, tm: 1.1, surf: 'snow', vc: 72 },
  mega: { R: 9, tm: 0.95, surf: 'snow', vc: 0, bare: true },
});
// [metres, turn in degrees (+ = left), drop per metre, kind, extras]; the northern lights must start and
// stop on a multiple of 60 (counting from -40), because they are drawn with a light of their own
const SEGS = [
  [OFF, 0, 0.02, 'top'],
  [60, 0, 0.16, 'top'],
  [150, -35, 0.25, 'silver'],
  [140, 60, 0.29, 'silver'],
  [110, -20, 0.24, 'silver'],
  [140, -50, 0.3, 'silver'],
  [140, 35, 0.27, 'silver'],
  // ---- 740: off the edge of the gorge
  [160, 0, 0.1, 'aurora'],
  [220, 0, 0.02, 'aurora', { loop: 1, lat: 26 }],
  [130, 70, 0.17, 'aurora'],
  [130, -70, 0.2, 'aurora'],
  [200, 0, 0.02, 'aurora', { loop: 1, lat: -25 }],
  [120, 45, 0.2, 'aurora'],
  [180, -45, 0.2, 'aurora'],
  // ---- 1880: the far side
  [60, 0, 0.18, 'ledge'],
  [90, 20, 0.2, 'cider'],
  [340, -360, 0.28, 'cider'],
  [130, 60, 0.2, 'cider'],
  [130, -40, 0.17, 'cider'],
  [70, 0, 0.1, 'cider'],
  // ---- 2700: pop!
  [180, 0, 0.13, 'square'],
  [160, 25, 0.12, 'works'],
  [160, -25, 0.14, 'works'],
  [160, 0, 0.12, 'works'],
  // ---- 3360: out through the clock's face, and down Firework Mountain
  [60, 0, 0.2, 'sparks'],
  [200, -45, 0.35, 'sparks'],
  [220, 65, 0.37, 'sparks'],
  [200, -60, 0.39, 'sparks'],
  [220, 50, 0.37, 'sparks'],
  [180, -20, 0.39, 'sparks'],
  [140, 10, 0.35, 'sparks'],
  [44, 0, -0.42, 'mega'],
];
const Z = { sky0: 740, sky1: 1880, cave0: 1940, cave1: 2700, neck: 2630, works0: 2880, works1: 3360 };
const KICKERS = [
  { lip: 300, up: 9, h: 1.4 },
  { lip: 736, up: 10, h: 1.8, gap: 30, edge: true },
  { lip: 2705, up: 4, h: 0.6, pop: 11.6 },
  { lip: 3560, up: 8, h: 1.4 },
  { lip: 3880, up: 8, h: 1.5 },
  { lip: 4230, up: 8, h: 1.5 },
];
const LOOKS = {
  forest: look('#9a90ff', '#5e4c9e', 1.05, '#1c1650', 0.0038, 7, 0),
  aurora: look('#7af0d0', '#5a40a8', 1.0, '#0c1844', 0.0019, 6, 0),
  cider: look('#ffc870', '#8a4a10', 1.0, '#4e2608', 0.011, 12, 5),
  works: look('#ffd8a0', '#5a3a6a', 1.0, '#2a1638', 0.0062, 6, 0),
  chase: look('#a090ff', '#6a4a9a', 1.0, '#201850', 0.003, 7, 0),
};
const GOLD = '#f2b838', PLUM = '#7a3aa8', CREAM = '#f8f0e0';
const LIGHTS = ['#ffd040', '#ffffff', '#ff70d0', '#8ad0ff', '#c0a0ff'];
// the year that's coming: from July on it's next year, in the first half of the year it's the one just begun
export const newYear = (d = new Date()) => d.getFullYear() + (d.getMonth() >= 6 ? 1 : 0);

// when the rocket is stuck in the snow on the title: from New Year's Eve (and the evening before, for the impatient)
// to January 6, by the device's own calendar. Adding ?rocket to the address puts it there at any time.
export const rocketSeason = (d = new Date()) => /[?&]rocket\b/.test(location.search) || (d.getMonth() === 11 && d.getDate() >= 30) || (d.getMonth() === 0 && d.getDate() <= 6);

export const MIDNIGHT = {
  id: 'midnight', segs: SEGS, kickers: KICKERS, build: buildMidnight, looks: LOOKS, tube: [Z.cave0, Z.cave1], level: 70,
  phys: { pull: 1.5, drag: 0.00115, fric: 0.2, cruise: 0.62, tuck: 4, vmin: 18, vmax: 94, boostv: 106, start: 22, vl: 16, vlt: 19, hop: 8, kick: 13, grab: 2.1, see: 420, snd: 0.5, wind: [42, 34], shake: 74, fov: [30, 0.3, 16], tempo: [40, 45, 0.22] },
  get letters() { return String(newYear()).split(''); },
  zone: kn => ({ top: 'forest', silver: 'forest', aurora: 'aurora', ledge: 'forest', cider: 'cider', square: 'forest', works: 'works', sparks: 'chase', mega: 'chase' })[kn],
  ball: { from: Z.works1 + 10, at: Z.works1 - 4, r0: 2.6, r1: 8.6, gap: [46, 26], spit: 80 },
  sky: { top: '#05041c', mid: '#1c1250', horizon: '#4c3a96', moonDir: [0.17, 0.44, -0.88], moonSize: 190, aur1: '#3affa0', aur2: '#ff5ab0' },
  row: 2, cols: 22, groundRow: 4, sparks: 1300,
  trackMat: F => F.kname === 'aurora' ? auroraMat() : null,
  noGround: (F, s) => (s > Z.sky0 - 3 && s < Z.sky1 + 1) || (s > Z.cave0 + 36 && s < Z.cave1 - 36),
  ground: groundM, surf: surfM, lip: lipM, decorate: decoM,
};

// ------------------------------------------------------------------ the shape and colour of the mountain
function groundM(TK, F, d) {
  const am = Math.min(F.tm, Math.PI), lipK = clamp((2.4 - am) / 1.2, 0, 1), kn = F.kname;
  const dRim = F.R * Math.sin(am) + 4.5 * lipK, yRim = F.C.y + F.R * (1 - Math.cos(am)) - 0.3 * lipK;
  const s = F.s || 0, ad = Math.abs(d), out = ad - dRim;
  if (F.tube) return { y: F.C.y + 2 * F.R + 4 + Math.max(0, 28 - ad * 0.22) + fbm(d * 0.03, s * 0.03) * 10, inner: false, rock: true };
  if (out < 0 && !F.gap) return { y: yRim, inner: true, dRim };
  let side = 0.13, bumpy = 26;
  if (kn === 'sparks' || kn === 'mega') side = d < 0 ? -0.42 : 0.3;
  if (kn === 'works' || kn === 'square') { side = 0.02; bumpy = out < 30 ? 0 : 10; }
  return { y: yRim + out * side + (fbm(d * 0.02 + 7, s * 0.02) - 0.45) * clamp(out / 30, 0, 1) * bumpy, inner: false, dRim };
}
function surfM(F, a, am, s, j, R, col, c2) {
  const kn = F.kname, k = Math.abs(a) / am;
  if (F.tube) {
    // amber cider, and green glass once she's in the neck of the bottle
    const g = smooth(clamp((s - Z.neck) / 14, 0, 1));
    col.set('#f0a83a').lerp(c2.set('#a8560e'), clamp(fbm(a * 2.2 + 3, s * 0.06) * 1.6 - 0.35, 0, 1));
    if (R() < 0.07) col.set('#ffe6a8');
    if (g > 0) col.lerp(c2.set(Math.floor(s / 4) % 2 ? '#2c9a58' : '#23804a'), g);
    return col;
  }
  if (kn === 'works') { col.set(j % 2 ? '#a87830' : '#946526'); if (s % 12 < 2) col.set('#6a3a8a'); return col; }
  col.set('#e2e0fb').lerp(c2.set('#ffffff'), clamp(k * 1.4, 0, 1)).multiplyScalar(0.95 + R() * 0.05);
  if (Math.abs(a) < 0.1) col.multiplyScalar(0.93);
  return col;
}
function lipM(F, s, k, col, R) {
  const kn = F.kname, odd = Math.floor(s / 4) % 2 === 0;
  if (kn === 'works') col.set(k === 1 ? (odd ? PLUM : GOLD) : '#5a3a20');
  else if (k === 1 && odd && (kn === 'top' || kn === 'sparks' || kn === 'mega' || kn === 'square')) col.set(kn === 'sparks' ? '#e8a820' : PLUM);
  else col.set('#f6f4ff').multiplyScalar(0.96 + R() * 0.05);
}
// the lights along the track: star lamps in the forest, hoops of stars in the sky, striped posts on Firework Mountain
const star2 = (g, r, c, m) => g.add(new THREE.OctahedronGeometry(r, 0), c, m.clone().multiply(T(0, 0, 0, 0, 0, 0, 1, 1, 0.4)));
function decoM(W, TK, F, s, g, glow, R, am, lipK) {
  const kn = F.kname, Q = V();
  if (F.tube) {
    // bubbles rising round the walls in strings
    for (let k = 0; k < 3; k++) { const a = s * 0.04 + k * TAU / 3; TK.pt(F, a, 0.1, Q); glow.ball(0.08 + (Math.floor(s) % 5) * 0.03, 0, k ? '#ffd890' : '#fff4d0', T(Q.x, Q.y, Q.z)); }
    return;
  }
  if (kn === 'works') return;
  if (kn === 'aurora') {
    if (s % 60 === 0) {
      // a hoop of stars to fly through, square across the track wherever it's pointing
      const r = F.R + 6, c = V().copy(F.C).addScaledVector(F.u, F.R), hue = (s / 60) % LIGHTS.length;
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; Q.copy(c).addScaledVector(F.r, Math.cos(a) * r).addScaledVector(F.u, Math.sin(a) * r); if (i % 2) glow.ball(0.2, 0, '#ffffff', T(Q.x, Q.y, Q.z)); else star2(glow, 0.62, LIGHTS[(i / 2 + hue) % 5 | 0], orient(Q, F.u, F.t)); }
    }
    if (s % 20 === 0) { const sg = (s / 20) % 2 ? 1 : -1; TK.pt(F, sg * am, 1.6, Q); Q.addScaledVector(F.r, sg * 3.6); star2(glow, 0.5, '#ffe070', orient(Q, F.u, F.t)); }
    return;
  }
  if (s % 24 === 0) for (const sg of [-1, 1]) {
    if ((s / 24 + (sg > 0 ? 1 : 0)) % 2) continue;
    TK.pt(F, sg * am, 0, Q); Q.addScaledVector(F.r, sg * 2.6 * lipK);
    if (kn === 'silver' || kn === 'ledge') {
      g.cyl(0.09, 0.13, 3.4, 6, '#c8c4e8', T(Q.x, Q.y + 1.7, Q.z)); star2(glow, 0.5, '#ffe070', T(Q.x, Q.y + 3.9, Q.z, 0, F.yaw, 0));
    } else {
      for (let i = 0; i < 6; i++) g.cyl(0.13, 0.13, 0.6, 6, i % 2 ? CREAM : kn === 'sparks' ? '#e8a820' : PLUM, T(Q.x, Q.y + 0.3 + i * 0.6, Q.z));
      glow.ball(0.36, 1, LIGHTS[(s / 24 + 40) % 5 | 0], T(Q.x, Q.y + 3.9, Q.z));
    }
  }
  if (s % 80 === 40 && kn !== 'mega' && s > 30) {
    // an arch of lights, gold and plum
    const L = TK.pt(F, -am, 0, V()).addScaledVector(F.r, -1.2 * lipK), Rr = TK.pt(F, am, 0, V()).addScaledVector(F.r, 1.2 * lipK), H = (F.R + 5) * 0.8; let prev = null;
    for (let i = 0; i <= 16; i++) {
      const u = i / 16, p = V().lerpVectors(L, Rr, u); p.y += Math.sin(u * Math.PI) * H;
      if (prev) g.cyl(1, 1, 1, 5, i % 2 ? GOLD : PLUM, bar(prev, p, 0.18));
      if (i % 2 === 0) glow.ball(0.24, 0, LIGHTS[(i / 2) % 5], T(p.x, p.y - 0.3, p.z));
      if (i === 8) star2(glow, 0.8, '#ffe070', T(p.x, p.y + 0.7, p.z, 0, F.yaw, 0));
      prev = p;
    }
  }
}

// ------------------------------------------------------------------ the northern lights: a road you can see through
let _aur = null, _curt = null;
const TIME = { value: 0 };
function auroraMat() {
  return _aur || (_aur = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, uniforms: { time: TIME },
    vertexShader: 'varying vec2 vU; varying float vD; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float time; varying vec2 vU; varying float vD;
      void main(){
        float x = vU.x, s = vU.y, ax = min(abs(x), 1.4);
        vec3 green = vec3(0.05, 0.72, 0.42), teal = vec3(0.04, 0.42, 0.72), violet = vec3(0.36, 0.14, 0.86), pink = vec3(0.9, 0.16, 0.56);
        float w = 0.5 + 0.5 * sin(s * 0.034 + time * 0.9 + x * 0.8), w2 = 0.5 + 0.5 * sin(s * 0.013 - time * 0.5 + 1.7);
        vec3 c = mix(green, teal, w);
        c = mix(c, mix(violet, pink, w2), smoothstep(0.25, 1.0, ax) * 0.85);
        // long threads of light running with the track, and pulses rolling down it
        float th = 0.62 + 0.38 * sin(x * 34.0 + sin(s * 0.06) * 2.5 + sin(s * 0.021 + time) * 3.0);
        float pulse = smoothstep(0.86, 1.0, sin(s * 0.21 - time * 5.0));
        c = c * (0.34 + 0.5 * th) + c * pulse * 0.7;
        float rim = smoothstep(0.96, 1.04, ax) * (1.0 - smoothstep(1.2, 1.4, ax));
        c += vec3(0.75, 1.0, 0.9) * rim * 0.9;
        float a = (0.8 + 0.1 * th) * (1.0 - smoothstep(1.2, 1.4, ax)) * clamp(1.15 - vD * 0.0011, 0.0, 1.0);
        gl_FragColor = vec4(c, a);
      }`,
  }));
}
// curtains of light hanging up from both edges
function curtainMat() {
  return _curt || (_curt = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { time: TIME },
    vertexShader: 'varying vec2 vU; varying float vD; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float time; varying vec2 vU; varying float vD;
      void main(){
        float s = vU.x, y = clamp(vU.y, 0.0, 1.0);
        float folds = 0.5 + 0.5 * sin(s * 0.9 + sin(s * 0.13 + time * 0.7) * 4.0), slow = 0.55 + 0.45 * sin(s * 0.05 - time * 0.8);
        vec3 c = mix(vec3(0.08, 0.9, 0.5), vec3(0.6, 0.18, 0.95), smoothstep(0.1, 0.9, y));
        float a = (1.0 - y) * (1.0 - y) * (0.2 + 0.5 * folds) * slow * smoothstep(3.0, 14.0, vD) * clamp(1.1 - vD * 0.0012, 0.0, 1.0);
        gl_FragColor = vec4(c * a * 0.75, 1.0);
      }`,
  }));
}
function addCurtains(W, TK) {
  const F = newFrame(), Q = V();
  for (let c0 = Z.sky0; c0 < Z.sky1; c0 += 60) {
    const pos = [], uv = [], idx = [];
    for (const sg of [-1, 1]) {
      let prev = -1;
      for (let s = c0; s <= c0 + 60; s += 3) {
        if (s < Z.sky0 + 28) continue;
        TK.at(Math.min(s, Z.sky1 - 1), F); TK.pt(F, sg * F.tm, 0, Q); Q.addScaledVector(F.r, sg * 3.2);
        const b = pos.length / 3; pos.push(Q.x, Q.y, Q.z); Q.addScaledVector(F.u, 8.5).addScaledVector(F.r, sg * 2.5); pos.push(Q.x, Q.y, Q.z); uv.push(s, 0, s, 1);
        if (prev >= 0) idx.push(prev, prev + 1, b, prev + 1, b + 1, b);
        prev = b;
      }
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, curtainMat()); m.renderOrder = 3; W.scene.add(m);
  }
}
// the gorge: rock faces where the ground stops and starts again, and a sea of cloud far below
function addGorge(W, TK, R) {
  for (const [s, out] of [[Z.sky0 - 4, 1], [Z.sky1 + 1, -1]]) {
    const F = TK.at(s, newFrame()); F.s = s; const g = new Geo(1300 + s, 0.09), th = V(F.t.x, 0, F.t.z).normalize();
    const pos = [], D = [-190, -150, -120, -95, -76, -60, -46, -36, -28, -18, -11, -5, 0, 5, 11, 18, 28, 36, 46, 60, 76, 95, 120, 150, 190];
    const top = d => { const gd = groundM(TK, F, d); return gd.inner ? F.C.y + F.R * (1 - Math.cos(Math.min(F.tm, Math.asin(clamp(Math.abs(d) / F.R, 0, 1))))) - 0.4 : gd.y; };
    const at = (d, lv) => { const j = lv ? 5 + R() * 9 : 0; return V().copy(F.C).addScaledVector(F.r, d).addScaledVector(th, out * (lv * 6 + j)).setY(top(d) - [0, 14, 42, 95, 190][lv]); };
    const rows = [0, 1, 2, 3, 4].map(lv => D.map(d => at(d, lv)));
    for (let lv = 0; lv < 4; lv++) for (let i = 0; i < D.length - 1; i++) { const a = rows[lv][i], b = rows[lv][i + 1], c = rows[lv + 1][i], d = rows[lv + 1][i + 1]; for (const v of [a, c, b, b, c, d]) pos.push(v.x, v.y, v.z); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.add(bg, '#6a6090'); bg.dispose(); W.scene.add(g.mesh(MAT.vcDouble, false));
  }
  // clouds: one big soft sheet
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), r = rng(88);
  x.fillStyle = 'rgba(150,140,220,0.34)'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { const px = r() * 256, py = r() * 256, q = 14 + r() * 34; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const gr = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, q); const b = 190 + r() * 50 | 0; gr.addColorStop(0, `rgba(${b},${b - 8},255,0.3)`); gr.addColorStop(1, `rgba(${b},${b - 8},255,0)`); x.fillStyle = gr; x.fillRect(px + ox - q, py + oy - q, q * 2, q * 2); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4);
  const mid = TK.at((Z.sky0 + Z.sky1) / 2, newFrame()).C, m = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: '#9088d8' }));
  m.rotation.x = -Math.PI / 2; m.position.set(mid.x, TK.at(Z.sky1, newFrame()).C.y - 72, mid.z); m.renderOrder = 1; m.userData.own = true; W.scene.add(m);
}

// ------------------------------------------------------------------ things built once
function faceTexture(h, m, bright) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d');
  x.translate(256, 256);
  const gr = x.createRadialGradient(0, 0, 20, 0, 0, 256); gr.addColorStop(0, bright ? '#fffbe8' : '#fff2c8'); gr.addColorStop(0.8, '#ffdf98'); gr.addColorStop(1, '#e8b050');
  x.fillStyle = gr; x.beginPath(); x.arc(0, 0, 254, 0, 7); x.fill();
  x.lineWidth = 14; x.strokeStyle = '#6a2f92'; x.beginPath(); x.arc(0, 0, 244, 0, 7); x.stroke(); x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 176, 0, 7); x.stroke();
  x.fillStyle = '#4a1a6a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 50px Georgia, serif';
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { x.save(); x.rotate(i * Math.PI / 6); x.translate(0, -209); x.fillText(n, 0, 0); x.restore(); });
  for (let i = 0; i < 60; i++) { x.save(); x.rotate(i * TAU / 60); x.fillRect(-2, -174, 4, i % 5 ? 8 : 16); x.restore(); }
  const hand = (a, len, w) => { x.save(); x.rotate(a); x.beginPath(); x.moveTo(-w, 26); x.lineTo(-w * 0.8, -len * 0.7); x.lineTo(-w * 2, -len * 0.7); x.lineTo(0, -len); x.lineTo(w * 2, -len * 0.7); x.lineTo(w * 0.8, -len * 0.7); x.lineTo(w, 26); x.fill(); x.restore(); };
  hand((h + m / 60) * Math.PI / 6, 118, 9); hand(m * TAU / 60, 168, 7); x.beginPath(); x.arc(0, 0, 17, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function clockFace(r, h, m, k = 1.05) {
  const f = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ map: faceTexture(h, m), color: new THREE.Color(k, k, k), side: THREE.DoubleSide, toneMapped: false }));
  f.userData.own = true; return f;
}
function makeGear(teeth, seed, cols = ['#d89a2a', '#8a5a1a', '#f0c050']) {
  const g = new Geo(1100 + seed, 0.05), R0 = 1;
  // a unit gear lying in its own xy plane
  g.add(new THREE.TorusGeometry(0.8, 0.13, 4, 24), cols[0]);
  for (let i = 0; i < teeth; i++) { const a = i / teeth * TAU; g.box(0.17, 0.2, 0.17, cols[0], T(Math.cos(a) * R0, Math.sin(a) * R0, 0, 0, 0, a - Math.PI / 2)); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.box(0.1, 0.72, 0.1, cols[1], T(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0, 0, 0, a - Math.PI / 2)); }
  g.cyl(0.2, 0.2, 0.3, 10, cols[2], T(0, 0, 0, Math.PI / 2));
  return g.geometry();
}
// the works of the great clock: the track runs in at its door and out through its face
function addWorks(W, TK, R) {
  const F = newFrame(), g = new Geo(1200, 0.05), glow = new Geo(1201, 0), soft = new Geo(1202, 0);
  const HW = 17, HH = 24, s0 = Z.works0, s1 = Z.works1;
  const frame = s => { TK.at(s, F); return new THREE.Matrix4().makeBasis(F.r, UP, V(F.t.x, 0, F.t.z).normalize()).setPosition(F.C); };
  for (let s = s0; s < s1; s += 10) {
    const M = frame(s + 5), box = (w, h, d, c, x, y, z, gg = g) => gg.box(w, h, d, c, M.clone().multiply(T(x, y, z))), n = (s - s0) / 10;
    for (const sg of [-1, 1]) {
      box(0.8, HH + 4, 10.6, n % 2 ? '#3c2a62' : '#443070', sg * HW, HH / 2 - 2, 0);
      box(HW - 6.2, 0.4, 10.6, '#5a3a20', sg * (HW + 6.2) / 2, 4.3, 0); // a walkway either side
      box(0.18, 0.18, 10.6, GOLD, sg * 7.9, 5.6, 0); box(0.16, 1.2, 0.16, GOLD, sg * 7.9, 5, 0);
      box(0.5, HH, 0.7, '#a87828', sg * (HW - 0.5), HH / 2, -5); // brass ribs up the wall
      if (n % 3 === 1) { box(0.2, 5, 3, '#ffd080', sg * (HW - 0.5), 15.5, 0, soft); box(0.3, 0.3, 3.6, GOLD, sg * (HW - 0.55), 12.9, 0); box(0.3, 0.3, 3.6, GOLD, sg * (HW - 0.55), 18.1, 0); }
    }
    box(HW * 2 + 1, 0.8, 10.6, '#2e2050', 0, HH + 0.4, 0);
    if (n % 2 === 0) box(HW * 2, 0.6, 0.7, '#a87828', 0, HH - 0.6, 0);
    if (n % 4 === 2) { // a lantern on a chain
      const q = V(0, HH - 4.5, 0).applyMatrix4(M); g.cyl(0.05, 0.05, 4, 4, GOLD, T(q.x, q.y + 2.3, q.z)); glow.ball(0.6, 1, '#ffcf80', T(q.x, q.y, q.z));
    }
  }
  // the front, with its own clock over the door, and the back, which is all face
  const M0 = frame(s0 - 0.4), M1 = frame(s1), put = (M, m) => M.clone().multiply(m);
  for (const sg of [-1, 1]) { g.box(HW - 8.6, HH + 18, 1.2, '#4c3478', put(M0, T(sg * (HW + 9.6) / 2, (HH + 18) / 2 - 2, 0))); for (let i = 0; i < 14; i++) g.box(0.9, 1, 1.4, i % 2 ? CREAM : GOLD, put(M0, T(sg * 10, 0.5 + i, -0.2))); }
  g.box(20.5, HH + 3, 1.2, '#4c3478', put(M0, T(0, 14 + (HH + 3) / 2 - 1, 0)));
  for (let i = 0; i < 14; i++) g.box(1.5, 0.8, 1.4, i % 2 ? CREAM : GOLD, put(M0, T(-9.75 + i * 1.5, 14.2, -0.2)));
  for (let i = 0; i < 16; i++) { const q = V(-10 + i * 20 / 15, 14.9, -0.9).applyMatrix4(M0); glow.ball(0.26, 0, LIGHTS[i % 5], T(q.x, q.y, q.z)); }
  g.cone(13, 16, 4, '#7a3aa8', put(M0, T(0, HH + 24, 6, 0, Math.PI / 4, 0, 1.45, 1, 1.1)));
  g.torus(7.6, 0.7, 6, 36, GOLD, put(M0, T(0, 26.5, -0.9)));
  const f0 = clockFace(7.4, 11, 57); f0.applyMatrix4(put(M0, T(0, 26.5, -0.85, 0, Math.PI, 0))); W.scene.add(f0);
  const lb = labelSprite('THE MIDNIGHT CLOCK', { size: 60, color: '#ffe070', stroke: '#2a0a4a', h: 2.6, depthTest: true }); lb.position.copy(V(0, 17, -1.6).applyMatrix4(M0)); W.scene.add(lb);
  // the round hole the face sits in (the face itself is smashed on the way out, so it belongs to the run)
  const ring = new THREE.RingGeometry(12.6, 30, 40, 1); g.add(ring, '#4c3478', put(M1, T(0, 11, 0))); ring.dispose(); g.torus(12.7, 0.8, 6, 44, GOLD, put(M1, T(0, 11, 0)));
  for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, q = V(Math.cos(a) * 13.7, 11 + Math.sin(a) * 13.7, 0.8).applyMatrix4(M1); if (q.y > F.C.y - 1) glow.ball(0.3, 0, LIGHTS[i % 5], T(q.x, q.y, q.z)); }
  const sg0 = labelSprite('NO SLEDS IN THE CLOCK!', { size: 60, color: '#ffe070', stroke: '#2a0a4a', h: 1.8, depthTest: true }); sg0.position.copy(V(0, 13, 0).applyMatrix4(frame(s0 + 64))); W.scene.add(sg0);
  W.scene.add(g.mesh(MAT.vcDouble, false), glow.mesh(MAT.glow, false), soft.mesh(MAT.glowSoft, false));
  // the gears: flat against the walls, and four great rings that turn round the track itself
  const gs = [makeGear(14, 1), makeGear(18, 2, ['#b8742a', '#6a3a1a', '#f0c050']), makeGear(12, 3, ['#c8c4e0', '#7a70a0', '#f0c050'])];
  // (they all hang in one group, shown only while she's in the clock or coming up to it)
  const inner = W.inner = new THREE.Group(); inner.userData.free = true; W.scene.add(inner);
  const add = (s, geo, M, r, sp) => { const o = new THREE.Group(); o.applyMatrix4(M); const m = new THREE.Mesh(geo, MAT.vc); m.scale.set(r, r, Math.min(r, 3)); o.add(m); inner.add(o); W.tick.push((at, t) => { o.visible = s > at - 14 && s < at + 230; m.rotation.z = t * sp; }); return m; };
  for (let i = 0, s = s0 + 18; s < s1 - 12; s += 23, i++) for (const sg of [-1, 1]) {
    const M = frame(s + (sg > 0 ? 9 : 0)), r = 3 + ((i * 7 + (sg > 0 ? 3 : 0)) % 5) * 0.9, sp = (3.2 / r) * (i % 2 ? 1 : -1) * sg;
    add(s, gs[(i + (sg > 0 ? 1 : 0)) % 3], put(M, T(sg * (HW - 1.6), 6.5 + r + (i % 3) * 2.2, 0, 0, Math.PI / 2, 0)), r, sp);
  }
  const rg = new Geo(1290, 0.04); rg.add(new THREE.TorusGeometry(13.2, 0.9, 5, 48), '#d89a2a'); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; rg.box(1.1, 1.5, 1.6, i % 2 ? '#f0c050' : '#b8742a', T(Math.cos(a) * 12, Math.sin(a) * 12, 0, 0, 0, a - Math.PI / 2)); }
  const ringG = rg.geometry(), lg = new Geo(1291, 0); for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * TAU; lg.ball(0.34, 0, LIGHTS[i % 5], T(Math.cos(a) * 13.2, Math.sin(a) * 13.2, -1)); } const ringL = lg.geometry();
  [2925, 3030, 3135, 3240].forEach((s, i) => { TK.at(s, F); const c = V().copy(F.C).addScaledVector(F.u, F.R + 3.6), m = add(s, ringG, orient(c, F.u, F.t), 1, i % 2 ? 0.7 : -0.7); m.add(new THREE.Mesh(ringL, MAT.glow)); });
}
// a firework rocket, standing up (red and gold, as tall as a post)
function rocketGeo(c1 = '#d42636', c2 = GOLD, seed = 0) {
  const g = new Geo(1400 + seed, 0.03);
  g.cyl(0.05, 0.05, 2.6, 5, '#8a5a30', T(0.26, 1.3, 0));
  for (let i = 0; i < 6; i++) g.cyl(0.26, 0.26, 0.26, 9, i % 2 ? c2 : c1, T(0, 1.5 + i * 0.26, 0));
  g.cone(0.36, 0.6, 9, c1, T(0, 3.25, 0)); g.cyl(0.1, 0.16, 0.16, 8, '#2a2020', T(0, 1.3, 0));
  return g.geometry();
}
// Firework Mountain: racks of rockets either side, set off as the sled goes by
const RACKS = []; for (let s = 3400, i = 0; s < 4570; s += 46, i++) RACKS.push({ s, sg: i % 2 ? 1 : -1, d: 15 + (i * 5) % 7 });
function addRacks(W, TK) {
  const F = newFrame(), g = new Geo(1450, 0.04), geos = [rocketGeo('#d42636', GOLD), rocketGeo(PLUM, CREAM, 1), rocketGeo('#2a8ab8', GOLD, 2)], per = [[], [], []];
  W.racks = RACKS.map((r, i) => {
    TK.at(r.s, F); F.s = r.s; const p = V().copy(F.C).addScaledVector(F.r, r.sg * r.d); p.y = groundM(TK, F, r.sg * r.d).y - 0.2;
    g.box(4.2, 0.25, 0.25, '#8a5a30', T(p.x, p.y + 1.0, p.z, 0, F.yaw, 0)); for (const q of [-1.9, 1.9]) g.box(0.25, 1.4, 0.25, '#8a5a30', T(p.x + Math.cos(F.yaw) * q, p.y + 0.6, p.z - Math.sin(F.yaw) * q));
    const at = [-1.3, 0, 1.3].map((q, k) => { const kind = (i + k) % 3, o = { p: V(p.x + Math.cos(F.yaw) * q, p.y + 0.3, p.z - Math.sin(F.yaw) * q), kind, ii: per[kind].length }; o.M = T(o.p.x, o.p.y, o.p.z, 0, F.yaw, 0, 1.25); per[kind].push(o); return o; });
    return { s: r.s, sg: r.sg, at };
  });
  W.rackMeshes = per.map((L, k) => { const m = new THREE.InstancedMesh(geos[k], MAT.vc, L.length); L.forEach((o, i) => m.setMatrixAt(i, o.M)); m.userData.free = true; m.frustumCulled = false; W.scene.add(m); return m; });
  W.scene.add(g.mesh(MAT.vc, false));
}
function addPeaks(W, TK) {
  // mountains all the way down, on both sides, so there's always something beyond the fog
  const g = new Geo(1500, 0.1), r = rng(5), F = newFrame(), way = []; for (let s = 0; s < TK.L; s += 25) way.push(TK.at(s, F).C.clone());
  const peak = (x, y, z, w, h, ry) => { g.cone(w, h, 7, '#4c4684', T(x, y + h / 2, z, 0, ry, 0)); g.cone(w * 0.416, h * 0.41, 7, '#d8d2f8', T(x, y + h * 0.798, z, 0, ry, 0)); };
  way.push(W.village);
  for (let s = 0; s < TK.L + 900; s += 300) for (const sg of [-1, 1]) {
    TK.at(Math.min(s, TK.L), F); const over = Math.max(0, s - TK.L), d = sg * (620 + r() * 260), h0 = 380 + r() * 320, w0 = 220 + r() * 130;
    const x0 = F.C.x + F.r.x * d + F.t.x * over, z0 = F.C.z + F.r.z * d + F.t.z * over, y = F.C.y - 260;
    // one tall peak, with a couple of lower ones leaning on it
    for (const [k, dx, dz] of [[1, 0, 0], [0.7, 0.62 + r() * 0.2, 0.3 - r() * 0.6], [0.52, -0.7 - r() * 0.2, 0.4 - r() * 0.8]]) {
      const h = h0 * k, w = w0 * (k + 0.12), x = x0 + dx * w0, z = z0 + dz * w0;
      const ry = r() * 3; if (way.some(c => Math.hypot(c.x - x, c.z - z) < w * clamp(1 - (c.y - y) / h, 0, 1) + 190)) continue; // never leaning over the run
      if (s > TK.L - 700) continue; // (round the village they stand on the valley floor instead)
      peak(x, y, z, w, h, ry);
    }
  }
  // the ring round the village, open where the run comes down: seen from every side once she's flying the quilt
  const C = W.village, q = rng(77);
  for (let i = 0; i < 26; i++) {
    const a = (i + q() * 0.6) / 26 * TAU, d = 640 + q() * 330, h = 170 + q() * 240, w = h * (0.62 + q() * 0.2), x = C.x + Math.sin(a) * d, z = C.z + Math.cos(a) * d, ry = q() * 3, y = C.y + (d - 220) * 0.12 - 24;
    if (way.some(c => Math.hypot(c.x - x, c.z - z) < w * clamp(1 - (c.y - y) / h, 0, 1) + 170)) continue;
    peak(x, y, z, w, h, ry); peak(x + Math.cos(a) * w * 0.8, y, z - Math.sin(a) * w * 0.8, w * 0.66, h * 0.6, ry + 1);
  }
  const m = g.mesh(MAT.vc, false); m.receiveShadow = false; W.scene.add(m);
}
function buildMidnight(W, TK, F, R) {
  W.sky.rotation.y = Math.PI; // this mountain runs towards the moon and the northern lights
  addForest(W, TK, F, R, { greens: ['#7a94c8', '#5c78b0'], trunk: '#54486a', bulbs: ['#ffd040', '#ffffff', '#ffe8a0'], gap: 6, ground: groundM });
  addCurtains(W, TK); addGorge(W, TK, R);
  addPortal(W, TK, Z.cave0, 1, 'CIDER CAVES', { rock: '#8a6248', rim: GOLD, bulbs: LIGHTS, ink: '#ffe6a0', stroke: '#5a2a06', icicles: false });
  addPortal(W, TK, Z.cave1, -1, null, { rock: '#7a5a52', rim: '#e8b030', bulbs: LIGHTS, icicles: false });
  addWorks(W, TK, R); addRacks(W, TK);
  addStart(W, TK, R, { wall: '#6a3a90', wall2: '#5a2e7c', roof: '#b8822a', red: PLUM, bulbs: LIGHTS, sign: "MRS. CLAUS'S GARAGE", arch: `★ ${NAMES.midnight.toUpperCase()} ★`, stroke: '#2a0a4a' });
  addVillage(W, TK, R, { tower, ahead: 240, drop: 54, floor: '#a8a2de' });
  addPeaks(W, TK);
}
// the village clock, with a golden cradle on top where the New Year's ball belongs
function tower(W, C, g, glow) {
  const x = C.x - 6, z = C.z + 6, y = C.y, r = 8;
  g.box(18, 6, 18, '#8a80b0', T(x, y + 3, z)); g.box(14, 50, 14, '#d8d0f0', T(x, y + 31, z)); g.box(17, 2.4, 17, GOLD, T(x, y + 56.6, z));
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.box(1.6, 50, 1.6, '#b0a4d8', T(x + a * 7, y + 31, z + b * 7)); g.cone(1.4, 5, 6, PLUM, T(x + a * 7, y + 60, z + b * 7)); }
  g.cyl(4.4, 7, 4, 12, PLUM, T(x, y + 59.6, z)); g.torus(5, 0.7, 6, 20, GOLD, T(x, y + 62, z, Math.PI / 2));
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; glow.ball(0.5, 0, LIGHTS[i % 5], T(x + Math.cos(a) * 9.4, y + 58.2, z + Math.sin(a) * 9.4)); }
  W.tower = V(x, y + 62, z);
  // a gold star in the square to land on, and a chimney, a door and a fir or two for every house
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, q = i % 2 ? 2.9 : 6.6; if (i) sh.lineTo(Math.cos(a) * q, Math.sin(a) * q); else sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
  const st = new THREE.ShapeGeometry(sh), px = C.x + 10, pz = C.z + 30; g.add(st, GOLD, T(px, y - 0.3, pz, -Math.PI / 2)); st.dispose(); g.torus(9, 0.2, 4, 40, PLUM, T(px, y - 0.4, pz, Math.PI / 2)); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; glow.ball(0.24, 0, LIGHTS[i % 5], T(px + Math.cos(a) * 9, y - 0.2, pz + Math.sin(a) * 9)); }
  W.roofs.forEach((h, i) => {
    const cs = Math.cos(h.ry), sn = Math.sin(h.ry), at = (lx, ly, lz) => T(h.x + lx * cs + lz * sn, y + ly, h.z - lx * sn + lz * cs, 0, h.ry, 0), s = i % 2 ? 1 : -1;
    g.box(1.3, 3.6, 1.3, '#a86a5a', at(s * h.w * 0.28, h.h + 2.4, h.w * 0.16)); g.box(1.6, 0.45, 1.6, '#f4f8ff', at(s * h.w * 0.28, h.h + 4.3, h.w * 0.16)); h.chim = V(h.x + s * h.w * 0.28 * cs + h.w * 0.16 * sn, y + h.h + 4.8, h.z - s * h.w * 0.28 * sn + h.w * 0.16 * cs);
    for (const q of [-1, 1]) g.box(1.5, 2.7, 0.24, i % 3 ? GOLD : CREAM, at(q * s * h.w * 0.02, 0.9, q * (h.w * 0.4 + 0.06)));
    for (let k = 0; k < 2; k++) { const lx = (k ? 1 : -1) * (h.w * 0.5 + 2.6 + (i * 7 + k * 3) % 3), lz = ((i * 5 + k * 11) % 9 - 4) * 0.8, q = 1 + ((i + k * 2) % 4) * 0.22; for (let j = 0; j < 3; j++) g.cone((2.1 - j * 0.5) * q, 2.4 * q, 7, j % 2 ? '#5c78b0' : '#4a6498', at(lx, (1.4 + j * 1.35) * q, lz)); g.cone(0.75 * q, 1.0 * q, 7, '#f4f8ff', at(lx, 5.35 * q, lz)); }
  });
  for (let i = 0; i < 4; i++) { const f = clockFace(6, 11, 59, 1.3); f.position.set(x + Math.sin(i * Math.PI / 2) * 7.3, y + 47, z + Math.cos(i * Math.PI / 2) * 7.3); f.rotation.y = i * Math.PI / 2; W.scene.add(f); }
}

// ------------------------------------------------------------------ things on the track
function starGeo() {
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.24 : 0.56; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const e = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }); e.translate(0, 0, -0.08);
  const g = new Geo(1600, 0.03); g.add(e, '#ffcf30'); e.dispose(); return g.geometry();
}
function partySnowman() {
  const g = new Geo(1610, 0.04);
  g.ball(0.75, 1, '#f4f8ff', T(0, 0.7, 0)); g.ball(0.55, 1, '#f4f8ff', T(0, 1.75, 0)); g.ball(0.4, 1, '#f4f8ff', T(0, 2.55, 0));
  g.cone(0.07, 0.4, 5, '#ff8a20', T(0, 2.55, 0.55, Math.PI / 2)); for (const x of [-0.14, 0.14]) g.ball(0.05, 0, '#1e1a20', T(x, 2.68, 0.34));
  for (let i = 0; i < 4; i++) g.cyl(0.34 - i * 0.085 - 0.08, 0.34 - i * 0.085, 0.24, 8, i % 2 ? GOLD : PLUM, T(0, 2.98 + i * 0.24, 0)); g.ball(0.12, 1, '#ff70d0', T(0, 3.98, 0));
  g.torus(0.45, 0.1, 4, 10, PLUM, T(0, 2.2, 0, Math.PI / 2)); for (let i = 0; i < 3; i++) g.ball(0.06, 0, GOLD, T(0, 1.55 + i * 0.22, 0.53));
  return g.geometry();
}
function cloudGeo() {
  const g = new Geo(1620, 0.03); [[0, 0.9, 0, 1.0], [-0.95, 0.75, 0.1, 0.72], [0.95, 0.75, -0.05, 0.76], [0.45, 1.45, 0, 0.66], [-0.4, 1.4, 0.1, 0.62]].forEach(([x, y, z, r], i) => g.ball(r, 1, i % 2 ? '#8a86b8' : '#9a96c8', T(x, y, z, 0, 0, 0, 1, 0.85, 0.9)));
  for (const s of [-1, 1]) { g.ball(0.1, 0, '#1e1a30', T(s * 0.32, 1.0, -0.98)); g.box(0.4, 0.09, 0.08, '#1e1a30', T(s * 0.34, 1.26, -0.96, 0, 0, s * 0.45)); } g.torus(0.2, 0.045, 4, 8, '#1e1a30', T(0, 0.62, -0.96), Math.PI);
  return g.geometry();
}
function corkGeo(r = 1) {
  const g = new Geo(1630, 0.05); g.cyl(0.72 * r, 0.82 * r, 1.7 * r, 12, '#c89058', T(0, 0.85 * r, 0)); g.sphere(1.0 * r, 12, 6, '#d8a468', T(0, 1.9 * r, 0, 0, 0, 0, 1, 0.62, 1)); g.torus(0.76 * r, 0.06 * r, 4, 14, GOLD, T(0, 1.3 * r, 0, Math.PI / 2)); g.torus(0.62 * r, 0.05 * r, 4, 16, '#8a5a30', T(0, 0, 0, Math.PI / 2)); for (let i = 0; i < 5; i++) g.box(0.12 * r, 0.06 * r, 0.42 * r, GOLD, T(Math.sin(i * TAU / 5) * 0.24 * r, 0, Math.cos(i * TAU / 5) * 0.24 * r, 0, i * TAU / 5, 0)); return g.geometry();
}
let _bub = null;
function bubbleMat() {
  return _bub || (_bub = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vN, vV; void main(){ vec4 p = vec4(position, 1.0); vec3 n = normal;\n#ifdef USE_INSTANCING\n p = instanceMatrix * p; n = mat3(instanceMatrix) * n;\n#endif\n vec4 mv = modelViewMatrix * p; vN = normalize(normalMatrix * n); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vN, vV; void main(){ float f = 1.0 - clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0); float hi = pow(clamp(dot(normalize(vN), normalize(vec3(-0.5, 0.7, 0.5))), 0.0, 1.0), 24.0); gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.25), vec3(1.0, 0.95, 0.8), f) + hi * 1.5, 0.12 + f * f * 0.75 + hi * 0.8); }',
  }));
}
function gearPile() {
  const g = new Geo(1640, 0.05), gear = (r, c, m) => { g.add(new THREE.TorusGeometry(r * 0.7, r * 0.2, 4, 12), c, m); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.box(r * 0.26, r * 0.3, r * 0.3, c, m.clone().multiply(T(Math.cos(a) * r, Math.sin(a) * r, 0, 0, 0, a - Math.PI / 2))); } };
  gear(0.9, '#e0a030', T(0, 0.35, 0, Math.PI / 2 - 0.15)); gear(0.75, '#c8c4e0', T(0.9, 0.7, 0.2, 1.1, 0.4)); gear(0.8, '#c87a30', T(-0.85, 0.75, 0, 1.2, -0.5)); gear(0.6, '#f0c050', T(0.1, 1.25, 0.1, 0.4, 0.2));
  let p = null; for (let i = 0; i <= 26; i++) { const a = i * 0.9, q = V(Math.cos(a) * 0.32 - 0.2, 0.9 + i * 0.05, Math.sin(a) * 0.32 - 0.5); if (p) g.cyl(1, 1, 1, 4, '#dfe6ff', bar(p, q, 0.05)); p = q; }
  return g.geometry();
}
function crateGeo() {
  const g = new Geo(1650, 0.04); g.box(2, 1.3, 1.5, '#a8703a', T(0, 0.65, 0)); for (const y of [0.15, 0.65, 1.15]) g.box(2.08, 0.12, 1.58, '#7a4a22', T(0, y, 0)); g.box(0.9, 0.5, 1.6, '#d42636', T(0, 0.65, 0));
  [[-0.6, 0.2], [0, -0.2], [0.6, 0.25], [-0.25, 0.4], [0.35, 0.05]].forEach(([x, z], i) => { const c = [PLUM, '#d42636', '#2a8ab8', GOLD, '#2f9a4e'][i]; g.cyl(0.17, 0.17, 0.9, 7, c, T(x, 1.6, z, 0.1 * (i - 2), 0, 0.12 * (2 - i))); g.cone(0.23, 0.36, 7, GOLD, T(x + 0.06 * (i - 2) * -1, 2.2, z, 0.1 * (i - 2), 0, 0.12 * (2 - i))); });
  return g.geometry();
}
function rollerGeo() { const g = new Geo(1660, 0.03); g.cyl(0.42, 0.42, 1, 12, '#d89a2a', T(0, 0, 0, 0, 0, Math.PI / 2)); for (let i = 0; i < 9; i++) g.box(0.98, 0.16, 0.16, '#f0c050', T(0, Math.cos(i / 9 * TAU) * 0.46, Math.sin(i / 9 * TAU) * 0.46, i / 9 * TAU)); return g.geometry(); }
function boostGeo() {
  const g = new Geo(1670, 0); for (let i = 0; i < 6; i++) g.add(new THREE.PlaneGeometry(3.6, 0.8), i % 2 ? '#ffe9a0' : '#ff8a10', T(0, 0.04, -2 + i * 0.8, -Math.PI / 2));
  for (let i = 0; i < 2; i++) for (const s of [-1, 1]) g.add(new THREE.PlaneGeometry(1.1, 0.3), '#ffffff', T(s * 0.36, 0.07, -0.7 + i * 1.2, -Math.PI / 2, 0, s * 0.75)); return g.geometry();
}
// the New Year's ball: hundreds of little mirrors, each catching the light in its own time
function makeGlitterBall() {
  const geo = new THREE.IcosahedronGeometry(1, 5), n = geo.attributes.position.count, col = new Float32Array(n * 3), ph = new Float32Array(n), r = rng(99), c = new THREE.Color();
  for (let i = 0; i < n; i += 3) { c.set(['#e8ecff', '#cfd6ff', '#ffe08a', '#ff9adc', '#9adcff', '#ffffff'][Math.floor(r() * 6)]); const p = r(); for (let k = 0; k < 3; k++) { col.set([c.r, c.g, c.b], (i + k) * 3); ph[i + k] = p; } }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('ph', new THREE.BufferAttribute(ph, 1)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexColors: true, uniforms: { time: TIME, lit: { value: 0.16 } },
    vertexShader: 'attribute float ph; varying vec3 vC, vN, vV; varying float vP; void main(){ vC = color; vP = ph; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float time, lit; varying vec3 vC, vN, vV; varying float vP; void main(){ vec3 n = normalize(vN); float d = 0.5 + 0.5 * n.y; float glint = pow(clamp(0.5 + 0.5 * sin(vP * 40.0 + time * (2.0 + vP * 4.0) + dot(n, vV) * 9.0), 0.0, 1.0), 14.0); vec3 c = vC * (lit + 0.42 * d) + mix(vec3(1.0), vC, 0.4) * glint * (0.8 + lit * 2.0); gl_FragColor = vec4(c, 1.0); }',
  }));
  return m;
}
// the patchwork quilt, big enough for a double bed and, as it turns out, a sled
function makeQuilt() {
  const g = new Geo(1700, 0.05), C = ['#7a3aa8', '#f2b838', '#d42636', '#2f9a4e', '#f8f0e0', '#2a8ab8', '#ff8ac0'], NX = 9, NZ = 6, r = rng(12);
  const P = (i, k) => { const u = i / NX * 2 - 1, v = k / NZ * 2 - 1; return V(u * 5.6, 6.2 - u * u * 2.3 - v * v * 1.1, v * 3.8); };
  const tri = [];
  for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) {
    const a = P(i, k), b = P(i + 1, k), c = P(i, k + 1), d = P(i + 1, k + 1), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([a, c, b, b, c, d].flatMap(v => [v.x, v.y, v.z]), 3));
    g.add(q, C[(i * 2 + k * 3 + Math.floor(r() * 2)) % C.length]); q.dispose();
  }
  for (let i = 0; i <= 18; i++) for (const k of [0, NZ]) { const p = P(i / 2, k); g.ball(0.16, 0, '#ffffff', T(p.x, p.y, p.z)); } // a fringe
  for (const [i, k, x, z] of [[0, 0, -0.42, -0.8], [NX, 0, 0.42, -0.8], [0, NZ, -0.42, 0.7], [NX, NZ, 0.42, 0.7], [NX / 2, 0, 0, -0.9], [NX / 2, NZ, 0, 0.9]]) g.cyl(1, 1, 1, 4, CREAM, bar(P(i, k), V(x, 0.45, z), 0.035));
  const m = g.mesh(MAT.vcDouble, false); return m;
}

// ------------------------------------------------------------------ the run
const _p = V(), _u = V(), _w = V(), _M = new THREE.Matrix4();
export class MidnightRun extends SledRun {
  constructor(G, o = {}) {
    super(G, o);
    this.board = 'midnight'; this.title = NAMES.midnight; this.ballName = 'GLITTER BALL!'; this.year = newYear(); this.hero = 'Mrs. Claus';
    this.key2 = this.paint === 'plum' || !!this.driver; // player 2 rides the teal sled
  }
  course() { return MIDNIGHT; }
  where() { return this.glide ? 'high over the village' : 'the top of the world'; }
  again() { return new MidnightRun(this.G, { player: this.player }); }
  overTitle() { return 'Happy New Year!'; }
  tally() {
    const p = this.parts, L = [], n = (k, a, b) => `${k} ${k === 1 ? a : b}`, D = this.C.letters;
    L.push(['⭐', n(p.canes, 'star', 'stars')]);
    if (p.gifts || p.bells) L.push(['🎁', [p.gifts && n(p.gifts, 'present', 'presents'), p.bells && n(p.bells, 'golden bell', 'golden bells')].filter(Boolean).join(' · ')]);
    L.push(['🎆', p.letters.every(Boolean) ? `${D.join(' ')}! The whole new year` : `Numbers: ${p.letters.map((g, i) => g ? D[i] : '·').join(' ')}`]);
    L.push(['➰', n(p.loops, 'loop-the-loop', 'loop-the-loops') + (p.rolls ? ` · ${n(p.rolls, 'barrel roll', 'barrel rolls')}` : '')]);
    if (p.lanterns || p.roofs) L.push(['🏮', [p.lanterns && n(p.lanterns, 'lucky lantern', 'lucky lanterns'), p.roofs && n(p.roofs, 'roof bounced', 'roofs bounced')].filter(Boolean).join(' · ')]);
    if (p.smashed) L.push(['💥', `${n(p.smashed, 'thing', 'things')} smashed`]);
    L.push(p.tumbles ? ['💫', n(p.tumbles, 'tumble', 'tumbles')] : ['🏅', 'No tumbles! +1,000']);
    if (p.gobbled) L.push(['✨', `Rolled over by the glitter ball ${p.gobbled === 1 ? 'once' : p.gobbled + ' times'}`]);
    L.push(['⏱', `Down the mountain in ${fmtT(p.time)}`]);
    return L;
  }
  begin() {
    super.begin();
    this.cull.forEach(e => { e.max = e.o.userData.arms ? 150 : 340; });
    this.tock = 0; this.fired = 0; this.rockets = []; this.struck = 0; this.quilt = null; this.glide = null; Object.assign(this.parts, { lanterns: 0, roofs: 0 }); this.W.roofs.forEach(h => { h.hit = null; }); this.W.cull.forEach(e => { e.off = false; });
    // every rocket back in its rack
    this.W.racks.forEach(r => { r.gone = false; r.at.forEach(o => this.W.rackMeshes[o.kind].setMatrixAt(o.ii, o.M)); }); this.W.rackMeshes.forEach(m => { m.instanceMatrix.needsUpdate = true; });
    // Santa, fast asleep in the house behind the garage
    const F = this.TK.at(-6, this.CF); this.snore = new Spot('snore', [F.C.x, F.C.y + 2, F.C.z], { ref: 9, level: 1.6 });
    if (!this.found) setTimeout(() => { if (this.el && this.state === 'count') this.say("Shh! Santa's asleep. My turn!", 2.6); }, 500);
  }
  firstSong() { playSong('nosgalan', { fade: 1, restart: true }); }
  foundText() { return "Shh, Santa's asleep! Mrs. Claus's rocket sled lives in Games now."; }
  cheer(k = 1) { if (Math.random() < 0.3) S.giggle(null, k); else S.woohoo(null, k); }
  oofs() { return ['Oh, my stars!', 'Whoops-a-daisy!', 'Mind my bun!', 'Hold on, Elfy!']; }
  gobbleText() { return 'Rolled over! ...and out in a puff of glitter!'; }
  spellText() { const D = this.C.letters; return [`Catch ${D.join(' · ')} to bring in the new year!`, `${D.join(' ')} !  +2,500`, 'The whole new year!']; }
  close() {
    delete this.G.ui.hold.sledLand;
    if (this.snore) { this.snore.stop(); this.snore = null; }
    super.close();
  }
  // ---------------------------------------------------------------- the rocket sled and who's on it
  riders(body) {
    const col = this.key2 ? '#1a8a92' : PLUM;
    body.add(makeSledModel(col));
    const rider = this.rider = makeMrsClaus(); rider.scale.setScalar(0.9); rider.position.set(0, 0.02, -0.3); rider.userData.seated = true; body.add(rider);
    // racing goggles pushed up over her spectacles, and a long scarf
    const gg = new Geo(1710, 0.02); for (const s of [-1, 1]) { gg.torus(0.07, 0.022, 5, 12, '#d89a2a', T(s * 0.082, 0.2, 0.165, -0.35)); gg.cyl(0.062, 0.062, 0.02, 12, '#8ae0ff', T(s * 0.082, 0.2, 0.165, Math.PI / 2 - 0.35)); } gg.torus(0.205, 0.022, 4, 18, '#5a3218', T(0, 0.17, -0.02, Math.PI / 2 - 0.2));
    rider.userData.head.add(gg.mesh(MAT.vc, false));
    this.scarf = []; let at = rider.userData.torso; const sg = [new Geo(1711, 0.02), new Geo(1712, 0.02)].map((g, i) => { g.box(0.17, 0.035, 0.27, i ? GOLD : col, T(0, 0, -0.13)); return g.geometry(); });
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(sg[i % 2], MAT.vc); if (i) m.position.z = -0.25; else m.position.set(0, 0.42, -0.14); at.add(m); at = m; this.scarf.push(m); }
    const elfy = this.elfy = makeElfy(); elfy.scale.setScalar(0.95); elfy.position.set(0, 0.33, 0.5); body.add(elfy);
    // a rocket strapped to each side, and their flames
    const rg = rocketGeo('#d42636', GOLD, 5), F = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.3, 0.3), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), F2 = F.clone(); F2.color.setRGB(3, 2.7, 1.8);
    this.flames = [];
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(rg, MAT.vc); m.scale.setScalar(0.62); m.rotation.x = Math.PI / 2; m.position.set(s * 0.62, 0.34, -1.75); m.castShadow = true; body.add(m);
      for (const [r, mat] of [[0.2, F], [0.1, F2]]) { const f = new THREE.Mesh(new THREE.ConeGeometry(r, 1, 8, 1, true), mat); f.geometry.translate(0, -0.5, 0); f.rotation.x = Math.PI / 2; f.position.set(s * 0.62, 0.34, -0.98); f.renderOrder = 4; body.add(f); this.flames.push(f); }
    }
  }
  makeBall() { return makeGlitterBall(); }
  debrisGeos() { const g = makeGear(9, 40), s = 0.45; g.scale(s, s, s); return [makePresent(0.5, ...GIFT_COLORS[1]).geometry, g, makePresent(0.5, ...GIFT_COLORS[4]).geometry, starGeo()]; }
  caneGeometry() { return starGeo(); }
  props() {
    const b = new THREE.SphereGeometry(0.8, 16, 10); b.translate(0, 0.9, 0);
    return { tree: this.W.treeGeo, log: rollerGeo(), snowman: partySnowman(), rock: makeRock(1), crystal: b, crystalMat: bubbleMat(), icicle: corkGeo(1.15), icicleMat: MAT.vc, boost: boostGeo(), pile0: gearPile(), pile1: gearPile(), cloud: cloudGeo(), crate: crateGeo() };
  }
  moreProps(oinst, og) { oinst('cloud', og.cloud, MAT.vc, 'normal', 1.25); oinst('crate', og.crate, MAT.vc, 'normal', 1.05); }
  // ---------------------------------------------------------------- what's on the track, metre by metre
  // She goes half as fast again as Santa, so the trails of stars are long, easy sweeps, and
  // whatever could knock her over stands on the far side of each sweep: follow the stars and it's all clear
  layout({ items, obs, addO, addI, line, spiral }) {
    const hop = (s0, v, vz, h0 = 0, n = 9, step = 0.18, a = 0) => { for (let i = 1; i <= n; i++) { const t = i * step, h = h0 + vz * t - GA / 2 * t * t; if (h > 0.6) addI('cane', s0 + v * t, a, h + 0.5); } };
    const wave = (s0, s1, A, P, step = 7) => { for (let s = s0; s <= s1; s += step) addI('cane', s, A * Math.sin((s - s0) / P * TAU), 0.9); };
    const each = (L, f) => L.forEach(q => f(...q));
    const boost = (s, a) => addO('boost', s, a, { crash: false, boost: true, w: 2.1, len: 2.6, h: 0.3 });
    const tree = (s, a) => addO('tree', s, a, { w: 1.4, h: 9 }), cloud = (s, a) => addO('cloud', s, a, { w: 1.6, h: 2.6 }), rock = (s, a) => addO('rock', s, a, { w: 1.6, h: 1.6 }), cork = (s, a) => addO('icicle', s, a, { w: 1.3, h: 3 });
    const snowman = (s, a) => addO('snowman', s, a, { smash: true, w: 1.1, h: 3.6 }), bubble = (s, a) => addO('crystal', s, a, { smash: true, w: 1.4, h: 2.4 }), gears = (s, a) => addO('pile', s, a, { smash: true, w: 1.5, h: 1.8 }), crate = (s, a) => addO('crate', s, a, { smash: true, w: 1.3, h: 2.2 });
    // ---- the silver forest: two sweeps, with a jump in between
    line(64, 5, 7, 0); wave(110, 282, 0.6, 220); hop(300, 56, 12.4, 1.4); wave(440, 690, 0.6, 230); line(698, 5, 7, 0);
    each([[118, 0.6], [165, -0.35], [275, 0.35], [497, -0.4], [612, 0.4], [668, 0.6]], tree);
    each([[142, 0.4], [220, 0.05], [262, -0.5], [456, 0.3], [555, 0], [640, -0.35]], snowman);
    each([[96, 0], [432, 0], [706, 0]], boost);
    addI('gift', 170, 0.95, 0.9); addI('gift', 500, 0.95, 0.9); addI('gift', 616, -0.95, 0.9); addI('bell', 250, -0.95, 1.1);
    // ---- the northern lights: a grumpy cloud here and there, stars all the way round the loops
    addI('letter', 768, 0, 7.2, { n: 0 }); hop(736, 68, 13, 1.8, 8, 0.2);
    line(884, 3, 7, 0); wave(906, 1118, 0.35, 220, 8); wave(1140, 1372, 0.6, 240, 8); wave(1390, 1580, 0.35, 220, 8); wave(1626, 1862, 0.6, 240, 8);
    each([[1158, -0.6], [1204, -0.3], [1322, 0.3], [1352, 0.65], [1644, -0.6], [1692, -0.3], [1810, 0.3]], cloud);
    addI('gift', 1010, -0.7, 0.9); addI('bell', 1014, 0.75, 1); addI('letter', 1482, 0.62, 1.1, { n: 1 }); addI('gift', 1486, -0.6, 0.9); addI('gift', 1700, 0.95, 0.9);
    each([[896, 0], [1380, 0], [1616, 0]], boost);
    // ---- the cider caves: the long spiral throws the sled up the outside wall, so the stars are up there
    line(1892, 6, 8, 0); spiral(1950, 13, 7, 0.4);
    for (let i = 0; i < 44; i++) addI('cane', 2060 + i * 7, -1.2 + Math.sin(i * 0.22) * 0.45, 0.9);
    each([[1985, -0.6], [2042, 0.3], [2100, -0.3], [2170, 0.2], [2262, -0.2], [2335, 0.1], [2410, 2.4], [2475, -0.9], [2560, 0.9], [2606, -0.5]], (s, a) => { bubble(s, a); bubble(s + 7, a + 0.95); });
    each([[2018, -0.4], [2084, 1.0], [2150, 1.6], [2215, 0.7], [2290, 1.2], [2362, 2.0]], cork);
    spiral(2378, 26, 7, 1); line(2576, 16, 7, 0);
    addI('letter', 2245, -1.35, 1, { n: 2 }); addI('gift', 2130, -2.0, 0.9); addI('gift', 2462, Math.PI, 0.9); addI('bell', 2320, -2.0, 0.9);
    addO('cork', Z.cave1 - 2, 0, { smash: true, auto: true, w: 30, h: 14, crash: false });
    hop(2705, 78, 11.6, 0.6, 8, 0.2);
    // ---- the great clock: pendulums (they swing!), brass rollers to hop, heaps of gears to smash
    [[2964, 0.74, 2.5, 0], [3110, 0.76, 2.3, 1.4], [3270, 0.74, 2.2, 3]].forEach(([s, A, w, ph]) => { addO('pendulum', s, 0, { w: 1.05, len: 0.8, h: 3.2 }); obs[obs.length - 1].swing = t => Math.sin(t * w + ph) * A; });
    each([[3014, 0], [3176, 0]], (s, a) => addO('log', s, a, { w: 4.4, len: 0.7, h: 0.95 }));
    each([[2902, -0.3], [2930, 0.4], [2990, 0.25], [3078, -0.35], [3140, 0.3], [3240, -0.3], [3306, 0.3], [3332, -0.3]], gears);
    line(2886, 7, 7, 0); hop(3000, 60, 8, 0, 6, 0.18); wave(3066, 3150, 0.3, 160); hop(3162, 60, 8, 0, 6, 0.18); wave(3226, 3346, -0.3, 240);
    addI('gift', 2950, 0.85, 0.9); addI('gift', 3090, -0.85, 0.9); addI('gift', 3252, 0.85, 0.9);
    addO('face', Z.works1 - 2, 0, { smash: true, auto: true, w: 30, h: 26, crash: false });
    // ---- Firework Mountain: three big jumps, and nothing to crash into where they land (lips 3560, 3880, 4230)
    wave(3372, 3540, 0.55, 340); hop(3560, 78, 13, 1.4, 10, 0.2); wave(3752, 3866, -0.4, 236); hop(3880, 80, 13, 1.5, 10, 0.2); wave(4060, 4214, 0.5, 310); hop(4230, 80, 13, 1.5, 10, 0.2); wave(4426, 4562, -0.5, 280); line(4572, 6, 7, 0);
    each([[3424, -0.35], [3458, -0.2], [3512, -0.45], [3812, 0.35], [3846, 0.55], [4100, -0.35], [4140, -0.2], [4190, -0.5], [4462, 0.4], [4500, 0.2], [4544, 0.5]], rock);
    each([[3398, 0.55], [3440, 0.45], [3488, 0.8], [3536, -0.2], [3772, 0.3], [3806, -0.35], [3858, -0.5], [4082, 0.55], [4128, 0.5], [4172, 0.75], [4208, -0.3], [4440, 0.3], [4480, -0.4], [4520, -0.75], [4558, 0.35]], crate);
    each([[3388, 0.15], [3542, 0], [3764, -0.1], [3864, 0], [4076, 0.15], [4214, 0], [4438, -0.15], [4548, -0.1]], boost);
    each([[3464, 0.95], [3812, -0.85], [4138, 0.95], [4496, -0.95]], (s, a) => addI('gift', s, a, 0.9)); addI('bell', 3506, 0.95, 1); addI('bell', 4186, 0.95, 1); addI('bell', 4530, -0.95, 1);
    // the last number hangs at the top of the middle jump
    const top = 3880 + 80 * 0.98; items.splice(0, items.length, ...items.filter(it => !(it.type === 'cane' && Math.abs(it.s - top) < 9)));
    addI('letter', top, 0, 8.2, { n: 3 });
  }
  wallAndCrew(_, F) {
    const TK = this.TK, dyn = this.dyn, M = new THREE.Matrix4(), one = t => this.obs.find(o => o.type === t);
    this.elves = []; this.cull = [];
    // the crew, up past their bedtime, waving sparklers
    const spk = new Geo(1720, 0), stick = new Geo(1721, 0); star2(spk, 0.13, '#ffe8a0', T(0, -0.62, 0)); stick.cyl(0.012, 0.012, 0.36, 4, '#8a8a9a', T(0, -0.42, 0));
    const elf = (s, d, h, i, face) => { const e = this.elfAt(s, d, h, i, face), g = new THREE.Group(); g.add(spk.mesh(MAT.glow, false), stick.mesh(MAT.vc, false)); e.userData.arms[1].add(g); };
    [[14, -7], [16, 7.4], [26, -8], [30, 8.2]].forEach(([s, d], i) => elf(s, d, 4.6, i, d > 0 ? 0.6 : -0.6));
    for (let k = 0; k < 8; k++) { const d = k % 2 ? 10.5 : -10.5; elf(Z.works0 + 22 + k * 54, d, 4.6, k, d > 0 ? 1.2 : -1.2); }
    this.twoPushers();
    // the pendulums, hung from brass beams over the track
    const pg = new Geo(1730, 0.03), R = 8; pg.cyl(0.14, 0.14, R - 1.8, 6, '#d89a2a', T(0, -(R - 1.8) / 2, 0)); pg.cyl(1.3, 1.3, 0.5, 20, '#f0c050', T(0, -R + 1.5, 0, Math.PI / 2)); pg.cyl(1.0, 1.0, 0.56, 20, '#b8742a', T(0, -R + 1.5, 0, Math.PI / 2)); star2(pg, 0.7, '#ffe070', T(0, -R + 1.5, -0.2)); pg.ball(0.4, 1, GOLD, T());
    const bg = new Geo(1731, 0.03); bg.box(34, 0.7, 0.7, '#8a5a20', T(0, 0, 0.8)); bg.cyl(0.6, 0.6, 1.2, 10, '#d89a2a', T(0, 0, 0.4, Math.PI / 2));
    const pG = pg.geometry(), bG = bg.geometry();
    this.pends = this.obs.filter(o => o.type === 'pendulum').map(o => {
      TK.at(o.s, F); const g = new THREE.Group(); g.applyMatrix4(orient(_p.copy(F.C).addScaledVector(F.u, F.R), F.u, F.t)); const arm = new THREE.Mesh(pG, MAT.vc); g.add(arm, new THREE.Mesh(bG, MAT.vc)); dyn.add(g);
      o.p = TK.pt(F, 0, 1.5, V()); this.cull.push({ o: g, c: V().copy(g.position), r: 18 }); return { o, arm };
    });
    // the cork in the neck of the bottle
    const ck = one('cork'); TK.at(ck.s, F); this.cork = new THREE.Mesh(corkGeo(7.6), MAT.vc); this.cork.position.copy(F.C).addScaledVector(F.u, F.R); this.cork.quaternion.setFromUnitVectors(UP, F.t); this.cork.userData.v = null; dyn.add(this.cork); ck.p = V().copy(this.cork.position);
    // the clock's face, at one minute to
    const fc = one('face'); TK.at(fc.s, F); fc.mesh = clockFace(12.5, 11, 59, 0.95); orient(_p.copy(F.C).add(_w.set(0, 11, 0)), UP, V(F.t.x, 0, F.t.z).normalize(), 1, M); fc.mesh.applyMatrix4(M); dyn.add(fc.mesh); fc.p = V().copy(F.C).add(_w.set(0, 5, 0));
  }
  // ---------------------------------------------------------------- places
  enter(z, was) {
    if (z === 'aurora') { setReverb({ decay: 3.6, wet: 0.65, bright: 0.9, pre: 0.03 }); setTimeout(() => { if (this.el && this.zone === 'aurora') this.say('Riding the northern lights!', 2.4); }, 900); playSong('danube', { fade: 0.4, restart: true }); S.magic(null, true); }
    else if (z === 'cider') { setReverb({ decay: 2.6, wet: 0.55, bright: 0.7, pre: 0.02 }); this.say('The cider caves! Up the walls!', 2.2); playSong('galop', { fade: 0.2, restart: true }); }
    else if (z === 'works') { setReverb({ decay: 1.6, wet: 0.5, bright: 0.5 }); this.say('Mind the pendulums!', 1.3); }
    else if (was) setReverb({ decay: 1.8, wet: 0.3, bright: 0.6 });
    this.W.snow.visible = z !== 'cider' && z !== 'works';
    if (z !== 'forest' && this.snore) { this.snore.stop(); this.snore = null; }
  }
  tempo() { return this.zone === 'aurora' ? 1 : super.tempo(); }
  overLip(K) { if (K.edge) this.cheer(1); }
  // the top of the screen shows how long there is till midnight: five minutes on the clock, start to finish
  showTime(done) {
    const t = done ? 300 : Math.min(299, 300 * clamp(this.s / this.TK.L, 0, 1)), m = 55 + Math.floor(t / 60);
    this.timeEl.textContent = m > 59 ? '12:00' : `11:${m}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  }
  // ---------------------------------------------------------------- everything that moves by itself
  extra(dt) {
    const W = this.W, t = this.t; TIME.value = t;
    W.inner.visible = this.s > Z.works0 - 200 && this.s < Z.works1 + 90 && this.state !== 'fly'; if (W.inner.visible) W.tick.forEach(f => f(this.s, t));
    if (this.pends) this.pends.forEach(p => { p.arm.rotation.z = -p.o.swing(t); });
    if (this.zone === 'works' && this.state === 'ride' && Math.floor(t * 2.6) !== this.tock) { this.tock = Math.floor(t * 2.6); S.ticktock(this.tock % 2, 0.9); }
    // the cork, once it's out, flies on ahead
    const ck = this.cork; if (ck && ck.userData.v) { const u = ck.userData; u.t += dt; u.v.y -= 11 * dt; ck.position.addScaledVector(u.v, dt); ck.rotateX(dt * 5); ck.rotateZ(dt * 2); if (u.t > 4) { ck.visible = false; u.v = null; } }
    // racks of rockets go up as she comes past
    if (this.state === 'ride' && this.zone === 'chase') for (const r of W.racks) {
      if (r.gone || r.s > this.s + 62 || r.s < this.s - 10) continue;
      r.gone = true; S.rocket(r.at[1].p);
      r.at.forEach((o, k) => { W.rackMeshes[o.kind].setMatrixAt(o.ii, _M.makeScale(0, 0, 0)); W.rackMeshes[o.kind].instanceMatrix.needsUpdate = true; this.rockets.push({ p: V().copy(o.p).add(_w.set(0, 2, 0)), v: V().copy(this.F.t).multiplyScalar(this.v * (0.75 + k * 0.12)).add(_w.set((k - 1) * 5, 44 + k * 7, (k - 1) * 3)), t: 0, life: 0.75 + k * 0.22, near: true }); });
    }
    this.flyRockets(dt);
    // flames from the sled's own rockets
    const go = this.state === 'ride' && !this.ended, thrust = go ? (this.boostT > 0 ? 1.6 : 0.35 + clamp((this.v - 40) / 60, 0, 1) * 0.5) : this.state === 'fly' && this.flyT < 0.5 ? 0.5 : this.glide && this.glide.puffT > 0.3 ? 1.5 : 0;
    this.thr = damp(this.thr || 0, thrust, 8, dt);
    this.flames.forEach((f, i) => { f.visible = this.thr > 0.03; const k = this.thr * (0.8 + Math.random() * 0.4); f.scale.set(1 + k * 0.4, k * (i % 2 ? 0.8 : 1.5), 1 + k * 0.4); });
    if ((go && this.boostT > 0) || (this.glide && this.glide.puffT > 0.4)) for (const s of [-1, 1]) { this.body.localToWorld(_p.set(s * 0.62, 0.34, -1.2)); W.sparks.emit(_p.x, _p.y, _p.z, (Math.random() - 0.5) * 4, (Math.random() - 0.3) * 4, (Math.random() - 0.5) * 4, 0.35, 0.5, Math.random() < 0.5 ? '#ffb040' : '#fff0b0', -0.4, 2); }
    // the scarf streams out behind
    const fast = clamp(this.v / 50, 0.15, 1); this.scarf.forEach((m, i) => { m.rotation.x = (i ? 0 : -0.25 + (1 - fast) * -0.9) + Math.sin(t * 13 - i * 1.1) * 0.13 * fast; m.rotation.y = Math.sin(t * 9 - i * 0.9) * 0.16 * fast; });
    // sparklers fizz
    this.elves.forEach((o, i) => { if (o.e.visible && Math.abs(o.s - this.s) < 60 && Math.random() < 0.3) { o.e.userData.arms[1].localToWorld(_p.set(0, -0.62, 0)); W.sparks.emit(_p.x, _p.y, _p.z, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0.13, 0.4, '#ffe8a0', 0, 3); } });
    if (this.digits) this.twinkleYear(dt);
  }
  flyRockets(dt) {
    const L = this.rockets, W = this.W; if (!L) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const k = L[i]; k.t += dt; k.v.y -= 20 * dt; k.p.addScaledVector(k.v, dt);
      W.sparks.emit(k.p.x, k.p.y, k.p.z, (Math.random() - 0.5) * 2, -4, (Math.random() - 0.5) * 2, k.sz || (k.near ? 1.6 : 5), 0.5, '#ffd890', k.near ? -2 : -6, 0);
      if (k.t >= k.life) { if (k.near) this.burstAt(k.p, 34, 5.5, 34, this.F.t, this.v * 0.6); else this.firework(k.p); L.splice(i, 1); }
    }
  }
  // a firework that keeps up with the sled, so it's still in the picture when it opens
  burstAt(p, n, size, sp0, dir, v) {
    const c = ['#ff4060', '#ffd040', '#60ff80', '#60a0ff', '#ff70d0', '#ffffff'], a = c[Math.floor(Math.random() * 6)], b = c[Math.floor(Math.random() * 6)];
    for (let i = 0; i < n; i++) { const th = Math.random() * TAU, ph = Math.acos(2 * Math.random() - 1), sp = sp0 * (0.8 + Math.random() * 0.2); this.W.sparks.emit(p.x, p.y, p.z, Math.sin(ph) * Math.cos(th) * sp + dir.x * v, Math.cos(ph) * sp + dir.y * v, Math.sin(ph) * Math.sin(th) * sp + dir.z * v, size, 1.2 + Math.random() * 0.4, i % 3 ? a : b, -size * 0.4, 8); }
    S.firework(p);
  }
  // ---------------------------------------------------------------- smashing things
  smash(o) {
    const p = o.p || this.rig.position, sp = this.W.sparks, rnd = k => (Math.random() - 0.5) * k;
    if (o.type === 'crystal') { // a cider bubble
      o.alive = false; o.im.setMatrixAt(o.ii, _M.makeScale(0, 0, 0)); o.im.instanceMatrix.needsUpdate = true; this.parts.smashed++; this.setScore(PTS.snowman, 'POP! +50', p); S.bubble(p);
      for (let i = 0; i < 16; i++) sp.emit(p.x, p.y + 0.8, p.z, rnd(9) + this.F.t.x * 30, rnd(9), rnd(9) + this.F.t.z * 30, 0.22, 0.6, i % 2 ? '#ffe8a0' : '#ffffff', 0, 0); return;
    }
    if (o.type === 'pile') { o.alive = false; o.mesh.visible = false; this.parts.smashed++; this.setScore(PTS.pile, 'SPROING! +150', p); S.sproing(p); this.burst(p, 6, this.v); this.v *= 0.96; return; }
    if (o.type === 'crate') {
      o.alive = false; o.im.setMatrixAt(o.ii, _M.makeScale(0, 0, 0)); o.im.instanceMatrix.needsUpdate = true; this.parts.smashed++; this.setScore(PTS.pile, 'BANG! +150', p);
      for (let i = 0; i < 3; i++) this.rockets.push({ p: V().copy(p).add(_w.set(rnd(2), 1.5, rnd(2))), v: V().copy(this.F.t).multiplyScalar(this.v * (0.9 + i * 0.15)).add(_w.set(rnd(16), 24 + i * 9, rnd(16))), t: 0, life: 0.5 + i * 0.22, near: true });
      S.crunch(p); S.rocket(p); this.v = Math.min(this.P.vmax, this.v + 2); return;
    }
    if (o.type === 'cork') {
      o.alive = false; const u = this.cork.userData; u.v = V().copy(this.F.t).multiplyScalar(this.v * 1.55).add(_w.set(0, 17, 0)); u.t = 0;
      S.cork(); S.whee(); this.setScore(300, 'POP! +300', null, true); this.cheer(1); this.boostT = 1.1; this.v = Math.min(this.P.boostv, Math.max(76, this.v + 10)); this.shake = 0.5; this.flash = 0.35;
      for (let i = 0; i < 60; i++) { const q = this.rig.position; this.W.puffs.emit(q.x + rnd(8), q.y + 2 + rnd(8), q.z + rnd(8), this.F.t.x * (30 + Math.random() * 60) + rnd(18), rnd(18) + 6, this.F.t.z * (30 + Math.random() * 60) + rnd(18), 1.3, 1.5, i % 3 ? '#fff6dc' : '#ffe0a0', 2, 7); }
      return;
    }
    if (o.type === 'face') {
      o.alive = false; o.mesh.visible = false; this.setScore(300, 'CRASH! +300', o.p, true); S.potCrash(o.p); S.strike(0.8); S.fanfare(); this.cheer(1); this.burst(o.p, 20, this.v, 8); this.shake = 0.4;
      for (let i = 0; i < 50; i++) sp.emit(p.x + rnd(16), p.y + rnd(16), p.z + rnd(3), this.F.t.x * this.v * (0.7 + Math.random() * 0.6) + rnd(14), rnd(16) + 6, this.F.t.z * this.v * (0.7 + Math.random() * 0.6) + rnd(14), 0.7, 1.3, ['#ffe8a0', '#ffffff', '#c890ff'][i % 3], 0, 12);
      return;
    }
    super.smash(o);
  }
  tumble(o) { super.tumble(o); if (o.type === 'pendulum') S.bell(null, 330, 1); }
  // ---------------------------------------------------------------- the New Year's ball
  ballStart() { S.strike(0.7); S.jingle(null, 1.6, 10); setTimeout(() => S.thump(null, 1), 300); this.say("Look out! The New Year's ball!", 2.4); setKey(2); }
  ballTrail(near, B) {
    if (Math.random() < 0.7) { const p = this.ballMesh.position, a = Math.random() * TAU, b = Math.random() * Math.PI - Math.PI / 2; this.W.sparks.emit(p.x + Math.cos(a) * Math.cos(b) * B.r, p.y + Math.sin(b) * B.r, p.z + Math.sin(a) * Math.cos(b) * B.r, (Math.random() - 0.5) * 6, 3 + Math.random() * 5, (Math.random() - 0.5) * 6, 0.5 + B.r * 0.08, 0.8, LIGHTS[Math.floor(Math.random() * 5)], 0, 3); }
  }
  // ---------------------------------------------------------------- the end: off the ramp, under the quilt, and midnight
  launch() {
    this.state = 'fly'; this.flyT = 0; this.air = true; this.open = false; this.boostT = 0;
    const F = this.TK.at(this.TK.L - 1, this.F), W = this.W;
    this.fwH = V(F.t.x, 0, F.t.z).normalize(); this.sideH = V().crossVectors(this.fwH, UP).normalize();
    this.flyV = V().copy(F.t).multiplyScalar(clamp(this.v, 40, 80)); this.flyP = this.rig.position.clone();
    this.camOff = V().subVectors(this.camera.position, this.flyP); this.lookOff = V().copy(this.lastLook || this.flyP).sub(this.flyP);
    S.whoosh(); S.whee(); setTimeout(() => this.cheer(1), 250); this.say('Wheeeeee!', 1.1);
    this.jumpBtn.hidden = true; this.runners.mute(); this.rumble.mute(); this.wind.set(20, 0); this.ballEl.hidden = true; this.hint(null); this.showTime();
    W_fog(W, 0.0013);
    this.quilt = makeQuilt(); this.quilt.scale.setScalar(0.001); this.quilt.visible = false; this.body.add(this.quilt);
    const B = this.ball; if (!B.on || B.s < this.TK.L - 120) { B.on = true; B.s = this.TK.L - 60; B.r = this.C.ball.r1; this.ballMesh.visible = true; }
    B.s = Math.min(B.s, this.TK.L - 42); B.fly = { stage: 'roll', v: Math.max(this.v, 60) };
  }
  finale(dt) {
    this.flyT += dt; if (this.glide) this.glide.step(dt); else this.drift(dt);
    this.newBall(dt);
    if (this.midT != null) this.afterMidnight(dt);
    const g = this.glide; if (g) this.wind.set(g.sp + Math.max(0, -g.vy) + 2, 0); else this.wind.set(14, 0);
  }
  // off the ramp and under the quilt, till the year is up
  drift(dt) {
    const t = this.flyT, W = this.W, fw = this.fwH, OPEN = 1.05;
    if (t < OPEN) { const k = 0.42; this.flyV.y -= G_ * dt * k; this.flyP.addScaledVector(this.flyV, dt * k); }
    else {
      if (!this.open) { this.open = true; this.quilt.visible = true; S.poof(null, 1.3); S.whoosh(); S.magic(null, true); this.say('Good thing I brought my quilt!', 2.6); playSong('auld', { restart: true, fade: 0.4 }); setKey(0); setTempo(1); }
      const low = clamp((this.flyP.y - W.village.y - 34) / 26, 0, 1); // she floats, and never quite comes down
      _p.copy(fw).multiplyScalar(lerp(3, 17, low)); _p.y = -7 * low; this.flyV.lerp(_p, 1 - Math.exp(-1.7 * dt)); this.flyP.addScaledVector(this.flyV, dt);
      const k = clamp((t - OPEN) / 0.55, 0, 1); this.quilt.scale.set(k < 1 ? smooth(k) * (1 + Math.sin(k * Math.PI) * 0.3) : 1 + Math.sin(t * 2.1) * 0.02, k < 1 ? smooth(k) : 1 + Math.sin(t * 2.7) * 0.025, k < 1 ? smooth(k) * (1 + Math.sin(k * Math.PI) * 0.2) : 1);
    }
    const hv = Math.hypot(this.flyV.x, this.flyV.z), pit = clamp(Math.atan2(this.flyV.y, hv), -0.22, 0.45), sway = this.open ? Math.sin(t * 1.5) * 0.12 : 0;
    const fwd = _w.copy(fw).multiplyScalar(Math.cos(pit)).addScaledVector(UP, Math.sin(pit)), up = _u.copy(UP).multiplyScalar(Math.cos(pit)).addScaledVector(fw, -Math.sin(pit)).applyAxisAngle(fwd, sway);
    this.rig.position.copy(this.flyP); orient(this.flyP, up, fwd, 1, _M); this.rig.quaternion.setFromRotationMatrix(_M); this.body.rotation.set(0, 0, 0); this.body.position.y = 0;
  }
  // the ball rolls to the end of the ramp, sails over her head and lands on top of the clock
  newBall(dt) {
    const B = this.ball, TK = this.TK, bm = this.ballMesh, W = this.W;
    if (B.fly.stage === 'roll') {
      B.s += B.fly.v * dt; B.spin += B.fly.v * dt / B.r; const BF = TK.at(Math.min(B.s, TK.L - 1), this.CF); bm.position.copy(BF.C).addScaledVector(BF.u, B.r); bm.quaternion.setFromAxisAngle(BF.r, B.spin); bm.scale.setScalar(B.r);
      if (B.s >= TK.L - 1) { const p = bm.position, tf = 3, q = W.tower; B.fly = { stage: 'air', p: p.clone(), t: 0, tf, q: q.clone().add(_w.set(0, 5, 0)) }; S.whoosh(); S.jingle(null, 1.8, 10); }
    } else if (B.fly.stage === 'air') {
      const f = B.fly; f.t += dt; const u = Math.min(1, f.t / f.tf); bm.position.lerpVectors(f.p, f.q, u).addScaledVector(UP, 44 * 4 * u * (1 - u)).addScaledVector(this.sideH, 17 * smooth(clamp(u / 0.06, 0, 1)) * (1 - smooth(clamp((u - 0.25) / 0.75, 0, 1)))); B.spin += dt * 2.5; bm.quaternion.setFromAxisAngle(this.sideH, B.spin); this.ballTrail(1, B);
      if (f.t >= f.tf) { f.stage = 'done'; bm.position.copy(W.tower).add(_w.set(0, 5, 0)); this.midnight(); }
    } else { B.spin += dt * 0.7; bm.quaternion.setFromAxisAngle(UP, B.spin); }
  }
  // tap, Space or A: a puff of the rockets once she's flying the quilt
  jump() { if (this.glide) this.glide.puff(); else super.jump(); }
  key(c) { if (c === 'KeyL' && this.glide) this.glide.land(); else super.key(c); }
  pad(b) { if (b === 1 && this.glide) this.glide.land(); else super.pad(b); }
  autopilot() { return this.glide ? this.glide.pilot() : super.autopilot(); }
  stopBtn() { return this.glide ? { label: 'Finish', cls: 'gold', fn: () => { this.G.paused = false; this.finish(); } } : super.stopBtn(); }
  finish() { if (this.ended) return; this.ended = true; this.G.ui.stick(0, 0, 0, 0, 0); if (!this.parts.tumbles) this.setScore(PTS.clean); this.G.runOver(this); }
  midnight() {
    this.midT = 0; this.struck = 0; this.fwT = 0; this.showTime(true);
    const p = this.ballMesh.position, sp = this.W.sparks; this.ballMesh.material.uniforms.lit.value = 0.75;
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(0.8, 0.66, 0.36), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); h.position.copy(p); h.scale.setScalar(64); this.dyn.add(h); this.glowBall = h;
    for (let i = 0; i < 70; i++) { const a = Math.random() * TAU, b = Math.random() * 1.4; sp.emit(p.x, p.y, p.z, Math.cos(a) * Math.cos(b) * 46, Math.sin(b) * 46, Math.sin(a) * Math.cos(b) * 46, 9, 1.8, LIGHTS[i % 5], -3, 10); }
    S.thump(null, 1); this.flash = 0.6; this.G.ui.countdown('MIDNIGHT!'); this.cheer(1);
    this.writeYear();
  }
  // the new year, written across the sky in sparks: each number bursts open one after the other
  writeYear() {
    const W = this.W, D = this.C.letters, fw = this.fwH, right = _u.copy(this.sideH).clone(), per = 330, N = per * D.length, tall = innerWidth < innerHeight, H = tall ? 42 : 54, gap = H * 0.76;
    const c = V().copy(W.village).addScaledVector(fw, 45); c.y += tall ? 132 : 120;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), to = new Float32Array(N * 3), from = [], r = rng(this.year), C = new THREE.Color(), cv = document.createElement('canvas'); cv.width = 80; cv.height = 100; const x = cv.getContext('2d', { willReadFrequently: true });
    D.forEach((d, k) => {
      x.clearRect(0, 0, 80, 100); x.font = '700 108px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(d, 40, 54);
      const A = x.getImageData(0, 0, 80, 100).data, dots = []; for (let y = 1; y < 100; y += 2) for (let q = 1; q < 80; q += 2) if (A[(y * 80 + q) * 4 + 3] > 120) dots.push([q, y]);
      const mid = V().copy(c).addScaledVector(right, (k - (D.length - 1) / 2) * gap); from.push(mid);
      for (let i = 0; i < per; i++) {
        const [q, y] = dots.length ? dots[Math.floor(i * dots.length / per)] : [40, 50], j = (k * per + i) * 3, e = V().copy(mid).addScaledVector(right, (q - 40 + r() * 1.4) / 100 * H); e.y += (50 - y + r() * 1.4) / 100 * H;
        to.set([e.x, e.y, e.z], j); pos.set([mid.x, mid.y, mid.z], j); C.set(r() < 0.25 ? '#ffffff' : ['#ffc830', '#ff58b8', '#50c4ff', '#b070ff'][k % 4]).multiplyScalar(1.5); col.set([C.r, C.g, C.b], j);
      }
    });
    const m = glowPoints(pos, col, H * 0.085, this.G.gfx, TIME);
    this.dyn.add(m); this.digits = { m, pos, to, from, per, H, gap, hit: {}, t: 0, lit: 0 };
  }
  twinkleYear(dt) {
    const Y = this.digits; Y.t += dt; const n = Y.from.length; let vis = 0;
    for (let k = 0; k < n; k++) {
      const u = (Y.t - 0.5 - k * 0.55) / 0.8; if (u <= 0) break; vis = k + 1;
      if (Y.lit <= k) { Y.lit = k + 1; S.sparkle(null, 1.4); this.burstAt(Y.from[k], 22, 6, 40, UP, 0); }
      const hit = Y.hit[k], ago = hit ? Y.t - hit.t : 9; if (u > 1.3 && ago > 2.6) continue;
      // (flown through, it bursts apart and springs back)
      const e = 1 - Math.pow(1 - clamp(u, 0, 1), 3) + (ago < 2.5 ? hit.k * 0.7 * Math.exp(-2.1 * ago) * Math.sin(Math.min(ago, 2.5) * TAU / 1.25) : 0), a = Y.from[k];
      for (let i = k * Y.per * 3; i < (k + 1) * Y.per * 3; i += 3) { Y.pos[i] = lerp(a.x, Y.to[i], e); Y.pos[i + 1] = lerp(a.y, Y.to[i + 1], e); Y.pos[i + 2] = lerp(a.z, Y.to[i + 2], e); }
    }
    Y.m.geometry.setDrawRange(0, vis * Y.per); Y.m.visible = vis > 0; Y.m.geometry.attributes.position.needsUpdate = true;
  }
  afterMidnight(dt) {
    const T0 = this.midT; this.midT += dt; const t = this.midT, W = this.W, v0 = W.village;
    while (this.struck < 12 && t > 0.05 + this.struck * 0.62) { S.strike(this.struck ? 0.62 : 1); this.struck++; }
    if (T0 < 1.4 && t >= 1.4) this.say('Happy New Year!', 3.4);
    this.glowBall.scale.setScalar(64 + Math.sin(t * 5) * 8);
    this.fwT -= dt; if (this.fwT <= 0) {
      const g = this.glide; this.fwT = (g ? 0.8 : 0.24) + Math.random() * (g ? 1.1 : 0.3); const p = V();
      // from both sides at first, then all round the valley, but never right beside her
      for (let i = 0; i < 6; i++) {
        if (!g) p.copy(v0).addScaledVector(this.sideH, (Math.random() < 0.5 ? -1 : 1) * (75 + Math.random() * 110)).addScaledVector(this.fwH, 70 + Math.random() * 130);
        else { const a = Math.random() * TAU, d = 110 + Math.random() * 110; p.set(v0.x + Math.sin(a) * d, v0.y, v0.z + Math.cos(a) * d); if (Math.hypot(p.x - this.flyP.x, p.z - this.flyP.z) < 80) continue; }
        this.rockets.push({ p: p.add(_w.set(0, 20, 0)), v: V((Math.random() - 0.5) * 8, 58 + Math.random() * 20, (Math.random() - 0.5) * 8), t: 0, life: 1.1 + Math.random() * 0.5 }); break;
      }
    }
    if (t > 4.6 && !this.glide) this.glide = new Glide(this); // and now it's your turn
  }
  flyCamera(dt, aspect) {
    if (this.glide) { this.glide.camera(dt, aspect); return; }
    const t = this.flyT, fw = this.fwH, sd = this.sideH, tall = aspect < 1, off = _p, lk = _w, rp = this.rig.position, W = this.W;
    if (t < 1.05) { off.copy(fw).multiplyScalar(-8).addScaledVector(UP, 2.6); lk.copy(fw).multiplyScalar(6).addScaledVector(UP, 0.6); }
    else if (t < 3.3) { off.copy(fw).multiplyScalar(tall ? -17 : -13).addScaledVector(sd, tall ? 5 : 8).addScaledVector(UP, 4.4); lk.copy(fw).multiplyScalar(4).addScaledVector(UP, 3); }
    else { // drop back so the clock, the ball and the year above them all fit, with the quilt in the corner
      off.copy(fw).multiplyScalar(tall ? -36 : -25).addScaledVector(sd, tall ? -9 : -15).addScaledVector(UP, tall ? 13 : 6); lk.subVectors(W.tower, rp); lk.y += tall ? 4 : 14;
    }
    this.flyLook(off, lk, 1 - Math.exp(-(t < 1.05 ? 4 : t < 3.3 ? 2.2 : 1.5) * dt), dt);
  }
}
SLED.midnight = { Z, KICKERS, MIDNIGHT };
