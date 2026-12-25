from pathlib import Path
import json
import base64
import statistics
import zipfile

here = Path(__file__).resolve().parent
out = here.parents[1] / "outputs"
folder = out / "烟柳·山河入梦"
data = json.loads((here / "final-20.json").read_text())
movement = json.loads((here / "final-movement.json").read_text())
endurance = json.loads((here / "final-30.json").read_text())
interim = json.loads((here / "tuned-30.json").read_text())
baseline = json.loads((here / "endurance.json").read_text())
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
repeat_memory=endurance['memory']
end=repeat_memory['final']
assert end['state']['trips']==60 and end['state']['scene']=='taihu'
assert all(p['state']['trips']==i and p['state']['phase']=='idle' and
           (p['state']['geometries'],p['state']['textures']) in geometry[p['state']['scene']]
           for i,p in enumerate(repeat_memory['checkpoints'][1:],1))
visits=repeat_memory['checkpoints'][2::2]
bins=[summary(visits[i:i+10])[0] for i in [0,10,20]]
paragraph=(f"重新启动独立的 Chrome 进程，连续传送 60 次，平均 {again['frameStats']['fps']:.2f} FPS，"
           f"耗时中位数 {again['durationMs']['median']/1000:.3f} 秒，最长帧 {again['frameStats']['frameMs']['max']:.1f} 毫秒。"
           f"按每 10 轮分组，回到太湖后渲染进程 RSS 中位数依次为 {bins[0]:.1f}、{bins[1]:.1f}、{bins[2]:.1f} MiB。"
           f"这组的渲染进程和 GPU 进程 RSS 采样峰值分别为 {repeat_memory['peakMiB']['rendererRssMiB']:.1f}、"
           f"{repeat_memory['peakMiB']['gpuRssMiB']:.1f} MiB。"
           f"第 30 轮返回后，渲染进程占用 {visits[-1]['rendererRssMiB']:.1f} MiB，继续停留 10 秒后为 {end['rendererRssMiB']:.1f} MiB。")
compare=[]
for name,test in [('首版',baseline),('预绘贴图',interim),('交付版',endurance)]:
    m=test['memory']
    checkpoints=m['checkpoints']
    assert len(checkpoints)==61 and m['cooldownSeconds']==10
    nums=[checkpoints[0]['rendererRssMiB']]
    for a in (2,22,42):
        nums.append(summary(checkpoints[a:a+20:2])[0])
    nums.extend([m['peakMiB']['rendererRssMiB'],m['final']['rendererRssMiB']])
    compare.append(memory_row(name,nums))
values={
    'frames':''.join(rows),'memrows':''.join(memrows),'lakeshot':photo('taihu'),'peakshot':photo('huangshan'),
    'median':f"{timing['median']/1000:.3f}",'p95':f"{timing['p95']/1000:.3f}",'slow':f"{timing['max']/1000:.3f}",
    'fps':f"{stats['fps']:.2f}",'maxframe':f"{stats['frameMs']['max']:.1f}",
    'over':str(stats['over50ms']), 'lakecounts':counts('taihu'),'peakcounts':counts('huangshan'),
    'spec':f"{sys['chip']} · {sys['ramGiB']:.0f} GiB · macOS {sys['macOS']} · Chrome {sys['chrome']}",
    'gpu':sys['renderer'],'spacing':str(round(memory['rssSpacingMs']['median'])),
    'rss':f"{memory['peakMiB']['rendererRssMiB']:.1f}",'endurance':paragraph,
    'compare':''.join(compare),
    'payload':json.dumps({'roundtrip':data,'movement':movement,'endurance':endurance,'beforeOptimization':baseline,'bakedTextures':interim},separators=(',',':'),ensure_ascii=False).replace('</','<\\/'),
}
page=(here/'report.html').read_text()
for k,v in values.items():
    page=page.replace('@@'+k+'@@',v)
assert '@@' not in page
destination=folder/'太湖与黄山·传送实测.html'
destination.write_text(page)
bundle=out/'烟柳·太湖与黄山·试玩与实测.zip'
with zipfile.ZipFile(bundle,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as zipout:
    for file in [out/'烟柳·太湖与黄山.html',folder/'三维地图/太湖.js',folder/'三维地图/黄山.js',destination]:
        zipout.write(file,file.relative_to(out))
print(destination.name, 'and',bundle.name, 'verified frame records', stats['frames'], 'assets',geometry)
