/* Bind every searchable marker to its identified coordinate source. */
(function () {
  const atlas = window.MACAO_DATA;
  const ledger = window.MACAO_CALIBRATION;
  const byId = new Map(atlas.pois.map(place => [place.id, place]));
  if (new Set(ledger.places.map(item => item.id)).size !== byId.size || ledger.places.length !== byId.size) {
    throw new Error('Point register and atlas inventory do not match.');
  }
  for (const item of ledger.places) {
    const place = byId.get(item.id);
    const source = ledger.sources[item.source];
    if (!place || !source) throw new Error('Missing point or source: ' + item.id);
    place.coord = item.coord;
    place.locationLabel = item.anchor;
    place.locationNote = item.note || source.publisher + '公布的地点标记。';
    place.coordinateRecord = item;
    place.officialUrl = item.detailUrl || source.url;
    place.officialLabel = source.publisher + ' · 地点资料';
  }
  const base = window.MACAO_OFFICIAL;
  if (base) {
    const online = atlas.sources.find(source => source.id === 'official-map');
    const vectors = atlas.sources.find(source => source.id === 'official-vectors');
    if (online) online.scope = '澳门网上地图可供交叉核对。实际载入的 SHP 版本见地图署名。';
    if (vectors) vectors.scope = '本图采用 ' + base.edition + ' 版 C 类 1:1000 地理数据库。';
  }
  window.macaoBasemapTitle = base ? '土地工务局 SHP · 1:1000 · '+base.edition : 'OpenStreetMap · 2026-11-27';
})();
