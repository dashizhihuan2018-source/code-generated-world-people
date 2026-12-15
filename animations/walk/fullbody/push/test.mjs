import fs from 'node:fs'
import assert from 'node:assert/strict'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {AnimationMixer,Vector3,LoopOnce} from 'three'
import {opening} from './motion.js'
if(!globalThis.ProgressEvent)globalThis.ProgressEvent=class{}
const src=fs.readFileSync(new URL('./RW0019-PushAndEnter.glb',import.meta.url))
const end=20+src.readUInt32LE(12),doc=JSON.parse(src.subarray(20,end))
delete doc.meshes[0].primitives[0].material
delete doc.extensionsRequired;delete doc.extensionsUsed
doc.buffers[0].uri='data:application/octet-stream;base64,'+src.subarray(end+8).toString('base64')
const {scene,animations}=await new GLTFLoader().parseAsync(JSON.stringify(doc),'')
const m=scene.getObjectByProperty('isSkinnedMesh',true),mix=new AnimationMixer(scene)
const action=mix.clipAction(animations[0]).setLoop(LoopOnce,1)
action.clampWhenFinished=true;action.play()
const pos=m.geometry.attributes.position,feet=Array.from({length:pos.count},(_,i)=>i).filter(i=>pos.getY(i)<.18)
const v=new Vector3(),up=new Vector3(0,1,0)
let maxFloor=0,maxError=0,last=-100
for(let i=0;i<=240;i++){
 const f=i/2
 mix.update(i?1/48:0)
 scene.updateMatrixWorld(true)
 const z=m.skeleton.bones[0].getWorldPosition(v).z
 assert(z>last);last=z
 maxFloor=Math.max(maxFloor,Math.abs(Math.min(...feet.map(k=>m.getVertexPosition(k,v).y))))
 if(f>=35&&f<=49){
  const angle=opening(f)
  const point=new Vector3(-1.63695,1.365,-.225).applyAxisAngle(up,angle).add(new Vector3(1.63695,0,.2045))
  const palm=m.skeleton.getBoneByName('Bip01_R_Hand').localToWorld(new Vector3(.078,.033,0))
  maxError=Math.max(maxError,point.distanceTo(palm))
 }
}
console.log({maxError,maxFloor,end:last})
assert(maxError<.005&&maxFloor<.001&&last>3)
