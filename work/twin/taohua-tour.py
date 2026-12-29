"""Measure the island walk and return flight through the release entry point."""
import json
from urllib.parse import unquote

from playwright.sync_api import sync_playwright
from bench import GRAPHICS, HERE, HTML, METER, VIEWPORT, machine, process_memory, summarize

with sync_playwright() as p:
    browser = p.chromium.launch(
        channel="chrome", headless=True, args=['--enable-gpu', '--renderer-process-limit=1'])
    page = browser.new_page(viewport=VIEWPORT, device_scale_factor=1)
    errors, requested = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:350]) if m.type == 'error' else None)
    page.on('request', lambda r: requested.append(unquote(r.url.rsplit('/',1)[-1]))
            if r.url.endswith('.js') else None)
    page.set_default_timeout(51000)
    page.add_init_script(METER)
    page.add_init_script("localStorage.setItem('yanliu.taihu.snow.v1','40513264')")
    page.goto((HTML.parent / '仙境游园·桃花岛.html').as_uri())
    page.wait_for_function("window.shanhe?.state().phase==='idle'")
    key = page.keyboard
    proc = browser.new_browser_cdp_session()
    tab = page.context.new_cdp_session(page)

    def state():
        return page.evaluate('shanhe.state()')

    def store(name, record):
        sample = summarize(record)
        js = tab.send('Runtime.getHeapUsage')
        rss = process_memory(proc.send("SystemInfo.getProcessInfo")['processInfo'])
        sample['memory'] = dict(jsHeapMiB=round(js['usedSize']/2**20, 2),
                                backingMiB=round(js['backingStorageSize']/2**20, 2), **rss)
        result[name] = sample
        print(name, sample['stats'], sample['memory']['rendererRssMiB'], flush=True)

    page.wait_for_timeout(1200)
    result = dict(machine=machine(), chrome=browser.version, graphics=page.evaluate(GRAPHICS),
                  quality=state()['quality'], seed=page.evaluate("localStorage.getItem('yanliu.taihu.snow.v1')"))
    assert result['graphics']['drawingBuffer'] == [1920,1080]
    assert result['quality'] == 'high' and 33 < state()['position'][0] < 34
    assert not page.locator('main.hide').count()
    page.evaluate("""()=>{
      window.stops=[]
      let name,previous=0
      requestAnimationFrame(function track(t){
        const tag=document.querySelector('#place').textContent
        if(t-previous>245 || name!==tag){
          const s=shanhe.state()
          stops.push([Math.round(t),tag,...s.position.map(v=>+v.toFixed(2)),s.calls,s.triangles])
          name=tag
          previous=t
        }
        requestAnimationFrame(track)
      })
    }""")
    store('ferry', page.evaluate("__twin.observe(3100)"))

    # The circuit crosses the same stones twice. Wait until after the cove
    # to accept the westbound crossing at x=37 as the finish.
    key.down('Shift')
    key.down('w')
    page.evaluate("()=>{window.tour=__twin.observe(30000,[0,-46,83])}")
    page.wait_for_function("shanhe.state().position[0]>90")
    page.wait_for_function("shanhe.state().position[2]>-13.9")
    page.wait_for_function("shanhe.state().position[0]<64 && shanhe.state().position[2]<-37")
    circuit = page.evaluate("tour")
    key.up('w')
    key.up('Shift')
    store("circuit", circuit)
    walk = page.evaluate("stops")
    print('route', list(dict.fromkeys(s[1] for s in walk)), flush=True)
    assert state()['position'][0] < 38 and min(s[3] for s in walk) > 0
    assert any('东海神珠' in s[1] for s in walk)

    page.locator('#settings').click()
    page.locator('#toIsland').click()
    page.wait_for_timeout(550)
    key.press('Space')
    key.down('e')
    key.down('Shift')
    key.down('w')
    page.evaluate('()=>{window.over=__twin.observe(2800,[0,83,33.27])}')
    page.wait_for_function("shanhe.state().position[1]>20.2")
    key.up('e')
    outbound = page.evaluate('over')
    key.up('w')
    key.down('s')
    inbound = page.evaluate('__twin.observe(1100,[0,-36,116.27])')
    key.up('s')
    key.up('Shift')
    assert outbound['state']['position'][0] > 116 and inbound['state']['position'][0] < 81
    store("sword", dict(state=inbound['state'], intervalsMs=outbound['intervalsMs']+inbound['intervalsMs']))
    result['outbound'] = outbound['state']
    page.wait_for_timeout(500)
    key.press('Space')
    page.wait_for_function("document.querySelector('#jump').textContent=='御剑' && shanhe.state().position[1]<12")
    page.wait_for_timeout(1100)
    result['landing'] = state()
    assert 6 < state()['position'][1] < 12
    store('ridge', page.evaluate("__twin.observe(3100)"))
    key.press('m')
    page.wait_for_timeout(520)
    assert page.locator('#ink').is_checked()
    store('ink', page.evaluate("__twin.observe(3100)"))
    result['log'] = page.evaluate('stops')
    result['assets'] = requested
    result['errors'] = errors + page.evaluate('__twin.errors')
    assert not result['errors'], result['errors']
    assert requested == ['太湖.js'], requested
    key.press('r')
    assert abs(state()['position'][0]+15.38) < .01
    (HERE / 'taohua-tour.json').write_text(json.dumps(result, ensure_ascii=False, indent=2))
    print("requests", requested, flush=True)
    browser.close()
