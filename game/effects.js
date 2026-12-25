import * as T from 'three'
import {V, random} from './build.js'

const attr = (list, n) => new T.Float32BufferAttribute(list, n)
const tail = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const shared = {uTime: {value: 0}, uScale: {value: 800}, uNight: {value: 1}}
export const setNight = n => { shared.uNight.value = n }
const points = (attributes, vertexShader, fragmentShader, extra = {}) => {
  const g = new T.BufferGeometry(); for (const k in attributes) g.setAttribute(k, attributes[k])
  const {uniforms, ...rest} = extra, p = new T.Points(g, new T.ShaderMaterial({uniforms: {...shared, ...uniforms}, vertexShader, fragmentShader, transparent: true, depthWrite: false, ...rest})); p.frustumCulled = false; return p
}
const cssColor = c => { const k = new T.Color(c); return [k.r, k.g, k.b] }

export function sky() {
  const m = new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false, uniforms: shared, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `
    varying vec3 d; uniform float uTime, uNight;
    float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float soft(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
    vec3 stars(vec3 n, float size, float rare){ vec3 q = floor(n * size), f = fract(n * size) - .5; float s = h(q); return smoothstep(rare, 1., s) * smoothstep(.34, .0, length(f)) * (.72 + .28 * sin(uTime * (1. + fract(s * 77.) * 2.) + s * 900.)) * mix(vec3(1.5, 1.7, 2.2), vec3(2.1, 1.7, 1.3), fract(s * 331.)); }
    vec3 night(vec3 n, float y){
      vec3 c = mix(vec3(.013, .020, .046), vec3(.003, .005, .016), smoothstep(0., .5, y)) + vec3(.030, .016, .008) * exp(-y * 11.);
      float band = dot(n, normalize(vec3(.55, .38, .74))), haze = exp(-band * band * 16.) * (.35 + .9 * soft(n * 5.) * soft(n * 13. + 4.)); float up = smoothstep(.03, .3, y);
      c += haze * vec3(.022, .026, .050) * up + (stars(n, 190., .9955) + stars(n, 120., .9982) * 1.7 + stars(n, 260., .985) * haze * .6) * up;
      // Now and then, a wish
      float k = floor(uTime / 17.), t = fract(uTime / 17.) * 17.; vec3 a = normalize(vec3(h(vec3(k)) * 1.6 - .8, .42 + .2 * h(vec3(k + 3.)), -1.)), v = normalize(vec3(h(vec3(k + 7.)) > .5 ? 1. : -1., -.38, .1)); vec3 r = n - a; float along = dot(r, v) - t * .75, off = length(r - v * dot(r, v));
      return c + step(t, .9) * smoothstep(-.26, 0., along) * step(along, 0.) * smoothstep(.0028, .0, off) * smoothstep(.9, .5, t) * vec3(1.8, 1.9, 2.2);
    }
    void main(){
      vec3 n = normalize(d); float y = max(n.y, 0.); float sun = pow(max(dot(normalize(vec3(n.x, 0., n.z)), normalize(vec3(-.62, 0., -.78))), 0.), 3.);
      vec3 c = mix(vec3(.12,.21,.43), vec3(.022,.045,.135), smoothstep(.0, .62, y));
      c = mix(c, mix(vec3(.30,.31,.52), vec3(.92,.42,.24), sun), exp(-y * 7.) * (.35 + .6 * sun));
      vec3 q = floor(n * 190.); float s = h(q); vec3 f = fract(n * 190.) - .5;
      c += smoothstep(.9975, 1., s) * smoothstep(.3, .0, length(f)) * smoothstep(.12, .4, y) * (.7 + .3 * sin(uTime * 2. + s * 900.)) * vec3(1.6, 1.7, 2.);
      float m = dot(n, normalize(vec3(.46, .40, -.79))); c += smoothstep(.99925, .9995, m) * vec3(1.7, 1.62, 1.4) + pow(max(m, 0.), 260.) * vec3(.34,.38,.5) + pow(max(m, 0.), 26.) * vec3(.05,.07,.12);
      if (uNight > .5) c = night(n, y);
      gl_FragColor = vec4(c, 1.); ${tail} }`})
  const s = new T.Mesh(new T.SphereGeometry(230, 32, 20), m); s.renderOrder = -1; s.frustumCulled = false; return s
}

export function snowfall(count) {
  const r = random(5), p = [], a = []; for (let i = 0; i < count; i++) { p.push(r(), r(), r()); a.push(r(), r(.5, 1)) }
  return points({position: attr(p, 3), a: attr(a, 2)}, `
    attribute vec2 a; uniform float uTime, uScale; uniform vec3 uCam; varying float v;
    void main(){ vec3 B = vec3(26., 15., 26.); vec3 w = position * B; w.y -= uTime * (.75 + a.y * .7); w.x += uTime * .32 + sin(uTime * .8 + a.x * 40.) * .4; w.z += cos(uTime * .6 + a.x * 60.) * .4;
      w = mod(w - uCam + B * .5, B) - B * .5; vec4 mv = viewMatrix * vec4(w + uCam, 1.); float z = -mv.z; v = smoothstep(.4, 1.6, z) * smoothstep(13., 8., z) * (.45 + .5 * a.y);
      gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uScale * (.016 + .022 * a.y * a.x) / max(z, .1), 1.4, 22.); }`,
    `varying float v; uniform float uNight; void main(){ float d = length(gl_PointCoord - .5); float k = smoothstep(.5, .12, d) * v; if (k < .01) discard; gl_FragColor = vec4(vec3(.93,.96,1.) * mix(1., .34, uNight), k); ${tail} }`, {uniforms: {uCam: {value: V()}}})
}

// Soft halos around every light source, in one draw call
export function halos(list) {
  const p = [], c = [], a = []; for (const g of list) { p.push(g.p.x, g.p.y, g.p.z); c.push(...cssColor(g.color)); a.push(g.size, g.a, g.flicker || 0) }
  return points({position: attr(p, 3), c: attr(c, 3), a: attr(a, 3)}, `
    attribute vec3 c, a; uniform float uTime, uScale; varying vec3 vc; varying float va;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); float n = length(mv.xyz); mv.xyz *= 1. - min(.35, .3 / n); float ph = position.x * 7. + position.z * 3.;
      va = a.y * (1. - a.z * .11 * (sin(uTime * 9. + ph) * .5 + sin(uTime * 13.7 + ph * 2.) * .5)) * exp(-n * .014) * smoothstep(.5, 3.2, n); vc = c; gl_Position = projectionMatrix * mv; gl_PointSize = min(uScale * a.x / max(n, .4), 620.); }`,
    `varying vec3 vc; varying float va; void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = max(0., 1. - d); k = k * k * (.35 + .65 * k); gl_FragColor = vec4(vc * k * va * 1.5, 1.); ${tail} }`, {blending: T.AdditiveBlending})
}

export function smoke(chimneys, each) {
  const r = random(9), p = [], a = []; for (const c of chimneys) for (let i = 0; i < each; i++) { p.push(c.x, c.y, c.z); a.push((i + r()) / each, r()) }
  return points({position: attr(p, 3), a: attr(a, 2)}, `
    attribute vec2 a; uniform float uTime, uScale; varying float v; varying float s;
    void main(){ float t = fract(a.x + uTime * .055); s = a.y; vec3 w = position + vec3(t * t * 2.6 + sin(uTime * .5 + a.y * 9.) * .25 * t, t * 4.6, sin(a.y * 20. + t * 4.) * .35 * t); vec4 mv = viewMatrix * vec4(w, 1.); v = smoothstep(0., .1, t) * (1. - t) * .34; gl_Position = projectionMatrix * mv; gl_PointSize = min(uScale * (.45 + t * 1.9) / -mv.z, 400.); }`,
    `varying float v; varying float s; uniform float uNight; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) + .06 * sin(q.x * 14. + s * 30.) * sin(q.y * 12. + s * 17.); gl_FragColor = vec4(mix(vec3(.36,.42,.6), vec3(.62,.58,.66), s) * mix(1., .13, uNight), smoothstep(.5, .05, d) * v); ${tail} }`)
}

export function flames(at) {
  const m = new T.ShaderMaterial({uniforms: shared, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'varying vec2 u; void main(){ u = uv; vec4 o = modelMatrix * vec4(0.,0.,0.,1.); vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); gl_Position = projectionMatrix * viewMatrix * vec4(o.xyz + r * position.x + vec3(0., position.y, 0.), 1.); }', fragmentShader: `
    varying vec2 u; uniform float uTime; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){ vec2 p = vec2((u.x - .5) * 2., u.y); float w = n(vec2(p.x * 2.4, p.y * 2.4 - uTime * 2.6)) * .6 + n(vec2(p.x * 5., p.y * 5. - uTime * 4.2)) * .4; float e = 1. - abs(p.x + (w - .5) * .75 * p.y) / (.72 * (1. - p.y * .82)); float k = smoothstep(0., .75, e * (1.25 - p.y) + (w - .55) * .9) * smoothstep(0., .08, p.y) * smoothstep(1., .55, p.y);
      gl_FragColor = vec4(mix(vec3(.95,.17,.02), vec3(1.5,.82,.24), smoothstep(.35, 1., k * (1.3 - p.y))) * k, 1.); ${tail} }`})
  const f = new T.Mesh(new T.PlaneGeometry(.95, 1.15).translate(0, .57, 0), m); f.position.copy(at).setY(.17); f.frustumCulled = false; return f
}

// Gold motes for presents and hugs
export class Sparkles {
  constructor(n = 90) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.s = new Float32Array(n * 3)
    this.obj = points({position: new T.BufferAttribute(this.v, 3), o: new T.BufferAttribute(this.p, 3), s: new T.BufferAttribute(this.s, 3)}, `
      attribute vec3 o, s; uniform float uTime, uScale; varying float v; void main(){ float t = uTime - s.x, k = t / s.y; v = k < 0. || k > 1. ? 0. : (1. - k) * smoothstep(0., .08, k); vec3 w = o + position * (1. - exp(-t * 1.6)) + vec3(sin(t * 3. + s.z * 20.) * .06, t * .16, 0.); vec4 mv = viewMatrix * vec4(w, 1.); gl_Position = v > 0. ? projectionMatrix * mv : vec4(2., 2., 2., 1.); gl_PointSize = uScale * (.03 + s.z * .05) / max(-mv.z, .2); }`,
      `varying float v; void main(){ vec2 q = abs(gl_PointCoord - .5) * 2.; float k = max(0., 1. - length(q)); k = k * k + .5 * max(0., 1. - q.x * 9.) * (1. - q.y) + .5 * max(0., 1. - q.y * 9.) * (1. - q.x); gl_FragColor = vec4(vec3(1.7, 1.1, .5) * k * v, 1.); ${tail} }`, {blending: T.AdditiveBlending})
  }
  burst(at, count = 40, force = 1) { for (let k = 0; k < count; k++) { const i = this.i++ % this.n, a = Math.random() * 6.283, y = Math.random(); this.p.set([at.x, at.y, at.z], i * 3); this.v.set([Math.sin(a) * force * (.3 + Math.random() * .6), y * force * 1.1, Math.cos(a) * force * (.3 + Math.random() * .6)], i * 3); this.s.set([shared.uTime.value + Math.random() * .25, 1.3 + Math.random() * 1.5, Math.random()], i * 3) } for (const k of ['position', 'o', 's']) this.obj.geometry.attributes[k].needsUpdate = true }
}

export class Footprints {
  constructor(n = 70) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.filter = 'blur(3px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(17, 8, 30, 27, 11); g.roundRect(19, 39, 26, 17, 7); g.fill()
    this.mesh = new T.InstancedMesh(new T.PlaneGeometry(.24, .34).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: '#24365f', alphaMap: new T.CanvasTexture(c), transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}), n)
    this.mesh.frustumCulled = false; this.n = n; this.i = 0; const zero = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, zero)
  }
  add(x, y, z, ry) { this.mesh.setMatrixAt(this.i++ % this.n, new T.Matrix4().makeRotationY(ry).setPosition(x, y, z)); this.mesh.instanceMatrix.needsUpdate = true }
}
export function tick(time, height, fov, cam, snow) { shared.uTime.value = time; shared.uScale.value = height / (2 * Math.tan(fov * Math.PI / 360)); snow.material.uniforms.uCam.value.copy(cam.position) }
