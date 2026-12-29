"""Publish the playable views with the corresponding art and flight records."""
import argparse
import json
import zipfile
from pathlib import Path

from bench import frame_stats

here = Path(__file__).resolve().parent
out = here.parents[1] / 'outputs'
folder = out / '仙境游园'
report = folder / '太湖·芦汀云门.html'
archive = out / '仙境游园·离线试玩.zip'
game = out / '仙境游园.html'
gallery = folder / '太湖实机' / '芦汀云门'
art = folder / 'MJ原画'
maps = folder / '三维地图'
views = [
    ('cloudgate', '云门双峰', '天从双石出', '云在半山眠', '雪湖远眺·01'),
    ('icefall', '西崖冰瀑', '石罅凝飞练', '松间透晚晴', '江南雪卷·02'),
    ('channel', '贴水入峡', '一道寒光落', '千岩暮雪明', '江南雪卷·01'),
    ('eastpeak', '东岭回望', '高檐留落日', '远水照归舟', '江南雪卷·03'),
    ('returnpass', '一线塔灯', '峡尽烟波阔', '层楼入镜明', '雪湖远眺·04'),
    ('bridge', '雪堤桥心', '看山倚桥久', '不觉雪沾衣', '桥上望塔·02.png'),
    ('snow', '雪樱照影', '雪压横枝低', '花明一湖水', '长春桥·02.png'),
    ('gate', '桥外回望', '花影移粉壁', '一径入圆门', '长春桥·02.png'),
    ('winterlake', '雪湖全景', '双峰开北阙', '一水抱南汀', '江南雪卷·03'),
    ('reedview', '芦花照影', '舟中灯一点', '岸上雪三分', '雪湖远眺·01'),
    ('boardwalk', '曲栈听风', '细雪穿芦去', '风从脚下生', '江南雪卷·02'),
    ('shoals', '汀舟望塔', '芦深藏短棹', '塔影过长桥', '雪湖远眺·04')
]

flight = json.loads((here / 'reach-flight.json').read_text())
high_res = json.loads((here / 'reach-1440.json').read_text())
transfers = json.loads((here / 'reach-transfers.json').read_text())
assert not flight['errors'] and not transfers['errors'] and not high_res['errors']
assert flight['graphics']['drawingBuffer'] == [1920, 1080] and flight['quality']=='high'
assert high_res['graphics']['drawingBuffer'] == [2560, 1440] and high_res['quality']=='high'
runs = flight['runs']
machine = flight['machine']
mem = transfers['memory']
switch = transfers['transfers']['all']
parser = argparse.ArgumentParser()
parser.add_argument('--crossings', type=Path, nargs='+', help='Additional 1440p low-altitude gorge runs')
logs = dict(flight=flight, highRes=high_res, transfers=transfers)
supplement = []
for i, path in enumerate(parser.parse_args().crossings or [], 1):
    skim = json.loads(path.read_text())
    assert not skim['errors'] and skim['quality']=='high' and skim['graphics']==high_res['graphics']
    assert all(leg['name'].startswith('云门雪峡') for leg in skim['runs'])
    logs.setdefault('crossings', []).append(skim)
    stats = skim['combined']
    supplement.append(
        f"<p>雾边微调前的 1440p 穿峡加测第 {i} 组，贴水往返 {len(skim['runs'])//2} 轮，"
        f"平均 {stats['fps']:.2f} FPS。共 {stats['frames']} 帧，{stats['over25ms']} 帧超过 25 毫秒，"
        f"最长帧间隔 {stats['frameMs']['max']:.1f} 毫秒。</p>"
    )
records = json.dumps(logs,ensure_ascii=False,separators=(',',':'))
totals=flight['combined']
extra=high_res['combined']
rows=[]
for batch in (flight, high_res):
    height=batch['graphics']['drawingBuffer'][1]
    for name in ['全湖','芦雪汀','云门雪峡']:
        legs = [run for run in batch['runs'] if run['name'].startswith(name)]
        assert legs and len(legs)==len(batch['runs'])//3
        stats = frame_stats([dt for run in legs for dt in run['intervalsMs']])
        times = stats['frameMs']
        rows.append(f"""<tr><th scope="row">{height}p · {name}</th><td>{stats['fps']:.2f}</td>
          <td>{times['p95']:.1f}</td><td>{times['max']:.1f}</td>
          <td>{stats['over25ms']} / {stats['frames']}</td></tr>""")
n = len(runs)//6
high_rounds = len(high_res['runs'])//6
travel = sum(abs(r['origin']['position'][0 if '芦雪汀' in r['name'] else 2]-
                 r['state']['position'][0 if '芦雪汀' in r['name'] else 2]) for r in runs)
rss=[r['memory']['rendererRssMiB'] for r in runs]
buttons=[]
files=[game,maps/'太湖.js',maps/'黄山.js']
for title in ['芦雪汀','云门雪峡','梅庄','桃花岛']:
    files.append(out/f'仙境游园·{title}.html')
for key, name, verse, answer, study in views:
    actual=gallery/(name+'.jpg')
    ink=gallery/(name+'·水墨.jpg')
    before=gallery/(name+'·前版.jpg')
    reference=art/'太湖·实机精修'/study if study.endswith('.png') else art/'太湖·雪境全图'/(study+'.jpeg')
    files.extend([actual,ink,before,reference])
    src=actual.relative_to(folder)
    buttons.append(f"""<button data-key="{key}" data-title="{name}" data-verse="{verse}" data-answer="{answer}"
      data-img="{src}" data-ink="{ink.relative_to(folder)}" data-study="{reference.relative_to(folder)}"
      data-before="{before.relative_to(folder)}" aria-pressed="{str(key==views[0][0]).lower()}">
      <img src="{src}" alt="">{name}</button>""")

template=(here/'west.html').read_text()
head=template.split('<body>')[0].replace('太湖 · 江雪八景','太湖 · 芦汀云门')
head=head.replace('repeat(8,1fr)','repeat(6,1fr)')
script=template.rsplit('<script>',1)[1].replace("mode='ink'", "mode='img'")
script=script.replace('太湖·江雪八景·逐帧记录','太湖·芦汀云门·逐帧记录')
first=(gallery/(views[0][1]+'.jpg')).relative_to(folder)
page=head+f"""<body>
<main>
<header>
  <h1><span>太湖</span>芦汀云门</h1>
  <div id="layers" role="group" aria-label="画面">
    <button data-layer="img" aria-pressed="true">实机</button>
    <button data-layer="before" aria-pressed="false">前版</button>
    <button data-layer="study" aria-pressed="false">MJ 原画</button>
    <button data-layer="ink" aria-pressed="false">水墨</button>
  </div>
  <a class="play" id="play" href="../{game.name}#{views[0][0]}">入画游玩</a>
</header>
<figure class="mount">
  <a id="full" href="{first}"><img id="view" src="{first}" alt="{views[0][1]} · 实机" fetchpriority="high"></a>
  <figcaption>
    <div id="poem" aria-live="polite">
      <h2 id="title">{views[0][1]}</h2>
      <div id="lines"><span id="verse">{views[0][2]}</span><span id="answer">{views[0][3]}</span>
        <div class="seal" aria-hidden="true"><b>仙</b><b>境</b><b>游</b><b>园</b></div>
      </div>
    </div>
    <div class="links"><a id="original" href="{first}" download>保存大图 ↓</a></div>
  </figcaption>
</figure>
<nav aria-label="太湖十二景">{''.join(buttons)}</nav>
<p id="guide">左右键换景，M 切换水墨。入画后按 H 或轻点画面现身。</p>
<details>
  <summary>云门雪峡的原画与实机对照</summary>
  <p>《雪湖远眺》里，两峰隔雾相望，夕光落在一侧的积雪上。《江南雪卷》里，冰瀑沿着深色岩壁垂入湖面。</p>
  <p>在「云门双峰」顺着雪线看，西崖在瀑顶凹成一道窄槽，东岭斜斜落向松台。走近「西崖冰瀑」，九股冰帘在石台上分开，薄冰下隐约可见岩纹。切到「贴水入峡」，看碎冰从瀑脚散进湖面。</p>
  <p>前版与本次实机使用同一组 1920 × 1080 透视机位，垂直视角 40°，积雪种子 40513264。风雪和薄雾随时间移动。MJ 原画按景物和视线方向选配，构图与游戏镜头有差异。</p>
</details>
<article>
  <div>
    <h2>南岸 · 芦雪汀</h2>
    <p>长春桥以南，两排樱树间伸出一段木栈。沿栈道穿过芦丛，走到汀上最宽处，转身朝北。乌篷船停在左手边，顺着桥背望去，远处的塔尖正好落在两峰之间。</p>
    <p>两端都接回南堤，全程约 141 米。保持默认的镜头回正，按住 W 就能沿弯道前行。</p>
    <p><a href="../仙境游园·芦雪汀.html">从南堤出发 →</a>　<a href="../{game.name}#reedflight">掠过芦荡 →</a></p>
  </div>
  <div>
    <h2>北岸 · 云门雪峡</h2>
    <p>雷峰塔后，两条山路隔水相望。西线约 70 米，沿雪阶攀过松崖，走到尽头再转身看冰瀑。东线约 77 米，越过最高处就能俯瞰塔灯与长堤。</p>
    <p>若御剑往北，可从双峰之间穿过。越过峡口，按住 C 回望，塔影便落在水道中央。</p>
    <p><a href="../仙境游园·云门雪峡.html">上西崖 →</a>　<a href="../{game.name}#eastpass">登东岭 →</a>　<a href="../{game.name}#channel">穿峡 →</a></p>
  </div>
</article>
<section>
  <div class="key"><h2>高画质御剑实测</h2><button id="download">下载逐帧记录 ↓</button></div>
  <small>{machine['chip']} · {machine['ramGiB']:.0f} GB · macOS {machine['macOS']} · Chrome {flight['chrome'].split('.')[0]} 无头模式 · WebGL 2</small>
  <table>
    <thead><tr><th>往返</th><th>平均 FPS</th><th>P95 毫秒</th><th>最长毫秒</th><th>超 25 毫秒 / 总帧</th></tr></thead>
    <tbody>{''.join(rows)}</tbody>
  </table>
  <p>1920 × 1080 下，三条航线各往返 {n} 轮，共 {travel:.0f} 米。飞行采样 {totals['elapsedMs']/1000:.1f} 秒，共 {totals['frames']} 帧，平均 {totals['fps']:.2f} 帧，最慢 1% 的帧按平均耗时折算为 {totals['onePercentLowFps']:.2f} 帧。</p>
  <p>2560 × 1440 下，三条航线各往返 {high_rounds} 轮。飞行采样 {extra['elapsedMs']/1000:.1f} 秒，共 {extra['frames']} 帧，平均 {extra['fps']:.2f} 帧，最慢 1% 折算为 {extra['onePercentLowFps']:.2f} 帧。</p>
  {''.join(supplement)}
  <p><a href="../{game.name}#crosslake">从芦雪汀飞向云门雪峡 →</a>　<a href="../{game.name}">回到长春桥 →</a></p>
  <details>
    <summary>采样方法与资源占用</summary>
    <p>按半米网格检查角色可以落脚的位置，南北跨度从约 193 米延伸到 304 米。三条新路按弯道中心线测量，合计约 288 米。御剑空域最宽 400 米，南北长 368 米，最高可升至 68 米。</p>
    <p>从试玩入口的三处空中机位开始，按 H 显示角色，按住 Shift 加速。去程按 W，返程按 S 并用 C 回望。全湖从水面以上 23.5 米处越过桥与塔，另外两段从约 3 米高处贴水穿行。各段计时从起步到抵达折返点，按浏览器动画回调时间戳计算。首次载入、切换航线和停留时间另计。</p>
    <p>全程逐帧检查地图与画质。载入太湖时提前准备两岸的模型和材质，沿途根据距离调整芦苇、山石和冰瀑的细节。飞行采样包含近远景切换、水面倒影和阴影更新。</p>
    <p>芦雪汀和云门雪峡与太湖共用一份 {(maps/'太湖.js').stat().st_size/2**20:.2f} MiB 的地图资源。在 1080p 各飞行段结束时，浏览器渲染进程的常驻内存为 {min(rss):.0f} 至 {max(rss):.0f} MiB，包含浏览器自身开销。</p>
    <p>另测太湖与黄山往返 {transfers['rounds']} 轮。按 F 到恢复操作的中位耗时为 {switch['durationMs']['median']/1000:.2f} 秒，传送期间最长一帧 {switch['frameStats']['frameMs']['max']:.1f} 毫秒。每隔 {mem['periodMs']:.0f} 毫秒采样，渲染进程常驻内存峰值为 {mem['peakMiB']['rendererRssMiB']:.0f} MiB。</p>
  </details>
  <p class="controls"><b>WASD</b> 移动　<b>空格</b> 御剑或落地　<b>Q / E</b> 降低或升高　<b>P</b> 帧率　<b>R</b> 归位　<b>F</b> 往返黄山</p>
</section>
</main>
<script id="metrics" type="application/json">{records}</script>
<script>"""+script
report.write_text(page)
files.append(report)
with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED) as bundle:
    for file in dict.fromkeys(files):
        bundle.write(file,file.relative_to(out))
print(report,archive,round(archive.stat().st_size/2**20,2))
