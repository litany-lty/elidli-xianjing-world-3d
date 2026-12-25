"""Fly the full release scene through the same controls as a player."""
import argparse
import json
import math
from urllib.parse import unquote

from playwright.sync_api import sync_playwright
from bench import GRAPHICS, HERE, HTML, METER, frame_stats, machine, process_memory

parser = argparse.ArgumentParser()
parser.add_argument('--rounds', type=int, default=1)
parser.add_argument('--width', type=int, default=1920)
parser.add_argument('--out', default='reach-flight.json')
parser.add_argument('--routes', nargs='+', default=['crosslake','reedflight','channel'])
options = parser.parse_args()
viewport = dict(width=options.width, height=round(options.width*9/16))

# Record the actual crossings and the draw load at missed vsyncs. The game
# updates the state before our callback. No pose or quality overrides.
sampler = """async ([axis, target, direction, seconds]) => {
    const next = () => new Promise(requestAnimationFrame)
    const origin = shanhe.state()
    const frames = [], route = [], stalls = []
    const start = await next()
    const wallStart=performance.now()
    let last=start, previous=start, peak=0, minY=100, maxY=0
    while(true){
        const now=await next()
        const state=shanhe.state()
        const [x,y,z]=state.position
        const frame=+(now-last).toFixed(2)
        frames.push(frame)
        if(state.quality!=='high'||state.phase!=='idle'||state.scene!=='taihu')throw Error('state changed')
        if(now-previous>245 || frame>25){
            const row=[Math.round(now-start),+x.toFixed(2),+y.toFixed(2),+z.toFixed(2),state.triangles,state.calls]
            route.push(row)
            if(frame>25)stalls.push([frame,...row])
            previous=now
        }
        peak=Math.max(peak,state.triangles)
        minY=Math.min(minY,y)
        maxY=Math.max(maxY,y)
        last=now
        if(direction*(state.position[axis]-target)>=0){
            const elapsed=performance.now()-wallStart
            return {origin,state,minY,maxY,peak,route,stalls,intervalsMs:frames,wallMs:elapsed}
        }
        if(now-start>seconds*1000)throw Error('Blocked at '+state.position)
    }
}"""


def metrics(frames):
    stats = frame_stats(frames)
    slow = sorted(frames, reverse=True)
    tail = slow[:math.ceil(len(frames)*.01)]
    stats['p99Ms'] = slow[math.floor(len(frames)*.01)]
    stats['onePercentLowFps'] = round(1000*len(tail)/sum(tail), 2)
    return stats


def fly(name, axis, target, key):
    forward = key == 'w'
    direction = (1 if target > state()['position'][axis] else -1)
    keys.down('Shift')
    if not forward:
        keys.down('c')
    keys.down(key)
    try:
        sample=page.evaluate(sampler, [axis,target,direction,29])
    finally:
        keys.up(key)
        if not forward:
            keys.up('c')
        keys.up('Shift')
    sample['stats']=metrics(sample['intervalsMs'])
    sample['name']=name
    sample['memory']=process_memory(system.send('SystemInfo.getProcessInfo')['processInfo'])
    sample['memory']['jsHeapMiB']=round(tab.send('Runtime.getHeapUsage')['usedSize']/2**20,2)
    log['runs'].append(sample)
    print(name, sample['stats'], 'peak', sample['peak'], sample['stalls'][:4], flush=True)
    page.wait_for_timeout(390)


with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True,
        args=['--enable-gpu','--renderer-process-limit=1'])
    page = browser.new_page(viewport=viewport,device_scale_factor=1)
    page.set_default_timeout(42000)
    system = browser.new_browser_cdp_session()
    tab = page.context.new_cdp_session(page)
    keys = page.keyboard
    log = dict(machine=machine(),chrome=browser.version,runs=[],errors=[])
    page.on('pageerror',lambda error:log['errors'].append(str(error)))
    page.on('console',lambda m:log['errors'].append(m.text[:400]) if m.type=='error' else None)
    requests = []
    page.on('request',lambda r:requests.append(unquote(r.url.rsplit('/',1)[-1])) if r.url.endswith('.js') else None)
    page.add_init_script(METER)
    page.add_init_script("if(location.protocol==='file:')localStorage.setItem('yanliu.taihu.snow.v1','40513264')")

    def state():
        return page.evaluate('shanhe.state()')

    routes={'crosslake':(2,-205,91,'全湖'), 'reedflight':(0,42,-44,'芦雪汀'),
            'channel':(2,-207,-151,'云门雪峡')}
    for start in options.routes:
        axis,end,home,name=routes[start]
        page.goto('about:blank')
        requests.clear()
        page.goto(HTML.as_uri()+'#'+start)
        page.wait_for_function("window.shanhe?.state().phase==='idle'")
        assert page.locator('main.hide').count() and page.locator('#jump').text_content()=='落地'
        keys.press('h')
        page.wait_for_timeout(950)
        assert not page.locator('main.hide').count()
        graphics=page.evaluate(GRAPHICS)
        assert graphics['drawingBuffer']==list(viewport.values()),graphics
        assert state()['quality']=='high'
        log.update(graphics=graphics,quality='high',seed=page.evaluate("localStorage.getItem('yanliu.taihu.snow.v1')"))
        for i in range(options.rounds):
            fly(name+'去程',axis,end,'w')
            fly(name+'返程',axis,home,'s')
        assert requests==['太湖.js'], requests
        log['errors']+=page.evaluate('__twin.errors')
        assert not log['errors'],log['errors']
    log['combined']=metrics([dt for s in log['runs'] for dt in s['intervalsMs']])
    print(log['graphics'],log['combined'])
    (HERE/options.out).write_text(json.dumps(log,ensure_ascii=False,indent=1))
    browser.close()
