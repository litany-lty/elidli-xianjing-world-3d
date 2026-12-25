"""Partition Zhaolin by source anatomy and material before simplifying."""
from pathlib import Path
import json
import numpy as np
from scipy.spatial import ConvexHull
base = Path(__file__).resolve().parent
with np.load(base/'raw.npz') as raw:
    p, m, tri, xyz, u = [raw[k] for k in ('parts','slots','faces','xyz','strand')]

# Original scale islands, antlers, eyebrows, chin, jaw and shanks survive
# distant views. Hair's solid inner blades take priority over loose filaments.
budgets = [
    21700,23500,930,2200,2810,3980,1080,2070,2470,16400,
    380,890,615,220,3970,510,810,1230,245,6180,
    4550,0,2300,1620,4850,2500,3540,2350,1680,3680,
    10040,4320,1260,450,2610,6150,6220,4930,4080
]
assert len(budgets)==len(json.loads((base/'palette.json').read_text())['palette'])
sections=[]
views=[]
verts=[]
sources=[]
locks=[]
for material, budget in enumerate(budgets):
    if not budget:
        continue
    ix = np.flatnonzero(m==material)
    parts = p[tri[ix,0]]
    for part in np.unique(parts):
        region=ix[parts==part]
        target = round(budget*len(region)/len(ix))
        if part==11: target=2970
        if part in (7,8,9,10) and material in (1,9,14): target=max(target,1320)
        if part==6: target=max(target,1100)
        if part==1 and material==9: target=max(target,6800)
        if part==3 and material==4: target=1400
        if part==5 and material==9: target=4210
        if part in (1,3,5) and material in (9,36,37,38): target=round(target*1.19)
        unique, local=np.unique(tri[region].ravel(),return_inverse=True)
        vertices=np.column_stack([xyz[unique],u[unique]])
        preserve=np.zeros(len(unique),'u1')
        if (part==3 and material in (9,14,29,30,37)) or (part==5 and material==38) or (part in (4,6) and material not in (24,25,31)):
            for angle in (0.,np.pi/4,np.pi/2,-np.pi/4):
                points=np.column_stack([xyz[unique,0]*np.sin(angle)+xyz[unique,1]*np.cos(angle), xyz[unique,2]])
                preserve[ConvexHull(points).vertices]=1
        locks.append(preserve)
        target = min(len(local)//3,max(80,target))
        sections.append([int(material),int(part),len(unique),len(local),target])
        sources.append(unique.astype('<u4'))
        verts.append(vertices)
        views.append(local.astype('<u4'))
np.vstack(verts).astype('<f4').tofile(base/'vertices.raw')
np.concatenate(sources).tofile(base/'sources.raw')
np.concatenate(locks).tofile(base/'locks.raw')
np.concatenate(views).tofile(base/'indices.raw')
(base/'sections.json').write_text(json.dumps(sections))
print('Target',sum(s[-1] for s in sections),'triangles',len(sections),'sections')

