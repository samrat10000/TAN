import {modelPath,bindAsset} from '../snowfall.mjs'
import { readFile,readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import validator from 'gltf-validator'
import {loadImage} from '@napi-rs/canvas'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {AnimationMixer, Box3, Vector3} from 'three'
globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>loadImage(Buffer.from(await blob.arrayBuffer()))
const files=(await readdir('models')).filter(f=>f.endsWith('.glb')).sort()
assert.equal(files.length,10)
let rig
for (const file of files) {
  const data=await readFile('models/'+file)
  const report=await validator.validateBytes(new Uint8Array(data))
  assert.equal(report.issues.numErrors+report.issues.numWarnings,0, JSON.stringify(report.issues.messages.slice(0,3)))
  const gltf=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  const actor=/^(woman|man)_/.test(file)
  const lantern=file.startsWith('prop_')
  const height=actor?(file.startsWith('man')?1.76:1.63):(lantern?.60:6.129)
  assert.equal(gltf.scenes.length,lantern?3:1)
  const counts=[]
  for(const scene of gltf.scenes){
    let count=0
    const mats=new Set()
    scene.traverse(o=>{
      if(!o.isMesh)return
      count+=o.geometry.index.count/3
      mats.add(o.material)
      assert.equal(o.material.map?.image?.width,actor?2048:1024)
      assert(o.material.normalMap && o.material.roughnessMap && o.material.metalnessMap)
      if(actor){
        assert(o.isSkinnedMesh)
        const names=o.skeleton.bones.map(b=>b.name)
        if(!rig)rig=names
        assert.deepEqual(names,rig)
        assert.equal(names.length,51)
        assert.equal(o.geometry.attributes.skinWeight.itemSize,4)
      }
      if(o.name.endsWith('_COL'))o.visible=false
    })
    assert(count<=(actor?35000:lantern?1500:25000))
    counts.push(count)
    assert(mats.size<=(actor?4:2))
    const box=new Box3().setFromObject(scene,true)
    assert(Math.abs(box.min.y)<.005 && Math.abs(box.max.y-height)<.005,file+' '+box.min.y+' / '+box.max.y)
  }
  if(actor){
    const root=gltf.scene,mixer=new AnimationMixer(root)
    const face=root.children.find(o=>o.morphTargetDictionary)
    assert.equal(Object.keys(face.morphTargetDictionary).length,6)
    assert.equal(gltf.animations.length,11)
    for(const clip of gltf.animations){
      assert(clip.validate())
      const action=mixer.clipAction(clip).play()
      for(const t of [.05,.33,.5,.74,.94]){
        mixer.setTime(clip.duration*t)
        root.updateMatrixWorld(true)
        assert(face.morphTargetInfluences.every(Number.isFinite))
        root.traverse(o=>{
          if(!o.isSkinnedMesh)return
          const v=new Vector3()
          for(let i=0;i<o.geometry.attributes.position.count;i+=103){
            o.getVertexPosition(i,v)
            assert(Number.isFinite(v.length())&&v.length()<3)
          }
        })
      }
      action.stop()
    }
    mixer.uncacheRoot(root)
  }
  const id=file.split('_LOD')[0].replace('.glb','')
  for(const level of (lantern?[0,1,2]:[Number(file.at(-5))])){
    assert.equal(modelPath(id,level),file)
    const item=bindAsset(gltf,level)
    assert.equal(item.colliders.length,id==='square_fir'?1:0)
    if(actor){
      assert(item.face)
      item.play('Idle')
      item.update(.5)
      item.play('Wave')
      item.update(.2)
    }
    item.detach()
  }
  console.log(file,counts.join(' / '),'triangles',gltf.animations.length,'clips OK')
}
