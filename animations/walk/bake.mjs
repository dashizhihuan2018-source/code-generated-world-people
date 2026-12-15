import fs from 'node:fs'
import {BufferGeometry,BufferAttribute,Matrix4,Vector3,Quaternion} from 'three'
import {bindWalk,presets} from './driver.js'
// Run on the metric, decimated RW meshes. Re-baking a generated file reads its bind mesh.
const [input,output]=process.argv.slice(2)
if(!input||!output)throw Error('node bake.mjs source.glb walk.glb')
const file=fs.readFileSync(input),end=20+file.readUInt32LE(12)
const doc=JSON.parse(file.subarray(20,end)),id=doc.asset.extras.catalogId
if(!presets[id])throw Error('unsupported id')
const prim=doc.meshes[0].primitives[0],data=file.subarray(end+8)
const read=i=>{
 const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],start=(v.byteOffset||0)+(a.byteOffset||0)
 const Typed={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
 return new Typed(data.buffer.slice(data.byteOffset+start,data.byteOffset+start+v.byteLength))
}
const g=new BufferGeometry()
g.setAttribute('position',new BufferAttribute(read(prim.attributes.POSITION),3))
g.setIndex(new BufferAttribute(read(prim.indices),1))
if(g.attributes.position.count!==({RW0001:19244,RW0006:19785,RW0009:19070})[id])throw Error('Use the lightweight bind mesh')
const {pose,weights}=bindWalk(g,id)
doc.accessors.length=4;doc.bufferViews.length=5
const jpeg=doc.bufferViews[4],n=jpeg.byteOffset+jpeg.byteLength
let buf=Buffer.concat([data.subarray(0,n),Buffer.alloc((-n)&3)])
function attr(array,type,range=false){
 const v=doc.bufferViews.push({buffer:0,byteOffset:buf.length,byteLength:array.byteLength})-1
 buf=Buffer.concat([buf,Buffer.from(array.buffer),Buffer.alloc((-array.byteLength)&3)])
 const obj={bufferView:v,componentType:array instanceof Float32Array?5126:5121,type,count:array.length/({VEC3:3,VEC4:4,MAT4:16,SCALAR:1}[type])}
 if(range){obj.min=[Math.min(...array)];obj.max=[Math.max(...array)]}
 return doc.accessors.push(obj)-1
}
const joints=[],amount=[]
for(const w of weights){
 const top=Array.from(w.keys()).sort((a,b)=>w[b]-w[a]).slice(0,4),total=top.reduce((r,i)=>r+w[i],0)
 for(const j of top){joints.push(w[j]>1e-7?j:0);amount.push(w[j]>1e-7?w[j]/total:0)}
}
prim.attributes.JOINTS_0=attr(new Uint8Array(joints),'VEC4')
prim.attributes.WEIGHTS_0=attr(new Float32Array(amount),'VEC4')
for(const i of [prim.attributes.JOINTS_0,prim.attributes.WEIGHTS_0])doc.bufferViews[doc.accessors[i].bufferView].target=34962
const names=['Body','R_Thigh','R_Calf','R_Foot','L_Thigh','L_Calf','L_Foot','R_Arm','L_Arm','Head','R_Forearm','L_Forearm']
const bones=names.map((_,i)=>2+i)
doc.scenes=[{name:id,nodes:[0,1]}]
doc.nodes=[{mesh:0,skin:0,name:id},{name:'Root',children:bones},...names.map(name=>({name}))]
doc.skins=[{joints:bones,skeleton:1,inverseBindMatrices:attr(new Float32Array(bones.flatMap(()=>new Matrix4().toArray())),'MAT4')}]
for(const k of ['meshes','materials','images','textures'])doc[k].forEach((o,i)=>{if(o.name)o.name=id+'_'+k+i})
const [stride,duration]=presets[id],N=96
const times=attr(new Float32Array(Array.from({length:N+1},(_,i)=>i*duration/N)),'SCALAR',true)
const clips=Array.from({length:N+1},(_,i)=>pose((i%N)/N,stride,0,false).mats)
const anim={name:'Walk',channels:[],samplers:[],extras:{strideMetres:stride,seconds:duration,forward:'+Z',rootMotion:false}}
for(const [b,node] of bones.entries()){
 const pos=[],rot=[]
 for(const mats of clips){
  const v=new Vector3(),q=new Quaternion()
  mats[b].decompose(v,q,new Vector3())
  pos.push(...v.toArray());rot.push(...q.toArray())
 }
 for(const [path,vals,type] of [['translation',pos,'VEC3'],['rotation',rot,'VEC4']]){
  const sampler=anim.samplers.push({input:times,output:attr(new Float32Array(vals),type),interpolation:'LINEAR'})-1
  anim.channels.push({sampler,target:{node,path}})
 }
 doc.nodes[node].translation=pos.slice(0,3);doc.nodes[node].rotation=rot.slice(0,4)
}
doc.asset.generator='Code Generated World / Walk'
doc.asset.extras.changes='Metric Y-up, decimated mesh with resampled atlas. Added skin weights, contact correction and one in-place walk cycle.'
doc.asset.extras.motionLicense=fs.readFileSync(new URL('LICENSE-Rocketbox.txt',import.meta.url),'utf8')
doc.animations=[anim];doc.buffers=[{byteLength:buf.length}]
const js=Buffer.from(JSON.stringify(doc)),size=(js.length+3)&~3
const head=Buffer.alloc(20+size+8,32)
head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(head.length+buf.length,8)
head.writeUInt32LE(size,12);head.write('JSON',16);js.copy(head,20)
head.writeUInt32LE(buf.length,20+size);head.write('BIN\0',24+size)
fs.writeFileSync(output,Buffer.concat([head,buf]))
console.log(id,duration,stride,head.length+buf.length)
