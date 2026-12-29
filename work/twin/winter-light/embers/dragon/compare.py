"""Measure registered silhouettes and landmarks of the decoded head at bind pose."""
from pathlib import Path
import numpy as np
import json
from scipy.spatial import ConvexHull
root=Path(__file__).resolve().parent
with np.load(root/'raw.npz') as raw:
    native=raw['xyz']
    parts=raw['parts']
    faces=raw['faces']
    slot=raw['slots']
    mat=np.zeros(len(native),dtype=np.uint8)
    mat[faces[:,0]]=slot
    mat[faces[:,1]]=slot
    mat[faces[:,2]]=slot
model=np.fromfile(root/'roundtrip.bin','<f4').reshape(-1,3)
ids=np.fromfile(root/'ids.bin','<u4')
slots=np.fromfile(root/'slots.bin','u1')
assert np.max(np.abs(native[ids]-model))<.00049
active=np.unique(np.fromfile(root/'active.bin','<u4'))
views={}
for name,angle in [('front',0),('three_quarter',.7853981634),('profile',1.5707963268)]:
    axis=np.array([[np.sin(angle),0],[-np.cos(angle),0],[0,-1.]])
    def project(p,m,v):
        region=(p==3)
        masks={'nose':region&(m==28),'horn':region&(m==35),'facial armour':region&np.isin(m,[9,34,36]),'iris':region&(m==17)}
        lines={}
        markers={}
        for label,mask in masks.items():
            points=v[mask]@axis*100+[650,550]
            hull=ConvexHull(points).vertices
            lines[label]=points[np.r_[hull,hull[0]]].tolist()
            for side in (-1,1):
                samples=points[v[mask,1]*side>0]
                markers[f'{label}-{side}']=((samples.min(0)+samples.max(0))*.5).tolist()
        return dict(lines=lines,points=markers)
    reference=project(parts,mat,native)
    actual=project(parts[ids[active]],slots[active],model[active])
    width=np.ptp(np.vstack(list(reference['lines'].values()))[:,0])
    views[name]=dict(span_px=width,reference=reference,candidates={'runtime':actual})
(root/'views.json').write_text(json.dumps({'spacing_px':.15,'views':views}))

