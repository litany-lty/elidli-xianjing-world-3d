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
assert lap['onlyTaihu'] and lap['points']['done'] == 107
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
worst = max(walk['frameMs']['max'], flight['frameMs']['max'])
slowest_run = pooled(tours['low'], 'walk')['frameMs']['max']
stats = [
    ('沿堤疾跑', f"{walk['fps']:.1f}", 'FPS'),
    ('御剑至塔前', f"{flight['fps']:.1f}", 'FPS'),
    ('单程传送中位数', f"{trips['durationMs']['median']/1000:.2f}", '秒'),
    ('传送时渲染进程峰值', f"{peak['rendererRssMiB']:.0f}", 'MiB')
]
rows = [
    ('太湖停驻', run['idle']['taihu']['stats']),
    ('沿堤疾跑', walk),
    ('御剑至塔前', flight),
    ('黄山停驻', run['idle']['huangshan']['stats']),
    ('太湖往返黄山', trips['frameStats'])
]

still.mkdir(parents=True, exist_ok=True)
shots = []
for name, source in [('长春桥', 'release-start'), ('雪樱岸', 'release-play'),
                     ('临水木台', 'view-edge'), ('三潭合月', 'release-moon'),
                     ('桥上望塔', 'view-arch'), ('塔前回望', 'high-lookback'),
                     ('长春桥·旧版', 'before-still/曲岸/长春桥'),
                     ('桥上望塔·旧版', 'before-still/曲岸/桥上望塔')]:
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

data = dict(lap=lap, movement=tours, measurements=run)
tokens = {
    'TIERS': ''.join(tier_rows),
    'STUDIES': '\n'.join(studies),
    'DEVICE': (f"{system['chip']} · {system['ramGiB']:g} GB · macOS {system['macOS']} · "
               f"Chrome {system['chrome'].split('.')[0]} 无头模式 · Metal · 1920 × 1080"),
    'STATS': ''.join(f'<div><small>{name}</small><strong>{n}</strong><span>{unit}</span></div>'
                     for name, n, unit in stats),
    'COMPARISON': ("在相同视口和同一场雪下，先按高、中、低各跑一轮，再反向各跑一轮。"
                   "从长春桥旁沿左岸疾跑，向北推进 128 米。归位后御剑，直飞塔前落地。"
                   "表中帧率为两轮总帧数除以总用时，含卡顿。中档疾跑曾超出测试时限，统计采用另两次完整记录。"
                   f"低档疾跑中最长一帧为 {slowest_run:.1f} 毫秒。"),
    'TRIPS': (f"在 1440 × 810 视口步行绕湖一周，经过 {lap['points']['done']} 个采样点，"
              f"共记录 {lap['frames']:,} 帧，地图只读取了太湖。"
              f"另在 1920 × 1080 视口按 F 往返黄山 {run['rounds']} 轮，共 {len(run['trips'])} 次单程。"
              "每次从按下 F 计至恢复操作，包含加载与转场。"),
    'RUNS': ''.join(f"<tr><th>{name}</th><td>{item['fps']:.2f} FPS</td>"
                    f"<td>{item['frameMs']['p95']:.1f} ms</td></tr>" for name, item in rows),
    'RETEST': (f"高画质两轮疾跑分别为 {high[0]['walk']['stats']['fps']:.1f} 和 "
               f"{high[1]['walk']['stats']['fps']:.1f} FPS，御剑分别为 "
               f"{high[0]['flight']['stats']['fps']:.1f} 和 {high[1]['flight']['stats']['fps']:.1f} FPS。"
               f"疾跑和御剑共有 {walk['over50ms']+flight['over50ms']} 帧超过 50 毫秒，"
               f"最长 {worst:.1f} 毫秒。传送单程最长 {trips['durationMs']['max']/1000:.2f} 秒。"
               f"另测太湖起点短距离横移和越桥飞行，分别为 {run['motion']['taihu']['walk']['stats']['fps']:.1f} 和 "
               f"{run['motion']['taihu']['fly']['stats']['fps']:.1f} FPS。"
               "游戏在载入或切档后预热 4 秒，每 3 秒检查一次流畅度，每段剔除最长一帧。"
               "连续两段低于约 28 FPS 或多次出现长帧，才会建议降低一档。"
               "恢复流畅后提示自动收起，静观时隐藏。"),
    'MEMORY': (f"疾跑与御剑期间，渲染进程和 GPU 进程的 RSS 采样峰值分别为 "
               f"{max(s['peakMiB']['rendererRssMiB'] for s in high):.1f} 和 {max(s['peakMiB']['gpuRssMiB'] for s in high):.1f} MiB。"
               f"往返测试中两者的峰值分别为 {peak['rendererRssMiB']:.1f} 和 {peak['gpuRssMiB']:.1f} MiB。"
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
