// Christmas Dash: the Hall of Fame. Best scores and times kept on this device,
// ten per board, each with the name of whoever flew. The names people have
// used before come back as buttons, so nobody types twice.
//
// Stored under its own key, christmasdash.scores.v1, apart from the sleighs:
//   { v: 1, boards: { <board>: [ { n: name, s: score, d: day, x: extra } ] }, names: [ ... ] }
// A board that counts time keeps the smallest numbers (lower is better).
import { NAMES } from './names.js';
const KEY = 'christmasdash.scores.v1';
const KEEP = 10;

// every board, in the order the Hall of Fame shows them
export const BOARDS = {
  'quick-0': { name: 'Quick Dash · Candy Cane Corner', unit: 'pts' },
  'quick-1': { name: 'Quick Dash · Sugar Plum Village', unit: 'pts' },
  'quick-2': { name: 'Quick Dash · Gingerbread City', unit: 'pts' },
  'drop': { name: 'Present Drop', unit: 'pts' },
  'race-pole': { name: 'Race · Mrs. Claus\'s Loop', unit: 'time' },
  'race-coast': { name: 'Race · The Yule Goat', unit: 'time' },
  'race-mountain': { name: 'Race · The Frost Troika', unit: 'time' },
  'race-country': { name: 'Race · Befana\'s Rooftops', unit: 'time' },
  'race-krampus': { name: 'Race · Krampus Run', unit: 'time' },
  'wrap': { name: 'Toy Wrap', unit: 'pts' },
  'sled': { name: 'Sled Run', unit: 'pts' },
  'midnight': { name: `${NAMES.midnight} · Mrs. Claus`, unit: 'pts' },
  'together': { name: 'Present Drop together', unit: 'pts' },
};
const lowWins = b => (BOARDS[b] || {}).unit === 'time';

function read() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1 && s.boards) { s.names = Array.isArray(s.names) ? s.names : []; return s; } } catch (e) {}
  return { v: 1, boards: {}, names: [] };
}
function write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }

export function board(b) { return (read().boards[b] || []).slice(); }
export function best(b) { return board(b)[0] || null; }
export function names() { return read().names.slice(0, 8); }
// where a score would land (0 = top), or -1 if it wouldn't make the board
export function rank(b, s) {
  if (!(s > 0)) return -1;
  const L = board(b), low = lowWins(b);
  let i = L.findIndex(e => low ? s < e.s : s > e.s);
  if (i < 0) i = L.length;
  return i < KEEP ? i : -1;
}
// put a score on the board; returns its place (0 = new record) or -1
export function add(b, name, s, x) {
  const st = read(), L = st.boards[b] = st.boards[b] || [], low = lowWins(b);
  name = cleanName(name) || 'Santa';
  const e = { n: name, s: Math.round(s * 100) / 100, d: new Date().toISOString().slice(0, 10) };
  if (x) e.x = x;
  L.push(e); L.sort((a, c) => low ? a.s - c.s : c.s - a.s);
  st.boards[b] = L.slice(0, KEEP);
  st.names = [name, ...st.names.filter(n => n.toLowerCase() !== name.toLowerCase())].slice(0, 8);
  write(st);
  return st.boards[b].indexOf(e);
}
export function cleanName(n) { return String(n || '').replace(/[<>&"']/g, '').replace(/\s+/g, ' ').trim().slice(0, 14); }
export function fmt(b, s) {
  if (lowWins(b)) { const m = Math.floor(s / 60), sec = s - m * 60; return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`; }
  return Math.round(s).toLocaleString('en-US');
}
