"""Package the playable lake with its concept studies, walk and frame captures."""
import json
import shutil
import zipfile
from pathlib import Path
from urllib.parse import unquote

from bench import distribution, frame_stats

here = Path(__file__).resolve().parent
out = here.parents[1] / 'outputs'
folder = out / '烟柳·山河入梦'
still = folder / '太湖实机/曲岸'
art = folder / 'MJ原画/太湖·实机精修'
report = folder / '太湖·雪堤照影.html'
archive = out / '烟柳·太湖雪堤·试玩与原画.zip'


def read(name):
    return json.loads((here / (name + '.json')).read_text())


lap = read('fusion-walk')
before = [read('before-sculpt/fusion-movement'), read('before-sculpt/fusion-repeat')]
tours = [read('fusion-movement'), read('fusion-repeat'), read('fusion-observed'), read('fusion-recovered')]
run = read('fusion-transfers')
system = run['system']
retest = read('fusion-retest')
tests = [run, retest]
changes = [journey for sample in tests for journey in sample['trips']]
trips = {
    'durationMs': distribution(t['durationMs'] for t in changes),
    'frameStats': frame_stats([dt for t in changes for dt in t['intervalsMs']])
}
peak = {key: max(sample['memory']['peakMiB'][key] for sample in tests)
        for key in ('rendererRssMiB', 'gpuRssMiB')}
assert lap['onlyTaihu'] and lap['points']['done'] == 107
assert lap['requests'] == ['烟柳·太湖与黄山.html', '太湖.js']
visits = [stop[0] for stop in lap['route']]
stops = ['三潭印月', '跨虹桥', '东浦桥', '压堤桥', '雷峰塔', '望山桥', '锁澜桥', '映波桥']
assert [place.split(' · ')[-1] for place in visits if place.split(' · ')[-1] in stops] == stops
for sample in tests:
    assert sample['system']['renderer'] == system['renderer']
    assert sample['system']['drawingBuffer'] == system['drawingBuffer']
    assert not sample['errors'] and len(sample['trips']) == 2 * run['rounds']
    assert list(map(unquote, sample['assetRequests'])) == ['太湖.js', '黄山.js']
    for i, trip in enumerate(sample['trips'], 1):
        state = trip['state']
        assert state['scene'] == ('huangshan' if i % 2 else 'taihu')
        assert state['trips'] == i and state['phase'] == 'idle'
for attempt in [*before, *tours]:
    assert attempt['system']['graphics']['drawingBuffer'] == system['drawingBuffer'] == [1920, 1080]
    assert attempt['system']['graphics']['renderer'] == system['renderer']
    assert not attempt['errors'] and attempt['requests'] == lap['requests']
    assert attempt['landing']['scene'] == 'taihu' and attempt['landing']['trips'] == 0
    assert attempt['landing']['position'][2] < -114


def pooled(section, samples):
    return frame_stats([dt for test in samples for dt in test[section]['intervalsMs']])


def speeds(section):
    return '、'.join(f"{sample[section]['stats']['fps']:.1f}" for sample in tours)


walk, flight = pooled('walk', tours), pooled('flight', tours)
old_walk, old_flight = pooled('walk', before), pooled('flight', before)
worst = max(walk['frameMs']['max'], flight['frameMs']['max'])
first_pass = [read('sculpt-pass2/fusion-movement'), read('sculpt-pass2/fusion-repeat')]
mirror_pass = [read('sculpt-pass3/fusion-movement'), read('sculpt-pass3/fusion-repeat')]
stats = [
    ('沿堤疾跑', f"{walk['fps']:.1f}", 'FPS'),
    ('御剑至塔前', f"{flight['fps']:.1f}", 'FPS'),
    ('单程传送中位数', f"{trips['durationMs']['median']/1000:.2f}", '秒'),
    ('传送时渲染进程峰值', f"{peak['rendererRssMiB']:.0f}", 'MiB')
]
rows = [
    ('太湖停驻', pooled('taihu', [sample['idle'] for sample in tests])),
    ('沿堤疾跑', walk),
    ('御剑至塔前', flight),
    ('黄山停驻', pooled('huangshan', [sample['idle'] for sample in tests])),
    ('太湖往返黄山', trips['frameStats'])
]

still.mkdir(parents=True, exist_ok=True)
shots = []
for name, source in [('长春桥', 'release-start'), ('雪樱岸', 'release-play'),
                     ('临水木台', 'view-pool'), ('三潭合月', 'release-moon'),
                     ('桥上望塔', 'view-arch'), ('塔前回望', 'release-lookback'),
                     ('长春桥·旧版', 'prior-start'), ('桥上望塔·旧版', 'prior-arch')]:
    dest = still / (name + '.jpg')
    shutil.copy2(here / (source + '.jpg'), dest)
    shots.append(dest)

studies = []
gallery = []
for filename, caption, job in [
    ('长春桥·03.png', '长春桥 · 第三幅', 'ac44b09b-b8b2-4317-885e-7196ce5a3037?index=2'),
    ('曲岸借景·04.png', '曲岸借景 · 第四幅', 'e68c2624-e792-4305-b2cf-09d7b8a37e03?index=3')
]:
    image = art / filename
    gallery.append(image)
    src = image.relative_to(folder)
    studies.append(f'<figure><a href="{src}"><img loading="lazy" src="{src}" alt="{caption}"></a>'
                   f'<figcaption><a href="https://www.midjourney.com/jobs/{job}">{caption} ↗</a></figcaption></figure>')

data = dict(lap=lap, movement=tours, beforeRefinement=before,
            measurements=run, retest=retest, firstPass=first_pass, mirrorPass=mirror_pass,
            combined=dict(walk=walk, flight=flight, transfers=trips))
tokens = {
    'STUDIES': '\n'.join(studies),
    'DEVICE': (f"{system['chip']} · {system['ramGiB']:g} GB · macOS {system['macOS']} · "
               f"Chrome {system['chrome'].split('.')[0]} 无头模式 · Metal · 1920 × 1080"),
    'STATS': ''.join(f'<div><small>{name}</small><strong>{n}</strong><span>{unit}</span></div>'
                     for name, n, unit in stats),
    'TRIPS': (f"先在 1440 × 810 下步行绕湖一周，经过 {lap['points']['done']} 个采样点，"
              f"共记录 {lap['frames']:,} 帧，地图只读取了太湖。"
              "1080p 测试从长春桥旁出发，沿左岸疾跑至压堤桥外，向北推进 128 米。御剑时从起点直飞塔前。两段各测四轮。"
              f"按 F 往返黄山，分两组各 {run['rounds']} 轮，共 {len(changes)} 次单程。"
              "单程从按下 F 计至恢复操作，包含加载与转场。"),
    'RUNS': ''.join(f"<tr><th>{name}</th><td>{item['fps']:.2f} FPS</td>"
                    f"<td>{item['frameMs']['p95']:.1f} ms</td></tr>" for name, item in rows),
    'COMPARISON': (f"同一设备的旧版两轮实测中，疾跑为 {old_walk['fps']:.1f} FPS，御剑为 {old_flight['fps']:.1f} FPS。"
                   f"本版沿堤疾跑为 {walk['fps']:.1f} FPS，御剑为 {flight['fps']:.1f} FPS。"
                   "两版均按总帧数除以总时间计算。新版湖岸弯道更多，疾跑经过的路线有变化。"),
    'MEMORY': (f"四轮疾跑分别为 {speeds('walk')} FPS，御剑为 {speeds('flight')} FPS。"
               f"疾跑和御剑合计有 {walk['over50ms']+flight['over50ms']} 帧超过 50 毫秒，最长 {worst:.1f} 毫秒。"
               f"四轮移动测试的渲染进程和 GPU 进程 RSS 峰值分别为 "
               f"{max(test['peakMiB']['rendererRssMiB'] for test in tours):.1f} 和 "
               f"{max(test['peakMiB']['gpuRssMiB'] for test in tours):.1f} MiB。"
               f"往返测试中两者的峰值分别为 {peak['rendererRssMiB']:.1f} 和 {peak['gpuRssMiB']:.1f} MiB。"
               "RSS 含 Chrome 进程自身开销。逐帧记录另附旧版和中间版本的测量数据。"),
    'RETEST': '　'.join(
        f"第 {index} 组开始时系统可用内存指标为 {sample['memory']['systemAtStart'].split()[-1]}，"
        f"太湖停驻 {sample['idle']['taihu']['stats']['fps']:.1f} FPS，"
        f"单程中位数 {sample['transfers']['all']['durationMs']['median']/1000:.2f} 秒，"
        f"最长 {sample['transfers']['all']['durationMs']['max']/1000:.2f} 秒。"
        for index, sample in enumerate(tests, 1)),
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
