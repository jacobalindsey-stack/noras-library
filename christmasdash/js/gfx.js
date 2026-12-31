// Christmas Dash: the renderer, the look (bloom, tone, fog), a builder for
// faceted low-poly shapes painted with vertex colors, and the night sky.
import * as THREE from '../lib/three.module.min.js';
import { EffectComposer } from '../lib/EffectComposer.js';
import { RenderPass } from '../lib/RenderPass.js';
import { UnrealBloomPass } from '../lib/UnrealBloomPass.js';
import { OutputPass } from '../lib/OutputPass.js';
import { rng, isTouch } from './util.js';
export { THREE };

// ------------------------------------------------------------------ renderer
export class Gfx {
  constructor(host) {
    const touch = isTouch(), small = Math.min(screen.width, screen.height) < 600;
    this.tier = touch ? (small ? 'low' : 'mid') : 'high';
    this.prMax = { high: Math.min(devicePixelRatio, 2), mid: Math.min(devicePixelRatio, 1.6), low: Math.min(devicePixelRatio, 1.5) }[this.tier];
    this.pr = this.prMax;
    // how low the picture may go: phones keep at least one pixel per screen point (lower looked like mush on an iPhone)
    this.prLow = this.tier === 'low' ? Math.min(1, this.prMax) : 0.75; this.prFloor = this.prLow; this.tried = null;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: this.tier !== 'low', powerPreference: 'high-performance', stencil: false });
    r.setPixelRatio(this.pr);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(r.domElement);
    this.canvas = r.domElement;
    this.scene = null; this.camera = null;
    this.composer = new EffectComposer(r);
    this.renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 0.82);
    this.composer.addPass(this.renderPass); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    // a bad pixel (NaN or infinity: some PC graphics cards make one from a tiny rounding slip) must never
    // reach the glow's blur, where it spreads into flickering black blocks
    const hp = this.bloom.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', `vec4 texel = texture2D( tDiffuse, vUv );
#if __VERSION__ >= 300
			if ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 );
#endif
			texel = clamp( texel, 0.0, 60000.0 );`);
    hp.needsUpdate = true;
    this.shadowSize = this.tier === 'high' ? 2048 : 1024;
    this.frameTimes = []; this.lastAdapt = 0;
    this.resize();
    addEventListener('resize', () => this.resize());
    this.lost = false;
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; location.reload(); });
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.pr);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(Math.max(64, w * this.pr / 2), Math.max(64, h * this.pr / 2));
    if (this.camera) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    this.onResize && this.onResize(w, h);
  }
  use(scene, camera, look = {}) {
    this.scene = scene; this.camera = camera;
    this.renderPass.scene = scene; this.renderPass.camera = camera;
    camera.aspect = this.w / this.h; camera.updateProjectionMatrix();
    this.bloom.strength = look.bloom ?? 0.55; this.bloom.radius = look.radius ?? 0.5; this.bloom.threshold = look.threshold ?? 0.82;
    this.renderer.toneMappingExposure = look.exposure ?? 1.15;
    // a new scene starts the resolution search afresh
    this.prFloor = this.prLow; this.tried = null; this.frameTimes = [];
  }
  render(dt) {
    if (!this.scene || this.lost) return;
    // keep the frame rate up on slower iPads: lower the resolution a little at a time
    // (resized before drawing, so no frame is ever shown blank)
    this.frameTimes.push(dt); if (this.frameTimes.length > 90) this.frameTimes.shift();
    const t = performance.now();
    if (t - this.lastAdapt > 2500 && this.frameTimes.length >= 90) {
      const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
      this.lastAdapt = t;
      const tried = this.tried; this.tried = null;
      // a lower resolution that didn't make the frames any quicker only made the picture blurrier (the time is going
      // somewhere else), so go back up and stay there
      if (tried && avg > tried.avg * 0.9) { this.pr = tried.pr; this.prFloor = tried.pr; this.resize(); this.frameTimes = []; }
      else if (avg > 0.024 && this.pr > this.prFloor) { this.tried = { pr: this.pr, avg }; this.pr = Math.max(this.prFloor, this.pr - 0.15); this.resize(); this.frameTimes = []; }
      else if (avg < 0.0135 && this.pr < this.prMax) { this.pr = Math.min(this.prMax, this.pr + 0.1); this.resize(); this.frameTimes = []; }
    }
    this.composer.render(dt);
  }
}

// ------------------------------------------------------------------ materials
export const MAT = {};
export function initMaterials() {
  MAT.vc = new THREE.MeshLambertMaterial({ vertexColors: true });
  MAT.vcDouble = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  MAT.glow.color.setScalar(2.2);
  MAT.glowSoft = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  MAT.glowSoft.color.setScalar(1.3);
  MAT.add = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
}

// a soft night-sky environment so the sleigh's lacquer and gold catch the
// moon and the warm glow of the town (made once, on the GPU)
export const ENV = { map: null };
export function makeEnv(renderer) {
  if (ENV.map) return ENV.map;
  try {
    const sc = new THREE.Scene();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float y = vP.y; vec3 top = vec3(0.05,0.07,0.28), hor = vec3(0.42,0.3,0.75), gnd = vec3(0.32,0.34,0.6); vec3 c = y > 0.0 ? mix(hor, top, pow(max(y, 0.0), 0.6)) : mix(hor, gnd, min(1.0, -y * 3.0)); gl_FragColor = vec4(c, 1.0); }',
    }));
    sc.add(dome);
    const blob = (col, x, y, z, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, y, z); sc.add(m); };
    blob(new THREE.Color(5, 5, 5.5), 16, 22, -38, 5);          // the moon
    blob(new THREE.Color(6, 3.4, 1.4), -30, 4, 30, 6);          // warm town glow
    blob(new THREE.Color(5, 2.8, 1.2), 34, 2, 18, 4);
    blob(new THREE.Color(1.5, 1.5, 2.2), 0, 45, 0, 12);         // sky overhead
    const pm = new THREE.PMREMGenerator(renderer);
    ENV.map = pm.fromScene(sc, 0.03).texture;
    pm.dispose();
  } catch (e) { ENV.map = null; }
  return ENV.map;
}

// ------------------------------------------------------------------ builder
// Collects shapes into one geometry with per-face colors and flat normals,
// so a whole town draws in a handful of calls and every face reads as a facet.
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
export function T(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
}
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
};
export class Geo {
  constructor(seed = 1, jitter = 0.06) { this.p = []; this.c = []; this.r = rng(seed); this.j = jitter; }
  add(geom, color, m, jit = this.j) {
    const g = geom.index ? geom.toNonIndexed() : geom;
    const pos = g.attributes.position;
    _c.set(color);
    const base = [_c.r, _c.g, _c.b];
    for (let i = 0; i < pos.count; i += 3) {
      const k = 1 + (this.r() * 2 - 1) * jit;
      for (let j = 0; j < 3; j++) {
        _v.fromBufferAttribute(pos, i + j); if (m) _v.applyMatrix4(m);
        this.p.push(_v.x, _v.y, _v.z);
        this.c.push(base[0] * k, base[1] * k, base[2] * k);
      }
    }
    if (g !== geom) g.dispose();
    return this;
  }
  box(w, h, d, color, m) { return this.add(GEO.box, color, mul(m, 0, 0, 0, w, h, d)); }
  // a box resting on y=0 of its matrix
  block(w, h, d, color, x, y, z, ry = 0) { return this.add(GEO.box, color, T(x, y + h / 2, z, 0, ry, 0, w, h, d)); }
  cyl(rt, rb, h, seg, color, m, open = false) { const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open); this.add(g, color, m); g.dispose(); return this; }
  cone(r, h, seg, color, m) { const g = new THREE.ConeGeometry(r, h, seg); this.add(g, color, m); g.dispose(); return this; }
  ball(r, detail, color, m) { const g = new THREE.IcosahedronGeometry(r, detail); this.add(g, color, m); g.dispose(); return this; }
  sphere(r, ws, hs, color, m) { const g = new THREE.SphereGeometry(r, ws, hs); this.add(g, color, m); g.dispose(); return this; }
  torus(r, t, rs, ts, color, m, arc = Math.PI * 2) { const g = new THREE.TorusGeometry(r, t, rs, ts, arc); this.add(g, color, m); g.dispose(); return this; }
  // a triangular prism: gable roof along x, width w (x), depth d (z), height h
  prism(w, h, d, color, m, overhang = 0) {
    const hw = w / 2 + overhang, hd = d / 2 + overhang;
    const v = [
      [-hw, 0, -hd], [hw, 0, -hd], [hw, h, 0], [-hw, h, 0], [-hw, 0, hd], [hw, 0, hd],
    ];
    const tri = (a, b, c) => [...v[a], ...v[b], ...v[c]];
    const arr = [
      ...tri(0, 3, 2), ...tri(0, 2, 1), // back slope
      ...tri(4, 5, 2), ...tri(4, 2, 3), // front slope
      ...tri(0, 4, 3), ...tri(1, 2, 5), // gables
      ...tri(0, 1, 5), ...tri(0, 5, 4), // bottom
    ];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    this.add(g, color, m); g.dispose(); return this;
  }
  // a four-sided pyramid roof
  hip(w, h, d, color, m, overhang = 0) {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); g.rotateY(Math.PI / 4);
    this.add(g, color, mul(m, 0, 0.5 * h, 0, (w + overhang * 2), h, (d + overhang * 2)));
    g.dispose(); return this;
  }
  quad(w, h, color, m) { const g = new THREE.PlaneGeometry(w, h); this.add(g, color, m, 0); g.dispose(); return this; }
  merge(o) { this.p.push(...o.p); this.c.push(...o.c); return this; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat = MAT.vc, shadow = true) {
    const m = new THREE.Mesh(this.geometry(), mat);
    m.castShadow = shadow; m.receiveShadow = true;
    return m;
  }
  get empty() { return this.p.length === 0; }
}
function mul(m, x, y, z, sx, sy, sz) { const s = T(x, y, z, 0, 0, 0, sx, sy, sz); return m ? m.clone().multiply(s) : s; }

// ------------------------------------------------------------------ sky
export function makeSky(opt = {}) {
  const g = new THREE.Group();
  const top = new THREE.Color(opt.top || '#060a2a'), mid = new THREE.Color(opt.mid || '#1c1d5c'), hor = new THREE.Color(opt.horizon || '#5a3f8e');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: top }, mid: { value: mid }, hor: { value: hor } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, mid, hor; varying vec3 vP; void main(){ float y = vP.y; vec3 c = y < 0.0 ? hor * 0.6 : mix(hor, mid, smoothstep(0.0, 0.25, y)); c = mix(c, top, smoothstep(0.25, 0.9, y)); gl_FragColor = vec4(c, 1.0); }',
  }));
  dome.renderOrder = -10; dome.frustumCulled = false;
  g.add(dome);
  // stars
  const r = rng(77), N = 1400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = r(), v = r() * 0.92 + 0.06;
    const th = u * Math.PI * 2, ph = Math.acos(1 - v);
    const R = 1700;
    pos[i * 3] = R * Math.sin(ph) * Math.cos(th); pos[i * 3 + 1] = R * Math.cos(ph); pos[i * 3 + 2] = R * Math.sin(ph) * Math.sin(th);
    const b = 0.6 + r() * 1.6, warm = r();
    col[i * 3] = b * (warm > 0.8 ? 1 : 0.85); col[i * 3 + 1] = b * 0.9; col[i * 3 + 2] = b * (warm < 0.3 ? 1.1 : 0.95);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, vertexColors: true,
    uniforms: { time: { value: 0 }, px: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: 'uniform float time, px; varying vec3 vC; void main(){ vC = color * (0.75 + 0.25 * sin(time * 2.0 + position.x * 0.13 + position.z * 0.07)); vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = (1.6 + color.g) * px; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(d)); gl_FragColor = vec4(vC, a); }',
  }));
  stars.renderOrder = -9; stars.frustumCulled = false;
  g.add(stars);
  // moon with a halo
  const moonDir = new THREE.Vector3(...(opt.moonDir || [0.35, 0.42, -0.84])).normalize();
  const moonTex = moonTexture();
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, color: new THREE.Color(2.2, 2.2, 2.4), toneMapped: false, depthWrite: false, fog: false }));
  moon.scale.setScalar(opt.moonSize || 150); moon.position.copy(moonDir).multiplyScalar(1600); moon.renderOrder = -8;
  g.add(moon);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(0.45, 0.5, 0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  halo.scale.setScalar((opt.moonSize || 150) * 6); halo.position.copy(moon.position); halo.renderOrder = -8;
  g.add(halo);
  // aurora: soft ribbons that ripple
  const aur = [];
  if (opt.aurora !== false) {
    const amat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { time: { value: 0 }, c1: { value: new THREE.Color(opt.aur1 || '#2bff9a') }, c2: { value: new THREE.Color(opt.aur2 || '#7a5cff') } },
      vertexShader: 'uniform float time; varying vec2 vU; void main(){ vU = uv; vec3 p = position; p.y += sin(uv.x * 9.0 + time * 0.4) * 30.0 * uv.y; p.z += sin(uv.x * 5.0 - time * 0.3) * 60.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }',
      fragmentShader: 'uniform float time; uniform vec3 c1, c2; varying vec2 vU; void main(){ float curtain = 0.55 + 0.45 * sin(vU.x * 60.0 + time * 1.3 + sin(vU.x * 13.0) * 3.0); float fade = smoothstep(0.0, 0.25, vU.y) * smoothstep(1.0, 0.45, vU.y) * smoothstep(0.0, 0.12, vU.x) * smoothstep(1.0, 0.88, vU.x); vec3 c = mix(c1, c2, vU.y); gl_FragColor = vec4(c * curtain * fade * 0.55, 1.0); }',
    });
    for (let i = 0; i < 2; i++) {
      const pg = new THREE.PlaneGeometry(1800, 260, 60, 4);
      const m = new THREE.Mesh(pg, amat);
      m.position.set(-200 + i * 380, 420 + i * 60, -1150 + i * 120); m.rotation.y = -0.25 + i * 0.5; m.rotation.x = 0.12;
      m.renderOrder = -7; m.frustumCulled = false; g.add(m); aur.push(m);
    }
    g.userData.aurMat = amat;
  }
  g.userData.stars = stars;
  g.userData.moonDir = moonDir;
  g.update = (cam, t) => {
    g.position.copy(cam.position);
    stars.material.uniforms.time.value = t;
    if (g.userData.aurMat) g.userData.aurMat.uniforms.time.value = t;
  };
  return g;
}
function moonTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, '#fffdf4'); gr.addColorStop(0.62, '#f2eedc'); gr.addColorStop(0.7, 'rgba(240,236,220,0.9)'); gr.addColorStop(0.76, 'rgba(240,236,220,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  x.globalAlpha = 0.18; x.fillStyle = '#a8a6b8';
  [[50, 52, 10], [76, 70, 8], [60, 82, 6], [80, 46, 5], [44, 72, 4]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let _halo = null;
export function haloTexture() {
  if (_halo) return _halo;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.15, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  _halo = new THREE.CanvasTexture(c); return _halo;
}
let _soft = null;
export function softDot() {
  if (_soft) return _soft;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  _soft = new THREE.CanvasTexture(c); return _soft;
}

// ------------------------------------------------------------------ snowfall
export function makeSnow(count = 2600, box = 120) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  const r = rng(9);
  for (let i = 0; i < count; i++) { pos[i * 3] = (r() - 0.5) * box; pos[i * 3 + 1] = (r() - 0.5) * box; pos[i * 3 + 2] = (r() - 0.5) * box; seed[i] = r(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 }, origin: { value: new THREE.Vector3() }, box: { value: box }, px: { value: Math.min(devicePixelRatio, 2) * (innerHeight / 800) }, wind: { value: new THREE.Vector3(2, 0, 1) }, bright: { value: 1 } },
    vertexShader: `uniform float time, box, px; uniform vec3 origin, wind; attribute float seed; varying float vA;
      void main(){
        vec3 p = position + wind * time + vec3(sin(time * 0.7 + seed * 40.0) * 1.2, -time * (1.6 + seed * 1.4), cos(time * 0.5 + seed * 30.0) * 1.2);
        p = mod(p - origin + box * 0.5, box) - box * 0.5 + origin;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vA = smoothstep(box * 0.5, box * 0.2, d) * smoothstep(0.3, 2.0, d);
        gl_PointSize = px * (1.2 + seed * 2.2) * 40.0 / max(d, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'uniform float bright; varying float vA; void main(){ float a = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * bright, a * vA * 0.9); }',
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 5;
  pts.update = (cam, t) => { mat.uniforms.time.value = t; mat.uniforms.origin.value.copy(cam.position); };
  return pts;
}

// ------------------------------------------------------------------ particles
// A pool of soft sprites for puffs, sparkles and soot.
export class Puffs {
  constructor(scene, n = 300, additive = false) {
    this.n = n; this.i = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.grow = new Float32Array(n); this.grav = new Float32Array(n);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, vertexColors: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !additive,
      uniforms: { map: { value: softDot() }, px: { value: Math.min(devicePixelRatio, 2) * innerHeight / 800 } },
      vertexShader: 'attribute float size, alpha; uniform float px; varying vec3 vC; varying float vA; void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * px * 300.0 / max(-mv.z, 0.5); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); }',
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 6;
    scene.add(this.pts);
  }
  emit(x, y, z, vx, vy, vz, size, life, color, grow = 0, grav = 0) {
    const i = this.i; this.i = (this.i + 1) % this.n;
    this.pos.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3);
    _c.set(color); this.col.set([_c.r, _c.g, _c.b], i * 3);
    this.size[i] = size; this.life[i] = life; this.max[i] = life; this.grow[i] = grow; this.grav[i] = grav;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const k = i * 3;
      this.v[k + 1] -= this.grav[i] * dt;
      this.pos[k] += this.v[k] * dt; this.pos[k + 1] += this.v[k + 1] * dt; this.pos[k + 2] += this.v[k + 2] * dt;
      this.v[k] *= 0.985; this.v[k + 2] *= 0.985;
      this.size[i] += this.grow[i] * dt;
      const f = Math.max(0, this.life[i] / this.max[i]); // (never below nothing: a dying spark must not take light away)
      this.alpha[i] = Math.min(1, f * 2.5) * Math.min(1, (1 - f) * 8 + 0.2);
    }
    const a = this.pts.geometry.attributes;
    a.position.needsUpdate = a.alpha.needsUpdate = a.size.needsUpdate = a.color.needsUpdate = true;
  }
  clear() { this.life.fill(0); this.alpha.fill(0); }
}

// a soft beam of light that fades along its length (uv.y) and at its edges
export function beamMaterial(color, strength = 0.3, fadeTop = true) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { color: { value: new THREE.Color(color) }, k: { value: strength } },
    vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 color; uniform float k; varying vec2 vU; varying vec3 vN; varying vec3 vV;
      void main(){ float along = ${fadeTop ? 'pow(clamp(1.0 - vU.y, 0.0, 1.0), 2.0)' : 'pow(clamp(vU.y, 0.0, 1.0), 1.5)'}; float edge = pow(clamp(abs(dot(vN, vV)), 0.0, 1.0), 1.5); gl_FragColor = vec4(color * along * edge * k, 1.0); }`,
  });
}
// a text label painted on a canvas, as a sprite
export function labelSprite(text, opt = {}) {
  const c = document.createElement('canvas'); const fs = opt.size || 48; const x = c.getContext('2d');
  x.font = `700 ${fs}px Fredoka, sans-serif`;
  const w = Math.ceil(x.measureText(text).width) + fs; c.width = w; c.height = fs * 1.6;
  x.font = `700 ${fs}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = fs * 0.18; x.strokeStyle = opt.stroke || '#1a0f30'; x.strokeText(text, w / 2, c.height / 2);
  x.fillStyle = opt.color || '#fff'; x.fillText(text, w / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: opt.depthTest ?? false, transparent: true, toneMapped: false }));
  s.scale.set(w / c.height * (opt.h || 2), opt.h || 2, 1); s.renderOrder = 20;
  return s;
}
