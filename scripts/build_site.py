"""Bundle the atlas, including point evidence and an optional licensed basemap."""
import argparse
import hashlib
import json
import os
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'

def packed(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')

def read_script(name):
    return (DIST / name).read_text(encoding='utf-8')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--official', type=Path, help='JSON from import_official_shp.py')
    parser.add_argument('--output', type=Path, help='Explicit destination for a standalone build')
    args = parser.parse_args()
    if args.official and args.output is None:
        parser.error('Supply --output for a licensed basemap, e.g. private-data/index.html.')
    points = json.loads((ROOT / 'data/calibration/points.json').read_text())
    terminals = json.loads((ROOT / 'data/calibration/terminals.json').read_text())
    topo = json.loads(args.official.read_text()) if args.official else None
    required_layers = {'land', 'water', 'buildings', 'towers', 'roads', 'bridges', 'green'}
    if args.official and (not isinstance(topo, dict) or topo.get('format') != 'macaociv-dsscu-v1'
                          or topo.get('crs') != 'EPSG:4326' or topo.get('scale') != 1000
                          or not topo.get('edition') or not topo.get('inputs')
                          or not all(topo.get('layers', {}).get(k) for k in required_layers)):
        parser.error('Expected a transformed C-series dataset from import_official_shp.py.')
    data = '\n'.join(read_script(n) for n in [
        'data.js', 'landmark-data.js', 'hospital-data.js', 'atlas-data.js', 'atlas-config.js'])
    data += '\nwindow.MACAO_CALIBRATION=' + packed(points) + ';'
    data += '\nwindow.MACAO_TERMINALS=' + packed(terminals) + ';'
    data += '\nwindow.MACAO_OFFICIAL=' + packed(topo) + ';\n' + read_script('calibration.js')
    geo = read_script('geo.json')
    app = '\n'.join(read_script(n) for n in [
        'civ-art.js', 'hex-grid.js', 'basemap.js', 'map-v2.js', 'app.js', 'v2.js'])
    notice = (ROOT / 'LICENSE').read_text(encoding='utf-8').strip()
    page = (read_script('shell.html')
            .replace('<!--CODE-LICENSE-->', '<!--\n' + notice + '\n-->')
            .replace('<!--BASE-CREDIT-->', '<a href="https://geomatics.dsscu.gov.mo/zh-hant/geographical_typeMap.html" target="_blank" rel="noreferrer">底图 · 土地工务局 SHP</a>' if topo else '')
            .replace('<!--STYLE-->', '<style>\n'+read_script('style.css')+'\n'+read_script('v2.css')+'\n</style>')
            .replace('<!--DATA-->', '<script>\n'+data+'\n</script>')
            .replace('<!--GEO-->', '<script>window.MACAO_GEO='+geo+';</script>')
            .replace('<!--APP-->', '<script>\n'+app+'\n</script>')).encode()
    destinations = [args.output] if args.output else [DIST / 'index.html', ROOT / 'index.html']
    for output in destinations:
        output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as temp:
            temp.write(page)
        os.chmod(temp.name, 0o644)
        os.replace(temp.name, output)
    print(json.dumps({'html_bytes': len(page), 'sha256': hashlib.sha256(page).hexdigest(),
                      'basemap': 'DSSCU C / 1:1000' if topo else 'OpenStreetMap'}))

if __name__ == '__main__':
    main()
