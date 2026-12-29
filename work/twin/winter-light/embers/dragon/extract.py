"""Extract the native Zhaolin model's bind-space meshes. Never save the Blender file."""
import bpy
import numpy as np
import json
from pathlib import Path

base = Path(__file__).resolve().parent
obj = bpy.data.objects['Dragon']
assert obj['角色'] == '赤龙 · 照鳞'
mesh = obj.data
rig = obj.find_armature()
labels = obj['parts'].split(', ')
assert obj.matrix_world == rig.matrix_world
print('identity', bpy.data.filepath, obj['角色'], len(mesh.vertices), len(mesh.polygons))
print('attributes', [(a.name,a.data_type) for a in mesh.attributes][:24])
print('shape keys', [(b.name,round(b.value,2)) for b in mesh.shape_keys.key_blocks])
print('bones', len(rig.pose.bones), len(obj.vertex_groups))
print('keys', obj.keys())
bones = {b.name: [list(b.head_local),list(b.tail_local),b.parent.name if b.parent else ''] for b in rig.data.bones}
(base/'bones.json').write_text(json.dumps(bones,ensure_ascii=False))
print('bone sample', [(k,v) for k,v in bones.items() if k in ('spine.000','spine.018','spine.054','spine.100','foreL','head','jaw')])
def field(collection, key, dtype, width=1):
    a = np.empty(len(collection)*width,dtype=dtype)
    collection.foreach_get(key,a)
    return a.reshape(-1,width) if width>1 else a

xyz = field(mesh.vertices,'co','f',3)
normals = field(mesh.vertices,'normal','f',3)
parts = field(mesh.attributes['part'].data,'value','i')
strand = field(mesh.attributes['strand'].data,'value','f')
ribs = field(mesh.attributes['ribs'].data,'value','f')
faces = field(mesh.loop_triangles,'vertices','i',3)
slots = field(mesh.loop_triangles,'material_index','i')
print('triangles',len(faces),'extent',xyz.min(axis=0),xyz.max(axis=0))
for i,label in enumerate(labels):
    v = xyz[parts==i]
    if len(v):
        print('part',i,label,len(v),v.min(axis=0).round(2),v.max(axis=0).round(2))
palette = []
counts = np.bincount(slots)
for i,mat in enumerate(mesh.materials):
    palette.append([mat.name,list(mat.diffuse_color)[:3]])
    print('slot', i,mat.name,counts[i] if i<len(counts) else 0,np.asarray(mat.diffuse_color[:3]).round(3))
np.savez(base/'raw.npz',xyz=xyz,normals=normals,parts=parts,strand=strand,ribs=ribs,faces=faces,slots=slots)
(base/'palette.json').write_text(json.dumps(dict(palette=palette,labels=labels),ensure_ascii=False))

