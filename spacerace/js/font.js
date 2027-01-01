// Space Race: a lettering made of strokes, like the writing on an old vector
// arcade screen. Used for the name on the title, the signs beside the highway
// and the words that pop up. Each letter sits on a grid 4 wide and 6 tall.
const G = {
  A: '00 04 26 44 40|02 42', B: '00 06 36 45 44 33 03|33 42 41 30 00', C: '46 06 00 40', D: '00 06 26 44 42 20 00', E: '46 06 00 40|03 33', F: '46 06 00|03 33',
  G: '45 46 06 00 40 43 23', H: '00 06|40 46|03 43', I: '00 40|06 46|20 26', J: '01 20 40 46', K: '00 06|46 03 40', L: '06 00 40', M: '00 06 24 46 40', N: '00 06 40 46',
  O: '00 06 46 40 00', P: '00 06 46 43 03', Q: '00 06 46 42 20 00|22 40', R: '00 06 46 43 03|13 40', S: '46 06 03 43 40 00', T: '06 46|20 26', U: '06 00 40 46', V: '06 20 46', W: '06 00 22 40 46', X: '00 46|06 40', Y: '06 24 46|24 20', Z: '06 46 00 40',
  0: '00 06 46 40 00|00 46', 1: '15 26 20|10 30', 2: '06 46 43 03 00 40', 3: '06 46 40 00|13 43', 4: '06 03 43|46 40', 5: '46 06 03 43 40 00', 6: '46 06 00 40 43 03', 7: '06 46 40', 8: '00 06 46 40 00|03 43', 9: '40 46 06 03 43',
  '.': '10 20', ',': '20 11', '!': '26 22|21 20', '?': '05 06 46 43 23 22|21 20', '-': '13 33', '+': '13 33|22 24', ':': '24 25|21 22', '/': '00 46', "'": '26 24', '<': '45 03 41', '>': '05 43 01', '^': '03 26 43', '*': '11 35|31 15|03 43', '&': '40 05 16 25 01 10 42', ' ': '',
};
const P = {}; for (const k in G) P[k] = G[k] ? G[k].split('|').map(s => s.split(' ').map(q => [+q[0], +q[1]])) : [];
export const ADV = 5.6;
export const textWidth = s => s.length * ADV - 1.6;
// strokes as [[x0, y0, x1, y1], ...], centred on 0, `h` tall
export function strokes(str, h = 6) {
  const k = h / 6, w = textWidth(str), out = [];
  [...String(str).toUpperCase()].forEach((ch, i) => { const ox = i * ADV - w / 2; (P[ch] || P['?']).forEach(l => { for (let j = 0; j < l.length - 1; j++) out.push([(l[j][0] + ox) * k, (l[j][1] - 3) * k, (l[j + 1][0] + ox) * k, (l[j + 1][1] - 3) * k]); }); });
  return out;
}
// writes on a shape: at point c, x to the reader's right, y up
export function writeOn(poly, str, c, x, y, h, col, w = 1) { for (const [a, b, d, e] of strokes(str, h)) poly.wire([c.x + x.x * a + y.x * b, c.y + x.y * a + y.y * b, c.z + x.z * a + y.z * b], [c.x + x.x * d + y.x * e, c.y + x.y * d + y.y * e, c.z + x.z * d + y.z * e], col, w); return poly; }
// the same letters as a picture for the page
export function textSVG(str, o = {}) {
  str = String(str);
  const sl = o.slant ?? 0, W = textWidth(str), pad = 1.2, sk = (x, y) => [x + y * sl, 6 - y];
  let d = ''; [...String(str).toUpperCase()].forEach((ch, i) => { const ox = i * ADV; (P[ch] || P['?']).forEach(l => { l.forEach((q, j) => { const [x, y] = sk(q[0] + ox, q[1]); d += (j ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2); }); }); });
  return `<svg class="vt ${o.cls || ''}" viewBox="${-pad} ${-pad} ${(W + pad * 2 + 6 * sl).toFixed(2)} ${6 + pad * 2}" role="img" aria-label="${str}"><path d="${d}" fill="none" stroke="currentColor" stroke-width="${o.w ?? 0.5}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
