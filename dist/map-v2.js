/* Macao integration of usaciv MIT art. Art size is decorative; numerical lenses use census data only. */
window.createMacaoMap=function(geo,data,onSelect){
 'use strict';
 const A=window.MACAO_ATLAS,ART=window.CIV_ART,fields=window.MACAO_FIELDS,HX=window.MACAO_HEX;
 const canvas=document.getElementById('map'),ctx=canvas.getContext('2d',{alpha:false}),wrap=document.getElementById('map-wrap'),tip=document.getElementById('map-tooltip');
 const R=HX.R,SQ=Math.sqrt(3),KX=111.32*Math.cos(22.163*Math.PI/180),KY=111.32,cols=HX.COLS,rows=HX.ROWS;
 let w=1,h=1,dpr=1,fit=1,scale=1,zoom=1,center=[0,0],tx=0,ty=0,lens='all',selected=null,districtSelected=0,highlight=0,range=null,selectedSet=null,needsFrame=false,drag=null,pinch=null,notifyTimer,hoverCell=-1,selectedCell=-1,pendingTap=null,lastTap=null;
 const layers={roads:true,rail:true,buildings:true,pois:true,borders:false,gateways:true,wonders:true};
 const pointers=new Map(),hits=[],cells=[],clusters=new Map(),districtMap=new Map(A.districts.map(d=>[d.id,d]));
 const project=([lon,lat])=>[(lon-113.555)*KX,(22.163-lat)*KY],unproject=([x,y])=>[x/KX+113.555,22.163-y/KY];
 const pxy=p=>{const q=project(p);return[q[0]*scale+tx,q[1]*scale+ty]};
 const inside=(p,ring)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
 const bb=g=>[Math.min(...g.map(v=>v[0])),Math.min(...g.map(v=>v[1])),Math.max(...g.map(v=>v[0])),Math.max(...g.map(v=>v[1]))];
 const inBox=(p,b)=>p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3];
 const official=window.MACAO_OFFICIAL, polygons=window.MacaoPolygons;
 const landPolys=polygons.prepare(official?official.layers.land:geo.land.map(r=>[r]));
 const waterPolys=polygons.prepare(official?official.layers.water:geo.water.filter(r=>r.length>=4).map(r=>[r]));
 const officialDetail=official?Object.fromEntries(Object.entries(official.layers)
   .filter(([name])=>!['land','water'].includes(name)).map(([name,rings])=>[name,polygons.prepare(rings)])):null;
 const terminalPolys=polygons.prepare(window.MACAO_TERMINALS.features.map(item=>[item.ring]));
 const medical=window.MACAO_HOSPITAL;
 const air=window.MACAO_AIRPORT,airFeatures=air.features.map(f=>({...f,projected:f.g.map(project),bbox:bb(f.g)}));
 function segmentDistance(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
 function inAirfield(p){const q=project(p);return airFeatures.some(f=>((f.kind==='apron'||f.kind==='terminal')&&inBox(p,f.bbox)&&inside(p,f.g))||f.projected.slice(1).some((v,i)=>segmentDistance(q,f.projected[i],v)<(f.kind==='runway'?.24:.17)));}
 const inRegion=p=>geo.region.some(poly=>inside(p,poly[0])&&!poly.slice(1).some(r=>inside(p,r)));
 function districtAt(p){for(const d of A.districts){if(inBox(p,d.bbox)&&d.rings.filter(r=>inside(p,r)).length%2)return d;}return null;}
 const hash=(a,s=0)=>{let z=Math.imul(a+1,374761393)+Math.imul(s+1,668265263);z=Math.imul(z^(z>>>13),1274126177);return((z^(z>>>16))>>>0)/4294967296;};
 for(let row=-49;row<=48;row++)for(let col=-35;col<=37;col++){
  const i=cells.length,[x,y]=HX.center(i),p=unproject([x,y]);
  const land=polygons.contains(landPolys,p)&&!polygons.contains(waterPolys,p),s=A.gridSamples[i],own=land&&(Boolean(official)||inRegion(p)||s[0]>0),green=s[2]/9,elev=s[1];
  const scenicHill=(((p[0]-113.569)/.014)**2+((p[1]-22.122)/.011)**2<1)||(((p[0]-113.569)/.008)**2+((p[1]-22.1595)/.007)**2<1)||(((p[0]-113.5485)/.0048)**2+((p[1]-22.1585)/.005)**2<1)||(((p[0]-113.5488)/.0025)**2+((p[1]-22.1969)/.003)**2<1);
  // Coarse scenic hill footprints only guide decorative vegetation, never a forest-area statistic.
  const wooded=official?polygons.contains(officialDetail.green,p):green>=.22||(scenicHill&&elev>30);
  const kind=inAirfield(p)?'airport':wooded?'wood':own?'urban':'context';
  cells.push({id:i,x,y,p,land,own,kind,district:s[0],elev,green});
 }
 const grid={R,cols,rows,size:cells.length,W:SQ*R,H:2*R,cx:i=>cells[i].x,cy:i=>cells[i].y,corners:Array.from({length:6},(_,k)=>[R*Math.cos((60*k-30)*Math.PI/180),R*Math.sin((60*k-30)*Math.PI/180)]),neighbour(i,d){const row=Math.floor(i/cols),col=i%cols,odd=(row-49)&1,offsets=odd?[[1,0],[1,1],[0,1],[-1,0],[0,-1],[1,-1]]:[[1,0],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]],v=offsets[d],r=row+v[1],c=col+v[0];return r>=0&&r<rows&&c>=0&&c<cols?r*cols+c:-1;}};
 const world={grid,cover:cells.map(c=>c.kind==='wood'?3:c.kind==='airport'?5:c.own?9:5),water:cells.map(c=>!c.land),relief:cells.map(c=>c.own&&c.kind==='wood'?(c.elev>135?2:c.elev>35?1:0):0),raw:{elev:cells.map(c=>c.elev||0),owner:cells.map(c=>c.own?0:-2),margin:0},cityByCell:new Map()};
 // Upstream chooses illustration classes with a population-shaped argument. These fixed art records are NOT statistics.
 for(const c of cells)if(c.own&&c.kind==='urban'&&hash(c.id,7)>.58)world.cityByCell.set(c.id,{id:'art-'+c.id,name:'装饰城市模型',population:550000,capital:false,decorative:true});
 const emptyCityMap=new Map();
 const viewBounds=()=>{const advisor=document.body.classList.contains('advisor-open'),detail=document.getElementById('detail-panel').classList.contains('is-open'),city=document.body.classList.contains('city-open'),small=innerWidth<=850,b={left:!small&&advisor?435:20,right:!small?(city?420:detail?405:20):20,top:small?100:35,bottom:innerWidth<651?105:80};if(small){const base=wrap.getBoundingClientRect();for(const id of ['advisor-panel','detail-panel','city-panel']){const el=document.getElementById(id);if(!el||el.hidden||(id==='detail-panel'&&!detail))continue;const r=el.getBoundingClientRect();if(r.width>w*.8&&r.top>base.top+30)b.bottom=Math.max(b.bottom,base.bottom-r.top+12);}}return b;};
 function transform(){const b=viewBounds();scale=fit*zoom;tx=b.left+(w-b.left-b.right)/2-center[0]*scale;ty=b.top+(h-b.top-b.bottom)/2-center[1]*scale;}
 function resize(){const b=wrap.getBoundingClientRect();w=b.width;h=b.height;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+'px';canvas.style.height=h+'px';fit=Math.max(18,Math.min((w-40)/8.2,(h-(w<651?140:110))/12.6));transform();redraw();}
 function pathLine(points,close=false){ctx.beginPath();points.forEach((p,i)=>{const a=pxy(p);i?ctx.lineTo(...a):ctx.moveTo(...a)});if(close)ctx.closePath();}
 function landPath(){ctx.beginPath();for(const poly of landPolys)polygons.append(ctx,poly.rings,pxy);}
 function visibleBox(){
   const left=unproject([-tx/scale,-ty/scale]),right=unproject([(w-tx)/scale,(h-ty)/scale]);
   return [left[0],right[1],right[0],left[1]];
 }
 function detailedBase(){
   const viewport=visibleBox();
   if(official){
     if(layers.roads){
       polygons.paint(ctx,officialDetail.roads,pxy,'#c7c5a7',null,viewport);
       polygons.paint(ctx,officialDetail.bridges,pxy,'#dfcfa1',null,viewport);
     }
     if(layers.buildings && zoom>=1.65){
       ctx.lineWidth=.45;
       polygons.paint(ctx,officialDetail.buildings,pxy,'#d0c29f','#797c69',viewport);
       polygons.paint(ctx,officialDetail.towers,pxy,'#cbb68e','#797c69',viewport);
     }
   }else if(layers.buildings && (zoom>=1.4 || ['outerferry','taipaferry'].includes(selected))){
     ctx.lineWidth=.9;polygons.paint(ctx,terminalPolys,pxy,'#c7bfa1','#687f72',viewport);
   }
 }
 function districtPath(d){ctx.beginPath();for(const r of d.rings){r.forEach((p,i)=>{const q=pxy(p);i?ctx.lineTo(...q):ctx.moveTo(...q)});ctx.closePath();}}
 function hex(x,y,r){ctx.beginPath();for(let k=0;k<6;k++){const a=(60*k-30)*Math.PI/180,q=[x+r*Math.cos(a),y+r*Math.sin(a)];k?ctx.lineTo(...q):ctx.moveTo(...q);}ctx.closePath();}
 function roundRect(x,y,a,b,r=2){ctx.beginPath();ctx.roundRect(x,y,a,b,r);}
 function house(x,y,s,tall,n){ctx.fillStyle='#b8b69b';ctx.fillRect(x,y-s*(tall?2:1),s,s*(tall?2:1));ctx.fillStyle='#747d6c';ctx.fillRect(x+s,y-s*(tall?2:1),s*.35,s*(tall?2:1));ctx.fillStyle='#d9ccb0';ctx.fillRect(x,y-s*(tall?2:1)-1,s,2);}
 function tree(x,y,s){ctx.fillStyle='#44754c';ctx.beginPath();ctx.ellipse(x,y-s*.8,s*.5,s,0,0,Math.PI*2);ctx.fill();}
  function ornament(x,y,s,type,col){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.lineJoin='round';ctx.lineCap='round';
    ctx.fillStyle='#091f2c55';ctx.beginPath();ctx.ellipse(3,3,17,5,0,0,7);ctx.fill();
    ctx.strokeStyle='#425443';ctx.lineWidth=1;
    if(type==='tower'){
      ctx.fillStyle='#d2c49e';ctx.beginPath();ctx.moveTo(-3,2);ctx.lineTo(-1,-24);ctx.lineTo(1,-24);ctx.lineTo(3,2);ctx.closePath();ctx.fill();
      ctx.fillStyle='#eee3bf';ctx.beginPath();ctx.ellipse(0,-23,8,4,0,0,7);ctx.fill();ctx.fillStyle='#8a8f78';ctx.fillRect(-5,-24,10,3);ctx.strokeStyle='#e0d1a8';ctx.beginPath();ctx.moveTo(0,-30);ctx.lineTo(0,-40);ctx.stroke();
    }else if(type==='ruins'||type==='heritage'){
      ctx.fillStyle='#c7b49a';ctx.beginPath();ctx.moveTo(-16,1);ctx.lineTo(-16,-16);ctx.lineTo(-9,-16);ctx.lineTo(-9,-25);ctx.lineTo(-3,-25);ctx.lineTo(0,-31);ctx.lineTo(4,-25);ctx.lineTo(10,-25);ctx.lineTo(10,-16);ctx.lineTo(16,-16);ctx.lineTo(16,1);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#536151';ctx.fillRect(-3,-10,6,11);for(const xx of [-10,0,10]){ctx.fillRect(xx-1,-19,2,4);}
      ctx.strokeStyle='#e3d1ad';for(const yy of [-4,-13,-22]){ctx.beginPath();ctx.moveTo(-14,yy);ctx.lineTo(14,yy);ctx.stroke();}
    }else if(type==='temple'){
      ctx.fillStyle='#c2ad82';ctx.fillRect(-10,-17,20,18);ctx.fillStyle='#56674e';ctx.fillRect(-3,-9,6,10);
      for(const yy of [-18,-8]){ctx.fillStyle='#805b49';ctx.beginPath();ctx.moveTo(-15,yy+3);ctx.quadraticCurveTo(-5,yy+1,0,yy-6);ctx.quadraticCurveTo(5,yy+1,15,yy+3);ctx.closePath();ctx.fill();ctx.strokeStyle='#b79b64';ctx.stroke();}
    }else if(type==='lighthouse'){
      ctx.fillStyle='#ded8b8';ctx.beginPath();ctx.moveTo(-5,2);ctx.lineTo(-4,-25);ctx.lineTo(4,-25);ctx.lineTo(6,2);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#925f49';ctx.beginPath();ctx.moveTo(-6,-25);ctx.lineTo(0,-32);ctx.lineTo(6,-25);ctx.closePath();ctx.fill();ctx.fillStyle='#475b57';ctx.fillRect(-2,-23,4,5);
    }else if(type==='resort'){
      house(-18,1,11,true,.8);house(0,2,11,true,.45);ctx.fillStyle='#d5b265';ctx.fillRect(-15,-29,7,3);ctx.fillRect(3,-25,7,3);ctx.fillStyle='#dbcc9f';ctx.beginPath();ctx.moveTo(-3,2);ctx.lineTo(-3,-11);ctx.quadraticCurveTo(0,-17,3,-11);ctx.lineTo(3,2);ctx.closePath();ctx.fill();
    }else if(type==='hospital'){
      house(-13,2,16,true,.35);ctx.fillStyle='#c6756d';ctx.fillRect(-7,-18,4,12);ctx.fillRect(-11,-14,12,4);
    }else if(type==='university'){
      ctx.fillStyle='#d4c5a2';ctx.fillRect(-15,-15,30,17);ctx.fillStyle='#8e7460';ctx.beginPath();ctx.moveTo(-18,-15);ctx.lineTo(0,-24);ctx.lineTo(18,-15);ctx.closePath();ctx.fill();ctx.strokeStyle='#6a7664';for(let a=-11;a<14;a+=7){ctx.beginPath();ctx.moveTo(a,-12);ctx.lineTo(a,0);ctx.stroke();}
    }else if(type==='plane'){
      ctx.fillStyle='#d4d9ca';ctx.beginPath();ctx.moveTo(1,-26);ctx.lineTo(5,-22);ctx.lineTo(5,-9);ctx.lineTo(20,-2);ctx.lineTo(19,2);ctx.lineTo(5,-2);ctx.lineTo(5,6);ctx.lineTo(10,10);ctx.lineTo(10,12);ctx.lineTo(1,9);ctx.lineTo(-8,12);ctx.lineTo(-8,10);ctx.lineTo(-3,6);ctx.lineTo(-3,-2);ctx.lineTo(-17,2);ctx.lineTo(-18,-2);ctx.lineTo(-3,-9);ctx.lineTo(-3,-22);ctx.closePath();ctx.fill();ctx.stroke();
    }else if(type==='ferry'){
      ctx.fillStyle='#d4d5bb';ctx.fillRect(-10,-10,20,9);ctx.fillStyle='#7da2a4';ctx.fillRect(-6,-13,11,5);ctx.fillStyle='#62777b';ctx.beginPath();ctx.moveTo(-18,-1);ctx.lineTo(17,-1);ctx.lineTo(9,7);ctx.lineTo(-12,7);ctx.closePath();ctx.fill();ctx.strokeStyle='#d1cb9e';ctx.stroke();
    }else if(type==='gate'){
      ctx.fillStyle='#b9b897';ctx.fillRect(-15,-13,9,15);ctx.fillRect(7,-13,9,15);ctx.fillRect(-15,-17,31,5);ctx.fillStyle='#727d6a';ctx.fillRect(-12,-10,3,4);ctx.fillRect(10,-10,3,4);ctx.strokeStyle='#ddc682';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-17,-17);ctx.lineTo(18,-17);ctx.stroke();
    }else if(type==='tree'||type==='water'||type==='beach'){
      if(type==='beach'){ctx.fillStyle='#ddc58c';ctx.beginPath();ctx.ellipse(0,1,17,5,-.2,0,7);ctx.fill();ctx.strokeStyle='#b87b5f';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-17);ctx.stroke();ctx.fillStyle='#d1b37b';ctx.beginPath();ctx.arc(0,-17,9,Math.PI,0);ctx.fill();}
      else{tree(-7,0,12,.5);tree(6,1,14,.8);if(type==='water'){ctx.strokeStyle='#8fc2c6';ctx.beginPath();ctx.moveTo(-17,5);ctx.quadraticCurveTo(-4,10,14,4);ctx.stroke();}}
    }else{house(-12,1,14,false,.7);house(2,3,10,false,.2);}
    ctx.restore();
  }

 const quant=()=>fields.find(f=>f.id===lens);
 function value(c,f=quant()){if(!f)return null;return f.key==='elevation'?c.elev:districtMap.get(c.district)?.[f.key]??null;}
 function extent(f=quant()){if(!f)return[0,1];const v=f.key==='elevation'?cells.filter(c=>c.own&&c.elev!==null).map(c=>c.elev):A.districts.map(d=>d[f.key]).filter(Number.isFinite);return[Math.min(...v),Math.max(...v)];}
 function matches(d){if(selectedSet&&!selectedSet.has(d?.id))return false;if(!range)return true;const f=quant();if(!f||f.key==='elevation')return true;return d&&Number.isFinite(d[f.key])&&d[f.key]>=range[0]&&d[f.key]<=range[1];}
 function metricColor(v,f=quant(),limits=extent(f)){if(v==null)return'#65777b';let [lo,hi]=limits,t=f?.key==='density'?(Math.log1p(v)-Math.log1p(lo))/(Math.log1p(hi)-Math.log1p(lo)):(v-lo)/(hi-lo||1);t=Math.max(0,Math.min(1,t));const a=[55,96,112],b=[93,165,149],c=[234,194,101],p=t<.5?a:b,q=t<.5?b:c,u=t<.5?t*2:(t-.5)*2;return`rgb(${p.map((x,i)=>Math.round(x+(q[i]-x)*u)).join(',')})`;}
 function baseColor(c){const n=hash(c.id,12);if(!c.own)return n>.5?'#576b6a':'#536867';if(c.kind==='wood')return['#6e9757','#7a9b5f','#849f61','#72985d'][Math.floor(n*4)];if(c.kind==='airport')return'#a9a68a';return['#9ba577','#a7ac83','#a2a777','#969f75'][Math.floor(n*4)];}
 function lines(){
  if(layers.roads&&!official){ctx.lineCap='round';ctx.lineJoin='round';for(const road of geo.roads){if(road.kind==='secondary'&&zoom<1.6&&!road.bridge)continue;const own=inRegion(road.g[Math.floor(road.g.length/2)]);if(!own&&!road.bridge&&zoom<1.3)continue;pathLine(road.g);ctx.strokeStyle=road.bridge?'#404c4b':own?'#616b51a0':'#84928a18';ctx.lineWidth=road.bridge?Math.min(5,2.4*zoom):1.2;ctx.stroke();ctx.strokeStyle=road.bridge?'#e0d4ad':own?'#d5cfa878':'#84928a25';ctx.lineWidth=road.bridge?Math.min(3.5,1.5*zoom):.6;ctx.stroke();}}
  if(layers.rail)for(const route of geo.rail){pathLine(route.g);ctx.strokeStyle='#122c31';ctx.lineWidth=Math.min(5,2*zoom)+1.5;ctx.stroke();ctx.setLineDash(route.tunnel?[4,3]:[]);ctx.strokeStyle=route.name.includes('橫琴')?'#e0a28f':route.name.includes('石排灣')?'#c2a5de':'#abddad';ctx.lineWidth=Math.min(4,1.7*zoom);ctx.stroke();ctx.setLineDash([]);}
 }
 function airportGeometry(){
  ctx.save();ctx.globalAlpha=quant()?.55:1;ctx.lineJoin='round';ctx.lineCap='butt';
  for(const f of airFeatures.filter(f=>f.kind==='apron')){pathLine(f.g,true);ctx.fillStyle='#bab7a0';ctx.fill();ctx.strokeStyle='#777e69';ctx.lineWidth=.7;ctx.stroke();}
  for(const f of airFeatures.filter(f=>f.kind==='taxiway')){pathLine(f.g);ctx.strokeStyle='#737c75';ctx.lineWidth=Math.max(1.5,.025*scale);ctx.stroke();if(zoom>2){ctx.strokeStyle='#e8ca7c';ctx.lineWidth=.65;ctx.stroke();}}
  for(const f of airFeatures.filter(f=>f.kind==='runway')){pathLine(f.g);ctx.strokeStyle='#b8b9a7';ctx.lineWidth=Math.max(6,.075*scale);ctx.stroke();ctx.strokeStyle='#525f5b';ctx.lineWidth=Math.max(3.5,.045*scale);ctx.stroke();if(f.ref==='16/34'){ctx.setLineDash([Math.max(2,.045*scale),Math.max(2,.04*scale)]);ctx.strokeStyle='#f4e8c6';ctx.lineWidth=Math.max(.8,.003*scale);ctx.stroke();ctx.setLineDash([]);}}
  for(const f of airFeatures.filter(f=>f.kind==='terminal')){pathLine(f.g,true);ctx.fillStyle='#d3c99d';ctx.fill();ctx.strokeStyle='#556654';ctx.lineWidth=1.4;ctx.stroke();}
  if(zoom>2.1&&layers.gateways&&layers.pois&&!quant()){
   const [x,y]=pxy(air.terminal);ctx.fillStyle='#f5dda0';ctx.strokeStyle='#19383e';ctx.lineWidth=3;ctx.font='600 11px "Microsoft YaHei",sans-serif';ctx.textAlign='right';ctx.strokeText('客运大楼',x-10,y-8);ctx.fillText('客运大楼',x-10,y-8);ctx.beginPath();ctx.arc(x,y,3,0,7);ctx.fill();
  }ctx.restore();
 }
 function medicalGeometry(){
  // A verified campus footprint is a land-use overlay, never a water-mask override.
  if(!medical)return;ctx.save();pathLine(medical.campus.g,true);
  if(!quant()){ctx.fillStyle='#b8bea0';ctx.fill();}
  ctx.strokeStyle=quant()?'#e6e1b480':'#dae0b4';ctx.lineWidth=zoom>2?1.5:.8;ctx.stroke();ctx.restore();
 }
 function reservoirName(){
  if(!medical||quant()||zoom<3.2)return;const [x,y]=pxy(medical.reservoir.labelPoint);
  if(x<15||x>w-15||y<15||y>h-15)return;ctx.save();ctx.textAlign='center';ctx.font='11px "Microsoft YaHei",sans-serif';ctx.strokeStyle='#244f61';ctx.lineWidth=3;ctx.strokeText(medical.reservoir.name,x,y);ctx.fillStyle='#d3e5d2';ctx.fillText(medical.reservoir.name,x,y);ctx.restore();
 }
 function decorations(visible){if(!layers.buildings||(official&&zoom>=1.65))return;ctx.save();ctx.translate(tx,ty);ctx.scale(scale,scale);ctx.globalAlpha=quant()?.5:1;ART.drawTerrainGlyphs(ctx,visible,world,{Rpx:R*scale,s:scale,bridges:true});for(const i of visible){const c=cells[i],city=world.cityByCell.get(i);if(city&&!ART.cityIsDot(city,R*scale))ART.drawCityTile(ctx,city,c.x,c.y,R,{Rpx:R*scale,s:scale,stateColor:[125,151,107],seed:i});}ctx.restore();}
 const overlaps=(a,b)=>a.x<b.x+b.w+5&&a.x+a.w>b.x-5&&a.y<b.y+b.h+5&&a.y+a.h>b.y-5;
 function banner(p,label,badge,color,occupied,strong=false){
  const[x,y]=pxy(p),font=w<650?11:12;ctx.font=`600 ${font}px "Microsoft YaHei",sans-serif`;const tw=ctx.measureText(label).width+34+(badge?28:0),th=27;
  const b=viewBounds(),minx=w>850?b.left:7,maxx=w-(w>850?b.right:7);const candidates=[{x:x-tw/2,y:y-43},{x:x+17,y:y-17},{x:x-tw-17,y:y-17},{x:x-tw/2,y:y+18},{x:x-tw/2,y:y-70}];
  let rect=candidates.map(q=>({...q,w:tw,h:th})).find(q=>q.x>minx&&q.x+tw<maxx&&q.y>8&&q.y+th<h-75&&!occupied.some(o=>overlaps(q,o)));
  if(!rect&&strong)rect={x:Math.max(minx+2,Math.min(maxx-tw-2,x-tw/2)),y:Math.max(15,y-43),w:tw,h:th};if(!rect)return null;occupied.push(rect);
  ctx.strokeStyle='#d6c27b95';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(Math.max(rect.x+8,Math.min(rect.x+tw-8,x)),rect.y+th);ctx.stroke();
  ctx.shadowColor='#07181f';ctx.shadowBlur=5;ctx.shadowOffsetY=2;roundRect(rect.x,rect.y,tw,th,1);let g=ctx.createLinearGradient(0,rect.y,0,rect.y+th);g.addColorStop(0,'#7a764d');g.addColorStop(.12,'#454d38');g.addColorStop(.55,strong?'#53624a':'#394832');g.addColorStop(1,'#25382d');ctx.fillStyle=g;ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.strokeStyle=strong?'#ffe7a1':'#d4b96d';ctx.lineWidth=1.4;ctx.stroke();ctx.strokeStyle='#f0d58b66';ctx.lineWidth=.6;ctx.strokeRect(rect.x+2,rect.y+2,tw-4,th-4);
  let off=0;if(badge){ctx.fillStyle=color;ctx.fillRect(rect.x+3,rect.y+3,27,th-6);ctx.font='bold 10px Georgia';ctx.fillStyle='#172b2b';ctx.textAlign='center';ctx.fillText(badge,rect.x+16,rect.y+18);off=28;}
  ctx.font=`600 ${font}px "Microsoft YaHei",sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f4e9bc';ctx.fillText(label,rect.x+(tw+off)/2,rect.y+th/2+.5);ctx.textBaseline='alphabetic';return rect;
 }
 function labels(){hits.length=0;clusters.clear();const occupied=[],f=quant(),hud=document.getElementById('heritage-map-status');if(hud&&!hud.hidden){const r=hud.getBoundingClientRect(),base=wrap.getBoundingClientRect();occupied.push({x:r.left-base.left,y:r.top-base.top,w:r.width,h:r.height});}
  if(f||layers.borders){const ds=[...A.districts].sort((a,b)=>(b.id===districtSelected?1e9:b.population)-(a.id===districtSelected?1e9:a.population));let count=0;for(const d of ds){if(!matches(d))continue;if(count>(w<650?5:10)&&d.id!==districtSelected)continue;const q=pxy(d.center);if(q[0]<-30||q[0]>w+30||q[1]<0||q[1]>h)continue;const label=d.name.replace('及','·').replace('区',''),v=f&&f.key!=='elevation'?d[f.key]:d.population,badge=f&&f.unit==='%'?Math.round(v)+'%':v>=1e4?(v/1e4).toFixed(1)+'万':Math.round(v).toLocaleString();const r=banner(d.center,label,badge,'#bcd39a',occupied,d.id===districtSelected||d.id===highlight);if(r){hits.push({...r,id:'district:'+d.id});count++;}}}
  const ps=[...data.pois].sort((a,b)=>(b.id===selected?100:b.priority)-(a.id===selected?100:a.priority));
  const heritageMode=!f&&(lens==='all'||lens==='culture')&&layers.pois&&layers.wonders,grouped=new Set(),groups=[];
  if(heritageMode){for(const p of ps.filter(p=>p.category==='culture')){const [x,y]=pxy(p.coord);if(x<0||x>w||y<0||y>h)continue;const g=p.id!==selected?groups.find(g=>g.items[0].id!==selected&&Math.hypot(g.x-x,g.y-y)<38):null;if(g){g.items.push(p);g.x=g.items.reduce((s,p)=>s+pxy(p.coord)[0],0)/g.items.length;g.y=g.items.reduce((s,p)=>s+pxy(p.coord)[1],0)/g.items.length;}else groups.push({x,y,items:[p]});}
   for(const g of groups)if(g.items.length>1){g.items.forEach(p=>grouped.add(p.id));const picked=data.pois.find(p=>p.id===selected);if(picked){const [x,y]=pxy(picked.coord),dx=g.x-x,dy=g.y-y,dist=Math.hypot(dx,dy);if(dist<45){g.anchor=[g.x,g.y];g.x=x+(dist>1?dx/dist:1)*48;g.y=y+(dist>1?dy/dist:0)*48;}}}
  }
  for(const p of ps){if(grouped.has(p.id)||!layers.pois||(p.category==='culture'&&!layers.wonders)||(p.category==='transit'&&!layers.gateways))continue;const[x,y]=pxy(p.coord);if(x<-45||x>w+45||y<-50||y>h+30)continue;const match=lens==='all'||f||p.category===lens||p.id===selected;ctx.globalAlpha=match?(f?.45:1):.18;const col=data.lenses.find(l=>l.id===p.category)?.color||'#dac588';if(layers.buildings&&(zoom>1.45||p.priority>=9)&&!(heritageMode&&p.category==='culture'&&zoom<4))ornament(x,y,Math.min(1.45,Math.max(.55,scale/78)),p.symbol,col);const numbered=heritageMode&&p.heritage;ctx.beginPath();ctx.arc(x,y,numbered?10:p.id===selected?5:3,0,Math.PI*2);ctx.fillStyle=numbered?'#334a39':col;ctx.fill();ctx.strokeStyle=numbered?'#e6c67f':'#263b38';ctx.lineWidth=p.id===selected?2.3:1.3;ctx.stroke();if(numbered){ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffe3a6';ctx.fillText(p.routeNumber,x,y+.5);ctx.textBaseline='alphabetic';}hits.push({x:x-12,y:y-20,w:24,h:34,id:p.id});ctx.globalAlpha=1;}
  for(const g of groups.filter(g=>g.items.length>1)){const id='cluster:'+g.items.map(p=>p.id).join(',');clusters.set(id,g.items);if(g.anchor){ctx.beginPath();ctx.moveTo(...g.anchor);ctx.lineTo(g.x,g.y);ctx.strokeStyle='#dbc88590';ctx.lineWidth=.8;ctx.stroke();}ctx.beginPath();ctx.arc(g.x,g.y,17,0,Math.PI*2);ctx.fillStyle='#233f36';ctx.fill();ctx.strokeStyle='#e4c37b';ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.arc(g.x,g.y,13,0,7);ctx.strokeStyle='#b69b6660';ctx.lineWidth=1;ctx.stroke();ctx.font='bold 12px sans-serif';ctx.fillStyle='#ffe4a4';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('×'+g.items.length,g.x,g.y+.5);ctx.textBaseline='alphabetic';occupied.push({x:g.x-19,y:g.y-19,w:38,h:38});hits.push({x:g.x-21,y:g.y-21,w:42,h:42,id});}
  const picked=heritageMode?ps.find(p=>p.id===selected&&p.heritage):null;if(picked){const[x,y]=pxy(picked.coord);ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fillStyle='#2b4435';ctx.fill();ctx.strokeStyle='#ffe5a0';ctx.lineWidth=2.5;ctx.stroke();ctx.fillStyle='#ffe5a0';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(picked.routeNumber,x,y+.5);ctx.textBaseline='alphabetic';occupied.push({x:x-14,y:y-14,w:28,h:28});hits.push({x:x-14,y:y-14,w:28,h:28,id:picked.id});}
  let shown=0;for(const p of ps){if(grouped.has(p.id)||!layers.pois||f||(p.category==='culture'&&!layers.wonders)||(p.category==='transit'&&!layers.gateways))continue;if(lens!=='all'&&p.category!==lens&&p.id!==selected)continue;if(lens==='all'&&zoom<1.5&&p.priority<8&&p.id!==selected)continue;if(lens!=='culture'&&shown>(w<650?5:12)&&p.id!==selected)continue;const q=pxy(p.coord);if(q[0]<-30||q[0]>w+30||q[1]<0||q[1]>h)continue;const r=banner(p.coord,p.name,'',null,occupied,p.id===selected);if(r){hits.push({...r,id:p.id});shown++;}}
  if(lens==='culture')for(const g of groups.filter(g=>g.items.length>1)){const coord=unproject([(g.x-tx)/scale,(g.y-ty)/scale]),id='cluster:'+g.items.map(p=>p.id).join(','),r=banner(coord,g.items[0].name+' · '+g.items.length+'处','',null,occupied);if(r)hits.push({...r,id});}
  const status=document.getElementById('heritage-map-status');if(status){status.hidden=lens!=='culture';if(lens==='culture'){const b=viewBounds(),visible=data.pois.filter(p=>p.heritage&&layers.pois&&layers.wonders).filter(p=>{const [x,y]=pxy(p.coord);return x>b.left&&x<w-b.right&&y>b.top&&y<h-b.bottom;}).length;status.querySelector('span').textContent=!layers.pois||!layers.wonders?'文化标记已隐藏 · 完整清单仍可查看':`世遗 30 / 30 已收录 · 当前视野 ${visible} 处`;}}
 }
 function geographicNames(){ctx.textAlign='center';for(const[name,en,p] of [['澳 门 半 岛','MACAO PENINSULA',[113.55,22.221]],['氹 仔','TAIPA',[113.563,22.175]],['路 氹','COTAI',[113.571,22.147]],['路 环','COLOANE',[113.568,22.111]],['横 琴','HENGQIN',[113.525,22.157]],['珠 海','ZHUHAI',[113.515,22.22]]]){const[x,y]=pxy(p);ctx.font='500 15px "Songti SC",serif';ctx.strokeStyle='#17333bc0';ctx.lineWidth=3;ctx.strokeText(name,x,y);ctx.fillStyle='#ebe3b8b0';ctx.fillText(name,x,y);ctx.font='8px Georgia';ctx.fillStyle='#d9deb087';ctx.fillText(en,x,y+14);}}
 function miniMap(){const mini=document.getElementById('minimap');if(!mini)return;const m=mini.getContext('2d'),mw=mini.width,mh=mini.height,B=[113.505,22.105,113.61,22.232],fx=p=>[(p[0]-B[0])/(B[2]-B[0])*mw,(B[3]-p[1])/(B[3]-B[1])*mh];m.fillStyle='#102f40';m.fillRect(0,0,mw,mh);polygons.paint(m,landPolys,fx,'#748e66');polygons.paint(m,waterPolys,fx,'#102f40');const tl=fx(unproject([-tx/scale,-ty/scale])),br=fx(unproject([(w-tx)/scale,(h-ty)/scale]));m.strokeStyle='#ebd287';m.lineWidth=1.5;m.strokeRect(tl[0],tl[1],br[0]-tl[0],br[1]-tl[1]);mini.onclick=e=>{const r=mini.getBoundingClientRect(),p=[B[0]+(e.clientX-r.left)/r.width*(B[2]-B[0]),B[3]-(e.clientY-r.top)/r.height*(B[3]-B[1])];focus(p,zoom);};}
 function paint(){needsFrame=false;ctx.setTransform(dpr,0,0,dpr,0,0);const g=ctx.createRadialGradient(w*.52,h*.5,0,w*.5,h*.5,Math.max(w,h)*.7);g.addColorStop(0,'#34778b');g.addColorStop(.58,'#255a73');g.addColorStop(1,'#153e58');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);const rr=R*scale,visible=cells.filter(c=>c.x*scale+tx>-rr*3&&c.x*scale+tx<w+rr*3&&c.y*scale+ty>-rr*3&&c.y*scale+ty<h+rr*3),f=quant(),lim=extent(f);
  for(const c of visible){const x=c.x*scale+tx,y=c.y*scale+ty;if(!c.land){hex(x,y,rr);ctx.fillStyle=hash(c.id)>.5?'#84b8be07':'#10374a0a';ctx.fill();ctx.strokeStyle='#67a0ad12';ctx.lineWidth=.6;ctx.stroke();if(hash(c.id,3)>.91){ctx.strokeStyle='#a6c8c330';ctx.beginPath();ctx.moveTo(x-rr*.35,y);ctx.quadraticCurveTo(x,y-2,x+rr*.35,y);ctx.stroke();}}}
  landPath();ctx.strokeStyle='#8bc2ba35';ctx.lineWidth=12;ctx.stroke();ctx.strokeStyle='#b6cfad70';ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#536867';ctx.fill('evenodd');
  ctx.save();landPath();ctx.clip('evenodd');for(const c of visible){if(!c.land)continue;const x=c.x*scale+tx,y=c.y*scale+ty;hex(x,y,rr+.3);ctx.fillStyle=baseColor(c);ctx.fill();ctx.strokeStyle=c.own?'#43553b35':'#2f4d4b20';ctx.lineWidth=.6;ctx.stroke();}decorations(visible.filter(c=>c.land).map(c=>c.id));ctx.restore();
  ctx.lineWidth=1;polygons.paint(ctx,waterPolys,pxy,'#447e8b','#a7c5ab95',visibleBox());
  if(f){ctx.save();landPath();ctx.clip('evenodd');for(const c of visible){if(!c.own)continue;const x=c.x*scale+tx,y=c.y*scale+ty,v=value(c,f);hex(x,y,rr+.3);ctx.fillStyle=metricColor(v,f,lim);ctx.globalAlpha=.78;ctx.fill();if(v==null){ctx.strokeStyle='#bdcbc359';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-rr*.5,y+rr*.5);ctx.lineTo(x+rr*.5,y-rr*.5);ctx.stroke();}if((range&&(v==null||v<range[0]||v>range[1]))||!matches(districtMap.get(c.district))){hex(x,y,rr+.3);ctx.fillStyle='#142832';ctx.globalAlpha=.82;ctx.fill();}}ctx.restore();}
  if(selectedSet&&!f){for(const d of A.districts)if(!selectedSet.has(d.id)){districtPath(d);ctx.fillStyle='#0d2836bb';ctx.fill('evenodd');}}
  if(!official){airportGeometry();medicalGeometry();}detailedBase();lines();if(layers.borders||f||districtSelected||highlight){for(const d of A.districts){const sel=d.id===districtSelected||d.id===highlight;if(!sel&&!layers.borders&&!f)continue;districtPath(d);ctx.strokeStyle=sel?'#ffe3a0':'#e6ddad88';ctx.lineWidth=sel?2.6:.85;ctx.stroke();if(sel){ctx.fillStyle='#ffe6a01a';ctx.fill('evenodd');}}}
  if(!f)geographicNames();reservoirName();drawCellSelection();labels();
  const km=zoom>2?.5:1;document.getElementById('scale-line').style.width=(scale*km)+'px';document.getElementById('scale-label').textContent=km===.5?'500 m':'1 km';miniMap();
 }
 function drawCellSelection(){
  ctx.save();for(const [id,active] of [[hoverCell,false],[selectedCell,true]]){if(!HX.valid(id)||(!active&&id===selectedCell))continue;const c=cells[id],x=c.x*scale+tx,y=c.y*scale+ty;hex(x,y,R*scale);ctx.fillStyle=active?'#f4d17c24':'#ffffff17';ctx.fill();ctx.strokeStyle='#132d36aa';ctx.lineWidth=active?5:4;ctx.stroke();ctx.strokeStyle=active?'#ffe09a':'#f8f1cd';ctx.lineWidth=active?2.5:1.5;ctx.stroke();if(active){ctx.fillStyle='#ffe09a';ctx.beginPath();ctx.arc(x,y,2.2,0,Math.PI*2);ctx.fill();}}ctx.restore();
 }
 function redraw(){if(!needsFrame){needsFrame=true;requestAnimationFrame(paint);}}
 function changed(){clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>document.dispatchEvent(new CustomEvent('macao:camera')),220);}
 function home(){cancelTap();clearHover();zoom=1;center=project([113.560,22.1645]);transform();redraw();changed();}
 function focus(coord,z=2){cancelTap();clearHover();center=project(coord);zoom=Math.max(.65,Math.min(7,z));transform();redraw();changed();}
 function fitPoints(coords,padding=55){cancelTap();clearHover();if(!coords.length)return;const points=coords.map(project),bounds=bb(points),b=viewBounds();center=[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2];zoom=Math.max(.65,Math.min(7,Math.min(Math.max(100,w-b.left-b.right-padding*2)/Math.max(.12,bounds[2]-bounds[0]),Math.max(100,h-b.top-b.bottom-padding*2)/Math.max(.12,bounds[3]-bounds[1]))/fit));transform();redraw();changed();}
 function changeZoom(f,anchor){clearHover();const before=scale,nz=Math.max(.65,Math.min(7,zoom*f));if(nz===zoom)return;if(anchor){const gx=(anchor[0]-tx)/before,gy=(anchor[1]-ty)/before;zoom=nz;transform();center[0]+=gx-(anchor[0]-tx)/scale;center[1]+=gy-(anchor[1]-ty)/scale;}else zoom=nz;transform();redraw();changed();}
 // Markers and banners win; every remaining hex is an independent hit target.
 const cellAtScreen=(x,y)=>HX.fromScreen(x,y,{scale,tx,ty});
 function at(x,y){for(let i=hits.length-1;i>=0;i--){const a=hits[i];if(x>=a.x&&x<=a.x+a.w&&y>=a.y&&y<=a.y+a.h)return a.id;}const id=cellAtScreen(x,y);return id>=0?'cell:'+id:null;}
 function cellInfo(id){
  if(!HX.valid(id))return null;const c=cells[id],d=c.land&&c.own?districtMap.get(c.district):null,f=quant();
  const surface=!c.land?'水域':!c.own?'周边陆地':c.kind==='airport'?'机场场区':c.kind==='wood'?'山林地表':'城市地表';
  return {...c,label:HX.label(id),surface,districtInfo:d||null,elevation:c.land&&c.own&&Number.isFinite(c.elev)?c.elev:null,
   metric:f?{label:f.label,unit:f.unit,period:f.period,source:f.source,value:c.own&&c.land?value(c,f):null,scope:f.key==='elevation'?'格中心采样':'整个统计分区'}:null,
   places:data.pois.filter(p=>HX.cellAt(...project(p.coord))===id)};
 }
 function clearHover(){if(hoverCell!==-1){hoverCell=-1;redraw();}tip.hidden=true;canvas.style.cursor='grab';}
 function cancelTap(){if(pendingTap!==null)clearTimeout(pendingTap);pendingTap=null;lastTap=null;}
 function activate(id,clusterIds=null){clearHover();if(clusterIds)document.dispatchEvent(new CustomEvent('macao:poi-cluster',{detail:clusterIds}));else if(id)onSelect(id);else document.dispatchEvent(new CustomEvent('macao:map-clear'));}
 function tap(p){
  const now=performance.now();if(lastTap&&now-lastTap.time<260&&Math.hypot(p[0]-lastTap.x,p[1]-lastTap.y)<12){cancelTap();changeZoom(2,p);return;}
  // Resolve the target before any camera/panel change; a newer tap supersedes a pending one.
  const id=at(...p),clusterIds=clusters.has(id)?clusters.get(id).map(p=>p.id):null;cancelTap();
  lastTap={time:now,x:p[0],y:p[1],id,clusterIds};pendingTap=setTimeout(()=>{pendingTap=null;lastTap=null;activate(id,clusterIds);},260);
 }
 const xy=e=>{const r=canvas.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
 function hover(p){
  const id=at(...p),next=id?.startsWith('cell:')?Number(id.slice(5)):-1;
  if(next!==hoverCell){hoverCell=next;redraw();}canvas.style.cursor=id?'pointer':'grab';if(!id){tip.hidden=true;return;}
  const d=id.startsWith('district:')?districtMap.get(Number(id.slice(9))):null,poi=data.pois.find(p=>p.id===id),f=quant(),lines=[];
  if(next>=0){const c=cellInfo(next);lines.push(c.surface+' · '+c.label,c.districtInfo?c.districtInfo.name+' · 2021统计分区':!c.land?'格中心位于水域':c.own?'2021分区未覆盖':'澳门周边地理背景');
   if(c.metric)lines.push(c.metric.label+'：'+(c.metric.value==null?'暂无数据':c.metric.value.toLocaleString('zh-CN',{maximumFractionDigits:1})+' '+c.metric.unit)+' · '+c.metric.scope);
   else if(c.elevation!==null)lines.push('中心高程约 '+c.elevation+' m');
   lines.push(c.districtInfo?'点击查看地块与所属分区':'点击查看地块信息');
  }else lines.push(clusters.has(id)?clusters.get(id).length+'处文化地点 · 点击展开完整列表':d?d.name+' · '+(f&&f.key!=='elevation'?d[f.key].toLocaleString('zh-CN',{maximumFractionDigits:1})+f.unit:d.population.toLocaleString()+'人')+' · 2021普查':(poi?.name||'地点')+' · 点击查看');
  tip.replaceChildren(...lines.map((line,i)=>{const el=document.createElement(i?'span':'strong');el.textContent=line;return el;}));tip.hidden=false;
  tip.style.left=Math.max(8,Math.min(w-tip.offsetWidth-8,p[0]+15))+'px';tip.style.top=Math.max(8,Math.min(h-tip.offsetHeight-8,p[1]+16))+'px';
 }
 canvas.addEventListener('wheel',e=>{e.preventDefault();cancelTap();clearHover();changeZoom(Math.exp(-e.deltaY*.0013),xy(e));},{passive:false});
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);const p=xy(e);pointers.set(e.pointerId,p);clearHover();if(pointers.size===1)drag={start:p,last:p,moved:false};else{cancelTap();if(drag)drag.moved=true;const a=[...pointers.values()];pinch=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);}});
 canvas.addEventListener('pointermove',e=>{const p=xy(e);if(pointers.has(e.pointerId)){pointers.set(e.pointerId,p);if(pointers.size>=2){const a=[...pointers.values()],dist=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);if(pinch)changeZoom(dist/pinch,[(a[0][0]+a[1][0])/2,(a[0][1]+a[1][1])/2]);pinch=dist;return;}if(drag){if(!drag.moved&&Math.hypot(p[0]-drag.start[0],p[1]-drag.start[1])>5){drag.moved=true;cancelTap();canvas.classList.add('dragging');}if(drag.moved){center[0]-=(p[0]-drag.last[0])/scale;center[1]-=(p[1]-drag.last[1])/scale;drag.last=p;transform();redraw();}return;}}
  if(e.pointerType!=='touch')hover(p);
 });
 const release=e=>{if(!pointers.has(e.pointerId))return;const p=xy(e),isTap=e.type==='pointerup'&&pointers.size===1&&drag&&!drag.moved&&Math.hypot(p[0]-drag.start[0],p[1]-drag.start[1])<=5,moved=drag?.moved;pointers.delete(e.pointerId);if(e.type!=='pointerup')cancelTap();if(pointers.size===0){drag=null;pinch=null;canvas.classList.remove('dragging');if(isTap)tap(p);else if(moved)changed();}else if(pointers.size===1){const remaining=[...pointers.values()][0];drag={start:remaining,last:remaining,moved:true};pinch=null;}};
 canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);canvas.addEventListener('pointerleave',clearHover);canvas.addEventListener('dblclick',e=>e.preventDefault());
 document.addEventListener('pointerdown',e=>{if(e.target!==canvas)cancelTap();});
 window.addEventListener('blur',()=>{cancelTap();clearHover();pointers.clear();drag=null;pinch=null;canvas.classList.remove('dragging');});
 canvas.addEventListener('keydown',e=>{const k=e.key;if(k==='Enter'||k===' '){e.preventDefault();cancelTap();const id=hoverCell>=0?hoverCell:HX.cellAt(...center);if(id>=0)activate('cell:'+id);return;}if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(k)){e.preventDefault();cancelTap();clearHover();if(k==='Home')home();else if(k==='+'||k==='=')changeZoom(1.25);else if(k==='-')changeZoom(.8);else{center[0]+=(k==='ArrowRight'?1:k==='ArrowLeft'?-1:0)*35/scale;center[1]+=(k==='ArrowDown'?1:k==='ArrowUp'?-1:0)*35/scale;transform();redraw();changed();}}});
 new ResizeObserver(resize).observe(wrap);resize();home();document.getElementById('map-loading').hidden=true;
 return{home,focus,fitPoints,zoom:f=>changeZoom(f),setLens:id=>{cancelTap();clearHover();lens=id;range=null;selectedSet=null;redraw();},select:id=>{selected=id;selectedCell=-1;clearHover();redraw();},selectCell:id=>{selectedCell=HX.valid(id)?id:-1;clearHover();redraw();},cellInfo,selectDistrict:id=>{districtSelected=Number(id)||0;redraw();},highlight:id=>{highlight=Number(id)||0;redraw();},filter:(r,ids=null)=>{range=r;selectedSet=ids?new Set(ids):null;redraw();},toggle:(key,v)=>{if(key in layers)layers[key]=v;redraw();},redraw,resize,metricColor,extent,canvas,cells,districtAt,getState:()=>({zoom,center:unproject(center),layers:{...layers},range}),snapshot:()=>{paint();return canvas;},restore:q=>{cancelTap();clearHover();if(q.center&&q.center.every(Number.isFinite))center=project(q.center);if(Number.isFinite(q.zoom))zoom=Math.max(.65,Math.min(7,q.zoom));if(q.layers)Object.assign(layers,q.layers);transform();redraw();}};
};
