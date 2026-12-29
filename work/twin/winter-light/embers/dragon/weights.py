"""Copy the original skin and native flight movement into animation clips."""
from pathlib import Path
import bpy
import numpy as np
import json
root=Path(__file__).resolve().parent
body=bpy.data.objects['Dragon']
assert body['角色']=='赤龙 · 照鳞'
mesh=body.data
rig=body.find_armature()
scene=bpy.context.scene
rig.hide_set(False)
names=[f'spine.{i:03}' for i in range(101)]+['head','jaw','foreL','foreR','hindL','hindR']
names.extend(b.name for b in rig.pose.bones if b.name not in names)
indices={name:i for i,name in enumerate(names)}
remap=[indices[g.name] for g in body.vertex_groups]
assert len(names)==245
ids=np.fromfile(root/'ids.bin','<u4')
joints=np.zeros((len(ids),3),dtype='u1')
weights=np.zeros((len(ids),3),dtype='<f4')
for i,idx in enumerate(ids.tolist()):
    fields=sorted(((g.weight,remap[g.group]) for g in mesh.vertices[idx].groups if g.weight>0),reverse=True)
    assert 0<len(fields)<=3
    for j,(weight,index) in enumerate(fields):
        weights[i,j]=weight
        joints[i,j]=index
weights/=weights.sum(1)[:,None]
print('weight counts',np.sum(weights>0,axis=0),'max small',weights[:,2].max())
print('mesh registered',len(np.unique(joints[weights>0])))
bones=[rig.pose.bones[name] for name in names]
bind=np.asarray([b.bone.head_local[:] for b in bones],dtype='f')
basis=[b.bone.matrix_local.to_quaternion().inverted() for b in bones]

def parent(name):
    prefix,role,*suffix=name.split('.')+['']
    if name=='head': return 0
    if name=='jaw' or prefix=='whisker': return indices['head']
    if prefix=='train':
        return indices[name]-1 if int(suffix[0])>1 else 100
    if role.startswith('toe'): return indices[prefix+'.hock']
    if role.startswith('digit'): return indices[prefix+'.wrist']
    if role=='wrist': return indices[prefix+'.radius']
    if role: return indices[prefix]
    return round(-bind[indices[name],0]/.47)
parents=np.array([parent(n) for n in names[101:]],dtype='u1')
assert np.all(parents<np.arange(101,len(names)))

# Blender's baked source actions remain accessible with all heavy scene meshes disabled.
for o in scene.objects:
    if o.type in {'MESH','CURVE','VOLUME','LIGHT'}:
        o.hide_viewport=True
frames=[1,32,60,84,102,115,127,149,162,177,192,208,225,241,259,270,289,307,322,342,389,432]
out=[]
for frame in frames:
    scene.frame_set(frame)
    pose=[]
    for b,inv in zip(bones,basis):
        loc,q,scale=b.matrix.decompose()
        pose.append((loc,q@inv,scale.x))
    row=[]
    for i,(loc,q,s) in enumerate(pose[101:]):
        origin,align,scale=pose[parents[i]]
        local=(align.inverted()@(loc-origin))/scale
        delta=align.inverted()@q
        if delta.w<0:
            delta.negate()
        row.append([*local,delta.x,delta.y,delta.z,delta.w,s/scale])
    out.append(row)
    show=['foreL.wrist','foreR.wrist','jaw','train.2.04','whisker.R.36']
    def xyz(name):
        n=indices[name]
        root=18 if name.startswith('fore') else (100 if name.startswith('train') else 101)
        pos,orient,scale=pose[root]
        return np.array((orient.inverted()@(pose[n][0]-pos))/scale).round(1).tolist()
    print('frame',frame,*[xyz(n) for n in show])
np.savez(root/'skin.npz',joints=joints,weights=weights,bind=bind,parents=parents,poses=np.asarray(out,dtype='f'),frames=np.asarray(frames))
(root/'names.json').write_text(json.dumps(names))

