"""Package the playable lake with its concept studies, walk and frame captures."""
import json
import statistics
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
levels = {'high': '高', 'medium': '中', 'low': '低'}
tours = {level: [read('quality-' + level), read('quality-' + level + '-repeat')] for level in levels}
run = read('fusion-transfers')
system = run['system']
trips = run['transfers']['all']
peak = run['memory']['peakMiB']
assert lap['onlyTaihu'] and lap['points']['done'] == 109
assert lap['requests'] == ['烟柳·太湖与黄山.html', '太湖.js']
visits = [stop[0] for stop in lap['route']]
stops = ['三潭印月', '跨虹桥', '东浦桥', '压堤桥', '雷峰塔', '望山桥', '锁澜桥', '映波桥']
assert [place.split(' · ')[-1] for place in visits if place.split(' · ')[-1] in stops] == stops
assert not run['errors'] and len(run['trips']) == 2 * run['rounds']
assert run['startup']['state']['quality'] == 'high'
assert list(map(unquote, run['assetRequests'])) == ['太湖.js', '黄山.js']
for i, trip in enumerate(run['trips'], 1):
    state = trip['state']
    assert state['scene'] == ('huangshan' if i % 2 else 'taihu')
    assert state['trips'] == i and state['phase'] == 'idle' and state['quality'] == 'high'


# Compare equal views once both destinations have rendered. On first
# entry some shared textures and programs still await their first use.
landings = run['memory']['checkpoints'][1:]
resource_counts = {}
for scene in ('taihu', 'huangshan'):
    counts = {(s['state']['geometries'], s['state']['textures'], s['state']['programs'])
              for s in landings if s['state']['scene'] == scene}
    assert len(counts) == 1, (scene, counts)
    resource_counts[scene] = counts.pop()
first_return = landings[1]['rendererRssMiB']
last_return = landings[-1]['rendererRssMiB']


def pooled(samples, phase):
    return frame_stats([dt for sample in samples for dt in sample[phase]['intervalsMs']])


tier_rows = []
for level, samples in tours.items():
    width, height = samples[0]['system']['graphics']['drawingBuffer']
    for sample in samples:
        graphics = sample['system']['graphics']
        assert graphics['renderer'] == system['renderer']
        assert graphics['viewport'] == system['viewport'] == [1920, 1080]
        assert not sample['errors'] and sample['requests'] == lap['requests']
        assert sample['landing']['scene'] == 'taihu' and sample['landing']['trips'] == 0
        assert sample['landing']['position'][2] < -114
        assert sample['seed'] == tours['high'][0]['seed']
        for key in ('walk', 'flight'):
            state = sample[key]['state']
            assert state['quality'] == level and [state['width'], state['height']] == [width, height]
    tier_rows.append(f"<tr><th>{levels[level]}</th><td>{width} × {height}</td>"
                     f"<td>{pooled(samples, 'walk')['fps']:.1f}</td>"
                     f"<td>{pooled(samples, 'flight')['fps']:.1f}</td></tr>")

high = tours['high']
walk = pooled(high, 'walk')
flight = pooled(high, 'flight')
# Alternate the previous release and current release on the same snow seed.
# The per-frame probes include a WebGL timer, so keep them separate from
# the ordinary keyboard runs used for the headline FPS.
paired = {}
for index, version in enumerate(('new', 'old', 'old', 'new')):
    stem = f'flight-bay-{index}-{version}-0-high-'
    paired.setdefault(version, []).append(read(stem + 'flight'))


def probe_runs(runs):
    frames = [frame for trial in runs for frame in trial]
    for trial in runs:
        assert trial[0]['pos'][2] > 29 and trial[-1]['pos'][2] <= -115.2
    return dict(cpu=distribution(frame['cpu'] for frame in frames),
                gpu=distribution(frame['gpu'] for frame in frames if 'gpu' in frame),
                triangles=round(statistics.mean(frame['tri'] for frame in frames)),
                draws=round(statistics.mean(frame['calls'] for frame in frames),1),
                pacing=frame_stats([f['dt'] for f in frames if 'dt' in f]))


old, new = (probe_runs(paired[key]) for key in ('old', 'new'))
previous = {key: [read('before-openlake/quality-' + key + suffix)['walk']['intervalsMs']
                  for suffix in ('', '-repeat')] for key in ('high', 'medium')}
past = {key: frame_stats(a + b) for key, (a, b) in previous.items()}
for index, tier in enumerate(('high', 'medium', 'low'), 1):
    assert [trial['order'] for trial in tours[tier]] == [index, 7 - index]
air = read('flight-extended-repeat')
air1080 = read('flight-extended-1080')
for trial in (air, air1080):
    resolution = [1920, 1080] if trial is air1080 else [2560, 1440]
    assert not trial['errors'] and trial['graphics']['drawingBuffer'] == resolution
    assert trial['seed'] == high[0]['seed'] and trial['rounds'] == 4
    assert trial['graphics']['renderer'] == system['renderer']
    assert trial['stats']['elapsedMs'] > 55000
    assert all(item['quality'] == 'high' and item['phase'] == 'idle' for item in trial['checkpoints'])
extended = air['stats']


def gpu_usage(trial):
    values = [item['usage'] for item in trial['systemGpu']
              if 0 <= item['t'] <= trial['stats']['elapsedMs']/1000]
    return f"{statistics.median(values):.0f}%" if values else '未采到'

takeoff = pooled(high, 'takeoff')
descent = pooled(high, 'descent')
stats = [
    ('沿堤疾跑', f"{walk['fps']:.1f}", 'FPS'),
    ('御剑至塔前', f"{flight['fps']:.1f}", 'FPS'),
    ('单程传送中位数', f"{trips['durationMs']['median']/1000:.2f}", '秒'),
    ('传送时渲染进程峰值', f"{peak['rendererRssMiB']:.0f}", 'MiB')
]
rows = [
    ('太湖停驻', run['idle']['taihu']['stats']),
    ('沿堤疾跑', walk),
    ('起剑升高', takeoff),
    ('御剑至塔前', flight),
    ('塔前落地', descent),
    ('御剑 · 1080p', air1080['stats']),
    ('御剑 · 1440p', extended),
    ('黄山停驻', run['idle']['huangshan']['stats']),
    ('太湖往返黄山', trips['frameStats'])
]

still.mkdir(parents=True, exist_ok=True)
previous_shots = here / 'before-openlake' / folder.name / '太湖实机/曲岸'
shots = []
views = []
sources = [
    ('桥上望塔', 'view-arch.jpg', '曲岸借景·02.png'),
    ('长春桥', 'release-start.jpg', '长春桥·03.png'),
    ('雪樱岸', 'release-play.jpg', None),
    ('临水木台', 'view-edge.jpg', None),
    ('三潭合月', 'release-moon.jpg', None),
    ('跨虹桥', 'open-cape.jpg', None),
    ('塔前回望', 'high-lookback.jpg', None),
    ('桥阶融雪', 'view-steps.jpg', None),
    ('御剑越桥', 'visual-bay-317.png', None),
]
for name, source, study in sources:
    dest = still / (name + Path(source).suffix)
    shutil.copy2(here / source, dest)
    shots.append(dest)
    pressed = 'false' if views else 'true'
    attrs = [f'aria-pressed="{pressed}"', f'data-img="{dest.relative_to(folder)}"']
    old_file = previous_shots / dest.name
    if old_file.exists():
        before = dest.with_stem(name + '·旧版')
        shutil.copy2(old_file, before)
        shots.append(before)
        attrs.append(f'data-before="{before.relative_to(folder)}"')
    if study:
        attrs.append(f'data-study="{(art / study).relative_to(folder)}"')
    views.append(f'<button {" ".join(attrs)}>{name}</button>')

studies = []
gallery = []
for filename, caption, job in [
    ('长春桥·03.png', '长春桥 · 第三幅', 'ac44b09b-b8b2-4317-885e-7196ce5a3037?index=2'),
    ('曲岸借景·02.png', '曲岸借景 · 第二幅', 'e68c2624-e792-4305-b2cf-09d7b8a37e03?index=1')
]:
    image = art / filename
    gallery.append(image)
    src = image.relative_to(folder)
    studies.append(f'<figure><a href="{src}"><img loading="lazy" src="{src}" alt="{caption}"></a>'
                   f'<figcaption><a href="https://www.midjourney.com/jobs/{job}">{caption} ↗</a></figcaption></figure>')

data = dict(lap=lap, movement=tours, measurements=run, extendedFlight=air,
            extended1080=air1080,
            previousWalkMs=previous, probe=dict(order=['new', 'old', 'old', 'new'],
            seed=air['seed'], old=old, new=new, samples=paired))
tokens = {
    'VIEWS': '\n      '.join(views),
    'TIERS': ''.join(tier_rows),
    'STUDIES': '\n'.join(studies),
    'DEVICE': (f"{system['chip']} · {system['ramGiB']:g} GB · macOS {system['macOS']} · "
               f"Chrome {system['chrome'].split('.')[0]} 无头模式 · Metal · 视口 1920 × 1080"),
    'STATS': ''.join(f'<div><small>{name}</small><strong>{n}</strong><span>{unit}</span></div>'
                     for name, n, unit in stats),
    'COMPARISON': ("同一标签页、同一场雪，按高、中、低、低、中、高的顺序跑六次。"
                   "沿左岸疾跑向北推进 128 米，归位后起剑，飞行 145 米至塔前。"
                   "各档按两次总帧数除以总用时计算，计入所有长帧。"),
    'PREVIOUS': (f"上版疾跑记录为高档 {past['high']['fps']:.1f}、中档 {past['medium']['fps']:.1f} FPS。"
                 f"这次高档两次为 {high[0]['walk']['stats']['fps']:.1f} 和 {high[1]['walk']['stats']['fps']:.1f} FPS，"
                 f"中档两次为 {tours['medium'][0]['walk']['stats']['fps']:.1f} 和 {tours['medium'][1]['walk']['stats']['fps']:.1f} FPS。"
                 f"超过 25 毫秒的帧，高档共 {walk['over25ms']} 个，中档共 {pooled(tours['medium'],'walk')['over25ms']} 个。"
                 "中档减少渲染像素。测试以 60 Hz 刷新，接近上限时，少量长帧就会影响均值。上版沿旧堤行走，路线有所差异。"),
    'FLIGHT': (f"两种尺寸各连续飞四个来回，途中加速、升降、转头和回望。"
               f"1080p 飞了 {air1080['stats']['elapsedMs']/1000:.1f} 秒，最长帧间隔 {air1080['stats']['frameMs']['max']:.1f} 毫秒。"
               f"1440p 飞了 {extended['elapsedMs']/1000:.1f} 秒，最长帧间隔 {extended['frameMs']['max']:.1f} 毫秒。"),
    'LOAD': (f"长途飞行期间，整机 GPU 占用中位数在 1080p 下为 {gpu_usage(air1080)}，"
             f"在 1440p 下为 {gpu_usage(air)}。整机数值包括同时运行的其他应用。"),
    'PROBE': (f"按新、旧、旧、新的顺序另飞四趟，比较同一条 1080p 高画质航线。"
              f"上版每帧平均绘制 {old['triangles']/10000:.1f} 万个三角形，本版为 {new['triangles']/10000:.1f} 万个。"
              f"两版主线程动画回调中位耗时分别为 {old['cpu']['median']:.1f} 和 {new['cpu']['median']:.1f} 毫秒，"
              f"WebGL 计时器中位数分别为 {old['gpu']['median']:.2f} 和 {new['gpu']['median']:.2f} 毫秒。"
              f"使用额外计时器的四趟单独统计，上版 {old['pacing']['fps']:.2f} FPS，本版 {new['pacing']['fps']:.2f} FPS。"),
    'TRIPS': (f"在 1440 × 810 视口步行绕湖一周，经过 {lap['points']['done']} 个采样点，"
              f"共记录 {lap['frames']:,} 帧，地图只读取了太湖。"
              f"另在 1920 × 1080 视口按 F 往返黄山 {run['rounds']} 轮，共 {len(run['trips'])} 次单程。"
              "每次从按下 F 计至恢复操作，包含加载与转场。"),
    'RUNS': ''.join(f"<tr><th>{name}</th><td>{item['fps']:.2f}</td>"
                    f"<td>{item['frameMs']['p95']:.1f} ms</td>"
                    f"<td>{item['over25ms']}</td></tr>" for name, item in rows),
    'RETEST': (f"1080p 高画质两轮疾跑分别为 {high[0]['walk']['stats']['fps']:.1f} 和 "
               f"{high[1]['walk']['stats']['fps']:.1f} FPS，最长帧间隔 {walk['frameMs']['max']:.1f} 毫秒。"
               f"御剑分别为 {high[0]['flight']['stats']['fps']:.1f} 和 "
               f"{high[1]['flight']['stats']['fps']:.1f} FPS，最长帧间隔 {flight['frameMs']['max']:.1f} 毫秒。"
               f"单程传送最长 {trips['durationMs']['max']/1000:.2f} 秒。"),
    'MEMORY': (f"高画质路线测试中，渲染进程和 GPU 进程的 RSS 采样峰值分别为 "
               f"{max(s['peakMiB']['rendererRssMiB'] for s in high):.1f} 和 {max(s['peakMiB']['gpuRssMiB'] for s in high):.1f} MiB。"
               f"往返测试中两者的峰值分别为 {peak['rendererRssMiB']:.1f} 和 {peak['gpuRssMiB']:.1f} MiB。"
               f"首次和最后一次回到太湖时，渲染进程分别占用 {first_return:.1f} 和 {last_return:.1f} MiB。"
               f"十次返回太湖，几何体和纹理分别保持在 {resource_counts['taihu'][0]} 和 {resource_counts['taihu'][1]} 个。"
               "RSS 包含 Chrome 进程自身开销。各档逐帧数据和每次落地的资源计数可下载查看。"),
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
