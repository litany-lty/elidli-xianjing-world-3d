"""Exercise the delivered file through keyboard, touch, scene entry and failure paths."""
import json
from playwright.sync_api import sync_playwright
from bench import HTML


def track_snow(page):
    # Compare the actual position buffers sent to WebGL. Falling flakes,
    # blossom and water move between frames, so image hashes would differ.
    source = (HTML.parent / '烟柳·山河入梦/三维地图/太湖.js').read_text()
    parts = json.loads(source.removeprefix('document.currentScript.accept(').removesuffix(')'))['surfaces']
    lengths = {p['count'] * 3: p['name'] for p in parts if not p.get('inlet') and p['name'] in ('drift','stones','trunk')}
    # The bridge steps and outcrops use a second static snow field.
    ledges = next(p for p in parts if p.get('inlet') and p['name']=='drift')
    lengths[ledges['count']*3] = 'ledges'
    assert len(lengths) == 4
    page.add_init_script("""(() => {
        const lengths = """ + json.dumps(lengths) + """
        const proto = WebGL2RenderingContext.prototype
        const upload = proto.bufferData
        window.uploads = {drift:[], ledges:[], stones:[], trunk:[]}
        proto.bufferData = function(target, data, ...rest) {
            if (target === this.ARRAY_BUFFER && data instanceof Uint16Array && lengths[data.length]) {
                let hash = 2166136261
                for (let i=0; i<data.length; i++) hash = Math.imul(hash ^ data[i], 16777619)
                uploads[lengths[data.length]].push(hash)
            }
            return upload.call(this, target, data, ...rest)
        }
    })()""")


def snow_state(minimum=1):
    uploads = page.evaluate("window.uploads")
    assert all(len(series) >= minimum and len(set(series)) == 1 for series in uploads.values()), uploads
    return {key: series[-1] for key, series in uploads.items()}


def state():
    return page.evaluate('shanhe.state()')


def check_scene(name,trips):
    page.wait_for_function("""([name,n])=>{
        const s=window.shanhe?.state()
        return s?.scene===name && s.phase==='idle' && s.trips===n
    }""",arg=[name,trips])
    assert page.evaluate("!document.querySelector('script[src]')")
    print(name,trips,state(),flush=True)


def press(key):
    page.keyboard.press(key)


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=['--enable-gpu'])
    page=browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=1)
    page.set_default_timeout(30000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:330]) if m.type=='error' and '无法读取地图资源' not in m.text else None)
    track_snow(page)
    page.goto(HTML.as_uri())
    check_scene('taihu',0)
    first = snow_state()
    page.reload()
    check_scene('taihu',0)
    assert snow_state()==first
    page.wait_for_timeout(750)
    start=state()
    assert page.evaluate("performance.getEntriesByType('resource').filter(r=>decodeURI(r.name).endsWith('/黄山.js')).length===0")
    page.evaluate("""()=>{
      const original=document.head.append
      document.head.append=function(script){
        document.head.append=original
        script.onerror()
      }
    }""")
    press('f')
    page.wait_for_function("document.getElementById('message').textContent.includes('未能')")
    check_scene('taihu',0)
    press('f')
    page.wait_for_function("window.shanhe.state().phase==='entering'")
    press('Escape')
    check_scene('taihu',0)
    page.wait_for_timeout(460)
    assert state()['geometries']==start['geometries']
    page.locator('#go').click()
    press('f')
    press('f')
    check_scene('huangshan',1)
    press('p')
    page.wait_for_function("document.getElementById('meter').textContent.includes('FPS')")
    press('p')
    press('h')
    assert page.locator('main').evaluate("el=>el.classList.contains('hide')")
    page.mouse.click(433,346)
    assert not page.locator('main').evaluate("el=>el.classList.contains('hide')")
    page.keyboard.down('w')
    page.wait_for_function("shanhe.state().position[2]<10.12")
    page.keyboard.up('w')
    page.wait_for_function("shanhe.state().prepared")
    page.keyboard.down('s')
    page.wait_for_function("!shanhe.state().prepared")
    page.keyboard.up('s')
    check_scene('huangshan',1)
    press('r')
    press('Space')
    page.wait_for_function('shanhe.state().position[1]>9.4')
    page.keyboard.down('w')
    page.wait_for_function("shanhe.state().phase!=='idle'")
    page.keyboard.up('w')
    check_scene('taihu',2)
    assert snow_state(2)==first
    press('Space')
    page.keyboard.down('e')
    page.wait_for_function('shanhe.state().position[1]>10')
    page.keyboard.up('e')
    press('r')
    assert abs(state()['position'][0]+15.38)<.01
    # Align the heading with the centre of the lowered arch, skim across
    # the water and trigger the Taihu side by proximity.
    page.mouse.move(640,360)
    page.mouse.down()
    page.mouse.move(765,360,steps=4)
    page.mouse.up()
    press('Space')
    page.keyboard.down('q')
    page.wait_for_function("shanhe.state().position[1]<1.33")
    page.keyboard.down('w')
    page.wait_for_function("shanhe.state().position[2]<10.6")
    page.wait_for_function("shanhe.state().position[1]<.72")
    page.keyboard.up('q')
    page.wait_for_function("shanhe.state().phase!=='idle'")
    page.keyboard.up('w')
    check_scene('huangshan',3)
    page.close()
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    page.set_default_timeout(30000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    track_snow(page)
    page.goto(HTML.as_uri())
    check_scene('taihu',0)
    second = snow_state()
    assert all(first[key]!=second[key] for key in ('drift','ledges'))
    assert all(first[key]==second[key] for key in ('stones','trunk'))
    page.locator('#go').tap()
    check_scene('huangshan',1)
    page.locator('#go').tap()
    check_scene('taihu',2)
    assert snow_state(2)==second
    page.add_init_script("""Object.defineProperty(window,'localStorage',{
        get(){ throw new DOMException('Disabled in this test','SecurityError') }
    })""")
    page.reload()
    check_scene('taihu',0)
    temporary = snow_state()
    for n, scene in enumerate(['huangshan','taihu'],1):
        press('f')
        check_scene(scene,n)
    assert snow_state(2)==temporary
    print('Verified winter after reload, across two profiles, and through portals without storage.',first,second)
    assert not errors,errors
    print("Cancel, retry, old-scene recovery, rapid presses, prefetch discard, physical portal, flight, quiet mode and mobile touch passed.")
    browser.close()
