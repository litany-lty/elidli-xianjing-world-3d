"""Package the playable lake with its concept studies, walk and frame captures."""
import json
import statistics
import zipfile
from pathlib import Path
from urllib.parse import unquote

from bench import frame_stats

here = Path(__file__).resolve().parent
out = here.parents[1] / 'outputs'
folder = out / '仙境游园'
still = folder / '太湖实机/江雪'
art = folder / 'MJ原画/太湖·实机精修'
report = folder / '太湖·雪堤照影.html'
archive = out / '仙境游园·太湖雪堤·试玩与原画.zip'


def read(name):
    return json.loads((here / (name + '.json')).read_text())


ink = read('ink-run')
control = read('snow-control')
assert [sample['version'] for sample in control] == ['previous','current']
levels = {'high': '高', 'medium': '中', 'low': '低'}
tours = {level: [read('quality-' + level), read('quality-' + level + '-repeat')] for level in levels}
run = read('snow-transfers')
system = run['system']
trips = run['transfers']['all']
peak = run['memory']['peakMiB']
shore_requests = (['仙境游园.html', '太湖.js'], ['烟柳·太湖与黄山.html', '太湖.js'])
assert ink['ink'] and not ink['errors'] and ink['quality']=='high'
assert ink['graphics']['drawingBuffer'] == [1920, 1080]
assert ink['graphics']['renderer'] == system['renderer']
assert ink['seed'] == tours['high'][0]['seed']
for sample in control:
    assert sample['quality'] == 'high' and sample['seed'] == ink['seed']
    assert sample['graphics']['drawingBuffer'] == [1920, 1080] and not sample['errors']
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
        assert not sample['errors'] and sample['requests'] in shore_requests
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
for index, tier in enumerate(('high', 'medium', 'low'), 1):
    assert [trial['order'] for trial in tours[tier]] == [index, 7-index]

takeoff = pooled(high, 'takeoff')
descent = pooled(high, 'descent')
stats = [
    ('高画质 · 沿堤疾跑', f"{walk['fps']:.1f}", 'FPS'),
    ('高画质 · 御剑至塔前', f"{flight['fps']:.1f}", 'FPS'),
    ('单程传送中位数', f"{trips['durationMs']['median']/1000:.2f}", '秒'),
    ('传送时渲染进程峰值', f"{peak['rendererRssMiB']:.0f}", 'MiB')
]
rows = [
    ('太湖停驻', run['idle']['taihu']['stats']),
    ('沿堤疾跑', walk),
    ('起剑升高', takeoff),
    ('御剑至塔前', flight),
    ('塔前落地', descent),
    ('水墨 · 疾跑', ink['walk']['stats']),
    ('水墨 · 御剑', ink['flight']['stats']),
    ('黄山停驻', run['idle']['huangshan']['stats']),
    ('太湖往返黄山', trips['frameStats'])
]

shots = []
views = []
sources = [
    ('snow', '雪桥泊灯', '一桥收尽千山雪', '半舫灯明半舫霜', '长春桥·03.png'),
    ('moon', '三潭浮月', '风过三潭灯影碎', '波平还我一轮圆', None),
    ('angler', '芦湾独钓', '芦花白遍无人渡', '一线轻牵水底天', None),
    ('tower', '塔下回澜', '倚遍石阑回首看', '来时桥在白云间', None),
    ('pavilion', '松亭听雪', '松梢忽落三分雪', '疑有人来叩板桥', None),
    ('gate', '月门疏影', '雪后粉墙新似纸', '东风先写一枝花', None),
    ('bridge', '双堤塔影', '六桥迤逦随烟远', '一塔玲珑入镜深', '曲岸借景·02.png'),
    ('plum', '寒汀一树', '雪满寒汀山欲隐', '一枝红到水云边', None),
]
for key, name, verse, answer, study in sources:
    natural = still / (name + '.jpg')
    wash = still / (name + '·水墨.jpg')
    before = still / '旧景' / natural.name
    shots.extend((natural, wash, before))
    pressed = 'false' if views else 'true'
    attrs = [f'aria-pressed="{pressed}"', f'data-key="{key}"', f'data-title="{name}"',
             f'data-verse="{verse}"', f'data-answer="{answer}"',
             f'data-img="{natural.relative_to(folder)}"', f'data-ink="{wash.relative_to(folder)}"',
             f'data-before="{before.relative_to(folder)}"']
    if study:
        attrs.append(f'data-study="{(art / study).relative_to(folder)}"')
    views.append(f'<button {" ".join(attrs)}><img src="{natural.relative_to(folder)}" alt=""><span>{name}</span></button>')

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

data = dict(movement=tours, ink=ink, measurements=run, comparison=control)
gpu_baselines = [statistics.median(item['beforePage']) for item in control]
previous, current = control
tokens = {
    'VIEWS': '\n      '.join(views),
    'TIERS': ''.join(tier_rows),
    'STUDIES': '\n'.join(studies),
    'DEVICE': (f"{system['chip']} · {system['ramGiB']:g} GB · macOS {system['macOS']} · "
               f"Chrome {system['chrome'].split('.')[0]} 无头模式 · Metal · 视口 1920 × 1080"),
    'STATS': ''.join(f'<div><small>{name}</small><strong>{n}</strong><span>{unit}</span></div>'
                     for name, n, unit in stats),
    'COMPARISON': ("测试期间有其他渲染任务在运行。同一标签页、同一场雪，按高、中、低、低、中、高的顺序跑六次。"
                   "沿左岸疾跑向北推进 128 米，归位后起剑，飞行 145 米至塔前。"
                   "各档按两次总帧数除以总用时计算，计入所有长帧。"),
    'FLIGHT': (f"高画质御剑共记录 {flight['frames']} 帧，其中 {flight['over25ms']} 帧超过 25 毫秒。"
               f"另用水墨设色跑同一路线一次，御剑均值为 {ink['flight']['stats']['fps']:.1f} FPS。"),
    'LOAD': (f"游湖期间只加载太湖地图。按 F 往返黄山 {run['rounds']} 轮，共 {len(run['trips'])} 次单程。"
             "传送计时包含读取地图、转场和恢复操作。"),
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
               f"{run['rounds']} 次返回太湖，几何体和纹理分别保持在 {resource_counts['taihu'][0]} 和 {resource_counts['taihu'][1]} 个。"
               "RSS 包含 Chrome 进程自身开销。各档逐帧数据和每次落地的资源计数可下载查看。"),
    'CONTROL': (f"另按相同雪种、相同路线各测一趟。旧版疾跑 {previous['walk']['stats']['fps']:.1f}、"
                f"御剑 {previous['flight']['stats']['fps']:.1f} FPS，江雪版疾跑 {current['walk']['stats']['fps']:.1f}、"
                f"御剑 {current['flight']['stats']['fps']:.1f} FPS。两次开游戏前，整机 GPU 占用中位数分别为 "
                f"{gpu_baselines[0]:.1f}% 和 {gpu_baselines[1]:.1f}%。后台渲染负载随时间变化，帧率差还受其他应用影响。"),
    'METRICS': json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', r'<\/')
}
html = (here / 'west.html').read_text()
for key, value in tokens.items():
    html = html.replace('@@' + key + '@@', value)
assert '@@' not in html
report.write_text(html)
maps = [folder / '三维地图' / name for name in ('太湖.js', '黄山.js')]
members = [out / '仙境游园.html', *maps, report, *shots, *gallery]
with zipfile.ZipFile(archive.with_suffix('.tmp'), 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for file in members:
        z.write(file, file.relative_to(out))
archive.with_suffix('.tmp').replace(archive)
print(archive.name, len(members), 'files', round(archive.stat().st_size / 2**20, 2), 'MiB')
print('walk', walk, 'flight', flight)
