# Family ride finder

Family mountain bike day trips within driving distance of Charleston. Each trip is a day plan, a quest and GPX tracks.
Started Dec 28 2026 with Poinsett State Park.

| File | What it is |
|---|---|
| `index.html` | The page. It draws itself from the trip files. |
| `trips/poinsett.js` | The words: clues, knots, times, packing, notes, sources. Edit this by hand. |
| `trips/poinsett.map.js`, `gpx/`, `img/` | Made by `tools/poinsett.py`. Do not edit by hand. |
| `trips/next.js` | Places still to scout. |
| `card.html`, `print/` | The one-page quest card, and its PDF (print `card.html` to letter paper to remake it). |
| `tools/trailmap.py` | Shared: gets trails (OpenStreetMap through Overture Maps) and heights (USGS), joins trails into loops, writes GPX. |

## Adding an adventure

1. Copy `tools/poinsett.py`. Change the box, the loops and the stops. A bike loop refuses any trail mapped as no bikes.
2. Run it: `python3 adventures/tools/<trip>.py <cache folder>` (needs `pyarrow shapely rasterio numpy pillow`).
   `RELEASE` in `trailmap.py` must name a current Overture release; old ones are removed after about two months.
3. Copy `trips/poinsett.js` for the words and take the place out of `trips/next.js`.
4. The page shows the first trip only. The second trip needs a chooser at the top.

## Poinsett facts worth knowing

- Bikes usually go counterclockwise (MTB Project). Parts of Coquina (posts 32 to 33) and Hilltop (posts 18 to 34) are mapped as no bikes; the loops go round them.
- Our track measures 4.72 miles and 317 ft; AllTrails says 4.8 to 4.9 miles and 344 ft.
- Post numbers come from OpenStreetMap and have not been checked on the ground.
- Ticks are saved on the device under `ridefinder.poinsett.v1`.
