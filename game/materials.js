import * as T from 'three'

const root = new URL('./textures/', import.meta.url).href
export function loadMaterials(manager, tier) {
  const loader = new T.TextureLoader(manager)
  const tex = (name, metres, color = false) => {
    const t = loader.load(root + name + '.webp'); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = tier.anisotropy
    if (metres) t.repeat.setScalar(1 / metres)
    if (color) t.colorSpace = T.SRGBColorSpace
    return t
  }
  const pbr = (name, metres, extra = {}) => {
    const orm = tex(name + '_orm', metres)
    const m = new T.MeshStandardMaterial({name, vertexColors: true, map: tex(name + '_albedo', metres, true), normalMap: tex(name + '_normal', metres), roughnessMap: orm, aoMap: orm, metalness: 0, ...extra})
    return m
  }
  const flat = (name, color, roughness, metalness = 0, extra = {}) => new T.MeshStandardMaterial({name, color, roughness, metalness, vertexColors: true, ...extra})
  const m = {
    cobble: pbr('cobble', 3.2, {vertexColors: false}), ground: pbr('snow', 3.4, {vertexColors: false}),
    snow: pbr('snow', 2.1, {side: T.DoubleSide}), stone: pbr('stone', 1.7), plaster: pbr('plaster', 2.6), timber: pbr('timber', 1.1, {color: new T.Color(1.75, 1.6, 1.5)}), plank: pbr('plank', .95),
    slate: pbr('slate', 1.9, {side: T.DoubleSide}),
    ice: flat('ice', '#bcd8f5', .12, 0, {envMapIntensity: 1.6, transparent: true, opacity: .82}), iron: flat('iron', '#2b2c33', .48, .75), brass: flat('brass', '#d09a45', .3, .85),
    pine: flat('pine', '#3f7a4b', .85, 0, {side: T.DoubleSide}), cloth: flat('cloth', '#ffffff', .85),
    wrap: new T.MeshStandardMaterial({name: 'wrap', map: tex('wrap', 0, true), roughness: .5}),
    rooms: new T.MeshBasicMaterial({name: 'rooms', map: tex('rooms', 0, true), vertexColors: true, color: new T.Color(1.55, 1.4, 1.2)}),
    signs: new T.MeshStandardMaterial({name: 'signs', map: tex('signs', 0, true), roughness: .55, vertexColors: true})
  }
  m.ice.userData.noShadow = m.rooms.userData.noShadow = m.pine.userData.noShadow = true
  if (tier.name !== 'high') for (const k of ['timber', 'plank', 'iron', 'cloth', 'brass']) m[k].userData.noShadow = true
  m.ground.normalScale.setScalar(1.7)
  return m
}
