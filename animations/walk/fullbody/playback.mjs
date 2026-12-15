import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {AnimationMixer,Vector3} from 'three'
import assert from 'node:assert/strict'
if(!globalThis.ProgressEvent)globalThis.ProgressEvent=class{}
for(const id of ['RW0016','RW0019']){
 const raw=fs.readFileSync(new URL('./ready/'+id+'.glb',import.meta.url))
 const end=20+raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,end))
 delete doc.meshes[0].primitives[0].material
 delete doc.extensionsRequired;delete doc.extensionsUsed
 doc.buffers[0].uri='data:application/octet-stream;base64,'+raw.subarray(end+8).toString('base64')
 const {scene,animations}=await new GLTFLoader().parseAsync(JSON.stringify(doc),'')
 const m=scene.getObjectByProperty('isSkinnedMesh',true),mix=new AnimationMixer(scene)
 const clip=animations[0],pos=m.geometry.attributes.position
 assert(clip.name==='Walk'&&m.skeleton.bones.length===80)
 for(const track of clip.tracks){
  const n=track.getValueSize(),v=track.values
  for(let j=0;j<n;j++)assert(Math.abs(v[j]-v[v.length-n+j])<1e-5)
 }
 mix.clipAction(clip).play()
 const ids=Array.from({length:pos.count},(_,i)=>i).filter(i=>pos.getY(i)<.18)
 let maxFloor=0,maxSlide=0,last=null
 for(let f=0;f<240;f++){
  const t=f/24;mix.setTime(t);scene.updateMatrixWorld(true)
  const points=ids.map(i=>{const p=m.getVertexPosition(i,new Vector3());p.z+=t*scene.userData.stride/clip.duration;return p})
  maxFloor=Math.max(maxFloor,Math.abs(Math.min(...points.map(p=>p.y))))
  const k=points.reduce((j,p,i)=>p.y<points[j].y?i:j,0)
  if(last&&last[k].y<.001)maxSlide=Math.max(maxSlide,Math.hypot(points[k].x-last[k].x,points[k].z-last[k].z))
  last=points
 }
 console.log({id,maxFloor,maxSlide,duration:clip.duration,stride:scene.userData.stride})
 assert(maxFloor<.001&&maxSlide<.004)
}
