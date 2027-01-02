// Space Race: what's remembered between visits. The key and the shape must stay
// readable by later versions: add fields, never rename them.
import { stock, fresh, PART_KEYS, SPECS } from './cars.js';
import { GLOWS } from './names.js';
import { clamp, rnd } from './util.js';
const KEY = 'spacerace.save.v1', GL = { minnow: 'mint', dart: 'ember', moose: 'ice' };
const blank = () => ({ v: 1, bank: 0, car: 'dart', cars: Object.fromEntries(Object.keys(SPECS).map(k => [k, { lv: stock(), wear: fresh(), glow: GL[k] }])), best: {}, letters: 0, races: 0, wins: 0, opts: { sound: true, music: true, view: 0, diff: 1, rumble: true, invert: false, night: false }, seen: {} });
const n = (v, a, b, d) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d);
function tidy(o) {
  const s = blank(); if (!o || typeof o !== 'object') return s; s.bank = Math.round(n(o.bank, 0, 1e9, 0)); if (SPECS[o.car]) s.car = o.car; s.letters = n(o.letters, 0, 63, 0) | 0; s.races = n(o.races, 0, 1e9, 0); s.wins = n(o.wins, 0, 1e9, 0);
  for (const k in s.cars) { const q = o.cars && o.cars[k]; if (!q) continue; for (const p of PART_KEYS) s.cars[k].lv[p] = Math.round(n(q.lv && q.lv[p], 0, 3, 0)); for (const w in s.cars[k].wear) s.cars[k].wear[w] = n(q.wear && q.wear[w], 0, 1, 0); if (GLOWS[q.glow]) s.cars[k].glow = q.glow; }
  if (o.best && typeof o.best === 'object') s.best = { ...o.best }; if (o.seen && typeof o.seen === 'object') s.seen = { ...o.seen }; if (o.opts) { const q = o.opts; for (const k of ['sound', 'music', 'rumble', 'invert', 'night']) if (typeof q[k] === 'boolean') s.opts[k] = q[k]; s.opts.view = n(q.view, 0, 2, 0) | 0; s.opts.diff = n(q.diff, 0, 2, 1) | 0; }
  return { ...o, ...s }; // anything a newer version added is kept
}
export let save = blank();
export function load() { let o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} save = tidy(o); return save; }
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }
export const mine = () => save.cars[save.car];
// a race leaves its mark: every trip wears something, and hard knocks wear more
export function wearOut(car, add) { const w = save.cars[car].wear; for (const k in w) w[k] = clamp(w[k] + Math.min(0.45, add[k] || 0) + rnd(0.04, 0.2), 0, 1); if (!Object.values(w).some(v => v >= 0.5)) { const ks = Object.keys(w).sort((a, b) => w[b] - w[a]); w[ks[0]] = rnd(0.55, 0.8); } }
export const needs = car => Object.keys(save.cars[car].wear).filter(k => save.cars[car].wear[k] >= 0.5);
