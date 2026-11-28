"""Bundle census districts and sampled terrain; original source geometries stay traceable."""
from pathlib import Path
import json,math,gzip,sys,struct
ROOT=Path(__file__).resolve().parents[1];RAW=Path(sys.argv[1])
sys.path.insert(0,str(RAW.parent/'python-deps'))
from pyproj import Transformer
projector=Transformer.from_crs('EPSG:8433','EPSG:4326',always_xy=True)
a=json.loads((ROOT/'data/raw/census2021.json').read_text())
def inside(p,ring):
    x,y=p;c=False;j=len(ring)-1
    for i,(xi,yi) in enumerate(ring):
        xj,yj=ring[j]
        if (yi>y)!=(yj>y) and x<(xj-xi)*(y-yi)/(yj-yi)+xi:c=not c
        j=i
    return c
def simplify(v,tol):
    if len(v)<3:return v
    ax,ay=v[0];bx,by=v[-1];dx=bx-ax;dy=by-ay;den=dx*dx+dy*dy
    dist=[]
    for x,y in v[1:-1]:
        u=max(0,min(1,((x-ax)*dx+(y-ay)*dy)/den)) if den else 0
        dist.append((x-ax-u*dx)**2+(y-ay-u*dy)**2)
    if not dist or max(dist)<=tol*tol:return [v[0],v[-1]]
    k=dist.index(max(dist))+1;return simplify(v[:k+1],tol)[:-1]+simplify(v[k:],tol)
def signed_area(ring):
    # Translate first to avoid cancellation at longitude 113 degrees.
    ox,oy=ring[0]
    return sum((p[0]-ox)*(q[1]-oy)-(q[0]-ox)*(p[1]-oy) for p,q in zip(ring,ring[1:]))/2
def polygon_groups(rings):
    # ArcGIS rings can contain separate islands and holes. GeoJSON requires
    # an explicit polygon for each outer ring, with its holes nested inside.
    areas=[abs(signed_area(r)) for r in rings]
    parents=[]
    for i,r in enumerate(rings):
        enclosing=[j for j,s in enumerate(rings) if areas[j]>areas[i] and inside(r[0],s)]
        parents.append(min(enclosing,key=lambda j:areas[j]) if enclosing else None)
    def depth(i):return 0 if parents[i] is None else 1+depth(parents[i])
    levels=[depth(i) for i in range(len(rings))]
    for i,r in enumerate(rings):
        if (signed_area(r)>0)!=(levels[i]%2==0):r.reverse()
    return [[i]+[j for j,p in enumerate(parents) if p==i and levels[j]%2] for i in range(len(rings)) if levels[i]%2==0]
for d in a['districts']:
    # Split closed rings once, retaining a stable closed polygon.
    d['rings']=[[[round(x,6),round(y,6)] for x,y in simplify(r[:len(r)//2+1],.000025)[:-1]+simplify(r[len(r)//2:],.000025)] for r in d['rings']]
    d['rings']=[r for r in d['rings'] if len(r)>=4 and abs(signed_area(r))>1e-12]
    assert d['rings'] and all(r[0]==r[-1] for r in d['rings'])
    d['polygonRings']=polygon_groups(d['rings'])
    pts=[p for r in d['rings'] for p in r];d['bbox']=[min(p[0] for p in pts),min(p[1] for p in pts),max(p[0] for p in pts),max(p[1] for p in pts)]
    main=max(d['rings'],key=len);d['center']=[sum(p[0] for p in main)/len(main),sum(p[1] for p in main)/len(main)]
def district_at(p):
    for d in a['districts']:
        b=d['bbox']
        if b[0]<=p[0]<=b[2] and b[1]<=p[1]<=b[3] and sum(inside(p,r) for r in d['rings'])%2:return d['id']
    return 0
polys=[];index={};step=.005
for fn in ['landcover-9-native.json','landcover-10-native.json']:
    for f in json.loads((RAW/fn).read_text())['features']:
        rings=[[projector.transform(x,y) for x,y in r] for r in f['geometry']['rings']];pts=[p for r in rings for p in r]
        if not pts:continue
        b=[min(p[0] for p in pts),min(p[1] for p in pts),max(p[0] for p in pts),max(p[1] for p in pts)]
        assert 113.4<b[0]<b[2]<113.8 and 21.9<b[1]<b[3]<22.4,(fn,b)
        i=len(polys);polys.append((rings,b))
        for x in range(math.floor(b[0]/step),math.floor(b[2]/step)+1):
            for y in range(math.floor(b[1]/step),math.floor(b[3]/step)+1):index.setdefault((x,y),[]).append(i)
def green(p):
    for i in index.get((math.floor(p[0]/step),math.floor(p[1]/step)),[]):
        rings,b=polys[i]
        if b[0]<=p[0]<=b[2] and b[1]<=p[1]<=b[3] and sum(inside(p,r) for r in rings)%2:return True
    return False
hgt=gzip.open(RAW/'N22E113.hgt.gz','rb').read();edge=math.isqrt(len(hgt)//2)
def elevation(p):
    ix=round((p[0]-113)*(edge-1));iy=round((23-p[1])*(edge-1))
    if not 0<=ix<edge or not 0<=iy<edge:return None
    val=struct.unpack_from('>h',hgt,(iy*edge+ix)*2)[0]
    return val if val>-32768 else None
KX=111.32*math.cos(math.radians(22.163));R=.16;cells=[]
for row in range(-49,49):
    for col in range(-35,38):
        x=math.sqrt(3)*R*(col+.5*(row&1));y=1.5*R*row;p=[113.555+x/KX,22.163-y/111.32]
        g=sum(green([p[0]+dx,p[1]+dy]) for dx in [-.00065,0,.00065] for dy in [-.0006,0,.0006])
        cells.append([district_at(p),elevation(p),g])
a['gridSamples']=cells;a['terrainSource']={'resolution':'1 arc-second grid; nearest sample, approximately 30 m','tile':'N22E113.hgt','source':'Mapzen/Terrain Tiles / Tilezen joerd','url':'https://github.com/tilezen/joerd','interpretation':'静态地表高程，建筑、植被和采集时期会影响数值；不作为精密测量或淹水判断。绿地样本来自2021 DSEC GIS绿地与公园多边形，每格9个采样点，仅选择装饰造型。'}
(ROOT/'dist/atlas-data.js').write_text('window.MACAO_ATLAS = '+json.dumps(a,ensure_ascii=False,separators=(',',':'))+';\n')
print(json.dumps({'districts':len(a['districts']),'cells':len(cells),'macauDistrictCells':sum(c[0]>0 for c in cells),'demEdge':edge,'bytes':(ROOT/'dist/atlas-data.js').stat().st_size}))
