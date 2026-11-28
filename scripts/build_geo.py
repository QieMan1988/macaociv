"""Create a compact WGS84 map snapshot from credited OpenStreetMap data.

The visual land mask is independent of official statistical land area. No
population, GDP or land-cover measurements are inferred from hexagons.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'data' / 'raw'

def inside(p, ring):
    x, y = p
    out = False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a[1] > y) != (b[1] > y):
            if x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]:
                out = not out
    return out

def in_region(p, polygons):
    return any(inside(p, rings[0]) and not any(inside(p, r) for r in rings[1:]) for rings in polygons)

def dist(p, a, b):
    dx, dy = b[0]-a[0], b[1]-a[1]
    k = max(0, min(1, ((p[0]-a[0])*dx + (p[1]-a[1])*dy)/(dx*dx+dy*dy))) if dx*dx+dy*dy else 0
    return math.hypot(p[0]-a[0]-k*dx, p[1]-a[1]-k*dy)

def simplify(g, tolerance=.000025):
    if len(g) < 4: return g
    i, d = max(enumerate([dist(p, g[0], g[-1]) for p in g]), key=lambda z:z[1])
    if d <= tolerance: return [g[0], g[-1]]
    return simplify(g[:i+1], tolerance)[:-1] + simplify(g[i:], tolerance)

def coords(g):
    return [[round(a['lon'],6), round(a['lat'],6)] for a in g]

def make():
    osm = json.loads((RAW/'osm-macao.json').read_text())
    boundary = json.loads((RAW/'nominatim-macau.json').read_text())[0]['geojson']['coordinates']
    chains = json.loads((RAW/'coast-chains.json').read_text())
    land = []
    for g in chains:
        if g[0] != g[-1]:
            # Open mainland coastline: close west of the displayed viewport.
            # Close far outside the whole atlas viewport so an artificial
            # western crop edge cannot be mistaken for a shoreline.
            g = g + [[g[-1][0],22.6],[112.9,22.6],[112.9,21.7],[g[0][0],21.7],g[0]]
        land.append(simplify(g))
    out = {'crs':'EPSG:4326', 'license':'ODbL-1.0', 'attribution':'© OpenStreetMap contributors',
           'snapshot':osm['osm3s']['timestamp_osm_base'],
           'note':'Generalised coast and line work. Not an official administrative or navigation map.',
           'land':land, 'region':boundary,'water':[], 'roads':[], 'rail':[], 'wood':[]}
    for x in osm['elements']:
        t=x.get('tags',{}); g=coords(x.get('geometry',[]))
        if not g: continue
        # Keep nearby context; this snapshot is deliberately not a street inventory.
        nearby=any(113.51 <= a[0] <=113.615 and 22.095 <= a[1] <=22.225 for a in g)
        if not nearby: continue
        name=t.get('name:zh') or t.get('name','')
        if t.get('natural')=='water' and g[0]==g[-1]:
            out['water'].append(simplify(g))
        if 'highway' in t:
            out['roads'].append({'g':simplify(g,.00004),'name':name,'bridge':t.get('bridge')=='yes','kind':t['highway']})
        if t.get('railway')=='light_rail' and '測試' not in name and t.get('service') not in ['yard','siding','spur']:
            if name and ('氹仔' in name or '石排灣' in name or '橫琴' in name):
                out['rail'].append({'g':simplify(g,.00002),'name':name,'tunnel':t.get('tunnel')=='yes'})
    fp=RAW/'osm-macao-pois.json'
    if fp.exists():
        pois=json.loads(fp.read_text())
        for x in pois.get('elements',[]):
            t=x.get('tags',{});g=coords(x.get('geometry',[]))
            if t.get('natural')=='wood' and len(g)>3 and g[0]==g[-1]:out['wood'].append(simplify(g))
    (ROOT/'dist'/'geo.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
    print(json.dumps({k:len(out[k]) for k in ['land','water','roads','rail','wood']}))

if __name__=='__main__':make()
