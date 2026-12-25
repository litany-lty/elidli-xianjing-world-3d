"""Replay the shore and tower routes in one game session, in both quality orders."""

import asyncio
import json
from contextlib import suppress
from urllib.parse import unquote

from playwright.async_api import async_playwright

from bench import GRAPHICS, HERE, HTML, METER, VIEWPORT, machine, periodic, process_memory, summarize

WINTER = '135618241'
ROUTE = [('walk', 24400, -128), ('flight', 8200, -145)]


async def measure(page, level):
    await page.keyboard.press("r")
    await page.click('#settings')
    await page.click('#quality label:has(input[value=' + level + '])')
    await page.click('#settings')
    await page.wait_for_timeout(1800)
    state = await page.evaluate("shanhe.state()")
    assert state['quality'] == level and state['phase'] == 'idle'
    assert abs(state['position'][2] - 29.8) < .01
    result = {'quality': level, 'seed': WINTER, 'start': state}
    for name, ms, distance in ROUTE:
        if name == 'flight':
            await page.keyboard.press('r')
            await page.wait_for_timeout(650)
            await page.evaluate('window.__takeoff = window.__twin.observe(2300); void 0')
            await page.keyboard.press('Space')
            await page.keyboard.down('e')
            await page.wait_for_function('shanhe.state().position[1] > 13.6')
            await page.keyboard.up('e')
            result['takeoff'] = summarize(await page.evaluate('window.__takeoff'))
            await page.wait_for_timeout(400)
        await page.keyboard.down('Shift')
        await page.keyboard.down('w')
        recording = await page.evaluate(
            '([ms, goal]) => window.__twin.observe(ms, [2, goal, 29.8])', [ms, distance])
        await page.keyboard.up('w')
        await page.keyboard.up('Shift')
        assert recording['state']['quality'] == level
        assert recording['state']['position'][2] <= 29.8 + distance
        result[name] = summarize(recording)
        print(level, name, result[name]['stats'], flush=True)
        await page.wait_for_timeout(510)

    await page.evaluate('window.__descent = window.__twin.observe(1500); void 0')
    await page.keyboard.press('Space')
    result['descent'] = summarize(await page.evaluate('window.__descent'))
    land = result['descent']['state']
    assert land['scene'] == 'taihu' and land['trips'] == 0 and abs(land['position'][1] - 4.89) < .1, land
    result['landing'] = land
    return result


async def run(browser):
    page = await browser.new_page(viewport=VIEWPORT, device_scale_factor=1)
    errors, loads = [], []
    page.on("pageerror", lambda err: errors.append(str(err)[:420]))
    page.on("console", lambda msg: errors.append(msg.text[:250]) if msg.type == "error" else None)
    page.on("request", lambda req: loads.append(unquote(req.url.split("/")[-1])) if req.url.startswith("file:") else None)
    await page.add_init_script(f"localStorage.setItem('yanliu.taihu.snow.v1', '{WINTER}')")
    await page.add_init_script(METER.replace('idleMs + 9000', 'idleMs + 80000'))
    chrome = await browser.new_browser_cdp_session()
    tab = await page.context.new_cdp_session(page)
    await page.goto(HTML.as_uri(), timeout=90000)
    await page.wait_for_function("window.shanhe?.state().phase==='idle'", timeout=90000)
    assert await page.evaluate("shanhe.state().quality === 'high'")
    system = dict(**machine(), chrome=browser.version)
    loop = asyncio.get_running_loop()

    async def memory():
        proc = await chrome.send("SystemInfo.getProcessInfo")
        js = await tab.send("Runtime.getHeapUsage")
        return dict(atMs=round(1000 * (loop.time() - epoch)), heapMiB=round(js['usedSize'] / 2**20, 2),
                    **process_memory(proc["processInfo"]))

    levels = ['high', 'medium', 'low']
    for i, level in enumerate(levels + levels[::-1]):
        suffix = '-repeat' if i >= len(levels) else ''
        print('run', i + 1, level, flush=True)
        epoch = loop.time()
        samples = []
        watcher = asyncio.create_task(periodic(memory, samples))
        try:
            result = await measure(page, level)
        finally:
            watcher.cancel()
            with suppress(asyncio.CancelledError):
                await watcher
        assert [m for m in loads if m.endswith(".js")] == ["太湖.js"]
        errors.extend(await page.evaluate("__twin.errors"))
        assert not errors, errors
        result.update(system={**system, 'graphics': await page.evaluate(GRAPHICS)}, order=i + 1,
                      errors=errors, requests=loads, memory=samples)
        result['peakMiB'] = {k: max(s[k] for s in samples) for k in ('gpuRssMiB', 'rendererRssMiB', 'heapMiB')}
        path = HERE / f'quality-{level}{suffix}.json'
        path.write_text(json.dumps(result, ensure_ascii=False, indent=2))
        if i == 0:
            await page.keyboard.down('c')
            await page.keyboard.press('h')
            await page.wait_for_timeout(1100)
            await page.screenshot(path=HERE / 'high-lookback.jpg', quality=96)
            await page.keyboard.up('c')
            await page.keyboard.press('h')
    await page.close()


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True, args=["--enable-gpu"])
        try:
            await run(browser)
        finally:
            await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
