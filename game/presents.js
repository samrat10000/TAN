import * as T from 'three'
import {at, box, Batch} from './build.js'
// Interim present with a separate lid. Codex can replace it: see ASSET_REQUESTS.md.
export function makePresent(m, k) {
  const root = new T.Group(), base = new T.Group(), lid = new T.Group(), [w, h] = [[.34, .24], [.3, .3], [.4, .2]][k % 3], ribbon = ['#e2b355', '#a32632', '#1f5a47'][k % 3], cell = [0, 2, 3][k % 3]
  const wrapped = (W, H, D) => { const g = box(W, H, D, .008), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (cell + .06 + (uv.getX(i) / W + .5) % 1 * .88) / 4, uv.getY(i) / .42 + .5); return g }
  const a = new Batch(); a.add(m.wrap, wrapped(w, h, w), at(0, h / 2, 0)); for (const r of [0, Math.PI / 2]) a.add(m.cloth, box(.05, h + .003, w + .008, .003), at(0, h / 2, 0, 0, r), ribbon); a.add(m.rooms, new T.PlaneGeometry(w * .86, w * .86).rotateX(-Math.PI / 2), at(0, h + .001, 0), '#ffd9a0'); a.flush(base)
  const b = new Batch(); b.add(m.wrap, wrapped(w + .025, .07, w + .025), at(0, .035, 0)); for (const r of [0, Math.PI / 2]) b.add(m.cloth, box(.052, .074, w + .032, .003), at(0, .035, 0, 0, r), ribbon)
  for (let i = 0; i < 6; i++) { const q = i / 6 * 6.283; b.add(m.cloth, new T.TorusGeometry(.043, .012, 5, 14), at(Math.sin(q) * .046, .1, Math.cos(q) * .046, 0, q + Math.PI / 2, 0, [1.15, .8, 1.9]), ribbon) } b.add(m.cloth, new T.SphereGeometry(.024, 10, 8), at(0, .1, 0), ribbon); b.flush(lid)
  lid.position.y = h - .045; root.add(base, lid)
  return {root, lid, h, open: 0, rest: h - .045, setOpen(t) { this.open = t; const e = 1 - (1 - t) ** 3; lid.position.set(e * w * .82, this.rest + Math.sin(Math.min(1, t) * Math.PI) * .3 - e * (this.rest - .03), 0); lid.rotation.z = -e * 1.2 }}
}
