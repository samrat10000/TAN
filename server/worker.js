// Hosts the game and one small private room per couple. Runs on Cloudflare's free plan.
import {DurableObject} from 'cloudflare:workers'
const RELAY = new Set(['p', 'a', 'r', 'c', 'hug', 'yes', 'no', 'take', 'lid']), PRESENTS = 32

export default {
  fetch(req, env) {
    const url = new URL(req.url); if (url.pathname !== '/ws') return env.ASSETS.fetch(req)
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket only', {status: 426})
    let from = ''; try { from = new URL(req.headers.get('Origin')).host } catch { /* refused below */ }
    const room = url.searchParams.get('room') || '', role = url.searchParams.get('role')
    if (from !== url.host || !/^[a-z0-9]{12}$/.test(room) || !['man', 'woman'].includes(role)) return new Response('Not allowed', {status: 403})
    return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(req)
  }
}

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new WeakMap(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')) }
  open(role) { return this.ctx.getWebSockets(role).filter(w => w.readyState === 1) }
  partner(ws) { return this.open(ws.deserializeAttachment().role === 'man' ? 'woman' : 'man')[0] }
  tell(ws, m) { try { ws?.send(JSON.stringify(m)) } catch { /* closing */ } }
  // Where the song is right now, so late arrivals join mid-verse
  song(s) { return s ? {v: s.v, on: s.on, p: s.p + (s.on ? (Date.now() - s.at) / 1000 : 0)} : null }
  async fetch(req) {
    const role = new URL(req.url).searchParams.get('role'), found = await this.ctx.storage.get('found') || [], music = this.song(await this.ctx.storage.get('music'))
    // One seat each. Opening the game on another device moves you there.
    for (const w of this.open(role)) w.close(4001, 'Opened somewhere else')
    const [client, ws] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(ws, [role]); ws.serializeAttachment({role, claim: -1})
    const other = this.partner(ws); this.tell(ws, {t: 'hi', found, music, peer: !!other}); this.tell(other, {t: 'in'})
    return new Response(null, {status: 101, webSocket: client})
  }
  async webSocketMessage(ws, text) {
    const now = Date.now(), r = this.rate.get(ws) || {at: now, n: 0}; if (now - r.at > 1000) { r.at = now; r.n = 0 } r.n++; this.rate.set(ws, r)
    if (typeof text !== 'string' || text.length > 600 || r.n > 80) return
    let m; try { m = JSON.parse(text) } catch { return } if (!m || typeof m !== 'object') return
    const other = this.partner(ws), me = ws.deserializeAttachment(), i = m.i
    if (RELAY.has(m.t)) return this.tell(other, m)
    if (m.t === 'music') {
      if (m.v !== '' && !/^[\w-]{11}$/.test(m.v) || !Number.isFinite(m.p) || m.p < 0) return
      const s = {v: m.v, p: m.p, on: m.on ? 1 : 0, at: now}; if (s.v) await this.ctx.storage.put('music', s); else await this.ctx.storage.delete('music')
      return this.tell(other, {t: 'music', v: s.v, p: s.p, on: s.on})
    }
    if (!Number.isInteger(i) || i < 0 || i >= PRESENTS) return
    const found = await this.ctx.storage.get('found') || [], taken = other?.deserializeAttachment().claim === i
    if (m.t === 'claim') { const ok = !found.includes(i) && !taken; if (ok) ws.serializeAttachment({...me, claim: i}); this.tell(ws, {t: 'claim', i, ok}) }
    else if (m.t === 'found') {
      if (me.claim === i) ws.serializeAttachment({...me, claim: -1})
      if (!found.includes(i)) { found.push(i); await this.ctx.storage.put('found', found) }
      this.tell(other, {t: 'found', i})
    }
  }
  async webSocketClose(ws) {
    const {role} = ws.deserializeAttachment(); if (!this.open(role).some(w => w !== ws)) this.tell(this.partner(ws), {t: 'out'}); try { ws.close() } catch { /* already closed */ }
    if (!this.ctx.getWebSockets().some(w => w !== ws && w.readyState === 1)) await this.ctx.storage.delete('music') // Last one out stops the song
  }
  webSocketError(ws) { return this.webSocketClose(ws) }
}
