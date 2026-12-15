# Run in Blender background. Convert Blender world Z-up to metres, +Z forward, Y up.
import bpy as b,numpy as np,os,sys,json,pathlib as P
from mathutils import Matrix
C=Matrix.Rotation(-1.5707963267948966,4,'X')
def world(mat):
 a=C@mat;return np.array(Matrix.LocRotScale(a.translation,a.to_quaternion(),None))
for path in sys.argv[sys.argv.index('--')+1:]:
 f=P.Path(path);name=f.name.split('.')[0];dst=P.Path('bake',name+'.npz')
 if dst.exists():continue
 b.ops.wm.read_factory_settings(use_empty=True)
 s=b.context.scene;s.render.fps=30
 b.ops.import_scene.fbx(filepath=str(f.absolute()),use_image_search=False,ignore_leaf_bones=False)
 arm=next(o for o in s.objects if o.type=='ARMATURE')
 bones=list(arm.data.bones);names=[x.name for x in bones]
 parent=[names.index(x.parent.name) if x.parent else -1 for x in bones]
 rest=[world(arm.matrix_world@x.matrix_local) for x in bones]
 data=dict(names=names,parent=parent,rest=rest)
 if 'Adult' in name:
  m=next(o for o in s.objects if o.type=='MESH')
  mesh=m.data;mesh.calc_loop_triangles(); mats=[a.name for a in mesh.materials]
  pos=[list(C@m.matrix_world@v.co) for v in mesh.vertices]
  weights=np.zeros((len(pos),4));joints=np.zeros_like(weights,dtype=int)
  for i,v in enumerate(mesh.vertices):
   for j,g in enumerate(sorted(v.groups,key=lambda g:-g.weight)[:4]):
    joints[i,j]=names.index(m.vertex_groups[g.group].name);weights[i,j]=g.weight
  valid=np.where(weights.sum(axis=1)>0)[0];bad=np.where(weights.sum(axis=1)==0)[0]
  print(name,'unweighted, used',len(bad),len(set(bad)&set(l.vertex_index for l in mesh.loops)))
  for i in bad:
   other=valid[np.linalg.norm(np.array(pos)[valid]-pos[i],axis=1).argmin()]
   weights[i]=weights[other];joints[i]=joints[other]
  weights/=weights.sum(axis=1)[:,None]
  nmat=(C@m.matrix_world).to_3x3().inverted().transposed()
  norms=[list((nmat@n.vector).normalized()) for n in mesh.corner_normals]
  uv=np.array([list(v.uv) for v in mesh.uv_layers.active.data])
  loops=[l.vertex_index for l in mesh.loops]
  tri=[[*t.loops,t.material_index] for t in mesh.loop_triangles]
  print(name,mats,len(pos),len(tri),uv.min(0),uv.max(0),np.min(pos,0),np.max(pos,0),rest[0][:3,3])
  data.update(pos=pos,norms=norms,uv=uv,tri=tri,loops=loops,weights=weights,joints=joints,mats=mats)
 else:
  a,z=map(round,arm.animation_data.action.frame_range)
  poses=[]
  for i in range(a,z+1):
   s.frame_set(i);poses.append([world(arm.matrix_world@arm.pose.bones[n].matrix) for n in names])
  print(name,a,z,poses[0][0][:3,3],poses[-1][0][:3,3])
  data.update(poses=poses)
 np.savez(dst,**data)
