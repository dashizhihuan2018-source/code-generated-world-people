import numpy as np, json,struct,sys,io,hashlib,pathlib as P
from scipy.spatial.transform import Rotation
from PIL import Image
target=P.Path(__file__).resolve().parent/'models'
target.mkdir(exist_ok=True)
def pack(name,clips):
 a=dict(np.load('bake/'+name+'.npz'))
 inv=np.linalg.inv(a['rest']);parents=a['parent'];n=len(parents)
 d=dict(asset=dict(version="2.0",generator="Rocketbox / Walk Study",copyright="Copyright (c) 2020 Microsoft"),scene=0,scenes=[dict(nodes=[0,n])],nodes=[],bufferViews=[],accessors=[],animations=[])
 mem=bytearray()
 def blob(b):
  i=len(d['bufferViews']);d['bufferViews'].append(dict(buffer=0,byteOffset=len(mem),byteLength=len(b)));mem.extend(b);mem.extend(b'\0'*(-len(b)%4));return i
 def attr(a,typ='f',bound=False):
  a=np.array(a,dtype=typ);v=a.reshape(len(a),-1)
  x=dict(bufferView=blob(v.tobytes()),componentType={'f':5126,'B':5121,'H':5123}[typ],count=len(v),type={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[v.shape[1]])
  if bound:x.update(min=v.min(0).tolist(),max=v.max(0).tolist())
  d['accessors'].append(x);return len(d['accessors'])-1
 rest=a['rest'].copy();rest[1:]=inv[parents[1:]]@rest[1:]
 quat=lambda x:Rotation.from_matrix(x[...,:3,:3]).as_quat()
 for i,r in enumerate(rest):
  node=dict(name=str(a['names'][i]).replace(' ','_'),translation=r[:3,3].tolist(),rotation=quat(r).tolist())
  children=np.where(parents==i)[0].tolist()
  if children:node['children']=children
  d['nodes'].append(node)
 d['skins']=[dict(joints=list(range(n)),skeleton=0,inverseBindMatrices=attr(inv.transpose(0,2,1)))]
 # Keep material boundaries and split normals, reuse duplicate FBX corners.
 ids=a['tri'][:,:3].ravel();mi=np.repeat(a['tri'][:,3],3);v=a['loops'][ids];uv=a['uv'][ids];norm=a['norms'][ids]
 _,keep,idx=np.unique(np.column_stack([v,mi,uv.round(6),norm.round(5)]),axis=0,return_index=True,return_inverse=True)
 v=v[keep];uv=uv[keep].clip(0,1);uv[:,1]=1-uv[:,1];norm=norm[keep];mi=mi[keep]
 # Degenerate FBX corner normals borrow the closest non-degenerate corner.
 good=np.where(np.linalg.norm(norm,axis=1)>.5)[0]
 for i in np.where(np.linalg.norm(norm,axis=1)<.5)[0]:
  j=good[np.linalg.norm(a['pos'][v[good]]-a['pos'][v[i]],axis=1).argmin()]
  norm[i]=norm[j]
 atlas=Image.new('RGBA',(1536,1024),(0,0,0,0))
 for i,mat in enumerate(a['mats']):
  k=mat.split('_')[-1];x,y,l={'head':(1024,0,512),'body':(0,0,1024),'opacity':(1024,512,512)}[k]
  im=Image.open('verified/'+mat+'_color.tga').convert("RGBA").resize((l,l),Image.Resampling.LANCZOS)
  atlas.paste(im,(x,y));uv[mi==i]=(uv[mi==i]*l+[x,y])/[1536,1024]
 b=io.BytesIO();atlas.save(b,'WEBP',quality=95,method=4);d['images']=[dict(bufferView=blob(b.getvalue()),mimeType='image/webp')];d['extensionsUsed']=d['extensionsRequired']=['EXT_texture_webp'];d['textures']=[dict(extensions={'EXT_texture_webp':dict(source=0)})]
 d['materials']=[dict(name=name,alphaMode='MASK',alphaCutoff=.42,doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.89))]
 attributes=dict(POSITION=attr(a['pos'][v],bound=True),NORMAL=attr(norm),TEXCOORD_0=attr(uv),JOINTS_0=attr(a['joints'][v],'B'),WEIGHTS_0=attr(a['weights'][v]))
 d['meshes']=[dict(primitives=[dict(attributes=attributes,material=0,indices=attr(idx.ravel(),'H'))])]
 d['nodes'].append(dict(name=name,mesh=0,skin=0))
 meta={}
 for title,src in clips.items():
  c=np.load('bake/'+src+'.npz')
  frames=c['poses'][:,[list(c['names']).index(x) for x in a['names']]]
  if title=='Idle':frames=np.concatenate([frames[:-1:2],frames[-1:]])
  count=len(frames);duration=(len(c['poses'])-1)/30
  move=frames[-1,0,:3,3]-frames[0,0,:3,3];stride=float(move[2]);frames[:,0,:3,3]-=np.linspace(0,1,count)[:,None]*move
  # Use animated rotations in the source skeleton and the target's bind offsets.
  local=frames.copy();local[:,1:]=np.linalg.inv(frames[:,parents[1:]])@frames[:,1:];local[:,1:,:3,3]=rest[1:,:3,3]
  # Relax the fingers on the original articulated hands. Angle increases
  # towards the little finger. Opposite local Z axes on left and right.
  for i,bone in enumerate(a['names']):
   if ' Finger' not in bone or 'Finger0' in bone:continue
   digit=bone.split('Finger')[1]
   bend=(1 if ' L ' in bone else -1)*(.075+.038*int(digit[0]))*(1.4 if len(digit)==2 else .8)
   local[:,i,:3,:3]=local[:,i,:3,:3]@Rotation.from_rotvec([0,0,bend]).as_matrix()
  # Blend the small measured end-pose mismatch over the last six samples.
  for i in range(n):
   residual=Rotation.from_matrix(local[-1,i,:3,:3].T@local[0,i,:3,:3]).as_rotvec()
   w=np.linspace(0,1,7);w=w*w*(3-2*w)
   local[-7:,i,:3,:3]=local[-7:,i,:3,:3]@Rotation.from_rotvec(w[:,None]*residual).as_matrix()
  local[-1]=local[0]
  skin=local.copy()
  for i,p in enumerate(parents):
   if p>=0:skin[:,i]=skin[:,p]@local[:,i]
  feet=np.unique(v[a['pos'][v,1]<.36]);sole=np.zeros((count,len(feet),3))
  for k in range(4):
   transforms=(skin@inv)[:,a['joints'][feet,k]]
   sole+=((transforms[:,:,:3,:3]@a['pos'][feet,:,None])[...,0]+transforms[:,:,:3,3])*a['weights'][feet,k,None]
  floor=sole[:,:,1].min(1);local[:,0,1,3]-=floor
  meta[title]=dict(source=src,duration=duration,stride=stride,frameCount=count,originalFloor=[float(floor.min()),float(floor.max())])
  anim=dict(name=title,channels=[],samplers=[]);times=attr(np.linspace(0,duration,count),bound=True)
  def track(i,path,arr):
   anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=i,path=path)))
   anim['samplers'].append(dict(input=times,output=attr(arr)))
  track(0,'translation',local[:,0,:3,3])
  for i in range(n):
   qs=quat(local[:,i]);qs[np.sum(qs*qs[0],axis=1)<0]*=-1
   if np.abs(local[:,i,:3,:3]-rest[i,:3,:3]).max()>1e-5:track(i,'rotation',qs)
  d['animations'].append(anim)
 d['scenes'][0]['extras']=dict(stride=meta['Walk']['stride'],source=name)
 d['buffers']=[dict(byteLength=len(mem))]
 js=json.dumps(d,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
 out=struct.pack('<4s4I',b'glTF',2,28+len(js)+len(mem),len(js),0x4e4f534a)+js+struct.pack('<2I',len(mem),0x004e4942)+mem
 (target/(name+'.glb')).write_bytes(out)
 meta.update(triangles=len(a['tri']),vertices=len(v),bones=n,bytes=len(out),sha256=hashlib.sha256(out).hexdigest())
 print(name,meta)
for name,clip in [('Female_Adult_07','f_walk_neutral_01'),('Male_Adult_06','m_walk_neutral')]:
 pack(name,dict(Walk=clip))
