from pathlib import Path
import json
import base64
import statistics
import math
import zipfile
import numpy as np
from PIL import Image

here = Path(__file__).resolve().parent
out = here.parents[1] / "outputs"
folder = out / "烟柳·山河入梦"
data = json.loads((here / "final-20.json").read_text())
movement = json.loads((here / "final-movement.json").read_text())
endurance = json.loads((here / "final-30.json").read_text())
previous = json.loads((here / 'before-camera/final-20.json').read_text())
baseline = json.loads((here / 'before-camera/final-30.json').read_text())
assert previous['system']['drawingBuffer'] == data['system']['drawingBuffer']
assert previous['system']['renderer'] == data['system']['renderer']
pressure = json.loads((here / 'pressure-20.json').read_text())
pressure_move = json.loads((here / 'pressure-movement.json').read_text())
study = json.loads((here/'snow-study.json').read_text())
canopy = json.loads((here/'canopy-study.json').read_text())
assert [test['version'] for test in canopy] == ['previous','current','current','previous']
assert all(test['system']['drawingBuffer']==[1920,1080] for test in canopy)
assert all(test['system']['renderer']==data['system']['renderer'] for test in canopy)
mirrors = json.loads((here/'before-colour/mirror-study.json').read_text())
assert [trial['variant'] for trial in mirrors]==['live','reuse','reuse','live']
assert all(not trial['run']['errors'] and trial['run']['snowSeed']=='135618241' for trial in mirrors)
assert len(pressure['trips'])==40 and all(not r['errors'] for r in [pressure,pressure_move])
assert [item['variant'] for item in study]==['control','snow','snow','control']
assert all(not t['run']['errors'] and len(t['run']['assetRequests'])==1 for t in study)
assert {t['run']['snowSeed'] for t in study} == {'135618241'}
assert all(r['snowSeed'] for r in [data,movement,endurance])
assert len(movement['motion']) == 2
assert not data["errors"] and not movement["errors"] and not endurance['errors']
assert endurance['rounds']==30 and endurance['system']==data['system']
assert data["rounds"] == 20 and len(data["trips"]) == 40
assert movement["system"]["renderer"] == data["system"]["renderer"]
assert movement["system"]["drawingBuffer"] == data["system"]["drawingBuffer"] == [1920, 1080]
for run in [data,movement,endurance]:
    assert len(run["assetRequests"]) == len(set(run["assetRequests"])) == 2
for i, point in enumerate(data["memory"]["checkpoints"]):
    state = point["state"]
    assert state["scene"] == ("huangshan" if i % 2 else "taihu")
    assert (state["trips"], state["phase"], state["prepared"]) == (i, "idle", False)
    assert point["rendererRssMiB"] and point["gpuRssMiB"]
for i, trip in enumerate(data["trips"]):
    assert trip["state"]["trips"] == i + 1 and trip["stats"]["frames"] > 0
    assert abs(1000 * len(trip["intervalsMs"]) / sum(trip["intervalsMs"]) - trip["stats"]["fps"]) < .02

def table_row(name, stats):
    frames = stats["frameMs"]
    return (f'<tr><th>{name}</th><td>{stats["fps"]:.2f}</td><td>{frames["p95"]:.1f}</td>'
            f'<td>{frames["max"]:.1f}</td><td>{stats["over50ms"]}</td><td>{stats["frames"]:,}</td></tr>')

def place(name):
    return '太湖' if name == 'taihu' else '黄山'

rows = []
for category, title in [('idle','静置'),('walk','步行'),('climb','起剑升高'),('fly','御剑前飞')]:
    for scene in ['taihu','huangshan']:
        seg = data['idle'][scene] if category=='idle' else movement['motion'][scene][category]
        rows.append(table_row(place(scene)+' · '+title,seg['stats']))
for scene, name in [('huangshan','太湖 → 黄山'), ('taihu','黄山 → 太湖'), ('all','全部传送')]:
    rows.append(table_row(name,data['transfers'][scene]['frameStats']))

memory = data['memory']
points = memory['checkpoints']
def summary(group):
    return [statistics.median(row[k] for row in group) for k in ('rendererRssMiB','gpuRssMiB','jsHeapMiB')]

def memory_row(name, values):
    return '<tr><th>'+name+'</th>'+''.join(f'<td>{n:.1f}</td>' for n in values)+'</tr>'

memrows = [memory_row('太湖初次载入',summary(points[:1])),
           memory_row('抵达黄山 · 中位数',summary(points[1::2])),
           memory_row('返回太湖 · 中位数',summary(points[2::2]))]
for n in [1,5,10,15,20]:
    memrows.append(memory_row(f'第 {n} 轮回到太湖',summary([points[n*2]])))
memrows.append(memory_row('全程各项采样峰值', [memory['peakMiB'][k] for k in ('rendererRssMiB','gpuRssMiB','jsHeapMiB')]))

def photo(name):
    return 'data:image/jpeg;base64,'+base64.b64encode((here/(name+'.jpg')).read_bytes()).decode('ascii')

transfers=data['transfers']['all']
timing=transfers['durationMs']
stats=transfers['frameStats']
sys=data['system']
geometry={s:sorted(set((p['state']['geometries'],p['state']['textures']) for p in group))
          for s,group in [('taihu',points[2::2]),('huangshan',points[1::2])]}
def counts(scene):
    return '、'.join(f'{g} 个几何体和 {t} 张纹理' for g,t in geometry[scene])

again=endurance['transfers']['all']
all_trips=data['trips']+endurance['trips']
assert len(all_trips)==100
durations=[trip['durationMs'] for trip in all_trips]
within_target=sum(duration<=2000 for duration in durations)

def trip_stats(runs):
    frames = [t for run in runs for trip in run['trips'] for t in trip['intervalsMs']]
    fps = len(frames)*1000/sum(frames)
    rss = max(run['memory']['peakMiB']['rendererRssMiB'] for run in runs)
    return fps, rss, sum(t>50 for t in frames)

combined_fps, combined_peak, long_frames = trip_stats([data,endurance])
prior_fps, prior_peak, prior_long_frames = trip_stats([previous,baseline])
total=(f"两组共传送 {len(all_trips)} 次，{within_target} 次在 2 秒内恢复操作，包含每组首次载入黄山的时间。"
       f"最长 {max(durations)/1000:.3f} 秒。"
       f"与镜头调整前的 100 次传送相比，平均帧率从 {prior_fps:.2f} 变为 {combined_fps:.2f} FPS，"
       f"超过 50 毫秒的帧数从 {prior_long_frames} 变为 {long_frames}，"
       f"渲染进程 RSS 采样峰值从 {prior_peak:.1f} 变为 {combined_peak:.1f} MiB。")
repeat_memory=endurance['memory']
end=repeat_memory['final']
assert end['state']['trips']==60 and end['state']['scene']=='taihu'
assert all(p['state']['trips']==i and p['state']['phase']=='idle' and
           (p['state']['geometries'],p['state']['textures']) in geometry[p['state']['scene']]
           for i,p in enumerate(repeat_memory['checkpoints'][1:],1))
visits=repeat_memory['checkpoints'][2::2]
bins=[summary(visits[i:i+10])[0] for i in [0,10,20]]
paragraph=(f"重新启动独立的 Chrome 进程，连续传送 60 次，平均 {again['frameStats']['fps']:.2f} FPS，"
           f"耗时中位数 {again['durationMs']['median']/1000:.3f} 秒，最长一次 {again['durationMs']['max']/1000:.3f} 秒，最长帧 {again['frameStats']['frameMs']['max']:.1f} 毫秒。"
           f"按每 10 轮分组，回到太湖后渲染进程 RSS 中位数依次为 {bins[0]:.1f}、{bins[1]:.1f}、{bins[2]:.1f} MiB。"
           f"这组的渲染进程和 GPU 进程 RSS 采样峰值分别为 {repeat_memory['peakMiB']['rendererRssMiB']:.1f}、"
           f"{repeat_memory['peakMiB']['gpuRssMiB']:.1f} MiB。"
           f"第 30 轮返回后，渲染进程占用 {visits[-1]['rendererRssMiB']:.1f} MiB，继续停留 10 秒后为 {end['rendererRssMiB']:.1f} MiB。")
compare=[]
for name,test in [('上版',baseline),('本版',endurance)]:
    m=test['memory']
    checkpoints=m['checkpoints']
    assert len(checkpoints)==61 and m['cooldownSeconds']==10
    nums=[checkpoints[0]['rendererRssMiB']]
    for a in (2,22,42):
        nums.append(summary(checkpoints[a:a+20:2])[0])
    nums.extend([m['peakMiB']['rendererRssMiB'],m['final']['rendererRssMiB']])
    compare.append(memory_row(name,nums))
def map_bytes(name):
    package=(folder/'三维地图'/(name+'.js')).read_text()
    fields=json.loads(package.removeprefix('document.currentScript.accept(').removesuffix(')'))
    sizes={key:len(base64.b64decode(value.partition(',')[2])) for key,value in fields['images'].items()}
    sprays=[part['instances'] for part in fields['surfaces'] if 'instances' in part]
    return len(base64.b64decode(fields['data']))+sum(sizes.values()),sizes,sprays

lake_size,lake_textures,sprays=map_bytes('太湖')
summit_size,summit_textures,_=map_bytes('黄山')
snow_size=lake_textures['powder']+lake_textures['crystals']
assert {'powder','crystals','rind'}.isdisjoint(summit_textures)
assert lake_size+summit_size<20*2**20

gallery={}
for framing in ['near','taihu','huangshan']:
    gallery[framing+'Before']=photo('previous-'+framing)
    gallery[framing]=photo(framing)
for angle in ['scene','path','tree']:
    gallery[angle+'Before']=photo('before-canopy/snow-'+angle)
    gallery[angle]=photo('snow-'+angle)
for angle in ['crown','bough','bank','branch']:
    gallery[angle+'Before']=photo('before-canopy/willow-'+angle)
    gallery[angle]=photo('willow-'+angle)
for angle in ['bank','branch']:
    gallery[angle+'Other']=photo('mist-'+angle)
gallery['peak']=photo('huangshan-quiet')
for key,file in [('art','鼋头渚·雪樱照影'),('peak','黄山·云瀑回天')]:
    source=folder/'概念原画'/(file+'.png')
    gallery[key+'Before']='data:image/png;base64,'+base64.b64encode(source.read_bytes()).decode('ascii')

def light_samples():
    # Screen-space regions in the three 1672 × 941 stills at the starting viewpoint.
    regions = {
        '近处花枝': (140,47,617,243), '老树皮': (38,318,121,501),
        '云隙': (1188,126,1480,277), '右侧阴云': (1492,179,1605,285),
        '远山': (754,339,989,393), '桥石': (828,500,994,558),
        '雪径边缘': (178,758,359,901), '湿石板': (424,799,575,895),
        '金顶倒影': (1066,572,1224,661), '近水': (877,871,1529,939)
    }
    samples = {name: [] for name in regions}
    sources = [folder/'概念原画/鼋头渚·雪樱照影.png', here/'before-canopy/snow-scene.jpg', here/'snow-scene.jpg']
    for source in sources:
        with Image.open(source) as image:
            assert image.size == (1672,941)
            pixels = np.asarray(image)[:,:,:3]
        for name,(x,y,right,bottom) in regions.items():
            area = pixels[y:bottom,x:right]
            rgb = ', '.join(str(round(v)) for v in area.mean(axis=(0,1)))
            level = round(np.median(area @ [.2126,.7152,.0722]))
            samples[name].append(f'<td><i style="background:rgb({rgb})" title="RGB {rgb}"></i>{level}</td>')
    return ''.join(f'<tr><th>{name}</th>{"".join(cells)}</tr>' for name,cells in samples.items())

prior=previous['transfers']['all']
comparison=(f"同机同分辨率下，改版前后传送平均帧率分别为 {prior['frameStats']['fps']:.2f} 和 {stats['fps']:.2f} FPS，"
            f"传送中位耗时分别为 {prior['durationMs']['median']/1000:.3f} 和 {timing['median']/1000:.3f} 秒。"
            f"渲染进程 RSS 采样峰值从 {previous['memory']['peakMiB']['rendererRssMiB']:.1f} 变为 {memory['peakMiB']['rendererRssMiB']:.1f} MiB。"
            f"上版测试开始和结束时的系统可用内存指标分别为 {previous['memory']['systemAtStart'].split()[-1]} 和 {previous['memory']['systemAtEnd'].split()[-1]}。两次实测的系统负载有差异。")
def pressure_indicator(test):
    return [test['memory'][key].rsplit(' ',1)[-1] for key in ('systemAtStart','systemAtEnd')]

def field_fps(test, action):
    segment=test['idle']['taihu'] if action=='idle' else test['motion']['taihu'][action]
    return segment['stats']['fps']

def idle_rss(test):
    return [p['rendererRssMiB'] for p in test['memory']['rssHistory'] if p['stage']=='idle-taihu']

def canopy_row(version, label):
    tests=[test for test in canopy if test['version']==version]
    cells=[]
    for view in ['turn','bough','crown','orbit']:
        intervals=[dt for test in tests for dt in test[view]['intervalsMs']]
        fps=1000*len(intervals)/sum(intervals)
        values='、'.join(f"{test[view]['stats']['fps']:.2f}" for test in tests)
        p95=sorted(intervals)[math.ceil(.95*len(intervals))-1]
        cells.append(f'<td title="两次测得 {values} FPS">{fps:.2f}<small>P95 {p95:.1f} ms</small></td>')
    return f'<tr><th>{label}</th>{"".join(cells)}</tr>'

def study_row(title,records):
    def combined(action):
        segments=[r['idle']['taihu'] if action=='idle' else r['motion']['taihu'][action] for r in records]
        return sum(s['stats']['frames'] for s in segments)*1000/sum(s['stats']['elapsedMs'] for s in segments)
    sample=[combined(a) for a in ('idle','walk','climb','fly')]
    rss=[reading for r in records for reading in idle_rss(r)]
    return ('<tr><th>'+title+'</th>'+''.join(f'<td>{n:.2f}</td>' for n in sample)+
            f'<td>{statistics.median(rss):.1f}</td><td>{records[0]["idle"]["taihu"]["state"]["textures"]}</td></tr>')

def study_line(index,experiment):
    test=experiment['run']
    material='独立雪材质' if experiment['variant']=='snow' else '通用表面'
    ratios=' → '.join(pressure_indicator(test))
    rates=[field_fps(test,step) for step in ('idle','walk','climb','fly')]
    segments=[test['idle']['taihu'],*test['motion']['taihu'].values()]
    longest=max(segment['stats']['frameMs']['max'] for segment in segments)
    return (f'<tr><th>{index} · {material}</th>'+''.join(f'<td>{value:.2f}</td>' for value in rates)+
            f'<td>{longest:.1f}</td><td>{statistics.median(idle_rss(test)):.1f}</td><td>{ratios}</td></tr>')

walk_rates=[field_fps(item['run'],'walk') for item in mirrors]
mirror_note=(f"早期版本曾在固定积雪分布下交叉测试步行。移动时逐帧更新倒影，两次为 {walk_rates[0]:.2f} 和 {walk_rates[3]:.2f} FPS。"
             f"小步移动时短暂复用倒影，两次为 {walk_rates[1]:.2f} 和 {walk_rates[2]:.2f} FPS。"
             "测试期间系统内存压力变化较大，复用的收益难以判断。本版按水面可见范围裁剪倒影。连续转镜头时，若与上次绘制相隔不足 27 毫秒，视线偏转不到 1°、镜头位移小于 8.4 厘米，游戏可短暂复用上次的倒影。水纹与观察角度逐帧更新。")

study_pressure = [int(p.rstrip('%')) for trial in study for p in pressure_indicator(trial['run'])]
single_tests=''.join(study_line(index,run) for index,run in enumerate(study,1))
material_rows=study_row('通用表面',[study[0]['run'],study[3]['run']])+study_row('独立雪材质',[study[1]['run'],study[2]['run']])
values={
    'samples':light_samples(),
    'canopy':canopy_row('previous','上版')+canopy_row('current','本版'),
    'sprays':f"{sum(group['count'] for group in sprays):,}",'groups':str(len(sprays)),
    'study_pressure':f'{min(study_pressure)}% 到 {max(study_pressure)}%',
    'snowtable':material_rows, 'studies':single_tests,
    'combined':total, 'mirrornote':mirror_note,
    'startup':f"{data['startup']['atMs']/1000:.3f}",
    'longgap':f"{memory['rssSpacingMs']['max']/1000:.2f}",
    'pressure':' → '.join(pressure_indicator(data)),
    'gallery':json.dumps(gallery,ensure_ascii=False,separators=(',',':')),
    'barkbytes':f"{lake_textures['rind']/2**20:.2f}",
    'snowbytes':f"{snow_size/2**20:.2f}",'cache':f"{(lake_size+summit_size)/2**20:.2f}",
    'beforeafter':comparison,
    'frames':''.join(rows),'memrows':''.join(memrows),
    'median':f"{statistics.median(durations)/1000:.3f}",'p95':f"{sorted(durations)[94]/1000:.3f}",
    'slow':f"{timing['max']/1000:.3f}",
    'fps':f"{combined_fps:.2f}",'maxframe':f"{stats['frameMs']['max']:.1f}",
    'over':str(stats['over50ms']), 'lakecounts':counts('taihu'),'peakcounts':counts('huangshan'),
    'spec':f"{sys['chip']} · {sys['ramGiB']:.0f} GiB · macOS {sys['macOS']} · Chrome {sys['chrome']}",
    'gpu':sys['renderer'],'spacing':str(round(memory['rssSpacingMs']['median'])),
    'rss':f"{combined_peak:.1f}",'endurance':paragraph,
    'compare':''.join(compare),
    'payload':json.dumps({'roundtrip':data,'movement':movement,'endurance':endurance,'previous20':previous,'previous30':baseline,'pressure20':pressure,'pressureMovement':pressure_move,'snowStudy':study,'mirrorStudy':mirrors,'canopyStudy':canopy},separators=(',',':'),ensure_ascii=False).replace('</','<\\/'),
}
page=(here/'report.html').read_text()
for k,v in values.items():
    page=page.replace('@@'+k+'@@',v)
assert '@@' not in page
destination=folder/'太湖与黄山·传送实测.html'
destination.write_text(page)
bundle=out/'烟柳·太湖与黄山·试玩与实测.zip'
with zipfile.ZipFile(bundle,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as zipout:
    for file in [out/'烟柳·太湖与黄山.html',folder/'三维地图/太湖.js',folder/'三维地图/黄山.js',folder/'三维地图/西湖.js',destination]:
        zipout.write(file,file.relative_to(out))
print(destination.name, 'and',bundle.name, 'verified frame records', stats['frames'], 'assets',geometry)
