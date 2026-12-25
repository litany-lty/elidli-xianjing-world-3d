from pathlib import Path
import sys
import base64
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
game = here.parents[1] / 'outputs' / '烟柳·太湖与黄山.html'
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome',headless=True)
    page = browser.new_page(viewport={'width':1672,'height':941},device_scale_factor=1)
    errors = []
    page.on('console',lambda m:errors.append(m.text[:560]) if m.type=='error' and not errors else None)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:print(m.type,m.text[:2400],flush=True) if m.type in ('warning','error') else None)
    page.on("requestfailed",lambda r:print('failed',r.url[:140],flush=True))
    if '--cards' in sys.argv:
        page.goto((here/'studio.html').as_uri())
        for scene,data in page.evaluate('window.stills').items():
            if '--blossom' in sys.argv and scene!='blossom':
                continue
            suffix='.png' if scene in ('blossom','needles','powder') else '-portal.jpg'
            if scene=='dawn':suffix='.jpg'
            if scene=='rind':suffix='.webp'
            (here/(scene+suffix)).write_bytes(base64.b64decode(data))
        browser.close()
        assert not errors,errors
        sys.exit(0)
    if '--edges' in sys.argv:
        # Fixed input durations let us align shots from different profiles.
        page.clock.install()
    if '--before-camera' in sys.argv:
        game = here / 'before-camera' / game.name
    elif '--previous' in sys.argv:
        game = here / 'before-canopy' / game.name
    legacy = game.parent != here.parents[1] / 'outputs'
    horizontal, vertical = (-.0045, .0038) if legacy else (.0026, -.0026 * .84)
    if '--winter' in sys.argv:
        winter = int(sys.argv[sys.argv.index('--winter')+1])
        page.add_init_script(f"localStorage.setItem('yanliu.taihu.snow.v1','{winter}')")
    page.goto(game.as_uri())
    page.wait_for_function("window.shanhe||document.getElementById('loading').textContent.includes('失败')",timeout=18000)
    assert page.evaluate("!!window.shanhe"),errors
    def shot(name):
        page.wait_for_timeout(760)
        print(name,page.evaluate("window.shanhe.state()"),flush=True)
        page.screenshot(path=here/(name+'.jpg'),quality=94)
    def gate(n):
        page.keyboard.press("f")
        page.wait_for_function("n=>window.shanhe.state().trips===n",arg=n,timeout=13000)
    def compare(scene):
        if '--quiet' not in sys.argv:
            shot(scene)
        page.keyboard.press('h')
        shot(scene+'-quiet')
        page.keyboard.press('h')
    def rotate(x,y,yaw,pitch,steps):
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+yaw/horizontal,y+pitch/vertical,steps=steps)
        page.mouse.up()
    def zoom(amount):
        if legacy:
            page.mouse.wheel(0,round(amount*100))
        else:
            # Reproduce the same dolly with two ordinary wheel events.
            for _ in range(2):
                page.mouse.wheel(0,round(amount/.018))
    if '--framing' in sys.argv:
        prefix='previous-' if legacy else ''
        shot(prefix+'taihu')
        if legacy:
            zoom(3.45-5.82)
        else:
            page.keyboard.press('v')
            page.keyboard.press('v')
        shot(prefix+'near')
        page.keyboard.press('r')
        gate(1)
        shot(prefix+'huangshan')
        browser.close()
        assert not errors,errors
        sys.exit(0)
    if '--edges' in sys.argv:
        label=sys.argv[sys.argv.index('--edges')+1]
        page.keyboard.press('h')
        from datetime import datetime, timezone
        time=page.evaluate('Date.now()')
        page.clock.pause_at(datetime.fromtimestamp(time/1000+.75,timezone.utc))
        def angle(name,yaw,pitch,distance):
            page.keyboard.press('r')
            if name=='crown':
                page.keyboard.press('Space')
                page.keyboard.down('e')
                for _ in range(13):
                    page.clock.fast_forward(50)
                page.keyboard.up('e')
            if name.startswith('branch'):
                for key,frames in [('s',22),('a',9)]:
                    page.keyboard.down(key)
                    for _ in range(frames):
                        page.clock.fast_forward(50)
                    page.keyboard.up(key)
            rotate(830,430,yaw-.153,pitch+.019,3)
            zoom(distance-5.82)
            for _ in range(6 if legacy else 14):
                page.clock.fast_forward(50)
            shot(label+'-'+name)
        if '--canopy' in sys.argv:
            angle('crown',-.56,-.54,5.82)
            angle('bough',-.42,.448,5.15)
        if '--canopy' not in sys.argv or '--paired' in sys.argv:
            angle('bank',.318,-.711,3.3)
            angle('branch',.019,.445,3.4)
        if '--angles' in sys.argv:
            angle('bank2',-.44,-.495,3.65)
            angle('bank3',-.188,-.528,4.52)
            angle('branch2',-.439,.363,3.3)
            angle('branch3',.207,.372,3.4)
        if '--paired' not in sys.argv:
            browser.close()
            assert not errors,errors
            sys.exit(0)
        page.clock.resume()
        page.keyboard.press('r')
        page.keyboard.press('h')
    if '--snow' in sys.argv:
        prefix='base' if '--base' in sys.argv else 'snow'
        page.keyboard.press('h')
        shot(prefix+'-scene')
        rotate(840,440,-.063,-.589,7)
        zoom(-2.05)
        shot(prefix+'-path')
        page.keyboard.press('r')
        rotate(840,440,-.0945,.2508,7)
        shot(prefix+'-tree')
        if '--paired' not in sys.argv:
            browser.close()
            assert not errors,errors
            sys.exit(0)
        page.keyboard.press('r')
        page.keyboard.press('h')
    compare('taihu')
    gate(1)
    compare('huangshan')
    if '--more' in sys.argv:
        for name in ('mountain','lake'):
            page.keyboard.press('Space')
            page.keyboard.down('e')
            page.wait_for_timeout(1750)
            page.keyboard.up('e')
            rotate(630,450,-.81,-.532,10)
            shot(name+'-fly')
            page.keyboard.press('r')
            if name=='mountain':gate(2)
        page.set_viewport_size({'width':390,'height':844})
        shot('phone-lake')
        gate(3)
        shot('phone-peak')
    print('Errors',errors,flush=True)
    assert not errors
    browser.close()
