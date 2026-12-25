// The live link between two players: a reconnecting socket, and smooth playback of the partner's movement.
const params = new URLSearchParams(location.hash.slice(1)), valid = r => /^[a-z0-9]{12}$/.test(r || '')
const remembered = () => { try { const r = JSON.parse(localStorage.getItem('snowfall.room')); return valid(r?.room) && ['man', 'woman'].includes(r.role) ? r : null } catch { return null } }
export function findRoom() {
  const room = params.get('r'), role = params.get('as') === 'her' ? 'woman' : 'man'
  if (!valid(room)) return remembered()
  const seat = {room, role, invited: role === 'woman'}; if (!remembered()) keep(seat); return seat
}
const keep = seat => { try { localStorage.setItem('snowfall.room', JSON.stringify(seat)) } catch { /* the link still works */ } }
export function makeRoom() { const room = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(''), seat = {room, role: 'man'}; keep(seat); return seat }
export const linkFor = (room, role) => `${location.origin}${location.pathname}#r=${room}&as=${role === 'woman' ? 'her' : 'him'}`
export const relayReady = () => fetch('ws', {cache: 'no-store'}).then(r => r.status === 426, () => false)

export class Link {
  constructor(seat, on) { this.seat = seat; this.on = on; this.peer = this.up = this.moved = false; this.tries = 0; this.connect(); setInterval(() => this.beat(), 4000); addEventListener('online', () => this.hurry()); addEventListener('pagehide', () => this.ws?.close()); addEventListener('pageshow', e => { if (e.persisted) this.hurry() }); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.hurry() }) }
  connect() {
    clearTimeout(this.retry); this.retry = 0; const ws = this.ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws?room=${this.seat.room}&role=${this.seat.role}`); this.heard = performance.now()
    ws.onmessage = e => { if (ws !== this.ws) return; this.heard = performance.now(); if (e.data === 'pong') return; const m = JSON.parse(e.data); if (m.t === 'hi') { this.up = true; this.tries = 0; this.peer = m.peer } else if (m.t === 'in') this.peer = true; else if (m.t === 'out') this.peer = false; this.on(m) }
    ws.onclose = e => { if (ws === this.ws) this.lost(e.code === 4001) }
  }
  lost(moved) { this.ws.onclose = null; this.ws.close(); this.ws = null; const was = this.up; this.up = this.peer = false; this.moved = moved; if (was || moved) this.on({t: 'lost', moved}); if (!moved) this.retry = setTimeout(() => this.connect(), Math.min(8000, 400 * 2 ** this.tries++) * (.7 + Math.random() * .6)) }
  beat() { if (!this.ws) return; if (performance.now() - this.heard > 13000) return this.lost(false); if (this.ws.readyState === 1) this.ws.send('ping') }
  hurry() { if (this.moved) return; if (!this.ws) { this.tries = 0; this.connect() } else if (this.up) { this.heard = Math.max(this.heard, performance.now() - 9000); this.beat() } }
  send(m) { if (this.up && this.ws?.readyState === 1) { this.ws.send(JSON.stringify(m)); return true } return false }
}

// Plays the partner's positions a moment late, so uneven delivery never shows.
export const DELAY = 130
export class Track {
  constructor() { this.clear() }
  clear() { this.q = []; this.off = null }
  push(m, now) { if (![m.k, m.x, m.z, m.y, m.s].every(Number.isFinite)) return; const o = now - m.k; this.off = this.off === null || o < this.off ? o : this.off + (o - this.off) * .02; this.q.push(m); if (this.q.length > 40) this.q.shift() }
  sample(now) {
    const q = this.q; if (!q.length) return null; const t = now - this.off - DELAY; while (q.length > 2 && q[1].k <= t) q.shift()
    const a = q[0], b = q[1]; if (!b || t <= a.k) return this.ahead(a, t); if (t >= b.k) return this.ahead(b, t)
    // After a pause the older sample is stale, so start from just before the new one
    const span = Math.min(b.k - a.k, 200), f = Math.max(0, 1 - (b.k - t) / span), turn = Math.atan2(Math.sin(b.y - a.y), Math.cos(b.y - a.y))
    return {x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y + turn * f, s: a.s + (b.s - a.s) * f, b: b.b}
  }
  ahead(a, t) { const d = Math.max(0, Math.min(250, t - a.k)) / 1000 * a.s; return {...a, x: a.x + Math.sin(a.y) * d, z: a.z + Math.cos(a.y) * d, s: t - a.k > 600 ? 0 : a.s} }
}
