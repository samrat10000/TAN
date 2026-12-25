import * as T from 'three'
import {TIERS, firstTier, Governor} from './quality.js'
import {loadMaterials} from './materials.js'
import {buildVillage, groundHeight, snowHeight, collide, rayHit} from './village.js'
import {sky, setNight, snowfall, halos, smoke, flames, Sparkles, Footprints, tick} from './effects.js'
import {Actor, assetLoader, loadModel, shareMaterials} from './actors.js'
import {Controls} from './controls.js'
import {makePresent} from './presents.js'
import {Music, readLink} from './music.js'
import {Sound} from './sound.js'
import {V, random} from './build.js'
import {findRoom, makeRoom, linkFor, relayReady, Link, Track, DELAY} from './net.js'
import story from './story.js'

const $ = q => document.querySelector(q), {damp, clamp, lerp} = T.MathUtils, params = new URLSearchParams(location.search)
const wait = s => new Promise(r => timers.push({t: s, r})), timers = []

// ---- Saved progress
const KEY = 'snowfall.v1'
const save = {found: [], met: false, follow: false, hugs: 0, sound: true, volume: 70, quality: 'auto', sky: 'night', x: 0, z: 14.4, yaw: Math.PI, room: '', together: []}
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch { /* private mode: play without saving */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* see above */ } }

let seat = findRoom(), net = null, role = 'woman', pairing = false
const online = relayReady(), track = new Track()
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
const ambient = new T.HemisphereLight('#8ea9ea', '#4a4460', 1.25); scene.add(ambient)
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
// Until we know who you are, both characters need their close-up level
const both = [...new Set([...tier.player, ...tier.man])].sort(), detail = who => seat ? seat.role === who ? tier.player : tier.man : both
const [woman, man, lanternFile, ...firs] = await Promise.all([Actor.load(loader, 'woman', detail('woman')), Actor.load(loader, 'man', detail('man')), loadModel(loader, 'prop_lantern_wall', 0), ...levels.map(l => loadModel(loader, 'square_fir', l))])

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
  scene.environment = pm.fromScene(s, .05, .1, 300).texture; pm.dispose()
}
// Night leaves the village to its own lights. Dusk is the softer, brighter evening.
let glow = 1
function paintSky() {
  const n = save.sky !== 'dusk'; setNight(n ? 1 : 0); scene.fog.color.set(n ? '#060a18' : '#33497c'); scene.fog.density = n ? .013 : .0165; scene.environmentIntensity = n ? .13 : .6
  ambient.intensity = n ? .24 : 1.25; moon.intensity = n ? .16 : 1.75; fill.intensity = n ? .62 : 1.05; glow = n ? 1.7 : 1
  for (const l of lamps) l.l.distance = n ? 10 : 7.5; treeLight.distance = n ? 17 : 13
  scene.traverse(o => { if (!o.isMesh) return; if (o.name === 'mountains') o.material.color.setScalar(n ? .07 : 1); else if (o.material.lightMap) { o.userData.warm ??= o.material.lightMapIntensity; o.material.lightMapIntensity = o.userData.warm * (n ? 1.35 : 1) } })
}
paintSky()
if (tier.bloom) {
  const [{EffectComposer}, {RenderPass}, {UnrealBloomPass}, {OutputPass}] = await Promise.all(['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass'].map(n => import(`three/addons/postprocessing/${n}.js`)))
  composer = new EffectComposer(gl, new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, samples: 4})); composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom = new UnrealBloomPass(new T.Vector2(256, 256), .2, .5, 1)); composer.addPass(new OutputPass())
}
resize()

// ---- Cast and presents
let player = woman, pal = man; scene.add(woman.root, man.root)
player.pos.set(save.x, 0, save.z); player.yaw = save.yaw
const MAN = V(1.9, 0, 4.9); pal.pos.copy(MAN); pal.yaw = 0
const spots = [world.toWorld(world.houses[0], .9, -world.houses[0].d - .75), [7.75, 8.5], world.toWorld(world.houses[1], 3.45, -2.6), world.toWorld(world.houses[2], -1.2, -6.2), world.toWorld(world.houses[4], 3.6, -2.4), world.toWorld(world.houses[3], 1.5, -6.4), [-3.3, 16.6], [-12.3, 10.6]]
const presents = spots.map(([x, z], i) => { const p = makePresent(m, i); p.at = V(x, groundHeight(x, z), z); p.root.position.copy(p.at); p.root.rotation.y = i * 1.1; scene.add(p.root); p.found = false; return p })
let found = []
const tally = $('#tally'); presents.forEach((p, i) => { const b = document.createElement('button'); b.setAttribute('aria-label', `Present ${i + 1}`); b.innerHTML = '<svg viewBox="0 0 48 48"><path class="box" d="M7 20.500C18 19.500 31 19.500 41 20.500V27H38.500L38 43C28 44 19 44 10 43L9.500 27H7Z"/><path class="bow" d="M21.500 20V43.500H26.500V20ZM24 19.500C10 20 10 6 17 7 21 8 23 14 24 19.500ZM24 19.500C38 20 38 6 31 7 27 8 25 14 24 19.500Z"/></svg>'; b.onclick = () => { b.blur(); if (p.found && !busy && $('#note').hidden) { openPage(null); note(i) } }; tally.append(b) })
const rest = p => { p.root.position.copy(p.at); p.lid.visible = true; p.setOpen(p.found ? 1 : 0) }
function markFound(i) { const p = presents[i]; if (!p) return; p.found = true; if (!found.includes(i)) found.push(i); tally.children[i].classList.add('found') }
function useFound(list) { found = list; presents.forEach((p, i) => { p.found = false; tally.children[i].classList.remove('found'); if (list.includes(i)) markFound(i); rest(p) }) }
useFound(save.found)

// ---- Interface
let captionTimer = 0
const say = (text, s = 4.6) => { $('#caption').textContent = text; $('#caption').classList.add('on'); captionTimer = s }
const sound = new Sound(); sound.on = save.sound
// A row of choices, one of them chosen
function choices(tag, title, options, value, pick) {
  const box = $(tag); box.previousElementSibling.textContent = title
  box.replaceChildren(...Object.entries(options).map(([k, text]) => { const b = document.createElement('button'); b.textContent = text; b.value = k; b.setAttribute('aria-pressed', k === value()); b.onclick = () => { b.blur(); if (k === value()) return; pick(k); store(); for (const o of box.children) o.setAttribute('aria-pressed', o.value === value()) }; return b }))
}
choices('#sound', story.settings.sounds, {on: story.settings.on, off: story.settings.off}, () => save.sound ? 'on' : 'off', k => { save.sound = k === 'on'; sound.toggle(save.sound) })
choices('#sky', story.settings.sky, story.settings.skies, () => save.sky, k => { save.sky = k; paintSky() })
choices('#quality', story.settings.graphics, story.settings.levels, () => save.quality, k => { save.quality = k; Object.assign(save, {x: player.pos.x, z: player.pos.z, yaw: player.yaw}); setTimeout(() => { sessionStorage.snowfallResume = net ? 'together' : 'alone'; location.reload() }, 500) })

// ---- A song for both
const music = new Music($('#player'), {share: m => net?.send({t: 'music', ...m}), problem: k => { say(story.music[k], 6); if (k === 'tap') openPage('menu'); $('#music .hint').textContent = story.music[k] }, active: on => { sound.hush(on); $('#songtools').hidden = !music.v; $('#music .hint').textContent = story.music.hint } }); music.loud(save.volume)
const songForm = $('#music'), songLink = $('#link'), volume = $('#volume'), touch = matchMedia('(pointer:coarse)').matches; songForm.querySelector('h3').textContent = story.music.title; songForm.querySelector('.hint').textContent = story.music.hint; songForm.querySelector('[type=submit]').textContent = story.music.play; $('#stopsong').textContent = story.music.stop; songForm.querySelector('label').textContent = story.music.volume; songLink.placeholder = 'youtu.be/…'; volume.value = save.volume
volume.oninput = () => { save.volume = +volume.value; music.loud(save.volume); store() }

// ---- Pages: settings and letters fill the screen. The phone's own back gesture closes them.
const pages = {menu: $('#menu'), chat: $('#chat')}; let page = null, covered = false, coverTimer = 0
function showPage(name) {
  page = name; for (const k in pages) { pages[k].classList.toggle('on', k === name); pages[k].inert = k !== name } document.activeElement?.blur?.()
  clearTimeout(coverTimer); covered = false; if (name) coverTimer = setTimeout(() => { covered = true }, 450); controls.keys.clear()
  if (name === 'chat') { $('#toasts').replaceChildren(); $('#log').scrollTop = 1e6; if (!touch && net) words.focus({preventScroll: true}) }
}
function openPage(name) { if (name === page) return; if (name && !page) history.pushState({page: 1}, ''); else if (!name && history.state?.page) return history.back(); showPage(name) }
addEventListener('popstate', () => { if (page) showPage(null) })
const words = $('#words'), menu = pages.menu
menu.querySelector('h2').textContent = story.settings.title; $('#tally').previousElementSibling.textContent = story.settings.presents; for (const b of document.querySelectorAll('.back span')) b.textContent = story.settings.back
$('#menuopen').onclick = () => openPage('menu'); $('#chatopen').onclick = () => openPage('chat'); $('#menuclose').onclick = $('#chatclose').onclick = () => openPage(null)
addEventListener('keydown', e => { if (e.key === 'Escape' && page) openPage(null); else if (e.key === 'Enter' && playing && !page && document.activeElement === document.body && $('#note').hidden) { e.preventDefault(); openPage('chat') } })
// Keep the writing line above the phone keyboard
visualViewport?.addEventListener('resize', () => { const v = visualViewport, small = innerHeight - v.height > 80; pages.chat.style.height = small ? v.height + 'px' : ''; if (small) scrollTo(0, 0); $('#log').scrollTop = 1e6 })
$('.petals').append(...Array.from({length: 9}, (_, i) => { const p = document.createElement('i'); p.style.cssText = `left:${(i * 37 + 9) % 97}%;animation-duration:${11 + i * 1.7 % 7}s;animation-delay:${-i * 2.3}s;scale:${.7 + i % 4 * .16}`; return p }))
songForm.onsubmit = e => { e.preventDefault(); const s = readLink(songLink.value); if (!s) { $('#music .hint').textContent = story.music.bad; return }; songLink.value = ''; songLink.blur(); music.choose(s.v, s.p) }
$('#stopsong').onclick = () => music.choose('')

// ---- Scenes. Each one locks movement, frames a shot, then hands control back.
const controls = new Controls(canvas, $('#stick')); let playing = false, busy = false, shot = null, sitting = false, asking = null, claiming = null, yaw = 0, pitch = .16, dist = 4.3, camDist = 4.3, idle = 0
const holds = new Map(), tmp = V(), dir = V(), target = V(0, 1.3, 14), ray = V()
async function approach(actor, x, z, face, seconds = .5) { const a = actor.pos.clone(), y0 = actor.yaw, d = Math.atan2(Math.sin(face - y0), Math.cos(face - y0)); for (let t = 0; t < 1;) { await wait(0); t = Math.min(1, t + frameDt / seconds); const e = t * t * (3 - 2 * t); actor.pos.x = lerp(a.x, x, e); actor.pos.z = lerp(a.z, z, e); actor.yaw = y0 + d * e } }
// Picks the first camera angle with nothing standing in the way
const clearYaw = (at, pitch, d, yaws) => { let best = yaws[0], far = -1; for (const y of yaws) { const f = rayHit(at, dir.set(Math.sin(y) * Math.cos(pitch), Math.sin(pitch), Math.cos(y) * Math.cos(pitch)), d + .5, world.colliders, .3, true); if (f > far + .05) { far = f; best = y } } return best }
const scenes = {
  async hello() { say(story.hello[save.met ? 1 + (Math.random() * 2 | 0) : 0], 5.5); save.met = true; store(); pal.smile = 1; pal.play('Laugh', {speed: .9}); const a = Math.atan2(pal.pos.x - player.pos.x, pal.pos.z - player.pos.z); await approach(player, player.pos.x, player.pos.z, a, .3); await perform('Wave', {speed: 1.15}); pal.smile = .35 },
  // a: direction from me to my partner. Online, both phones run this same scene from the same plan.
  async hug(plan) {
    plan ||= {a: Math.atan2(pal.pos.x - player.pos.x, pal.pos.z - player.pos.z), x: (pal.pos.x + player.pos.x) / 2, z: (pal.pos.z + player.pos.z) / 2}
    if (net && !plan.agreed) { plan = await askHug(plan); if (!plan) return say(story.together.busy) }
    const {a, x: mx, z: mz} = plan, D = HUG / 2; pairing = true
    const near = Math.sin(yaw - a) >= 0 ? 1 : -1, mid = V(mx, 1.12, mz); shot = {yaw: clearYaw(mid, .1, 3.1, [1.35, 1.8, -1.35, -1.8, 1, 2.15, -1, -2.15].map(q => a + q * near)), pitch: .1, dist: 3.1, at: mid}
    await Promise.all([approach(player, mx - Math.sin(a) * D, mz - Math.cos(a) * D, a, .7), approach(pal, mx + Math.sin(a) * D, mz + Math.cos(a) * D, a + Math.PI, .7)])
    player.smile = pal.smile = 1; const both = [player.play('Hug', {speed: .8}), pal.play('Hug', {speed: .8})]; await wait(1.1); sparks.burst(V(mx, 1.2, mz), 46, .9); sound.chime(); { const lines = net ? story.together.hug : story.hug; say(lines[save.hugs++ % lines.length]) } store(); await Promise.all(both)
    await Promise.all([approach(player, mx - Math.sin(a) * .62, mz - Math.cos(a) * .62, a, .5), approach(pal, mx + Math.sin(a) * .62, mz + Math.cos(a) * .62, a + Math.PI, .5)]); pal.smile = .35; player.smile = 0; pairing = false; rejoin()
  },
  async follow() { save.follow = !save.follow; say(save.follow ? story.follow : story.wait); if (!save.follow) MAN.copy(pal.pos); store(); pal.play('Wave', {speed: 1.3}) },
  async present(i) {
    if (net && !await claim(i)) return say(net.up ? story.together.taken : story.together.lost)
    const p = presents[i], a = Math.atan2(p.at.x - player.pos.x, p.at.z - player.pos.z), X = p.at.x - Math.sin(a) * .62, Z = p.at.z - Math.cos(a) * .62; await approach(player, X, Z, a, .45)
    const away = Math.atan2(player.pos.x, player.pos.z); shot = {yaw: a + (Math.abs(Math.sin(a + .7 - away)) < Math.abs(Math.sin(a - .7 - away)) ? .7 : -.7), pitch: .2, dist: 2.7, at: V(X + Math.sin(a) * .2, p.at.y + 1.0, Z + Math.cos(a) * .2)}
    const pick = perform('PickUp', {speed: 1.1}); await wait(1); net?.send({t: 'take', i}); holds.set(player, {p, k: 0}); await pick
    const open = perform('OpenPresent'); player.smile = 1; await wait(1.35); net?.send({t: 'lid', i}); await liftLid(p); await open
    await note(i); holds.delete(player); markFound(i); rest(p); player.smile = 0; store(); net?.send({t: 'found', i}); if (found.length === presents.length) finale()
  },
  async warm() { const f = world.spots.fire, a = Math.atan2(f.x - player.pos.x, f.z - player.pos.z); await approach(player, f.x - Math.sin(a) * 1.05, f.z - Math.cos(a) * 1.05, a); const mid = V(f.x - Math.sin(a) * .7, 1.05, f.z - Math.cos(a) * .7); shot = {yaw: clearYaw(mid, .2, 3.2, [.95, -.95, 1.3, -1.3, 1.7, -1.7].map(q => a + q)), pitch: .2, dist: 3.2, at: mid}; say(story.fire); player.smile = .7; await perform('WarmHands', {speed: .85}); player.smile = 0 },
  async sit() { const s = world.spots.bench, q = side(); await approach(player, s.x + Math.sin(s.ry) * SEAT + Math.cos(s.ry) * q, s.z + Math.cos(s.ry) * SEAT - Math.sin(s.ry) * q, s.ry, .6); shot = {yaw: s.ry + .62, pitch: .1, dist: 3.5, at: V(s.x + Math.sin(s.ry) * .6, .95, s.z + Math.cos(s.ry) * .6)}; perform('Sit', {hold: true}); sitting = true; player.smile = .6; say(story.bench, 5.5); await wait(1.6) },
  async stand() { sitting = false; player.smile = 0; letGo(); const s = world.spots.bench, q = side(); await wait(.35); await approach(player, s.x + Math.sin(s.ry) * .75 + Math.cos(s.ry) * q, s.z + Math.cos(s.ry) * .75 - Math.sin(s.ry) * q, s.ry, .4) }
}
const HUG = +(params.get('hug') || .56), SEAT = +(params.get('seat') || .2)
const side = () => net ? role === 'man' ? -.4 : .4 : 0
const perform = (name, o = {}) => { net?.send({t: 'a', n: name, v: o.speed || 1, h: o.hold ? 1 : 0}); return player.play(name, o) }
const letGo = () => { net?.send({t: 'r'}); player.release() }
async function liftLid(p) { sound.chime(); sparks.burst(p.root.position.clone().add(V(0, .3, 0)), 60, 1); for (let t = 0; t < 1;) { await wait(0); t = Math.min(1, t + frameDt / .6); p.lid.visible = t < .98; p.setOpen(t * .5) } }
async function finale() { say(story.allFound, 7); pal.smile = 1; for (let k = 0; k < 4; k++) { sparks.burst(V(0, 5.6, 0), 22, 2.4); await wait(.3) } }

// ---- Small gestures, any time
const heart = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ff6f7d'; g.shadowColor = '#ff9a7a'; g.shadowBlur = 8; g.beginPath(); g.moveTo(32, 54); g.bezierCurveTo(4, 34, 10, 10, 24, 12); g.quadraticCurveTo(30, 13, 32, 21); g.quadraticCurveTo(34, 13, 40, 12); g.bezierCurveTo(54, 10, 60, 34, 32, 54); g.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t })()
const hearts = Array.from({length: 10}, () => { const h = new T.Sprite(new T.SpriteMaterial({map: heart, transparent: true, depthWrite: false, fog: false, toneMapped: false})); h.visible = false; h.t = 0; scene.add(h); return h })
function sendHearts(actor) { hearts.filter(h => !h.visible).slice(0, 5).forEach((h, i) => { h.visible = true; h.t = -i * .22; h.from = V(actor.pos.x, actor.pos.y + 1.75, actor.pos.z); h.sway = i * 2.1 }) }
function moveHearts(dt) { for (const h of hearts) if (h.visible) { h.t += dt; const k = Math.max(0, h.t / 2); if (k >= 1) { h.visible = false; continue } h.position.set(h.from.x + Math.sin(h.sway + k * 4) * .22, h.from.y + k * 1.1, h.from.z + Math.cos(h.sway + k * 3) * .12); h.scale.setScalar(.24 * Math.min(1, k * 6)); h.material.opacity = 1 - k ** 3 } }
const EMOTES = ['Wave', 'Laugh', 'Heart']
function emote(name) { if (busy || sitting && name !== 'Heart' || !playing) return; if (name === 'Heart') sendHearts(player); else perform(name) }
// ---- Chat: tap an icon to send it at once, or write a line
const isIcon = t => story.chat.icons.includes(t) || /^\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]*$/u.test(t) && t.length < 16
const asSticker = t => t[0] === ':' && Object.hasOwn(story.chat.stickers, t.slice(1)) ? t.slice(1) : null
const stickerImage = (name, who) => { const img = new Image(224, 224); img.src = `game/ui/stickers/${name === 'hug' ? 'us' : who === 'man' ? 'him' : 'her'}_${name}.webp`; img.alt = story.chat.stickers[name]; img.draggable = false; return img }
function letter(text, mine) { const p = document.createElement('p'), s = asSticker(text), from = mine === (role === 'man') ? 'man' : 'woman'; if (s) { p.className = 'sticker'; p.append(stickerImage(s, from)) } else { p.textContent = text; if (isIcon(text)) p.className = 'big' } p.classList.toggle('mine', mine); return p }
const emptyLog = () => { const p = document.createElement('p'); p.className = 'empty'; p.textContent = story.chat.empty; $('#log').replaceChildren(p) }; emptyLog()
function toast(text, mine) {
  const log = $('#log'), box = $('#toasts'); log.querySelector('.empty')?.remove(); log.append(letter(text, mine)); while (log.children.length > 60) log.firstChild.remove(); log.scrollTop = 1e6
  if (!mine) sound.chime(); if (mine || page === 'chat') return
  const p = letter(text, mine); box.append(p); while (box.children.length > (asSticker(text) ? 1 : 3)) box.firstChild.remove(); setTimeout(() => p.remove(), 6500)
}
const LOVING = ['❤️', '😘', '🥰', ':love', ':hug']
let hint1 = 0
function chatSend(text) {
  text = text.trim().slice(0, 120); if (!text) return false
  if (net && !(net.peer && net.send({t: 'c', m: text}))) { words.placeholder = story.chat.nobody; clearTimeout(hint1); hint1 = setTimeout(() => { words.placeholder = story.chat.placeholder }, 3500); return false }
  toast(text, true); if (LOVING.includes(text)) emote('Heart'); else if (text === '😂' || text === ':laugh') emote('Laugh'); else if (text === '👋' || text === ':wave') emote('Wave'); return true
}
function layStickers() { $('#stickers').replaceChildren(...Object.keys(story.chat.stickers).map(n => { const b = document.createElement('button'); b.type = 'button'; b.append(stickerImage(n, role)); b.onclick = () => { b.blur(); chatSend(':' + n) }; return b })) }
$('#emoji').append(...story.chat.icons.map(t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { b.blur(); chatSend(t) }; return b }))
words.placeholder = story.chat.placeholder; $('#write button').textContent = story.chat.send
$('#write').onsubmit = e => { e.preventDefault(); if (chatSend(words.value)) words.value = '' }


// ---- Playing together
const invite = $('#invite'), err = {x: 0, z: 0}
let greeted = false, sent = '', sentAt = 0, heardAt = 0
const seconds = s => new Promise(r => setTimeout(r, s * 1000))
async function askHug(plan) { const reply = new Promise(r => { asking = r }); if (!net.peer || !net.send({t: 'hug', a: plan.a, x: plan.x, z: plan.z})) { asking = null; return null } const r = await Promise.race([reply, seconds(2.5)]); asking = null; return r === true ? {...plan, agreed: true} : r || null }
async function claim(i) { const reply = new Promise(r => { claiming = r }); if (!net.send({t: 'claim', i})) { claiming = null; return false } const ok = await Promise.race([reply, seconds(4)]); claiming = null; return !!ok }
// Glide from where the shared scene left my partner to where they say they are
function rejoin() { if (!net) return; const s = track.sample(performance.now()); if (s) { err.x = pal.pos.x - s.x; err.z = pal.pos.z - s.z } }
function status() {
  const t = story.together, words = !net || net.peer ? '' : net.moved ? t.moved : !net.up ? t.lost : role === 'man' ? t.invite : t.waiting
  invite.hidden = !words; invite.textContent = words; invite.disabled = !!net && (!net.up || role !== 'man'); pal.root.visible = !net || net.peer
  $('#together').hidden = !net?.peer; $('#together').textContent = t.both[role]; $('#chat h2').textContent = !net ? story.chat.alone : role === 'man' ? story.chat.toHer : story.chat.toHim
}
invite.onclick = async () => { invite.blur(); const url = linkFor(seat.room, 'woman'); try { if (matchMedia('(pointer:coarse)').matches && navigator.share) await navigator.share({title: story.title, url}); else { await navigator.clipboard.writeText(url); say(story.together.copied) } } catch (e) { if (e.name !== 'AbortError') prompt(story.together.copy, url) } }
function putDown() { const h = holds.get(pal); if (h) { holds.delete(pal); rest(h.p) } }
function announce() { sent = ''; if (sitting) net.send({t: 'a', n: 'Sit', v: 1, h: 1}) }
const later = f => setTimeout(f, DELAY)
function receive(m) {
  const p = presents[m.i]
  if (m.t !== 'out' && m.t !== 'lost') heardAt = performance.now()
  if (m.t === 'p') { if (!net.peer) { net.peer = true; track.clear(); announce(); say(story.together.here) } track.push(m, performance.now()) }
  else if (m.t === 'hi') { for (const i of found) if (!m.found.includes(i)) net.send({t: 'found', i}); m.found.forEach(i => { if (presents[i] && !presents[i].found) { markFound(i); rest(presents[i]) } }); store(); track.clear(); if (m.music) music.set(m.music); else if (music.v) net.send({t: 'music', ...music.state}); if (m.peer) { announce(); say(story.together.here) } else if (!greeted) { if (role === 'man') openPage('menu'); else say(story.together.waiting) } greeted = true }
  else if (m.t === 'in') { track.clear(); announce(); sound.chime(); say(role === 'man' ? story.together.sheCame : story.together.heCame) }
  else if (m.t === 'out' || m.t === 'lost') { putDown(); pal.release(); track.clear(); claiming?.(false); asking?.(null); say(m.t === 'out' ? story.together.left : m.moved ? story.together.moved : story.together.lost) }
  else if (m.t === 'a') { if (Object.hasOwn(pal.actions, m.n) && !pairing) later(() => pal.play(m.n, {speed: clamp(+m.v || 1, .5, 2), hold: !!m.h})) }
  else if (m.t === 'music') { if (m.v && m.v !== music.v) say(role === 'man' ? story.music.sheChose : story.music.heChose); music.set(m) }
  else if (m.t === 'r') later(() => pal.release())
  else if (m.t === 'c') { if (typeof m.m === 'string' && m.m.trim()) { const text = m.m.slice(0, 120); toast(text, false); if (LOVING.includes(text)) sendHearts(pal) } }
  else if (m.t === 'hug') {
    if (![m.a, m.x, m.z].every(Number.isFinite)) return
    const plan = {a: m.a + Math.PI, x: m.x, z: m.z, agreed: true}
    if (asking) { if (role === 'woman') { net.send({t: 'yes'}); asking(plan) } } // We both asked at once: his plan is used
    else if (busy || sitting || document.hidden || !playing) net.send({t: 'no'})
    else { net.send({t: 'yes'}); act('hug', plan) }
  } else if (m.t === 'yes') asking?.(true)
  else if (m.t === 'no') asking?.(null)
  else if (m.t === 'claim') claiming?.(m.ok)
  else if (m.t === 'take') { if (p && !p.found) holds.set(pal, {p, k: 0}) }
  else if (m.t === 'lid') { if (p && holds.get(pal)?.p === p) liftLid(p) }
  else if (m.t === 'found' && p && !p.found) { markFound(m.i); putDown(); rest(p); store(); say(`${role === 'man' ? story.together.sheFound : story.together.heFound} “${story.presents[m.i].title}”`, 5.5); if (found.length === presents.length) finale() }
  status()
}
function share() {
  if (!net?.up) return; const now = performance.now(), beat = now - sentAt > 3000; if (now - sentAt < 66 || !net.peer && !beat) return
  const r = (v, k = 100) => Math.round(v * k) / k, m = {t: 'p', x: r(player.pos.x), z: r(player.pos.z), y: r(player.yaw), s: r(player.speed), b: busy || sitting ? 1 : 0}, key = JSON.stringify(m)
  if ((beat || key !== sent) && net.send({...m, k: Math.round(now)})) { sent = key; sentAt = now }
}
function movePartner(dt) {
  // A phone that sleeps or loses signal says no goodbye. Ten quiet seconds count as one.
  if (net.peer && performance.now() - heardAt > 10000) { net.peer = false; receive({t: 'out'}) }
  if (pairing || !net.peer) { pal.speed = 0; return }
  const s = track.sample(performance.now()); if (!s) return
  err.x = damp(err.x, 0, 6, dt); err.z = damp(err.z, 0, 6, dt); pal.pos.x = s.x + err.x; pal.pos.z = s.z + err.z; pal.turn(s.y, 18, dt); pal.speed = damp(pal.speed, s.s, 14, dt); if (pal.speed < .03) pal.speed = 0
  pal.busy = !!s.b; pal.pickLevel(cam.position.distanceTo(pal.pos)); pal.smile = damp(pal.smile, Math.hypot(pal.pos.x - player.pos.x, pal.pos.z - player.pos.z) < 4 ? .5 : .1, 2, dt)
}

function note(i) { const n = $('#note'), s = story.presents[i]; n.querySelector('small').textContent = `Present ${presents[i].found ? found.indexOf(i) + 1 : found.length + 1} of ${presents.length}`; n.querySelector('h2').textContent = s.title; n.querySelector('p').textContent = s.text; n.hidden = false; const b = n.querySelector('button'); b.focus({preventScroll: true}); return new Promise(r => { b.onclick = () => { n.hidden = true; b.blur(); r() } }) }
async function act(name, arg) { if (busy) return; busy = true; showActions([]); try { await scenes[name](arg) } finally { busy = pairing = false; if (!sitting) shot = null } }

let shown = ''
function showActions(list) {
  const key = list.map(a => a.label).join('|'); if (key === shown) return; shown = key
  $('#actions').replaceChildren(...list.map((a, i) => { const b = document.createElement('button'); b.textContent = a.label; const k = document.createElement('kbd'); k.textContent = 'EQ'[i]; b.append(k); b.onclick = () => { b.blur(); act(a.name, a.arg) }; return b })); actions = list
}
let actions = []
function findActions() {
  if (sitting) return [{label: 'Stand up', name: 'stand'}]
  const p = player.pos; const i = presents.findIndex(q => !q.found && holds.get(pal)?.p !== q && Math.hypot(q.at.x - p.x, q.at.z - p.z) < 1.45); if (i >= 0) return [{label: 'Open the present', name: 'present', arg: i}]
  if (net) { if (net.peer && !pal.busy && Math.hypot(pal.pos.x - p.x, pal.pos.z - p.z) < 1.7) return [{label: 'Hug', name: 'hug'}] }
  else if (Math.hypot(pal.pos.x - p.x, pal.pos.z - p.z) < 1.9) return save.met ? [{label: 'Hug', name: 'hug'}, {label: save.follow ? 'Wait here' : 'Walk with me', name: 'follow'}] : [{label: 'Say hello', name: 'hello'}]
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
  if (player.speed && !busy) { const x = player.pos.x, z = player.pos.z; player.pos.x += Math.sin(player.yaw) * player.speed * dt; player.pos.z += Math.cos(player.yaw) * player.speed * dt; if (collide(player.pos, .3, world.colliders)) player.speed = Math.min(player.speed, Math.hypot(player.pos.x - x, player.pos.z - z) / dt + .3); if (pal.root.visible) { const dx = player.pos.x - pal.pos.x, dz = player.pos.z - pal.pos.z, d = Math.hypot(dx, dz) || .01; if (d < .72) { player.pos.x = pal.pos.x + dx / d * .72; player.pos.z = pal.pos.z + dz / d * .72 } } }
  if (idle > 11 && !busy && !sitting && playing) { idle = 0; perform('ColdIdle') } if (goal > .05 && player.shot && player.shot.t < player.shot.end - .23) letGo()
  const step = Math.floor(player.phase * 2); if (player.speed > .5 && step !== lastFoot) { const y = snowHeight(player.pos.x, player.pos.z), deep = y > .06, s = step ? .13 : -.13; sound.step(deep, player.speed > 2.6); if (deep) { const X = player.pos.x + Math.cos(player.yaw) * s, Z = player.pos.z - Math.sin(player.yaw) * s; prints.add(X, snowHeight(X, Z) + .012, Z, player.yaw) } } lastFoot = step
}
function movePal(dt) {
  if (net) return movePartner(dt)
  const dx = player.pos.x - pal.pos.x, dz = player.pos.z - pal.pos.z, d = Math.hypot(dx, dz); let goal = 0, face = Math.atan2(dx, dz)
  if (!busy) {
    let gx = dx, gz = dz, gd = d, stop = 1.75; if (!save.follow) { gx = MAN.x - pal.pos.x; gz = MAN.z - pal.pos.z; gd = Math.hypot(gx, gz); stop = .25 }
    if (gd > stop + (pal.speed ? 0 : .7)) { goal = clamp((gd - stop) * 1.5, .9, 4.2); face = Math.atan2(gx, gz); const o = pal.pos.x * Math.sin(face) + pal.pos.z * Math.cos(face), side = pal.pos.x * Math.cos(face) - pal.pos.z * Math.sin(face); if (o < 0 && -o < gd && Math.abs(side) < 2.4 && Math.hypot(pal.pos.x, pal.pos.z) < 5) face += (side >= 0 ? 1 : -1) * .85 }
    if (d < 7 || goal) pal.turn(face, goal ? 8 : 4, dt)
    if (playing && !waved && d < 7.5 && !save.follow) { waved = true; pal.play('Wave'); pal.smile = .8; if (!save.met) say(story.greet, 5) }
  }
  pal.speed = damp(pal.speed, goal, 8, dt); if (pal.speed < .03) pal.speed = 0
  if (pal.speed && !busy) { pal.pos.x += Math.sin(pal.yaw) * pal.speed * dt; pal.pos.z += Math.cos(pal.yaw) * pal.speed * dt; collide(pal.pos, .3, world.colliders) }
  pal.pickLevel(cam.position.distanceTo(pal.pos)); if (!busy && !pal.shot) pal.smile = damp(pal.smile, d < 4 ? .5 : .1, 2, dt)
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
    if (q.source) { const f = q.source.flicker; q.l.intensity = q.k * q.source.power * 6 * glow * (1 + Math.sin(time * 9 + f) * .07 + Math.sin(time * 15.3 + f * 2) * .06) } else q.l.intensity = 0 }
  const c = playing ? player.pos : V(); moon.target.position.set(Math.round(c.x * 4) / 4, 0, Math.round(c.z * 4) / 4); moon.position.copy(moon.target.position).addScaledVector(moonDir, 1.6)
  fill.position.copy(cam.position); fill.target.position.copy(target); treeLight.intensity = (26 + Math.sin(time * 1.7) * 2) * (glow > 1 ? 2 : 1); twinkle.emissiveIntensity = (found.length === presents.length ? 7 : 4.6) + Math.sin(time * 2.3) * 1.4 + Math.sin(time * 5.1) * .8
}
function step(dt) {
  frameDt = dt; time += dt; const input = controls.read()
  for (let i = timers.length; i--;) if ((timers[i].t -= dt) <= 0) timers.splice(i, 1)[0].r()
  if (playing && !busy) { const list = findActions(); showActions(list); EMOTES.forEach((n, i) => { if (input.press.has('Digit' + (i + 1))) chatSend(['👋', '😂', '❤️'][i]) }); for (const [k, i] of [['KeyE', 0], ['KeyQ', 1]]) if (input.press.has(k) && list[i]) { act(list[i].name, list[i].arg); break } }
  movePlayer(dt, input); movePal(dt); settle(player, dt); settle(pal, dt); player.update(dt); if (pal.root.visible) pal.update(dt)
  moveHearts(dt); share()
  for (const [who, h] of holds) { h.k = Math.min(1, h.k + dt * 4); who.root.updateMatrixWorld(true); who.hands(tmp); tmp.x += Math.sin(who.yaw) * .13; tmp.z += Math.cos(who.yaw) * .13; tmp.y -= h.p.h * .62; h.p.root.position.lerp(tmp, h.k); h.p.root.rotation.y = who.yaw }
  moveCamera(dt, input); updateLights(dt)
  if (trees.length > 1) { const d = Math.hypot(cam.position.x, cam.position.z), i = trees.length === 3 ? (d < 8 ? 0 : d < 17 ? 1 : 2) : d < 13 ? 0 : 1; trees.forEach((t, k) => { t.visible = k === i }) }
  if ((hint -= dt) < 0) { hint = 3.4; for (const p of presents) if (!p.found && ![...holds.values()].some(h => h.p === p)) sparks.burst(p.at.clone().add(V(0, .35, 0)), 5, .35) }
  if (captionTimer > 0 && (captionTimer -= dt) <= 0) $('#caption').classList.remove('on')
  if (playing && (saveTimer += dt) > 5 && !busy && !sitting) { saveTimer = 0; Object.assign(save, {x: player.pos.x, z: player.pos.z, yaw: player.yaw}); store() }
  const f = world.spots.fire; sound.update(time, Math.hypot(player.pos.x - f.x, player.pos.z - f.z)); tick(time, gl.domElement.height, cam.fov, cam, snow); dome.position.copy(cam.position)
}
const render = () => covered ? 0 : composer ? composer.render() : gl.render(scene, cam)
let last = 0
function frame(now) { requestAnimationFrame(frame); if (document.hidden) { last = now; return } const ms = now - last; last = now; step(Math.min(.05, ms / 1000)); render(); if (playing && document.visibilityState === 'visible') governor.frame(ms) }

function begin(withSound, together = false) {
  if (playing) return
  if (together) {
    seat ||= makeRoom(); role = seat.role; if (role === 'man') { player = man; pal = woman } history.replaceState(null, '', linkFor(seat.room, role))
    if (save.room !== seat.room) { Object.assign(save, {room: seat.room, together: [], x: role === 'man' ? .9 : -.4, z: 14.4, yaw: Math.PI}); store() }
    useFound(save.together); player.pos.set(save.x, 0, save.z); player.yaw = save.yaw; player.setLevel(0); collide(player.pos, .3, world.colliders); net = new Link(seat, receive)
  }
  playing = true; yaw = player.yaw + Math.PI; pitch = .14; target.set(player.pos.x, 1.28, player.pos.z); intro.classList.add('gone'); setTimeout(() => { intro.hidden = true }, 1200); $('#hud').hidden = false; $('#write').hidden = !together; layStickers(); status(); if (withSound) sound.start()
}
collide(player.pos, .3, world.colliders); step(1 / 60); render()
const canLink = await online, alone = $('#alone'), hint0 = $('#intro small')
hint0.textContent = matchMedia('(pointer:coarse)').matches ? 'Left thumb to walk, swipe to look around' : 'WASD to walk, Shift to run, drag to look, E to interact'
start.disabled = false; start.firstElementChild.textContent = canLink ? seat ? story.together.join : story.together.begin : save.met ? 'Return to the village' : story.begin
start.onclick = () => begin(true, canLink)
alone.textContent = story.together.alone; alone.hidden = !canLink || !!seat?.invited; alone.onclick = () => begin(true)
if (sessionStorage.snowfallResume) { const together = sessionStorage.snowfallResume === 'together' && canLink; delete sessionStorage.snowfallResume; begin(false, together); addEventListener('pointerdown', () => sound.start(), {once: true}) }
addEventListener('visibilitychange', () => { if (document.hidden) { store(); player.speed = 0; sentAt = 0; share(); sound.ctx?.suspend() } else if (playing) { heardAt = performance.now(); sound.ctx?.resume() } })
if (params.has('debug')) window.snowfall = {T, scene, cam, gl, get player() { return player }, get man() { return pal }, get net() { return net }, get found() { return found }, emote, track, music, sound, seat: () => seat, world, presents, save, act, controls, governor, begin, tier, step, render, view(y, p, d) { yaw = y; pitch = p; dist = d; camDist = d }, look(px, py, pz, x, y, z) { cam.position.set(px, py, pz); cam.lookAt(x, y, z); tick(time, gl.domElement.height, cam.fov, cam, snow) }, get state() { return {busy, sitting, actions: actions.map(a => a.label), yaw, camDist, caption: $('#caption').textContent} }}
if (!params.has('manual')) requestAnimationFrame(frame)
document.documentElement.dataset.ready = '1'
