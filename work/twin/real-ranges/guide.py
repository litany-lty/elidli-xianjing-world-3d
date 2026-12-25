"""Assemble the offline field guide from screenshots, route stations and instrument logs."""
from pathlib import Path
from datetime import datetime, timezone, timedelta
from statistics import mean
import json
import html
import re
import shutil
import hashlib
import math

d=Path(__file__).parent
out=d.parents[2]/'outputs'
project=out/'仙境游园'
art=project/'五岳实录'
art.mkdir(exist_ok=True)

def read(name):
    return json.loads((d/name).read_text())
def save(name,data):
    (art/name).write_text(json.dumps(data,ensure_ascii=False,indent=1))

meta=read('survey-meta.json')
check=read('check.json')
performance={v:read(v+'/states.json') for v in ('before','after')}
gallery=read('gallery/states.json')
walk=read('walk/states.json')
titles={'tai':'东岳泰山','hua':'西岳华山','zhu':'南岳衡山','heng':'北岳恒山','song':'中岳嵩山'}
lookup={k:v['id'] for k,v in meta.items()}
before=performance['before']
screens=performance['after']
after=read('speed/states.json')
spot=read('spot/states.json')
assert hashlib.sha256((out/'仙境游园.html').read_bytes()).hexdigest()==after['sha256']
for k,id in lookup.items():
    for label,data in [('原连游',before[id]),('新连游',screens[id+'-tour']),('山域',screens[id])]:
        assert data['hidden'] and data['state']['quality']=='high' and data['state']['width']==2560
    assert math.dist(before[id]['state']['position'],screens[id+'-tour']['state']['position'])<.001
    assert gallery[id+'-walk']['state']['site']==k
    assert gallery[id+'-new']['hidden'] and gallery[id+'-new']['state']['width']==1920
    for i,point in enumerate(check[k]['stops']):
        if i==0:
            source=d/'gallery'/(id+'-new.jpg')
        else:
            source=d/'gallery'/(id+'-'+str(i)+'.jpg')
        shutil.copy2(source,art/(id+'-'+str(i)+'.jpg'))
    for group,src in [('旧',d/'before'/(id+'.jpg')),('连游',d/'after'/(id+'-tour.jpg')),
                      ('游玩',d/'gallery'/(id+'-walk.jpg'))]:
        shutil.copy2(src,art/(id+group+'.jpg'))

info={
 'tai':('十八盘与岱顶','沿石阶过升仙坊和南天门，再从五岳图到玉皇顶。','原登阶段水平约 29 米，高差约 15 米。实景沿十八盘起点、龙门、升仙坊、南天门分三段，踏面中线水平合计 612.72 米，模型高差 258 米。按地方志采用 393、767、473 级，共 1,633 级。','升仙坊 1,341 米，南天门 1,416 米。两处控制点水平直距约 136.2 米，高差 75 米。最后一段踏面自牌坊铺到门前台地，平距 133.25 米。南天门通高 10 米，券口 3.70 × 3.25 米。玉皇庙院墙外线 28.50 × 23.50 米。','前两段的中间高度、各级间距及路肩按地形插值。极顶石露出庙院 0.80 米，标高取石顶。南天门至玉皇庙之间可御剑跨越。'),
 'hua':('苍龙岭至西峰','循刃脊登五云峰，过金锁关。要看最高处，从五岳图选落雁峰。','原险脊约 26 米。重建的上行段沿开放地图西支，折线约 168.4 米，平滑曲线约 171.25 米，按约 530 级塑形。苍龙岭至西峰翠云宫路线合计 1,373.49 米。','分别设置南峰、西峰、东峰、中峰与北峰的高程控制。保留苍龙岭与莲花峰之间的山脊距离，关楼前后有铁索、铜锁和朱绳。东支下山复道暂未制作。','刃脊在两套公开高程格网上均偏低。上行段取约 1,660 至 1,765 米，五云峰约 1,838 米，金锁关约 1,950 米。上述高度、关楼尺寸、翠云宫跨度及后段台阶数均为估算。'),
 'zhu':('祝融峰石殿','从上山道入拱门，穿过石院。再到峰名点回望殿顶。','原上山段约 19 米。按公开约 265 米的近殿路线取线，顺接到新院墙，石道中心线约 255.04 米，模型高差 37 米。','院墙轮廓按开放地图中的礼拜场所四边形，约 14.94 × 32.11 米。山门采用石墙单拱、四柱三楼、竖额，后有两进殿廊。','标注的峰名点和殿院中心相隔约 81 米，分开建模。峰顶采用公告值，殿台 1,294 米、开间、门洞尺寸和台阶编排为估算。'),
 'heng':('金龙峡悬空寺','在对岸望寺，沿栈道折返登楼。天峰岭另有峰顶落脚点。','悬空寺取景区记载的总长约 32 米。南、北楼约 8 × 4 米和 7 × 4 米，各三层，上层有窄桥，玩家可进入下层临崖木廊。','按崖面开凿凹槽，木梁入岩，底部以细长立柱承托。天峰岭与悬空寺的控制点平距约 2.04 公里。','谷底淤积及测量端点不同，文献所说离地高度有差异。游戏下廊至局部谷底取约 40 米。对岸平台、登临栈道、岩面凹槽与立柱布置属推定。'),
 'song':('少林塔林与峻极峰','先穿行塔林南径，再从十字径看各代塔型。主峰在塔林以东。','连游版有 18 座塔。实景按勘察报告的林内口径重建 228 座，其中方形 166、六边 51、八边 4、圆形 7。常住院周围另 15 座不计入林内。','8 座代表塔采用勘察高度，2.895 至 8.430 米。塔基随坡面起伏，留出南向步道。塔林至峻极峰水平直距约 10.06 公里，支持五岳图直达。','塔位总平面图未能取得可辨识版本，分区、朝向、其余塔高与林木位置均为推定。塔林南径是游览动线。')
}
def local(t):
    return datetime.fromisoformat(t).astimezone(timezone(timedelta(hours=8))).strftime('%H:%M:%S')
def loads(data):
    if not data:return '—'
    return ' / '.join(f'{mean(row[i] for row in data):.1f}%' for i in [1,2])
def group(name,record):
    log=record['test']
    prior=log.get('prior',[])[-5:]
    return f"<tr><th>{name}</th><td>{local(log['start'])}–{local(log['end'])}</td><td>{loads(prior)}</td><td>{loads(log['during'])}</td><td>{len(log['during'])}</td></tr>"
def runs(data,suffix,label):
    rows=[]
    for key,id in lookup.items():
        if id+suffix not in data:continue
        result=data[id+suffix]
        samples=[r for r in data['test']['during'] if result['start']<=r[0]<=result['end']]
        stat=result['stats']
        dt=stat['frameMs']
        rows.append(f"""<tr><th>{titles[key][2:]}　{label}</th><td>{local(result['start'])}–{local(result['end'])}</td>
        <td>{stat['fps']:.2f}</td><td>{dt['p95']:.1f} / {dt['max']:.1f}</td>
        <td>{stat['over25ms']} / {stat['frames']}</td><td>{result['memory']['rendererRssMiB']:.0f}</td>
        <td>{loads(samples)}</td></tr>""")
    return ''.join(rows)
def source_list():
    sources=[]
    for file in ['trail-evidence.md','heritage-notes.md']:
        for label,url in re.findall(r'\[([^\]]+)\]\((https?://[^)]+)\)',(d/file).read_text()):
            if any(u==url for n,u in sources):continue
            sources.append((label,url))
    sources.extend([('天峰岭定位','https://www.peakwiki.org/peak.php?pid=734'),('峻极峰定位','https://www.peakwiki.org/peak.php?pid=735'),
                    ('华山金锁关','https://eco.gov.cn/news_info/40433.html')])
    return ''.join(f'<a href="{html.escape(url)}" rel="noopener" target="_blank">{html.escape(label)}</a>' for label,url in sources)
catalog=[]
for key,title in titles.items():
    entries=check[key]['stops']
    m=meta[key]
    elevation=m['anchors'][0]
    catalog.append(dict(name=title,id=m['id'],peak=elevation[0],meters=elevation[3],head=info[key][0],
                        intro=info[key][1],facts=info[key][2:],stops=[row[0] for row in entries],
                        extent=m['extent']*.002))
htmlfile=(d/'guide.html').read_text()
summary=''.join(group(*pair) for pair in [('山道试玩',walk),('旧版连游',before),('新版实景及连游取景',screens),('交互复核',gallery),('新版实景航行',after),('两山复测',spot)])
replacements={'__DATA__':json.dumps(catalog,ensure_ascii=False),'__GROUPS__':summary,
              '__RUNS__':runs(after,'','去程')+runs(after,'-return','返程')+runs(before,'-old','旧版')+runs(spot,'','复测去程')+runs(spot,'-return','复测返程'),
              '__SOURCES__':source_list()}
for k,v in replacements.items():
    assert htmlfile.count(k)==1
    htmlfile=htmlfile.replace(k,v)
(project/'五岳·山形考据.html').write_text(htmlfile)
for f,target in [('heritage-notes.md','建筑量测.md'),('trail-evidence.md','路线考据.md'),
    ('survey-meta.json','地形与节点.json'),('check.json','通行核验.json'),('paths.geojson','原始路线.geojson')]:
    shutil.copy2(d/f,art/target)
# Offer the actual transformed route coordinates separately from the game.
routes=read('paths.geojson')
routes['features']=[]
for key,meta_item in meta.items():
    survey=read(key+'.json')
    coords=[[x,z,y+survey['datum']] for x,z,y,w in survey['route']]
    a=survey['bearing']
    s,c=math.sin(a),math.cos(a)
    lon,lat=meta_item['center']
    factor=1-.006694379990141*math.sin(math.radians(lat))**2
    east=math.radians(6378137*math.cos(math.radians(lat))/math.sqrt(factor))
    north=math.radians(6378137*(1-.006694379990141)/factor**1.5)
    points=[[round(lon+(x*c+z*s)/east,8),round(lat+(x*s-z*c)/north,8),round(h,3)] for x,z,h in coords]
    routes['features'].append(dict(type='Feature',properties=dict(site=survey['id'],description='模型路线，Z 为游戏采用的高程，单位米'),
       geometry=dict(type='LineString',coordinates=points)))
save('山道中线.geojson',routes)
for label,data in [('实景帧时',after),('旧版帧时',before),('两山补测',spot),('交互记录',gallery)]:
    # Keep timing data and process totals without host-local process ids.
    for record in data.values():
        if isinstance(record,dict) and 'memory' in record:
            record['memory']={k:v for k,v in record['memory'].items() if 'Pids' not in k}
    save(label+'.json',data)
save('取景负载.json',{tag:data['test'] for tag,data in [('山道试玩',walk),('首轮实景及连游',screens)]})
print(len(list(art.iterdir())),'guide assets',round(sum(f.stat().st_size for f in art.iterdir())/2**20,1),'MiB')
