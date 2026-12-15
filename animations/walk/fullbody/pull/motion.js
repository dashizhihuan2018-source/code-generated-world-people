import {Vector3,MathUtils,Quaternion} from 'three'
import {pull} from './pull.js'
const V=(...x)=>new Vector3(...x),Y=V(0,1,0)
const ease=(a,b,f)=>MathUtils.smoothstep(f,a,b)
// Pull until release, then decelerate under the closer. No motor boost.
export function opening(f){
 const atRelease=84*ease(21,64,33),v=84*6*12*31/43**3
 const t=MathUtils.clamp((f-33)/46,0,1)
 const degrees=f<=33?84*ease(21,64,f):atRelease+(84-atRelease)*t*t*(3-2*t)+46*v*t*(1-t)**2
 return -(degrees-12*ease(98,130,f))*Math.PI/180
}
const ramp=(x,t)=>x<0?0:x<t?x*x/(2*t):x-t/2
const phase=f=>.84+(ramp(f-34,11)-ramp(22-f,10))/(24*1.135)
const heading=f=>Math.PI+.93-.93*ease(58,93,f)
const paths=new WeakMap()
function trajectory(a){
 const step=.25,origin=25/step,points=[V()]
 // Integrate the velocity of the lowest load-bearing part of each shoe.
 // Use the same skin vertex at both ends, including changes in heading.
 let previous
 for(let i=0;i<=480;i++){
  const f=i*step,c=phase(f),angle=heading(f)
  const feet=a.pose(c)
  const current=a.shoes.map((ids,d)=>{
   const pos=ids.map(id=>a.mesh.getVertexPosition(id,V()).applyAxisAngle(Y,angle))
   return {pos,index:ids.indexOf(feet[d].vertex),lift:feet[d].lift}
  })
  if(i){
   const d=feet[0].lift<feet[1].lift?0:1
   const b=current[d],a0=previous[d],k=b.index
   const shift=a0.pos[k].clone().sub(b.pos[k])
   shift.y=0
   points.push(points[i-1].clone().add(shift))
  }
  previous=current
 }
 const offset=V(.45,0,.55).sub(points[origin])
 points.forEach(p=>p.add(offset))
 return f=>{
  const n=MathUtils.clamp(f/step,0,480),i=Math.min(479,Math.floor(n))
  return points[i].clone().lerp(points[i+1],n-i)
 }
}
// Coordinates relative to the closed grip projected onto the floor, exterior +Z.
export function perform(a,frame,f,closed=V(),door){
 if(!paths.has(a))paths.set(a,trajectory(a))
 const c=phase(f),root=a.root
 root.position.copy(paths.get(a)(f)).add(closed)
 root.rotation.y=heading(f)
 const w=ease(5,19,f)*(1-ease(21,36,f))
 const feet=a.pose(c,{look:-.44*ease(1,17,f)*(1-ease(23,40,f)),nod:.035+.18*w,relax:.046+.014*Math.sin(f/12)})
 root.updateMatrixWorld(true)
 // Settle the trailing toe onto the floor during weight transfer.
 const settle=ease(17,22,f)*(1-ease(34,39,f))
 if(settle){
  const {L_Thigh:hip,L_Calf:knee,L_Foot:foot}=a.bones
  const rot=foot.getWorldQuaternion(new Quaternion())
  const pos=b=>b.getWorldPosition(V()),h=pos(hip),k=pos(knee),ankle=pos(foot)
  const goal=ankle.clone().addScaledVector(Y.clone().applyQuaternion(root.getWorldQuaternion(new Quaternion())),-feet[1].lift*settle)
  const axis=goal.clone().sub(h),d=axis.length(),l=h.distanceTo(k),r=k.distanceTo(ankle)
  axis.normalize()
  const mid=(l*l+d*d-r*r)/(2*d),pole=k.clone().sub(h)
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  const bend=h.clone().addScaledVector(axis,mid).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-mid*mid)))
  function aim(b,child,target){
   const origin=pos(b),q=new Quaternion().setFromUnitVectors(pos(child).sub(origin).normalize(),target.clone().sub(origin).normalize())
   b.quaternion.copy(b.parent.getWorldQuaternion(new Quaternion()).invert().multiply(q).multiply(b.getWorldQuaternion(new Quaternion())))
   b.updateWorldMatrix(true,true)
  }
  aim(hip,knee,bend);aim(knee,foot,goal)
  foot.quaternion.copy(knee.getWorldQuaternion(new Quaternion()).invert().multiply(rot))
  foot.updateWorldMatrix(true,true)
  feet[1].lift=Math.min(...a.shoes[1].map(id=>a.mesh.getVertexPosition(id,V()).y))+a.model.position.y
 }
 const spine=a.bones.Spine1
 const axis=V(1,0,0).applyQuaternion(root.getWorldQuaternion(new Quaternion())).applyQuaternion(spine.parent.getWorldQuaternion(new Quaternion()).invert())
 spine.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis,.36*w-.056*ease(21,34,f)*(1-ease(35,46,f))))
 const up=Y.clone().applyQuaternion(root.getWorldQuaternion(new Quaternion())).applyQuaternion(spine.parent.getWorldQuaternion(new Quaternion()).invert())
 spine.quaternion.premultiply(new Quaternion().setFromAxisAngle(up,.425*ease(35,45,f)*(1-ease(48,60,f))))
 root.updateMatrixWorld(true)
 const handle=()=>V(1.63695,1.24,.2045).applyAxisAngle(Y,opening(f)).add(V(-1.63695,0,-.2045)).add(closed)
 return {feet,cycle:c,result:pull(a,door||{handle},frame,f)}
}
