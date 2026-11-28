"""Convert the Macao C-series 1:1000 SHP from an extracted delivery directory.
Requires GDAL/OGR with GEOS and PROJ. The input files are never modified.
"""
import argparse
import datetime
import hashlib
import json
import os
import tempfile
from pathlib import Path

from osgeo import gdal, ogr, osr

LAYERS = {'terra':'land', 'lake':'water', 'predio':'buildings', 'tower':'towers',
          'rua':'roads', 'ponte':'bridges', 'verde':'green'}
LAND_PROBES = {
    'Macao Peninsula':(113.54084,22.19742), 'Taipa':(113.55703,22.15356),
    'Coloane':(113.55169,22.11797), 'Cotai hospital':(113.565285,22.136492),
    'MFM runway':(113.591389,22.149444), 'University of Macau':(113.5440792,22.133755),
    'Zone A':(113.5702,22.1992), 'HZMB Macao port':(113.5748382,22.2015844)}
WATER_PROBES = {'Seac Pai Van Reservoir':(113.56497,22.13315),'Ka Ho Reservoir':(113.5764525,22.1335044)}
OFFSHORE = (113.595,22.183)

def reference(code):
    crs=osr.SpatialReference()
    if crs.SetFromUserInput(code) != 0:
        raise ValueError('Unrecognized coordinate system: '+code)
    crs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    return crs

def groups(root):
    found={v:[] for v in LAYERS.values()}
    for shp in sorted(root.rglob('*')):
        if not shp.is_file() or shp.suffix.lower()!='.shp':
            continue
        candidates=[shp.stem.lower(),*(p.lower() for p in shp.relative_to(root).parts[:-1][::-1])]
        role=next((LAYERS[n] for n in candidates if n in LAYERS),None)
        if role:
            found[role].append(shp)
    absent=[role for role,paths in found.items() if not paths]
    if absent:
        raise ValueError('Missing C-series layer(s): '+', '.join(absent))
    return found

def polygons(geom):
    kind=ogr.GT_Flatten(geom.GetGeometryType())
    if kind==ogr.wkbPolygon:
        yield geom
    elif kind in (ogr.wkbMultiPolygon,ogr.wkbGeometryCollection):
        for offset in range(geom.GetGeometryCount()):
            yield from polygons(geom.GetGeometryRef(offset))
    else:
        raise ValueError('Expected a polygon; got '+geom.GetGeometryName())

def transform_file(path, override, target):
    ds=ogr.Open(str(path),0)
    if not ds:
        raise ValueError('Cannot open '+str(path))
    layer=ds.GetLayer(0)
    native=reference(override) if override else layer.GetSpatialRef()
    if native is None:
        raise ValueError(f'{path.name}: .prj missing; supply --source-crs using the metadata from this delivery.')
    native.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    # Generic ESRI International 1924 names omit the Macau datum transformation.
    if not override and native.IsProjected() and not native.GetAuthorityCode(None):
        raise ValueError(f'{path.name}: local CRS not identified. Check delivery metadata and specify --source-crs.')
    transform=osr.CoordinateTransformation(native,target)
    for feat in layer:
        geom=feat.GetGeometryRef()
        if geom is None or geom.IsEmpty():
            continue
        clean=geom.Clone()
        clean.FlattenTo2D()
        if clean.Transform(transform)!=0:
            raise ValueError(f'Projection failed: {path.name} FID {feat.GetFID()}')
        if not clean.IsValid():
            raise ValueError(f'Invalid polygon: {path.name} FID {feat.GetFID()}')
        for part in polygons(clean):
            west,east,south,north=part.GetEnvelope()
            if not (113.45<west<=east<113.65 and 22.05<south<=north<22.25):
                raise ValueError(f'{path.name}: coordinates fall outside Macao. Check the CRS.')
            yield part.Clone()

def merged(parts):
    dataset=ogr.Geometry(ogr.wkbMultiPolygon)
    for part in parts:
        dataset.AddGeometry(part)
    result=dataset.UnionCascaded()
    if result is None or result.IsEmpty():
        raise ValueError('Empty land or water layer.')
    return [part.Clone() for part in polygons(result)]

def is_inside(parts,p):
    point=ogr.Geometry(ogr.wkbPoint);point.AddPoint_2D(*p)
    return any(part.Intersects(point) for part in parts)

def verify_surfaces(land,water):
    for name,p in LAND_PROBES.items():
        if not is_inside(land,p) or is_inside(water,p):
            raise ValueError(f'{name} land control failed. Check delivery coverage, epoch and CRS.')
    for name,p in WATER_PROBES.items():
        if not is_inside(water,p):
            raise ValueError(f'{name} water control failed.')
    if is_inside(land,OFFSHORE) and not is_inside(water,OFFSHORE):
        raise ValueError('Offshore control resolved as dry land.')

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('input',type=Path)
    ap.add_argument('output',type=Path)
    ap.add_argument('--edition',required=True,help='Map reference month on the delivery, YYYY-MM')
    ap.add_argument('--source-crs',help='Verified source CRS override, e.g. EPSG:8433 when confirmed by metadata')
    args=ap.parse_args()
    datetime.datetime.strptime(args.edition,'%Y-%m')
    gdal.UseExceptions();target=reference('EPSG:4326')
    found=groups(args.input); provenance=[]; layers={}
    masks={}
    for name,paths in found.items():
        parts=[]
        for path in paths:
            siblings={p.suffix.lower():p for p in path.parent.iterdir() if p.is_file() and p.stem.casefold()==path.stem.casefold()}
            if not {'.shp','.shx','.dbf'}<=siblings.keys():
                raise ValueError('Missing SHP/SHX/DBF sidecar for '+str(path))
            for ext,file in sorted(siblings.items()):
                if ext in ('.shp','.shx','.dbf','.prj','.cpg'):
                    provenance.append({'file':file.relative_to(args.input).as_posix(),'sha256':digest(file)})
            parts.extend(transform_file(path,args.source_crs,target))
        if not parts:
            raise ValueError('Empty layer: '+name)
        if name in ('land','water'):
            parts=merged(parts);masks[name]=parts
        layers[name]=[json.loads(p.ExportToJson(['COORDINATE_PRECISION=7']))['coordinates'] for p in parts]
    verify_surfaces(masks['land'],masks['water'])
    data={'format':'macaociv-dsscu-v1','edition':args.edition,'scale':1000,'crs':'EPSG:4326',
          'publisher':'澳門特別行政區政府土地工務局','sourceCRSOverride':args.source_crs,
          'inputs':provenance,'layers':layers}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile('w',encoding='utf-8',dir=args.output.parent,delete=False) as temp:
        json.dump(data,temp,ensure_ascii=False,separators=(',',':'))
    os.replace(temp.name,args.output)
    print(json.dumps({k:len(v) for k,v in layers.items()}))

if __name__=='__main__':
    main()
