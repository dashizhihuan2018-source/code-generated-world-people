// Bake the support-aware driver into a standard cyclic clip. The root
// includes the within-stride residual so that linear travel suffices.
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {walker} from './fullbody.js'
if(!globalThis.ProgressEvent)globalThis.ProgressEvent=class{}
fs.mkdirSync(new URL('./ready/',import.meta.url),{recursive:true})
for(const [id,name,period] of [['RW0016','Female_Adult_07',1.207],['RW0019','Male_Adult_06',1.126]]){
 const input=fs.readFileSync(new URL('./models/'+name+'.glb',import.meta.url))
 const end=20+input.readUInt32LE(12),doc=JSON.parse(input.subarray(20,end))
 const data=input.subarray(end+8),tmp=structuredClone(doc)
 delete tmp.meshes[0].primitives[0].material
 delete tmp.extensionsRequired;delete tmp.extensionsUsed
 tmp.buffers[0].uri='data:application/octet-stream;base64,'+data.toString('base64')
 const a=walker(await new GLTFLoader().parseAsync(JSON.stringify(tmp),''))
 const clip=doc.animations[0],N=120,tracks=clip.channels.map(()=>[])
 const joint=a.mesh.skeleton.bones
 for(let i=0;i<=N;i++){
  const t=i/N,q=a.track(t)
  a.pose(t,{relax:.049,nod:.033})
  for(const [j,ch] of clip.channels.entries()){
   const b=joint[ch.target.node]
   if(ch.target.path==='translation'){
    q.z-=a.stride*t;q.y=a.model.position.y
    tracks[j].push(...b.position.clone().add(q).toArray())
   }else tracks[j].push(...b.quaternion.clone().normalize().toArray())
  }
 }
 const times=clip.samplers[0].input
 let binary=data.subarray(0,doc.bufferViews[doc.accessors[times].bufferView].byteOffset)
 function write(index,values){
  const buf=Buffer.from(Float32Array.from(values).buffer)
  const attr=doc.accessors[index],view=doc.bufferViews[attr.bufferView]
  attr.count=N+1;view.byteOffset=binary.length;view.byteLength=buf.length
  binary=Buffer.concat([binary,buf])
 }
 const secs=Array.from({length:N+1},(_,i)=>i*period/N)
 write(times,secs);doc.accessors[times].max=[Math.fround(period)]
 clip.channels.forEach((ch,j)=>write(clip.samplers[ch.sampler].output,tracks[j]))
 doc.scenes[0].extras={source:name,number:id,stride:a.stride,driverBaked:true}
 doc.buffers[0].byteLength=binary.length
 const json=Buffer.from(JSON.stringify(doc)),chunk=Buffer.alloc((json.length+3)&~3,32);json.copy(chunk)
 const header=Buffer.from(input.subarray(0,20)),tail=Buffer.from(input.subarray(end,end+8))
 header.writeUInt32LE(28+chunk.length+binary.length,8);header.writeUInt32LE(chunk.length,12)
 tail.writeUInt32LE(binary.length,0)
 fs.writeFileSync(new URL('./ready/'+id+'.glb',import.meta.url),Buffer.concat([header,chunk,tail,binary]))
}
