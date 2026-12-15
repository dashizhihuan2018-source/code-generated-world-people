import * as T from 'three'
const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),Y=V(0,1,0)
const smooth=(a,b,f)=>T.MathUtils.smoothstep(f,a,b)
export function pull(a,door,lib,f){
 const blend=smooth(7,20,f)*(1-smooth(36,46,f))
 if(!blend)return null
 const {L_UpperArm:upper,L_Forearm:lower,L_Hand:hand}=a.bones
 const bones=[upper,lower,hand],rest=bones.map(b=>b.quaternion.clone())
 const q=lib.getWorldQuaternion(Q()),target=door.handle()
 const beta=1.30-.12*smooth(21,36,f)
 const fingers=V(-Math.sin(beta),0,-Math.cos(beta)),palm=V(Math.cos(beta),0,-Math.sin(beta))
 const wrist=target.clone().add(V(.52*smooth(33,41,f),-.44*smooth(33,42,f),.125*smooth(33,37,f)-.67*smooth(37,44,f))).addScaledVector(fingers,-.095).addScaledVector(palm,-.08945+.0019*smooth(27,33,f))
 const goal=lib.localToWorld(wrist.clone())
 const shoulder=upper.getWorldPosition(V()),elbow=lower.getWorldPosition(V()),end=hand.getWorldPosition(V())
 const dir=goal.clone().sub(shoulder),l1=shoulder.distanceTo(elbow),l2=elbow.distanceTo(end)
 const reach=dir.length(),d=Math.min(reach,l1+l2-.003)
 dir.normalize()
 const mid=(l1*l1-l2*l2+d*d)/(2*d)
 const pole=V(-.45+1.05*smooth(33,39,f),-1,.46).applyQuaternion(q)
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

 const orientation=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(fingers,palm,fingers.clone().cross(palm)))
 const drop=smooth(34.5,41,f)
 orientation.slerp(Q().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,-1,0),V(1,0,0),V(0,0,1))),drop)
 hand.quaternion.copy(lower.getWorldQuaternion(Q()).invert().multiply(q).multiply(orientation))
 bones.forEach((b,j)=>b.quaternion.slerp(rest[j],1-blend))
 hand.updateWorldMatrix(true,true)
 for(const n of [1,2,3,4])for(const [j,add] of [["",.23],["1",.52],["2",.32]])a.bones["L_Finger"+n+j].rotateZ(add*smooth(17,20,f)*(1-smooth(33,36,f)))
 hand.updateWorldMatrix(true,true)
 const contact=hand.localToWorld(V(.095,.08945-.0019*smooth(27,33,f),0))
 const actual=lib.worldToLocal(contact),expected=target.clone()
 return {weight:smooth(7,20,f)*(1-smooth(33,36,f)),reach,span:l1+l2,expected:expected.toArray(),palm:actual.toArray(),error:actual.distanceTo(expected)}
}
