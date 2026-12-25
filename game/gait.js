// Walk and run cycles, built from each character's own leg length. A planted foot stays planted, knees bend to reach it,
// and the hips, chest and arms follow. The supplied models and their clips are not changed.
import * as T from 'three'

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), rad = Math.PI / 180, TAU = Math.PI * 2, {lerp, smoothstep, clamp} = T.MathUtils
const turn = (x = 0, y = 0, z = 0) => Q().setFromEuler(new T.Euler(x * rad, y * rad, z * rad, 'YXZ'))
const between = (a, b) => Q().setFromUnitVectors(a.clone().normalize(), b.clone().normalize())

// stride: reach of each step as a share of leg length. stance: share of the cycle a foot is down.
export const STYLES = {
  woman: {
    Walk: {time: .8, stride: .56, stance: .6, lift: .13, bob: .016, sway: .017, yaw: 7, roll: 3, chest: 6, lean: 1.5, arm: 19, elbow: 14, tuck: 5, narrow: .8, toe: 34, heel: 15},
    Run: {time: .6, stride: .62, stance: .37, lift: .42, bob: .034, sway: .01, yaw: 8, roll: 2.5, chest: 9, lean: 8, arm: 31, elbow: 54, tuck: 4, narrow: .72, toe: 42, heel: 6}
  },
  man: {
    Walk: {time: .88, stride: .56, stance: .6, lift: .11, bob: .014, sway: .021, yaw: 5, roll: 2, chest: 7, lean: 2, arm: 22, elbow: 12, tuck: 4, narrow: .9, toe: 32, heel: 16},
    Run: {time: .64, stride: .62, stance: .37, lift: .4, bob: .034, sway: .012, yaw: 6, roll: 2, chest: 9, lean: 9, arm: 34, elbow: 52, tuck: 3, narrow: .8, toe: 42, heel: 6}
  }
}
const BODY = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'ClavicleL', 'ArmL', 'ForearmL', 'HandL', 'ClavicleR', 'ArmR', 'ForearmR', 'HandR', 'ThighL', 'ShinL', 'FootL', 'ThighR', 'ShinR', 'FootR']

// bones must be standing in their rest pose when this is called
export function makeGait(name, bones, style, frames = 36) {
  const rest = {}; for (const b of BODY) rest[b] = {p: bones[b].getWorldPosition(V()), q: bones[b].getWorldQuaternion(Q()), up: bones[b].parent.getWorldQuaternion(Q())}
  const hipsParent = bones.Hips.parent.matrixWorld.clone().invert(), L1 = rest.ThighL.p.distanceTo(rest.ShinL.p), L2 = rest.ShinL.p.distanceTo(rest.FootL.p), L = L1 + L2, s = style, reach = s.stride * L, ball = L * .3, run = s.stance < .5
  const times = [], values = Object.fromEntries(BODY.map(b => [b, []])), hipsAt = []

  // Where the ankle is, relative to standing, at phase t. Contact is t = 0.
  const foot = t => {
    let z, y = 0, pitch
    if (t < s.stance) {
      const k = t / s.stance, push = smoothstep(k, .52, 1), land = 1 - smoothstep(k, 0, .2); pitch = push * s.toe - land * s.heel; z = lerp(reach, -reach, k)
      y = Math.sin(push * s.toe * rad) * ball + Math.sin(land * s.heel * rad) * ball * .35; z += (1 - Math.cos(push * s.toe * rad)) * ball
    } else {
      const k = (t - s.stance) / (1 - s.stance), m = 2 * reach * (1 - s.stance) / s.stance * .55, from = -reach + (1 - Math.cos(s.toe * rad)) * ball, a = k * k * k, b = k * k
      // Leaves at ground speed, overtakes the body, then slows to meet the ground
      z = (2 * a - 3 * b + 1) * from - (a - 2 * b + k) * m + (3 * b - 2 * a) * reach - (a - b) * m
      y = lerp(Math.sin(s.toe * rad) * ball, Math.sin(s.heel * rad) * ball * .35, smoothstep(k, 0, 1)) + Math.sin(Math.PI * Math.pow(k, .82)) * s.lift * L * (run ? .8 : .7)
      pitch = lerp(s.toe * (1 + .35 * Math.sin(Math.PI * Math.min(1, k * 2))), -s.heel, smoothstep(k, .1, .9))
    }
    return {z, y, pitch}
  }
  const low = L - Math.sqrt(Math.max(.01, (L * .992) ** 2 - (reach * (run ? .8 : .93)) ** 2)), soft = L * (run ? .018 : .05)

  for (let i = 0; i <= frames; i++) {
    const t = i % frames / frames, a = t * TAU, mid = run ? s.stance / 2 : s.stance / 2 - .02, D = {}
    // Walking, the body is highest over a straight leg. Running, it sinks over the leg and floats between steps.
    const wave = Math.cos((t - mid) * TAU * 2), drop = run ? low * .62 + wave * s.bob : lerp(low, soft, .5 + .5 * wave) * .82 + soft * .3
    const side = Math.cos((t - mid) * TAU), off = V(side * s.sway * Math.sign(rest.ThighL.p.x), -drop, run ? .02 : .008 * wave)
    D.Hips = turn(s.lean * .45, -Math.cos(a) * s.yaw * Math.sign(rest.ThighL.p.x), side * s.roll * Math.sign(rest.ThighL.p.x)); const hips = rest.Hips.p.clone().add(off)
    D.Spine = turn(s.lean * .7, 0, 0); D.Chest = turn(s.lean + wave * (run ? 1.4 : .7), Math.cos(a - .15) * s.chest * Math.sign(rest.ThighL.p.x), -side * s.roll * .45 * Math.sign(rest.ThighL.p.x))
    D.Neck = turn(s.lean * .6, 0, 0); D.Head = turn(s.lean * .25 - wave * (run ? 1.6 : 1), Math.cos(a - .15) * s.chest * .12 * Math.sign(rest.ThighL.p.x), -side * .8)
    for (const [S, o] of [['L', 0], ['R', .5]]) {
      const w = Math.sign(rest['Arm' + S].p.x), swing = -Math.cos(a - o * TAU - .22), bend = s.elbow + (swing > 0 ? 1 : .55) * swing * s.elbow * (run ? .2 : .7)
      D['Clavicle' + S] = D.Chest.clone(); D['Arm' + S] = D.Chest.clone().multiply(turn(-swing * s.arm + (run ? 14 : 2), 0, -w * s.tuck)); D['Forearm' + S] = D['Arm' + S].clone().multiply(turn(-bend, run ? -w * 14 : -w * 4, 0)); D['Hand' + S] = D['Forearm' + S].clone()
      const f = foot((t + 1 - o) % 1), T0 = rest['Thigh' + S], hip = hips.clone().add(T0.p.clone().sub(rest.Hips.p).applyQuaternion(D.Hips)), ankle = rest['Foot' + S].p.clone(); ankle.x *= s.narrow; ankle.y += f.y; ankle.z += f.z
      const to = ankle.clone().sub(hip), d = clamp(to.length(), Math.abs(L1 - L2) + .01, L * .998), u = to.normalize(), fw = V(0, 0, 1).addScaledVector(u, -u.z).normalize(), c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)
      const knee = hip.clone().addScaledVector(u, L1 * c).addScaledVector(fw, L1 * Math.sqrt(1 - c * c)), end = hip.clone().addScaledVector(u, d)
      D['Thigh' + S] = between(rest['Shin' + S].p.clone().sub(T0.p), knee.clone().sub(hip)); D['Shin' + S] = between(rest['Foot' + S].p.clone().sub(rest['Shin' + S].p), end.sub(knee)); D['Foot' + S] = turn(f.pitch, 0, 0)
    }
    times.push(i / frames * s.time); hipsAt.push(...hips.applyMatrix4(hipsParent).toArray())
    for (const b of BODY) { const up = bones[b].parent.name, parent = D[up] ? D[up].clone().multiply(rest[b].up) : rest[b].up.clone(); values[b].push(D[b].clone().multiply(rest[b].q).premultiply(parent.invert())) }
  }
  const tracks = BODY.map(b => { const v = []; values[b].forEach((q, i) => { if (i && q.dot(values[b][i - 1]) < 0) q.set(-q.x, -q.y, -q.z, -q.w); v.push(q.x, q.y, q.z, q.w) }); return new T.QuaternionKeyframeTrack(b + '.quaternion', times, v) })
  tracks.push(new T.VectorKeyframeTrack('Hips.position', times, hipsAt))
  return {clip: new T.AnimationClip(name, s.time, tracks), speed: 2 * reach / (s.stance * s.time)}
}
