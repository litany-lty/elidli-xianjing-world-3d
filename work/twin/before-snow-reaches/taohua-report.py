"""Make a playable field guide from paired in-game views and measured tour data."""
import json
import zipfile
from html import escape
from pathlib import Path
from urllib.parse import unquote

here = Path(__file__).resolve().parent
out = here.parents[1] / 'outputs'
folder = out / '烟柳·山河入梦'
report = folder / '桃花岛·海上飞雪.html'
archive = out / '烟柳·桃花岛·试玩与原画.zip'
album = folder / '桃花岛·海上桃源.html'
paintings = sorted((folder / 'MJ原画' / album.stem).glob('*.jpeg'))
assert len(paintings) == 16
game = out / '烟柳·太湖与黄山.html'
entry = out / '烟柳·桃花岛.html'
photos = folder / '太湖实机/桃花岛'
atlas = folder / '三维地图'
gazetteer = 'https://zjjcmspublic.oss-cn-hangzhou-zwynet-d01-a.internet.cloud.zj.gov.cn/jcms_files/jcms1/web2476/site/attach/0/1-2jzzh-2/%E8%88%9F%E5%B1%B1%E5%B8%82%E5%BF%97%281989%E2%80%942005%EF%BC%89%E4%B8%AD%E5%8D%B7.pdf#page=254'
planning = 'https://new.tzxm.gov.cn/zckd/fzgh/202001/t20200113_1262127.shtml'
views = [
    ('ferry', '桃花雪渡', '桥头灯一盏', '引雪入桃林'),
    ('ridge', '安期望海', '岭上花开早', '山腰已见潮'),
    ('lookout', '隔水塔灯', '松间留半幅', '借与远山灯'),
    ('beach', '弹指听涛', '石从沧海起', '雪向白云飞'),
    ('tide', '塔湾晴雪', '潮退弯如月', '沙明雪未消'),
    ('pearl', '双礁含珠', '一珠藏石隙', '五瓣逐波生'),
    ('peach', '桃谷初阳', '一树朝霞落', '纷纷不辨春'),
    ('sea', '海上飞雪', '回看花外路', '一线接长堤'),
]

tour = json.loads((here / 'taohua-tour.json').read_text())
transfers = json.loads((here / 'taohua-transfers.json').read_text())
assert not tour['errors'] and not transfers['errors']
assert tour['quality'] == 'high' and tour['graphics']['drawingBuffer'] == [1920,1080]
assert tour['graphics']['renderer'] == transfers['system']['renderer']
assert tour['assets'] == ['太湖.js']
assert list(map(unquote, transfers['assetRequests'])) == ['太湖.js', '黄山.js']
trips = transfers['trips']
assert len(trips) == transfers['rounds'] * 2
for i, trip in enumerate(trips, 1):
    state = trip['state']
    assert state['scene'] == ('huangshan' if i % 2 else 'taihu')
    assert state['trips'] == i and state['phase'] == 'idle' and state['quality'] == 'high'

records = json.dumps(dict(island=tour, measurements=transfers), ensure_ascii=False, separators=(',', ':'))
stats = transfers['transfers']['all']
memory = transfers['memory']
peak = memory['peakMiB']
returns = [s for s in memory['checkpoints'] if s['state']['trips'] and s['state']['scene'] == 'taihu']
first, last = returns[0], returns[-1]
resource_counts = set((s['state']['geometries'], s['state']['textures']) for s in returns)
assert len(resource_counts) == 1
geometries, textures = resource_counts.pop()
settings = transfers['system']
route = [('桥头停留',tour['ferry']['stats']), ('疾跑环岛',tour['circuit']['stats']),
         ('御剑折返',tour['sword']['stats']), ('山脊落地后',tour['ridge']['stats']),
         ('水墨山景',tour['ink']['stats']), ('太湖与黄山传送',stats['frameStats'])]
rows = []
for label, data in route:
    rows.append(f"""<tr><th scope="row">{label}</th><td>{data['fps']:.2f}</td>
    <td>{data['frameMs']['p95']:.1f} ms</td><td>{data['over25ms']} / {data['frames']}</td></tr>""")

images = []
buttons = []
for key, name, verse, answer in views:
    photo = photos / (name+'.jpg')
    ink = photos / (name+'·水墨.jpg')
    images.extend([photo, ink])
    src = photo.relative_to(folder)
    buttons.append(f"""<button data-key="{key}" data-title="{name}" data-verse="{verse}" data-answer="{answer}"
      data-img="{src}" data-ink="{ink.relative_to(folder)}" aria-pressed="{str(key=='ferry').lower()}">
      <img src="{src}" alt="">{name}</button>""")

# The two field guides use one set of layout rules, keys and controls.
template = (here / 'west.html').read_text()
head = template.split('<body>')[0].replace('太湖 · 江雪八景','桃花岛 · 海上飞雪')
script = template.rsplit('<script>',1)[1].replace("mode='ink'", "mode='img'")
script = script.replace('太湖·江雪八景·逐帧记录','桃花岛·逐帧记录')
first_view = images[0].relative_to(folder)
page = head + f"""<body>
<main>
<header>
  <h1><span>太湖</span>桃花岛</h1>
  <div id="layers" role="group" aria-label="画面">
    <button data-layer="img" aria-pressed="true">实景</button>
    <button data-layer="ink" aria-pressed="false">水墨</button>
  </div>
  <a class="play" id="play" href="../{game.name}#ferry">入画游玩</a>
</header>
<figure class="mount">
  <a id="full" href="{first_view}">
    <img id="view" src="{first_view}" alt="桃花雪渡 · 实景" fetchpriority="high">
  </a>
  <figcaption>
    <div id="poem" aria-live="polite">
      <h2 id="title">{views[0][1]}</h2>
      <div id="lines"><span id="verse">{views[0][2]}</span><span id="answer">{views[0][3]}</span>
        <div class="seal" aria-hidden="true"><b>山</b><b>河</b><b>入</b><b>梦</b></div>
      </div>
    </div>
    <div class="links"><a id="original" href="{first_view}" download>保存大图 ↓</a></div>
  </figcaption>
</figure>
<nav aria-label="桃花岛八景">{''.join(buttons)}</nav>
<p id="guide">左右键换景，M 切换水墨。入画后按 H 或轻点画面现身。</p>
<article>
  <div>
    <h2>踏雪上岛</h2>
    <p>从太湖东堤的锁澜桥与映波桥之间转向湖面，循石灯过桥。乌篷船系在右岸，老桃树的横枝下就是上山的石径。登上安期峰，向西北看，远处的雷峰塔隔水亮着灯。</p>
    <p>下山沿塔湾的金沙走向弹指峰。靠近半浸在水里的神珠，水面会开出五瓣金花。穿过桃林，循石阶回渡口。想歇脚的话，可以沿着坡上的灯火找到听潮亭。</p>
    <p>按游戏内尺度，岛上环线约 129 米。保持默认的镜头回正，从东堤朝桥按住 W 就能跟着小路走。选「海上飞雪」入画，可以从空中看全岛。</p>
    <p class="controls"><b>WASD</b> 行走　<b>Shift</b> 加速　<b>空格</b> 御剑或落地　<b>Q / E</b> 降低或升高<br>
      <b>R</b> 回长春桥　<b>F</b> 往返黄山　<b>P</b> 帧率</p>
    <p><a href="{album.name}">对照 MJ 原画 →</a>　<a href="../{entry.name}">从桃花渡出发 →</a>　<a href="../{game.name}">从长春桥出发 →</a></p>
  </div>
  <div>
    <h2>借景舟山</h2>
    <dl>
      <dt>塔湾金沙</dt>
      <dd>舟山桃花岛的塔湾由南北两岬环抱，沙滩弯如弦月。游戏把它收进太湖东侧，涨潮处留一线湿沙，越过潮痕，才是积雪。</dd>
      <dt>安期峰</dt>
      <dd>安期峰与塔湾同处桃花岛东南片区。游戏缩短了山海之间的路，把登高的石径和沿海的桃林接成一圈。</dd>
      <dt>桃花峪</dt>
      <dd>塔湾以南有一座顶部斜出的石峰，名为弹指峰。附近两块礁石夹着一颗天然石球，当地称为东海神珠。雪中盛开的桃花、石珠的暖光和水面的花纹，是这座仙岛的想象。</dd>
    </dl>
    <p><a href="{gazetteer}">《舟山市志》中卷 · 桃花岛</a>　<a href="{planning}">浙江省政府 · 桃花岛规划批复</a></p>
  </div>
</article>
<section>
  <div class="key"><h2>实机记录</h2><button id="download">下载逐帧记录 ↓</button></div>
  <small>{escape(settings['chip'])} · {settings['ramGiB']:.0f} GB · macOS {settings['macOS']} · Chrome {settings['chrome'].split('.')[0]} 无头模式 · 1920 × 1080 高画质</small>
  <table>
    <thead><tr><th>路段</th><th>平均 FPS</th><th>帧间隔 P95</th><th>超 25 ms / 总帧</th></tr></thead>
    <tbody>{''.join(rows)}</tbody>
  </table>
  <small>从东堤出发，经过安期峰、塔湾和珠池，回到雪桥，用时 {tour['circuit']['stats']['elapsedMs']/1000:.1f} 秒。御剑从桥头越过山脊飞向海面，再折返山脊上方，飞行采样 {tour['sword']['stats']['elapsedMs']/1000:.1f} 秒。帧数按浏览器动画回调间隔计算。</small>
  <details>
    <summary>资源、传送与内存</summary>
    <p>桃花岛与太湖共用一份地图资源，环岛和御剑期间只请求了太湖地图。太湖地图包 {(atlas/'太湖.js').stat().st_size/2**20:.2f} MiB。疾跑结束时渲染进程 RSS 为 {tour['circuit']['memory']['rendererRssMiB']:.1f} MiB，御剑折返后为 {tour['sword']['memory']['rendererRssMiB']:.1f} MiB。</p>
    <p>另开独立浏览器，在太湖与黄山间往返 {transfers['rounds']} 轮。{len(trips)} 次传送从按 F 到恢复可操作的中位用时为 {stats['durationMs']['median']/1000:.2f} 秒。每次返回太湖时，均记录到 {geometries} 个几何体、{textures} 张纹理。</p>
    <p>首次与末次返回太湖的渲染进程 RSS 分别为 {first['rendererRssMiB']:.1f} 和 {last['rendererRssMiB']:.1f} MiB，末次停留 {memory['cooldownSeconds']:.0f} 秒后为 {memory['final']['rendererRssMiB']:.1f} MiB。往返期间每 {memory['periodMs']:.0f} 毫秒采样一次，渲染进程 RSS 峰值为 {peak['rendererRssMiB']:.1f} MiB，GPU 进程 RSS 峰值为 {peak['gpuRssMiB']:.1f} MiB。两项均包含浏览器自身开销。</p>
  </details>
</section>
</main>
<script id="metrics" type="application/json">{records}</script>
<script>""" + script
report.write_text(page)
files = [entry,game,report,album,atlas/'太湖.js',atlas/'黄山.js',*images,*paintings]
with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED) as bundle:
    for file in files:
        bundle.write(file, file.relative_to(out))
print(report, archive, len(files), f"{archive.stat().st_size/2**20:.1f} MiB")
