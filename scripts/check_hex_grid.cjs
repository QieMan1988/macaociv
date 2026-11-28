// Check actual atlas indices against the inverse lookup, including signed odd rows.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const H=require('../dist/hex-grid.js');
const root=path.resolve(__dirname,'..');
const context={window:{}};
vm.createContext(context);
for(const name of ['data.js','landmark-data.js','atlas-data.js'])vm.runInContext(fs.readFileSync(path.join(root,'dist',name),'utf8'),context);
const {MACAO_DATA:D,MACAO_ATLAS:A}=context.window;
assert.equal(A.gridSamples.length,H.COLS*H.ROWS);
let checks=0;
const cameras=[{scale:18,tx:682,ty:442},{scale:337.5,tx:-1103.4,ty:2561.7},{scale:900,tx:224.25,ty:-557.25}];
for(let row=-49;row<=48;row++)for(let col=-35;col<=37;col++){
 const id=(row+49)*73+col+35;
 const x=Math.sqrt(3)*.16*(col+.5*(row&1)),y=1.5*.16*row;
 assert.deepEqual(H.center(id),[x,y]);
 assert.equal(H.cellAt(x,y),id);checks++;
 for(let k=0;k<6;k++){
  const a=(60*k-30)*Math.PI/180,b=(60*(k+1)-30)*Math.PI/180;
  // Almost at a vertex, then almost at the midpoint of each edge.
  for(const [dx,dy] of [[Math.cos(a)*.16*.999,Math.sin(a)*.16*.999],[(Math.cos(a)+Math.cos(b))*.08*.999,(Math.sin(a)+Math.sin(b))*.08*.999]]){
   assert.equal(H.cellAt(x+dx,y+dy),id,`interior of ${id}`);checks++;
  }
 }
 for(const cam of cameras){assert.equal(H.fromScreen(x*cam.scale+cam.tx,y*cam.scale+cam.ty,cam),id);checks++;}
}
for(const [x,y] of [[-30,0],[30,0],[0,-30],[0,30],[NaN,0],[0,Infinity]])assert.equal(H.cellAt(x,y),-1);
assert.equal(H.fromScreen(0,0,{scale:0,tx:0,ty:0}),-1);
assert.equal(H.parse('0'),0);assert.equal(H.parse('7153'),7153);
for(const raw of [null,undefined,'','-1','7154','2.5','1e2','NaN','Infinity','1junk'])assert.equal(H.parse(raw),-1);
assert.equal(H.label(0),'H0001');assert.equal(H.label(7153),'H7154');
assert.equal(D.pois.filter(p=>p.heritage).length,30);
assert.equal(D.pois.length,54);
const airport=D.pois.find(p=>p.id==='airport');
assert.ok(Math.abs(airport.coord[0]-113.5913888889)<1e-8);
assert.ok(Math.abs(airport.coord[1]-22.1494444444)<1e-8);
console.log(JSON.stringify({pass:true,cells:A.gridSamples.length,geometricAssertions:checks,cameras:cameras.length,invalidAndBoundaryInputs:'passed',heritage:30,places:54,airportARP:'preserved'},null,2));
