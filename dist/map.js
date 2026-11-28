/* MacaoCiv renderer. Original Canvas 2D implementation.
 * Geography: OSM snapshot. Hexes/buildings/hills are decorative, not measurements.
 * All coordinates are WGS84, projected to local kilometres without GCJ-02 offsets.
 */
window.createMacaoMap = function (geo, data, onSelect) {
  const canvas=document.getElementById('map'),ctx=canvas.getContext('2d',{alpha:false});
  const wrap=document.getElementById('map-wrap'),tip=document.getElementById('map-tooltip');
  const SQ=Math.sqrt(3),R=.16,cos=Math.cos(22.163*Math.PI/180),KX=111.32*cos,KY=111.32;
  let w=1,h=1,dpr=1,fit=1,scale=1,center=[0,0],zoom=1,tx=0,ty=0,lens='all',selected=null,hover=null;
  let roads=true,rail=true,buildings=true,needsFrame=false,drag=null,pinch=null;
  const pointerMap=new Map(),hits=[],cells=[];
  const project=([lon,lat])=>[(lon-113.555)*KX,(22.163-lat)*KY];
  const unproject=([x,y])=>[x/KX+113.555,22.163-y/KY];
  const pxy=p=>{const a=project(p);return [a[0]*scale+tx,a[1]*scale+ty]};
  const inside=(p,ring)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
  const inRegion=p=>geo.region.some(poly=>inside(p,poly[0])&&!poly.slice(1).some(r=>inside(p,r)));
  const boxOf=g=>[Math.min(...g.map(v=>v[0])),Math.min(...g.map(v=>v[1])),Math.max(...g.map(v=>v[0])),Math.max(...g.map(v=>v[1]))];
  const rings=geo.land.map(g=>({g,b:boxOf(g)}));
  const waters=geo.water.map(g=>({g,b:boxOf(g)}));
  const inRings=(p,rs)=>rs.some(({g,b})=>p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]&&inside(p,g));
  const hash=(a,s=0)=>{let z=Math.imul(a+1,374761393)+Math.imul(s+1,668265263);z=Math.imul(z^(z>>>13),1274126177);return((z^(z>>>16))>>>0)/4294967296;};
  function scenic(p){
    const [x,y]=p;
    if(y<22.134&&x>113.554&&x<113.586)return 'wood';
    if(((x-113.567)/.006)**2+((y-22.160)/.006)**2<1)return 'wood';
    if(((x-113.550)/.004)**2+((y-22.158)/.004)**2<1)return 'wood';
    if(((x-113.5488)/.0024)**2+((y-22.1969)/.003)**2<1)return 'wood';
    if(y>22.165&&y<22.173)return 'open';
    if(x>113.562&&y>22.189)return 'open';
    if(x>113.584)return 'airport';
    if(y>=22.134&&y<22.152&&x>113.549)return 'resort';
    return 'urban';
  }
  let id=0;
  for(let row=-49;row<=48;row++)for(let col=-35;col<=37;col++){
    const x=SQ*R*(col+.5*(row&1)),y=1.5*R*row,p=unproject([x,y]);
    const land=inRings(p,rings)&&!inRings(p,waters),own=land&&inRegion(p);
    cells.push({id:id++,x,y,p,land,own,kind:own?scenic(p):'context'});
  }
  function bounds(){
    if(w>1649)return{left:280,right:375,top:58,bottom:86};
    if(w>980)return{left:w>1250?250:220,right:w>1250?335:290,top:66,bottom:88};
    if(w>650)return{left:209,right:65,top:60,bottom:116};
    return{left:15,right:22,top:87,bottom:139};
  }
  function transform(){const b=bounds();scale=fit*zoom;tx=b.left+(w-b.left-b.right)/2-center[0]*scale;ty=b.top+(h-b.top-b.bottom)/2-center[1]*scale;}
  function resize(){
    const b=wrap.getBoundingClientRect();w=b.width;h=b.height;dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+'px';canvas.style.height=h+'px';
    const a=bounds();fit=Math.min((w-a.left-a.right)/8.2,(h-a.top-a.bottom)/12.8);fit=Math.max(fit,18);
    transform();redraw();
  }
  function pathLine(points,close=false){ctx.beginPath();for(let i=0;i<points.length;i++){const a=pxy(points[i]);i?ctx.lineTo(...a):ctx.moveTo(...a);}if(close)ctx.closePath();}
  function landPath(){ctx.beginPath();for(const ring of geo.land){ring.forEach((p,i)=>{const a=pxy(p);i?ctx.lineTo(...a):ctx.moveTo(...a)});ctx.closePath();}}
  function hex(x,y,r){ctx.beginPath();for(let k=0;k<6;k++){const a=(60*k-30)*Math.PI/180,kx=x+r*Math.cos(a),ky=y+r*Math.sin(a);k?ctx.lineTo(kx,ky):ctx.moveTo(kx,ky)}ctx.closePath();}
  function color(c){
    const n=hash(c.id,12);
    if(!c.own)return n>.5?'#4c6268':'#4a5f63';
    if(c.kind==='wood')return ['#70956f','#779872','#6f8e64','#839a71','#779263'][Math.floor(n*5)];
    if(c.kind==='open')return ['#b3b09a','#b8b29a','#a5ad92','#adb19a'][Math.floor(n*4)];
    if(c.kind==='airport')return n>.5?'#b8b19a':'#a8aa98';
    if(c.kind==='resort')return ['#c4b184','#c9b990','#b9ad87','#b5aa89'][Math.floor(n*4)];
    return ['#a9ad98','#b3b5a0','#b8b5a0','#a7ac96','#b1b19a'][Math.floor(n*5)];
  }
  function house(x,y,s,tall,n,own=true){
    const bw=s*(.55+n*.35),depth=bw*.52,hh=s*(tall?1.15+n*1.5:.35+n*.6);
    ctx.fillStyle=own?'#555e53':'#3b5055';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+bw,y-depth*.3);ctx.lineTo(x+bw+depth*.7,y+depth*.6);ctx.lineTo(x+depth*.5,y+depth);ctx.closePath();ctx.fill();
    ctx.fillStyle=own?(tall?'#b7af8f':'#c7b99b'):'#72827d';ctx.beginPath();ctx.moveTo(x,y-hh);ctx.lineTo(x+bw,y-hh-depth*.3);ctx.lineTo(x+bw,y-depth*.3);ctx.lineTo(x,y);ctx.closePath();ctx.fill();
    ctx.fillStyle=own?(tall?'#899487':'#929d87'):'#5e7474';ctx.beginPath();ctx.moveTo(x+bw,y-hh-depth*.3);ctx.lineTo(x+bw+depth*.7,y-hh+depth*.6);ctx.lineTo(x+bw+depth*.7,y+depth*.6);ctx.lineTo(x+bw,y-depth*.3);ctx.closePath();ctx.fill();
    ctx.fillStyle=own?(tall?'#d5c7a6':'#b8ac87'):'#7f8b82';ctx.beginPath();ctx.moveTo(x,y-hh);ctx.lineTo(x+depth*.7,y-hh+depth*.6);ctx.lineTo(x+bw+depth*.7,y-hh+depth*.6);ctx.lineTo(x+bw,y-hh-depth*.3);ctx.closePath();ctx.fill();
    if(tall&&s>4){ctx.strokeStyle='#67776b80';ctx.lineWidth=.6;for(let z=3;z<hh-1;z+=3){ctx.beginPath();ctx.moveTo(x+1,y-z);ctx.lineTo(x+bw-1,y-z-depth*.3);ctx.stroke();}}
  }
  function tree(x,y,s,n){
    ctx.fillStyle='#426b4b55';ctx.beginPath();ctx.ellipse(x+2,y+2,s*.65,s*.25,0,0,7);ctx.fill();
    ctx.strokeStyle='#506047';ctx.lineWidth=Math.max(.6,s*.13);ctx.beginPath();ctx.moveTo(x,y+1);ctx.lineTo(x,y-s);ctx.stroke();
    ctx.fillStyle=n>.5?'#376849':'#477951';ctx.beginPath();ctx.moveTo(x,y-s*1.65);ctx.lineTo(x-s*.55,y-s*.35);ctx.lineTo(x+s*.5,y-s*.25);ctx.closePath();ctx.fill();
    ctx.fillStyle=n>.5?'#6b9158':'#659359';ctx.beginPath();ctx.moveTo(x,y-s*1.65);ctx.lineTo(x-s*.55,y-s*.35);ctx.lineTo(x,y-s*.5);ctx.closePath();ctx.fill();
  }
  function scenery(){
    const r=R*scale;
    for(const c of cells){if(!c.land)continue;let x=c.x*scale+tx,y=c.y*scale+ty;if(x<-60||x>w+60||y<-60||y>h+60)continue;
      if(!c.own){if(hash(c.id,5)>.91&&r>5)tree(x,y,r*.45,hash(c.id,4));continue;}
      const nn=hash(c.id,10);
      if(c.kind==='wood'){
        const count=3+(nn>.5?2:0);for(let i=0;i<count;i++){const xx=x+(hash(c.id,i+40)-.5)*r*1.35,yy=y+(hash(c.id,i+70)-.5)*r;tree(xx,yy,r*(.38+hash(c.id,i+120)*.32),hash(c.id,i+66));}
      }else if(buildings&&(c.kind==='urban'||c.kind==='resort')){
        if(nn>.12){const count=c.kind==='urban'?3:2;for(let i=0;i<count;i++){
          const xx=x+(hash(c.id,i+40)-.6)*r,yy=y+(hash(c.id,i+70)-.5)*r*.9;
          house(xx,yy,r*.6,c.kind==='resort'||hash(c.id,i+80)>.72,hash(c.id,i+111));
        }}
      }else if(c.kind==='open'&&nn>.9&&buildings)house(x,y,r*.5,false,nn);
    }
  }
  function lines(){
    if(roads){ctx.lineCap='round';ctx.lineJoin='round';for(const road of geo.roads){if(road.kind==='secondary'&&zoom<1.65&&!road.bridge)continue;
      const mid=road.g[Math.floor(road.g.length/2)];const own=inRegion(mid);
      if(!own&&!road.bridge){if(zoom<1.2)continue;ctx.strokeStyle='#74888a22';ctx.lineWidth=.6;}else{ctx.strokeStyle=road.bridge?'#d4cfad':'#e7ddba70';ctx.lineWidth=road.bridge?Math.min(3.5,1.4*zoom):Math.min(2, .7*zoom);}
      pathLine(road.g);ctx.stroke();
      if(road.bridge&&own){ctx.strokeStyle='#696b5f';ctx.lineWidth=.45;ctx.stroke();}
    }}
    if(rail){for(const route of geo.rail){ctx.setLineDash(route.tunnel?[3,3]:[]);ctx.lineWidth=Math.min(4,1.7*zoom);ctx.strokeStyle=route.name.includes('橫琴')?'#d69185':route.name.includes('石排灣')?'#b39ec6':'#91c2aa';pathLine(route.g);ctx.stroke();ctx.setLineDash([]);}}
  }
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
  function regionLabels(){
    const labels=[['澳门半岛','MACAO PENINSULA',[113.548,22.208]],['氹仔','TAIPA',[113.557,22.1616]],['路氹','COTAI',[113.565,22.1413]],['路环','COLOANE',[113.567,22.125]],['珠 海','ZHUHAI',[113.521,22.218]],['横 琴','HENGQIN',[113.523,22.143]]];
    ctx.textAlign='center';
    for(const [name,en,p]of labels){const [x,y]=pxy(p);if(x<0||x>w||y<0||y>h)continue;const context=name.includes(' ');const size=context?14:Math.max(17,Math.min(27,17*zoom));ctx.font=`500 ${size}px "Songti SC","STSong",serif`;ctx.strokeStyle='#132e3d95';ctx.lineWidth=3;ctx.strokeText(name,x,y);ctx.fillStyle=context?'#8aa4aa90':'#eee3bcdd';ctx.fillText(name,x,y);ctx.font=`${context?9:10}px Georgia`;ctx.fillStyle=context?'#82a0a470':'#dfd7b9aa';ctx.fillText(en,x,y+16);}
    ctx.save();ctx.globalAlpha=.42;ctx.fillStyle='#c1d9db';ctx.font='italic 17px Georgia';const p=pxy([113.606,22.177]);ctx.translate(...p);ctx.rotate(-Math.PI/2);ctx.fillText('Pearl River Estuary',0,0);ctx.restore();
  }
  function roundRect(x,y,a,b,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+a,y,x+a,y+b,r);ctx.arcTo(x+a,y+b,x,y+b,r);ctx.arcTo(x,y+b,x,y,r);ctx.arcTo(x,y,x+a,y,r);ctx.closePath();}
  const overlaps=(a,b)=>a.x<b.x+b.w+5&&a.x+a.w>b.x-5&&a.y<b.y+b.h+5&&a.y+a.h>b.y-5;
  function poiLayer(){
    hits.length=0;
    const b=bounds(),occupied=[],minx=w>650?b.left:8,maxx=w-b.right;
    occupied.push({x:b.left,y:12,w:Math.min(335,maxx-b.left),h:w>650?95:90});
    if(document.getElementById('tour-card').hidden===false){const r=document.getElementById('tour-card').getBoundingClientRect(),wr=wrap.getBoundingClientRect();occupied.push({x:r.x-wr.x,y:r.y-wr.y,w:r.width,h:r.height});}
    const ps=[...data.pois].sort((a,b)=>(b.id===selected?100:b.priority)-(a.id===selected?100:a.priority));
    for(const p of [...ps].reverse()){
      const [x,y]=pxy(p.coord);if(x<-40||x>w+40||y<-40||y>h+40)continue;const match=lens==='all'||p.category===lens||p.id===selected;
      const col=data.lenses.find(l=>l.id===p.category)?.color||'#d7ba78';
      ctx.globalAlpha=match?1:.28;
      if(buildings&&match)ornament(x,y,Math.min(1.3,Math.max(.5,scale/66)),p.symbol,col);
      if(p.id===selected){ctx.strokeStyle='#f2db94';ctx.lineWidth=1.4;ctx.setLineDash([3,3]);ctx.beginPath();ctx.ellipse(x,y+3,22,11,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}
      ctx.fillStyle=match?col:'#92a19a';ctx.strokeStyle='#263f45';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(x,y+5,p.id===selected?4:2.7,0,7);ctx.fill();ctx.stroke();
      hits.push({x:x-13,y:y-24,w:26,h:39,poi:p});ctx.globalAlpha=1;
    }
    let shown=0;
    for(const p of ps){
      const match=lens==='all'||p.category===lens||p.id===selected;if(!match)continue;
      if(lens==='all'&&zoom<1.5&&p.priority<8&&p.id!==selected)continue;
      if(lens==='all'&&shown>(w<650?7:12)&&p.id!==selected)continue;
      const [x,y]=pxy(p.coord);if(x<minx-30||x>maxx+30||y<0||y>h-55)continue;
      const font=w<650?11:12;ctx.font=`500 ${font}px "PingFang SC","Microsoft YaHei",sans-serif`;
      const tw=ctx.measureText(p.name).width+28,th=27;
      let candidates=[{x:x-tw/2,y:y-48},{x:x+18,y:y-23},{x:x-tw-18,y:y-23},{x:x-tw/2,y:y+20},{x:x+12,y:y-62},{x:x-tw-12,y:y-62}];
      let rect=candidates.map(a=>({...a,w:tw,h:th})).find(a=>a.x>minx&&a.x+a.w<maxx&&a.y>8&&a.y+th<h-(w<650?120:75)&&!occupied.some(o=>overlaps(a,o)));
      if(!rect&&p.id===selected){rect={x:Math.min(Math.max(minx+5,x-tw/2),maxx-tw-5),y:Math.max(100,y-52),w:tw,h:th};}
      if(!rect)continue;
      occupied.push(rect);shown++;
      const col=data.lenses.find(l=>l.id===p.category)?.color||'#d7ba78';
      ctx.strokeStyle=col+'80';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(x,y+3);ctx.lineTo(Math.min(Math.max(x,rect.x+10),rect.x+rect.w-10),rect.y+rect.h/2);ctx.stroke();
      ctx.shadowColor='#091c2d70';ctx.shadowBlur=6;ctx.shadowOffsetY=3;
      roundRect(rect.x,rect.y,tw,th,3);ctx.fillStyle=p.id===selected?'#3c4637':'#122e3bef';ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.strokeStyle=p.id===selected?'#e9cd81':col+'c0';ctx.lineWidth=1;ctx.stroke();
      ctx.fillStyle=col;ctx.fillRect(rect.x+1,rect.y+5,3,th-10);ctx.font=`500 ${font}px "PingFang SC","Microsoft YaHei",sans-serif`;ctx.fillStyle='#f1ead7';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.name,rect.x+tw/2+2,rect.y+th/2);ctx.textBaseline='alphabetic';
      hits.push({...rect,poi:p});
    }
  }
  function paint(){
    needsFrame=false;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const grad=ctx.createRadialGradient(w*.52,h*.45,80,w*.5,h*.5,Math.max(w,h)*.75);grad.addColorStop(0,'#306479');grad.addColorStop(.6,'#1d435b');grad.addColorStop(1,'#122c40');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    const rr=R*scale;
    for(const c of cells){if(c.land)continue;const x=c.x*scale+tx,y=c.y*scale+ty;if(x<-rr||x>w+rr||y<-rr||y>h+rr)continue;hex(x,y,rr+.2);ctx.fillStyle=hash(c.id)>.55?'#4e849409':'#07293a07';ctx.fill();if(hash(c.id,3)>.92&&rr>5){ctx.strokeStyle='#8bb3b115';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(x-rr*.3,y);ctx.quadraticCurveTo(x,y-2,x+rr*.3,y);ctx.stroke();}}
    ctx.save();ctx.translate(3,7);landPath();ctx.fillStyle='#06253180';ctx.fill();ctx.restore();
    landPath();ctx.fillStyle='#657e75';ctx.fill();ctx.strokeStyle='#adc0a68c';ctx.lineWidth=2;ctx.stroke();
    ctx.save();landPath();ctx.clip();
    for(const c of cells){if(!c.land)continue;const x=c.x*scale+tx,y=c.y*scale+ty;if(x<-rr||x>w+rr||y<-rr||y>h+rr)continue;hex(x,y,rr+.2);ctx.fillStyle=color(c);ctx.fill();ctx.strokeStyle=c.own?'#526c551e':'#2c475512';ctx.lineWidth=.6;ctx.stroke();if(c.own&&lens==='nature'&&c.kind!=='wood'){ctx.fillStyle='#163a4628';ctx.fill();}}
    ctx.restore();
    for(const water of geo.water){pathLine(water,true);ctx.fillStyle='#497d8c';ctx.fill();ctx.strokeStyle='#b3c9b069';ctx.lineWidth=.7;ctx.stroke();}
    lines();
    ctx.save();landPath();ctx.clip();scenery();ctx.restore();
    regionLabels();poiLayer();
    // Soft outer vignette keeps the eye on the geography.
    const vig=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.25,w/2,h/2,Math.max(w,h)*.69);vig.addColorStop(0,'#08223700');vig.addColorStop(1,'#081d3040');ctx.fillStyle=vig;ctx.fillRect(0,0,w,h);
    const scaleKm=zoom>2?0.5:1;document.getElementById('scale-line').style.width=(scale*scaleKm)+'px';document.getElementById('scale-label').textContent=scaleKm===.5?'500 m':'1 km';
    document.querySelector('.map-heading').style.opacity=zoom>2.5?.2:1;
  }
  function redraw(){if(!needsFrame){needsFrame=true;requestAnimationFrame(paint);}}
  function home(){zoom=1;center=project([113.5616,22.163]);transform();redraw();}
  function focus(coord,z=2){center=project(coord);zoom=z;transform();redraw();}
  function changeZoom(f,anchor=null){
    const before=scale,nz=Math.max(.65,Math.min(6,zoom*f));if(nz===zoom)return;
    if(anchor){const gx=(anchor[0]-tx)/before,gy=(anchor[1]-ty)/before;zoom=nz;transform();center[0]+=(gx-(anchor[0]-tx)/scale);center[1]+=(gy-(anchor[1]-ty)/scale);}else zoom=nz;
    transform();redraw();
  }
  function at(x,y){for(let i=hits.length-1;i>=0;i--){let a=hits[i];if(x>=a.x&&x<=a.x+a.w&&y>=a.y&&y<=a.y+a.h)return a.poi;}return null;}
  function xy(e){const r=canvas.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top];}
  canvas.addEventListener('wheel',e=>{e.preventDefault();changeZoom(Math.exp(-e.deltaY*.0013),xy(e));tip.hidden=true;},{passive:false});
  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);const p=xy(e);pointerMap.set(e.pointerId,p);tip.hidden=true;if(pointerMap.size===1){drag={start:p,last:p,moved:false};canvas.classList.add('dragging');}else if(pointerMap.size===2){let a=[...pointerMap.values()];pinch={distance:Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])};if(drag)drag.moved=true;}});
  canvas.addEventListener('pointermove',e=>{const p=xy(e);
    if(pointerMap.has(e.pointerId)){pointerMap.set(e.pointerId,p);if(pointerMap.size===2){const a=[...pointerMap.values()],distance=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);if(pinch?.distance>0)changeZoom(distance/pinch.distance,[(a[0][0]+a[1][0])/2,(a[0][1]+a[1][1])/2]);pinch={distance};return;}if(drag){const dx=p[0]-drag.last[0],dy=p[1]-drag.last[1];if(Math.hypot(p[0]-drag.start[0],p[1]-drag.start[1])>5)drag.moved=true;center[0]-=dx/scale;center[1]-=dy/scale;drag.last=p;transform();redraw();return;}}
    const poi=at(...p);canvas.style.cursor=poi?'pointer':'grab';if(poi){tip.innerHTML='<strong>'+poi.name+'</strong><small>'+data.lenses.find(l=>l.id===poi.category).label+' · 点击查看档案</small>';tip.style.left=Math.min(w-240,p[0]+15)+'px';tip.style.top=Math.max(10,Math.min(h-80,p[1]-57))+'px';tip.hidden=false;}else tip.hidden=true;
  });
  const release=e=>{const p=xy(e);pointerMap.delete(e.pointerId);if(drag&&!drag.moved&&e.type==='pointerup'){const poi=at(...p);if(poi)onSelect(poi.id);}if(pointerMap.size===0){drag=null;pinch=null;canvas.classList.remove('dragging');}else if(pointerMap.size===1){drag={start:[...pointerMap.values()][0],last:[...pointerMap.values()][0],moved:true};pinch=null;}};
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('pointerleave',()=>tip.hidden=true);
  canvas.addEventListener('dblclick',e=>{if(!at(...xy(e)))changeZoom(1.4,xy(e));});
  canvas.addEventListener('keydown',e=>{const k=e.key;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(k)){e.preventDefault();if(k==='Home')home();else if(k==='+'||k==='=')changeZoom(1.25);else if(k==='-')changeZoom(.8);else{center[0]+=(k==='ArrowRight'?1:k==='ArrowLeft'?-1:0)*35/scale;center[1]+=(k==='ArrowDown'?1:k==='ArrowUp'?-1:0)*35/scale;transform();redraw();}}});
  new ResizeObserver(resize).observe(wrap);resize();home();
  document.getElementById('map-loading').hidden=true;
  return {home,focus,zoom:f=>changeZoom(f),setLens:id=>{lens=id;redraw();},select:id=>{selected=id;redraw();},toggle:(key,v)=>{if(key==='roads')roads=v;if(key==='rail')rail=v;if(key==='buildings')buildings=v;redraw();},redraw,getState:()=>({zoom,center:unproject(center)})};
};
