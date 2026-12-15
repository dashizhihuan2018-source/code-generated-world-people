import {Vector3,MathUtils} from 'three'
import {push} from './push.js'
const up=new Vector3(0,1,0)
export function opening(f){
 const t=MathUtils.clamp((f-49)/36,0,1)
 const kick=81*MathUtils.smoothstep(49,35,74)
 const v=81*6*14*25/(39**3)
 const deg=f<49?81*MathUtils.smoothstep(f,35,74):kick+(81-kick)*(3-2*t)*t*t+v*36*t*(1-t)**2
 return (deg-13*MathUtils.smoothstep(f,94,128))*Math.PI/180
}
// Character faces local +Z. The closed handle projects to the origin.
export function perform(a,frame,f){
 const yaw=.022,phase=.76,period=1.135
 const slow=v=>.5*(v+Math.sqrt(v*v+16))
 const pace=v=>v-.303*(slow(v-21)-slow(v-48))
 const c=phase+(pace(f)-pace(35))/(24*period)
 const q=a.track(c).sub(a.track(phase)).applyAxisAngle(up,yaw)
 const engage=Math.exp(-(((f-33)/17)**2))
 a.root.rotation.y=yaw
 a.pose(c,{look:-.28*engage,nod:.035+.14*engage,relax:.047+.014*Math.sin(f/12)})
 a.root.position.set(.34545+q.x,0,-.4935+q.z)
 a.root.updateMatrixWorld(true)
 const angle=opening(f)
 const handle=new Vector3(-1.63695,1.365,-.2045).applyAxisAngle(up,angle).add(new Vector3(1.63695,0,.2045))
 // Solve in a Y-rotated coordinate frame; the palm faces forward at contact.
 const basis=frame.clone(false)
 basis.rotation.y=Math.PI;basis.updateMatrixWorld(true)
 const door={leaf:{rotation:{y:angle}},handle:()=>handle.clone().applyAxisAngle(up,Math.PI)}
 const result=push(a,door,basis,f)
 return {result,angle,handle}
}
