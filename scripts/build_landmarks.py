"""Build the complete historic-centre inventory and georeferenced airport layer.

Coordinates are copied from the Cultural Affairs Bureau's published route map.
Airport ARP is the AACM AIP runway midpoint; physical features are OSM geometry.
The downloaded source snapshots are retained under research/airport-heritage-20261128.
"""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'research/airport-heritage-20261128'
official = json.loads((RAW / 'official-heritage-points.json').read_text())
# Keys follow the official walking-route numbers, not the different WH directory order.
catalog = [
 ('ama','妈阁庙','temple','媽閣廟 A-Ma Temple',1),
 ('ama-square','妈阁庙前地','square','媽閣廟前地 Barra Square',26),
 ('moorish-barracks','港务局大楼（原摩尔兵营）','heritage','摩爾兵營 港務局大樓 Moorish Barracks',2),
 ('lilau-square','亚婆井前地','square','亞婆井 Lilau Square',3),
 ('mandarin','郑家大屋','heritage','鄭家大屋 Mandarin House',4),
 ('st-lawrence','圣老楞佐堂（风顺堂）','heritage','聖老楞佐堂 風順堂 St Lawrence',5),
 ('st-joseph','圣若瑟修院及圣堂','heritage','聖若瑟修院 聖堂 St Joseph Seminary Church',6),
 ('st-augustine-square','岗顶前地','square','崗頂前地 St Augustine Square',7),
 ('dom-pedro','岗顶剧院','heritage','崗頂劇院 Dom Pedro V Theatre',8),
 ('ho-tung','何东图书馆','heritage','何東圖書館 Sir Robert Ho Tung Library',9),
 ('st-augustine','圣奥斯定堂','heritage','聖奧斯定堂 St Augustine Church',10),
 ('leal-senado','市政署大楼','heritage','民政總署大樓 市政廳 Leal Senado Building',11),
 ('senado','议事亭前地','square','議事亭前地 Senado Square',12),
 ('sam-kai','三街会馆（关帝庙）','temple','三街會館 關帝廟 Sam Kai Vui Kun Kuan Tai',13),
 ('holy-house','仁慈堂大楼','heritage','仁慈堂 Holy House of Mercy',14),
 ('cathedral','主教座堂（大堂）','heritage','主教座堂 大堂 Cathedral',15),
 ('cathedral-square','大堂前地','square','大堂前地 Cathedral Square',27),
 ('lou-kau','卢家大屋','heritage','盧家大屋 Lou Kau Mansion',16),
 ('st-dominic','玫瑰圣母堂（板樟堂）','heritage','玫瑰聖母堂 板樟堂 St Dominic Church',17),
 ('st-dominic-square','板樟堂前地','square','板樟堂前地 St Dominic Square',28),
 ('stpaul','大三巴牌坊','ruins','大三巴 聖保祿 Ruins of St Paul',18),
 ('jesuit-square','耶稣会纪念广场','square','耶穌會紀念廣場 Company of Jesus Square',29),
 ('na-tcha','哪咤庙（大三巴）','temple','哪吒廟 哪咤廟 Na Tcha Temple',19),
 ('old-city-walls','旧城墙遗迹','ruins','舊城牆 城牆遺跡 Old City Walls',20),
 ('mount-fortress','大炮台','heritage','大炮台 中央炮台 Mount Fortress',21),
 ('st-anthony','圣安多尼堂（花王堂）','heritage','聖安多尼堂 花王堂 St Anthony Church',22),
 ('casa-garden','东方基金会会址','heritage','東方基金會 賈梅士花園房屋 Casa Garden',23),
 ('protestant-cemetery','基督教坟场','heritage','基督教墳場 Protestant Cemetery',24),
 ('camoes-square','白鸽巢前地','square','白鴿巢前地 Camoes Square',30),
 ('guia','东望洋炮台及灯塔','lighthouse','東望洋 炮台 燈塔 聖母雪地殿 Guia Fortress Lighthouse',25),
]
assert len(official) == len(catalog) == 30
pois = []
for item, (pid, name, symbol, aliases, wh_id) in zip(official, catalog):
    number = int(item['properties']['num'])
    heritage_type = 'square' if symbol == 'square' else 'building'
    pois.append(dict(
        id=pid, name=name, formalName=item['properties']['message'].strip(),
        aliases=aliases + ' 澳门历史城区 世界遗产 世遗 文化 UNESCO heritage',
        category='culture', region='peninsula', coord=item['geometry']['coordinates'],
        symbol=symbol, priority=10 if pid=='stpaul' else 9 if pid in ['ama','senado','guia'] else 7,
        description=('澳门历史城区的8个广场前地之一，连接周边历史建筑和日常街巷。' if heritage_type=='square'
                     else '澳门历史城区的22处历史建筑组成地点之一，与周围街巷共同构成世界遗产的城市空间。'),
        source='heritage-route', heritage=True, heritageType=heritage_type,
        routeNumber=number, whId=wh_id, focusZoom=7,
        officialUrl=f"https://www.culturalheritage.mo/gb/plans/21010/{item['route']}",
        inventoryUrl=f'https://www.wh.gov.mo/gb/site/detail/{wh_id}',
        locationNote='定位采用澳门文化局游径地图公布的经纬度，代表官方地图点位；不表示建筑或遗产范围的边界。',
    ))
assert sum(p['heritageType']=='building' for p in pois)==22
assert sum(p['heritageType']=='square' for p in pois)==8
osm = json.loads((RAW / 'osm-airport.json').read_text())
features = [dict(osmId=f"way/{e['id']}", kind=e['tags']['aeroway'],
                 name=e['tags'].get('name',''),ref=e['tags'].get('ref',''),
                 width=e['tags'].get('width'),
                 g=[[p['lon'],p['lat']] for p in e['geometry']])
            for e in osm['elements'] if e.get('geometry') and e.get('tags',{}).get('aeroway') in ['runway','taxiway','apron','terminal']]
terminal = next(f for f in features if f['osmId']=='way/138258237')
# Polygon centroid in geographic coordinates, sufficient at this small scale.
ring=terminal['g']; cross=[a[0]*b[1]-b[0]*a[1] for a,b in zip(ring,ring[1:])]
area2=sum(cross)
terminal_center=[sum((a[k]+b[k])*c for a,b,c in zip(ring,ring[1:],cross))/(3*area2) for k in [0,1]]
arp=[113+35/60+29/3600,22+8/60+58/3600]
airport=dict(arp=arp,terminal=terminal_center,features=features,
             crs='EPSG:4326',retrieved='2026-11-28',osmTimestamp=osm.get('osm3s',{}).get('timestamp_osm_base'),
             attribution='© OpenStreetMap contributors · ODbL',
             arpSource='https://www.aacm.gov.mo/static/2026/10/20/35ffef2e-f2a9-4002-9ab8-040a8deaaf0c.pdf?filename=AIRAC+AMDT+01%2F26')
sources=[
 dict(id='heritage-route',title='澳门历史城区游径 · 30个景点及地图坐标',publisher='澳门特别行政区政府文化局',period='22处历史建筑 + 8个广场前地；2026-11-28核验',published=None,url='https://www.culturalheritage.mo/gb/plans/21010',scope='本版完整收录澳门历史城区30处组成地点，坐标直接来自文化局游径地图。30处共同属于一个世界遗产项目；另有2处非世遗文化精选地点，不混入世遗数。'),
 dict(id='airport-aip',title='VMMC AD 2.2 · 澳门国际机场参考点',publisher='澳门民航局 AACM',period='AIRAC AMDT 01/26',published='2026-10-20（文件路径日期）',url=airport['arpSource'],scope='机场参考点 ARP 为22°08′58″N、113°35′29″E，位置为跑道中点。本图把机场标记固定到该点，并把客运大楼独立标注；跑道、滑行道及建筑轮廓来自OSM。'),
 dict(id='airport-geometry',title='澳门国际机场跑道、滑行道、停机坪与航站楼几何',publisher='OpenStreetMap contributors',period='2026-11-28查询快照',published=None,url='https://www.openstreetmap.org/way/678328343',scope='以真实地物线和面绘制机场，保留OSM对象ID。地物按WGS84显示；样式为策略地图表达，屏幕线宽适当放大以便识别。© OpenStreetMap contributors，ODbL。'),
]
output='/* Generated by scripts/build_landmarks.py; official sources retained in research. */\n'
output+='window.MACAO_AIRPORT='+json.dumps(airport,ensure_ascii=False,separators=(',',':'))+';\n'
output+='(function(D){\nconst records='+json.dumps(pois,ensure_ascii=False,separators=(',',':'))+';\n'
output+='for(const p of records){const i=D.pois.findIndex(x=>x.id===p.id);if(i>=0)D.pois[i]=p;else D.pois.push(p);}\n'
output+='D.sources.push(...'+json.dumps(sources,ensure_ascii=False,separators=(',',':'))+');\n'
output+='Object.assign(D.pois.find(p=>p.id==="airport"),'+json.dumps(dict(coord=arp,focusZoom=3.2,source='airport-aip',description='位于氹仔东侧。机场旗标指向民航局公布的机场参考点，即跑道中点；西侧客运大楼另有标注，跑道与航站区通过滑行道连接。',locationNote='机场参考点 ARP：22°08′58″N、113°35′29″E（WGS84），并非旅客入口或客运大楼。航站楼及跑道地物轮廓来自OpenStreetMap。'),ensure_ascii=False)+');\n'
output+='Object.assign(D.lenses.find(l=>l.id==="culture"),{fact:"30",unit:"处世遗组成地点 · 完整收录",note:"22处历史建筑与8个广场前地已全部收录；另列2处文化精选地点。缩放会聚合相邻标记，点击数字可展开，完整清单始终可查。",source:"heritage-route"});\n'
output+='})(window.MACAO_DATA);\n'
(ROOT/'dist/landmark-data.js').write_text(output)
(ROOT/'data/raw/heritage/official-30.json').write_text(json.dumps(pois,ensure_ascii=False,indent=2))
print(json.dumps(dict(heritage=len(pois),buildings=22,squares=8,airportFeatures=len(features),arp=arp,terminal=terminal_center)))
