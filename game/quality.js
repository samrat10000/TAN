// Graphics levels. "Auto" picks one, then adapts resolution, and steps down if the device struggles.
export const TIERS = {
  low: {name: 'low', textures: 'lo', player: [1], man: [2], tree: [2], lantern: 2, ratio: 1, shadow: 0, bloom: false, lights: 1, snow: 700, ground: 96, map: 512, forest: 20, anisotropy: 1, smoke: 6},
  medium: {name: 'medium', textures: 'lo', player: [1], man: [1, 2], tree: [1, 2], lantern: 1, ratio: 1.5, shadow: 1024, bloom: false, lights: 2, snow: 1500, ground: 132, map: 1024, forest: 34, anisotropy: 4, smoke: 9},
  high: {name: 'high', textures: 'hi', player: [0], man: [0, 1, 2], tree: [0, 1, 2], lantern: 0, ratio: 2, shadow: 2048, bloom: true, lights: 3, snow: 3200, ground: 170, map: 1536, forest: 48, anisotropy: 8, smoke: 12}
}
export function firstTier() {
  const touch = matchMedia('(pointer:coarse)').matches, memory = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4
  if (touch) return memory <= 2 || cores <= 4 ? 'low' : 'medium'
  return memory >= 8 && cores >= 8 ? 'high' : 'medium'
}
// Keeps the frame rate steady by nudging resolution between 60% and 100% of the level's limit.
export class Governor {
  constructor(apply) { this.apply = apply; this.scale = 1; this.sum = this.count = this.slow = 0; this.fps = 60 }
  frame(ms) {
    if (ms > 250) return
    this.sum += ms; this.count++
    if (this.sum < 1500) return
    const avg = this.sum / this.count; this.fps = 1000 / avg; this.sum = this.count = 0
    if (avg > 25 && this.scale > .6) { this.scale = Math.max(.6, this.scale - .12); this.apply(this.scale) }
    else if (avg < 17.5 && this.scale < 1) { this.scale = Math.min(1, this.scale + .05); this.apply(this.scale) }
    this.slow = avg > 34 && this.scale <= .6 ? this.slow + 1 : 0
  }
}
