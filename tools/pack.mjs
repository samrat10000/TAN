// Makes slim web copies of models/*.glb in game/assets. The originals are only read.
// Geometry, rigs and clips are byte-identical. Textures move to shared WebP files, so LODs do not repeat them.
import {readFile, writeFile, readdir, mkdir, cp} from 'node:fs/promises'
import {createCanvas, loadImage} from '@napi-rs/canvas'

const out = 'game/assets/'
await mkdir(out, {recursive: true})
const done = new Set()
let before = 0, after = 0
for (const file of (await readdir('models')).filter(f => f.endsWith('.glb')).sort()) {
  const data = await readFile('models/' + file), jsonLength = data.readUInt32LE(12)
  const json = JSON.parse(data.subarray(20, 20 + jsonLength).toString('utf8')), bin = data.subarray(28 + jsonLength)
  const id = file.replace(/(_LOD\d)?\.glb$/, ''), drop = new Set()
  for (const image of json.images) {
    const view = json.bufferViews[image.bufferView], kind = {BaseColor: 'albedo', Normal: 'normal', ORM: 'orm', Emission: 'emission'}[image.name] || image.name
    drop.add(image.bufferView)
    const name = `${id}_${kind}`
    if (!done.has(name)) {
      done.add(name)
      const picture = await loadImage(bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength))
      for (const [tag, size] of [['hi', picture.width], ['lo', picture.width / 2]]) {
        const c = createCanvas(size, size), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(picture, 0, 0, size, size)
        const webp = await c.encode('webp', kind === 'normal' ? 88 : 84); await writeFile(`${out}${name}_${tag}.webp`, webp)
        if (tag === 'lo') after += webp.length
      }
    }
    delete image.bufferView; image.mimeType = 'image/webp'; image.uri = `${name}_hi.webp`
  }
  const map = new Map(), chunks = [], views = []; let offset = 0
  json.bufferViews.forEach((view, i) => {
    if (drop.has(i)) return
    map.set(i, views.length)
    const start = view.byteOffset || 0, pad = (4 - view.byteLength % 4) % 4
    chunks.push(bin.subarray(start, start + view.byteLength), Buffer.alloc(pad)); views.push({...view, byteOffset: offset}); offset += view.byteLength + pad
  })
  json.bufferViews = views
  for (const a of json.accessors) {
    if (a.bufferView !== undefined) a.bufferView = map.get(a.bufferView)
    if (a.sparse) { a.sparse.indices.bufferView = map.get(a.sparse.indices.bufferView); a.sparse.values.bufferView = map.get(a.sparse.values.bufferView) }
  }
  json.buffers = [{byteLength: offset}]
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)])
  const head = Buffer.alloc(20), mid = Buffer.alloc(8)
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + offset, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16)
  mid.writeUInt32LE(offset, 0); mid.write('BIN\0', 4)
  const glb = Buffer.concat([head, text, mid, ...chunks]); await writeFile(out + file, glb)
  before += data.length; after += glb.length
  console.log(file, (data.length / 1024 | 0) + ' KB to ' + (glb.length / 1024 | 0) + ' KB')
}
console.log(`All levels: ${(before / 1e6).toFixed(1)} MB to ${(after / 1e6).toFixed(1)} MB with phone textures`)
// Three.js travels with the game, so it can be hosted anywhere without a build step.
const three = 'node_modules/three/', jsm = three + 'examples/jsm/'
for (const [from, to] of [
  [three + 'build/three.module.js', 'three.module.js'], [three + 'build/three.core.js', 'three.core.js'], [three + 'LICENSE', 'THREE-LICENSE'],
  ...['loaders/GLTFLoader', 'utils/BufferGeometryUtils', 'utils/SkeletonUtils', 'postprocessing/EffectComposer', 'postprocessing/RenderPass', 'postprocessing/ShaderPass', 'postprocessing/MaskPass', 'postprocessing/Pass', 'postprocessing/UnrealBloomPass', 'postprocessing/OutputPass', 'shaders/CopyShader', 'shaders/LuminosityHighPassShader', 'shaders/OutputShader'].map(f => [jsm + f + '.js', 'addons/' + f + '.js'])
]) await cp(from, 'vendor/' + to)
