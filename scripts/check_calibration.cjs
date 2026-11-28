// Validate the coordinates the built HTML will actually use, including overrides.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const page = fs.readFileSync(process.argv[2] || path.join(root, 'dist/index.html'), 'utf8');
const scripts = Array.from(page.matchAll(/<script>([\s\S]*?)<\/script>/g), m => m[1]);
assert.equal(scripts.length, 3);
const context = vm.createContext({window: {}});
vm.runInContext(scripts[0], context);
vm.runInContext(scripts[1], context);
vm.runInContext(read('dist/basemap.js'), context);
const {MACAO_DATA: atlas, MACAO_GEO: geo, MACAO_CALIBRATION: ledger, MACAO_OFFICIAL: official,
       MACAO_TERMINALS: terminals, MacaoPolygons: poly} = context.window;
const byId = new Map(atlas.pois.map(p => [p.id, p]));
const originalCulture = JSON.parse(read('data/raw/heritage/official-30.json'));
assert.equal(new Set(ledger.places.map(r => r.id)).size, 54);
assert.equal(byId.size, 54);
assert.equal(originalCulture.length, 30);
const land = poly.prepare(geo.land.map(r => [r]));
const water = poly.prepare(geo.water.filter(r => r.length >= 4).map(r => [r]));
const radians = degrees => degrees * Math.PI / 180;
function distance(a, b) {
  const lat = radians(b[1] - a[1]), lon = radians(b[0] - a[0]);
  const arc = Math.sin(lat/2)**2 + Math.cos(radians(a[1])) * Math.cos(radians(b[1])) * Math.sin(lon/2)**2;
  return 6371008.8 * 2 * Math.asin(Math.sqrt(arc));
}
const types = {};
for (const row of ledger.places) {
  const p = byId.get(row.id), source = ledger.sources[row.source];
  assert.ok(source && p && row.record && row.anchor, row.id);
  assert.ok(/^https:\/\//.test(p.officialUrl) && p.officialUrl === (row.detailUrl || source.url), row.id);
  assert.ok(/^[a-f\d]{64}$/.test(source.sha256 || source.responseCanonicalSha256), row.id);
  assert.equal(JSON.stringify(p.coord), JSON.stringify(row.coord), row.id);
  assert.ok(Math.abs(distance(row.before, row.coord) - row.moveMeters) <= 0.051, row.id);
  const dry = poly.contains(land, p.coord) && !poly.contains(water, p.coord);
  assert.equal(dry ? 'land' : 'water', row.surface, row.id);
  types[row.basis] = (types[row.basis] || 0) + 1;
}
for (const h of originalCulture) {
  const p = byId.get(h.id);
  assert.ok(p.heritage && p.routeNumber === h.routeNumber);
  assert.equal(JSON.stringify(p.coord), JSON.stringify(h.coord));
}
assert.deepEqual(types, {'published-point':50, 'projected-point':2, 'linked-feature':1, 'derived-interior':1});
assert.equal(ledger.places.filter(r => r.moveMeters > 0).length, 22);
assert.equal(ledger.places.filter(r => r.surface === 'water').map(r => r.id).sort().join(','), 'ka-ho,outerferry');
for (const {id, ring} of terminals.features) {
  assert.ok(poly.contains(poly.prepare([[ring]]), byId.get(id).coord), id);
}
assert.equal(JSON.stringify(byId.get('union').coord), '[113.565285,22.136492]');
assert.ok(distance(byId.get('airport').coord, [113+35/60+29/3600, 22+8/60+58/3600]) < 0.1);
assert.ok(poly.contains(water, byId.get('ka-ho').coord));
const outer = [[0,0],[4,0],[4,4],[0,4],[0,0]], hole = [[1,1],[3,1],[3,3],[1,3],[1,1]];
const donut = poly.prepare([[outer, hole]]);
assert.ok(poly.contains(donut, [0.5,2]) && !poly.contains(donut, [2,2]));
if (official) {
  assert.ok(context.window.macaoBasemapTitle.includes(official.edition));
  assert.ok(page.includes('底图 · 土地工务局 SHP'));
} else {
  assert.ok(context.window.macaoBasemapTitle.includes('OpenStreetMap'));
}
console.log(JSON.stringify({places:54, heritage:30, changed:22, unchanged:32, types,
  basemap:context.window.macaoBasemapTitle, terminalFootprints:terminals.features.length}));
