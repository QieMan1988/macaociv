# Data credits and scope

## OpenStreetMap

The raw OSM query snapshot, Nominatim region outline, derived coastline chains
and `dist/geo.json` are © OpenStreetMap contributors. These datasets and their
derived geography are distributed under the Open Database License (ODbL) 1.0:

https://opendatacommons.org/licenses/odbl/1-0/

Attribution and contributor details:

https://www.openstreetmap.org/copyright

The in-map credit links to OpenStreetMap. Use the atlas’s data export or [download the geographic snapshot](https://github.com/QieMan1988/macaociv/blob/main/dist/geo.json).

The UI provides a download of the derived geographic data, including its CRS,
timestamp, caveats and licence. The raw snapshot includes the publisher's
metadata. Geometry has been simplified and its display is not an official map.

## Macao statistics and official sources

Facts and numeric statistics are attributed individually in `dist/data.js` and
the in-app Almanac. The code licence does not relicense source publications.
DSEC permits reproduction of statistical data with source attribution. See the [Guide to Macao Statistical Publications](https://www.dsec.gov.mo/File/GuideToMacaoStatisticalPublication.aspx?lang=en-US). Figures retain their reference period and unit. Most statistics refer to 2025;
Q4 employment and 2024/2025 education are explicitly identified exceptions.

All 54 displayed points are bound to the register in `data/calibration/points.json`.
Each entry identifies its source, underlying record, representative feature and
WGS84 coordinate. The two ferry-terminal outlines and the OSM features used
to cross-check points retain OpenStreetMap attribution and ODbL.

The distributed basemap is OpenStreetMap. The DSSCU 1:1000 Shapefile importer
is MIT-licensed code. The full C-series product is supplied separately by
the Macao government under its own terms. The optional build embeds derived
geometry in the HTML. Verify permission for the intended display and
distribution before publishing that build.

## Reference projects

The conceptual references are Andrej Karpathy's usaciv and threeaus/chinaciv.
Version 2 directly reuses the usaciv terrain, city, citizen, sprite, hex,
colour and MP4 modules under MIT. Unmodified upstream modules, original LICENSE,
and source hashes are in `vendor/usaciv`. The local `world.js` shim is explicitly
marked. `scripts/bundle_art.py` packages these modules into `dist/civ-art.js`.
The source archive SHA256 is recorded in the manifest. No commercial game assets
are included. Upstream code MIT licences do not imply a blanket licence over data.


## Census 2021 and DSEC GIS

Official detailed report:
https://www.dsec.gov.mo/getAttachment/b9cf8539-4731-48a9-8319-116d761ea03a/C_CEN_PUB_2021_Y.aspx

Summary report:
https://www.dsec.gov.mo/getAttachment/dfc328bb-b9ec-47a4-a61e-a912eab7fbab/2021ResultSummary.aspx

GIS service:
https://www.dsec.gov.mo/CensusGIS/rest/services/Production2021/Census2021_Density23_CN_v2/MapServer

Statistics are transcribed factual aggregates, attributed to DSEC. The detailed
report tables 2–4, 49, 51, 53, 55, 56, 67 and 74 retain their original universe.
Source documents are not relicensed as MIT or republished in full. Simplified
GIS geometry and vegetation samples retain attribution. The service's 3064 label
must not be treated as EPSG:3064: native coordinates fit Macau Grid, converted
locally with EPSG:8433 and checked against Macao's geographical extent. This is
not a cadastral or survey product. Census tables include the UM Hengqin campus
under district 20, while the GIS district geometry omits it; no campus population
colour is inferred.

## Terrain Tiles

https://github.com/tilezen/joerd
https://registry.opendata.aws/terrain-tiles/
https://s3.amazonaws.com/elevation-tiles-prod/skadi/N22/N22E113.hgt.gz

Mapzen / Tilezen credits the U.S. Geological Survey for global SRTM and GMTED2010 and NOAA for global ETOPO1. The provider documents [its source-specific rights and attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The exact contributing source is not identified per cell in the HGT file.

One-arc-second HGT tile N22E113, 3601 × 3601 signed big-endian samples. Source
collection incorporates SRTM and other elevation products; its source-specific
attribution is retained, not overridden by this repository's MIT licence.
Display cells use nearest-sample elevation; invalid samples remain missing.
The terrain is a static surface model with acquisition-era and building/vegetation
limitations. Coarse hill footprints guide decorative vegetation, not a measured
forest-cover layer.

## 2026-11-28机场与世遗补充

- 历史城区30处名称、组成类型及代表点坐标：澳门文化局《澳门历史城区游径》，https://www.culturalheritage.mo/gb/plans/21010 。原始30点一一对应游径编号及官方详情；官方材料保留其原权利，不受本项目MIT代码许可证重新许可。
- 机场参考点：澳门民航局AIP，VMMC AD 2.2，AIRAC AMDT 01/26；22°08′58″N、113°35′29″E，跑道中点。
- 机场地物：© OpenStreetMap contributors，ODbL；56条线/面对象，来源ID与查询快照保存在补充数据中。底图及补充几何继续保留OSM署名。
