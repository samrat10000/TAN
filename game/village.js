// The village square: ground, houses, lamps and small props. Original designs, built from game/textures.
import * as T from 'three'
import {V, at, box, sheet, tube, drift, lathe, pine, Batch, random, noise, smooth} from './build.js'

export const SQUARE = 7.9, EDGE = 18.2
const HOUSES = [
  {name: 'bakery', angle: 180, w: 6.8, d: 5.8, h1: 2.7, h2: 2.25, rise: 2.7, tint: '#fff3dc', shutter: '#8c2b2b', sign: 0, seed: 1},
  {name: 'toymaker', angle: 127, w: 5.8, d: 5.4, h1: 2.6, h2: 2.05, rise: 2.5, tint: '#e9d9c2', shutter: '#2f6b52', sign: 1, seed: 2},
  {name: 'clockmaker', angle: -127, w: 5.6, d: 5.4, h1: 2.6, h2: 2.5, rise: 2.3, tint: '#d8dfe6', shutter: '#38508c', sign: 2, seed: 3},
  {name: 'cottage', angle: 73, w: 5.6, d: 5.6, h1: 2.55, h2: 1.75, rise: 2.7, tint: '#ffe3cd', shutter: '#a3552d', seed: 4},
  {name: 'cocoa', angle: -73, w: 5.7, d: 5.4, h1: 2.6, h2: 2, rise: 2.5, tint: '#f1e2c4', shutter: '#5e3b63', sign: 3, seed: 5}
]
for (const h of HOUSES) { const a = h.angle * Math.PI / 180; h.x = Math.sin(a) * 11; h.z = Math.cos(a) * 11; h.ry = Math.atan2(-h.x, -h.z); h.door = -h.w * .22 }
const toWorld = (h, x, z) => { const c = Math.cos(h.ry), s = Math.sin(h.ry); return [h.x + x * c + z * s, h.z - x * s + z * c] }

const segment = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - ax - dx * t, pz - az - dz * t) }
const PATHS = [[0, 5, 0, 24, 1.55], ...HOUSES.map(h => { const [x, z] = toWorld(h, h.door, .3); return [x * .5, z * .5, x, z, 1.05] })]
// Below zero on cobbles, above zero in the snow
function offPath(x, z) {
  let d = Math.hypot(x, z) - SQUARE
  for (const [a, b, c, e, w] of PATHS) d = Math.min(d, segment(x, z, a, b, c, e) - w)
  return d + (noise(x * 1.3 + 40, z * 1.3) - .5) * .75 + (noise(x * 4, z * 4 + 9) - .5) * .22
}
export function snowHeight(x, z) {
  const r = Math.hypot(x, z), k = smooth(-.12, .75, offPath(x, z))
  let y = -.09 + k * (.24 + noise(x * .55, z * .55) * .2 + noise(x * 2.2, z * 2.2) * .035)
  const hill = smooth(20, 66, r); y += hill * (3 + noise(x * .045 + 5, z * .045) * 13) + smooth(18, 24, r) * noise(x * .2, z * .2) * .9
  return y
}
export const groundHeight = (x, z) => Math.max(0, snowHeight(x, z) - .045)

function windowUnit(b, m, lit, x, y, w, h, z, cell, o = {}) {
  const f = .085, tint = '#e8dcc6'
  const room = new T.PlaneGeometry(w, h), uv = room.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (cell + .03 + uv.getX(i) * .94) / 4, uv.getY(i))
  b.add(m.rooms, room, at(x, y, z - .17))
  for (const s of [-1, 1]) b.add(m.timber, box(f, h + f * 2, .15, .015), at(x + s * (w / 2 + f / 2 - .02), y, z), tint).add(m.timber, box(w + f * 2, f, .15, .015), at(x, y + s * (h / 2 + f / 2 - .02), z), tint)
  const nx = w > 1.2 ? 4 : 2, ny = h > .8 ? 3 : 2
  for (let i = 1; i < nx; i++) b.add(m.timber, box(.03, h, .035, 0), at(x - w / 2 + w * i / nx, y, z - .05), tint)
  for (let i = 1; i < ny; i++) b.add(m.timber, box(w, .03, .035, 0), at(x, y - h / 2 + h * i / ny, z - .05), tint)
  b.add(m.timber, box(w + .36, .08, .26, .02), at(x, y - h / 2 - .1, z + .07)).add(m.snow, drift(w + .34, .1, .25, x + y), at(x, y - h / 2 - .06, z + .08)).add(m.snow, drift(w + .2, .06, .15, x), at(x, y + h / 2 + .05, z + .01))
  if (o.shutter) for (const s of [-1, 1]) {
    const X = x + s * (w / 2 + .3)
    b.add(m.plank, box(.4, h + .06, .055, .015), at(X, y, z + .04), o.shutter)
    for (const k of [-.3, .3]) b.add(m.plank, box(.38, .07, .035, .01), at(X, y + h * k, z + .075), o.shutter)
  }
  if (o.garland) {
    const c = new T.CatmullRomCurve3([V(x - w / 2 - .12, y + h / 2 + .06, z + .1), V(x - w / 4, y + h / 2 - .08, z + .13), V(x, y + h / 2 + .06, z + .12), V(x + w / 4, y + h / 2 - .08, z + .13), V(x + w / 2 + .12, y + h / 2 + .06, z + .1)])
    b.add(m.pine, pine(c, 80, .15, x + 3))
    for (let i = 0; i <= 8; i++) lit.bulbs.push(c.getPoint(i / 8).add(V(0, -.02, .05)).applyMatrix4(b.base))
  }
  lit.window(V(x, y, z + .1).applyMatrix4(b.base), V(0, 0, 1).transformDirection(b.base), w * h)
}

function wreath(b, m, x, y, z, r) {
  const c = new T.CatmullRomCurve3(Array.from({length: 12}, (_, i) => V(x + Math.cos(i * Math.PI / 6) * r, y + Math.sin(i * Math.PI / 6) * r, z)), true)
  b.add(m.pine, pine(c, 130, r * .52, 5))
  for (let i = 0; i < 7; i++) { const a = i * .9 + .4; b.add(m.cloth, new T.SphereGeometry(r * .09, 8, 6), at(x + Math.cos(a) * r, y + Math.sin(a) * r, z + r * .22), '#b3202a') }
  for (const s of [-1, 1]) b.add(m.cloth, new T.TorusGeometry(r * .2, r * .07, 6, 12), at(x + s * r * .21, y - r * .92, z + r * .3, 0, 0, s * .35, [1.2, .75, 1]), '#b3202a').add(m.cloth, box(r * .15, r * .55, .012, 0), at(x + s * r * .13, y - r * 1.25, z + r * .26, 0, 0, s * .28), '#9c1a24')
}

function house(b, m, o, lit) {
  const {w, d, h1, h2, rise, seed} = o, r = random(seed * 97), hw = w / 2, jet = .34, top = h1 + h2, door = o.door, dw = .55, dh = 2.1, dark = '#c9b8a8'
  const shopX = w * .2, shopW = w * .34
  b.base = at(o.x, 0, o.z, 0, o.ry)
  // Ground floor front, with a real doorway and window opening
  const front = new T.Shape([[-hw, 0], [door - dw, 0], [door - dw, dh], [door + dw, dh], [door + dw, 0], [hw, 0], [hw, h1], [-hw, h1]].map(p => new T.Vector2(...p)))
  const hole = (s, x, y, W, H) => s.holes.push(new T.Path([[x - W / 2, y - H / 2], [x - W / 2, y + H / 2], [x + W / 2, y + H / 2], [x + W / 2, y - H / 2]].map(p => new T.Vector2(...p))))
  hole(front, shopX, 1.55, shopW, 1.2)
  const wall = s => new T.ExtrudeGeometry(s, {depth: .2, bevelEnabled: false})
  b.add(m.plaster, wall(front), at(0, 0, -.2), o.tint)
  const gable = new T.Shape([[-hw, h1], [hw, h1], [hw, top], [0, top + rise], [-hw, top]].map(p => new T.Vector2(...p))), ux = w * .245
  hole(gable, -ux, h1 + 1.12, .82, 1.05); hole(gable, ux, h1 + 1.12, .82, 1.05); hole(gable, 0, top + .55, .56, .72)
  b.add(m.plaster, wall(gable), at(0, 0, jet - .2), o.tint)
  const back = new T.Shape([[-hw, 0], [hw, 0], [hw, top], [0, top + rise], [-hw, top]].map(p => new T.Vector2(...p))); hole(back, 0, 1.6, 1, 1)
  b.add(m.plaster, wall(back), at(0, 0, -d + .2, 0, Math.PI), o.tint)
  for (const s of [-1, 1]) {
    const side = new T.Shape([[0, 0], [d, 0], [d, h1], [0, h1]].map(p => new T.Vector2(...p))); hole(side, d / 2, 1.6, .9, 1.05)
    b.add(m.plaster, wall(side), s > 0 ? at(hw - .2, 0, 0, 0, Math.PI / 2) : at(-hw, 0, 0, 0, Math.PI / 2), o.tint).add(m.plaster, box(.2, h2, d + jet, 0), at(s * (hw - .1), h1 + h2 / 2, jet / 2 - d / 2), o.tint)
  }
  // Stone footing, broken at the doorway
  const foot = (x0, x1) => b.add(m.stone, box(x1 - x0, .56, .3, .04), at((x0 + x1) / 2, .28, .02)).add(m.snow, drift(x1 - x0, .07, .16, x0), at((x0 + x1) / 2, .55, .1))
  foot(-hw - .08, door - dw - .1); foot(door + dw + .1, hw + .08)
  for (const s of [-1, 1]) b.add(m.stone, box(.3, .56, d, .04), at(s * hw, .28, -d / 2)); b.add(m.stone, box(w, .56, .3, .04), at(0, .28, -d))
  // Timber frame
  const beam = (x0, y0, x1, y1, z, t = .15) => b.add(m.timber, box(t, Math.hypot(x1 - x0, y1 - y0), .11, .02), at((x0 + x1) / 2, (y0 + y1) / 2, z, 0, 0, -Math.atan2(x1 - x0, y1 - y0)), dark)
  for (const s of [-1, 1]) {
    beam(s * (hw - .06), .5, s * (hw - .06), h1, .03, .2); beam(s * (hw - .06), h1, s * (hw - .06), top, jet + .03, .2)
    beam(s * (hw - .1), h1 + .15, s * (ux + .52), top - .08, jet + .02, .12); beam(s * .18, h1 + .15, s * (ux - .5), top - .08, jet + .02, .12)
    beam(s * .38, top + .06, s * .38, top + rise * (1 - .38 / hw) - .1, jet + .02, .11); beam(s * hw * .68, top + .05, s * .42, top + rise * .4, jet + .02, .11)
    b.add(m.timber, box(.13, .2, d, .02), at(s * (hw + .02), h1, -d / 2), dark)
    for (const z of [0, .5, 1]) b.add(m.timber, box(.12, top, .18, .02), at(s * (hw + .01), top / 2, -.1 - z * (d - .2)), dark)
  }
  beam(0, h1, 0, top, jet + .02, .13)
  for (const y of [h1 + .02, top]) b.add(m.timber, box(w + .16, .22, .17, .025), at(0, y, jet + .03), dark)
  b.add(m.timber, box(w + .1, .16, .14, .02), at(0, h1 - .16, .04), dark).add(m.plank, box(w, .05, jet, 0), at(0, h1 - .06, jet / 2))
  for (let i = 0; i < 9; i++) b.add(m.timber, box(.13, .16, jet + .16, .02), at(-hw + .3 + i * (w - .6) / 8, h1 - .15, jet / 2 + .02), dark)
  // Sagging roof and a thick quilt of snow
  const eave = hw + .52, z0 = jet + .5, z1 = -d - .4, slope = rise / hw
  const roof = (lift, grow, nu, nv, puff) => sheet(nu, nv, (u, v) => {
    const k = (u * 2 - 1) * (1 + grow / eave), x = k * eave, z = z0 + grow - v * (z0 - z1 + grow * 2), a = Math.sqrt(x * x + .012)
    let y = top + rise + .1 - slope * a + .1 * Math.abs(k) ** 3 - .17 * Math.sin(Math.PI * v) * (1 - .3 * Math.abs(k)) + lift
    if (puff) y += .27 * Math.pow(Math.max(0, 1 - Math.abs(k) ** 14) * Math.max(0, 1 - Math.abs(v * 2 - 1) ** 18), .5) * (.65 + .7 * noise(x * 1.1 + seed * 9, z * 1.1)) - .09
    return [x, y, z, z, a * Math.hypot(1, slope)]
  })
  b.add(m.slate, roof(0, 0, 18, 10)).add(m.snow, roof(.05, .07, 34, 26, true))
  const roofY = (x, z) => { const v = (z0 - z) / (z0 - z1); return top + rise + .1 - slope * Math.abs(x) + .1 * (Math.abs(x) / eave) ** 3 - .17 * Math.sin(Math.PI * v) * (1 - .3 * Math.abs(x) / eave) }
  for (const s of [-1, 1]) {
    beam(0, top + rise + .02, s * eave, top + rise - slope * eave + .08, z0 - .04, .24); beam(0, top + rise + .02, s * eave, top + rise - slope * eave + .08, z1 + .05, .2)
    for (let i = 0; i < 26; i++) { const z = z0 - .1 - r() * (z0 - z1 - .2), L = r(.08, .42) * (r() < .3 ? 1.5 : 1); b.add(m.ice, new T.ConeGeometry(.018 + L * .045, L, 5, 1, true), at(s * (eave + .02), roofY(eave, z) - L / 2 + .02, z, Math.PI)) }
    for (let i = 0; i < 11; i++) { const x = s * r(.35, eave - .1), L = r(.08, .3); b.add(m.ice, new T.ConeGeometry(.015 + L * .045, L, 5, 1, true), at(x, roofY(x, z0) - L / 2 - .16, z0 + .03, Math.PI)) }
  }
  // Chimney
  const cx = (seed % 2 ? 1 : -1) * hw * .46, cz = -d * .58, cy = roofY(cx, cz)
  b.add(m.stone, box(.72, 2.1, .72, .05), at(cx, cy + .5, cz)).add(m.stone, box(.9, .16, .9, .04), at(cx, cy + 1.52, cz)).add(m.snow, drift(.88, .15, .88, seed), at(cx, cy + 1.59, cz))
  for (const s of [-1, 1]) b.add(m.cloth, lathe([[.11, 0], [.13, .06], [.1, .36], [.13, .4], [.08, .4], [.08, 0]], 10), at(cx + s * .18, cy + 1.58, cz), '#8a4a33')
  lit.chimneys.push(V(cx, cy + 2.05, cz).applyMatrix4(b.base))
  // Windows
  const S = {shutter: o.shutter}
  windowUnit(b, m, lit, shopX, 1.55, shopW, 1.2, 0, seed % 4, {garland: true})
  windowUnit(b, m, lit, -ux, h1 + 1.12, .82, 1.05, jet, (seed + 1) % 4, S); windowUnit(b, m, lit, ux, h1 + 1.12, .82, 1.05, jet, (seed + 3) % 4, S); windowUnit(b, m, lit, 0, top + .55, .56, .72, jet, (seed + 2) % 4)
  const keep = b.base.clone()
  for (const s of [-1, 1]) { b.base = keep.clone().multiply(at(s * hw, 0, -d / 2, 0, s * Math.PI / 2)); windowUnit(b, m, lit, 0, 1.6, .9, 1.05, 0, (seed + s + 4) % 4, S) }
  b.base = keep.clone().multiply(at(0, 0, -d, 0, Math.PI)); windowUnit(b, m, lit, 0, 1.6, 1, 1, 0, (seed + 1) % 4, S); b.base = keep
  // Door, step, wreath
  for (const s of [-1, 1]) b.add(m.timber, box(.15, dh + .1, .26, .02), at(door + s * (dw + .03), dh / 2, -.02), dark)
  b.add(m.timber, box(dw * 2 + .36, .18, .3, .025), at(door, dh + .06, 0), dark).add(m.snow, drift(dw * 2 + .34, .1, .28, seed), at(door, dh + .14, .01))
  b.add(m.plank, box(dw * 2 - .04, dh - .03, .08, .01), at(door, dh / 2, -.13), o.shutter)
  for (const y of [.45, 1.62]) b.add(m.iron, box(.72, .055, .02, 0), at(door - .13, y, -.08)); b.add(m.brass, new T.SphereGeometry(.042, 10, 8), at(door + .38, 1.02, -.05)).add(m.brass, box(.075, .2, .015, 0), at(door + .38, 1, -.083))
  b.add(m.stone, box(1.5, .14, .62, .04), at(door, .06, .34)); wreath(b, m, door, 1.45, -.07, .22)
  lit.lantern(V(door - dw - .42, 1.62, .03).applyMatrix4(b.base), o.ry, true)
  // Hanging shop sign on an iron arm
  if (o.sign !== undefined) {
    const x = door + .78, y = h1 - .42, board = new T.PlaneGeometry(.92, .46), uv = board.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) + o.sign % 2) / 2, (uv.getY(i) + (o.sign < 2 ? 1 : 0)) / 2)
    b.add(m.iron, tube([[x, y, .02], [x, y + .06, .5], [x, y, 1.12]], .018, 10, 6)).add(m.iron, tube([[x, y - .36, .04], [x, y - .26, .4], [x, y - .02, .72]], .012, 10, 5))
    for (const z of [.3, .98]) b.add(m.iron, box(.012, .12, .012, 0), at(x, y - .06, z))
    b.add(m.timber, box(.045, .52, .98, .012), at(x, y - .37, .64), dark).add(m.snow, drift(.09, .05, .98, 2), at(x, y - .11, .64))
    for (const s of [-1, 1]) b.add(m.signs, board, at(x + s * .026, y - .37, .64, 0, s * Math.PI / 2))
  }
  b.base = new T.Matrix4()
  const [X, Z] = toWorld(o, 0, -d / 2 + .08); return {x: X, z: Z, hx: hw + .16, hz: d / 2 + .2, ry: o.ry, h: top + rise}
}

function barrel(b, m, x, z, y, s = 1) {
  b.add(m.plank, lathe([[.24, 0], [.3, .2], [.325, .42], [.3, .64], [.24, .84], [0, .84]], 16), at(x, y, z, 0, x, 0, s))
  for (const [h, r] of [[.1, .278], [.27, .317], [.57, .317], [.74, .278]]) b.add(m.iron, new T.TorusGeometry(r, .014, 5, 20), at(x, y + h * s, z, Math.PI / 2, 0, 0, s))
  b.add(m.snow, new T.SphereGeometry(.25, 14, 6, 0, 7, 0, Math.PI / 2), at(x, y + .83 * s, z, 0, 0, 0, [s, s * .45, s]))
}
function crate(b, m, x, z, y, ry, s = 1) {
  const M = at(x, y, z, 0, ry, 0, s); const put = (g, X, Y, Z) => b.add(m.plank, g, M.clone().multiply(at(X, Y, Z)))
  put(box(.6, .5, .5, .01), 0, .26, 0); for (const X of [-.28, .28]) for (const Z of [-.24, .24]) put(box(.07, .54, .07, .01), X, .27, Z)
  for (const Y of [.06, .47]) for (const Z of [-.262, .262]) put(box(.6, .07, .025, .005), 0, Y, Z)
  b.add(m.snow, drift(.6, .1, .52, x), M.clone().multiply(at(0, .5, 0)))
}
function bench(b, m, x, z, y, ry) {
  const M = at(x, y, z, 0, ry), put = (mat, g, X, Y, Z, rx = 0) => b.add(mat, g, M.clone().multiply(at(X, Y, Z, rx)))
  for (let i = 0; i < 3; i++) { put(m.plank, box(1.7, .045, .13, .015), 0, .36, -.15 + i * .15); put(m.plank, box(1.7, .11, .04, .015), 0, .55 + i * .14, -.27 - i * .03, -.16) }
  for (const s of [-1, 1]) for (const p of [[[s * .7, 0, .2], [s * .7, .2, .12], [s * .7, .34, .18]], [[s * .7, 0, -.28], [s * .7, .3, -.2], [s * .7, .9, -.36]], [[s * .7, .34, .18], [s * .7, .58, .2], [s * .7, .6, -.26]]]) put(m.iron, tube(p, .02, 10, 6), 0, 0, 0)
  put(m.snow, drift(.7, .09, .4, 4), .46, .38, -.02); put(m.snow, drift(1.68, .05, .07, 6), 0, .89, -.33)
}

export function buildVillage(scene, m, tier) {
  const b = new Batch(), colliders = [], lights = [], bulbs = [], chimneys = [], lanterns = [], glows = [], pools = [], spots = {}, r = random(77)
  const lit = {
    bulbs, chimneys,
    window(p, n, area) { glows.push({p: p.clone().addScaledVector(n, .12), size: 1.5 + area * .7, color: '#ff9d45', a: .2}); if (p.y < 2.4) pools.push({x: p.x + n.x * 1, z: p.z + n.z * 1, r: 2.1 + area * .4, c: [255, 150, 62], a: .5}) },
    lantern(p, ry, wall) {
      lanterns.push(at(p.x, p.y, p.z, 0, ry).multiply(at(0, 0, .218))); const c = p.clone().add(V(Math.sin(ry) * .218, .27, Math.cos(ry) * .218))
      lights.push({p: c.clone().add(V(Math.sin(ry) * .42, -.12, Math.cos(ry) * .42)), power: 1, flicker: r() * 9}); glows.push({p: c, size: 1.45, color: '#ffa04a', a: .4, flicker: 1}); pools.push({x: c.x + Math.sin(ry) * .35, z: c.z + Math.cos(ry) * .35, r: 3.1, c: [255, 160, 70], a: .72})
      if (wall) glows.push({p: c.clone().add(V(-Math.sin(ry) * .12, 0, -Math.cos(ry) * .12)), size: 3, color: '#ff8f3a', a: .2, flicker: 1})
    }
  }
  const shade = []
  for (const h of HOUSES) { const c = house(b, m, h, lit); colliders.push(c); shade.push(c) }

  // Lamp posts with the supplied lantern, joined by strings of lights
  const posts = []
  for (let i = 0; i < 6; i++) {
    const a = (30 + i * 60) * Math.PI / 180, x = Math.sin(a) * 6.5, z = Math.cos(a) * 6.5, ry = Math.atan2(-x, -z)
    b.add(m.stone, box(.44, .3, .44, .05), at(x, .12, z, 0, ry)).add(m.timber, box(.17, 3.3, .17, .025), at(x, 1.7, z, 0, ry)).add(m.timber, box(.28, .1, .28, .02), at(x, 3.36, z, 0, ry)).add(m.snow, drift(.3, .12, .3, i), at(x, 3.4, z, 0, ry))
    const spiral = new T.CatmullRomCurve3(Array.from({length: 26}, (_, k) => V(x + Math.sin(k * .95) * .12, .4 + k * .11, z + Math.cos(k * .95) * .12))); b.add(m.pine, pine(spiral, 300, .1, i + 2))
    for (let k = 0; k < 9; k++) bulbs.push(spiral.getPoint((k + .5) / 9).add(V(Math.sin(k * 3.2) * .05, 0, Math.cos(k * 3.2) * .05)))
    lit.lantern(V(x + Math.sin(ry) * .088, 1.95, z + Math.cos(ry) * .088), ry); posts.push(V(x, 3.28, z)); colliders.push({x, z, r: .24, h: 3.3, thin: true}); shade.push({x, z, r: .45})
  }
  const strand = (p, q, sag, n) => { const c = new T.CatmullRomCurve3([p, p.clone().lerp(q, .25).add(V(0, -sag * .75, 0)), p.clone().lerp(q, .5).add(V(0, -sag, 0)), p.clone().lerp(q, .75).add(V(0, -sag * .75, 0)), q]); b.add(m.iron, new T.TubeGeometry(c, 14, .008, 4)); for (let i = 1; i < n; i++) bulbs.push(c.getPoint(i / n).add(V(0, -.045, 0))) }
  posts.forEach((p, i) => { if (i !== 5) strand(p, posts[i + 1], .5, 14) })
  HOUSES.forEach((h, i) => { const [x, z] = toWorld(h, 0, .52); const near = posts.slice().sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0]; strand(near, V(x, h.h1 + h.h2 - .12, z), .35, 9) })

  // Fire pit with seats
  const fire = V(-4.9, 0, 3.7)
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.add(m.stone, box(.27, .24, .22, .07), at(fire.x + Math.sin(a) * .56, .1, fire.z + Math.cos(a) * .56, r(-.1, .1), a, r(-.1, .1))) }
  for (let i = 0; i < 5; i++) { const a = i * 1.26; b.add(m.timber, new T.CylinderGeometry(.05, .06, .66, 8), at(fire.x + Math.sin(a) * .15, .22, fire.z + Math.cos(a) * .15, .95 * Math.cos(a), 0, -.95 * Math.sin(a)), '#6b5a50') }
  lights.push({p: fire.clone().setY(1.05), power: 1.25, flicker: 3, fire: true}); glows.push({p: fire.clone().setY(.45), size: 2.6, color: '#ff7a2a', a: .24, flicker: 2}); pools.push({x: fire.x, z: fire.z, r: 4.2, c: [255, 122, 40], a: .72})
  colliders.push({x: fire.x, z: fire.z, r: .72, h: .4, thin: true}); spots.fire = fire
  const seat = {x: -6.35, z: 4.75, ry: Math.atan2(fire.x + 6.35, fire.z - 4.75)}; bench(b, m, seat.x, seat.z, 0, seat.ry); colliders.push({x: seat.x, z: seat.z, hx: .85, hz: .25, ry: seat.ry, h: .8, thin: true}); spots.bench = seat; shade.push({x: seat.x, z: seat.z, hx: .85, hz: .28, ry: seat.ry})

  // Clutter between houses, where presents hide
  const prop = (h, x, z) => { const [X, Z] = toWorld(h, x, z); return [X, Z, groundHeight(X, Z) - .02] }
  let [x, z, y] = prop(HOUSES[1], 3.55, -1); barrel(b, m, x, z, y); colliders.push({x, z, r: .4, h: .9, thin: true}); [x, z, y] = prop(HOUSES[1], 3.6, -1.75); barrel(b, m, x, z, y, .86); colliders.push({x, z, r: .36, h: .8, thin: true}); [x, z, y] = prop(HOUSES[1], 3.5, -.2); crate(b, m, x, z, y, .5); colliders.push({x, z, r: .42, h: .6, thin: true})
  ;[x, z, y] = prop(HOUSES[0], -3.75, .1); crate(b, m, x, z, y, 2.6); crate(b, m, x, z, y + .52, 2.9, .8); colliders.push({x, z, r: .45, h: 1, thin: true}); [x, z, y] = prop(HOUSES[4], -3.2, .5); barrel(b, m, x, z, y); colliders.push({x, z, r: .4, h: .9, thin: true})
  { // Log store behind the bakery
    const h = HOUSES[0], [X, Z] = toWorld(h, -2.05, -h.d - .52), Y = groundHeight(X, Z); for (let k = 0; k < 5; k++) for (let i = 0; i < 9 - k % 2; i++) b.add(m.timber, new T.CylinderGeometry(.095, .1, .62, 9), at(X - .82 + i * .2 + k % 2 * .1, Y + .08 + k * .17, Z, Math.PI / 2, i), i % 3 ? '#e8cfb0' : '#c9a98a')
    b.add(m.snow, drift(1.9, .16, .68, 8), at(X, Y + .84, Z)); colliders.push({x: X, z: Z, hx: .98, hz: .36, ry: 0, h: 1, thin: true}); shade.push({x: X, z: Z, hx: .98, hz: .36, ry: 0})
  }
  { // Snowman
    const X = 6.9, Z = 7.6, Y = groundHeight(X, Z), ry = Math.atan2(-X, -Z + 3), M = at(X, Y, Z, 0, ry), put = (mat, g, k, c) => b.add(mat, g, M.clone().multiply(k), c)
    const lump = (R, s) => { const g = new T.IcosahedronGeometry(R, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (noise(p.getX(i) * 5 + s, p.getY(i) * 5 + p.getZ(i) * 3) - .5) * .1; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .93, p.getZ(i) * k) } g.computeVertexNormals(); return g }
    put(m.snow, lump(.52, 1), at(0, .42, 0)); put(m.snow, lump(.38, 2), at(0, 1.08, 0)); put(m.snow, lump(.27, 3), at(0, 1.58, 0))
    put(m.cloth, new T.ConeGeometry(.045, .27, 9), at(0, 1.58, .36, Math.PI / 2), '#e0782c'); for (const s of [-1, 1]) { put(m.iron, new T.SphereGeometry(.032, 8, 6), at(s * .09, 1.66, .235)); put(m.timber, tube([[s * .32, 1.14, 0], [s * .6, 1.3, .06], [s * .86, 1.52, .02]], .02, 8, 5), at()); put(m.timber, tube([[s * .66, 1.35, .05], [s * .74, 1.52, .12]], .013, 4, 4), at()) }
    for (let i = 0; i < 5; i++) put(m.iron, new T.SphereGeometry(.018, 6, 5), at(-.08 + i * .04, 1.5 - Math.sin(i / 4 * Math.PI) * .03, .245)); for (const h of [.98, 1.14]) put(m.brass, new T.SphereGeometry(.03, 8, 6), at(0, h, .365 - Math.abs(h - 1.06) * .2))
    put(m.cloth, new T.TorusGeometry(.225, .06, 8, 22), at(0, 1.39, 0, Math.PI / 2, 0, 0, [1, 1, 1.1]), '#a8323a'); put(m.cloth, box(.12, .42, .035, .012), at(.13, 1.2, .33, -.12, 0, -.1), '#a8323a')
    put(m.timber, new T.CylinderGeometry(.2, .22, .26, 16), at(0, 1.95, -.02, -.09), '#5a5560'); put(m.timber, new T.CylinderGeometry(.33, .33, .03, 18), at(0, 1.82, -.01, -.09), '#5a5560'); put(m.cloth, new T.CylinderGeometry(.216, .222, .06, 16, 1, true), at(0, 1.87, -.012, -.09), '#a8323a')
    colliders.push({x: X, z: Z, r: .6, h: 1.9, thin: true}); shade.push({x: X, z: Z, r: .6})
  }
  // Snow-capped boundary wall, with a gate on the south path
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, X = Math.sin(a) * 18.9, Z = Math.cos(a) * 18.9; if (Math.abs(X) < 2.3 && Z > 0) continue; const Y = groundHeight(X, Z); b.add(m.stone, box(2.62, .95, .42, .07), at(X, Y + .28, Z, 0, a, r(-.02, .02))).add(m.snow, drift(2.66, .2, .52, i), at(X, Y + .73, Z, 0, a)) }
  for (const s of [-1, 1]) { b.add(m.stone, box(.66, 2.1, .66, .07), at(s * 2.05, .9, 18.6)).add(m.snow, drift(.72, .25, .72, s + 3), at(s * 2.05, 1.94, 18.6)); lit.lantern(V(s * 2.05, 1.15, 18.26), Math.PI); for (let k = 0; k < 6; k++) b.add(m.plank, box(.24, 1.15 + Math.sin(k / 5 * Math.PI) * .18, .05, .012), at(s * (.2 + k * .29), .7, 18.6), '#9a7358'); for (const h of [.45, 1.05]) b.add(m.timber, box(1.72, .1, .05, .01), at(s * .92, h, 18.55)) }

  // Chapel on the hill
  { const X = 19, Z = -43, Y = snowHeight(X, Z) - .5; b.base = at(X, Y, Z, 0, -.42, 0, 1.25); const w = 4.6, d = 7, h = 3.6
    const s = new T.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + 2.6], [-w / 2, h]].map(p => new T.Vector2(...p))); b.add(m.stone, new T.ExtrudeGeometry(s, {depth: d, bevelEnabled: false}), at(0, 0, -d))
    b.add(m.snow, sheet(10, 6, (u, v) => { const k = (u * 2 - 1) * 2.75; return [k, h + 2.85 - Math.abs(k) * 1.13, .3 - v * (d + .6), k, v * d] })).add(m.stone, box(1.9, 6.6, 1.9, .05), at(0, 3.3, .5)).add(m.snow, new T.ConeGeometry(1.5, 3.9, 4, 3), at(0, 8.5, .5, 0, Math.PI / 4))
    for (const [px, py, W, H] of [[0, 4.9, .5, 1.1], [0, 1.9, .8, 1.6]]) { const g = new T.PlaneGeometry(W, H), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, .06 + uv.getX(i) * .1, .4 + uv.getY(i) * .4); b.add(m.rooms, g, at(px, py, 1.47)); glows.push({p: V(px, py, 1.7).applyMatrix4(b.base), size: 5, color: '#ff9d45', a: .32}) }
    b.base = new T.Matrix4() }
  b.flush(scene)

  // Ground. Two painted maps carry warm light and contact shading at no runtime cost.
  const SPAN = 44, S = tier.map, paint = (bg, f, smoothPx) => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, S, S); if (smoothPx) g.filter = `blur(${smoothPx}px)`; g.setTransform(S / SPAN, 0, 0, S / SPAN, S / 2, S / 2); f(g); const t = new T.CanvasTexture(c); t.channel = 1; t.flipY = false; return t }
  const lightMap = paint('#000', g => { g.globalCompositeOperation = 'lighter'; const pool = ({x, z, r, c, a}) => { const q = g.createRadialGradient(x, z, 0, x, z, r), k = n => `rgba(${c},${a * n})`; q.addColorStop(0, k(1)); q.addColorStop(.25, k(.56)); q.addColorStop(.55, k(.17)); q.addColorStop(1, k(0)); g.fillStyle = q; g.fillRect(x - r, z - r, r * 2, r * 2) }; pools.forEach(pool); pool({x: 0, z: 0, r: 6.6, c: [255, 170, 84], a: .62}) })
  lightMap.colorSpace = T.SRGBColorSpace
  const aoMap = paint('#fff', g => { g.fillStyle = '#4a4a4a'; for (const c of shade) { g.save(); g.translate(c.x, c.z); if (c.r) { g.beginPath(); g.arc(0, 0, c.r, 0, 7); g.fill() } else { g.rotate(-c.ry); g.fillRect(-c.hx - .1, -c.hz - .1, c.hx * 2 + .2, c.hz * 2 + .2) } g.restore() } g.beginPath(); g.arc(0, 0, 1.25, 0, 7); g.fill() }, Math.max(2, S / 180))
  const painted = (geo, mat, extra) => { const p = geo.attributes.position, uv = new Float32Array(p.count * 2), uv1 = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv.set([p.getX(i), p.getZ(i)], i * 2); uv1.set([p.getX(i) / SPAN + .5, p.getZ(i) / SPAN + .5], i * 2) } geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setAttribute('uv1', new T.BufferAttribute(uv1, 2)); Object.assign(mat, {lightMap, lightMapIntensity: extra, aoMap}); const mesh = new T.Mesh(geo, mat); mesh.receiveShadow = true; scene.add(mesh); return mesh }
  painted(new T.PlaneGeometry(30, 42).rotateX(-Math.PI / 2).translate(0, 0, 4), m.cobble, 5).name = 'cobbles'
  const N = tier.ground, warp = t => 15 * t + 75 * t ** 5
  painted(sheet(N, N, (u, v) => { const X = warp(u * 2 - 1), Z = warp(v * 2 - 1); return [X, snowHeight(X, Z), Z, 0, 0] }), m.ground, 2.6).name = 'snowfield'

  // Mountain ring
  { const n = 300, k = 16, pos = [], col = [], idx = [], c = new T.Color(), lo = new T.Color('#3b5688'), hi = new T.Color('#a9bfe6'), rock = new T.Color('#2a3f6d')
    for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, u = Math.cos(a), w = Math.sin(a), ridge = f => 1 - Math.abs(noise(u * f + 9, w * f + 4) * 2 - 1), peak = 10 + 30 * ridge(2.6) ** 1.6 + 13 * ridge(6.3) + 5 * ridge(15), t = j / k, R = 172 - t * 14 + noise(u * 26 + 40, w * 26 + j * .7) * 16, y = -6 + (peak + 6) * t + (j && j < k ? (noise(u * 30, w * 30 + j * 2.3) - .5) * 5 : 0)
      pos.push(u * R, y, w * R); c.copy(lo).lerp(hi, smooth(.25, 1, t) * .8).lerp(rock, smooth(.42, .66, noise(u * 46 + j * 1.1, w * 46 - j * .9)) * .8 * smooth(.2, .55, t)); col.push(c.r, c.g, c.b) }
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); const mesh = new T.Mesh(g, new T.MeshBasicMaterial({vertexColors: true, fog: false, side: T.DoubleSide})); mesh.name = 'mountains'; scene.add(mesh) }

  // Trunk and lowest boughs of the supplied tree. The wide circle keeps heads out of the branches.
  colliders.push({x: 0, z: 0, r: 1.95, h: 5, tree: true})
  return {colliders, lights, bulbs, chimneys, lanterns, glows, spots, houses: HOUSES, toWorld}
}

// Push a circle out of every collider. Returns true when something was touched.
export function collide(p, radius, colliders) {
  let hit = false
  for (const c of colliders) {
    let dx = p.x - c.x, dz = p.z - c.z
    if (c.r) { const d = Math.hypot(dx, dz) || .001, k = c.r + radius; if (d < k) { p.x = c.x + dx / d * k; p.z = c.z + dz / d * k; hit = true } continue }
    const cs = Math.cos(c.ry), sn = Math.sin(c.ry), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz))
    let ox = lx - qx, oz = lz - qz, d = Math.hypot(ox, oz)
    if (d >= radius) continue
    hit = true
    if (d < 1e-4) { if (c.hx - Math.abs(lx) < c.hz - Math.abs(lz)) { ox = Math.sign(lx) || 1; oz = 0; d = -(c.hx - Math.abs(lx)) } else { ox = 0; oz = Math.sign(lz) || 1; d = -(c.hz - Math.abs(lz)) } } else { ox /= d; oz /= d }
    const k = radius - d, nx = lx + ox * k, nz = lz + oz * k; p.x = c.x + nx * cs + nz * sn; p.z = c.z - nx * sn + nz * cs
  }
  const r = Math.hypot(p.x, p.z); if (r > EDGE - radius) { p.x *= (EDGE - radius) / r; p.z *= (EDGE - radius) / r; hit = true }
  return hit
}
// First distance along a ray that meets a solid thing. Used by the camera.
export function rayHit(o, dir, max, colliders, pad = .22, props = false) {
  let best = max
  for (const c of colliders) {
    if (c.thin && !props) continue
    const dx = o.x - c.x, dz = o.z - c.z; let t0 = 0, t1 = best
    if (c.r) {
      const R = c.r * (c.tree ? .82 : 1) + pad, A = dir.x ** 2 + dir.z ** 2, B = dx * dir.x + dz * dir.z, D = B * B - A * (dx * dx + dz * dz - R * R); if (D < 0 || A < 1e-6) continue
      t0 = (-B - Math.sqrt(D)) / A; t1 = (-B + Math.sqrt(D)) / A; if (t0 < 0) continue
    } else {
      const cs = Math.cos(c.ry), sn = Math.sin(c.ry), L = [dx * cs - dz * sn, dx * sn + dz * cs], q = [dir.x * cs - dir.z * sn, dir.x * sn + dir.z * cs], H = [c.hx + pad, c.hz + pad]; let miss = false
      for (let i = 0; i < 2; i++) { if (Math.abs(q[i]) < 1e-6) { if (Math.abs(L[i]) > H[i]) miss = true; continue } const a = (-H[i] - L[i]) / q[i], b = (H[i] - L[i]) / q[i]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)) }
      if (miss || t0 > t1 || t0 <= 0) continue
    }
    if (t0 < best && o.y + dir.y * t0 < c.h) best = t0
  }
  return best
}
