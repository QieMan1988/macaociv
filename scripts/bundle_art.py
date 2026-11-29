"""Bundle the attributed MIT usaciv art modules for a self-contained offline page."""
from pathlib import Path
import re, json, posixpath

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'vendor/usaciv'
entries = ['web/js/render/art/terrain.js', 'web/js/render/art/city.js',
           'web/js/render/art/people.js', 'web/js/terrain.js', 'web/js/hex.js',
           'web/js/color.js', 'web/dev/trailer/mp4.js']
modules = {}

def visit(path):
    if path in modules:
        return
    source = (SRC / path).read_text()
    exports = re.findall(r'^export\s+(?:const|let|function|class)\s+(\w+)', source, re.M)
    def resolve(m):
        names, rel = m.groups()
        dep = posixpath.normpath(posixpath.join(posixpath.dirname(path), rel))
        visit(dep)
        return f'const {{{names}}} = require({json.dumps(dep)});'
    source = re.sub(r'import\s*\{([^}]+)\}\s*from\s*[\"\']([^\"\']+)[\"\'];', resolve, source)
    source = re.sub(r'^export\s+', '', source, flags=re.M)
    modules[path] = source + '\nreturn {' + ','.join(exports) + '};\n'

for entry in entries:
    visit(entry)
upstream_notice = (SRC / 'LICENSE').read_text(encoding='utf-8').strip()
out = ['/*! usaciv art and MP4 modules\n' + upstream_notice + '\n*/',
       '(function(){ const factories = {}, cache = {};']
for path, source in modules.items():
    out.append(f'factories[{json.dumps(path)}] = function(require){{\n{source}\n}};')
out += ['function require(id){return cache[id] || (cache[id] = factories[id](require));}',
        'window.CIV_ART = Object.assign({},' + ','.join('require('+json.dumps(x)+')' for x in entries) + ');',
        '})();']
(ROOT/'dist/civ-art.js').write_text('\n'.join(out))
print(f'Bundled {len(modules)} attributed upstream modules')
