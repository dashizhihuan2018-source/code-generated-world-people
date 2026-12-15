import {Vector3,Quaternion,Group} from 'three'
const V=()=>new Vector3()
const X=new Vector3(1,0,0),Y=new Vector3(0,1,0)
const turn=(b,axis,angle)=>{
 const parent=b.parent.getWorldQuaternion(new Quaternion()).invert()
 b.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis.clone().applyQuaternion(parent),angle))
}
export function walker(gltf){
 if(gltf.scene.userData.driverBaked)throw Error('Use AnimationMixer for baked assets')
 const model=gltf.scene,root=new Group(),clip=gltf.animations.find(a=>a.name==='Walk')
 const mesh=model.children.find(n=>n.isSkinnedMesh)
 const bones=Object.fromEntries(mesh.skeleton.bones.map(b=>[b.name.slice(6),b]))
 if(!clip||mesh.skeleton.bones.length!==80)throw Error('Expected Rocketbox skeleton and Walk')
 // Absolute sampling avoids accumulating IK corrections on repeated frames.
 const tracks=clip.tracks.map(track=>{
  const [name,property]=track.name.split('.')
  const node=model.getObjectByName(name),interp=track.createInterpolant()
  return t=>node[property].fromArray(interp.evaluate(t))
 })
 const attr=mesh.geometry.attributes.position
 const shoes=[[],[]]
 for(let i=0;i<attr.count;i++)if(attr.getY(i)<.16)shoes[+(attr.getX(i)>0)].push(i)
 mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true
 // Work in model coordinates, even when the parent is on a transformed surface.
 const update=()=>{
  model.updateWorldMatrix(true,true)
  mesh.bindMatrixInverse.copy(mesh.matrixWorld).invert()
 }
 // The source left foot passes the stance ankle near cycle 0, the right
 // near 0.5. Lift just the swing foot during toe clearance. Solve both
 // leg links and counter-rotate the ankle to retain its recorded pitch.
 const leg=['L','R'].map(s=>[bones[s+'_Thigh'],bones[s+'_Calf'],bones[s+'_Foot']])
 const legRest=leg.flat().map(b=>b.quaternion.clone())
 const animate=(c,offset=V())=>{
  const u=c-Math.floor(c)
  leg.flat().forEach((b,i)=>b.quaternion.copy(legRest[i]))
  tracks.forEach(sample=>sample(u*clip.duration));update()
  const basis=model.getWorldQuaternion(new Quaternion())
  bones.Pelvis.position.add(offset)
  update()
  leg.forEach(([hip,knee,foot],i)=>{
   const dt=Math.abs(u-i*.5-.012),d=Math.min(dt,1-dt)
   const pre=(u-(1-i)*.5+1)%1,extra=model.userData.source.startsWith('Male')?(i===1?.023:.014)*Math.exp(-(((pre-.301)/.057)**2)):0
   if(d>=.18&&extra<1e-6&&offset.lengthSq()===0)return
   const amount=extra+(d>=.18?0:1)*(model.userData.source.startsWith('Male')?.034:.016)*(.5+.5*Math.cos(Math.PI*d/.18))
   const a=hip.getWorldPosition(V()),b=knee.getWorldPosition(V()),e=foot.getWorldPosition(V())
   const orientation=foot.getWorldQuaternion(new Quaternion())
   const dir=Y.clone().applyQuaternion(model.getWorldQuaternion(new Quaternion()))
   const target=e.clone().sub(offset.clone().applyQuaternion(basis)).addScaledVector(dir,amount),axis=target.clone().sub(a).normalize()
   const g=target.distanceTo(a),l=b.distanceTo(a),r=b.distanceTo(e)
   const along=(l*l+g*g-r*r)/(2*g)
   const pole=b.clone().sub(a);pole.addScaledVector(axis,-pole.dot(axis)).normalize()
   const elbow=a.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-along*along)))
   function aim(bone,pivot,current,goal){
    const delta=new Quaternion().setFromUnitVectors(current.clone().sub(pivot).normalize(),goal.clone().sub(pivot).normalize())
    const parent=bone.parent.getWorldQuaternion(new Quaternion())
    bone.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent))
    bone.updateWorldMatrix(true,true)
   }
   aim(hip,a,b,elbow);aim(knee,elbow,foot.getWorldPosition(V()),target)
   foot.quaternion.copy(knee.getWorldQuaternion(new Quaternion()).invert().multiply(orientation))
  })
  update()
 }
 const v=V()
 const sample=()=>shoes.map(ids=>ids.map(i=>mesh.getVertexPosition(i,V())))
 // Integrate only the velocities of the same pieces of tread near contact.
 // Neither the changing ID of the lowest vertex nor a swinging heel moves the root.
 const N=240,table=[V()]
 animate(0)
 const pelvis=[]
 function getPelvis(){
  const feet=sample()
  const p=bones.Pelvis.position.clone()
  p.y-=Math.min(...feet.flat().map(v=>v.y))
  pelvis.push(p)
  return feet
 }
 let last=getPelvis()
 for(let k=1;k<=N;k++){
  animate(k/N)
  const next=getPelvis(),step=V()
  let sum=0
  next.forEach((foot,d)=>foot.forEach((b,i)=>{
   const a=last[d][i],dz=(a.z-b.z)*N
   // Reject a passing shoe even when its toe nearly brushes the floor.
   const w=dz<.34?0:Math.exp(-(a.y+b.y)/.0025)/foot.length
   step.addScaledVector(v.subVectors(a,b),w);sum+=w
  }))
  if(!sum)throw Error("No supporting foot");step.multiplyScalar(1/sum);step.y=0
  table.push(table[k-1].clone().add(step));last=next
 }
 const stride=table[N].z
 for(let k=0;k<=N;k++)table[k].x-=table[N].x*k/N
 const track=c=>{
  const n=Math.floor(c),f=(c-n)*N,i=Math.floor(f)
  const q=table[i].clone().lerp(table[i+1],f-i);q.z+=stride*n;return q
 }
 // Smooth the pelvis path over the support transfer. Both ankles retain
 // their target transforms, with a small bend reserve near leg extension.
 const pad=26
 const corrected=Array.from({length:N},(_,k)=>{
  const p=V()
  let weight=0
  for(let j=-pad;j<=pad;j++){
   const w=Math.exp(-.5*(j/10)**2)
   p.addScaledVector(pelvis[(k+j+N)%N].clone().add(track((k+j)/N)),w)
   weight+=w
  }
  p.multiplyScalar(1/weight).sub(pelvis[k]).sub(track(k/N))
  p.y-=.004
  return p
 })
 root.add(model)
 const arms=['L','R'].map(s=>bones[s+'_UpperArm'])
 const wrists=['L','R'].map(s=>bones[s+'_Hand'])
 const elbows=['L','R'].map(s=>bones[s+'_Forearm'])
 const adjusted=[...arms,...wrists,...elbows,bones.Neck,bones.Head]
 const initial=adjusted.map(b=>b.quaternion.clone())
 function pose(c,{look=0,nod=0,relax=0}={}){
  adjusted.forEach((b,i)=>b.quaternion.copy(initial[i]))
  const u=(c-Math.floor(c))*N,i=Math.floor(u)
  animate(c,corrected[i].clone().lerp(corrected[(i+1)%N],u-i))
  const axis=a=>a.clone().applyQuaternion(root.getWorldQuaternion(new Quaternion()))
  turn(bones.Neck,axis(Y),look*.36)
  turn(bones.Head,axis(Y),look*.64)
  turn(bones.Head,axis(X),nod)
  for(const b of arms)turn(b,axis(X),relax+.048)
  for(const b of elbows)turn(b,axis(X),-.106)
  for(const b of wrists)turn(b,axis(X),.19)
  update()
  const feet=shoes.map((ids,side)=>{
   let min=Infinity,vertex=-1
   const center=V()
   for(const i of ids){
    mesh.getVertexPosition(i,v)
    if(v.y<min){min=v.y;vertex=i}
    center.add(v)
   }
   const {x,z}=center.multiplyScalar(1/ids.length)
   return {side,x,z,vertex,lift:min}
  })
  model.position.y=-Math.min(...feet.map(f=>f.lift))
  for(const foot of feet)foot.lift+=model.position.y
  update()
  return feet
 }
 return {root,model,mesh,bones,shoes,pose,track,stride,period:clip.duration}
}
