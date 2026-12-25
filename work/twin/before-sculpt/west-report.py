"""Package the playable lake with its concept studies, walk and frame captures."""
import json
import shutil
import zipfile
from pathlib import Path
from urllib.parse import unquote

from bench import frame_stats

here = Path(__file__).resolve().parent
out = here.parents[1] / 'outputs'
folder = out / '烟柳·山河入梦'
still = folder / '太湖实机'
art = folder / 'MJ原画/太湖·雪堤照影'
report = folder / '太湖·雪堤照影.html'
archive = out / '烟柳·太湖雪堤·试玩与原画.zip'


def read(name):
    return json.loads((here / (name + '.json')).read_text())


lap = read('fusion-walk')
before = read('pre-mirror-fusion-movement')
tours = [read('fusion-movement'), read('fusion-repeat')]
run = read('fusion-transfers')
system = run['system']
trips = run['transfers']['all']
peak = run['memory']['peakMiB']
assert lap['onlyTaihu'] and lap['points']['done'] == 73
assert lap['requests'] == ['烟柳·太湖与黄山.html', '太湖.js']
visits = [stop[0] for stop in lap['route']]
for name in ['跨虹桥', '三潭印月', '东浦桥', '压堤桥', '雷峰塔', '望山桥', '锁澜桥', '映波桥']:
    assert any(name in visit for visit in visits)
assert not run['errors'] and len(run['trips']) == 2 * run['rounds']
assert list(map(unquote, run['assetRequests'])) == ['太湖.js', '黄山.js']
for i, trip in enumerate(run['trips'], 1):
    state = trip['state']
    assert state['scene'] == ('huangshan' if i % 2 else 'taihu')
    assert state['trips'] == i and state['phase'] == 'idle'
for attempt in [before, *tours]:
    assert attempt['system']['graphics']['drawingBuffer'] == system['drawingBuffer'] == [1920, 1080]
    assert attempt['system']['graphics']['renderer'] == system['renderer']
    assert not attempt['errors'] and attempt['requests'] == lap['requests']
    assert attempt['landing']['scene'] == 'taihu' and attempt['landing']['trips'] == 0
    assert attempt['landing']['position'][2] < -114


def pooled(section):
    return frame_stats([dt for test in tours for dt in test[section]['intervalsMs']])


walk, flight = pooled('walk'), pooled('flight')
stats = [
    ('沿堤疾跑', f"{walk['fps']:.1f}", 'FPS'),
    ('御剑至塔前', f"{flight['fps']:.1f}", 'FPS'),
    ('单程传送中位数', f"{trips['durationMs']['median']/1000:.2f}", '秒'),
    ('传送测试渲染进程峰值', f"{peak['rendererRssMiB']:.0f}", 'MiB')
]
rows = [
    ('太湖停驻', run['idle']['taihu']['stats']),
    ('沿堤疾跑', walk),
    ('御剑至塔前', flight),
    ('黄山停驻', run['idle']['huangshan']['stats']),
    ('太湖往返黄山', trips['frameStats'])
]

still.mkdir(exist_ok=True)
shots = []
for name, source in [('长春桥', 'release-start'), ('雪樱岸', 'release-play'),
                     ('临水木台', 'view-pool'), ('三潭合月', 'release-moon'),
                     ('桥上望塔', 'view-arch'), ('塔前回望', 'release-lookback')]:
    dest = still / (name + '.jpg')
    shutil.copy2(here / (source + '.jpg'), dest)
    shots.append(dest)

studies = []
gallery = []
for number, caption in enumerate(['薄雪压枝，湖心留白', '樱花低垂，双桥错落', '老樱框景，塔影入湖'], 2):
    image = art / f'{number:02}·雪堤照影.jpeg'
    gallery.append(image)
    src = image.relative_to(folder)
    studies.append(f'<figure><a href="{src}"><img loading="lazy" src="{src}" alt="{caption}"></a>'
                   f'<figcaption>{caption}</figcaption></figure>')

data = dict(lap=lap, movement=tours, beforeMirror=before, measurements=run,
            combined=dict(walk=walk, flight=flight))
tokens = {
    'STUDIES': '\n'.join(studies),
    'DEVICE': (f"{system['chip']} · {system['ramGiB']:g} GB · macOS {system['macOS']} · "
               f"Chrome {system['chrome'].split('.')[0]} 无头模式 · Metal · 1920 × 1080"),
    'STATS': ''.join(f'<div><small>{name}</small><strong>{n}</strong><span>{unit}</span></div>'
                     for name, n, unit in stats),
    'TRIPS': (f"先在 1440 × 810 下步行绕湖一周，经过 {lap['points']['done']} 个采样点，"
              f"共记录 {lap['frames']:,} 帧，地图只读取了太湖。"
              "下表为 1080p 实测。疾跑沿左岸向前 128 米，御剑直飞塔前，分别合并两轮的全部帧间隔。"
              f"另按 F 往返黄山 {run['rounds']} 轮，共 {len(run['trips'])} 次，"
              "单程从按下 F 计至恢复操作，包含加载与转场。"),
    'RUNS': ''.join(f"<tr><th>{name}</th><td>{item['fps']:.2f} FPS</td>"
                    f"<td>{item['frameMs']['p95']:.1f} ms</td></tr>" for name, item in rows),
    'MEMORY': (f"疾跑两轮分别为 {tours[0]['walk']['stats']['fps']:.1f} 和 {tours[1]['walk']['stats']['fps']:.1f} FPS，"
               f"御剑为 {tours[0]['flight']['stats']['fps']:.1f} 和 {tours[1]['flight']['stats']['fps']:.1f} FPS。"
               f"疾跑和御剑合计有 {walk['over50ms']+flight['over50ms']} 帧超过 50 毫秒，移动中仍能感觉到卡顿。"
               f"两轮移动测试的渲染进程和 GPU 进程 RSS 峰值分别为 "
               f"{max(test['peakMiB']['rendererRssMiB'] for test in tours):.1f} 和 "
               f"{max(test['peakMiB']['gpuRssMiB'] for test in tours):.1f} MiB。"
               f"往返测试中两者的峰值分别为 {peak['rendererRssMiB']:.1f} 和 {peak['gpuRssMiB']:.1f} MiB。"
               "RSS 含 Chrome 进程自身开销。原始记录另附调整倒影前的单轮采样。"),
    'METRICS': json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', r'<\/')
}
html = (here / 'west.html').read_text()
for key, value in tokens.items():
    html = html.replace('@@' + key + '@@', value)
assert '@@' not in html
report.write_text(html)
maps = [folder / '三维地图' / name for name in ('太湖.js', '黄山.js')]
members = [out / '烟柳·太湖与黄山.html', *maps, report, *shots, *gallery]
with zipfile.ZipFile(archive.with_suffix('.tmp'), 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for file in members:
        z.write(file, file.relative_to(out))
archive.with_suffix('.tmp').replace(archive)
print(archive.name, len(members), 'files', round(archive.stat().st_size / 2**20, 2), 'MiB')
print('walk', walk, 'flight', flight)
