"""Frame the lake through its normal controls and authored gallery entrances."""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
import json

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1] / 'outputs'
ENTRY = '烟柳·太湖与黄山.html'


def capture(folder, views, width=1440, height=810, previous=False, paired=False):
    out = HERE / folder
    out.mkdir(exist_ok=True, parents=True)
    source = HERE / 'before-jiangxue' if previous else ROOT
    with sync_playwright() as p, TemporaryDirectory(dir=HERE) as temp:
        browser = p.chromium.launch(channel='chrome', headless=True, args=['--enable-gpu'])
        page = browser.new_page(viewport=dict(width=width, height=height), device_scale_factor=1)
        errors = []
        page.on('console', lambda m: errors.append(m.text[:2200]) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script("if(location.protocol==='file:')localStorage.setItem('yanliu.taihu.snow.v1','40513264')")
        for name, view in views.items():
            entry = source / ENTRY
            if isinstance(view, list):
                # Evaluate a candidate for the gallery from a copy of the release.
                text = entry.read_text()
                anchor = '[-1.88,-.73,.028,-.086]' if previous else '[-1.88,-.73,.028,-.086,.05]'
                assert text.count(anchor) == 1
                text = text.replace(anchor, json.dumps(view))
                text = text.replace('<head>', '<head><base href="'+source.as_uri()+'/">')
                entry = Path(temp) / ENTRY
                entry.write_text(text)
                view = 'bridge'
            page.goto('about:blank')
            page.goto(entry.as_uri() + ('#'+view if view not in ('start', 'play') else ''))
            page.wait_for_function("window.shanhe||document.querySelector('#loading').textContent.includes('失败')", timeout=16000)
            assert page.evaluate("!!window.shanhe"), errors
            if view == 'start':
                page.keyboard.press('h')
            page.wait_for_timeout(1010)
            assert not errors, errors[:2]
            state = page.evaluate('shanhe.state()')
            assert state['quality'] == 'high', state
            page.screenshot(path=out/(name+'.jpg'), quality=96)
            if paired:
                assert state['width']==width and state['height']==height, state
                page.keyboard.press('m')
                page.wait_for_timeout(380)
                assert page.locator('#ink').is_checked() and not errors, errors
                page.screenshot(path=out/(name+'·水墨.jpg'), quality=96)
            print(name, state['triangles'], state['calls'], state['width'], flush=True)
        browser.close()


if __name__ == '__main__':
    capture(*json.loads(sys.argv[1]))
