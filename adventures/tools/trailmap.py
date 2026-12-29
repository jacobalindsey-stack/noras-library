"""Trail tools shared by every adventure: fetch real trail lines and heights,
join named trails into a loop, and write GPX files.

Trail lines: OpenStreetMap, as packaged by Overture Maps (public S3 bucket).
Heights: USGS 3DEP, about 10 m grid (public S3 bucket).
Needs: pip install pyarrow shapely rasterio numpy pillow
"""
import heapq, math, os
from xml.sax.saxutils import escape
import numpy as np
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq
from shapely import wkb
from shapely.geometry import LineString
from shapely.ops import substring

RELEASE = '2026-12-16.0'
CREDIT = 'Trail lines (c) OpenStreetMap contributors (ODbL), via Overture Maps. Heights: USGS 3DEP.'
MILE, FOOT = 1609.34, 3.28084


def fetch(box, cache):
    """box = west, south, east, north. Saves the raw data in cache (a folder)."""
    os.makedirs(cache, exist_ok=True)
    w, s, e, n = box
    need = {'segment': 'theme=transportation/type=segment', 'infra': 'theme=base/type=infrastructure',
            'water': 'theme=base/type=water'}
    s3 = None
    for name, path in need.items():
        f = f'{cache}/{name}.parquet'
        if os.path.exists(f): continue
        s3 = s3 or fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'))
        b = lambda k: pc.field('bbox', k)
        d = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/{path}', filesystem=s3, format='parquet')
        pq.write_table(d.to_table(filter=(b('xmin') < e) & (b('xmax') > w) & (b('ymin') < n) & (b('ymax') > s)), f)
    f = f'{cache}/dem.npz'
    if not os.path.exists(f):
        import rasterio
        from rasterio.windows import from_bounds
        os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR')
        tile = f'n{math.ceil(n):02d}w{math.ceil(-w):03d}'
        with rasterio.open('/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/'
                           f'current/{tile}/USGS_13_{tile}.tif') as d:
            win = from_bounds(w, s, e, n, d.transform)
            np.savez(f, a=d.read(1, window=win), t=np.array(d.window_transform(win))[:6])


class Trails:
    def __init__(self, cache):
        z = np.load(f'{cache}/dem.npz'); self.dem, self.t = z['a'], z['t']
        lat = self.t[5] + self.t[4] * self.dem.shape[0] / 2
        self.k = (111320 * math.cos(math.radians(lat)), 110900)
        self.edges, self.nodes = [], {}
        for x in pq.read_table(f'{cache}/segment.parquet').to_pylist():
            if x['subtype'] != 'road': continue
            line = LineString([(p[0] * self.k[0], p[1] * self.k[1]) for p in wkb.loads(x['geometry']).coords])
            name = (x['names'] or {}).get('primary') or f"({x['class']})"
            no_bikes = any(r['access_type'] == 'denied' and 'bicycle' in ((r['when'] or {}).get('mode') or [])
                           for r in x['access_restrictions'] or [])
            cs = sorted(x['connectors'], key=lambda c: c['at'])
            for a, b in zip(cs, cs[1:]):
                if b['at'] <= a['at']: continue
                c = [(p[0] / self.k[0], p[1] / self.k[1])
                     for p in substring(line, a['at'], b['at'], normalized=True).coords]
                self.edges.append(dict(a=a['connector_id'], b=b['connector_id'], name=name, cls=x['class'],
                                       no_bikes=no_bikes, c=c, m=self.length(c)))
                self.nodes[a['connector_id']], self.nodes[b['connector_id']] = c[0], c[-1]
        # numbered junction posts
        self.posts = {}
        for x in pq.read_table(f'{cache}/infra.parquet').to_pylist():
            n = (x.get('names') or {}).get('primary') or ''
            if n.isdigit(): self.posts[int(n)] = wkb.loads(x['geometry']).centroid.coords[0]
        self.water = [(x, wkb.loads(x['geometry'])) for x in pq.read_table(f'{cache}/water.parquet').to_pylist()]

    def dist(self, a, b): return math.hypot((a[0] - b[0]) * self.k[0], (a[1] - b[1]) * self.k[1])
    def length(self, c): return sum(self.dist(p, q) for p, q in zip(c, c[1:]))
    def node(self, start): return next(k for k in self.nodes if k.startswith(start))

    def height(self, p):
        """Feet, smoothly between grid points."""
        a, t = self.dem, self.t
        c, r = (p[0] - t[2]) / t[0] - .5, (p[1] - t[5]) / t[4] - .5
        i, j = int(r), int(c); f, g = r - i, c - j
        return FOOT * float(a[i, j] * (1 - f) * (1 - g) + a[i + 1, j] * f * (1 - g)
                            + a[i, j + 1] * (1 - f) * g + a[i + 1, j + 1] * f * g)

    def path(self, frm, to, only, bike):
        frm, to = self.node(frm), self.node(to)
        q, seen, n = [(0, 0, frm, [])], set(), 0
        while q:
            d, _, u, way = heapq.heappop(q)
            if u == to: return way
            if u in seen: continue
            seen.add(u)
            for e in self.edges:
                if (bike and e['no_bikes']) or not e['name'].startswith(tuple(only)): continue
                for here, there, back in ((e['a'], e['b'], False), (e['b'], e['a'], True)):
                    if here == u and there not in seen:
                        n += 1; heapq.heappush(q, (d + e['m'], n, there, way + [(e, back)]))
        raise SystemExit(f'No way from {frm[:8]} to {to[:8]} on {only} (bikes: {bike})')

    def loop(self, steps, bike=True):
        """steps = [(from node, to node, [trail names allowed])]. A bike loop can never use a no-bikes trail."""
        out = []
        for frm, to, only in steps:
            for e, back in self.path(frm, to, only, bike):
                c = e['c'][::-1] if back else e['c']
                if out and self.dist(out[-1], c[0]) > 2: raise SystemExit(f"Gap joining {e['name']}")
                out += c[1:] if out else c
        return self.profile(out)

    def profile(self, c, step=8):
        """Adds points every few metres, smooths heights over about 70 m, and counts the climbing."""
        d = [0]
        for p, q in zip(c, c[1:]): d.append(d[-1] + self.dist(p, q))
        s = np.array(sorted({round(x, 2) for x in d} | set(np.arange(0, d[-1], step))))
        pts = list(zip(np.interp(s, d, [p[0] for p in c]), np.interp(s, d, [p[1] for p in c])))
        u = np.arange(0, s[-1] + 10, 10)
        raw = np.interp(u, s, [self.height(p) for p in pts])
        smooth = np.convolve(np.pad(raw, 3, 'edge'), np.ones(7) / 7, 'valid')
        climb, low = 0, smooth[0]
        for v in smooth:
            if v - low > 5: climb += v - low; low = v
            elif low - v > 5: low = v
        return dict(s=s, pts=pts, h=np.interp(s, u, smooth), miles=float(s[-1] / MILE), climb=float(climb))

    def where(self, r, p, after=0):
        """Mile along loop r closest to point p (after a given mile)."""
        return min((self.dist(p, q), s / MILE) for q, s in zip(r['pts'], r['s']) if s / MILE >= after)


def gpx(path, name, desc, r, stops=()):
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<gpx version="1.1" creator="Family ride finder" xmlns="http://www.topografix.com/GPX/1/1">',
           f'<metadata><name>{escape(name)}</name><desc>{escape(desc)} {escape(CREDIT)}</desc>'
           '<copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/1-0/</license></copyright></metadata>']
    for w in stops:
        out.append(f'<wpt lat="{w["p"][1]:.6f}" lon="{w["p"][0]:.6f}"><name>{escape(w["name"])}</name>'
                   f'<desc>{escape(w["desc"])}</desc><sym>{w.get("sym", "Flag, Blue")}</sym></wpt>')
    out.append(f'<trk><name>{escape(name)}</name><trkseg>')
    out += [f'<trkpt lat="{p[1]:.6f}" lon="{p[0]:.6f}"><ele>{h / FOOT:.1f}</ele></trkpt>' for p, h in zip(r['pts'], r['h'])]
    out.append('</trkseg></trk></gpx>')
    open(path, 'w').write('\n'.join(out) + '\n')
