// Space Race: the look. Everything is drawn as glowing vector lines over solid,
// painted, sunlit facets, against dark space, into a small picture that is then scaled up with its
// pixels showing (an early-2000s picture, a little softened by the glow).
//
// Line weight is worked out on the graphics chip, every frame: each edge knows
// the two facets it joins. Where one faces you and the other faces away, that
// edge is the object's outline and is drawn heavier and brighter; where both
// face you it is a fold inside the shape and is drawn fine and dimmer; where
// both face away it isn't drawn.
import * as THREE from '../lib/three.module.min.js';
import { clamp, lerp, isTouch } from './util.js';
export { THREE };
THREE.ColorManagement.enabled = false;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ shared by every material
export const NL = 8; // moving lights: lasers, thrusters, explosions
export const U = {
  uL: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, 0, 0, 1)) },
  uLC: { value: Array.from({ length: NL }, () => new THREE.Vector3()) },
  uRes: { value: new THREE.Vector2(800, 600) },
  uPx: { value: 1 },            // line weight, in little-picture pixels
  uSun: { value: V(0.4, 0.7, 0.3).normalize() },
  uFar: { value: 1100 },        // where things dissolve into the dark
  uDim: { value: 1 },
  uFarDim: { value: 1 },        // the planets and the sun fade when a tunnel closes round you
  uKeyC: { value: V(1.0, 0.94, 0.84) },  // sunlight
  uFillC: { value: V(0.2, 0.3, 0.46) },  // the cool light on the side away from the sun
  uAmbC: { value: V(0.3, 0.32, 0.38) },  // light from everywhere
  uHaze: { value: V(0, 0, 0) },          // what the distance fades into
  uTone: { value: V(1, 1, 1) },          // the one colour a stretch of scenery settles into
  uQuiet: { value: new THREE.Vector2(0.8, 0.6) }, // how far scenery settles into it, and how bright it stays
  uHotC: { value: V(1.0, 0.2, 0.13) },   // the red of a thing you are about to hit
  uBand: { value: new THREE.Vector2(0, 0) }, // tunnel lights sliding over the paintwork: where they are, how strong
};
const LIGHT_GLSL = `
uniform vec4 uL[${NL}]; uniform vec3 uLC[${NL}]; uniform float uFar, uDim;
vec3 glowAt(vec3 w, vec3 n, float wrap){
  vec3 o = vec3(0.0);
  for (int i = 0; i < ${NL}; i++) {
    vec3 L = uL[i].xyz - w; float q = dot(L, L), r = uL[i].w;
    float at = 1.0 / (1.0 + q / (r * r)); at *= at;
    o += uLC[i] * at * (wrap + (1.0 - wrap) * max(0.0, dot(n, L) / sqrt(max(q, 1e-4))));
  }
  return o / (1.0 + 0.55 * max(o.r, max(o.g, o.b)));
}`;
const DITHER = `
varying float vF;
float bayer(vec2 p){ vec2 a = mod(floor(p), 4.0); float x = a.x, y = a.y;
  float v = mod(x + y * 2.0, 4.0) * 4.0 + mod(floor(x * 0.5) + y, 4.0); return (v + 0.5) / 16.0; }
void dissolve(){ if (vF < bayer(gl_FragCoord.xy)) discard; }`;

// Solid facets. Sun on one side, cool light on the other, a little light from
// the camera so nothing you face is ever black, a lit rim against space, and a
// shine for paint, glass and chrome. aM = (how shiny, how much it glows by itself).
// quiet: scenery is pulled towards one colour and turned down, so what you need to see stands out.
// Heat (0-1) rides in a spare corner of each copy's matrix and turns it red.
const LOUD = { value: new THREE.Vector2(0, 1) };
// quiet(): settle towards one colour, turn down, and a ceiling: however bright a thing was painted,
// scenery never gets brighter than about 0.42 of uQ.y, so it can't glow. Only what matters glows.
const QUIET = 'uniform vec2 uQ; uniform vec3 uTone, uHotC; vec3 quiet(vec3 c){ const vec3 Y = vec3(0.3, 0.59, 0.11); if (uQ.x <= 0.0) return c; vec3 q = mix(c, dot(c, Y) * uTone, uQ.x) * uQ.y; float l = max(0.0, dot(q, Y)) / (uQ.y * 0.42); return q / sqrt(1.0 + l * l); }';
const HEAT = 'mat4 im = instanceMatrix; vHot = im[0][3]; im[0][3] = 0.0; m = m * im;';
function fillMat(o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uL: o.uL || U.uL, uLC: o.uLC || U.uLC, uSun: o.uSun || U.uSun, uKeyC: o.uKeyC || U.uKeyC, uFillC: o.uFillC || U.uFillC, uAmbC: o.uAmbC || U.uAmbC, uHaze: o.far ? { value: V() } : U.uHaze, uBand: o.uBand || U.uBand, uFar: o.far ? { value: 1e9 } : U.uFar, uDim: o.dim || U.uDim, uTint: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: o.amb ?? 1 }, uQ: o.quiet || LOUD, uTone: U.uTone, uHotC: U.uHotC, uLit: { value: o.lit ?? 1 }, uRim: { value: o.rim ?? 1 }, uNeon: { value: o.neon ?? 0 }, uRimC: { value: new THREE.Color(o.rimC || '#8fb4e6') } },
    vertexShader: `attribute vec3 color; attribute vec2 aM; uniform vec3 uTint; uniform float uLit; varying vec3 vC, vN, vR, vG; varying vec2 vM; varying float vF, vHot; ${LIGHT_GLSL}
      void main(){
        mat4 m = modelMatrix; vHot = 0.0;
        vec3 tint = uTint;
        #ifdef USE_INSTANCING
          ${HEAT}
        #endif
        #ifdef USE_INSTANCING_COLOR
          tint *= instanceColor;
        #endif
        vec4 w = m * vec4(position, 1.0);
        vec3 n = normalize(mat3(m) * normal), ray = cameraPosition - w.xyz;
        float d = length(ray);
        vN = n; vR = ray; vC = color * tint; vM = aM;
        vG = uLit * glowAt(w.xyz, dot(n, ray) < 0.0 ? -n : n, 0.3);
        vF = clamp((uFar - d) / (uFar * 0.3), 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `uniform vec3 uSun, uKeyC, uFillC, uAmbC, uHaze, uRimC; uniform vec2 uBand; uniform float uAmb, uRim, uNeon, uFar, uDim; varying vec3 vC, vN, vR, vG; varying vec2 vM; varying float vHot; ${QUIET} ${DITHER}
      void main(){
        dissolve();
        float dist = length(vR); vec3 v = vR / max(dist, 1e-4), n = normalize(vN), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float nv = dot(n, v); if (nv < -0.25) { n = -n; nv = -nv; } nv = clamp(nv, 0.0, 1.0);
        float s = dot(n, uSun), key = max(0.0, s * 0.8 + 0.2);
        vec3 L = uAmb * (uAmbC * (0.72 + 0.28 * dot(n, up)) + 0.26 * nv) + uKeyC * key + uFillC * max(0.0, 0.3 - s * 0.7);
        vec3 pc = mix(vC, vC * vec3(0.2, 0.29, 0.44), uNeon * (1.0 - vM.y) * smoothstep(0.12, 0.6, min(vC.r, min(vC.g, vC.b)))); // neon: pale paint sinks to dusk so the lit lines lead
        vec3 c = pc * L + vG * (pc * 1.7 + 0.03);
        float e = 1.0 - nv, e3 = e * e * e; c += uRim * e3 * (vC * 0.5 + uRimC * 0.16) + uNeon * e * e * vC * uRimC * 0.3;
        if (vM.x > 0.01) {
          vec3 h = normalize(uSun + v), r = reflect(-v, n); float ry = dot(r, up), sp = max(0.0, dot(n, h));
          float p2 = sp * sp, p4 = p2 * p2, p16 = p4 * p4 * p4 * p4, p64 = p16 * p16 * p16 * p16;
          vec3 sky = uFillC * (0.5 + 0.9 * smoothstep(-0.15, 0.9, ry)) + uKeyC * 0.55 * exp(-ry * ry * 60.0);
          float bd = fract(dot(r, uSun.zxy) * 0.9 + ry * 0.5 + uBand.x); sky += uBand.y * (uAmbC + 0.25) * smoothstep(0.84, 0.9, bd) * smoothstep(1.0, 0.95, bd);
          c += vM.x * (1.0 - uNeon * 0.55) * (sky * (0.16 + 0.84 * e3) + uKeyC * step(0.0, s) * (p64 * 0.9 + p16 * 0.16));
        }
        c = mix(c, vC * 1.08, vM.y); float hi = max(c.r, max(c.g, c.b)); if (hi > 0.8) c *= (0.8 + (hi - 0.8) * 0.45) / hi; // bright paint stays paint
        c = quiet(c); c = mix(c, c * 0.72 + uHotC * (0.07 + 0.9 * e * e), vHot);
        float f = clamp(dist / uFar, 0.0, 1.0); c = mix(c, uHaze, f * f * 0.85 + 0.15 * f);
        gl_FragColor = vec4(c * uDim, 1.0);
      }`,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
}
// the widening of a segment into a screen-facing ribbon, shared by solid edges and loose lines
const RIBBON = `
uniform vec2 uRes; uniform float uPx;
vec4 ribbon(vec3 a, vec3 b, float end, float side, float w){
  float nz = -0.35;
  if (a.z > nz && b.z > nz) return vec4(2.0, 2.0, 2.0, 1.0);
  if (a.z > nz) a = mix(b, a, (nz - b.z) / (a.z - b.z));
  if (b.z > nz) b = mix(a, b, (nz - a.z) / (b.z - a.z));
  a *= 0.997; b *= 0.997; // nudged along the line of sight, so a line sits on its own facet
  vec4 pa = projectionMatrix * vec4(a, 1.0), pb = projectionMatrix * vec4(b, 1.0);
  vec2 sa = pa.xy / pa.w * uRes * 0.5, sb = pb.xy / pb.w * uRes * 0.5, dir = sb - sa;
  float L = length(dir); dir = L > 1e-4 ? dir / L : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  vec4 p = end < 0.5 ? pa : pb;
  vec2 off = nrm * side * w * 0.5 + dir * (end < 0.5 ? -1.0 : 1.0) * w * 0.35;
  p.xy += off / (uRes * 0.5) * p.w;
  return p;
}`;
function lineMat(o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uL: o.uL || U.uL, uLC: o.uLC || U.uLC, uRes: U.uRes, uPx: U.uPx, uFar: o.far ? { value: 1e9 } : U.uFar, uDim: o.dim || U.uDim, uTint: { value: new THREE.Color(1, 1, 1) }, uW: { value: o.w ?? 1 }, uNear: { value: o.near ?? 24 }, uLit: { value: o.lit ?? 1 }, uQ: o.quiet || LOUD, uTone: U.uTone, uHotC: U.uHotC, uIn: { value: o.inner ?? 0.5 }, uEdge: { value: o.edge ?? 1.12 }, uFine: { value: o.fine ?? 0 } },
    vertexShader: `attribute vec3 color, aB, aN1, aN2; attribute vec4 aP; uniform vec3 uTint; uniform float uW, uNear, uLit, uIn, uEdge, uFine; varying vec3 vC; varying float vF; ${QUIET} ${LIGHT_GLSL} ${RIBBON}
      void main(){
        mat4 m = modelMatrix; vec3 tint = uTint; float vHot = 0.0;
        #ifdef USE_INSTANCING
          ${HEAT}
        #endif
        #ifdef USE_INSTANCING_COLOR
          tint *= instanceColor;
        #endif
        vec3 wa = (m * vec4(position, 1.0)).xyz, wb = (m * vec4(aB, 1.0)).xyz;
        vec3 n1 = mat3(m) * aN1, n2 = mat3(m) * aN2, mid = (wa + wb) * 0.5;
        // which way do the two facets face? (measured from a point on the edge)
        vec3 near = cameraPosition - mid;
        float f1 = dot(n1, near), f2 = dot(n2, near);
        bool wire = aP.z > 0.5 && aP.z < 1.5, o1 = f1 > 0.0, o2 = f2 > 0.0;
        if (!wire && ((!o1 && !o2) || (aP.z > 1.5 && o1 == o2))) { vC = vec3(0.0); vF = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } // hidden, or a soft fold that only shows as an outline
        float dist = length(near), edge = wire ? 0.5 : (o1 != o2 ? 1.0 : 0.0);
        float ds = clamp(uNear / max(dist, 1.0), 0.45, 1.2);
        float w = mix(0.95, 1.9, edge) * aP.w / 32.0 * uW * uPx * ds;
        vF = clamp((uFar - dist) / (uFar * 0.35), 0.0, 1.0);
        vec3 c = color * tint * mix(uIn, uEdge, edge);
        c += uLit * glowAt(mid, vec3(0.0), 1.0) * (color * 0.9 + 0.08);
        if (uFine > 0.0) { float big = clamp(uFine * projectionMatrix[1][1] / dist, 0.0, 1.0), wt = aP.w / 32.0; c *= mix(big * mix(big, 1.0, 0.45), mix(0.95, 1.0, big), smoothstep(0.6, 1.05, wt)); w *= mix(0.8, 1.0, big); } // small on the screen: fine lines fade and the outline leads
        c = mix(quiet(c), uHotC * 1.9, vHot * (0.25 + 0.75 * edge)); w *= 1.0 + vHot * edge * 1.1;
        float thin = min(1.0, w); w = max(w, 1.0);
        vC = c * mix(0.25, 1.0, vF) * uDim * thin;
        gl_Position = ribbon((viewMatrix * vec4(wa, 1.0)).xyz, (viewMatrix * vec4(wb, 1.0)).xyz, aP.y, aP.x, w);
      }`,
    fragmentShader: `varying vec3 vC; ${DITHER} void main(){ dissolve(); gl_FragColor = vec4(vC, 1.0); }`,
    side: THREE.DoubleSide,
  });
}
// cars out on the road: small on the screen and full of lines, so theirs are finer and take less light
// scene = the road, signs and hoops. half = scenery that is also a signpost (the mouths of highways and lanes). calm = rocks and traffic.
const Q = (a, b) => ({ value: new THREE.Vector2(a, b) }), HALF = Q(0.4, 0.66), CALM = Q(0.5, 0.86), CAGE = Q(0.5, 0.38);
export const MAT = { sceneFill: fillMat({ quiet: U.uQuiet }), sceneLine: lineMat({ quiet: U.uQuiet, inner: 0.3, edge: 0.95, w: 0.85 }), halfFill: fillMat({ quiet: HALF }), halfLine: lineMat({ quiet: HALF, inner: 0.4 }), cageFill: fillMat({ quiet: CAGE }), cageLine: lineMat({ quiet: CAGE, inner: 0.3, edge: 1 }), calmFill: fillMat({ quiet: CALM }), calmLine: lineMat({ quiet: CALM, inner: 0.4 }), carFill: fillMat({ lit: 0.3, rim: 1.2, neon: 0.6 }), carLine: lineMat({ lit: 0.16, inner: 0.78, edge: 1.5, w: 1.0, near: 15, fine: 6.5 }), fill: fillMat(), line: lineMat(), farFill: fillMat({ far: true, amb: 0.3, dim: U.uFarDim, lit: 0 }), farLine: lineMat({ far: true, near: 2600, dim: U.uFarDim }), newFill: fillMat, newLine: lineMat };

// ------------------------------------------------------------------ the shape builder
// Facets go in with a line colour; the fill is worked out from it (dimmer and a
// little greyer). Corners are shared, so every edge finds the two facets it joins.
// k is how strongly a facet is painted: 0.05 dark metal, 0.2 plain, 0.5 bright, 0.7 and up = a light.
const _c = new THREE.Color();
export function dimmed(c, k) { _c.set(c); const g = _c.r * 0.3 + _c.g * 0.59 + _c.b * 0.11, q = k >= 0.7 ? k : Math.sqrt(k) * 0.9, f = v => clamp(lerp(v, g, -0.22), 0, 1.2) * q; return [f(_c.r), f(_c.g), f(_c.b)]; }
const _n = V(), _a = V(), _b = V();
function newell(p, out) { out.set(0, 0, 0); for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; out.x += (a.y - b.y) * (a.z + b.z); out.y += (a.z - b.z) * (a.x + b.x); out.z += (a.x - b.x) * (a.y + b.y); } return out.normalize(); }
// corners packed small (directions and colours in a byte each), and let go of once the graphics chip has them: an iPad reloads a page that holds too much
const drop = function () { this.array = null; };
function put(g, name, a, n, how) {
  let at; if (!how) at = new THREE.BufferAttribute(new Float32Array(a), n);
  else { const c = a.length / n, b = how === 'c' ? new Uint8Array(c * 4) : new Int8Array(c * 4); for (let i = 0; i < c; i++) for (let k = 0; k < n; k++) { const v = a[i * n + k]; b[i * 4 + k] = how === 'c' ? clamp(Math.round(v * 255), 0, 255) : how === 'n' ? Math.round(clamp(v, -1, 1) * 127) : Math.round(v); } at = new THREE.BufferAttribute(b, 4, how !== 'p'); }
  at.onUpload(drop); g.setAttribute(name, at);
}
export class Poly {
  constructor() { this.faces = []; this.wires = []; this.M = null; this.fillK = 0.2; this.w = 1; this.gloss = 0.12; }
  // every following shape goes through this matrix until it's changed
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { this.M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz)); return this; }
  home() { this.M = null; return this; }
  // o: k = fill strength, w = line weight, line: false = fill only, keep = draw even flat seams, fill = a paint of its own (line colour stays),
  // sm = smooth: shaded round, folds drawn only as an outline ('facet' keeps the crisp shading), g = how shiny (0-1), e = glows by itself (0-1)
  // cf = a paint picked corner by corner, from where the corner is
  face(pts, c, o = {}) { const cs = o.cf ? pts.map(q => o.cf(q.isVector3 ? q : V(...q))) : null, p = pts.map(q => { const v = q.isVector3 ? q.clone() : V(...q); return this.M ? v.applyMatrix4(this.M) : v; }); this.faces.push({ p, n: newell(p, V()), c, k: o.k ?? this.fillK, w: o.w ?? this.w, line: o.line !== false, cs, keep: !!o.keep, fill: o.fill, sm: o.sm || false, g: o.g ?? this.gloss, e: o.e ?? ((o.k ?? this.fillK) >= 0.7 ? 1 : 0) }); return this; }
  // a facet turned to face away from a point inside the shape
  out(pts, mid, c, o) { const p = pts.map(q => (q.isVector3 ? q : V(...q))); newell(p, _n); _a.set(0, 0, 0); p.forEach(q => _a.add(q)); _a.multiplyScalar(1 / p.length).sub(mid); if (_n.dot(_a) < 0) p.reverse(); return this.face(p, c, o); }
  // a facet turned to face a point (the inside of a tunnel)
  into(pts, mid, c, o) { const p = pts.map(q => (q.isVector3 ? q : V(...q))); newell(p, _n); _a.set(0, 0, 0); p.forEach(q => _a.add(q)); _a.multiplyScalar(1 / p.length).sub(mid); if (_n.dot(_a) > 0) p.reverse(); return this.face(p, c, o); }
  wire(a, b, c, w = 1) { const A = a.isVector3 ? a.clone() : V(...a), B = b.isVector3 ? b.clone() : V(...b); if (this.M) { A.applyMatrix4(this.M); B.applyMatrix4(this.M); } this.wires.push({ a: A, b: B, c, w }); return this; }
  path(pts, c, w = 1, closed) { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) this.wire(pts[i], pts[(i + 1) % pts.length], c, w); return this; }
  // rings of corners joined into a skin (each ring the same number of corners)
  loft(rings, c, o = {}) {
    const R = rings.map(r => r.map(q => (q.isVector3 ? q : V(...q)))), cen = r => { const m = V(); r.forEach(q => m.add(q)); return m.multiplyScalar(1 / r.length); };
    for (let i = 0; i < R.length - 1; i++) {
      const A = R[i], B = R[i + 1], mid = cen(A).add(cen(B)).multiplyScalar(0.5);
      for (let j = 0; j < A.length; j++) { const k = (j + 1) % A.length, oo = o.per ? { ...o, ...o.per(i, j) } : o; const q = [A[j], A[k], B[k], B[j]].filter((p, n, arr) => arr.findIndex(z => z.distanceToSquared(p) < 1e-8) === n); if (q.length > 2) this.out(q, mid, oo.c || c, oo); }
    }
    const all = cen(R.map(cen));
    if (!o.open0) this.out(R[0], all, c, o); if (!o.open1) this.out(R[R.length - 1], all, c, o);
    return this;
  }
  box(w, h, d, c, o = {}) { const t = o.taper ?? 1, x = w / 2, y = h / 2, z = d / 2; return this.loft([[[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z]], [[-x * t, -y * t, z], [x * t, -y * t, z], [x * t, y * t, z], [-x * t, y * t, z]]], c, o); }
  // a round thing along y (r0 at the bottom, r1 at the top)
  cyl(r0, r1, h, n, c, o = {}) { const ring = (r, y) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return V(Math.cos(a) * Math.max(r, 1e-5), y, Math.sin(a) * Math.max(r, 1e-5)); }); return this.loft([ring(r0, -h / 2), ring(r1, h / 2)], c, o); }
  // a turned shape along z: [[z, radius], ...]
  lathe(prof, n, c, o = {}) { return this.loft(prof.map(([z, r, ry]) => Array.from({ length: n }, (_, i) => { const a = (i + (o.turn || 0)) / n * Math.PI * 2; return V(Math.cos(a) * Math.max(r, 1e-4), Math.sin(a) * Math.max(ry ?? r, 1e-4), z); })), c, o); }
  ball(r, detail, c, o = {}) { const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const t = [0, 1, 2].map(k => { const v = V(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); if (o.bump) v.multiplyScalar(o.bump(v)); if (o.flat) v.y *= o.flat; return v; }); this.out(t, V(), c, o); } return this; }
  add(other, m) { other.faces.forEach(f => { const p = f.p.map(q => q.clone().applyMatrix4(m)); this.faces.push({ ...f, p, n: newell(p, V()) }); }); other.wires.forEach(w => this.wires.push({ ...w, a: w.a.clone().applyMatrix4(m), b: w.b.clone().applyMatrix4(m) })); return this; }
  build(o = {}) {
    const pos = [], nor = [], col = [], mat = [], soft = new Map(), E = new Map(), key = p => `${Math.round(p.x * 500)},${Math.round(p.y * 500)},${Math.round(p.z * 500)}`;
    for (const f of this.faces) if (f.sm) { f.ks = f.p.map(key); for (const k of f.ks) { const a = soft.get(k); if (a) a.push(f.n); else soft.set(k, [f.n]); } }
    const nAt = (f, i) => { if (f.sm !== true) return f.n; const n = V(); for (const m of soft.get(f.ks[i])) if (m.dot(f.n) > 0.6) n.add(m); return n.normalize(); };
    for (const f of this.faces) {
      const N = f.p.map((_, i) => nAt(f, i));
      const k0 = f.fill ? dimmed(f.fill, 1) : dimmed(f.c, f.k), ks = f.cs && f.cs.map(c => dimmed(c, f.k));
      for (let i = 1; i < f.p.length - 1; i++) for (const j of [0, i, i + 1]) { const q = f.p[j], n = N[j], k = ks ? ks[j] : k0; pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); col.push(k[0], k[1], k[2]); mat.push(f.g, f.e); }
      if (!f.line || f.w < 0.4) continue; // lines too fine to see aren't worth drawing
      for (let i = 0; i < f.p.length; i++) { const a = f.p[i], b = f.p[(i + 1) % f.p.length], ka = key(a), kb = key(b); if (ka === kb) continue; const id = ka < kb ? ka + '|' + kb : kb + '|' + ka; const e = E.get(id); if (e) { if (!e.f2) e.f2 = f; } else E.set(id, { a, b, f1: f, f2: null }); }
    }
    const fg = new THREE.BufferGeometry();
    put(fg, 'position', pos, 3); put(fg, 'normal', nor, 3, 'n'); put(fg, 'color', col, 3, 'c'); put(fg, 'aM', mat, 2, 'c');
    const L = { a: [], b: [], n1: [], n2: [], p: [], c: [], i: [] };
    const seg = (a, b, n1, n2, c, wire, w) => {
      _c.set(c); const base = L.a.length / 3;
      for (const [end, side] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { L.a.push(a.x, a.y, a.z); L.b.push(b.x, b.y, b.z); L.n1.push(n1.x, n1.y, n1.z); L.n2.push(n2.x, n2.y, n2.z); L.p.push(side, end, wire, Math.min(3.9, w) * 32); L.c.push(_c.r, _c.g, _c.b); }
      L.i.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    };
    const flat = o.crease ?? 0.995;
    for (const e of E.values()) {
      if (e.f2) { const q = e.f1.n.dot(e.f2.n), sm = e.f1.sm && e.f2.sm; if (!(e.f1.keep || e.f2.keep) && (q > 0.9999 || (!sm && q > flat))) continue; seg(e.a, e.b, e.f1.n, e.f2.n, e.f1.c, sm && q > 0.78 && !(e.f1.keep || e.f2.keep) ? 2 : 0, Math.max(e.f1.w, e.f2.w)); }
      else { _b.copy(e.f1.n).negate(); seg(e.a, e.b, e.f1.n, _b, e.f1.c, 0, e.f1.w); }
    }
    for (const w of this.wires) seg(w.a, w.b, V(0, 1, 0), V(0, 1, 0), w.c, 1, w.w);
    const lg = new THREE.BufferGeometry();
    put(lg, 'position', L.a, 3); put(lg, 'aB', L.b, 3); put(lg, 'aN1', L.n1, 3, 'n'); put(lg, 'aN2', L.n2, 3, 'n'); put(lg, 'aP', L.p, 4, 'p'); put(lg, 'color', L.c, 3, 'c'); lg.setIndex(L.i); lg.index.onUpload(drop); fg.computeBoundingSphere(); lg.computeBoundingSphere();
    return { fill: fg, line: lg };
  }
  // a thing in the world: its facets and its lines
  mesh(o = {}) {
    const g = this.build(o), grp = new THREE.Group();
    if (g.fill.attributes.position.count) { const m = new THREE.Mesh(g.fill, o.fillMat || MAT.fill); grp.add(m); grp.fill = m; }
    if (g.line.attributes.position.count) { const m = new THREE.Mesh(g.line, o.lineMat || MAT.line); m.renderOrder = 1; grp.add(m); grp.line = m; }
    return grp;
  }
}
export const keep = o => { o.traverse(c => { if (c.geometry) c.geometry.userData.keep = true; }); return o; }; // used again next race
export function dispose(o) { o.traverse(c => { if (c.geometry && !c.geometry.userData.keep) c.geometry.dispose(); if (c.isInstancedMesh) c.dispose(); }); o.removeFromParent(); }

// many copies of one shape, packed afresh each frame
export class Flock {
  constructor(scene, poly, max, o = {}) {
    const g = poly.fill ? poly : poly.build(o); this.max = max; this.n = 0; this.parts = [];
    this.mat = new THREE.InstancedBufferAttribute(new Float32Array(max * 16), 16); this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mat.setUsage(THREE.DynamicDrawUsage); this.col.setUsage(THREE.DynamicDrawUsage);
    [[g.fill, o.fillMat || MAT.fill, 0], [g.line, o.lineMat || MAT.line, 1]].forEach(([geo, mt, ro]) => {
      if (!geo.attributes.position.count) return;
      const im = new THREE.InstancedMesh(geo, mt, 1); im.dispose(); im.instanceMatrix = this.mat; im.instanceColor = this.col; im.frustumCulled = false; im.renderOrder = ro; im.count = 0; scene.add(im); this.parts.push(im);
    });
  }
  begin() { this.n = 0; }
  put(m, r = 1, g = 1, b = 1, hot = 0) { if (this.n >= this.max) return; m.toArray(this.mat.array, this.n * 16); this.mat.array[this.n * 16 + 3] = hot; const i = this.n * 3, c = this.col.array; c[i] = r; c[i + 1] = g; c[i + 2] = b; this.n++; }
  end() {
    for (const p of this.parts) { p.count = this.n; p.visible = this.n > 0; }
    if (this.n) { for (const [a, k] of [[this.mat, 16], [this.col, 3]]) { a.clearUpdateRanges && a.clearUpdateRanges(); a.addUpdateRange && a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } }
  }
}

// ------------------------------------------------------------------ loose lines: lasers, sparks, streaks, tails, rings
export class Lines {
  constructor(scene, max, o = {}) {
    const g = new THREE.InstancedBufferGeometry(); this.max = max; this.n = 0;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
    const mk = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.A = mk('iA', 3); this.B = mk('iB', 3); this.C = mk('iC', 4); this.g = g;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uRes: U.uRes, uPx: U.uPx, uFar: o.far ? { value: 1e9 } : U.uFar, uDim: o.far ? U.uFarDim : U.uDim },
      vertexShader: `attribute vec3 iA, iB; attribute vec4 iC; uniform float uFar, uDim; varying vec3 vC; varying float vF; ${RIBBON}
        void main(){ vec3 a = (viewMatrix * vec4(iA, 1.0)).xyz, b = (viewMatrix * vec4(iB, 1.0)).xyz;
          float d = length(position.y < 0.5 ? a : b); vF = 1.0;
          float w = abs(iC.w) * uPx; if (iC.w < 0.0) w = clamp(-iC.w * uRes.y / max(d, 0.5), 1.0, 60.0); // minus = a real width in metres
          vC = iC.rgb * uDim * clamp((uFar - d) / (uFar * 0.35), 0.0, 1.0) * min(1.0, w);
          gl_Position = ribbon(a, b, position.y, position.x, max(w, 1.0)); }`,
      fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }',
      blending: o.over ? THREE.NormalBlending : THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: !o.over, side: THREE.DoubleSide, // over: drawn on top of everything, solid (the sights)
    }));
    m.frustumCulled = false; m.renderOrder = o.over ? 9 : 5; scene.add(m); this.mesh = m;
  }
  begin() { this.n = 0; }
  seg(ax, ay, az, bx, by, bz, r, g, b, w) { const n = this.n; if (n >= this.max) return; const A = this.A.array, B = this.B.array, C = this.C.array, i = n * 3, j = n * 4; A[i] = ax; A[i + 1] = ay; A[i + 2] = az; B[i] = bx; B[i + 1] = by; B[i + 2] = bz; C[j] = r; C[j + 1] = g; C[j + 2] = b; C[j + 3] = w; this.n++; }
  vv(a, b, c, k, w) { this.seg(a.x, a.y, a.z, b.x, b.y, b.z, c.r * k, c.g * k, c.b * k, w); }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const [a, k] of [[this.A, 3], [this.B, 3], [this.C, 4]]) { a.clearUpdateRanges && a.clearUpdateRanges(); a.addUpdateRange && a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } }
}

// soft round glows: what marks a thing worth having from far off. They never get smaller than a few pixels.
export class Glows {
  constructor(scene, max) {
    const g = new THREE.InstancedBufferGeometry(); this.max = max; this.n = 0; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
    const mk = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.P = mk('iP', 4); this.C = mk('iC', 3); this.g = g;
    const m = this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uRes: U.uRes, uPx: U.uPx, uFar: U.uFar },
      vertexShader: `attribute vec4 iP; attribute vec3 iC; uniform vec2 uRes; uniform float uPx, uFar; varying vec2 vU; varying vec3 vC;
        void main(){ vec4 p = viewMatrix * vec4(iP.xyz, 1.0); float d = max(0.5, -p.z), px = iP.w * projectionMatrix[1][1] * uRes.y * 0.5 / d, q = clamp(px, 4.0 * uPx, uRes.y * 0.16);
          vU = position.xy; vC = iC * clamp((uFar - d) / (uFar * 0.4), 0.0, 1.0) * clamp((d - 4.0) / 14.0, 0.0, 1.0); gl_Position = projectionMatrix * p; gl_Position.xy += position.xy * q / (uRes * 0.5) * gl_Position.w; }`,
      fragmentShader: 'varying vec2 vU; varying vec3 vC; void main(){ float r = length(vU), k = max(0.0, 1.0 - r); gl_FragColor = vec4(vC * (k * k * 0.75 + 0.5 * smoothstep(0.3, 0.0, r)), 1.0); }',
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
  }
  begin() { this.n = 0; }
  put(p, r, c, k = 1) { const n = this.n; if (n >= this.max) return; const P = this.P.array, C = this.C.array; P[n * 4] = p.x; P[n * 4 + 1] = p.y; P[n * 4 + 2] = p.z; P[n * 4 + 3] = r; C[n * 3] = c.r * k; C[n * 3 + 1] = c.g * k; C[n * 3 + 2] = c.b * k; this.n++; }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const [a, k] of [[this.P, 4], [this.C, 3]]) { a.clearUpdateRanges && a.clearUpdateRanges(); a.addUpdateRange && a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } }
}

// the few lights that matter most this frame
export class Lights {
  constructor() { this.list = []; }
  begin() { this.list.length = 0; }
  add(x, y, z, radius, c, k) { this.list.push({ x, y, z, radius, r: c.r * k, g: c.g * k, b: c.b * k, score: 0 }); }
  end(cam) {
    const p = cam.position; for (const l of this.list) { const d = Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z); l.score = (l.r + l.g + l.b) * l.radius / (20 + d); }
    this.list.sort((a, b) => b.score - a.score);
    for (let i = 0; i < NL; i++) { const l = this.list[i], a = U.uL.value[i], c = U.uLC.value[i]; if (l) { a.set(l.x, l.y, l.z, l.radius); c.set(l.r, l.g, l.b); } else c.set(0, 0, 0); }
  }
}

// ------------------------------------------------------------------ the picture
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export class Gfx {
  constructor(host) {
    this.touch = isTouch(); this.small = Math.min(screen.width, screen.height) < 600;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, alpha: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.setClearColor(0x000000, 1);
    host.appendChild(r.domElement); this.canvas = r.domElement;
    this.layers = []; // [{ scene, camera }], drawn back to front, each with fresh depth
    this.lines = this.small ? 520 : 680; // how many rows the little picture has on its short side
    this.q = 1; this.times = []; this.lastAdapt = 0;
    this.kick = 0; this.streak = 0; this.flash = 0; this.flashC = new THREE.Color('#fff'); this.fade = 1;
    const T = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    this.rt = T({ depthBuffer: true, samples: 4 }); this.mips = Array.from({ length: 5 }, () => T());
    const g = new THREE.PlaneGeometry(2, 2); this.qs = new THREE.Scene(); this.qc = new THREE.Camera(); this.qm = new THREE.Mesh(g); this.qm.frustumCulled = false; this.qs.add(this.qm);
    const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.down = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 g(vec2 o){ vec3 c = texture2D(t, vUv + o * px).rgb; if (!(c.r < 1e4 && c.g < 1e4 && c.b < 1e4)) c = vec3(0.0); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.7, 1.25, l); c = min(c, vec3(3.0)); } return c; }
      void main(){ vec3 c = g(vec2(0.0)) * 0.25 + (g(vec2(-1.0,-1.0)) + g(vec2(1.0,-1.0)) + g(vec2(-1.0,1.0)) + g(vec2(1.0,1.0))) * 0.125 + (g(vec2(-2.0,0.0)) + g(vec2(2.0,0.0)) + g(vec2(0.0,-2.0)) + g(vec2(0.0,2.0))) * 0.0625; gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float w = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); c += texture2D(t, vUv + vec2(float(x), float(y)) * px).rgb * w; } gl_FragColor = vec4(c / 16.0 * k, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.final = M(`varying vec2 vUv; uniform sampler2D t, b; uniform vec2 sz, out_; uniform float glow, kick, streak, flash, fade, time; uniform vec3 flashC;
      vec2 crisp(vec2 uv){ vec2 p = uv * sz, k = max(out_ / sz, vec2(1.0)); vec2 f = fract(p), i = floor(p); f = clamp((f - 0.5) * k, -0.5, 0.5) + 0.5; return (i + 0.5 + (f - 0.5)) / sz; }
      void main(){
        vec2 uv = vUv, d = uv - 0.5; float r2 = dot(d, d);
        vec2 sh = d * (kick * 0.010);
        vec3 c = vec3(texture2D(t, crisp(uv + sh)).r, texture2D(t, crisp(uv)).g, texture2D(t, crisp(uv - sh)).b);
        vec3 g = texture2D(b, uv).rgb;
        if (streak > 0.01) { for (int i = 1; i <= 5; i++) g += texture2D(b, 0.5 + d * (1.0 - float(i) * 0.035 * streak)).rgb * (1.0 - float(i) * 0.15); g /= 1.0 + 1.9 * min(1.0, streak * 3.0); g *= 1.0 + streak * 0.5; }
        c = c + g * glow;
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
        float l = max(c.r, max(c.g, c.b)); if (l > 1.0) c = mix(c / l, vec3(1.0), min(0.75, (l - 1.0) * 0.35)); // the hottest light goes white
        // the faintest hint of a tube: rows of the little picture, and darker corners
        vec2 cell = fract(uv * sz); c *= 1.0 - 0.07 * smoothstep(0.35, 0.5, abs(cell.y - 0.5));
        c *= 1.0 - r2 * 0.55;
        c = mix(c, flashC, flash) * fade;
        gl_FragColor = vec4(c, 1.0);
      }`, { t: { value: null }, b: { value: null }, sz: { value: new THREE.Vector2() }, out_: { value: new THREE.Vector2() }, glow: { value: 0.62 }, kick: { value: 0 }, streak: { value: 0 }, flash: { value: 0 }, fade: { value: 1 }, time: { value: 0 }, flashC: { value: this.flashC } });
    this.resize(); addEventListener('resize', () => this.resize());
    this.lost = false;
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    this.canvas.addEventListener('webglcontextrestored', () => location.reload());
  }
  resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), pr = Math.min(devicePixelRatio || 1, 2);
    this.w = w; this.h = h; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false);
    const short = Math.min(w, h), k = Math.min(pr, this.lines * this.q / short), rw = Math.round(w * k), rh = Math.round(h * k);
    this.rw = rw; this.rh = rh; this.rt.setSize(rw, rh);
    let a = rw, b = rh; this.mips.forEach(m => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); });
    U.uRes.value.set(rw, rh); U.uPx.value = clamp(Math.min(rw, rh) / 560, 0.8, 1.3);
    this.final.uniforms.sz.value.set(rw, rh); this.final.uniforms.out_.value.set(w * pr, h * pr);
    this.onResize && this.onResize(w, h);
  }
  pass(mat, target) { this.qm.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.qs, this.qc); }
  render(dt) {
    if (this.lost) return;
    this.adapt(dt);
    const r = this.renderer; r.setRenderTarget(this.rt); r.clear(true, true, false);
    this.layers.forEach((l, i) => { if (!l.scene) return; if (i) r.clearDepth(); const asp = this.w / this.h; if (Math.abs(l.camera.aspect - asp) > 1e-4) { l.camera.aspect = asp; l.camera.updateProjectionMatrix(); } r.render(l.scene, l.camera); });
    let src = this.rt; const D = this.down.uniforms, N = this.mips.length;
    this.mips.forEach((m, i) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i === 0 ? 1 : 0; this.pass(this.down, m); src = m; });
    const P = this.up.uniforms; for (let i = N - 1; i > 0; i--) { const s = this.mips[i]; P.t.value = s.texture; P.px.value.set(1 / s.width, 1 / s.height); P.k.value = 0.8; this.pass(this.up, this.mips[i - 1]); }
    const F = this.final.uniforms; F.t.value = this.rt.texture; F.b.value = this.mips[0].texture; F.kick.value = this.kick; F.streak.value = this.streak; F.flash.value = clamp(this.flash, 0, 1); F.fade.value = this.fade;
    this.pass(this.final, null);
    this.kick *= Math.exp(-6 * dt); this.flash *= Math.exp(-5 * dt); if (this.flash < 0.005) this.flash = 0;
  }
  // a slower iPad gets a slightly smaller picture, a step at a time
  adapt(dt) {
    this.times.push(dt); if (this.times.length < 100) return;
    const avg = this.times.reduce((a, b) => a + b, 0) / this.times.length; this.times.length = 0;
    if (this.noAdapt) return;
    const was = this.tried; this.tried = null;
    if (was && avg > was.avg * 0.92) { this.q = was.q; this.floor = was.q; this.resize(); }
    else if (avg > 0.0225 && this.q > (this.floor || 0.62)) { this.tried = { q: this.q, avg }; this.q = Math.max(0.62, this.q - 0.12); this.resize(); }
  }
}
// three's per-camera matrices for things we project onto the screen ourselves
export function project(v, cam, w, h, out) { _a.copy(v).project(cam); out.x = (_a.x * 0.5 + 0.5) * w; out.y = (0.5 - _a.y * 0.5) * h; out.on = _a.z < 1; return out; }
