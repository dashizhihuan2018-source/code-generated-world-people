import {Group,Vector3} from 'three'
import {perform} from './motion.js'
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {walker} from '../fullbody.js'
if(!globalThis.ProgressEvent)globalThis.ProgressEvent=class{}
const id='RW0019',name='Male_Adult_06',period=5
const frame=new Group()
 const input=fs.readFileSync(new URL('../models/'+name+'.glb',import.meta.url))
 const end=20+input.readUInt32LE(12),doc=JSON.parse(input.subarray(20,end))
 const data=input.subarray(end+8),tmp=structuredClone(doc)
 delete tmp.meshes[0].primitives[0].material
 delete tmp.extensionsRequired;delete tmp.extensionsUsed
 tmp.buffers[0].uri='data:application/octet-stream;base64,'+data.toString('base64')
 const a=walker(await new GLTFLoader().parseAsync(JSON.stringify(tmp),''))
 const clip=doc.animations[0],N=240,tracks=clip.channels.map(()=>[])
 const joint=a.mesh.skeleton.bones
 frame.add(a.root)
 clip.name='PullAndEnter'
 for(let i=0;i<=N;i++){
  const {result}=perform(a,frame,i/2)
  if(result?.weight===1 && result.error>.001)throw Error('palm')
  for(const [j,ch] of clip.channels.entries()){
   const b=joint[ch.target.node]
   if(ch.target.path==='translation')tracks[j].push(...b.getWorldPosition(new Vector3()).toArray())
   else{
    const q=b.quaternion.clone()
    if(b===joint[0])q.premultiply(a.root.quaternion)
    const v=q.normalize().toArray(),prev=tracks[j].slice(-4)
    if(prev.length&&v.reduce((a,x,k)=>a+x*prev[k],0)<0)for(let k=0;k<4;k++)v[k]*=-1
    tracks[j].push(...v)
   }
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
 doc.scenes[0].extras={source:name,number:id,driverBaked:true,rootMotion:true,loop:false}
 doc.buffers[0].byteLength=binary.length
 const json=Buffer.from(JSON.stringify(doc)),chunk=Buffer.alloc((json.length+3)&~3,32);json.copy(chunk)
 const header=Buffer.from(input.subarray(0,20)),tail=Buffer.from(input.subarray(end,end+8))
 header.writeUInt32LE(28+chunk.length+binary.length,8);header.writeUInt32LE(chunk.length,12)
 tail.writeUInt32LE(binary.length,0)
 fs.writeFileSync(new URL('./'+id+'-PullAndEnter.glb',import.meta.url),Buffer.concat([header,chunk,tail,binary]))
