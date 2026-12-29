"""Pack a small self-contained web asset for the garden build."""
import base64
import gzip
import json
import numpy as np
from pathlib import Path
from scipy.spatial import cKDTree

root=Path(__file__).resolve().parent
with np.load(root/'raw.npz') as raw:
    ids=np.fromfile(root/'ids.bin','<u4')
    xyz, normals, part, strand = [raw[k][ids] for k in ('xyz','normals','parts','strand')]
skin=np.load(root/'skin.npz')
material=np.fromfile(root/'slots.bin','u1')
triangles=np.fromfile(root/'faces.bin','<u4').reshape(-1,3)
palette=json.loads((root/'palette.json').read_text())['palette']

def cavity():
    # Nearness on the shadowed side of scales, overlapping tresses and face folds.
    tree=cKDTree(xyz)
    shade=np.ones(len(xyz),dtype='f')
    for start in range(0,len(xyz),8192):
        region=slice(start,start+8192)
        distances, near = tree.query(xyz[region],k=22,workers=1)
        direction=xyz[near]-xyz[region,None,:]
        dot=np.sum(direction*normals[region,None,:],axis=-1)/np.maximum(distances,.0003)
        occlusion=np.clip(dot-.045,0.,1.)*np.exp(-distances*4)
        shade[region]=np.clip(1.02-.38*occlusion.max(1)-.61*occlusion.mean(1),.33,1.)
    return np.round(shade*127)*2

uv=np.zeros((len(xyz),18),'u1')
units=np.array([1024,4096,4096])
center=np.array([55,8,8])
q=np.rint((xyz+center)*units)
assert np.all((q>=0)&(q<65536))
uv[:,:6]=q.astype('<u2').view('u1').reshape(-1,6)
uv[:,6:9]=np.rint(normals*127).astype('i1').view('u1')
uv[:,9]=material
uv[:,10]=part
uv[:,11]=np.rint(255*np.clip(strand,0,1))
uv[:,12]=cavity()
uv[:,13:16]=skin['joints']
weights=skin['weights']
uv[:,16:18]=np.rint(weights[:,1:]*255)
assert (uv[:,16:].sum(axis=1)<=255).all()

points=q/units-center
v=points[triangles]
norm=np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])
flat=np.linalg.norm(norm,axis=1)<1e-9
triangles=triangles[~flat]
delta=np.diff(triangles.ravel().astype('i8'),prepend=0)
assert np.max(abs(delta))<32768
# Gather rows as [bone,8] in native Blender coordinates. Frames 208 and
# 225 extend the claws, and 84 and 115 tuck them into the airstream.
which=[208,225,84,115,60,32]
poses=skin['poses'][[list(skin['frames']).index(f) for f in which]]
extra=skin['parents']
header=np.asarray([len(xyz),delta.size],'<u4')
body=b''.join((header.tobytes(),skin['bind'].astype('<f4').tobytes(),poses.astype('<f4').tobytes(),extra.tobytes(),
    delta.astype('<i2').tobytes(),uv.T.tobytes()))
encoded=base64.b64encode(gzip.compress(body,compresslevel=6,mtime=0)).decode('ascii')
colors=[[round(n,5) for n in value] for name,value in palette]
asset=("// 赤龙 · 照鳞 r4 | Native bind mesh, material slots, skin and joint-local flight samples.\n"
    +"export const pigments = "+json.dumps(colors,ensure_ascii=False)+"\n"
    +"export const scales = '"+encoded+"'\n")
path=root.parents[2]/'ember-scales.js'
assert path.parent.name=='twin'
(root/'asset.tmp').write_text(asset)
(root/'asset.tmp').replace(path)
print(path,len(asset),'bytes',len(xyz),'vertices',len(triangles),'triangles',int(flat.sum()),'flat faces removed')
print('position quantization',np.max(np.abs(xyz-points),axis=0),'max weight error',np.max(np.abs(uv[:,16:].astype('f')/255-weights[:,1:])))
print('AO',np.percentile(uv[:,12],[1,10,50,90,99]))

