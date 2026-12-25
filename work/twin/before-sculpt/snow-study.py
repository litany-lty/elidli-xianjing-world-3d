"""Matched Taihu A/B with identically packed geometry, in isolated browsers."""
import asyncio
import json
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory

from playwright.async_api import async_playwright
import bench

HERE = Path(__file__).resolve().parent


async def control_page(temp):
    # Build only the runtime in a disposable sibling. Keep the delivered
    # entry point and the actual map positions, colours and normals intact.
    for module in [*HERE.glob('*.js'), HERE/'index.html']:
        copyfile(module, temp/module.name)
    source = (HERE/'build.mjs').read_text()
    assert "const out=path.resolve(here,'../../outputs')" in source
    (temp/'build.mjs').write_text(source.replace("const out=path.resolve(here,'../../outputs')", "const out=here"))
    shader = temp/'pigment.js'
    code = shader.read_text()
    start = code.index("  const path=name==='snowWalk'")
    end = code.index("  if(lake&&name==='stones')", start)
    code = code.replace("  if(dusted)finish+=remnants", "")
    code = code[:start]+"""  const path=false, frosted=false
  let finish=isSnow?`
    float powder=texture2D(heightField,groundPoint.xz*.74+groundPoint.y*.29).r;
    diffuseColor.rgb*=vec3(.91,.908,.98)*(.704+.43*powder);
    normal=roughen(normal,powder*.019);
  `:stone(name,lake)
"""+code[end:]
    shader.write_text(code)
    task=await asyncio.create_subprocess_exec('node', str(temp/'build.mjs'), '--game')
    assert await task.wait()==0
    relative=Path('烟柳·山河入梦/三维地图/太湖.js')
    prefix='document.currentScript.accept('
    source=(bench.HTML.parent/relative).read_text()
    pack=json.loads(source.removeprefix(prefix).removesuffix(')'))
    del pack['images']['powder'],pack['images']['crystals']
    target=temp/relative
    target.parent.mkdir(parents=True)
    target.write_text(prefix+json.dumps(pack,separators=(',',':'),ensure_ascii=False)+')')
    return temp/bench.HTML.name


async def main():
    trial=[]
    with TemporaryDirectory(dir=HERE.parent) as directory:
        original=bench.HTML
        control=await control_page(Path(directory))
        async with async_playwright() as p:
            for full in (False,True,True,False):
                bench.HTML=original if full else control
                variant='snow' if full else 'control'
                print('Starting',variant,flush=True)
                browser=await p.chromium.launch(channel="chrome",headless=True,
                        args=["--enable-gpu","--renderer-process-limit=1"])
                try:
                    record=await bench.run(browser,0,4,True,0,winter=135618241)
                finally:
                    await browser.close()
                assert record['snowSeed']=='135618241'
                assert len(record['assetRequests'])==1
                assert record['system']['drawingBuffer']==[1920,1080]
                trial.append({'variant':variant, 'run':record})
        bench.HTML=original
    states=[t['run']['idle']['taihu']['state'] for t in trial]
    assert len({s['geometries'] for s in states})==1
    assert states[1]['textures']==states[2]['textures']==states[0]['textures']+2==states[3]['textures']+2
    (HERE/'snow-study.json').write_text(json.dumps(trial,ensure_ascii=False,indent=2))
    print('Verified',[(s['textures'],s['geometries']) for s in states],flush=True)


if __name__=='__main__':
    asyncio.run(main())
