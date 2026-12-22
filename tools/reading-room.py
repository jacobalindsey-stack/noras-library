#!/usr/bin/env python3
"""Draws art/reading-room.svg, the front page's header: a great barrel-vaulted
reading room at night (after Bates Hall in the Boston Public Library), seen
down its length. Coffered vault with gilt rosettes, arched windows full of
stars, oak bookcases, rows of green reading lamps, and a big moonlit window at
the far end under a carved FREE TO ALL.

Everything is computed in feet and projected with one-point perspective, so
it can be retuned by changing the numbers below. Run from the repo root:

    python3 tools/reading-room.py

The page hangs the title in the vault using VB_W, VB_H and VB_TOP; if those
change, change the matching numbers in index.html (search
for "reading-room.svg").
"""
import math, random, os

random.seed(7)

# ---- the room (feet) -------------------------------------------------------
W = 21.0          # half the width of the hall (Bates Hall is 42 ft wide)
SPRING = 30.0     # where the vault springs from the walls
CROWN = SPRING + W
EYE = 5.5         # standing eye height
Z0 = 57.0         # first bay drawn in full
ZEND = 275.0      # the far wall (218 ft of hall)
BAY = (ZEND - Z0) / 15  # fifteen bays, fifteen windows a side

# ---- the picture -----------------------------------------------------------
VB_W, VB_H = 1440, 560
VB_TOP = 240        # extra ceiling drawn above y 0, so the vault arches over the title
VB_SIDE = 360       # extra wall drawn left and right, so wide screens see the whole vault too
CX, VP_Y = 720.0, 384.0
F = 1100.0          # focal length: a wide view, so the vault fills the top
# index.html centres the title between the menu bar and the carved FREE TO ALL (y 222, so 338 up from the bottom)


def P(X, Y, Z):
    return (CX + F * X / Z, VP_Y - F * (Y - EYE) / Z)


def fmt(v):
    s = f"{v:.1f}"
    return s[:-2] if s.endswith('.0') else s


def path(pts, close=True, whole=False):
    """compact path: rounded points, then relative moves (h/v when straight)"""
    q = 1 if whole else 10
    r = [(round(x * q), round(y * q)) for x, y in pts]
    num = (lambda v: str(v)) if q == 1 else (lambda v: fmt(v / 10))
    d = 'M' + num(r[0][0]) + ' ' + num(r[0][1])
    for (x0, y0), (x1, y1) in zip(r, r[1:]):
        dx, dy = x1 - x0, y1 - y0
        if dx == 0 and dy == 0:
            continue
        if dx == 0:
            d += 'v' + num(dy)
        elif dy == 0:
            d += 'h' + num(dx)
        else:
            d += 'l' + num(dx) + (' ' if dy >= 0 else '') + num(dy)
    return d + ('Z' if close else '')


def mix(a, b, t):
    a = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f"{round(a[i] + (b[i] - a[i]) * t):02x}" for i in range(3))


def haze(col, Z, k=0.75):
    """distance fades everything toward the warm glow of the far end"""
    t = max(0.0, min(1.0, (Z - Z0) / (ZEND - Z0)))
    return mix(col, '#3a2a28', (t ** 1.2) * k)


out = []
add = out.append

# ---- defs --------------------------------------------------------------------
add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-VB_SIDE} {-VB_TOP} {VB_W + 2 * VB_SIDE} {VB_H + VB_TOP}" preserveAspectRatio="xMidYMax slice">')
add('''<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1230"/><stop offset=".7" stop-color="#1b2552"/><stop offset="1" stop-color="#2d2f5e"/></linearGradient>
<radialGradient id="moon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8e2"/><stop offset=".55" stop-color="#f6e4b0"/><stop offset=".62" stop-color="#f6e4b0" stop-opacity=".35"/><stop offset="1" stop-color="#f6e4b0" stop-opacity="0"/></radialGradient>
<radialGradient id="pool" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset=".45" stop-color="#ffb85a" stop-opacity=".18"/><stop offset="1" stop-color="#ffb85a" stop-opacity="0"/></radialGradient>
<radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#b8ffcf" stop-opacity=".35"/><stop offset="1" stop-color="#b8ffcf" stop-opacity="0"/></radialGradient>
<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fc08a"/><stop offset=".55" stop-color="#1f7a4c"/><stop offset="1" stop-color="#0f4a2c"/></linearGradient>
<radialGradient id="farglow" cx=".5" cy=".62" r=".5"><stop offset="0" stop-color="#ffcf8a" stop-opacity=".42"/><stop offset=".5" stop-color="#d9884a" stop-opacity=".12"/><stop offset="1" stop-color="#d9884a" stop-opacity="0"/></radialGradient>
<radialGradient id="vignette" cx=".5" cy=".55" r=".75"><stop offset=".55" stop-color="#05080a" stop-opacity="0"/><stop offset="1" stop-color="#05080a" stop-opacity=".7"/></radialGradient>
<linearGradient id="gilt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeab0"/><stop offset=".5" stop-color="#e0b86a"/><stop offset="1" stop-color="#a8742a"/></linearGradient>
</defs>''')
add(f'<rect x="{-VB_SIDE}" y="{-VB_TOP}" width="{VB_W + 2 * VB_SIDE}" height="{VB_H + VB_TOP}" fill="#120d0f"/>')

# ---- the far wall: big lunette window, carved frieze ----------------------
Ze = ZEND
end = [P(-W, -2, Ze), P(-W, SPRING, Ze)]
for i in range(1, 40):
    a = math.pi - math.pi * i / 40
    end.append(P(W * math.cos(a), SPRING + W * math.sin(a), Ze))
end += [P(W, SPRING, Ze), P(W, -2, Ze)]
add(f'<path d="{path(end)}" fill="#4a3426"/>')
# the window: an arch from 7 ft to the crown region
wr = 12.5
wb, ws = 7.0, 30.0
win = [P(-wr, wb, Ze), P(-wr, ws, Ze)]
for i in range(1, 32):
    a = math.pi - math.pi * i / 32
    win.append(P(wr * math.cos(a), ws + wr * math.sin(a), Ze))
win += [P(wr, ws, Ze), P(wr, wb, Ze)]
add(f'<path d="{path(win)}" fill="url(#sky)"/>')
# moon in the upper right of the far window
mx, my = P(5.5, 33.5, Ze)
add(f'<circle cx="{fmt(mx)}" cy="{fmt(my)}" r="{fmt(F * 4.6 / Ze)}" fill="url(#moon)"/>')
# stars
for _ in range(38):
    sx = random.uniform(-wr + 0.8, wr - 0.8)
    sy = random.uniform(wb + 1, ws + math.sqrt(max(0, wr * wr - sx * sx)) - 0.8)
    x, y = P(sx, sy, Ze)
    add(f'<circle cx="{fmt(x)}" cy="{fmt(y)}" r="{fmt(random.choice([.7, .9, 1.2, 1.5]))}" fill="#fff4d6" opacity="{random.choice([.5, .7, .9])}"/>')
# mullions: a fan in the arch and three uprights
mull = []
for xx in (-wr / 2, 0, wr / 2):
    top = ws + math.sqrt(wr * wr - xx * xx)
    mull.append(path([P(xx, wb, Ze), P(xx, top, Ze)], False))
mull.append(path([P(-wr, ws, Ze), P(wr, ws, Ze)], False))
mull.append(path([P(-wr, 19, Ze), P(wr, 19, Ze)], False))
for k in range(1, 6):
    a = math.pi * k / 6
    mull.append(path([P(0, ws, Ze), P(wr * math.cos(a), ws + wr * math.sin(a), Ze)], False))
ring = [P(4.5 * math.cos(math.pi * i / 20), ws + 4.5 * math.sin(math.pi * i / 20), Ze) for i in range(21)]
mull.append(path(ring, False))
add(f'<path d="{" ".join(mull)}" fill="none" stroke="#2a1d17" stroke-width="2.4"/>')
add(f'<path d="{path(win)}" fill="none" stroke="#c9963f" stroke-width="2.2" opacity=".8"/>')
# carved frieze over the window: FREE TO ALL (Cinzel SemiBold outlines)
here = os.path.dirname(os.path.abspath(__file__))
upm_w, glyphs = open(os.path.join(here, 'free_to_all.txt')).read().split('\n', 1)
upm, tw = [float(v) for v in upm_w.split()]
cap_ft = 2.0
scale = F * cap_ft / Ze / (upm * 0.7)
fx, fy = P(0, 44.2, Ze)
tx = fx - tw * scale / 2
add(f'<g transform="translate({fmt(tx)} {fmt(fy)}) scale({scale:.5f})"><path d="{glyphs.strip()}" fill="#1c120d" transform="translate(0 40)" opacity=".6"/><path d="{glyphs.strip()}" fill="url(#gilt)"/></g>')
# frieze bands
for yy in (42.3, 46.6):
    add(f'<path d="{path([P(-math.sqrt(W*W-(yy-SPRING)**2), yy, Ze), P(math.sqrt(W*W-(yy-SPRING)**2), yy, Ze)], False)}" stroke="#c9963f" stroke-width="1.4" opacity=".7"/>')
# a glow spilling from the far end
add(f'<ellipse cx="{CX}" cy="{fmt(VP_Y - 60)}" rx="520" ry="300" fill="url(#farglow)"/>')

# ---- bays, far to near ------------------------------------------------------
BOOKS = ['#5a1f24', '#2b4a3a', '#23344f', '#7a5a2e', '#4b2a3b', '#6b3a1e', '#33402a', '#8a6a3a', '#3b2d4f', '#6e2a2a']
NCOF = 11  # coffers across the vault


def vault_pt(theta, Z, r=W):
    return P(r * math.cos(theta), SPRING + r * math.sin(theta), Z)


bays = [(Z0 + i * BAY, Z0 + (i + 1) * BAY) for i in range(15)]
# extra bays toward the viewer, mostly off-screen, so the edges are covered
bays = [(Z0 - 3 * BAY, Z0 - 2 * BAY), (Z0 - 2 * BAY, Z0 - BAY), (Z0 - BAY, Z0)] + bays

for za, zb in reversed(bays):
    zm = (za + zb) / 2
    # --- vault: shaded strips, then coffers
    for c in range(NCOF):
        t0 = math.pi * c / NCOF
        t1 = math.pi * (c + 1) / NCOF
        tm = (t0 + t1) / 2
        lit = 0.35 + 0.65 * (1 - math.sin(tm)) ** 1.5   # warmer low down, dark at the crown
        base = haze(mix('#1d1418', '#7a5236', lit), zm, .6)
        quad = [vault_pt(t0, za), vault_pt(t1, za), vault_pt(t1, zb), vault_pt(t0, zb)]
        add(f'<path d="{path(quad)}" fill="{base}"/>')
        # two coffers along each bay
        for half in range(2):
            ca = za + BAY * (half * 0.5 + 0.06)
            cb = za + BAY * (half * 0.5 + 0.44)
            ti0 = t0 + (t1 - t0) * 0.14
            ti1 = t1 - (t1 - t0) * 0.14
            sz = F * (BAY * .38) / cb
            if sz < 2.2:
                continue
            inner = [vault_pt(ti0, ca), vault_pt(ti1, ca), vault_pt(ti1, cb), vault_pt(ti0, cb)]
            add(f'<path d="{path(inner)}" fill="{haze(mix("#120c10", "#4a3022", lit), (ca+cb)/2, .6)}"/>')
            if sz > 7:
                ti2 = t0 + (t1 - t0) * 0.27
                ti3 = t1 - (t1 - t0) * 0.27
                cc = ca + (cb - ca) * .16
                cd = cb - (cb - ca) * .16
                panel = [vault_pt(ti2, cc), vault_pt(ti3, cc), vault_pt(ti3, cd), vault_pt(ti2, cd)]
                add(f'<path d="{path(panel)}" fill="{haze(mix("#2a1c1c", "#8a6040", lit), (ca+cb)/2, .6)}" opacity=".7"/>')
            # gilt rosette in the middle of the coffer
            rx, ry = vault_pt(tm, (ca + cb) / 2, W - 0.05)
            rr = max(.6, F * 0.32 / ((ca + cb) / 2))
            add(f'<circle cx="{fmt(rx)}" cy="{fmt(ry)}" r="{fmt(rr)}" fill="#e7c27a" opacity="{0.35 + 0.5 * lit:.2f}"/>')
    # --- transverse rib at the near edge of the bay
    rib_o = [vault_pt(math.pi * i / 48, zb) for i in range(49)]
    rib_i = [vault_pt(math.pi * i / 48, zb + 1.6) for i in range(49)][::-1]
    add(f'<path d="{path(rib_o + rib_i)}" fill="{haze("#8a6342", zb, .6)}"/>')
    add(f'<path d="{path(rib_o, False)}" fill="none" stroke="{haze("#e0b86a", zb, .5)}" stroke-width="{fmt(max(.6, F*.12/zb))}" opacity=".85"/>')

    for side in (-1, 1):
        X = side * W
        # --- wall above the bookcases (stone) and the window in it
        wall = [P(X, 12.5, za), P(X, SPRING, za), P(X, SPRING, zb), P(X, 12.5, zb)]
        add(f'<path d="{path(wall)}" fill="{haze("#3e2c25", zm, .6)}"/>')
        wz0, wz1 = zm - 3.8, zm + 3.8
        r = (wz1 - wz0) / 2
        wpts = [P(X, 14.5, wz0), P(X, 24.5, wz0)]
        for i in range(1, 16):
            a = math.pi - math.pi * i / 16
            wpts.append(P(X, 24.5 + r * math.sin(a), zm + r * math.cos(a)))
        wpts += [P(X, 24.5, wz1), P(X, 14.5, wz1)]
        add(f'<path d="{path(wpts)}" fill="{haze("#14193a", zm, .35)}"/>')
        add(f'<path d="{path(wpts)}" fill="none" stroke="{haze("#b38440", zm, .5)}" stroke-width="{fmt(max(.5, F*.18/zm))}"/>')
        if F * 7.6 / zm > 14:
            mid = [P(X, 14.5, zm), P(X, 24.5 + r, zm)]
            tr = [P(X, 20, wz0), P(X, 20, wz1)]
            add(f'<path d="{path(mid, False)} {path(tr, False)}" stroke="#2a1d17" stroke-width="{fmt(F*.16/zm)}"/>')
            for _ in range(4):
                sz_ = random.uniform(wz0 + .6, wz1 - .6)
                sy_ = random.uniform(15.5, 26)
                x, y = P(X, sy_, sz_)
                add(f'<circle cx="{fmt(x)}" cy="{fmt(y)}" r="{fmt(random.choice([.8, 1.1, 1.4]))}" fill="#fff4d6" opacity=".8"/>')
        # --- pilaster between bays
        pil = [P(X, 0, za), P(X, SPRING, za), P(X, SPRING, za + 1.3), P(X, 0, za + 1.3)]
        add(f'<path d="{path(pil)}" fill="{haze("#5a3f2e", za, .6)}"/>')
        # --- gilded cornice at the springing line, and the gallery rail
        corn = [P(X, SPRING - .9, za), P(X, SPRING + .3, za), P(X, SPRING + .3, zb), P(X, SPRING - .9, zb)]
        add(f'<path d="{path(corn)}" fill="{haze("#b48a48", zm, .55)}"/>')
        # --- bookcase from the floor to 12 ft
        case = [P(X, 0, za), P(X, 12.5, za), P(X, 12.5, zb), P(X, 0, zb)]
        add(f'<path d="{path(case)}" fill="{haze("#2a1a10", zm, .55)}"/>')
        rail = [P(X, 12.2, za), P(X, 13.1, za), P(X, 13.1, zb), P(X, 12.2, zb)]
        add(f'<path d="{path(rail)}" fill="{haze("#9c7038", zm, .55)}"/>')
        shelves = [(0.8, 2.9), (3.3, 5.3), (5.7, 7.7), (8.1, 10.1), (10.5, 12.0)]
        spine_px = F * 0.32 / zm
        spines = {}
        planks = []
        for (y0, y1) in shelves:
            if spine_px < 1.3:
                band = [P(X, y0, za + 1.3), P(X, y1, za + 1.3), P(X, y1, zb), P(X, y0, zb)]
                add(f'<path d="{path(band)}" fill="{haze("#4a2a22", zm, .55)}"/>')
                continue
            z = za + 1.4
            while z < zb - .1:
                wdt = random.uniform(.26, .5)
                h = random.uniform(.75, .97) * (y1 - y0)
                col = random.choice(BOOKS)
                if random.random() < .08:
                    z += wdt
                    continue
                bk = [P(X, y0, z), P(X, y0 + h, z), P(X, y0 + h, min(z + wdt, zb)), P(X, y0, min(z + wdt, zb))]
                spines.setdefault(col, []).append(path(bk, whole=spine_px > 4))
                z += wdt + 0.02
            plank = [P(X, y0 - .25, za), P(X, y0, za), P(X, y0, zb), P(X, y0 - .25, zb)]
            planks.append(path(plank))
        for col, ds in spines.items():
            add(f'<path d="{"".join(ds)}" fill="{haze(col, zm, .6)}"/>')
        if planks:
            add(f'<path d="{"".join(planks)}" fill="{haze("#5e3c22", zm, .55)}"/>')

# ---- the floor --------------------------------------------------------------------
floor = [P(-W, 0, 18), P(-W, 0, ZEND), P(W, 0, ZEND), P(W, 0, 18)]
add(f'<path d="{path(floor)}" fill="#1a1210"/>')
aisle = [P(-2.2, 0, 18), P(-2.2, 0, ZEND), P(2.2, 0, ZEND), P(2.2, 0, 18)]
add(f'<path d="{path(aisle)}" fill="#2a1a17"/>')

# ---- tables and lamps, far to near --------------------------------------------
TABLES = [(3.4, 10.6), (12.6, 18.8)]   # x ranges (each side mirrored)
LAMP_X = [7.0, 15.7]
TOP = 2.6
lamps = []
segs = []
z = Z0 - 22
while z < ZEND - 10:
    segs.append((z, z + 11.5))
    z += 14
for (za, zb) in reversed(segs):
    for side in (-1, 1):
        for (x0, x1) in TABLES:
            a, b = side * x0, side * x1
            lo, hi = min(a, b), max(a, b)
            top = [P(lo, TOP, za), P(lo, TOP, zb), P(hi, TOP, zb), P(hi, TOP, za)]
            front = [P(lo, TOP, za), P(hi, TOP, za), P(hi, TOP - .35, za), P(lo, TOP - .35, za)]
            # the side facing the aisle
            inner = lo if side > 0 else hi
            sidef = [P(inner, TOP, za), P(inner, TOP, zb), P(inner, TOP - .35, zb), P(inner, TOP - .35, za)]
            add(f'<path d="{path(sidef)}" fill="{haze("#2b1a0f", za, .6)}"/>')
            add(f'<path d="{path(top)}" fill="{haze("#6a4524", (za+zb)/2, .55)}"/>')
            add(f'<path d="{path(front)}" fill="{haze("#3a2414", za, .6)}"/>')
            # legs
            for lx in (lo + .3, hi - .3):
                leg = [P(lx - .15, 0, za + .2), P(lx - .15, TOP - .35, za + .2), P(lx + .15, TOP - .35, za + .2), P(lx + .15, 0, za + .2)]
                add(f'<path d="{path(leg)}" fill="{haze("#24160c", za, .6)}"/>')
        for lxs in LAMP_X:
            for lz in (za + 2.9, za + 8.6):
                lamps.append((side * lxs, lz))
    # lamps on this segment, drawn after its tables
    for (lx, lz) in [l for l in lamps if za <= l[1] <= zb]:
        s = F / lz
        # warm pool of light on the table
        px, py = P(lx, TOP, lz)
        add(f'<ellipse cx="{fmt(px)}" cy="{fmt(py)}" rx="{fmt(2.6*s)}" ry="{fmt(max(1.5, 2.6*s*(EYE-TOP)/lz*1.6))}" fill="url(#pool)"/>')
        # stem and base
        bx, by = P(lx, TOP, lz)
        sx_, sy_ = P(lx, TOP + .85, lz)
        add(f'<path d="M{fmt(bx-.32*s)} {fmt(by)} L{fmt(bx+.32*s)} {fmt(by)} M{fmt(bx)} {fmt(by)} L{fmt(sx_)} {fmt(sy_)}" stroke="#c9963f" stroke-width="{fmt(max(.6,.09*s))}"/>')
        # the green shade: a half-cylinder seen end-on-ish
        cx_, cy_ = P(lx, TOP + .95, lz)
        rw, rh = .8 * s, .46 * s
        add(f'<ellipse cx="{fmt(cx_)}" cy="{fmt(cy_)}" rx="{fmt(rw*2.4)}" ry="{fmt(rh*2.6)}" fill="url(#halo)"/>')
        add(f'<path d="M{fmt(cx_-rw)} {fmt(cy_)} A{fmt(rw)} {fmt(rh)} 0 0 1 {fmt(cx_+rw)} {fmt(cy_)} Z" fill="url(#shade)"/>')
        add(f'<path d="M{fmt(cx_-rw*.92)} {fmt(cy_)} L{fmt(cx_+rw*.92)} {fmt(cy_)}" stroke="#ffe3a0" stroke-width="{fmt(max(.7, .07*s))}" stroke-linecap="round"/>')

# ---- atmosphere ---------------------------------------------------------------------
add(f'<rect x="{-VB_SIDE}" y="{-VB_TOP}" width="{VB_W + 2 * VB_SIDE}" height="{VB_H + VB_TOP}" fill="url(#vignette)"/>')
add('</svg>')

dst = os.path.join(os.path.dirname(here), 'art', 'reading-room.svg')
os.makedirs(os.path.dirname(dst), exist_ok=True)
open(dst, 'w').write('\n'.join(out))
print(dst, sum(len(s) for s in out) // 1024, 'KB', len(out), 'elements')
