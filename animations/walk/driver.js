import {cycles} from './cycles.js'
import * as T from 'three'
const V=(...a)=>new T.Vector3(...a),X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)
const {sin,cos,PI,sqrt,max,min}=Math,tau=2*PI
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const rot=(axis,x)=>new T.Quaternion().setFromAxisAngle(axis,x)
const around=(old,to,q)=>new T.Matrix4().makeRotationFromQuaternion(q).setPosition(old.clone().applyQuaternion(q).negate().add(to))
function link(a,b,c,d){
 const q=new T.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(),d.clone().sub(c).normalize())
 return around(a,c,q)
}
// Surveyed hip/knee/ankle centres on each neutral scan, local +Z forward.
const profiles=[
 {hip:[.049,.89,.019],k:[[-.017,.472,-.049],[.129,.47,.064]],ank:[[-.022,.091,-.192],[.095,.091,.078]],width:.065,footYaw:[.17,.1],thigh:.42,shin:.425},
 null,
 {hip:[.012,.928,-.078],k:[[-.104,.49,-.068],[.151,.49,-.068]],ank:[[-.155,.088,-.085],[.202,.088,-.082]],width:.096,footYaw:[.16,-.24],thigh:.445,shin:.443},
 {hip:[-.024,.849,.012],k:[[-.113,.455,.019],[.082,.455,.046]],ank:[[-.131,.083,-.17],[.059,.083,.043]],width:.069,footYaw:[.09,0],thigh:.409,shin:.39}
]
function skin(g,k){
 const pos=g.attributes.position,base=pos.clone(),n=pos.count,weights=[],p=profiles[k]
 const adj=Array.from({length:n},()=>new Set()),hash=new Map()
 for(let i=0;i<n;i++){
  const v=V().fromBufferAttribute(base,i),{x,y,z}=v
  const key=v.toArray().map(x=>Math.round(x*5000)).join(',')
  if(hash.has(key)){adj[hash.get(key)].add(i);adj[i].add(hash.get(key))}else hash.set(key,i)
  const s=(x-p.hip[0]+(z-p.hip[2])*(k===0?.66:.22)*(1-smooth(.3,.65,y)))>0?1:0
  const w=new Float32Array(12)
  // Torso, thigh/shin/boot x2, arms x2, neck.
  const arm=k===0 && y>.67 && (x<-.163+smooth(.85,1.22,y)*.041||x>.224-smooth(.92,1.3,y)*.049 && z>.108-smooth(.98,1.23,y)*.058) ? (1-smooth(1.25,1.42,y)):0
  const sleeve=k===3?smooth(.14,.21,Math.abs(x+.018))*(1-smooth(1.19,1.39,y))*smooth(.60,.78,y):arm
  const elbow=1-smooth(1.0,1.17,y)
  w[x<0?7:8]=sleeve*(1-elbow);w[x<0?10:11]=sleeve*elbow
  const leg=(1-sleeve)*(1-smooth(p.hip[1]-.165,p.hip[1]+.056,y))
  const thigh=smooth(p.k[s][1]-.06,p.k[s][1]+.07,y),shoe=1-smooth(.132,.228,y)
  w[1+s*3]=leg*thigh;w[2+s*3]=leg*(1-thigh-shoe);w[3+s*3]=leg*shoe
  w[9]=smooth(1.39,1.55,y);w[0]=1-sleeve-leg-w[9]
  weights.push(w)
 }
 const idx=g.index
 for(let i=0;i<(idx?.count??n);i+=3)for(let a=0;a<3;a++){
  let j=i+a,l=i+(a+1)%3
  if(idx){j=idx.getX(j);l=idx.getX(l)}
  adj[j].add(l);adj[l].add(j)
 }
 for(let pass=0;pass<10;pass++){
  const temp=weights.map((w,i)=>{
   if(base.getY(i)<.135||!adj[i].size)return w
   const t=new Float32Array(w)
   for(const j of adj[i])for(let b=0;b<12;b++)t[b]+=weights[j][b]
   return t.map(x=>x/(1+adj[i].size))
  });weights.splice(0,n,...temp)
 }
 // Weld duplicate UV islands in weight space while preserving the albedo atlas.
 const groups=new Map()
 for(let i=0;i<n;i++){
  const key=[base.getX(i),base.getY(i),base.getZ(i)].map(x=>Math.round(x*1e5)).join(',')
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(i)
 }
 for(const ids of groups.values()){
  const w=new Float32Array(12)
  for(const i of ids)for(let b=0;b<12;b++)w[b]+=weights[i][b]/ids.length
  for(const i of ids)weights[i]=w
 }
 const list=weights.map(w=>Array.from(w.keys()).filter(i=>w[i]>.000001))
 const feet=[[],[]]
 for(let i=0;i<n;i++)if(base.getY(i)<.105)feet[weights[i][3]>.5?0:1].push(V().fromBufferAttribute(base,i))
 return {feet,weights,apply(mats){
  const v=V(),tmp=V(),q=V()
  for(let i=0;i<n;i++){
   v.fromBufferAttribute(base,i);q.set(0,0,0)
   for(const b of list[i])q.addScaledVector(tmp.copy(v).applyMatrix4(mats[b]),weights[i][b])
   pos.setXYZ(i,q.x,q.y,q.z)
  }
  pos.needsUpdate=true;g.computeVertexNormals()
  const normal=g.attributes.normal
  for(const ids of groups.values())if(ids.length>1){
   q.set(0,0,0)
   for(const i of ids)q.add(tmp.fromBufferAttribute(normal,i))
   q.normalize()
   for(const i of ids)normal.setXYZ(i,q.x,q.y,q.z)
  }
  g.computeBoundingSphere()
 }}
}
// The right foot is at heel strike at phase zero. Distance is measured in metres.
export const tracks=['RW0001',null,'RW0006','RW0009']
export const presets={RW0001:[1.36,1.117],RW0006:[1.13,1.152],RW0009:[1.125,1.208]}
function body(id,a){
 const out=new Float64Array(10)
 cycles[id].harmonics.forEach(([x,y],i)=>{
  const l=cos((i+1)*a),r=sin((i+1)*a)
  for(let j=0;j<out.length;j++)out[j]+=x[j]*l+y[j]*r
 })
 return out
}
export function bindWalk(g,id){
 const k=tracks.indexOf(id)
 if(!profiles[k])throw Error('Unknown walker')
 const spec=profiles[k],base=V(...spec.hip),sk=skin(g,k)
 const joints=[0,1].map(d=>({H:base.clone().add(V((2*d-1)*.088,0,0)),K:V(...spec.k[d]),A:V(...spec.ank[d])}))
 function pose(c,stride=presets[id][0],seconds=0,deform=true){
  const a=c*tau,b=body(id,a),sway=k===2?.027:.021
  const hip=V(-sway*sin(a-.1),base.y+.011+b[0]*.73,b[1]*.34)
  const feet=[],legs=[]
  for(let d=0;d<2;d++){
   const sign=2*d-1,u=((c+d*.5)%1+1)%1,{A}=joints[d]
   const t=Math.max(0,(u-.61)/.39)
   // A low swing through mid-stance, a higher heel at toe-off and brief double support.
   const flight=smooth(0,1,t),toeRise=smooth(.385,.64,u)*(1-smooth(.64,.824,u))
   const pitch=.176*(1-smooth(0,.118,u)+smooth(.826,.97,u))-(k===3?.545:.685)*toeRise
   const turn=rot(X,-pitch).multiply(rot(Y,spec.footYaw[d]))
   const lift=(k===3?.036:.045)*sin(PI*t)**2*(1+.38*cos(PI*t))
   const z=stride*(.235-u+flight)-.065*sin(PI*t)**2+(pitch>0?-.073:.163)*(1-cos(pitch))-A.y*sin(pitch)
   let low=Infinity
   for(const v of sk.feet[d])low=min(low,v.clone().sub(A).applyQuaternion(turn).y)
   const ank=V(sign*(spec.width+.012*sin(PI*t)**2),lift-low,z)
   const lateral=hip.x+sign*.088,forward=hip.z+sign*(b[2]*.52-.016*cos(a))
   const reach=spec.thigh+spec.shin-.003
   const cap=ank.y+sqrt(max(0,reach**2-(lateral-ank.x)**2-(forward-ank.z)**2))
   hip.y=(hip.y+cap-Math.hypot(hip.y-cap,.018))*.5
   legs.push({ank,turn,forward,lateral,sign})
   feet.push({u,lift,x:ank.x,z:ank.z,side:d,pitch})
  }
  const upper=rot(Y,-b[3]*1.15-.032*cos(a)).multiply(rot(Z,-b[5]*1.26+.016*sin(a))).multiply(rot(X,.02+b[4]*.46))
  const mats=[around(base,hip,upper)]
  for(let d=0;d<2;d++){
   const j=1+d*3,{A,K,H}=joints[d],{ank,turn,forward,lateral,sign}=legs[d]
   const h=V(lateral,hip.y+sign*.005*sin(a),forward)
   const v=ank.clone().sub(h),len=v.length();v.normalize()
   const along=(spec.thigh**2+len**2-spec.shin**2)/(2*len)
   const bend=sqrt(max(.0004,spec.thigh**2-along*along))
   const pole=V(sign*.067,0,1);pole.addScaledVector(v,-v.dot(pole)).normalize()
   const knee=h.clone().addScaledVector(v,along).addScaledVector(pole,bend)
   mats[j]=link(H,K,h,knee);mats[j+1]=link(K,A,knee,ank);mats[j+2]=around(A,ank,turn)
   feet[d].knee=knee.toArray()
   const shoulder=k===0?(d?V(.205,1.33,.1):V(-.14,1.33,.054)):V(.16*sign-.02,1.305,.02)
   const elbow=k===0?(d?V(.237,1.078,.104):V(-.169,1.078,.014)):V(.184*sign-.015,1.04,.02)
   // Preserve a scan's clasped hands or loose cardigan. Re-centre the asymmetric resting arms.
   const gain=k===0?(d?.38:.5):k===3?.33:0
   const centre=k===0?(d?.053:-.245):0
   const swing=centre+gain*b[6+2*d],flex=gain*(b[7+2*d]-b[6+2*d])*.54-.038
   const arm=upper.clone().multiply(rot(Z,sign*.044)).multiply(rot(X,swing))
   mats[7+d]=around(shoulder,shoulder.clone().applyMatrix4(mats[0]),arm)
   mats[10+d]=around(elbow,elbow.clone().applyMatrix4(mats[7+d]),arm.clone().multiply(rot(X,flex)))
  }
  const neck=V(base.x,1.439,base.z+.048)
  const glance=.12*sin(seconds*1.39+k)*smooth(0,.65,seconds)
  mats[9]=around(neck,neck.clone().applyMatrix4(mats[0]),rot(Y,glance-.028*cos(a)).multiply(rot(X,b[4]*.8+.013*sin(2*a))))
  if(deform)sk.apply(mats)
  return {feet,hip:hip.toArray(),mats}
 }
 return {pose,weights:sk.weights}
}
