/* Pointy-top odd-r lookup, adapted from usaciv/chinaciv hex.js (MIT).
 * Keep the signed row/column origin aligned with scripts/build_atlas_data.py.
 */
(function(root){
 'use strict';
 const SQ=Math.sqrt(3),R=.16,COLS=73,ROWS=98,MIN_ROW=-49,MIN_COL=-35;
 function valid(id){return Number.isInteger(id)&&id>=0&&id<COLS*ROWS;}
 function center(id){if(!valid(id))return null;const row=Math.floor(id/COLS)+MIN_ROW,col=id%COLS+MIN_COL;return[SQ*R*(col+.5*(row&1)),1.5*R*row];}
 function cellAt(x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y))return -1;
  const q=(SQ*x/3-y/3)/R,r=2*y/(3*R);
  let rx=Math.round(q),rz=Math.round(r);const ry=Math.round(-q-r);
  const dx=Math.abs(rx-q),dy=Math.abs(ry+q+r),dz=Math.abs(rz-r);
  if(dx>dy&&dx>dz)rx=-ry-rz;else if(dy<=dz)rz=-rx-ry;
  const row=rz,col=rx+(row-(row&1))/2,rr=row-MIN_ROW,cc=col-MIN_COL;
  return rr>=0&&rr<ROWS&&cc>=0&&cc<COLS?rr*COLS+cc:-1;
 }
 function fromScreen(x,y,{scale,tx,ty}){return Number.isFinite(scale)&&scale>0?cellAt((x-tx)/scale,(y-ty)/scale):-1;}
 function parse(raw){if(typeof raw!=='string'||!/^\d+$/.test(raw))return -1;const id=Number(raw);return valid(id)?id:-1;}
 const api={R,COLS,ROWS,MIN_ROW,MIN_COL,valid,center,cellAt,fromScreen,parse,label:id=>valid(id)?'H'+String(id+1).padStart(4,'0'):''};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MACAO_HEX=api;
})(typeof window==='undefined'?this:window);
