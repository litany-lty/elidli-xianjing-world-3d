"""Assemble the West Lake notes, the matching in-game views and the playable package."""
from pathlib import Path
import base64
import json
import shutil
import statistics
import zipfile

here = Path(__file__).resolve().parent
out = here.parents[1]/'outputs'
folder = out/'烟柳·山河入梦'
art = folder/'MJ原画/西湖·苏堤晴晚'
still = folder/'西湖实机'
still.mkdir(exist_ok=True)
views = {
    '苏堤晴晚': 'evening',
    '堤上行人': 'stroll',
    '三潭合月': 'luna',
    '御剑望塔': 'pagoda',
    '回望六桥': 'six',
}
shots = []
for name, source in views.items():
    target = still/(name+'.jpg')
    shutil.copyfile(here/('xihu-'+source+'.jpg'),target)
    shots.append(target)

runs = [json.loads((here/name).read_text()) for name in ('west-metrics.json','west-repeat.json')]
system = runs[0]['system']
for run in runs:
    assert not run['errors']
    assert run['system']['drawingBuffer']==system['drawingBuffer']
    assert run['system']['renderer']==system['renderer']
    assert len(run['trips'])==run['rounds']*6
    assert len({(t['from'],t['state']['scene']) for t in run['trips']})==6

def average_fps(samples):
    elapsed = sum(sample['elapsedMs'] for sample in samples)
    return sum(sample['frames'] for sample in samples) * 1000 / elapsed

def measurements(run):
    view = run['motion']['xihu']
    transfer = run['transfers']['all']
    frames = transfer['frameStats']
    duration = transfer['durationMs']
    mem = run['memory']
    peak = mem['peakMiB']
    arrival = [p for p in mem['checkpoints'] if p['state']['scene']=='xihu']
    usage = [p['rendererRssMiB'] for p in arrival]
    return {
        '西湖静止 · FPS': run['idle']['xihu']['stats']['fps'],
        '西湖步行 · FPS': view['walk']['stats']['fps'],
        '西湖御剑 · FPS': view['fly']['stats']['fps'],
        '三景传送 · FPS': frames['fps'],
        '恢复操作中位数 · 秒': round(duration['median']/1000,3),
        '恢复操作 P95 · 秒': round(duration['p95']/1000,3),
        '传送最长帧 · 毫秒': frames['frameMs']['max'],
        '超过 50 毫秒的帧数': frames['over50ms'],
        '西湖落地渲染进程 · MiB': f'{min(usage):.0f}–{max(usage):.0f}',
        '渲染进程峰值 · MiB': round(peak['rendererRssMiB'],1),
        'GPU 进程峰值 · MiB': round(peak['gpuRssMiB'],1),
    }

maps = [folder/'三维地图'/(name+'.js') for name in ('太湖','黄山','西湖')]
record = json.loads(maps[-1].read_text().partition('(')[2][:-1])
file_bytes = len(base64.b64decode(record['data']))
file_bytes += sum(len(base64.b64decode(url.partition(',')[2])) for url in record['images'].values())
gallery = sorted(art.glob('*.jpeg'))
assert len(gallery)==5
studies = []
for path in gallery[:3]:
    title = path.stem.split('·')[1]
    url = path.relative_to(folder).as_posix()
    studies.append(f'<figure><a href="{url}"><img src="{url}" alt="{title}" loading="lazy"></a><figcaption>{title}</figcaption></figure>')
walk = average_fps([run['motion']['xihu']['walk']['stats'] for run in runs])
flight = average_fps([run['motion']['xihu']['fly']['stats'] for run in runs])
crossings = [run['transfers']['all']['frameStats'] for run in runs]
durations = sorted(t['durationMs'] for run in runs for t in run['trips'])
median = statistics.median(durations)
stats = [
    ('西湖步行', f'{walk:.2f}', 'FPS'),
    ('西湖御剑', f'{flight:.2f}', 'FPS'),
    ('三景切换全程', f'{average_fps(crossings):.2f}', 'FPS'),
    ('恢复操作中位数', f'{median/1000:.3f}', '秒'),
]
first, second = map(measurements,runs)
rows = [f'<tr><th>{name}</th><td>{a}</td><td>{second[name]}</td></tr>' for name,a in first.items()]
mem = runs[0]['memory']
values = {
    'STUDIES': ''.join(studies),
    'RUNS': ''.join(rows),
    'DEVICE': (f"{system['chip']} · {system['ramGiB']:.0f} GB · macOS {system['macOS']} · "
               f"Chrome {system['chrome'].split('.')[0]} 无头模式 · WebGL 2 · "
               f"{system['drawingBuffer'][0]} × {system['drawingBuffer'][1]}"),
    'STATS': ''.join(f'<div><small>{title}</small><strong>{n}</strong><span>{unit}</span></div>' for title,n,unit in stats),
    'TRIPS': (f"同一交付版本测两轮，太湖、黄山、西湖之间六条路线每轮各走 {runs[0]['rounds']} 次，"
              f"共 {len(durations)} 次。上方帧率按两轮总帧数和总时长计算。传送从按键计时到恢复操作，含画面淡入淡出。"),
    'MEMORY': (f"西湖落地 {mem['settleMs']/1000:g} 秒后记录渲染进程驻留内存。全程以 {mem['periodMs']:.0f} 毫秒为目标间隔采样，"
               f"峰值含浏览器自身开销。西湖地图压缩数据 {file_bytes/2**20:.2f} MiB，最多缓存两处景点的压缩数据。"),
    'METRICS': json.dumps(runs,ensure_ascii=False,separators=(',',':')).replace('</','<\\/'),
}
page = (here/'west.html').read_text()
for name,value in values.items():
    page = page.replace('@@'+name+'@@',value)
assert '@@' not in page
report = folder/'西湖·苏堤晴晚.html'
report.write_text(page)
archive = out/'烟柳·三景漫游·试玩与西湖原画.zip'
members = [out/'烟柳·西湖.html',out/'烟柳·太湖与黄山.html',report,*maps,*shots,*gallery]
with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as package:
    for item in members:
        package.write(item,item.relative_to(out))
print(f'{archive.name} {archive.stat().st_size/2**20:.2f} MiB, {len(members)} files')
print(stats,values['TRIPS'],values['MEMORY'])
print(first,second)
