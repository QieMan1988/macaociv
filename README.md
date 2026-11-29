# 澳门图志 · MacaoCiv 2.4

MacaoCiv 是一張獨立製作的澳門互動地圖。點選六角地塊可查看地形與普查分區，搜尋地點可核對座標和資料來源。地圖參考 [usaciv](https://karpathy.ai/usaciv/) 與 [chinaciv](https://github.com/threeaus/chinaciv)，沿用上游 MIT 授權的地形、城市與人物繪圖模組。

**[開啟澳門圖志](https://qieman1988.github.io/macaociv/)** · [備用網站](https://macaociv-city-atlas.coolgwt.chatgpt.site/) · [回報地點或數據問題](https://github.com/QieMan1988/macaociv/issues) · [資料來源與授權](DATA_LICENSES.md)

![澳門圖志的全澳地圖及探索工具](research/qa-v2/overview.jpg)

## 2.4 · 全部地點校準

進入「資料百科 → 地點校準」，可查看 54 處地點、每一處的代表位置、原始來源和位移，亦可下載含新舊經緯度的 CSV。32 個沿用的座標與來源一致，另有 22 個已修正。澳門歷史城區的 30 處組成地點全部收錄。

已建置版本的海岸、水體及道路沿用 2026-11-27 的 OpenStreetMap 快照。土地工務局 C 類 1:1000 SHP 尚待取得。地圖署名、資料百科與匯出頁面會顯示正在使用的底圖。點位及來源雜湊在 `data/calibration/points.json`。外港客運碼頭部分樓面伸出海岸，地圖保留樓下水域。

### 開啟與建置

直接開啟 `dist/index.html` 即可離線瀏覽。靜態網站可把 `dist/` 設為網站根目錄。GitHub Pages 從 `main` 的根目錄直接發布。預設建置會同步產生根目錄和 `dist/` 裡的兩個相同頁面，地點與視角分享連結可直接在公開網址使用。

```sh
python3 scripts/bundle_art.py
python3 scripts/build_site.py
node scripts/check_calibration.cjs
node scripts/check_hex_grid.cjs
```

### 接入土地工務局全澳底圖

C 類 SHP 有獨立建築物面。下載獲准使用的資料後，把整套檔案解壓在 `private-data/c-series/`，依交付資料填寫版本月份。轉換需要帶 GDAL、OGR 與 PROJ 的 Python 3.11 或更新版本。以下例子把預覽寫入本機資料夾。

```sh
python3 scripts/import_official_shp.py private-data/c-series private-data/basemap.json --edition YYYY-MM
python3 scripts/build_site.py --official private-data/basemap.json --output private-data/index.html
```

匯入器讀取 Terra、Lake、Predio、Tower、Rua、Ponte、Verde 七層，轉成 WGS84。它保留多邊形內洞，記錄檔案指紋，並檢查半島、氹仔、路環、新城 A 區、人工島、機場跑道、協和、澳大和兩個水塘。投影資料缺失或無法辨識時，依交付說明核實後才加上 `--source-crs`。官方圖形會嵌入 HTML，對外提供網站或離線檔前須確認獲准的展示與散發範圍。普查分區、統計與輕軌保留各自來源。

[政府申請與價目](https://www.gov.mo/zh-hant/services/ps-2237/ps-2237a/) · [土地工務局地圖產品](https://geomatics.dsscu.gov.mo/zh-hant/geographical_typeMap.html)

## 已实现

- 6个主题视角、14个数值透镜；23个2021普查陆上统计分区。
- 人口、密度、十年增长、年龄、出生地、学历、住房产权、就业、车辆拥有、高程。
- 数值标尺、直方图拖选、上下限筛选；缺失区域为灰色斜纹。
- 市民、分区、经济、就业、资源、比较6栏城市/分区视图。
- 20个人口小人、15个行业、9个职业、居住地就业区位商与任意两区比较。
- 9组主题顾问和Explorer：排序、选列、过滤、可选散点轴、框选与地图联动。
- 小地图、图层开关、搜索、键盘操作、5章导览和手机布局。
- 视图URL、PNG、12秒H.264 MP4、当前列表CSV、完整JSON、GeoJSON、离线HTML。
- 页面内36项参考项目对照、来源百科、统计口径与图形图鉴。

## 逐项校验记录

- `research/MacaoCiv-v2-audit.html`：内嵌最终截图的36项对照与改进报告。
- `research/MacaoCiv-v2-qa.json`：各项验证方式、数据断言与实际下载文件指纹。
- `research/qa-v2/`：桌面/手机/平板截图、CSV与分区GeoJSON证据。
- 浏览器验证使用Chromium；窄屏使用390×844及768×844视口，未宣称物理触屏或所有浏览器认证。

## 构建

```sh
python scripts/bundle_art.py
python scripts/build_site.py
```

`dist/index.html`是完全自包含的离线页面，无运行时第三方脚本、瓦片或字体请求。
来源链接需要联网。支持WebCodecs的浏览器可导出MP4；不支持时显示说明。

重新提取普查数据需要原始PDF的 `pdftotext -layout` 文本、DSEC原始GIS响应、
Terrain Tiles HGT及PyProj。下载记录与SHA256在 `data/raw/census2021-manifest.json`；
数值提取与分母、总数断言在 `scripts/extract_census.py`。
`build_atlas_data.py`生成概化边界与格中心高程采样，输入目录通过命令行提供。
已生成的数据保存在仓库中，普通界面构建不需要再次下载。

## 时间、空间与数据边界

- 2025年度/年末是全澳指标基线；收入为2025第四季，高教为2024/2025学年。
- 分区透镜采用2021年8月普查，不称作2025或当前分区人口。
- 23区共681,293名陆上人口；水域777人另列；全澳2021普查总人口682,070。
- 2021路环分区含路氹填海区；大学及北安湾人口表包含澳大横琴校区。
  GIS边界不覆盖澳大横琴校区，那里不外推分区色值。
- 学历分母15岁及以上，劳动参与16岁及以上，失业率劳动人口，住宅产权住宅单位住户。
- 就业按居民居住地归属，不能解释为区内企业、岗位或GDP；没有分区GDP/收入热力图。
- 底图OSM为2026-11-27快照，机场地物补充为2026-11-28快照。现有54个地点：世遗组成地点30处按文化局名录完整收录，其余24处为各主题精选地点。
- DSEC旧GIS的3064标记与其澳门本地米制坐标不一致，直接服务投影会错位。
  本地按Macau Grid（EPSG:8433）转换WGS84，并检查地理范围与岸线；不是测绘成果。
- 山体高程取自1角秒Terrain Tiles；格中心最近采样。山林块由高程及概略山地区域指导，
  零散绿地参考2021 GIS；树木、建筑高度、密度与人口数没有计量对应。
- GIS青洲及望厦密度属性与普查摘要不同；采用正式报告，年龄占比由原表重算。
- 文件中的原始精度用于复算；界面按需要四舍五入。

## 参考版本与许可证

- chinaciv：`386760928b3c6615fb44e4a8fb4fbebb5489f3d5`；README及源码核验。
- usaciv：作者发布包 `https://karpathy.ai/usaciv/usaciv-source.zip`；2026-11-27快照。
- usaciv归档SHA256：`52b3b2c3cf189b8ceff2376c48188db7ec88634d6a0f73ae254077ed50306314`。
- 上游原文件、MIT许可证及文件哈希在 `vendor/usaciv/`；`world.js`为明确标注的本地适配接口。
- MacaoCiv本地代码MIT。OSM地理ODbL。统计、官方出版物和高程各自保留来源权利。
  详情见 `DATA_LICENSES.md`，代码许可不覆盖第三方数据。

这是固定研究快照，不是自动更新服务、导航应用或城市评分工具。

## 2.1 · 机场定位与历史城区完整名录（2026-11-28）

- 机场标记改为AACM AIP公布的跑道中点：22°08′58″N、113°35′29″E。客运大楼单独标注；以OSM跑道、滑行道、停机坪和航站楼几何绘制机场。机场地物优先于装饰植被分类。
- 澳门历史城区30处完整收录：22处历史建筑、8个广场前地。保留另外2处文化精选地点，独立计数。总地点从29增至54；旧版“29”为所有类别的总数。
- 文化顾问提供完整名录、搜索、逐点定位及官方详情。相邻点聚合为×数量，点击展开；单点数字沿用文化局游径编号。文化模式自动适配全30处范围。
- 重建补充地物：`python scripts/build_landmarks.py`；再执行`python scripts/build_site.py`。提取的30点JSON及OSM几何保留在`research/airport-heritage-20261128/`。
- 地点使用官方地图代表点，机场使用官方ARP；图示不表示建筑范围或旅客入口。


## v2.2 — hex interaction repair (2026-11-28)

Default-view hexes previously had no hit target: only POI/banner hits and conditional district polygon hits were handled. The renderer now converts screen coordinates to the signed odd-row grid used by the atlas. Every grid cell has hover feedback and a stable selected outline. Land cells open their 2021 statistical district; water, surrounding land and missing coverage have explicit tile information. Statistical values remain district-wide, never invented cell-level counts.

Marker/cluster hits remain higher priority. Single taps wait 260 ms so a double tap can zoom without selecting; movements over 5 px pan. Cancellation, pinch and loss of focus discard pending selections. Tile IDs and city tabs survive URL restoration. Enter/Space selects the hovered or view-center tile; Esc clears. On mobile, tile details use a bottom sheet and keep the selected hex visible above it.

- `dist/hex-grid.js`: inverse grid lookup, signed atlas offsets, URL validation.
- `dist/map-v2.js`: hit priority, hover/selection drawing and gesture handling.
- `dist/v2.js`: tile context, statistical scope, panel state and URL restoration.
- `node scripts/check_hex_grid.cjs`: 7,154 cell centers, near-edge/vertex interior samples, three camera transforms, invalid IDs, heritage/airport regressions (114,464 geometric assertions).
- `research/hex-interaction-20261128/verification.json`: pinned primary-source comparison, actual browser checks, screenshots and precise validation limits.

The airport geometry/ARP and 30 World Heritage components from v2.1 are retained.

## 2.3 · 协和院区、水塘与数据时效核验（2026-11-28）

旧协和点位 `[113.56497,22.13315]` 落在真实的石排湾水塘。医院官网的交通指南和联系页面均嵌入同一OSM地图点：`[113.565285,22.136492]`（WGS84）。两点相距373.03米，修正方向为北偏东。原点来源未记录，不能断言其错误由GCJ-02/WGS84混用造成。

本次采用医院官方代表点，并补绘OSM院区轮廓、标注石排湾水塘。原有水陆几何已把真实院区识别为陆地，因此保留原海岸及水塘，不把真实水面改成陆地。院区轮廓不是法定地籍界线，代表点不是患者入口。

### 来源时效与替换方案

| 来源 | 本次核验的日期 / 版本 | 用途和状态 |
| --- | --- | --- |
| [协和官网交通指南](https://www.cmm-pumch.gov.mo/transportation-guide/)与联系页面 | 2026-11-28读取；网页未公布地图编辑日期 | 已采用其嵌入OSM地图的WGS84点；官网另有高德链接，未直接混用坐标 |
| [OSM院区](https://www.openstreetmap.org/way/428421340) | way 428421340 v8；way更新2025-05-19 | 2026-11-28读取，作为院区轮廓；不采用其旧建设状态标签 |
| [OSM石排湾水塘](https://www.openstreetmap.org/way/108771115) | way 108771115 v20；way更新2026-07-29 | 2026-11-28读取，核对仍存水体；原底图水体保留 |
| [官方网上地图更新说明](https://geomatics.dsscu.gov.mo/en/services_system.html) | 页面标示底图2026/10 | 可供核对；本版未全量换用官方底图 |
| [官方数码化地图](https://geomatics.dsscu.gov.mo/zh-hant/geographical_typeMap.html) | 官方说明每月更新 | SHP 1:1000/1:5000适合离线几何替换；须申请订购、核对坐标系及使用许可；尚未取得 |
| [官方地图API](https://geomatics.dsscu.gov.mo/mapapi/) | 2026年服务 | 须审核接入，有额度限制；地图服务不等于可下载再分发的完整SHP；尚未接入 |

下载时间、way编辑时间、官方底图月份和2021普查统计年份分别记录，不互相替代。底图仍为2026-11-27 OSM快照，局部资料于11月28日核验。

### 重建与验证

```sh
python scripts/fetch_hospital_pages.py
python scripts/build_hospital_data.py
python scripts/build_site.py
node scripts/check_hospital_geography.cjs
node scripts/check_hex_grid.cjs
```

- `research/hospital-land-20261128/source-audit.json`保存原始点、官方点、373.03米位移、地物版本和原始响应SHA256。
- 空间检查验证官方点位于院区、点及对应六边形中心均为陆地；原错误点及水塘采样格仍为水域。
- 浏览器真实点击院区格H4493显示“城市地表”，水塘格H4565显示“水域”；机场ARP、世遗30点、全部54点与六边形命中回归保留。
- 全54点的水陆筛查另记录外港码头、黑沙海滩两处岸边点待独立核对，本次未改动或宣称其精度已经验证。
