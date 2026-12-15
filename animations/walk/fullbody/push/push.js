import * as T from 'three'
const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),Y=V(0,1,0)
const smooth=(a,b,f)=>T.MathUtils.smoothstep(f,a,b)
export function push(a,door,lib,f){
 const w=smooth(19,35,f)*(1-smooth(49,61,f))
 if(!w)return null
 const {R_UpperArm:upper,R_Forearm:lower,R_Hand:hand}=a.bones
 const bones=[upper,lower,hand],rest=bones.map(b=>b.quaternion.clone())
 const q=lib.getWorldQuaternion(Q()),target=door.handle(),theta=door.leaf.rotation.y
 const normal=V(0,0,1).applyAxisAngle(Y,theta)
 // Leave fingertip clearance during the wrist turn. Track the rotating
 // vertical bar with the palm, then relax the wrist as the door coasts.
 const depth=.05195+.0056*smooth(41,46.5,f)+.016*Math.exp(-(((f-32.65)/1.18)**2))
 const wrist=target.clone().addScaledVector(normal,depth).add(V(0,-.078,0))
 const goal=lib.localToWorld(wrist.clone())
 const shoulder=upper.getWorldPosition(V()),elbow=lower.getWorldPosition(V()),end=hand.getWorldPosition(V())
 const dir=goal.clone().sub(shoulder),l1=shoulder.distanceTo(elbow),l2=elbow.distanceTo(end)
 const reach=dir.length(),d=Math.min(reach,l1+l2-.003)
 dir.normalize()
 const mid=(l1*l1-l2*l2+d*d)/(2*d)
 const pole=V(.42,-1,.17).applyQuaternion(q)
 pole.addScaledVector(dir,-pole.dot(dir)).normalize()
 const bend=shoulder.clone().addScaledVector(dir,mid).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-mid*mid)))
 function aim(b,child,to){
  const center=b.getWorldPosition(V()),from=child.getWorldPosition(V()).sub(center).normalize()
  const delta=Q().setFromUnitVectors(from,to.clone().sub(center).normalize())
  b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(delta).multiply(b.getWorldQuaternion(Q())))
  b.updateWorldMatrix(true,true)
 }
 aim(upper,lower,bend)
 aim(lower,hand,shoulder.clone().addScaledVector(dir,d))
 const fingers=Y.clone(),palm=normal.clone().negate()
 const orientation=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(fingers,palm,fingers.clone().cross(palm)))
 hand.quaternion.copy(lower.getWorldQuaternion(Q()).invert().multiply(q).multiply(orientation))
 bones.forEach((b,j)=>b.quaternion.slerp(rest[j],1-w))
 hand.updateWorldMatrix(true,true)
 const contact=hand.localToWorld(V(.078,.033,0))
 const actual=lib.worldToLocal(contact),expected=target.clone().addScaledVector(normal,.0205)
 return {weight:w,reach,span:l1+l2,expected:expected.toArray(),palm:actual.toArray(),error:actual.distanceTo(expected)}
}
