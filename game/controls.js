// Touch: left thumb moves, anywhere else swipes the camera. Desktop: WASD, mouse drag, wheel.
export class Controls {
  constructor(canvas, stick) {
    this.x = this.y = 0; this.run = false; this.lookX = this.lookY = 0; this.zoom = 0; this.keys = new Set(); this.lastLook = -9; this.press = new Set()
    const knob = stick.firstElementChild, looks = new Map(); let pad = null, gap = 0
    const move = e => { const dx = e.clientX - pad.x, dy = e.clientY - pad.y, l = Math.hypot(dx, dy), k = Math.min(1, l / 52), u = l || 1; this.sx = dx / u * k; this.sy = dy / u * k; knob.style.transform = `translate(${this.sx * 46}px,${this.sy * 46}px)` }
    const end = () => { pad = null; this.sx = this.sy = 0; knob.style.transform = ''; stick.classList.remove('on'); stick.style.left = stick.style.top = '' }
    this.sx = this.sy = 0
    canvas.addEventListener('pointerdown', e => {
      if (/IFRAME|INPUT/.test(document.activeElement?.tagName)) document.activeElement.blur()
      canvas.setPointerCapture(e.pointerId)
      if (e.pointerType === 'touch' && !pad && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .4) { pad = {id: e.pointerId, x: e.clientX, y: e.clientY}; stick.classList.add('on'); stick.style.left = e.clientX - 62 + 'px'; stick.style.top = e.clientY - 62 + 'px' }
      else looks.set(e.pointerId, [e.clientX, e.clientY])
    })
    canvas.addEventListener('pointermove', e => {
      if (pad?.id === e.pointerId) return move(e)
      const p = looks.get(e.pointerId); if (!p) return
      const k = e.pointerType === 'touch' ? 1.35 : 1
      if (looks.size === 1) { this.lookX += (e.clientX - p[0]) * k; this.lookY += (e.clientY - p[1]) * k; this.lastLook = performance.now() }
      p[0] = e.clientX; p[1] = e.clientY
      if (looks.size === 2) { const [a, b] = [...looks.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.zoom += (gap - d) * .012; gap = d }
    })
    const up = e => { if (pad?.id === e.pointerId) end(); looks.delete(e.pointerId); gap = 0 }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoom += e.deltaY * .003 }, {passive: false})
    addEventListener('keydown', e => { if (e.target.closest?.('input')) return; if (e.target.closest?.('button,select') && /Space|Enter/.test(e.code)) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!e.repeat) this.press.add(e.code); this.keys.add(e.code) })
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); end() })
  }
  read() {
    const on = (...k) => k.some(c => this.keys.has(c)) ? 1 : 0
    let x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + this.sx, y = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp') + this.sy; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l }
    this.x = x; this.y = y; this.run = !!on('ShiftLeft', 'ShiftRight') || Math.hypot(this.sx, this.sy) > .93
    const out = {lookX: this.lookX, lookY: this.lookY, zoom: this.zoom, press: this.press}; this.lookX = this.lookY = this.zoom = 0; this.press = new Set(); return out
  }
}
