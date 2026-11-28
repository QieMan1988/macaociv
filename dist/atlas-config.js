(function(){
const D=window.MACAO_DATA,A=window.MACAO_ATLAS;
D.sources.push(
 {id:'census2021',title:'2021人口普查详细结果',publisher:'澳门统计暨普查局',period:'2021年8月普查',published:'2022年',url:'https://www.dsec.gov.mo/getAttachment/b9cf8539-4731-48a9-8319-116d761ea03a/C_CEN_PUB_2021_Y.aspx',scope:'表2–4年龄性别；表49出生地；表51学历（15岁及以上）；表53劳动（16岁及以上）；表55行业、56职业（居住地）；表67住宅单位住户产权；表74车辆拥有。23个陆上统计分区，水域777人另列。'},
 {id:'census-summary',title:'2021人口普查结果摘要',publisher:'澳门统计暨普查局',period:'2011与2021普查',published:'2022年',url:'https://www.dsec.gov.mo/getAttachment/dfc328bb-b9ec-47a4-a61e-a912eab7fbab/2021ResultSummary.aspx',scope:'23个统计分区的人口密度及2011、2021年人口；增长率由两个普查人口计算，不表示最新增长速度。'},
 {id:'census-gis',title:'2021普查地理资讯系统',publisher:'澳门统计暨普查局',period:'2021普查分区边界、绿地与公园图层',published:null,url:'https://www.dsec.gov.mo/gis/unidade/',scope:'统计分区几何经简化。GIS青洲与望厦属性和普查报告有差异，数值采用报告。新填海区域超出旧分区时无数据，不向外扩散人口。'},
 {id:'elevation',title:'Terrain Tiles / Joerd 高程数据',publisher:'Mapzen / Tilezen；上游包括SRTM等',period:'多时期静态高程；下载2026-11-27',published:null,url:'https://github.com/tilezen/joerd',scope:'N22E113 HGT，1角秒网格（约30米），展示网格中心取最近高程。属于地表高程，不用于精密测量或淹水判断。山体造型经夸张。'},
 {id:'usaciv-art',title:'usaciv 开放源码与绘图',publisher:'Andrej Karpathy及项目贡献者',period:'2026-11-27发布包快照',published:null,url:'https://karpathy.ai/usaciv/usaciv-source.zip',scope:'地形、城市、人口小人及MP4封装代码依MIT许可复用；保留许可证与原文件哈希。本地适配不把城市模型体量当作人口测量。'}
);
const spec=[
 ['population','人口','人','people','2021普查 · 陆上人口','全区人数，格内使用所属分区值，不代表每格人数。'],
 ['density','人口密度','人/km²','people','2021普查 · 官方密度','使用普查摘要公布的分区人口密度；颜色以对数缩放，便于看清差别。'],
 ['growth','十年人口增长','%','people','2011 → 2021','(2021人口÷2011人口−1)×100；边界沿用官方比较表，非最新年度增速。'],
 ['childrenShare','儿童占比','%','people','2021普查 · 0–14岁','0–14岁人数÷该区陆上人口。'],
 ['elderShare','长者占比','%','people','2021普查 · 65岁及以上','65岁及以上人数÷该区陆上人口。'],
 ['bornMacaoShare','澳门出生占比','%','people','2021普查 · 出生地','在澳门出生人数÷该区陆上人口；出生地不等同于国籍或居民身份。'],
 ['tertiaryShare','高等学历占比','%','knowledge','2021普查 · 15岁及以上','高等学历人数÷15岁及以上陆上人口。'],
 ['ownerShare','自置居所住户','%','housing','2021普查 · 住宅单位住户','拥有所住住宅单位的住户÷居于住宅单位的住户；不是住宅单位数量占比。'],
 ['renterShare','租赁居所住户','%','housing','2021普查 · 住宅单位住户','租赁所住住宅单位的住户÷居于住宅单位的住户。'],
 ['households','住户数','户','housing','2021普查 · 陆上住户','全部陆上住户；与产权透镜所用住宅单位住户分母不同。'],
 ['laborParticipation','劳动参与率','%','economy','2021普查 · 16岁及以上','劳动人口÷16岁及以上陆上人口。'],
 ['unemployment','失业率','%','economy','2021普查 · 劳动人口','失业人士÷陆上劳动人口。不是当前失业率。'],
 ['hasVehicleShare','拥有车辆住户','%','living','2021普查 · 陆上住户','拥有私家车及/或电单车的住户÷陆上住户；不是通勤方式。'],
 ['elevation','地表高程','m','land','静态地形 · 约30m原始采样','显示160m半径网格中心的高程采样；多时期地表数据。']
];
window.MACAO_FIELDS=spec.map(([key,label,unit,group,period,note])=>({id:'q-'+key,key,label,unit,group,period,note,source:key==='growth'||key==='density'?'census-summary':key==='elevation'?'elevation':'census2021',color:group==='people'?'#6ab5b2':group==='housing'?'#d2ad6e':group==='knowledge'?'#a698c9':group==='economy'?'#d2b96e':'#8db36d',quantitative:true}));
D.lenses.push(...window.MACAO_FIELDS.map(f=>({...f,icon:f.group==='knowledge'?'book':f.group==='land'?'tree':'chart',en:f.group.toUpperCase(),headline:f.label,desc:f.note,fact:'2021',unit:'人口普查',source:f.source,note:f.period+'；点击分区可查看准确数值。'})));
})();
