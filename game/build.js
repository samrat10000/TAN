// Geometry helpers. Everything static is merged by material, so the village costs a dozen draw calls.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const at = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : V(...s))
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export function random(seed) { let s = seed * 48271 % 2147483647 || 1; return (a = 0, b = 1) => a + (b - a) * ((s = s * 48271 % 2147483647) / 2147483647) }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j)
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
}

// Bevelled box with UVs in metres. The grain (V) always follows the longest side.
export function box(w, h, d, r = .025) {
  const n = r ? 3 : 1, g = new T.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), p = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01)
  const long = w >= h && w >= d ? 0 : h >= d ? 1 : 2, a = V(), q = V(), hs = .5 / n
  for (let i = 0; i < p.count; i++) {
    const side = Math.floor(i / (p.count / 6)); a.fromBufferAttribute(p, i)
    if (r) {
      const sx = Math.sign(a.x), sy = Math.sign(a.y), sz = Math.sign(a.z)
      q.set(a.x - sx * hs, a.y - sy * hs, a.z - sz * hs).normalize(); N.setXYZ(i, q.x, q.y, q.z)
      a.set((w / 2 - r) * sx + q.x * r, (h / 2 - r) * sy + q.y * r, (d / 2 - r) * sz + q.z * r)
    } else a.set(a.x * w, a.y * h, a.z * d)
    p.setXYZ(i, a.x, a.y, a.z)
    const e = [a.x, a.y, a.z], [A, B] = side < 2 ? [2, 1] : side < 4 ? [0, 2] : [0, 1]
    uv.setXY(i, ...(long === A ? [e[B], e[A]] : [e[A], e[B]]))
  }
  return g
}
// Surface from a function of (u, v) in 0..1 that returns [x, y, z, texU, texV]
export function sheet(nu, nv, f, flip = false) {
  const pos = [], uv = [], idx = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); pos.push(q[0], q[1], q[2]); uv.push(q[3], q[4]) }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
  return g
}
export const tube = (points, r, steps = 16, sides = 6) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => Array.isArray(p) ? V(...p) : p)), steps, r, sides)
// A soft, lumpy pillow of settled snow
export function drift(w, h, d, seed = 1, n = 8) {
  return sheet(n, n, (u, v) => {
    const x = u * 2 - 1, z = v * 2 - 1, e = Math.pow(Math.max(0, (1 - x ** 6) * (1 - z ** 6)), .42), k = .75 + noise(u * 3.1 + seed * 7, v * 3.1 + seed) * .5
    return [x * w / 2 * (1 + .03 * Math.sin(z * 5 + seed)), h * e * k, z * d / 2 * (1 + .03 * Math.sin(x * 6 + seed)), x * w / 2, z * d / 2]
  })
}
export function lathe(profile, n = 18) { const g = new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), n), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i)); return g }
// Pine sprigs scattered along a curve: wreaths and garlands
export function pine(curve, count, size, seed = 1) {
  const r = random(seed), list = [], up = V(0, 1, 0), q = new T.Quaternion()
  for (let i = 0; i < count; i++) {
    const t = (i + r()) / count, p = curve.getPoint(t % 1), dir = curve.getTangent(t % 1).multiplyScalar(r(.3, 1) * (r() < .5 ? -1 : 1)).add(V(r(-1, 1), r(-1, 1), r(-1, 1))).normalize(), L = size * r(.7, 1.3)
    q.setFromUnitVectors(up, dir)
    list.push(new T.ConeGeometry(L * .075, L, 3, 1, true).translate(0, L * .42, 0).applyMatrix4(new T.Matrix4().compose(p, q, V(1, 1, 1))))
  }
  return mergeGeometries(list)
}

const tmp = new T.Color()
export class Batch {
  constructor() { this.sets = new Map(); this.base = new T.Matrix4() }
  add(material, geometry, matrix, tint = '#ffffff') {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
    g.morphAttributes = {}; g.clearGroups()
    if (matrix) g.applyMatrix4(matrix)
    g.applyMatrix4(this.base); tmp.set(tint)
    const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b }
    g.setAttribute('color', new T.BufferAttribute(c, 3))
    if (!this.sets.has(material)) this.sets.set(material, [])
    this.sets.get(material).push(g); return this
  }
  flush(parent) {
    for (const [m, list] of this.sets) { const mesh = new T.Mesh(mergeGeometries(list), m); mesh.castShadow = !m.userData.noShadow; mesh.receiveShadow = true; mesh.name = 'village_' + m.name; parent.add(mesh); list.forEach(g => g.dispose()) }
    this.sets.clear()
  }
}
