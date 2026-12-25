"""Verify the play entry, chart, and exported data from an extracted copy."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import zipfile
from playwright.sync_api import sync_playwright

here=Path(__file__).resolve().parent
out=here.parents[1]/'outputs'
archive=out/'烟柳·太湖与黄山·试玩与实测.zip'
with TemporaryDirectory(dir=here) as path, zipfile.ZipFile(archive) as package, sync_playwright() as playwright:
    assert package.testzip() is None and len(package.namelist())==4
    for member in package.namelist():
        assert package.read(member)==(out/member).read_bytes()
    package.extractall(path)
    report=Path(path)/'烟柳·山河入梦/太湖与黄山·传送实测.html'
    chrome=playwright.chromium.launch(channel="chrome",headless=True)
    page=chrome.new_page(viewport={'width':1240,'height':830})
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('console',lambda msg:errors.append(msg.text[:300]) if msg.type=='error' else None)
    page.set_default_timeout(45000)
    page.goto(report.as_uri())
    assert page.locator('#trips tr').count()==40
    assert page.evaluate('[...document.images].every(image=>image.naturalWidth>1000)')
    assert page.locator('[data-pair=scene]').get_attribute('aria-pressed')=='true'
    assert page.evaluate("reference.src===gallery.sceneBefore && newView.src===gallery.scene")
    page.screenshot(path=here/'report-view.jpg',quality=90)
    for key in ('path','tree','art','peak','scene','branch','bankOther','branchOther','bank'):
        page.locator('[data-pair="'+key+'"]').click()
        page.wait_for_function("document.getElementById('newView').complete && document.getElementById('reference').complete")
        assert page.evaluate("[...document.querySelectorAll('#study img')].every(im=>im.naturalWidth>1600)")
        if key=='art':
            assert page.evaluate("reference.src===gallery.artBefore && newView.src===gallery.scene")
        if key.endswith('Other'):
            assert page.locator('#leftName').inner_text()=='玩家一'
            assert page.locator('#rightName').inner_text()=='玩家二'
            assert page.evaluate("reference.src!==newView.src")
    page.locator('#reveal').press('End')
    assert page.locator('#study').evaluate("e=>e.style.getPropertyValue('--divide')")=='100%'
    page.locator('#reveal').press('Home')
    assert page.locator('#study').evaluate("e=>e.style.getPropertyValue('--divide')")=='0%'
    page.locator('#cursor').press('Home')
    assert '初次载入' in page.locator('#detail').inner_text()
    page.locator('#cursor').press('ArrowRight')
    assert '黄山' in page.locator('#detail').inner_text()
    page.locator('#plot').scroll_into_view_if_needed()
    page.locator('#plot').click(position={'x':530,'y':132})
    page.locator('.chart').screenshot(path=here/'chart.jpg',quality=90)
    page.locator('summary').first.click()
    assert page.locator('details').first.locator('tbody tr').count()==4
    page.locator('summary').last.click()
    assert page.locator('#trips tr').last.is_visible()
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    with page.expect_download() as result:
        page.locator('#download').click()
    numbers=json.loads(result.value.path().read_bytes())
    for kind,file in [('roundtrip','final-20'),('movement','final-movement'),('endurance','final-30'),('previous20','before-light/final-20'),('previous30','before-light/final-30'),('pressure20','pressure-20'),('pressureMovement','pressure-movement'),('snowStudy','snow-study'),('mirrorStudy','mirror-study')]:
        assert numbers[kind]==json.loads((here/(file+'.json')).read_text())
    page.set_viewport_size({'width':1280,'height':720})
    page.locator('header a').click()
    page.wait_for_function('window.shanhe?.state().scene==="taihu"')
    for i in [1,2]:
        page.keyboard.press('f')
        page.wait_for_function('n=>shanhe.state().trips===n',arg=i)
    assert page.evaluate('shanhe.state().scene==="taihu"')
    assert not errors,errors
    print('Zip and four files verified, report 40 rows, keyboard/click chart, raw JSON, desktop and mobile widths, playable return trip OK.')
    chrome.close()
