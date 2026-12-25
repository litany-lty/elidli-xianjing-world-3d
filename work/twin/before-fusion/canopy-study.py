"""Compare player-camera turns and matched scenic views on the same lake map."""
import asyncio
import json
from playwright.async_api import async_playwright

import bench


async def view(page, yaw, pitch, flying, horizontal, vertical):
    await page.keyboard.press("r")
    if flying:
        await page.keyboard.press("Space")
    await page.mouse.move(900, 460)
    await page.mouse.down()
    await page.mouse.move(900 + (yaw - .153) / horizontal, 460 + (pitch + .019) / vertical, steps=4)
    await page.mouse.up()
    await page.wait_for_timeout(1800 if flying else 500)
    return bench.summarize(await page.evaluate("window.__twin.observe(4000)"))


async def pan(page, dx, dy):
    await page.mouse.move(720, 460)
    await page.mouse.down()
    await page.evaluate("window.orbit = window.__twin.observe(4000); void 0")
    start = asyncio.get_running_loop().time()
    while True:
        t = min(1., (asyncio.get_running_loop().time() - start) / 4)
        await page.mouse.move(720 + dx*t, 460 + dy*t)
        if t >= 1:
            break
    await page.mouse.up()
    return bench.summarize(await page.evaluate("window.orbit"))


async def measure(browser, entry):
    page = await browser.new_page(viewport=bench.VIEWPORT, device_scale_factor=1)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    await page.add_init_script("localStorage.setItem('yanliu.taihu.snow.v1','135618241')")
    await page.add_init_script(bench.METER)
    await page.goto(entry.as_uri())
    await page.wait_for_function("window.__twin?.ready")
    system = await page.evaluate(bench.GRAPHICS)
    assert system["drawingBuffer"] == [1920, 1080]
    await page.wait_for_timeout(1000)
    # Match world angles across builds, including the change in mouse direction.
    horizontal, vertical = (.0026, -.0026 * .84) if entry == bench.HTML else (-.0045, .0038)
    # Start in normal play and turn through the near cherry trunk.
    turn = await pan(page, 2.73/horizontal, 0)
    await page.keyboard.press("h")
    bough = await view(page, -.42, .448, False, horizontal, vertical)
    crown = await view(page, -.56, -.39, True, horizontal, vertical)
    assert crown["state"]["position"][1] > 3.7
    # Keep the moving water and camera in the same frame while turning.
    orbit = await pan(page, .882/horizontal, -.114/vertical)
    errors.extend(await page.evaluate("window.__twin.errors"))
    assert not errors, errors
    return dict(system=system, turn=turn, bough=bough, crown=crown, orbit=orbit)


async def main():
    results = []
    previous = bench.HERE / "before-camera" / bench.HTML.name
    async with async_playwright() as pw:
        for entry in (previous, bench.HTML, bench.HTML, previous):
            browser = await pw.chromium.launch(channel="chrome", headless=True,
                args=["--enable-gpu", "--renderer-process-limit=1"])
            try:
                record = await measure(browser, entry)
            finally:
                await browser.close()
            record["version"] = "previous" if entry == previous else "current"
            print(record["version"], {k:record[k]["stats"]["fps"] for k in ("turn","bough","crown","orbit")}, flush=True)
            results.append(record)
    assert all(r["system"] == results[0]["system"] for r in results)
    (bench.HERE / "canopy-study.json").write_text(json.dumps(results, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
