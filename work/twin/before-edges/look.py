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
            suffix='.png' if scene in ('blossom','needles','powder') else '-portal.jpg'
            if scene=='dawn':suffix='.jpg'
            (here/(scene+suffix)).write_bytes(base64.b64decode(data))
        browser.close()
        assert not errors,errors
        sys.exit(0)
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
    if '--snow' in sys.argv:
        prefix='base' if '--base' in sys.argv else 'snow'
        page.keyboard.press('h')
        shot(prefix+'-scene')
        page.mouse.move(840,440)
        page.mouse.down()
        page.mouse.move(854,285,steps=7)
        page.mouse.up()
        page.mouse.wheel(0,-205)
        shot(prefix+'-path')
        page.keyboard.press('r')
        page.mouse.move(840,440)
        page.mouse.down()
        page.mouse.move(861,506,steps=7)
        page.mouse.up()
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
            page.mouse.move(630,450)
            page.mouse.down()
            page.mouse.move(810,310,steps=10)
            page.mouse.up()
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
