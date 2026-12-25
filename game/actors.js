// Plays the supplied characters. LODs share one skeleton, one mixer and one set of textures.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {bindAsset, modelPath} from '../snowfall.mjs'
import {makeGait, STYLES} from './gait.js'

const base = new URL('./assets/', import.meta.url).href, damp = T.MathUtils.damp
export function assetLoader(manager, tier) {
  manager.setURLModifier(url => tier.textures === 'lo' ? url.replace('_hi.webp', '_lo.webp') : url)
  return new GLTFLoader(manager)
}
export const loadModel = (loader, id, level) => loader.loadAsync(base + modelPath(id, level))
// Later levels borrow the first level's materials, so each texture reaches the GPU once.
export function shareMaterials(first, other) {
  const byName = new Map(); first.traverse(o => o.isMesh && byName.set(o.material.name, o.material))
  other.traverse(o => { if (o.isMesh && byName.has(o.material.name) && o.material !== byName.get(o.material.name)) { for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) { const t = o.material[k]; t?.image?.close?.(); t?.dispose() } o.material.dispose(); o.material = byName.get(o.material.name) } })
}

export class Actor {
  static async load(loader, id, levels) { return new Actor(await Promise.all(levels.map(l => loadModel(loader, id, l))), levels, id) }
  constructor(gltfs, levels, id) {
    this.levels = levels; this.asset = bindAsset(gltfs[0], levels[0]); this.root = new T.Group(); this.root.add(this.asset.root)
    const first = this.asset.root; this.bones = {}; first.traverse(o => { if (o.isBone) this.bones[o.name] = o })
    const main = []; first.traverse(o => o.isSkinnedMesh && main.push(o)); this.sets = [main]; this.faces = [this.asset.face]
    gltfs.slice(1).forEach((g, i) => {
      shareMaterials(first, g.scene); const list = []; g.scene.traverse(o => o.isSkinnedMesh && list.push(o))
      for (const m of list) { m.bind(new T.Skeleton(m.skeleton.bones.map(b => this.bones[b.name]), m.skeleton.boneInverses), m.bindMatrix); if (m.morphTargetInfluences) m.morphTargetInfluences = this.asset.face.morphTargetInfluences; first.add(m) }
      this.sets.push(list)
    })
    for (const s of this.sets) for (const m of s) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.material.envMapIntensity = .75 }
    this.setLevel(0)
    // Our own walk and run replace the supplied ones
    const {mixer, clips} = this.asset, stand = mixer.clipAction(clips.get('Idle')); stand.play(); mixer.setTime(0); first.updateMatrixWorld(true); this.stride = {}
    const made = ['Walk', 'Run'].map(n => [n, makeGait(n, this.bones, STYLES[id][n])]); stand.stop(); for (const [n, g] of made) { clips.set(n, g.clip); this.stride[n] = g.speed }
    this.actions = {}; for (const [name, clip] of this.asset.clips) { const a = this.asset.mixer.clipAction(clip); if (!['Idle', 'ColdIdle', 'Walk', 'Run'].includes(name)) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true } this.actions[name] = a }
    for (const n of ['Idle', 'Walk', 'Run']) this.actions[n].reset().play().setEffectiveWeight(n === 'Idle' ? 1 : 0)
    this.pos = this.root.position; this.yaw = 0; this.speed = 0; this.walk = this.run = this.over = 0; this.shot = null; this.old = null; this.smile = 0; this.still = 0; this.phase = 0; this.blink = 2; this.tilt = 0; this.lastYaw = 0
  }
  setLevel(i) { if (i === this.level) return; this.level = i; this.sets.forEach((s, k) => s.forEach(m => { m.visible = k === i })) }
  pickLevel(distance) { if (this.sets.length < 2) return; const steps = this.sets.length === 3 ? [4.5, 11] : [8]; let i = 0; for (const s of steps) if (distance > s * (this.level > i ? .88 : 1)) i++; this.setLevel(i) }
  play(name, {hold = false, speed = 1} = {}) {
    if (this.shot) { this.old?.action.stop(); this.old = {action: this.shot.action, w: this.over} ; if (this.shot.name === name) this.old = null; this.shot.done?.() }
    const action = this.actions[name]; action.reset().setEffectiveTimeScale(speed).setEffectiveWeight(0).play()
    return new Promise(done => { this.shot = {name, action, hold, end: action.getClip().duration / speed, t: 0, done}; this.over = this.old ? .01 : this.over })
  }
  release() { if (this.shot) { this.shot.hold = false; this.shot.t = this.shot.end } }
  hands(out) { const a = this.bones.HandL.getWorldPosition(new T.Vector3()), b = this.bones.HandR.getWorldPosition(new T.Vector3()); return out.copy(a).add(b).multiplyScalar(.5) }
  update(dt) {
    const s = this.speed, moving = Math.min(1, s / .5), run = T.MathUtils.smoothstep(s, 1.65, 2.5), {Idle, Walk, Run} = this.actions
    this.walk = damp(this.walk, moving * (1 - run), 11, dt); this.run = damp(this.run, moving * run, 11, dt)
    if (this.shot) { const q = this.shot; q.t += dt; const out = !q.hold && q.t > q.end - .22; this.over = damp(this.over, out ? 0 : 1, out ? 12 : 14, dt); if (out && !q.told) { q.told = true; q.done?.() } if (out && this.over < .02) { q.action.stop(); this.shot = null; this.over = 0 } else q.action.setEffectiveWeight(this.over) }
    if (this.old) { this.old.w = damp(this.old.w, 0, 14, dt); this.old.action.setEffectiveWeight(this.old.w); if (this.old.w < .02) { this.old.action.stop(); this.old = null } }
    const k = 1 - this.over; Walk.setEffectiveWeight(this.walk * k); Run.setEffectiveWeight(this.run * k); Idle.setEffectiveWeight(Math.max(0, 1 - this.walk - this.run) * k)
    const w = Math.min(1.7, Math.max(.5, s / this.stride.Walk)), r = Math.min(1.35, Math.max(.7, s / this.stride.Run)); Walk.setEffectiveTimeScale(w)
    Run.setEffectiveTimeScale(r)
    if (this.walk > .01) Run.time = Walk.time / Walk.getClip().duration * Run.getClip().duration; else if (this.run > .01) Walk.time = Run.time / Run.getClip().duration * Walk.getClip().duration
    this.asset.update(dt); this.phase = (this.run > this.walk ? Run.time / Run.getClip().duration : Walk.time / Walk.getClip().duration)
    const f = this.asset.face; f.morphTargetInfluences[f.morphTargetDictionary.Smile] = Math.max(f.morphTargetInfluences[f.morphTargetDictionary.Smile], this.smile)
    // Blink now and then while moving. The standing clips blink by themselves.
    if ((this.blink -= dt) < 0) this.blink = 2.4 + Math.random() * 3; if (this.blink < .16 && this.walk + this.run > .5) { const b = f.morphTargetDictionary.Blink; f.morphTargetInfluences[b] = Math.max(f.morphTargetInfluences[b], Math.sin(this.blink / .16 * Math.PI)) }
    // Lean a little into turns
    const spin = Math.atan2(Math.sin(this.yaw - this.lastYaw), Math.cos(this.yaw - this.lastYaw)) / Math.max(dt, .001); this.lastYaw = this.yaw; this.tilt = damp(this.tilt, T.MathUtils.clamp(-spin * s * .012, -.1, .1), 7, dt)
    this.root.rotation.set(0, this.yaw, this.tilt, 'YXZ')
  }
  turn(to, rate, dt) { const d = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)); this.yaw += d * (1 - Math.exp(-rate * dt)); return d }
  forward(out, k = 1) { return out.set(this.pos.x + Math.sin(this.yaw) * k, this.pos.y, this.pos.z + Math.cos(this.yaw) * k) }
}
