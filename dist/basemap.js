/* Polygon rings use GeoJSON order. Per-polygon drawing preserves islands and interior holes. */
(function (root) {
  function ringContains(point, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > point[1]) !== (b[1] > point[1]) &&
          point[0] < (b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0]) inside = !inside;
    }
    return inside;
  }
  function prepare(polygons) {
    return polygons.map(rings => {
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x,y] of rings[0]) {
        box[0] = Math.min(box[0],x); box[1] = Math.min(box[1],y);
        box[2] = Math.max(box[2],x); box[3] = Math.max(box[3],y);
      }
      return {rings,box};
    });
  }
  function contains(polys, point) {
    return polys.some(({box,rings}) => point[0] >= box[0] && point[1] >= box[1] &&
      point[0] <= box[2] && point[1] <= box[3] && ringContains(point,rings[0]) &&
      !rings.slice(1).some(hole => ringContains(point,hole)));
  }
  function append(ctx, rings, project) {
    for (const ring of rings) {
      ring.forEach((p,i) => {const [x,y]=project(p); if (i) ctx.lineTo(x,y); else ctx.moveTo(x,y);});
      ctx.closePath();
    }
  }
  function paint(ctx, polys, project, color, outline, viewport) {
    ctx.fillStyle = color;
    if (outline) ctx.strokeStyle = outline;
    for (const {rings,box} of polys) {
      if (viewport && (box[0]>viewport[2] || box[2]<viewport[0] ||
                       box[1]>viewport[3] || box[3]<viewport[1])) continue;
      ctx.beginPath(); append(ctx,rings,project);ctx.fill('evenodd');
      if (outline) ctx.stroke();
    }
  }
  root.MacaoPolygons = {prepare,contains,append,paint};
})(window);
