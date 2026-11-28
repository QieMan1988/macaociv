"""Extract official Censos 2021 tables, retaining their different denominators.

Usage: python scripts/extract_census.py /path/to/research-v2
Requires pdftotext -layout output census-full.txt and official GIS responses.
No interpolation of suppressed or unavailable statistics.
"""
from pathlib import Path
import sys,re,json,hashlib,gzip,math,struct
ROOT=Path(__file__).resolve().parents[1]
RAW=Path(sys.argv[1]); OUT=ROOT/'data/raw'; OUT.mkdir(exist_ok=True)
pages=(RAW/'census-full.txt').read_text().split('\f')
features=json.loads((RAW/'districts-native.json').read_text())['features']
sys.path.insert(0,str(RAW.parent/'python-deps'))
from pyproj import Transformer
projector=Transformer.from_crs('EPSG:8433','EPSG:4326',always_xy=True)
for f in features:
    f['geometry']['rings']=[[list(projector.transform(x,y)) for x,y in r] for r in f['geometry']['rings']]
districts={int(f['attributes']['Zona']):dict(id=int(f['attributes']['Zona']),name=f['attributes']['Desc_CN'],traditional=f['attributes']['Desc_C'],en=f['attributes']['Desc_P'],rings=f['geometry']['rings'],households=f['attributes']['hh_count'],gisDensity=f['attributes']['density'],gisElderShare=f['attributes']['old_per']*100) for f in features if f['attributes']['Zona']<=23}
def nums(s):
    return [0 if x.strip()=='-' else int(x.replace(' ','')) for x in re.split(r'\s{2,}',s.strip())]
def getrows(page):
    rows=[];pending=''
    for line in pages[page-1].splitlines():
        if line.strip() in ['路環區','大學及北安灣區']:pending=line.strip();continue
        m=re.match(r'^(.*?)\s{2,}([\d-][\d\s-]*)$',line)
        if not m:continue
        name=m[1].strip()
        if not re.search('[\u4e00-\u9fff]',name):
            if pending and name.startswith('('):name=pending;pending=''
            else:continue
        if name.startswith('2021'):continue
        rows.append((name,nums(m[2]),len(line)-len(line.lstrip())))
    return rows
def districtrows(page,keys):
    rows=getrows(page); assert len(rows)==24,(page,len(rows),rows)
    total=dict(zip(keys,rows[0][1])); assert len(rows[0][1])==len(keys)
    for i,(_,values,_) in enumerate(rows[1:],1):
        assert len(values)==len(keys),(page,i,values)
        districts[i].update(dict(zip(keys,values)))
    for k in keys:assert sum(d[k] for d in districts.values())==total[k],(page,k)
    return total
for pn,ids in [(118,[7,8,9,10,11,12,16,17]),(119,[13,14,15,1,2,3,4,5,6]),(120,[None,18,19,20,21,22,23])]:
    age=[];sex=[]
    for l in pages[pn-1].splitlines():
        m=re.search(r'\b(MF|M|F)\s{2,}([\d\s]+)$',l)
        if not m:continue
        vals=nums(m[2]);assert len(vals)==len(ids),(pn,vals)
        if m[1]=='MF':age.append(vals)
        if len(sex)<3:sex.append(vals)
    assert len(age)==15,(pn,len(age))
    for j,i in enumerate(ids):
        if not i:continue
        d=districts[i];d['population']=age[0][j];d['male']=sex[1][j];d['female']=sex[2][j];d['ageBins']=[a[j] for a in age[1:]]
        d['children']=sum(d['ageBins'][:3]);d['elder']=d['ageBins'][-1];d['workingAge']=sum(d['ageBins'][3:-1]);assert sum(d['ageBins'])==d['population']==d['male']+d['female']
birthkeys=['birthTotal','bornMacao','bornMainland','bornHK','bornTaiwan','bornPhilippines','bornOtherAsia','bornPortugal','bornOther']
edukeys=['educationTotal','primaryIncomplete','primary','junior','senior','diploma','tertiary','educationOther']
laborkeys=['laborUniverse','laborForce','employed','unemployed','inactive']
tenurekeys=['tenureTotal','owner','renter','employer','tenureOther']
vehiclekeys=['vehicleHouseholds','noVehicle','hasVehicle','motoOnly','carOnly','carAndMoto']
totals={}
for p,keys in [(165,birthkeys),(167,edukeys),(169,laborkeys),(188,tenurekeys),(197,vehiclekeys)]:totals.update(districtrows(p,keys))
industryNames=[]; occupationNames=[]
for page,ids in [(171,[None,1,2,3,4,5,6,7]),(172,[8,9,10,11,12,13,14,15]),(173,[16,17,18,19,20,21,22,23])]:
    rows=[r for r in getrows(page) if r[2]==0][1:]
    assert len(rows)==15,(page,len(rows))
    if page==171:industryNames=[r[0] for r in rows];totals['industry']=[r[1][0] for r in rows]
    for j,i in enumerate(ids):
        if i:districts[i]['industry']=[r[1][j] for r in rows]
for page,ids in [(174,[None,1,2,3,4,5]),(175,[6,7,8,9,10,11]),(176,[12,13,14,15,16,17]),(177,[18,19,20,21,22,23])]:
    rows=[r for r in getrows(page) if r[2]==0][1:]
    assert len(rows)==9,(page,len(rows),rows)
    if page==174:occupationNames=[r[0] for r in rows];totals['occupation']=[r[1][0] for r in rows]
    for j,i in enumerate(ids):
        if i:districts[i]['occupation']=[r[1][j] for r in rows]
p2011=[10578,38263,66875,57249,22052,23711,27103,24409,43668,27639,26253,5516,13659,11767,21423,37759,11085,9762,55412,6243,3152,3928,4262]
density=[54891,91105,153104,114095,26095,112592,144424,126948,141621,79466,92962,18523,21650,6790,45109,76629,29985,13418,88010,28016,1580,3544,2662]
for i,d in districts.items():
    d['population2011']=p2011[i-1];d['density']=density[i-1]
    d['growth']=(d['population']/d['population2011']-1)*100
    for k,den in [('children','population'),('elder','population'),('tertiary','educationTotal'),('owner','tenureTotal'),('renter','tenureTotal'),('bornMacao','birthTotal'),('hasVehicle','vehicleHouseholds')]:d[k+'Share']=d[k]/d[den]*100
    d['unemployment']=d['unemployed']/d['laborForce']*100
    d['laborParticipation']=d['laborForce']/d['laborUniverse']*100
    assert sum(d['industry'])==sum(d['occupation'])==d['employed'],(i,'employment')
    assert d['educationTotal']==d['population']-d['children'],(i,'15+')
    assert sum(d[k] for k in birthkeys[1:])==d['population']
    assert sum(d[k] for k in edukeys[1:])==d['educationTotal']
    assert d['owner']+d['renter']+d['employer']+d['tenureOther']==d['tenureTotal']
assert sum(d['population'] for d in districts.values())==681293
totals.update(population=681293,children=sum(d['children'] for d in districts.values()),elder=sum(d['elder'] for d in districts.values()),male=sum(d['male'] for d in districts.values()),female=sum(d['female'] for d in districts.values()),population2011=sum(p2011),households=sum(d['households'] for d in districts.values()))
assert totals['households']==202579
result=dict(year=2021,universe='陆上人口；2021年8月人口普查。水域人口777人另列，不纳入23个陆上统计分区。',districts=list(districts.values()),totals=totals,industryNames=industryNames,occupationNames=occupationNames,ageLabels=['0–4','5–9','10–14','15–19','20–24','25–29','30–34','35–39','40–44','45–49','50–54','55–59','60–64','65+'],qualityNotes=['青洲与望厦GIS属性密度与正式普查报告不一致；统计取正式报告，GIS仅提供边界与已核对的住户数。','2021年路环统计分区包含路氹填海区；大学及北安湾分区包括澳门大学横琴校区。','学历分母为15岁及以上陆上人口；劳动分母为16岁及以上；住宅单位住户产权与所有陆上住户为不同分母。','就业按居住地归属，不能解释为区内工作岗位、企业产值或区内GDP。'])
(OUT/'census2021.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')))
manifest={f.name:dict(bytes=f.stat().st_size,sha256=hashlib.sha256(f.read_bytes()).hexdigest()) for f in [RAW/'census-full.pdf',RAW/'census-summary.pdf',RAW/'districts-native.json',RAW/'density-features.json',RAW/'landcover-9-native.json',RAW/'landcover-10-native.json',RAW/'N22E113.hgt.gz']}
manifest['coordinate_processing']={'input':'DSEC native Macau metric grid; service labels it wkid 3064, which does not match EPSG:3064','used_crs':'EPSG:8433 Macau Grid','output':'EPSG:4326 WGS84','method':'PyProj inverse Macau Grid + Macao 1920 to WGS84 (1)','caveat':'Conceptual map; no survey accuracy asserted. Bounds verified against Macao extent and rendered coastline.'}
manifest['source_urls']={'census-full.pdf':'https://www.dsec.gov.mo/getAttachment/b9cf8539-4731-48a9-8319-116d761ea03a/C_CEN_PUB_2021_Y.aspx','census-summary.pdf':'https://www.dsec.gov.mo/getAttachment/dfc328bb-b9ec-47a4-a61e-a912eab7fbab/2021ResultSummary.aspx','gis_service':'https://www.dsec.gov.mo/CensusGIS/rest/services/Production2021/Census2021_Density23_CN_v2/MapServer','N22E113.hgt.gz':'https://s3.amazonaws.com/elevation-tiles-prod/skadi/N22/N22E113.hgt.gz'}
(OUT/'census2021-manifest.json').write_text(json.dumps(manifest,indent=2))
print(json.dumps(dict(districts=len(districts),population=totals['population'],employed=totals['employed'],industryGroups=len(industryNames),occupationGroups=len(occupationNames),assertions='passed'),ensure_ascii=False))
