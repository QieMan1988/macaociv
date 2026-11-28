// Regression checks for the reported hospital/water mismatch, using shipped data.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const H=require('../dist/hex-grid.js');
const context={window:{}};vm.createContext(context);
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
vm.runInContext(read('dist/data.js'),context);
const expectedVersion=context.window.MACAO_DATA.version;
for(const f of ['landmark-data.js','hospital-data.js','atlas-data.js','atlas-config.js'])vm.runInContext(read('dist/'+f),context);
const D=context.window.MACAO_DATA,M=context.window.MACAO_HOSPITAL,G=JSON.parse(read('dist/geo.json'));
const hospital=D.pois.find(p=>p.id==='union'),old=JSON.parse(read('research/hospital-land-20261128/source-audit.json')).originalPoint;
function inside(p,r){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
const surface=p=>G.land.some(r=>inside(p,r))&&!G.water.some(r=>inside(p,r));
const kx=111.32*Math.cos(22.163*Math.PI/180),project=p=>[(p[0]-113.555)*kx,(22.163-p[1])*111.32];
const cellId=H.cellAt(...project(hospital.coord)),center=H.center(cellId),centerCoord=[center[0]/kx+113.555,22.163-center[1]/111.32];
assert.equal(D.version,expectedVersion,'A supplement must not roll the app version back.');
assert.equal(JSON.stringify(hospital.coord),JSON.stringify(M.coord));
assert.ok(inside(hospital.coord,M.campus.g));
assert.ok(!inside(hospital.coord,M.reservoir.g));
assert.ok(surface(hospital.coord),'The actual hospital location must be land.');
assert.ok(surface(centerCoord),'The hospital marker’s hex center must also be land.');
assert.equal(context.window.MACAO_ATLAS.gridSamples[cellId][0],23);
assert.ok(inside(old,M.reservoir.g),'The reported wrong point is in the real reservoir.');
assert.ok(!surface(old),'The fix must preserve that actual water surface.');
for(const p of M.campus.g)assert.ok(surface(p),'The campus boundary must not cover existing water.');
const waterCenter=H.center(4564),waterCoord=[waterCenter[0]/kx+113.555,22.163-waterCenter[1]/111.32];
assert.ok(inside(waterCoord,M.reservoir.g)&&!surface(waterCoord));
assert.ok(D.sources.some(s=>s.id===hospital.source&&s.url===M.officialUrl));
assert.equal(D.pois.length,54);assert.equal(D.pois.filter(p=>p.heritage).length,30);
const flags=D.pois.filter(p=>!surface(p.coord)).map(p=>p.id);
assert.ok(!flags.includes('union'));
// These two coastal points predate this hospital fix; do not silently move them.
const coastalReview=flags.map(id=>({id,status:'separate shoreline-point review needed; unchanged in this fix'}));
const output={pass:true,appVersion:D.version,hospital:{coord:hospital.coord,hexId:cellId,hexLabel:H.label(cellId),center:centerCoord,pointSurface:'land',hexSurface:'land',statisticalDistrict:23},reservoir:{hexId:4564,hexSurface:'water',originalWrongPointStillWater:true},preserved:{places:54,heritage:30},coastalReview};
fs.writeFileSync(path.join(root,'research/hospital-land-20261128/spatial-check.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify(output,null,2));
