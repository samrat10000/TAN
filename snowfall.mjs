import {AnimationMixer, LoopOnce, LoopRepeat} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

export function modelPath(id, level=0) {
  if (!['woman','man','square_fir','prop_lantern_wall'].includes(id) || ![0,1,2].includes(level)) {
    throw new RangeError('Unknown Snowfall model or detail level')
  }
  return id === 'prop_lantern_wall' ? id+'.glb' : id+'_LOD'+level+'.glb'
}

// Pass a loaded GLTF to reuse your game's loader and loading manager.
export function bindAsset(gltf, level=0) {
  const root = gltf.scenes.length===3 ? gltf.scenes[level] : gltf.scene
  if (!root) throw new RangeError('Missing scene')
  const colliders=[]
  let face
  root.traverse(node=>{
    if (node.name.endsWith('_COL')) {
      node.visible=false
      colliders.push(node)
    }
    if (node.morphTargetDictionary?.Blink !== undefined) face=node
  })
  const mixer = gltf.animations.length ? new AnimationMixer(root) : null
  const clips=new Map(gltf.animations.map(clip=>[clip.name,clip]))
  let current
  function play(name, {fade=.16, loop=['Idle','ColdIdle','Walk','Run'].includes(name)}={}) {
    if (!clips.has(name)) throw new RangeError('Unknown clip '+name)
    const next=mixer.clipAction(clips.get(name))
    next.reset().setLoop(loop?LoopRepeat:LoopOnce,loop?Infinity:1)
    next.clampWhenFinished=!loop
    if (current && current!==next) {
      if (fade>0) {
        current.fadeOut(fade)
        next.fadeIn(fade)
      } else current.stop()
    }
    current=next.play()
    return current
  }
  function detach() {
    mixer?.stopAllAction()
    mixer?.uncacheRoot(root)
    root.removeFromParent()
  }
  return {root,colliders,face,mixer,clips,play,update:seconds=>mixer?.update(seconds),detach}
}

export async function loadAsset(id,level=0,base='/models/',loader=new GLTFLoader()) {
  const gltf=await loader.loadAsync(base.replace(/\/?$/,'/')+modelPath(id,level))
  return bindAsset(gltf,level)
}
