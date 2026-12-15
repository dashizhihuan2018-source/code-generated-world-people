import fs from 'node:fs'
import assert from 'node:assert/strict'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {AnimationMixer,Vector3} from 'three'
import {presets} from './driver.js'
// Node has no browser image decoder. Validate skin, animation and geometry without material IO.
for(const [id,[stride,seconds]] of Object.entries(presets)){
 const raw=fs.readFileSync(new URL('./models/'+id+'.glb',import.meta.url))
 const end=20+raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,end))
 delete doc.meshes[0].primitives[0].material
 doc.buffers[0].uri='data:application/octet-stream;base64,'+raw.subarray(end+8).toString('base64')
 if(!globalThis.ProgressEvent)globalThis.ProgressEvent=class{constructor(t,o){Object.assign(this,o)}}
 const {scene,animations}=await new GLTFLoader().parseAsync(JSON.stringify(doc),'')
 const m=scene.getObjectByProperty('isSkinnedMesh',true),mixer=new AnimationMixer(scene)
 const clip=animations[0]
 assert(m.isSkinnedMesh&&clip.name==='Walk'&&Math.abs(clip.duration-seconds)<1e-6)
 for(const tr of clip.tracks){
  const n=tr.getValueSize()
  assert.deepEqual(tr.values.slice(0,n),tr.values.slice(-n))
 }
 mixer.clipAction(clip).play()
 const v=new Vector3(),pos=m.geometry.attributes.position
 let error=0,high=-Infinity,low=Infinity
 for(let f=0;f<192;f++){
  mixer.setTime(f*seconds/192);scene.updateMatrixWorld(true);m.skeleton.update()
  let floor=Infinity
  for(let i=0;i<pos.count;i++){
   if(pos.getY(i)>.2)continue
   m.getVertexPosition(i,v)
   floor=Math.min(floor,v.y)
   if(i%101===0){high=Math.max(high,v.z);low=Math.min(low,v.z)}
  }
  error=Math.max(error,Math.abs(floor))
 }
 assert(error<.001&&high-low>.5)
 console.log(id,'Walk',stride,seconds,'max floor deviation in mm',error*1000)
}
