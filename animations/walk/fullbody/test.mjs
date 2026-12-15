import fs from 'node:fs'
import assert from 'node:assert/strict'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3} from 'three'
import {walker} from './fullbody.js'
if(!globalThis.ProgressEvent)globalThis.ProgressEvent=class{}
for(const id of ['Female_Adult_07','Male_Adult_06']){
 const raw=fs.readFileSync(new URL('./models/'+id+'.glb',import.meta.url))
 const end=20+raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,end))
 delete doc.meshes[0].primitives[0].material
 delete doc.extensionsRequired;delete doc.extensionsUsed
 doc.buffers[0].uri='data:application/octet-stream;base64,'+raw.subarray(end+8).toString('base64')
 const gltf=await new GLTFLoader().parseAsync(JSON.stringify(doc),'')
 const a=walker(gltf)
 let last=null,peak=0,slip=0,plant=0
 const N=240,dz=[]
 for(let f=0;f<=N;f++){
  const t=f/N,feet=a.pose(t),q=a.track(t)
  const points=a.shoes.map(ids=>ids.map(i=>a.mesh.getVertexPosition(i,new Vector3()).add(a.model.position).add(q)))
  const floor=Math.min(...points.flat().map(p=>p.y))
  assert(Math.abs(floor)<1e-5)
  peak=Math.max(peak,...feet.map(f=>f.lift))
  if(last)for(let j=0;j<2;j++){
   const k=points[j].reduce((a,b,i)=>b.y<points[j][a].y?i:a,0)
   const p=points[j][k],prev=last[j][k]
   if(Math.max(p.y,prev.y)<.001){
    slip=Math.max(slip,Math.hypot(p.x-prev.x,p.z-prev.z));plant++
   }
  }
  last=points
  dz.push((a.track(t+.035).z-q.z)/.035)
 }
 console.log({id,stride:a.stride,peak,slip,plant,min:Math.min(...dz),max:Math.max(...dz)})
 assert(slip<.002&&a.stride>1.3&&a.stride<1.7&&Math.min(...dz)>.6&&Math.max(...dz)<2.2&&peak>.035)
}
