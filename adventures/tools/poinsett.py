"""Builds the Poinsett maps and GPX files.
Run from the repo root:  python3 adventures/tools/poinsett.py /some/cache/folder
The words (clues, knots, times) live in adventures/trips/poinsett.js.
"""
import json, os, sys
import numpy as np
from PIL import Image
from shapely.geometry import box
from trailmap import Trails, fetch, gpx, CREDIT

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = sys.argv[1]
fetch((-80.565, 33.785, -80.52, 33.83), CACHE)
T = Trails(CACHE)
LOT = '1b889713'          # where the path to the dam leaves the car park
PAL, COQ, KNOT, HI = ['Palmetto Trail High'], ['Coquina'], ['Knot'], ['Hi Knot']

# Counterclockwise, the usual way round for bikes.
main = [(LOT, 'a51d7124', PAL), ('a51d7124', 'c441fe64', COQ), ('c441fe64', 'd0390ac7', KNOT), ('d0390ac7', '73eb43c6', COQ),
        ('73eb43c6', '2b570186', KNOT), ('2b570186', '4dfb3964', HI), ('4dfb3964', '7cd6d2c7', KNOT), ('7cd6d2c7', 'fcc005ee', HI),
        ('fcc005ee', '748c8c90', KNOT), ('748c8c90', '2b12fc9d', HI), ('2b12fc9d', '754b06a8', KNOT)]
home = [('328c28db', 'a51d7124', COQ), ('a51d7124', LOT, PAL)]
splice = ['Splice', 'Laurel', '(path)', '(footway)']
loops = {
    'main': T.loop(main + [('754b06a8', '862508b4', KNOT), ('862508b4', '8e1d3fe0', ['Laurel']), ('8e1d3fe0', '10645af5', splice),
                           ('10645af5', LOT, ['(service)', 'Poinsett Park'])]),
    'short': T.loop(main + [('754b06a8', '7a65bc71', ['Bowline']), ('7a65bc71', '328c28db', ['Laurel'])] + home),
    'lake': T.loop([(LOT, 'a51d7124', PAL), ('a51d7124', 'd3480dfb', COQ), ('d3480dfb', '328c28db', COQ)] + home, bike=False),
    'laurel': T.loop([(LOT, '10645af5', ['(service)', 'Poinsett Park']), ('10645af5', '8e1d3fe0', splice), ('8e1d3fe0', '328c28db', ['Laurel'])] + home),
    'scout': T.loop([(LOT, '88271305', ['Poinsett Park', 'Palmetto Trail Wateree']), ('88271305', 'c32f4e64', ['Scout']),
                     ('c32f4e64', '58a2ad6a', ['Scout']), ('58a2ad6a', '88271305', ['Scout']),
                     ('88271305', LOT, ['Palmetto Trail Wateree', 'Poinsett Park'])]),
}
STOPS = [(1, 'Overhand knot', 'The dam. Find a fossil shell in the coquina stone.'),
         (4, 'Square knot', 'Top of the first climb. Water and a breather.'),
         (8, 'Figure eight', 'A steep dip comes just before this post. The Palmetto Trail joins here.'),
         (10, 'Bowline', 'Halfway snack. Tired? Take the Bowline Trail and head home the short way.'),
         (11, 'Two half hitches', 'Quiet corner on the Knot Trail. Longest downhill comes next.'),
         (14, 'Slip knot', 'ROAD CROSSING. Everyone off the bikes, cross together, then tie.'),
         (22, 'Sheet bend', 'Join every rope into one ring. Short steep climb straight after.')]
NAMES = {'main': ('Poinsett: Knot Splice quest loop', 'Counterclockwise from the car park.'),
         'short': ('Poinsett: short way home', 'The quest loop, cut short at post 10 by the Bowline Trail.'),
         'lake': ('Poinsett: lake lap (walk)', 'ON FOOT ONLY. Part of the Coquina Trail is mapped as no bikes.'),
         'laurel': ('Poinsett: Splice and Laurel loop', 'Out on Splice, back on Laurel and the lake shore.'),
         'scout': ('Poinsett: Scout loop', 'Up to the campground ridge and back.')}

W, S, E, N = -80.5520, 33.7912, -80.5305, 33.8170
xy = lambda p: [round((p[0] - W) * T.k[0], 1), round((N - p[1]) * T.k[1], 1)]
geo = {'w': round((E - W) * T.k[0]), 'h': round((N - S) * T.k[1]), 'credit': CREDIT, 'posts': {}, 'loops': {}, 'trails': [], 'roads': [], 'water': [], 'streams': []}
for n, p in T.posts.items(): geo['posts'][n] = xy(p)
for k, r in loops.items():
    r['on'] = [(n, T.where(r, p)[1]) for n, p in T.posts.items() if T.where(r, p)[0] < 15]
    # a point every 16 m or so for the page
    keep = np.unique(np.r_[np.arange(0, len(r['s']), 2), len(r['s']) - 1])
    geo['loops'][k] = {'miles': round(r['miles'], 2), 'climb': round(r['climb']), 'low': round(min(r['h'])), 'high': round(max(r['h'])),
                       'posts': {n: round(m, 2) for n, m in sorted(r['on'], key=lambda q: q[1])},
                       'pts': [xy(r['pts'][i]) + [round(float(r['h'][i])), round(float(r['s'][i] / 1609.34), 3)] for i in keep]}
    lot = r['pts'][0]
    ways = [dict(p=lot, name='Start and finish', desc='Car park, office and restrooms.', sym='Parking Area')]
    if k in ('main', 'short'):
        for n, knot, d in STOPS:
            if n in dict(r['on']):
                if k == 'short' and n == 10: d = 'Halfway snack. Turn onto the Bowline Trail here.'
                ways.append(dict(p=T.posts[n], name=f'Post {n}: {knot}', desc=d, sym='Danger Area' if n == 14 else 'Flag, Blue'))
    gpx(f"{HERE}/gpx/poinsett-{ {'main': 'knot-splice-quest', 'short': 'short-way-home', 'lake': 'lake-lap-walk', 'laurel': 'splice-laurel', 'scout': 'scout'}[k] }.gpx", *NAMES[k], r, ways)

view = box(W, S, E, N)
def lines(g): return [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'LineString' and not q.is_empty]
from shapely.geometry import LineString
for e in T.edges:
    for l in lines(LineString(e['c']).intersection(view)):
        c = [xy(p) for p in l.simplify(0.00002).coords]
        if e['cls'] in ('path', 'footway'): geo['trails'].append({'c': c, 'x': int(e['no_bikes'])})
        elif e['cls'] != 'track': geo['roads'].append(c)
for x, g in T.water:
    g = g.intersection(view)
    if g.is_empty: continue
    if g.geom_type in ('Polygon', 'MultiPolygon'):
        for q in getattr(g, 'geoms', [g]): geo['water'].append([xy(p) for p in q.simplify(0.00001).exterior.coords])
    else: geo['streams'] += [[xy(p) for p in l.simplify(0.00002).coords] for l in lines(g)]
os.makedirs(f'{HERE}/trips', exist_ok=True)
open(f'{HERE}/trips/poinsett.map.js', 'w').write('// Made by adventures/tools/poinsett.py. Do not edit by hand.\nRIDES.map.poinsett = ' + json.dumps(geo, separators=(',', ':')) + ';\n')

# Relief picture: flat 10 ft steps of green with soft shade from the north-west.
cols, rws = 1000, round(1000 * geo['h'] / geo['w'])
gx = (np.linspace(W, E, cols) - T.t[2]) / T.t[0] - .5; gy = (np.linspace(N, S, rws) - T.t[5]) / T.t[4] - .5
sm = Image.fromarray(T.dem.astype('f4')).resize((T.dem.shape[1] * 8, T.dem.shape[0] * 8), Image.BICUBIC)
big = np.asarray(sm)[(np.clip((gy + .5) * 8, 0, None)).astype(int)[:, None], ((gx + .5) * 8).astype(int)[None, :]] * 3.28084
f = np.clip((np.floor(big / 10) * 10 - 90) / 130, 0, 1)
stops = np.array([[23, 74, 70], [38, 104, 84], [84, 143, 98], [143, 181, 118], [196, 212, 150]], float)
i = np.clip((f * 4).astype(int), 0, 3); w = (f * 4 - i)[..., None]
rgb = stops[i] * (1 - w) + stops[i + 1] * w
dy, dx = np.gradient(big, 2 * 3.28); shade = np.clip(1 + (dx * .9 + dy * .9) * 1.1, .74, 1.2)
Image.fromarray(np.clip(rgb * shade[..., None], 0, 255).astype('u1')).save(f'{HERE}/img/poinsett-relief.jpg', quality=82, optimize=True)
for k, r in geo['loops'].items(): print(k, r['miles'], 'mi', r['climb'], 'ft', r['low'], r['high'], r['posts'])
