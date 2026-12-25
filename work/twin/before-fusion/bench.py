"""Measure the scenery simulator in an isolated Chrome instance."""

import argparse
import asyncio
import json
import math
import platform
import statistics
import subprocess
import time
from pathlib import Path

from playwright.async_api import async_playwright


HERE = Path(__file__).resolve().parent
HTML = HERE.parents[1] / "outputs" / "烟柳·太湖与黄山.html"
PERIOD = 0.25
SETTLE = 0.5
VIEWPORT = {"width": 1920, "height": 1080}

# Use the page's clock, including any blocking work inside its keydown handler.
# Include the whole rAF interval straddling the travel keypress.
METER = """
(() => {
  const meter = window.__twin = {ready: null, errors: [], observe};
  const startup = [];
  let previous;
  requestAnimationFrame(function track(t) {
    if (!meter.ready) {
      if (previous !== undefined) startup.push(t - previous);
      const state = window.shanhe?.state();
      if (state?.phase === 'idle') {
        meter.ready = {atMs: performance.now(), intervalsMs: startup, state};
      }
    }
    previous = t;
    requestAnimationFrame(track);
  });
  window.addEventListener('keydown', event => {
    if (event.isTrusted && ['KeyF','KeyG'].includes(event.code) && !event.repeat) {
      meter.transfer = observe(0);
    }
  }, true);
  document.addEventListener('webglcontextlost', () => meter.errors.push('WebGL context lost'), true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) meter.errors.push('Page was hidden');
  });

  async function observe(idleMs, travelGoal) {
    const next = () => new Promise(requestAnimationFrame);
    const start = performance.now();
    const from = window.shanhe.state();
    if (from.phase !== 'idle') throw Error('Scene is busy');
    const intervalsMs = [];
    let last = idleMs ? await next() : previous;
    const first = last;
    let switchedMs = null;
    for (;;) {
      const t = await next();
      const elapsed = performance.now() - start;
      const state = window.shanhe.state();
      intervalsMs.push(t - last);
      last = t;
      if (idleMs) {
        if (state.scene !== from.scene || state.phase !== 'idle' || state.trips !== from.trips)
          throw Error('Scene changed during idle measurement');
        if (t - first >= idleMs) {
          if (!travelGoal) return {intervalsMs, state};
          const [axis, distance, initial] = travelGoal;
          const delta = state.position[axis] - initial;
          if (delta * Math.sign(distance) >= Math.abs(distance)) return {intervalsMs, state};
          if (t - first > idleMs + 9000) throw Error('Could not reach measurement distance');
        }
      } else {
        if (state.scene !== from.scene && switchedMs === null) switchedMs = elapsed;
        if (state.scene !== from.scene && state.phase === 'idle' && state.trips === from.trips + 1)
          return {from: from.scene, state, switchedMs, durationMs: elapsed, intervalsMs};
        if (elapsed > 30000) throw Error('Transfer timed out: ' + JSON.stringify(state));
      }
    }
  }
})();
"""

GRAPHICS = """
() => {
  const canvas = [...document.querySelectorAll('canvas')]
    .sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const gl = canvas.getContext('webgl2');
  if (!gl || gl.isContextLost()) throw Error('No live WebGL2 context');
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
    webgl: gl.getParameter(gl.VERSION),
    drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    viewport: [innerWidth, innerHeight], dpr: devicePixelRatio
  };
}
"""


def machine():
    model, ram, cpu = subprocess.check_output(
        ["sysctl", "-n", "hw.model", "hw.memsize", "machdep.cpu.brand_string"], text=True
    ).splitlines()
    return dict(model=model, chip=cpu, ramGiB=int(ram) / 2**30, macOS=platform.mac_ver()[0])


def process_memory(processes):
    # Restrict ps to the PIDs from this browser's CDP session. Spare renderers,
    # if any, are included in the renderer sum and visible in the PID history.
    pids = {p["id"]: p["type"].lower() for p in processes}
    selected = [pid for pid, kind in pids.items() if kind in ("renderer", "gpu", "gpu-process")]
    rss = {}
    if selected:
        rows = subprocess.check_output(
            ["ps", "-p", ",".join(map(str, selected)), "-o", "pid=,rss="], text=True
        )
        for row in rows.splitlines():
            pid, kib = map(int, row.split())
            rss[pid] = kib
    result = {}
    for group, names in (("renderer", ("renderer",)), ("gpu", ("gpu", "gpu-process"))):
        ids = [pid for pid in rss if pids[pid] in names]
        result[group + "Pids"] = ids
        result[group + "RssMiB"] = round(sum(rss[pid] for pid in ids) / 1024, 2) if ids else None
    return result


def distribution(values):
    data = sorted(values)
    return dict(min=round(data[0], 2), median=round(statistics.median(data), 2),
                p95=round(data[math.ceil(len(data) * 0.95) - 1], 2), max=round(data[-1], 2))


def frame_stats(intervals):
    if not intervals:
        return {"frames": 0}
    elapsed = sum(intervals)
    missed = sum(max(0, round(dt * 60 / 1000) - 1) for dt in intervals)
    return dict(frames=len(intervals), elapsedMs=round(elapsed, 2),
                fps=round(1000 * len(intervals) / elapsed, 2), frameMs=distribution(intervals),
                over25ms=sum(dt > 25 for dt in intervals), over50ms=sum(dt > 50 for dt in intervals),
                estimatedMissedAt60Hz=missed)


def summarize(segment):
    segment["stats"] = frame_stats(segment["intervalsMs"])
    segment["intervalsMs"] = [round(dt, 3) for dt in segment["intervalsMs"]]
    return segment


async def periodic(read, history):
    while True:
        start = time.monotonic()
        history.append(await read())
        await asyncio.sleep(max(0, start + PERIOD - time.monotonic()))


async def run(browser, rounds, seconds, move, cooldown, winter=None, west=False):
    # Each directed edge in the triangle once, ending at the original spawn.
    route = [('f', 'huangshan'), ('f', 'taihu')]
    if west:
        route = [('g', 'xihu'), ('g', 'huangshan'), ('g', 'xihu'), ('f', 'taihu')] + route
    pressure = subprocess.check_output(['memory_pressure','-Q'],text=True).strip().splitlines()[-1]
    page = await browser.new_page(viewport=VIEWPORT, device_scale_factor=1, reduced_motion="no-preference")
    errors = []
    asset_requests = []
    page.on("pageerror", lambda error: errors.append(str(error)[:500]))
    page.on("console", lambda message: errors.append(message.text[:500]) if message.type=="error" else None)
    page.on("request", lambda r: asset_requests.append(r.url.rsplit("/", 1)[1]) if r.url.endswith(".js") else None)
    if winter is not None:
        await page.add_init_script(f"localStorage.setItem('yanliu.taihu.snow.v1','{int(winter)}')")
    await page.add_init_script(METER)
    chrome = await browser.new_browser_cdp_session()
    tab = await page.context.new_cdp_session(page)
    system = dict(**machine(), chrome=browser.version, headless=True)
    rss_history, heap_history, trips, checkpoints = [], [], [], []
    idle = {}
    motion = {}
    epoch = time.monotonic()
    stage = "blank"

    def timestamp():
        return round((time.monotonic() - epoch) * 1000, 1)

    async def rss():
        processes = await chrome.send("SystemInfo.getProcessInfo")
        memory = process_memory(processes["processInfo"])
        return dict(rssAtMs=timestamp(), stage=stage, **memory)

    async def heap():
        usage = await tab.send("Runtime.getHeapUsage")
        return dict(heapAtMs=timestamp(), stage=stage, jsHeapMiB=round(usage["usedSize"] / 2**20, 2),
                    backingMiB=round(usage["backingStorageSize"] / 2**20, 2))

    async def snapshot():
        processes, js = await asyncio.gather(rss(), heap())
        return {**processes, **js}

    async def travel_sample(scene):
        nonlocal stage
        async def section(name, ms, keys):
            nonlocal stage
            stage = f"{name}-{scene}"
            for key in keys:
                await page.keyboard.down(key)
            goal = {'walk': [0, 1.3], 'climb': [1, 8.2], 'fly': [2, -16]}[name]
            if name == 'walk' and scene == 'xihu':
                goal = [2, -1.3]
            goal.append(idle[scene]['state']['position'][goal[0]])
            sample = await page.evaluate("""([ms,goal]) => window.__twin.observe(ms, goal)""", [ms,goal])
            for key in reversed(keys):
                await page.keyboard.up(key)
            sample["memory"] = await snapshot()
            return summarize(sample)

        # Use actual game inputs. Measure a lateral walk, take-off and an
        # elevated pass over the portal. Reset to the same usable spawn point.
        walk = await section("walk", 1800, ["w" if scene == "xihu" else "d"])
        await page.keyboard.press("r")
        await page.keyboard.press("Space")
        climb = await section("climb", 1700, ["e"])
        fly = await section("fly", 3400, ["w"])
        await page.keyboard.press("r")
        await asyncio.sleep(SETTLE)
        data = {"walk": walk, "climb": climb, "fly": fly}
        if math.dist(walk["state"]["position"], idle[scene]["state"]["position"]) < 1.3:
            raise RuntimeError(f"Walk blocked in {scene}")
        if climb["state"]["position"][2] - fly["state"]["position"][2] < 16:
            raise RuntimeError(f"Flight blocked in {scene}")
        motion[scene] = data
        print(scene, {key: value["stats"]["fps"] for key,value in data.items()},flush=True)

    async def settled(scene, count):
        nonlocal stage
        stage = f"settling-{count}"
        await asyncio.sleep(SETTLE)
        state = await page.evaluate("window.shanhe.state()")
        if (state["scene"], state["phase"], state["trips"]) != (scene, "idle", count):
            raise RuntimeError(f"Unexpected arrival: {state}")
        point = dict(state=state, **await snapshot())
        if not point["rendererPids"] or not point["gpuPids"]:
            raise RuntimeError(f"Missing process RSS: {point}")
        checkpoints.append(point)
        if count == 0 or count % 10 == 0 or count in (len(route), rounds * len(route)):
            print(f"Arrival {count}: renderer {point['rendererRssMiB']} MiB, "
                  f"GPU process {point['gpuRssMiB']} MiB, JS {point['jsHeapMiB']} MiB", flush=True)
        if scene not in idle:
            stage = f"idle-{scene}"
            view = await page.evaluate("ms => window.__twin.observe(ms)", seconds * 1000)
            idle[scene] = summarize(view)
            print(scene, idle[scene]["stats"], flush=True)
            if move:
                await travel_sample(scene)

    blank = await snapshot()
    async with asyncio.TaskGroup() as group:
        jobs = [group.create_task(periodic(rss, rss_history)), group.create_task(periodic(heap, heap_history))]
        stage = "loading"
        await page.goto(HTML.as_uri(), wait_until="commit", timeout=90000)
        await page.wait_for_function("window.__twin?.ready", timeout=90000)
        startup = summarize(await page.evaluate("window.__twin.ready"))
        startup["memory"] = await snapshot()
        system.update(await page.evaluate(GRAPHICS))
        print(system, flush=True)
        await settled("taihu", 0)
        for count, (key, destination) in enumerate(route * rounds, start=1):
            stage = f"transfer-{count}"
            await page.keyboard.press(key)
            trip = await asyncio.wait_for(page.evaluate("window.__twin.transfer"), timeout=35)
            if trip is None or trip["state"]["trips"] != count:
                raise RuntimeError(f"{key} did not trigger transfer {count}")
            trips.append(summarize(trip))
            await settled(destination, count)
        end = None
        if cooldown:
            stage = "after-loops"
            await asyncio.sleep(cooldown)
            end = dict(state=await page.evaluate("window.shanhe.state()"), **await snapshot())
        for job in jobs:
            job.cancel()

    errors.extend(await page.evaluate("window.__twin.errors"))
    if errors:
        raise RuntimeError(errors)
    summary = {}
    for target in [*idle, "all"] if trips else ():
        group_trips = [trip for trip in trips if target == "all" or trip["state"]["scene"] == target]
        summary[target] = dict(
            frameStats=frame_stats([dt for trip in group_trips for dt in trip["intervalsMs"]]),
            durationMs=distribution(trip["durationMs"] for trip in group_trips),
            switchedMs=distribution(trip["switchedMs"] for trip in group_trips),
        )
    pressure_end = subprocess.check_output(['memory_pressure','-Q'],text=True).strip().splitlines()[-1]
    memory = dict(systemAtStart=pressure,systemAtEnd=pressure_end,periodMs=1000 * PERIOD, settleMs=1000 * SETTLE, blank=blank, checkpoints=checkpoints,
                  rssHistory=rss_history, heapHistory=heap_history, peakMiB={}, cooldownSeconds=cooldown, final=end)
    for prefix, history, metrics in [
        ("rss", rss_history, ["rendererRssMiB", "gpuRssMiB"]),
        ("heap", heap_history, ["jsHeapMiB", "backingMiB"]),
    ]:
        times = [sample[prefix + "AtMs"] for sample in history]
        memory[prefix + "SpacingMs"] = distribution(b - a for a, b in zip(times, times[1:]))
        samples = history + [startup["memory"]] + checkpoints + ([end] if end else [])
        for metric in metrics:
            memory["peakMiB"][metric] = max(row[metric] for row in samples if row[metric] is not None)
    snow_seed=await page.evaluate("localStorage.getItem('yanliu.taihu.snow.v1')")
    return dict(system=system, rounds=rounds, snowSeed=snow_seed, assetRequests=asset_requests,
                idleSeconds=seconds, startup=startup, idle=idle, motion=motion,
                trips=trips, transfers=summary, memory=memory, errors=errors)


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rounds", type=int, default=20)
    parser.add_argument("--seconds", type=float, default=4)
    parser.add_argument("--motion", action="store_true")
    parser.add_argument("--west", action="store_true", help="Include West Lake in the circuit")
    parser.add_argument("--cooldown", type=float, default=0)
    parser.add_argument("--out", type=Path, default=HERE / "measurements.json")
    args = parser.parse_args()
    if args.rounds < 1 or not math.isfinite(args.seconds) or args.seconds <= 0:
        parser.error("Use at least one round and a positive idle duration.")
    if not HTML.is_file():
        parser.error(f"Missing page: {HTML}")
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(
            channel="chrome", headless=True, args=["--enable-gpu", "--renderer-process-limit=1"]
        )
        try:
            result = await run(browser, args.rounds, args.seconds, args.motion, args.cooldown, west=args.west)
        finally:
            await browser.close()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Transfers:", result["transfers"]["all"])
    print("Sampled peaks (MiB):", result["memory"]["peakMiB"])
    print(args.out)


if __name__ == "__main__":
    asyncio.run(main())
