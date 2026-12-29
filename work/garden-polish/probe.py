"""Capture the existing in-game viewpoints; the comparison copy fixes the scene clock."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from contextlib import contextmanager
import json
import argparse
import statistics
import re
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = ROOT/'work/twin/real-ranges/archive/outputs'
GAME = '仙境游园.html'
VIEWS = {
    'snow': ['snow'],
    'lake': ['lake', [-2.4, 1.28, 18.9, 1.8, 1.86, 0, 40]],
    'barge': ['', [1.8, 1.05, 11.9, 6, .91, 5.92, 39]],
    'lampNear':['hengshan-north',[-.72,24.23,-110.42,1.47,24.42,-111.04,34]],
    'passage':['hengshan-north',[-5.38,23.62,-109.9, .99,23.83,-110.52,51]],
    'fly':['crosslake'],
    'flower':['snow'],
    'pier':['pavilion'],
    'angler':['angler'],
    'moon':['moon'],
    'redgate':['redgate'],
    'stream':['gate'],
    'bridge': ['bridge'],
    'manor': ['courtyard'],
    'peach': ['peach'],
    'reed': ['reedview'],
    'gorge': ['channel'],
    'winterlake': ['winterlake'],
    'sun': ['huashan', 'h'],
    'gate': ['taishan', 'h'],
    'pagoda': ['songshan', 'h'],
    'cliff': ['hengshan-north', 'h'],
    'hall': ['hengshan-north', [-4.12,23.58,-109.77, 3.39,23.8,-110.7,52]],
    'lamp': ['hengshan-north', [-2.3,24.1,-110.2, .14,24.57,-111.22,34]],
    'court': ['hengshan-south', 'h'],
    'play': [''],
    'tower': ['tower'],
    'ice': ['icefall'],
    'ink': ['ink/snow'],
    'plum': ['redgate'],
    'mist':['shoals'],
    'front':['hengshan-north',[6.7,23.15,-103.85, 9.25,24.4,-111.62,46]]
}
parser=argparse.ArgumentParser()
parser.add_argument('label')
parser.add_argument('views',nargs='*')
parser.add_argument('--base', action='store_true')
parser.add_argument('--live', action='store_true')
parser.add_argument('--width',type=int,default=1440)
parser.add_argument('--height',type=int)
parser.add_argument('--tour',action='store_true')
parser.add_argument('--release',action='store_true')
parser.add_argument('--latest',action='store_true')
parser.add_argument('--compare',action='store_true')
parser.add_argument('--walk',action='store_true')
parser.add_argument('--atlas',action='store_true')
parser.add_argument('--public',action='store_true')
parser.add_argument('--unpacked',type=Path,help='Play an extracted archive with the browser offline')
parser.add_argument('--paired',action='store_true')
args=parser.parse_args()
assert re.fullmatch(r'[a-zA-Z0-9_-]+',args.label)
folder=HERE/'frames'/args.label
folder.mkdir(parents=True,exist_ok=True)
origin = BASE if args.base else HERE/'outputs'
if args.release: origin=HERE/'package'
if args.public: origin=ROOT/'outputs'
if args.latest: origin=HERE/('installed' if args.base else 'latest')/'outputs'
if args.unpacked:
    origin=args.unpacked.resolve(strict=True)
    if not (origin/GAME).is_file():
        parser.error('The archive directory must contain '+GAME)
    args.live=True
if args.latest or args.release or args.public or args.unpacked:
    for name in ('hall','lamp','lampNear','passage','front'):
        p=VIEWS[name][1]
        for i in (0,3):
            p[i]-=9
            p[i+1]+=1225
            p[i+2]+=115
    VIEWS.update({
        'walkway':['hengshan-north/2','h'],
        'overview':['tour/hengshan-north','h'],
        'crest':['huashan/4','h'],
        'oldgate':['tour/taishan','h'],
        'archway':['taishan/2','h'],
        'slope':['huashan/1','h'],
        'cloud':['hengshan-south/3','h']
    })
width = args.width
height = args.height or round(width*9/16)
errors=[]
def setup(page):
    if args.unpacked:
        page.context.set_offline(True)
        page.on('request',lambda req:errors.append('Unexpected network request: '+req.url[:180])
                if req.url.startswith(('http:', 'https:')) else None)
    page.add_init_script("localStorage.setItem('yanliu.taihu.snow.v1','40513264')")
    page.on('pageerror',lambda e: errors.append(str(e)[:1400]))
    def log(m):
        if m.type=='error':
            errors.append(m.text[:1900])
            print(errors[-1],flush=True)
    page.on('console',log)

@contextmanager
def entry():
    if args.live or args.tour or args.compare or args.walk or args.atlas or args.paired:
        yield origin/GAME
        return
    review=folder/'review.html'
    link=folder/'仙境游园'
    if not link.exists():
        link.symlink_to(origin/'仙境游园',target_is_directory=True)
    assert link.resolve()==(origin/'仙境游园').resolve()
    source=(origin/GAME).read_text()
    match=re.search(r'(\w+)\.render\((\w+),(\w+),(\w+)\.checked\)',source)
    assert match
    _,world,eye,_=match.groups()
    probe="""(function(w,c){
      w.time.value=2.5;
      if(window.view){
        const [x,y,z,tx,ty,tz,fov]=window.view;
        c.position.set(x,y,z);
        c.fov=fov;
        c.lookAt(tx,ty,tz);
        c.updateProjectionMatrix();
        c.updateMatrixWorld();
        w.sun.target.position.set(tx,ty,tz);
        w.sun.position.set(tx+(w.lake?16:-51),ty+(w.lake?14.2:w.site?25:19),tz+(w.lake?-50:-25));
        if(w.assets.localLight){
          const lights=w.assets.localLight;
          lights.update(c.position,c.position,lights.lights[3].clone());
        }
      }
      window.eye=[...c.position.toArray(),...c.quaternion.toArray(),c.fov];
    })"""
    hook=f'({probe}({world},{eye}),{match.group(0)})'
    source=source[:match.start()]+hook+source[match.end():]
    review.write_text(source)
    yield review

def ready(page):
    try:
        page.wait_for_function("window.shanhe?.state().phase==='idle'",timeout=20000)
    except Exception:
        print(page.locator('#loading').inner_text(),errors[:2],flush=True)
        raise
    page.wait_for_timeout(490)
    assert not errors,errors[:1]

def frames(browser,game):
    report=folder/'views.json'
    log=json.loads(report.read_text()) if report.exists() else {}
    for name in args.views:
        scene=VIEWS[name]
        pose=scene[1] if len(scene)==2 else None
        page=browser.new_page(viewport=dict(width=width,height=height),device_scale_factor=1)
        setup(page)
        if isinstance(pose,list):
            assert not args.live
            page.add_init_script('window.view='+json.dumps(pose))
        page.goto(game.as_uri()+'#'+scene[0])
        ready(page)
        if pose:
            page.keyboard.press('h')
            page.wait_for_timeout(870)
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(270)
        info=page.evaluate('({...shanhe.state(),eye:window.eye})')
        assert info['quality']=='high'
        log[name]=info
        page.screenshot(path=folder/f'{name}.jpg',quality=97)
        print(name,info['scene'],info['calls'],info['triangles'],flush=True)
        page.close()
        assert not errors,errors[:2]
        (folder/'views.json').write_text(json.dumps(log,ensure_ascii=False,indent=2))

def tour(browser, game):
    page=browser.new_page(viewport=dict(width=width,height=height),device_scale_factor=1)
    setup(page)
    page.goto(game.as_uri())
    ready(page)
    results={}
    def report(label):
        data=page.evaluate('shanhe.state()')
        results[label]=data
        print(label, data['scene'], data['position'],data['quality'],flush=True)
        assert not errors,errors[:2]
        return data
    def sample(label,ms):
        intervals=page.evaluate("""ms=>new Promise(resolve=>{
          const steps=[];
          let first,last;
          function next(t){
            if(first===undefined)first=t;else steps.push(t-last);
            last=t;
            if(t-first<ms)requestAnimationFrame(next);else resolve(steps)
          }
          requestAnimationFrame(next);
        })""",ms)
        data=report(label)
        data['fps']=round(1000*len(intervals)/sum(intervals),2)
        data['p95']=round(sorted(intervals)[int(.95*(len(intervals)-1))],2)
        data['long']=sum(x>25 for x in intervals)
        print(data['fps'],data['p95'],data['long'],flush=True)
    page.wait_for_timeout(1200)
    original=report('start')
    page.keyboard.down('w')
    sample('walk',3600)
    page.keyboard.up('w')
    assert results['walk']['position'][2]<original['position'][2]-1
    if args.walk:
        page.close()
        (folder/'tour.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
        return
    page.keyboard.press('Space')
    page.keyboard.down('e')
    page.wait_for_timeout(1600)
    page.keyboard.up('e')
    page.keyboard.down('w')
    sample('sword',4300)
    page.keyboard.up('w')
    assert results['sword']['flying']
    page.keyboard.press('r')
    page.wait_for_timeout(700)
    for step in range(2):
        page.keyboard.press('f')
        page.wait_for_function("k=>shanhe.state().phase==='idle' && shanhe.state().trips===k",arg=step+1,timeout=22000)
        page.wait_for_timeout(700)
        report('trip'+str(step))
        if not step:
            page.keyboard.down('w')
            sample('mountains',2700)
            page.keyboard.up('w')
    for level in ['medium','low','high']:
        page.click('#settings')
        page.click(f'#quality label:has(input[value="{level}"])')
        page.click('#settings')
        page.wait_for_timeout(410)
        assert report(level)['quality']==level
    page.keyboard.press('m')
    page.wait_for_timeout(470)
    assert page.is_checked('#ink')
    page.screenshot(path=folder/'after-tour.jpg',quality=91)
    page.close()
    assert not errors
    (folder/'tour.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))

def atlas(browser,game):
    page=browser.new_page(viewport=dict(width=1280,height=720),device_scale_factor=1)
    setup(page)
    page.goto(game.as_uri()+'#hengshan-north/2')
    ready(page)
    assert page.evaluate("shanhe.state().site==='heng'")
    page.screenshot(path=folder/'walkway.jpg',quality=94)
    for menu,site in [('taishan','tai'),('huashan','hua'),('hengshan-south','zhu'),('songshan','song'),('hengshan-north','heng'),('tour',None),('tour','heng')]:
        page.click('#atlas')
        button='#tourMode' if menu=='tour' else f'#summits [data-peak="{menu}"]'
        page.click(button)
        page.wait_for_function("site=>shanhe.state().phase==='idle' && shanhe.state().site===site",arg=site,timeout=26000)
        page.wait_for_timeout(320)
        info=page.evaluate("shanhe.state()")
        print(menu,info['site'],info['textures'],info['programs'],flush=True)
        if site:
            page.click('#atlas')
            page.click('#stops [data-stop="2"]')
            page.wait_for_timeout(430)
            assert page.evaluate("shanhe.state().position")!=info['position']
        assert not errors,errors[:1]
    page.close()
    page=browser.new_page(viewport=dict(width=390,height=844),device_scale_factor=2,has_touch=True,is_mobile=True)
    setup(page)
    page.goto(game.as_uri())
    ready(page)
    page.screenshot(path=folder/'mobile.jpg',quality=94)
    assert page.is_visible('#stick')
    page.tap('#go')
    page.wait_for_function("shanhe.state().phase==='idle' && shanhe.state().scene==='wuyue'",timeout=26000)
    page.tap('#atlas')
    assert page.is_visible('#summits')
    page.wait_for_timeout(580)
    page.screenshot(path=folder/'mobile-mountains.jpg',quality=94)
    print('mobile',page.evaluate("shanhe.state().site"),flush=True)
    page.tap('#summits [data-peak="hengshan-north"]')
    page.wait_for_function("shanhe.state().phase==='idle' && shanhe.state().site==='heng'",timeout=26000)
    page.tap('#atlas')
    page.tap('#stops [data-stop="2"]')
    page.wait_for_timeout(720)
    page.screenshot(path=folder/'mobile-walkway.jpg',quality=94)
    assert abs(page.evaluate("shanhe.state().position[0]")+13)<.3
    page.close()

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu'])
    try:
        with entry() as game:
            if args.paired:
                args.walk=True
                samples={}
                for case in ['before1','after1','after2','before2','before3','after3']:
                    test=HERE/'installed/outputs'/GAME if case.startswith('before') else game
                    tour(browser,test)
                    result=json.loads((folder/'tour.json').read_text())['walk']
                    samples[case]=result
                    (folder/'paired.json').write_text(json.dumps(samples,indent=2))
                    print(case,result['fps'],flush=True)
            elif args.atlas:
                atlas(browser,game)
            elif args.tour or args.walk:
                tour(browser,game)
            elif args.compare:
                for w,h in [(1440,900),(390,844)]:
                    page=browser.new_page(viewport=dict(width=w,height=h))
                    setup(page)
                    viewer=origin/'仙境游园·光影精修对照.html' if args.release or args.public else HERE/'对照.html'
                    page.goto(viewer.as_uri())
                    page.evaluate("document.fonts.ready")
                    page.wait_for_timeout(440)
                    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                    page.screenshot(path=folder/f'preview-{w}.jpg',quality=94)
                    for button in page.locator('nav button').all():
                        button.click()
                        page.evaluate('Promise.all(Array.from(document.images,i=>i.decode()))')
                        assert page.evaluate("Array.from(document.images).every(i=>i.naturalWidth===1440 && i.naturalHeight===810)")
                        if button.inner_text()=='画舫':
                            assert page.locator('#go').get_attribute('href')=='仙境游园.html#snow'
                    for i,value in [(0,'100'),(2,'0'),(1,'45')]:
                        page.locator('#mode button').nth(i).click()
                        assert page.locator('#split').input_value()==value
                    b=page.locator('#split').bounding_box()
                    page.mouse.click(b['x']+.752*b['width'],b['y']+.55*b['height'])
                    assert 69<float(page.locator('#split').input_value())<82
                    print('viewer',w,page.locator('nav button').count(),'pairs',flush=True)
                    if w==1440 and (args.public or args.release):
                        page.locator('nav button').first.click()
                        with page.expect_popup() as linked:
                            page.locator('#go').click()
                        target=linked.value
                        target.on('pageerror',lambda e:errors.append(str(e)))
                        ready(target)
                        assert target.evaluate("shanhe.state().site==='heng' && Math.abs(shanhe.state().position[0]+13)<0.3")
                        target.screenshot(path=folder/'direct-play.jpg',quality=95)
                        print('entered hanging temple from comparison link',flush=True)
                        target.close()
                    page.close()
            else:
                frames(browser,game)
    finally:
        browser.close()
assert not errors,errors
