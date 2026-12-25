import * as T from 'three'
import {TIERS, firstTier, Governor} from './quality.js'
import {loadMaterials} from './materials.js'
import {buildVillage, groundHeight, snowHeight, collide, rayHit} from './village.js'
import {sky, snowfall, halos, smoke, flames, Sparkles, Footprints, tick} from './effects.js'
import {Actor, assetLoader, loadModel, shareMaterials} from './actors.js'
import {Controls} from './controls.js'
import {makePresent} from './presents.js'
import {Sound} from './sound.js'
import {V, random} from './build.js'
import story from './story.js'

const $ = q => document.querySelector(q), {damp, clamp, lerp} = T.MathUtils, params = new URLSearchParams(location.search)
const wait = s => new Promise(r => timers.push({t: s, r})), timers = []

// ---- Saved progress
const KEY = 'snowfall.v1'
const save = {found: [], met: false, follow: false, hugs: 0, sound: true, quality: 'auto', x: 0, z: 14.4, yaw: Math.PI, finale: false}
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch { /* private mode: play without saving */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* see above */ } }

const tierName = params.get('quality') || (save.quality === 'auto' ? firstTier() : save.quality), tier = TIERS[tierName] || TIERS.medium

// ---- Renderer
const canvas = $('#view'), gl = new T.WebGLRenderer({canvas, antialias: !tier.bloom, powerPreference: 'high-performance'})
gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; gl.shadowMap.enabled = !!tier.shadow; gl.shadowMap.type = T.PCFShadowMap
const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .12, 420); scene.fog = new T.FogExp2('#33497c', .0165)
let composer, bloom, scale = 1
function resize() {
  const w = innerWidth, h = innerHeight, ratio = Math.min(devicePixelRatio, tier.ratio) * scale
  gl.setPixelRatio(ratio); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 62 : 50; cam.updateProjectionMatrix()
  if (composer) { composer.setPixelRatio(ratio); composer.setSize(w, h) }
}
const governor = new Governor(s => { scale = s; resize() })
addEventListener('resize', resize)

// ---- Light
scene.add(new T.HemisphereLight('#8ea9ea', '#4a4460', 1.25))
const moon = new T.DirectionalLight('#a9c0ff', 1.75), moonDir = V(9, 13, -12); scene.add(moon, moon.target)
if (tier.shadow) { moon.castShadow = true; moon.shadow.mapSize.setScalar(tier.shadow); Object.assign(moon.shadow.camera, {left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60}); moon.shadow.bias = -.0005; moon.shadow.normalBias = .045; moon.shadow.radius = 3 }
const fill = new T.DirectionalLight('#ffdcb8', 1.05); scene.add(fill, fill.target)
const treeLight = new T.PointLight('#ffb25e', 26, 13, 1.7); treeLight.position.set(0, 2.4, 0); scene.add(treeLight)
const lamps = Array.from({length: tier.lights}, () => { const l = new T.PointLight('#ff9f4d', 0, 7.5, 1.7); scene.add(l); return {l, source: null, k: 0} })

// ---- Load
const manager = new T.LoadingManager(), intro = $('#intro'), start = intro.querySelector('button')
$('#intro h1').textContent = story.title; $('#intro p').textContent = story.subtitle
manager.onProgress = (_, a, b) => { start.querySelector('i').style.width = a / b * 100 + '%' }
const m = loadMaterials(manager, tier), loader = assetLoader(manager, tier)

const dome = sky(); scene.add(dome)
const world = buildVillage(scene, m, tier), snow = snowfall(tier.snow), sparks = new Sparkles(), prints = new Footprints()
scene.add(snow, smoke(world.chimneys, tier.smoke), flames(world.spots.fire), sparks.obj, prints.mesh)

{ // String-light bulbs
  const colors = ['#ffca7a', '#ffca7a', '#ff8d6b', '#ffca7a', '#ffe1a6'], mesh = new T.InstancedMesh(new T.SphereGeometry(.034, 7, 5), new T.MeshBasicMaterial({color: new T.Color(2.6, 2.4, 2)}), world.bulbs.length), M = new T.Matrix4()
  world.bulbs.forEach((p, i) => { mesh.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z)); mesh.setColorAt(i, new T.Color(colors[i % 5])); world.glows.push({p, size: .42, color: colors[i % 5], a: .55, flicker: i % 3 ? 0 : .8}) }); scene.add(mesh)
}

const levels = [...new Set(tier.tree)], trees = levels.map(() => new T.Group())
const [player, man, lanternFile, ...firs] = await Promise.all([Actor.load(loader, 'woman', tier.player), Actor.load(loader, 'man', tier.man), loadModel(loader, 'prop_lantern_wall', 0), ...levels.map(l => loadModel(loader, 'square_fir', l))])

{ // Lanterns: the supplied model, instanced
  const src = lanternFile.scenes[tier.lantern]; src.updateMatrixWorld(true)
  src.traverse(o => { if (!o.isMesh) return; const mesh = new T.InstancedMesh(o.geometry, o.material, world.lanterns.length), M = new T.Matrix4(); world.lanterns.forEach((l, i) => mesh.setMatrixAt(i, M.multiplyMatrices(l, o.matrixWorld))); mesh.computeBoundingSphere(); mesh.name = 'lanterns'; if (o.material.transparent) { o.material.depthWrite = false; mesh.renderOrder = 2 } scene.add(mesh) })
}
let twinkle
{ // The great tree, its distant levels, and a forest grown from its boughs
  firs.forEach((f, i) => { if (i) shareMaterials(firs[0].scene, f.scene); const s = f.scene; s.traverse(o => { if (!o.isMesh) return; if (o.name.endsWith('_COL')) { o.visible = false; return } o.castShadow = o.receiveShadow = true; if (/Lights|Star/.test(o.name)) { o.castShadow = false; twinkle ||= Object.assign(o.material.clone(), {emissiveIntensity: 4.6}); o.material = twinkle } else if (/Garland|Ornaments/.test(o.name)) o.castShadow = false }); trees[i].add(s); scene.add(trees[i]) })
  const far = firs.at(-1).scene, r = random(31), places = []
  while (places.length < tier.forest) { const a = r(0, 6.283), d = 20.6 + r() ** 1.5 * 26, x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.abs(x) < 3.4 && z > 0 || Math.hypot(x - 19, z + 43) < 8 || places.some(p => Math.hypot(p.x - x, p.z - z) < 2.5)) continue; places.push({x, z, s: r(.8, 1.75), ry: r(0, 6.28)}) }
  far.traverse(o => { if (!o.isMesh || !/Boughs|Stand/.test(o.name)) return; const mat = o.material.clone(); mat.emissiveIntensity = 0; mat.color.set('#c3d2f0'); const mesh = new T.InstancedMesh(o.geometry, mat, places.length), M = new T.Matrix4(); places.forEach((p, i) => { M.makeRotationY(p.ry).scale(V(p.s, p.s * 1.12, p.s)).setPosition(p.x, snowHeight(p.x, p.z) - .62 * p.s, p.z); mesh.setMatrixAt(i, M) }); mesh.computeBoundingSphere(); mesh.name = 'forest'; scene.add(mesh) })
}
world.glows.push({p: V(0, 5.65, .1), size: 2.6, color: '#ffb455', a: .42, flicker: .5}); scene.add(halos(world.glows))

{ // Reflections for brass, glass and ice, taken from our own sky
  const pm = new T.PMREMGenerator(gl), s = new T.Scene(), d = sky(); s.add(d); for (const [x, y, z, c] of [[5, 1, 3, '#ff9a45'], [-5, 0, 2, '#ff8a3a'], [0, 2, -6, '#ffb060'], [2, -3, 1, '#33456e']]) { const b = new T.Mesh(new T.SphereGeometry(1.1), new T.MeshBasicMaterial({color: new T.Color(c).multiplyScalar(3)})); b.position.set(x, y, z); s.add(b) }
  scene.environment = pm.fromScene(s, .05, .1, 300).texture; scene.environmentIntensity = .6; pm.dispose()
}
if (tier.bloom) {
  const [{EffectComposer}, {RenderPass}, {UnrealBloomPass}, {OutputPass}] = await Promise.all(['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass'].map(n => import(`three/addons/postprocessing/${n}.js`)))
  composer = new EffectComposer(gl, new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, samples: 4})); composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom = new UnrealBloomPass(new T.Vector2(256, 256), .2, .5, 1)); composer.addPass(new OutputPass())
}
resize()

// ---- Cast and presents
scene.add(player.root, man.root)
player.pos.set(save.x, 0, save.z); player.yaw = save.yaw
const MAN = V(1.9, 0, 4.9); man.pos.copy(MAN); man.yaw = 0
const spots = [world.toWorld(world.houses[0], .9, -world.houses[0].d - .75), [7.75, 8.5], world.toWorld(world.houses[1], 3.45, -2.6)]
const presents = spots.map(([x, z], i) => { const p = makePresent(m, i); p.at = V(x, groundHeight(x, z), z); p.root.position.copy(p.at); p.root.rotation.y = i * 1.1; scene.add(p.root); p.found = save.found.includes(i); if (p.found) p.setOpen(1); return p })
const tally = $('#tally'); presents.forEach(p => { const i = document.createElement('i'); i.classList.toggle('found', p.found); tally.append(i) })

// ---- Interface
let captionTimer = 0
const say = (text, s = 4.6) => { $('#caption').textContent = text; $('#caption').classList.add('on'); captionTimer = s }
const sound = new Sound(); sound.on = save.sound
const soundButton = $('#sound'), qualityButton = $('#quality'), label = () => { soundButton.textContent = save.sound ? 'Sound on' : 'Sound off'; qualityButton.textContent = `Graphics: ${save.quality}` }; label()
soundButton.onclick = () => { save.sound = !save.sound; sound.toggle(save.sound); label(); store(); soundButton.blur() }
qualityButton.onclick = () => { const o = ['auto', 'low', 'medium', 'high']; save.quality = o[(o.indexOf(save.quality) + 1) % 4]; Object.assign(save, {x: player.pos.x, z: player.pos.z, yaw: player.yaw}); store(); label(); clearTimeout(qualityButton.t); qualityButton.t = setTimeout(() => { sessionStorage.snowfallResume = 1; location.reload() }, 1100) }

// ---- Scenes. Each one locks movement, frames a shot, then hands control back.
const controls = new Controls(canvas, $('#stick')); let playing = false, busy = false, shot = null, sitting = false, held = null, yaw = 0, pitch = .16, dist = 4.3, camDist = 4.3, idle = 0
const tmp = V(), dir = V(), target = V(0, 1.3, 14), ray = V()
async function approach(actor, x, z, face, seconds = .5) { const a = actor.pos.clone(), y0 = actor.yaw, d = Math.atan2(Math.sin(face - y0), Math.cos(face - y0)); for (let t = 0; t < 1;) { await wait(0); t = Math.min(1, t + frameDt / seconds); const e = t * t * (3 - 2 * t); actor.pos.x = lerp(a.x, x, e); actor.pos.z = lerp(a.z, z, e); actor.yaw = y0 + d * e } }
// Picks the first camera angle with nothing standing in the way
const clearYaw = (at, pitch, d, yaws) => { let best = yaws[0], far = -1; for (const y of yaws) { const f = rayHit(at, dir.set(Math.sin(y) * Math.cos(pitch), Math.sin(pitch), Math.cos(y) * Math.cos(pitch)), d + .5, world.colliders, .3, true); if (f > far + .05) { far = f; best = y } } return best }
const scenes = {
  async hello() { say(story.hello[save.met ? 1 + (Math.random() * 2 | 0) : 0], 5.5); save.met = true; store(); man.smile = 1; man.play('Laugh', {speed: .9}); const a = Math.atan2(man.pos.x - player.pos.x, man.pos.z - player.pos.z); await approach(player, player.pos.x, player.pos.z, a, .3); await player.play('Wave', {speed: 1.15}); man.smile = .35 },
  async hug() {
    let a = Math.atan2(man.pos.x - player.pos.x, man.pos.z - player.pos.z); const mx = (man.pos.x + player.pos.x) / 2, mz = (man.pos.z + player.pos.z) / 2, D = HUG / 2
    const near = Math.sin(yaw - a) >= 0 ? 1 : -1, mid = V(mx, 1.12, mz); shot = {yaw: clearYaw(mid, .1, 3.1, [1.35, 1.8, -1.35, -1.8, 1, 2.15, -1, -2.15].map(q => a + q * near)), pitch: .1, dist: 3.1, at: mid}
    await Promise.all([approach(player, mx - Math.sin(a) * D, mz - Math.cos(a) * D, a, .7), approach(man, mx + Math.sin(a) * D, mz + Math.cos(a) * D, a + Math.PI, .7)])
    player.smile = man.smile = 1; const both = [player.play('Hug', {speed: .8}), man.play('Hug', {speed: .8})]; await wait(1.1); sparks.burst(V(mx, 1.2, mz), 46, .9); sound.chime(); say(story.hug[save.hugs++ % 3]); store(); await Promise.all(both)
    await Promise.all([approach(player, mx - Math.sin(a) * .62, mz - Math.cos(a) * .62, a, .5), approach(man, mx + Math.sin(a) * .62, mz + Math.cos(a) * .62, a + Math.PI, .5)]); man.smile = .35; player.smile = 0
  },
  async follow() { save.follow = !save.follow; say(save.follow ? story.follow : story.wait); if (!save.follow) MAN.copy(man.pos); store(); man.play('Wave', {speed: 1.3}) },
  async present(i) {
    const p = presents[i], a = Math.atan2(p.at.x - player.pos.x, p.at.z - player.pos.z), X = p.at.x - Math.sin(a) * .62, Z = p.at.z - Math.cos(a) * .62; await approach(player, X, Z, a, .45)
    const away = Math.atan2(player.pos.x, player.pos.z); shot = {yaw: a + (Math.abs(Math.sin(a + .7 - away)) < Math.abs(Math.sin(a - .7 - away)) ? .7 : -.7), pitch: .2, dist: 2.7, at: V(X + Math.sin(a) * .2, p.at.y + 1.0, Z + Math.cos(a) * .2)}
    const pick = player.play('PickUp', {speed: 1.1}); await wait(1); held = {p, k: 0}; await pick
    const open = player.play('OpenPresent'); player.smile = 1; await wait(1.35); sound.chime(); sparks.burst(p.root.position.clone().add(V(0, .3, 0)), 60, 1); for (let t = 0; t < 1;) { await wait(0); t = Math.min(1, t + frameDt / .6); p.lid.visible = t < .98; p.setOpen(t * .5) } await open
    await note(i); held = null; p.lid.visible = true; p.setOpen(1); p.root.position.copy(p.at); p.found = true; save.found.push(i); tally.children[i].classList.add('found'); player.smile = 0; store()
    if (save.found.length === presents.length) { say(story.allFound, 7); man.smile = 1; save.finale = true; store(); for (let k = 0; k < 4; k++) { sparks.burst(V(0, 5.6, 0), 22, 2.4); await wait(.3) } }
  },
  async warm() { const f = world.spots.fire, a = Math.atan2(f.x - player.pos.x, f.z - player.pos.z); await approach(player, f.x - Math.sin(a) * 1.05, f.z - Math.cos(a) * 1.05, a); const mid = V(f.x - Math.sin(a) * .7, 1.05, f.z - Math.cos(a) * .7); shot = {yaw: clearYaw(mid, .2, 3.2, [.95, -.95, 1.3, -1.3, 1.7, -1.7].map(q => a + q)), pitch: .2, dist: 3.2, at: mid}; say(story.fire); player.smile = .7; await player.play('WarmHands', {speed: .85}); player.smile = 0 },
  async sit() { const s = world.spots.bench; await approach(player, s.x + Math.sin(s.ry) * SEAT, s.z + Math.cos(s.ry) * SEAT, s.ry, .6); shot = {yaw: s.ry + .62, pitch: .1, dist: 3.5, at: V(s.x + Math.sin(s.ry) * .6, .95, s.z + Math.cos(s.ry) * .6)}; player.play('Sit', {hold: true}); sitting = true; player.smile = .6; say(story.bench, 5.5); await wait(1.6) },
  async stand() { sitting = false; player.smile = 0; player.release(); const s = world.spots.bench; await wait(.35); await approach(player, s.x + Math.sin(s.ry) * .75, s.z + Math.cos(s.ry) * .75, s.ry, .4) }
}
const HUG = +(params.get('hug') || .56), SEAT = +(params.get('seat') || .2)
function note(i) { const n = $('#note'), s = story.presents[i]; n.querySelector('small').textContent = `Present ${save.found.length + 1} of ${presents.length}`; n.querySelector('h2').textContent = s.title; n.querySelector('p').textContent = s.text; n.hidden = false; const b = n.querySelector('button'); b.focus({preventScroll: true}); return new Promise(r => { b.onclick = () => { n.hidden = true; b.blur(); r() } }) }
async function act(name, arg) { if (busy) return; busy = true; showActions([]); try { await scenes[name](arg) } finally { busy = false; if (!sitting) shot = null } }

let shown = ''
function showActions(list) {
  const key = list.map(a => a.label).join('|'); if (key === shown) return; shown = key
  $('#actions').replaceChildren(...list.map((a, i) => { const b = document.createElement('button'); b.textContent = a.label; const k = document.createElement('kbd'); k.textContent = 'EQ'[i]; b.append(k); b.onclick = () => { b.blur(); act(a.name, a.arg) }; return b })); actions = list
}
let actions = []
function findActions() {
  if (sitting) return [{label: 'Stand up', name: 'stand'}]
  const p = player.pos; const i = presents.findIndex(q => !q.found && Math.hypot(q.at.x - p.x, q.at.z - p.z) < 1.45); if (i >= 0) return [{label: 'Open the present', name: 'present', arg: i}]
  if (Math.hypot(man.pos.x - p.x, man.pos.z - p.z) < 1.9) return save.met ? [{label: 'Hug', name: 'hug'}, {label: save.follow ? 'Wait here' : 'Walk with me', name: 'follow'}] : [{label: 'Say hello', name: 'hello'}]
  const b = world.spots.bench; if (Math.hypot(b.x + Math.sin(b.ry) * .5 - p.x, b.z + Math.cos(b.ry) * .5 - p.z) < 1) return [{label: 'Sit down', name: 'sit'}]
  const f = world.spots.fire; if (Math.hypot(f.x - p.x, f.z - p.z) < 1.8) return [{label: 'Warm your hands', name: 'warm'}]
  return []
}

// ---- Frame
let time = 0, frameDt = 1 / 60, lastFoot = 0, waved = false, hint = 3, saveTimer = 0
const settle = (a, dt) => { a.pos.y = damp(a.pos.y, groundHeight(a.pos.x, a.pos.z), 14, dt) }
function movePlayer(dt, input) {
  const l = Math.hypot(controls.x, controls.y), goal = busy || sitting || !playing ? 0 : l * (controls.run ? 3.9 : 1.75); player.speed = damp(player.speed, goal, goal > player.speed ? 7 : 11, dt); if (player.speed < .02) player.speed = 0
  if (goal > .05) { player.turn(Math.atan2(controls.x, controls.y) + yaw, 11, dt); idle = 0; if (performance.now() - controls.lastLook > 1400) yaw += Math.sin(player.yaw - yaw + Math.PI) * dt * .55 * l } else idle += dt
  if (player.speed && !busy) { const x = player.pos.x, z = player.pos.z; player.pos.x += Math.sin(player.yaw) * player.speed * dt; player.pos.z += Math.cos(player.yaw) * player.speed * dt; if (collide(player.pos, .3, world.colliders)) player.speed = Math.min(player.speed, Math.hypot(player.pos.x - x, player.pos.z - z) / dt + .3); const dx = player.pos.x - man.pos.x, dz = player.pos.z - man.pos.z, d = Math.hypot(dx, dz) || .01; if (d < .72) { player.pos.x = man.pos.x + dx / d * .72; player.pos.z = man.pos.z + dz / d * .72 } }
  if (idle > 11 && !busy && !sitting && playing) { idle = 0; player.play('ColdIdle') } if (goal > .05 && player.shot?.name === 'ColdIdle') player.release()
  const step = Math.floor(player.phase * 2); if (player.speed > .5 && step !== lastFoot) { const y = snowHeight(player.pos.x, player.pos.z), deep = y > .06, s = step ? .13 : -.13; sound.step(deep, player.speed > 2.6); if (deep) { const X = player.pos.x + Math.cos(player.yaw) * s, Z = player.pos.z - Math.sin(player.yaw) * s; prints.add(X, snowHeight(X, Z) + .012, Z, player.yaw) } } lastFoot = step
}
function moveMan(dt) {
  const dx = player.pos.x - man.pos.x, dz = player.pos.z - man.pos.z, d = Math.hypot(dx, dz); let goal = 0, face = Math.atan2(dx, dz)
  if (!busy) {
    let gx = dx, gz = dz, gd = d, stop = 1.75; if (!save.follow) { gx = MAN.x - man.pos.x; gz = MAN.z - man.pos.z; gd = Math.hypot(gx, gz); stop = .25 }
    if (gd > stop + (man.speed ? 0 : .7)) { goal = clamp((gd - stop) * 1.5, .9, 4.2); face = Math.atan2(gx, gz); const o = man.pos.x * Math.sin(face) + man.pos.z * Math.cos(face), side = man.pos.x * Math.cos(face) - man.pos.z * Math.sin(face); if (o < 0 && -o < gd && Math.abs(side) < 2.4 && Math.hypot(man.pos.x, man.pos.z) < 5) face += (side >= 0 ? 1 : -1) * .85 }
    if (d < 7 || goal) man.turn(face, goal ? 8 : 4, dt)
    if (playing && !waved && d < 7.5 && !save.follow) { waved = true; man.play('Wave'); man.smile = .8; if (!save.met) say(story.greet, 5) }
  }
  man.speed = damp(man.speed, goal, 8, dt); if (man.speed < .03) man.speed = 0
  if (man.speed && !busy) { man.pos.x += Math.sin(man.yaw) * man.speed * dt; man.pos.z += Math.cos(man.yaw) * man.speed * dt; collide(man.pos, .3, world.colliders) }
  man.pickLevel(cam.position.distanceTo(man.pos)); if (!busy && !man.shot) man.smile = damp(man.smile, d < 4 ? .5 : .1, 2, dt)
}
function moveCamera(dt, input) {
  if (!playing) { const a = 0.32 + Math.sin(time * .07) * .3; cam.position.set(Math.sin(a) * 13.2, 2.5 + Math.sin(time * .11) * .3, Math.cos(a) * 13.2); cam.lookAt(-.4, 2.5, 0); return }
  yaw -= input.lookX * .0052; pitch = clamp(pitch + input.lookY * .0036, -.12, .95); dist = clamp(dist + input.zoom, 2.4, 7)
  let Y = yaw, P = pitch, D = dist * (cam.aspect < 1 ? 1.12 : 1); tmp.set(player.pos.x, player.pos.y + 1.28, player.pos.z)
  if (shot) { const k = 1 - Math.exp(-3 * dt); yaw += Math.atan2(Math.sin(shot.yaw - yaw), Math.cos(shot.yaw - yaw)) * k; pitch = lerp(pitch, shot.pitch, k); Y = yaw; P = pitch; D = shot.dist * (cam.aspect < 1 ? 1.25 : 1); tmp.copy(shot.at) }
  target.x = damp(target.x, tmp.x, shot ? 4 : 12, dt); target.y = damp(target.y, tmp.y, 7, dt); target.z = damp(target.z, tmp.z, shot ? 4 : 12, dt)
  dir.set(Math.sin(Y) * Math.cos(P), Math.sin(P), Math.cos(Y) * Math.cos(P)); const free = rayHit(target, dir, D, world.colliders); camDist = free < camDist ? damp(camDist, free, 26, dt) : damp(camDist, free, 3.2, dt); camDist = Math.min(camDist, free + .12)
  cam.position.copy(target).addScaledVector(dir, Math.max(.7, camDist)); cam.position.y = Math.max(cam.position.y, snowHeight(cam.position.x, cam.position.z) + .28); cam.lookAt(target)
  player.root.visible = camDist > .95
}
function updateLights(dt) {
  const near = world.lights.map(s => ({s, d: s.p.distanceTo(playing ? player.pos : target) / (s.fire ? 1.5 : 1)})).sort((a, b) => a.d - b.d).slice(0, lamps.length).map(q => q.s)
  for (const q of lamps) { if (q.source && !near.includes(q.source)) { q.k = damp(q.k, 0, 7, dt); if (q.k < .03) q.source = null } else if (!q.source) { const s = near.find(n => !lamps.some(o => o.source === n)); if (s) { q.source = s; q.l.position.copy(s.p); q.k = 0 } } else q.k = damp(q.k, 1, 5, dt)
    if (q.source) { const f = q.source.flicker; q.l.intensity = q.k * q.source.power * 6 * (1 + Math.sin(time * 9 + f) * .07 + Math.sin(time * 15.3 + f * 2) * .06) } else q.l.intensity = 0 }
  const c = playing ? player.pos : V(); moon.target.position.set(Math.round(c.x * 4) / 4, 0, Math.round(c.z * 4) / 4); moon.position.copy(moon.target.position).addScaledVector(moonDir, 1.6)
  fill.position.copy(cam.position); fill.target.position.copy(target); treeLight.intensity = 26 + Math.sin(time * 1.7) * 2; twinkle.emissiveIntensity = (save.finale ? 7 : 4.6) + Math.sin(time * 2.3) * 1.4 + Math.sin(time * 5.1) * .8
}
function step(dt) {
  frameDt = dt; time += dt; const input = controls.read()
  for (let i = timers.length; i--;) if ((timers[i].t -= dt) <= 0) timers.splice(i, 1)[0].r()
  if (playing && !busy) { const list = findActions(); showActions(list); for (const [k, i] of [['KeyE', 0], ['KeyQ', 1]]) if (input.press.has(k) && list[i]) { act(list[i].name, list[i].arg); break } }
  movePlayer(dt, input); moveMan(dt); settle(player, dt); settle(man, dt); player.update(dt); man.update(dt)
  if (held) { held.k = Math.min(1, held.k + dt * 4); player.root.updateMatrixWorld(true); player.hands(tmp); player.forward(ray, 0); tmp.x += Math.sin(player.yaw) * .13; tmp.z += Math.cos(player.yaw) * .13; tmp.y -= held.p.h * .62; held.p.root.position.lerp(tmp, held.k); held.p.root.rotation.y = player.yaw }
  moveCamera(dt, input); updateLights(dt)
  if (trees.length > 1) { const d = Math.hypot(cam.position.x, cam.position.z), i = trees.length === 3 ? (d < 8 ? 0 : d < 17 ? 1 : 2) : d < 13 ? 0 : 1; trees.forEach((t, k) => { t.visible = k === i }) }
  if ((hint -= dt) < 0) { hint = 3.4; for (const p of presents) if (!p.found && p !== held?.p) sparks.burst(p.at.clone().add(V(0, .35, 0)), 5, .35) }
  if (captionTimer > 0 && (captionTimer -= dt) <= 0) $('#caption').classList.remove('on')
  if (playing && (saveTimer += dt) > 5 && !busy && !sitting) { saveTimer = 0; Object.assign(save, {x: player.pos.x, z: player.pos.z, yaw: player.yaw}); store() }
  const f = world.spots.fire; sound.update(time, Math.hypot(player.pos.x - f.x, player.pos.z - f.z)); tick(time, gl.domElement.height, cam.fov, cam, snow); dome.position.copy(cam.position)
}
const render = () => composer ? composer.render() : gl.render(scene, cam)
let last = 0
function frame(now) { requestAnimationFrame(frame); if (document.hidden) { last = now; return } const ms = now - last; last = now; step(Math.min(.05, ms / 1000)); render(); if (playing && document.visibilityState === 'visible') governor.frame(ms) }

function begin(withSound) { playing = true; yaw = player.yaw + Math.PI; pitch = .14; target.set(player.pos.x, 1.28, player.pos.z); intro.classList.add('gone'); setTimeout(() => { intro.hidden = true }, 1200); $('#hud').hidden = false; if (withSound) sound.start() }
collide(player.pos, .3, world.colliders); step(1 / 60); render()
start.disabled = false; start.firstElementChild.textContent = save.met ? 'Return to the village' : story.begin
$('#intro small').textContent = matchMedia('(pointer:coarse)').matches ? 'Left thumb to walk, swipe to look around' : 'WASD to walk, Shift to run, drag to look, E to interact'
start.onclick = () => begin(true)
if (sessionStorage.snowfallResume) { delete sessionStorage.snowfallResume; begin(false); addEventListener('pointerdown', () => sound.start(), {once: true}) }
addEventListener('visibilitychange', () => { if (document.hidden) { store(); sound.ctx?.suspend() } else if (playing) sound.ctx?.resume() })
if (params.has('debug')) window.snowfall = {T, scene, cam, gl, player, man, world, presents, save, act, controls, governor, begin, tier, step, render, view(y, p, d) { yaw = y; pitch = p; dist = d; camDist = d }, look(px, py, pz, x, y, z) { cam.position.set(px, py, pz); cam.lookAt(x, y, z); tick(time, gl.domElement.height, cam.fov, cam, snow) }, get state() { return {busy, sitting, actions: actions.map(a => a.label), yaw, camDist, caption: $('#caption').textContent} }}
if (!params.has('manual')) requestAnimationFrame(frame)
document.documentElement.dataset.ready = '1'
