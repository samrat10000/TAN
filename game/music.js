// One YouTube song, heard by both players at the same moment. The room keeps the time; each side follows it.
// YouTube asks embedded players to stay visible and at least 200 x 200, so the little screen is part of the design.
let api
const pause = ms => new Promise(r => setTimeout(r, ms))
const fetchApi = () => new Promise((ok, no) => {
  if (window.YT?.Player) return ok(window.YT)
  const s = document.createElement('script'), fail = () => { clearTimeout(timer); s.remove(); window.YT = undefined; no(new Error('YouTube did not load')) }, timer = setTimeout(fail, 12000)
  window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); ok(window.YT) }; s.src = 'https://www.youtube.com/iframe_api'; s.onerror = fail; document.head.append(s)
})
// Phone connections drop things. Try a few times before saying so.
const loadApi = () => api ||= (async () => { for (let n = 0; ; n++) try { return await fetchApi() } catch (e) { if (n === 3) { api = null; throw e } await pause(800 * 2 ** n) } })()

export function readLink(text) {
  text = text.trim(); if (/^[\w-]{11}$/.test(text)) return {v: text, p: 0}
  let u; try { u = new URL(/^https?:/i.test(text) ? text : 'https://' + text) } catch { return null }
  const host = u.hostname.replace(/^(www|m|music)\./, ''), v = host === 'youtu.be' ? u.pathname.slice(1, 12) : /^youtube(-nocookie)?\.com$/.test(host) ? u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/)?.[1] : ''
  const t = (u.searchParams.get('t') || u.searchParams.get('start') || '').match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/)
  return /^[\w-]{11}$/.test(v || '') ? {v, p: t ? (+t[1] || 0) * 3600 + (+t[2] || 0) * 60 + (+t[3] || 0) : 0} : null
}

export class Music {
  constructor(box, {share, problem, active}) { this.box = box; this.share = share; this.problem = problem; this.active = active; this.v = ''; this.on = false; this.base = this.at = this.lead = 0; this.muted = false; setInterval(() => this.follow(), 2000) }
  get state() { return {v: this.v, p: this.now(), on: this.on ? 1 : 0} }
  now() { return this.base + (this.on ? (performance.now() - this.at) / 1000 : 0) }
  // Songs repeat, so a long evening never falls silent
  want() { const d = this.ready && this.loaded === this.v ? this.yt.getDuration() : 0; return d > 1 ? this.now() % d : this.now() }
  choose(v, p = 0) { this.set({v, p, on: v ? 1 : 0}); this.share(this.state) }
  set({v, p, on}) { if (v && !/^[\w-]{11}$/.test(v)) return; this.v = v || ''; this.on = !!(v && on); this.base = Math.max(0, +p || 0); this.at = performance.now(); this.apply() }
  mute(m) { this.muted = m; if (this.ready) m ? this.yt.mute() : this.yt.unMute() }
  async apply() {
    this.box.hidden = !this.v; this.active(this.on)
    if (!this.v) { this.loaded = ''; if (this.ready) this.yt.stopVideo(); return }
    if (!this.yt) {
      if (this.making) return; this.making = true
      try { const YT = await loadApi(); if (!this.v) return; const spot = document.createElement('div'); this.box.prepend(spot); this.yt = new YT.Player(spot, {width: 200, height: 200, playerVars: {controls: 0, disablekb: 1, playsinline: 1, rel: 0, origin: location.origin}, events: {onReady: () => { this.ready = true; this.yt.setVolume(65); this.mute(this.muted); this.apply() }, onStateChange: e => this.changed(e.data), onAutoplayBlocked: () => this.tap(), onError: e => this.failed(e.data)}}) }
      catch (e) { console.warn(e); this.set({}); this.problem('offline') } finally { this.making = false } return
    }
    if (!this.ready) return
    if (this.loaded !== this.v) { this.loaded = this.v; this.heard = false; this.since = performance.now(); const q = {videoId: this.v, startSeconds: this.now()}; this.on ? this.yt.loadVideoById(q) : this.yt.cueVideoById(q) }
    else { this.yt.seekTo(this.want(), true); this.on ? this.yt.playVideo() : this.yt.pauseVideo() }
  }
  changed(s) {
    if (!this.v) return
    if (s === 1) { this.heard = true; if (!this.on) { this.set({v: this.v, p: this.yt.getCurrentTime(), on: 1}); this.share(this.state) } else this.follow(true) }
    else if (s === 0 && this.on) { this.yt.seekTo(this.want(), true); this.yt.playVideo() }
    // A tap on the screen pauses for both. A phone going to sleep does not.
    else if (s === 2 && this.on && this.heard) setTimeout(() => { if (document.hidden || !this.on || this.yt.getPlayerState() !== 2) return; this.set({v: this.v, p: this.yt.getCurrentTime(), on: 0}); this.share(this.state) }, 450)
  }
  failed(code) { if (!this.v) return; this.problem(code === 2 || code === 100 ? 'missing' : code === 101 || code === 150 ? 'locked' : 'offline'); this.choose('') }
  follow(soon) {
    if (!this.ready || !this.on || this.loaded !== this.v || document.hidden) return
    const s = this.yt.getPlayerState(), t = performance.now()
    if (s === 1) {
      if (this.yt.getVideoData?.()?.isLive || t - this.sought < (soon ? 4000 : 6000)) return
      const d = this.yt.getDuration(); let late = this.want() - this.yt.getCurrentTime(); if (d && Math.abs(late) > d / 2) late -= Math.sign(late) * d
      // Each jump costs a moment of loading. Learn how long, and aim that far ahead next time.
      if (Math.abs(late) > .35) { if (this.sought && Math.abs(late) < 10) this.lead = Math.min(8, Math.max(0, this.lead + late)); this.sought = t; this.yt.seekTo(this.want() + this.lead, true) }
    }
    else if (s === 2 && this.heard) this.yt.playVideo()
    else if (!this.heard && s !== 3 && t - this.since > 14000) this.tap()
  }
  // Some phones want a touch before they play sound
  tap() { if (this.asked !== this.v && this.v) { this.asked = this.v; this.problem('tap') } }
}
