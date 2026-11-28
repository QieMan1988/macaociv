"""Build the user-facing comparison from the same 36 rows as the app."""
from pathlib import Path
import ast, base64, csv, hashlib, html, json, re, shutil, subprocess

ROOT=Path(__file__).resolve().parents[1]
SHARED=Path('/workspace/shared/macaociv-v2')
OUT=ROOT/'research'
rows=ast.literal_eval(re.search(r'const auditRows=(\[.*?\n\]);', (ROOT/'dist/v2.js').read_text(), re.S)[1])
assert len(rows)==36
evidence=[
 '桌面1363×937与390/768像素宽布局实际打开，地图正常绘制。',
 '9个上游源模块逐文件SHA256一致；图形图鉴与近景截图核验。',
 '地形和人口密度视图实测；旗标分别显示地点与分区数值。',
 '顶部四项显示及来源定义核验；保留全澳统计范围。',
 '桌面拖动及缩放代码核验；触控双指已实现，未进行物理触屏实测。',
 '全景归位及缩放控件代码/界面核验；小地图映射与视窗绘制源码核验。',
 '三个视口截图可见小地图和视窗；没有做独立定位精度测量。',
 '搜索黑沙环，返回两个统计分区并可打开档案；别名规则源码核验。',
 '道路与轻轨开关实际切换；仅作地图表达，不声称导航级连通性。',
 '29处精选地点和7项图层开关核验；未声称完整设施覆盖。',
 '14个数值透镜逐一点击：13项为23/23分区，高程517/517地图陆地格。',
 '六项人口类透镜逐项切换；总量、年龄、性别分项断言通过。',
 '四项学历/居住指标逐项切换；学历与产权分母从原表校核。',
 '三项就业/生活透镜逐项切换；就业、住户与车辆原表总量校核。',
 '界面与口径说明明确缺口；没有构造这些分区热力图。',
 '密度≥100000得到6/23；直方图拖动得到46070–113772范围和7/23。',
 '缺失斜纹渲染源码、时期标签及比例分母核验。',
 '搜索打开分区、查看边界；导出23个MultiPolygon，路环保留4块外环。',
 '同一分区的六个栏目逐项打开；内容非空，无NaN/undefined。',
 '市民视图实际截图；20个人形和精确人数并存，取整方法源码核验。',
 '15行业、9职业加总均等于363266就业人口；界面及LQ公式源码核验。',
 '全澳GDP保留来源与年份；分区页明确没有分区GDP，未按人口分配。',
 '两个黑沙环分区比较表实际打开；任意选择与规模近邻排序源码核验。',
 '9组顾问逐项切换，内容非空；主题按澳门资料本地适配。',
 '排序、选列控件核验；林茂塘搜索为1/23；清除条件恢复23/23。',
 '轴选为学历/自置居所；拖动框选得到9/23；清除恢复全部分区。',
 '实际下载并解析CSV/PNG/MP4/离线HTML/GeoJSON；完整JSON结构源码核验。',
 '百科来源、口径、对照与图鉴实际打开；来源链接保留到文件中。',
 '数值筛选写入URL，重开URL仍为6/23；其余状态字段序列化源码核验。',
 '实际下载PNG，Pillow确认1600×1050 RGBA图像。',
 '图鉴4个Canvas和人口SVG实际打开、截图观察。',
 '实际编码并下载，ffprobe确认H.264、1280×720、24fps、288帧、12秒。',
 '与参考项目覆盖范围对照，标为不适用或缺数据；无伪造占位量。',
 '390×844和768×844网页宽度等于内容宽度；手机面板展开/切换/关闭实测。快捷键源码核验。',
 '普查原表、GIS范围和UI时期核验；三个时期没有混称为实时数据。',
 '上游LICENSE存在，9份原文件哈希一致；数据许可单列。'
]
assert len(evidence)==len(rows)
for name in ['overview.jpg','citizens.jpg','responsive.jpg','filtered.csv','districts.geojson']:
    shutil.copy2(SHARED/name,OUT/'qa-v2'/name)
video=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,width,height,r_frame_rate,nb_frames','-show_entries','format=duration','-of','json',str(SHARED/'trailer.mp4')]))
qa={'date':'2026-11-27','referenceChinaCommit':'386760928b3c6615fb44e4a8fb4fbebb5489f3d5','referenceUSArchiveSHA256':'52b3b2c3cf189b8ceff2376c48188db7ec88634d6a0f73ae254077ed50306314','uiTestEnvironment':'Chromium desktop; same-origin iframe viewport checks at 390×844 and 768×844','limitations':['No physical touch-device test','No Safari/Firefox compatibility certification','No pixel-identical or exhaustive upstream developer-tool parity claim','China reference checked at fixed README/source commit, not every Chinese UI path clicked'],'rows':[dict(zip(['id','feature','usaciv','chinaciv','macaociv','scope','verification'],r+[e])) for r,e in zip(rows,evidence)],'exports':{'video':video,'files':{p.name:{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in [SHARED/'filtered.csv',SHARED/'share.png',SHARED/'trailer.mp4',SHARED/'offline.html',SHARED/'districts.geojson']}},'dataChecks':{'districts':23,'landPopulation':681293,'waterPopulationSeparatelyReported':777,'employed':363266,'industryGroups':15,'occupationGroups':9,'densityGE100000':6,'multiPolygonFeatures':23,'coloaneSeparatePolygons':4,'upstreamFilesHashMatched':9}}
(OUT/'MacaoCiv-v2-qa.json').write_text(json.dumps(qa,ensure_ascii=False,indent=2))
def esc(s):return html.escape(str(s))
table=''.join('<tr>'+''.join('<td>'+esc(c)+'</td>' for c in r+[e])+'</tr>' for r,e in zip(rows,evidence))
def picture(name,caption):
    b=base64.b64encode((SHARED/name).read_bytes()).decode()
    return f'<figure><img src="data:image/jpeg;base64,{b}" alt="{esc(caption)}"><figcaption>{esc(caption)}</figcaption></figure>'
report='''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MacaoCiv v2 · 逐项校验与改进报告</title><style>
:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#eef1eb;color:#233c38;font:16px/1.75 system-ui,"Microsoft YaHei",sans-serif}main{max-width:1320px;margin:auto;padding:44px 28px}header{padding:36px;background:#183d3e;color:#f3efd2;border-top:4px solid #b6a66a}h1{font-size:34px;line-height:1.3;margin:8px 0 18px}h2{margin-top:42px;border-bottom:1px solid #bdc6b9;padding-bottom:8px}h3{margin-top:28px}p{max-width:1000px}a{color:#256f78}header a{color:#e9d486}.eyebrow{letter-spacing:.15em;font-size:12px}.note{background:#e2e9dc;border-left:4px solid #9b995e;padding:14px 18px}.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;font-size:13px;line-height:1.6}th,td{padding:12px 10px;border:1px solid #c9d1c5;text-align:left;vertical-align:top}th{background:#244c49;color:#fff;position:sticky;top:0}td:nth-child(1){width:38px}td:nth-child(2){min-width:120px}td:nth-child(5){min-width:220px}td:nth-child(7){min-width:250px}tbody tr:nth-child(even){background:#e8ede4}figure{margin:22px 0}img{width:100%;height:auto;border:1px solid #b6c0b4}figcaption{font-size:13px;color:#61716a}li{margin:7px 0}code{font-size:12px;overflow-wrap:anywhere}footer{margin-top:40px;color:#62736d;font-size:13px}@media(max-width:600px){main{padding:18px 12px}header{padding:22px}h1{font-size:26px}}@media print{body{background:white}main{max-width:none;padding:0}th{position:static}h2{break-after:avoid}tr,figure{break-inside:avoid}a{color:inherit}}
</style><main><header><div class="eyebrow">MACAOCIV 2.0 · COMPARATIVE AUDIT · 2026-11-27</div><h1>澳门图志：从参考项目到可用的澳门版本</h1><p>本轮把两个参考项目拆成36个可比较的功能、视觉与数据维度，对第一版的缺口逐项补齐，并记录实际验证方式。结论是：核心地图、城区视图、数据探索与视觉语言已明显对齐；美国专有数据和澳门缺失数据不能用外观一致来冒充指标一致。</p><p><a href="https://macaociv-city-atlas.coolgwt.chatgpt.site">打开澳门图志</a> · <a href="https://karpathy.ai/usaciv/">usaciv</a> · <a href="https://github.com/threeaus/chinaciv/tree/386760928b3c6615fb44e4a8fb4fbebb5489f3d5">chinaciv固定提交</a></p></header>
<h2>1. 两个参考项目本来就不完全同功能</h2><p>usaciv的参考发布包提供更完整的数值透镜、City View、常驻顾问与Explorer。chinaciv固定提交更侧重中国地理与城市统计适配，强调来源覆盖、年份和缺失值；README仍把完整顾问与数值透镜列为后续工作。因此本次以美国版的交互和美术为主要目标，以中国版的数据适配规则作参照。</p><p>美国版核验包括实际页面操作和发布源码；中国版核验基于固定提交的README与相关源码。下表是36个可比较的产品维度，不表示覆盖了两个仓库的全部离线数据处理和开发辅助模块。</p>
<h2>2. 第一版的不足与改进</h2><ul><li>地图被固定侧栏挤压：改为全屏地图、紧凑资源栏、底部工具栏和按需打开的顾问/城区面板。</li><li>地形与城市是简化重绘：直接复用MIT许可的上游绘图、人口小人和城市模块，保留文件哈希与许可。</li><li>主题只是地点分类：新增23个官方统计分区、14项数值透镜、直方图、区间筛选和缺失值显示。</li><li>详情只能看地点：新增六栏城区视图、年龄/学历/出生地人口结构、15行业、9职业及两区比较。</li><li>缺少分析工作流：新增9组顾问、可排序选列的表格、散点轴选择、框选联动与CSV导出。</li><li>分享与移动使用不完整：新增视图URL恢复、PNG、MP4、离线HTML和手机面板关闭逻辑。</li><li>修复校验中发现的问题：数字输入应用不明确、清除筛选没有刷新表格、散点文字描边、离线导出按钮不匹配、分区GeoJSON岛屿/空洞表达及窄屏指标换行。</li></ul>
<h2>3. 最终界面</h2>'''
report+=picture('overview.jpg','桌面全景：同一套地形笔触、金边旗标、小地图和紧凑工具栏。')
report+=picture('citizens.jpg','城区档案：黑沙环及佑汉区，人口小人与精确人数并列。')
report+=picture('responsive.jpg','响应式检验：390×844手机与768×844平板。两者内容宽度均未溢出。')
report+='''<h2>4. 36项逐一对照</h2><p class="note">“已实现”表示本版功能存在；“本地适配”表示采用澳门合理对应项。最后一列区分实际界面验证、数据核验和源码核验，不把尚未实机测试的行为写成已经实测。</p><div class="table-wrap"><table><thead><tr><th>ID</th><th>功能</th><th>usaciv</th><th>chinaciv固定版</th><th>澳门v2</th><th>实施范围</th><th>本次校验与结果</th></tr></thead><tbody>'''+table+'''</tbody></table></div>
<h2>5. 可以复查的具体结果</h2><ul><li>14个数值透镜逐一切换；13项分区指标均显示23/23，高程为517个地图陆地格。</li><li>人口密度最小值100000：地图与探索器均为6/23，重新打开视图URL保持此结果。</li><li>散点图拖动框选：9/23；清除框选恢复23/23。直方图拖动：46070–113772，7/23。</li><li>搜索“林茂塘”：1/23；下载CSV为2021年、人口30329、密度144424，与原表一致。</li><li>6个城区栏目、9组主题顾问、5章导览实际打开；核心内容无空白、NaN或undefined。</li><li>PNG实际文件1600×1050；短片实际文件H.264、1280×720、24fps、288帧、12秒。</li><li>离线HTML实际下载成功；GeoJSON实际下载并解析，23个MultiPolygon，路环保留4个独立多边形。</li><li>23区人口加总681293；水域777人另列；15行业与9职业均加总到363266就业人口。9份上游源码SHA256与原始清单一致。</li></ul>
<h2>6. 仍然保留的边界</h2><p>本版没有可比的澳门分区GDP、收入、房价、通勤、宽带，以及完整同年设施名录与容量。29处地点是精选名录。就业行业按居民居住地统计，不能解释成区内企业岗位或产值。军事、宗教、灾害和货运不能直接照搬美国口径。</p><p>地图装饰没有逐建筑、逐树或人口容量意义。高程来自约30米原始网格的格中心采样；山林体块包含概略山地区域引导。地理概化不用于导航、测绘或淹水判断。</p><p>本轮验证使用Chromium和同源iframe模拟手机/平板视口，未做物理触屏、多浏览器兼容性认证或全面性能基准。视觉对齐指绘图体系、色彩、旗标和信息层级一致，不是把澳门强行做成美国地图的像素复制。</p>
<h2>7. 来源、版本与复算</h2><ul>
<li><a href="https://karpathy.ai/usaciv/usaciv-source.zip">usaciv作者源码包</a>，2026-11-27快照；SHA256：<code>52b3b2c3cf189b8ceff2376c48188db7ec88634d6a0f73ae254077ed50306314</code>。</li>
<li><a href="https://github.com/threeaus/chinaciv/tree/386760928b3c6615fb44e4a8fb4fbebb5489f3d5">chinaciv</a>：<code>386760928b3c6615fb44e4a8fb4fbebb5489f3d5</code>。</li>
<li><a href="https://www.dsec.gov.mo/getAttachment/b9cf8539-4731-48a9-8319-116d761ea03a/C_CEN_PUB_2021_Y.aspx">澳门2021人口普查详细结果</a>：年龄性别、出生地、学历、劳动、行业、职业、产权与车辆表。</li>
<li><a href="https://www.dsec.gov.mo/getAttachment/dfc328bb-b9ec-47a4-a61e-a912eab7fbab/2021ResultSummary.aspx">2021人口普查摘要</a>：分区密度与2011/2021人口。</li>
<li><a href="https://www.dsec.gov.mo/CensusGIS/rest/services/Production2021/Census2021_Density23_CN_v2/MapServer">DSEC普查GIS</a>：原生澳门米制网格按EPSG:8433转换WGS84；服务3064标记不能直接当成EPSG:3064。原始数据和处理记录保留。</li>
<li><a href="https://github.com/tilezen/joerd">Terrain Tiles / Joerd</a>：N22E113 HGT；<a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>：岸线、道路和轻轨，ODbL。</li></ul><p>统计时点分为2021分区、2025全澳、2026地图快照。完整来源、分母与许可在页面百科中；仓库保留提取脚本、总量断言、源文件哈希、GeoJSON和QA记录。</p><footer>MacaoCiv v2 · 2026-11-27 · 这份报告与网站使用同一份36项功能清单生成。</footer></main></html>'''
(OUT/'MacaoCiv-v2-audit.html').write_text(report)
print(json.dumps({'auditRows':len(rows),'reportBytes':len(report.encode()),'qa':'research/MacaoCiv-v2-qa.json'}))
