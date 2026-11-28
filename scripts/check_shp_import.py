"""Exercise the importer with generated SHP files. These are test geometries only."""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from osgeo import ogr, osr

from import_official_shp import LAND_PROBES, LAYERS, WATER_PROBES, reference

SCRIPTS = Path(__file__).resolve().parent


def square(point, radius, reverse=False):
    lon, lat = point
    corners = [(-1,-1), (-1,1), (1,1), (1,-1), (-1,-1)]
    ring = ogr.Geometry(ogr.wkbLinearRing)
    for x, y in (reversed(corners) if reverse else corners):
        ring.AddPoint_2D(lon + radius*x, lat + radius*y)
    return ring


def write_layer(folder, name, positions, projected, transform):
    dest = ogr.GetDriverByName('ESRI Shapefile').CreateDataSource(str(folder / (name+'.shp')))
    layer = dest.CreateLayer(name, projected, ogr.wkbPolygon)
    layer.CreateField(ogr.FieldDefn('feature_id', ogr.OFTInteger))
    for i, point in enumerate(positions):
        geometry = ogr.Geometry(ogr.wkbPolygon)
        geometry.AddGeometry(square(point, 0.00025))
        if name == 'Predio':
            geometry.AddGeometry(square(point, 0.00005, reverse=True))
        geometry.Transform(transform)
        feature = ogr.Feature(layer.GetLayerDefn())
        feature.SetField('feature_id', i)
        feature.SetGeometry(geometry)
        assert layer.CreateFeature(feature) == 0
    dest = None


def run(command, expected=True):
    result = subprocess.run(command, capture_output=True, text=True)
    if (result.returncode == 0) != expected:
        raise AssertionError(result.stdout + result.stderr)


def main():
    osr.UseExceptions()
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        source = root / 'shapes'
        source.mkdir()
        native, web = reference('EPSG:8433'), reference('EPSG:4326')
        transform = osr.CoordinateTransformation(web, native)
        for name in LAYERS:
            positions = LAND_PROBES.values() if name == 'terra' else WATER_PROBES.values() if name == 'lake' else [LAND_PROBES['Taipa']]
            write_layer(source, name.title(), positions, native, transform)
        output = root / 'test.json'
        command = [sys.executable, str(SCRIPTS/'import_official_shp.py'), str(source), str(output), '--edition', '2026-11']
        run(command + ['--source-crs', 'EPSG:8433'])
        previous = output.read_bytes()
        generated = json.loads(previous)
        assert len(generated['layers']) == 7 and len(generated['layers']['buildings'][0]) == 2
        assert len(generated['inputs']) >= 7*4
        page = root / 'test.html'
        run([sys.executable, str(SCRIPTS/'build_site.py'), '--official', str(output), '--output', str(page)])
        run(['node', str(SCRIPTS/'check_calibration.cjs'), str(page)])
        run(command + ['--source-crs', 'EPSG:4326'], expected=False)
        assert output.read_bytes() == previous
        (source/'Lake.shp').unlink()
        run(command + ['--source-crs', 'EPSG:8433'], expected=False)
        assert output.read_bytes() == previous
    print('Seven generated polygon SHPs passed reprojection, interior rings, coverage controls and HTML build. Invalid CRS and missing layer rejected.')


if __name__ == '__main__':
    main()
