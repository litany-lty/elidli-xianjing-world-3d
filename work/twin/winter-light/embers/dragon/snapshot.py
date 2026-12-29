from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
base=Path(__file__).resolve().parent
shots={
    'side':([15,3.8,3],[0,.3,4.24],38,True),
    'head':([2,1.49,-4.62],[0,.8,-2.7],44,False),
    'ride':([3.55,1.62,-.73],[0,.47,-.59],51,True),
    'follow':([1.589,3.62,8.55],[0,.87,0],48,True),
    'reveal':([-9.42,4.41,5.92],[0,.87,0],48,True),
    'flight':([-7.2,3.1,-5],[0,.52,-.14],39,True),
    'summon':([4.4,3.4,-4.62],[0,.73,-.38],41,True)
}
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport={'width':960,'height':540},device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda e: errors.append(e.text[:1800]) if e.type=='error' else None)
    page.goto((base/'view.html').as_uri())
    for name in sys.argv[1:] or shots.keys():
        view=shots[name]
        phase={'flight':2,'follow':2,'summon':0}.get(name,1)
        print(name,page.evaluate("([view,phase])=>window.draw(view,phase)",[view,phase]))
        page.screenshot(path=base/f'{name}.png')
        if errors:
            break
    browser.close()
    if errors:
        raise RuntimeError(errors)

