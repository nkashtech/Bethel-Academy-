import { API_URL, portalApi, TOKEN_KEY } from '../services/api'

// The live room in the browser. See backend/api/routes/room.js for the server half.
//
// The teacher's browser holds one connection per learner and always makes the first offer, so the two sides never
// both start one. Each connection carries one sound and one picture each way:
//   teacher → learner: the teacher's microphone mixed with any classmate the teacher lets speak (never the learner's
//                      own voice), and the picture: camera, shared screen or whiteboard, switched without reconnecting.
//   learner → teacher: their microphone (silent until allowed to speak) and, if they turn it on, their camera.
// Connection details travel through the API by polling, because the API runs on Vercel.

const FALLBACK_ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }]
const RESTARTS = 3
const DROPPED_MS = 5000
const RETRY_MS = 4000
// Upload per learner. The teacher sends one copy to each, so these stay modest.
export const BITRATE = { camera: 320000, screen: 650000, board: 300000 }

// The teacher's computer encodes a separate copy of the picture for every learner, so the copies get smaller and
// slower as the class grows, keeping the teacher's encoding near one CPU core. Measured in Chrome (VP8): a camera
// frame at 480x270 costs about 1 ms, a 1280x720 frame of writing about 35 ms. With 30 learners and no limits the
// camera fell to 1-3 frames a second; with these it runs at 12-14. A shared screen stays sharp enough to read and
// loses frames instead, since slides change slowly. (The whiteboard is not video at all: see "whiteboard" below.)
const SHARP = [[3, 1280, 10], [10, 960, 5], [20, 854, 3], [Infinity, 768, 2]] // up to N learners: width, frames a second

export function videoLimits(source, learners, width = 0) {
  const big = learners > 10
  const full = learners > 20
  if (source === 'screen') {
    const [, maxWidth, fps] = SHARP.find(([n]) => learners <= n)
    return {
      maxBitrate: full ? Math.round(BITRATE[source] * 0.6) : big ? Math.round(BITRATE[source] * 0.8) : BITRATE[source],
      maxFramerate: fps,
      scaleResolutionDownBy: width > maxWidth ? width / maxWidth : 1,
    }
  }
  return {
    maxBitrate: full ? 200000 : big ? 250000 : BITRATE.camera,
    maxFramerate: full ? 12 : big ? 15 : 20,
    scaleResolutionDownBy: big && width > 480 ? width / 480 : 1,
  }
}

const gathered = (pc) => new Promise((resolve) => {
  if (pc.iceGatheringState === 'complete') { resolve(); return }
  const timer = setTimeout(resolve, 4000)
  pc.addEventListener('icegatheringstatechange', () => {
    if (pc.iceGatheringState === 'complete') { clearTimeout(timer); resolve() }
  })
})
const sessionId = () => Math.random().toString(36).slice(2, 10)

function setBitrate(sender, bps) {
  try {
    const p = sender.getParameters()
    if (!p.encodings || !p.encodings.length) p.encodings = [{}]
    p.encodings[0].maxBitrate = bps
    sender.setParameters(p).catch(() => {})
  } catch { /* not supported */ }
}

// Adds a received track to a peer's stream. A fresh MediaStream lets React notice the change.
function addTrack(peer, track, emit) {
  const tracks = (peer.stream?.getTracks() || []).filter((t) => t.kind !== track.kind)
  peer.stream = new MediaStream([...tracks, track])
  track.onmute = emit
  track.onunmute = emit
  track.onended = emit
  emit()
}

export class Room {
  constructor({ classId, role, myId, teacherId, prefs, onChange }) {
    Object.assign(this, { classId, role, myId, teacherId, onChange })
    this.host = role === 'host'
    this.cursor = { signal: 0, chat: 0, caption: 0 }
    this.messages = []
    this.captions = []
    this.peers = new Map()
    this.retries = new Map()
    this.data = null
    this.ice = FALLBACK_ICE
    this.relay = false
    this.stopped = false
    this.over = false
    this.removed = false
    this.micOn = this.host
    this.camOn = false
    this.source = 'camera'
    this.videoTrack = null
    this.audioOnly = Boolean(prefs?.audioOnly)
    this.displayName = prefs?.displayName
    this.queue = Promise.resolve()
    // Whiteboard: the teacher's strokes since the last clear; learners: what the teacher's board shows.
    this.boardOps = []
    this.boardOut = []
    this.board = { on: false, ops: [], version: 0 }
  }

  emit = () => { if (!this.stopped) this.onChange?.() }
  url = (p) => `/classes/${this.classId}${p}`
  post = (p, body) => portalApi.post(this.url(p), body)

  async start() {
    const servers = portalApi.get('/live/ice-servers').then(({ data }) => { this.ice = data.iceServers; this.relay = data.relay }).catch(() => {})
    await Promise.all([servers, this.host ? this.openTeacherMedia() : this.openLearnerMedia()])
    this.onLeave = () => this.leave(true)
    window.addEventListener('pagehide', this.onLeave)
    this.tick()
  }

  // ---- media ------------------------------------------------------------------------------------------------

  async openTeacherMedia() {
    try {
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    } catch { this.mic = null; this.micOn = false }
    try {
      this.camera = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 20, max: 24 } } })
      this.camera.getVideoTracks()[0].contentHint = 'motion'
      this.videoTrack = this.camera.getVideoTracks()[0]
      this.camOn = true
    } catch { this.camera = null }
    this.ctx = new AudioContext()
    this.micGain = this.ctx.createGain()
    this.micGain.gain.value = this.micOn ? 1 : 0
    if (this.mic) this.ctx.createMediaStreamSource(this.mic).connect(this.micGain)
    // Everything learners hear, for the recording too.
    this.recordDest = this.ctx.createMediaStreamDestination()
    this.micGain.connect(this.recordDest)
  }

  async openLearnerMedia() {
    try {
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      this.mic.getAudioTracks().forEach((t) => { t.enabled = false })
    } catch { this.mic = null }
    this.micOn = false
  }

  // Browsers keep sound off until the page is clicked.
  get soundBlocked() { return this.ctx?.state === 'suspended' }
  resumeSound() { this.ctx?.resume().then(this.emit).catch(() => {}) }

  setMic(on) {
    if (this.host) {
      this.micOn = Boolean(on && this.mic)
      if (this.micGain) this.micGain.gain.value = this.micOn ? 1 : 0
    } else {
      this.micOn = Boolean(on && this.mic && this.data?.me?.canSpeak)
      this.mic?.getAudioTracks().forEach((t) => { t.enabled = this.micOn })
    }
    this.emit()
  }

  // Teacher: mute every learner, or let them all speak. Shown and heard straight away, without waiting for the next check.
  async setAllSpeaking(on) {
    await this.post(on ? '/unmute-all' : '/mute-all')
    if (this.stopped || !this.data) return
    const people = this.data.people.map((p) => (p.role === 'learner' ? { ...p, canSpeak: on, ...(on ? { handRaisedAt: null } : {}) } : p))
    this.data = { ...this.data, people }
    for (const peer of this.peers.values()) peer.canSpeak = Boolean(people.find((p) => p.userId === peer.id)?.canSpeak)
    this.routeAudio()
    this.emit()
  }

  async setCamera(on) {
    if (this.host) {
      if (on && !this.camera) {
        try {
          this.camera = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 20, max: 24 } } })
        } catch { return false }
      }
      this.camOn = Boolean(on && this.camera)
      if (this.source === 'camera') this.setVideo(this.camOn ? this.camera.getVideoTracks()[0] : null, 'camera')
      this.emit()
      return true
    }
    // Learners send a small picture, to the teacher only.
    if (on) {
      try {
        this.camera = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 12, max: 15 } } })
      } catch { return false }
    } else {
      this.camera?.getTracks().forEach((t) => t.stop())
      this.camera = null
    }
    this.camOn = Boolean(this.camera)
    const sender = this.hostPeer?.pc.getTransceivers().find((t) => t.receiver.track.kind === 'video')?.sender
    if (sender) { await sender.replaceTrack(this.camera?.getVideoTracks()[0] || null).catch(() => {}); setBitrate(sender, 150000) }
    this.emit()
    return true
  }

  // Teacher: what learners see. Swapped on every connection without reconnecting.
  setVideo(track, source) {
    if (this.source === 'board' && source !== 'board') this.sendBoard({ t: 'hide' })
    this.videoTrack = track
    this.source = source
    for (const peer of this.peers.values()) {
      const sender = peer.videoTx.sender
      sender.replaceTrack(peer.audioOnly ? null : track).catch(() => {})
    }
    this.tune(true)
    this.emit()
  }

  // Applies videoLimits to every learner's copy. Re-run when the class grows or shrinks, or the picture changes.
  // Only touches a copy whose limits actually change: each change makes its encoder start over with a full frame.
  tune(force = false) {
    const n = this.peers.size
    if (!force && n === this.tunedFor) return
    this.tunedFor = n
    const limits = videoLimits(this.source, n, this.videoTrack?.getSettings?.().width)
    const preference = this.source === 'screen' ? 'maintain-resolution' : 'balanced'
    for (const peer of this.peers.values()) {
      const sender = peer.videoTx.sender
      try {
        const p = sender.getParameters()
        if (!p.encodings || !p.encodings.length) p.encodings = [{}]
        const e = p.encodings[0]
        if (Object.keys(limits).every((k) => e[k] === limits[k]) && p.degradationPreference === preference) continue
        Object.assign(e, limits)
        p.degradationPreference = preference
        sender.setParameters(p).catch(() => {})
      } catch { /* not supported */ }
    }
  }

  async shareScreen() {
    const screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 10, max: 15 } }, audio: false })
    const track = screen.getVideoTracks()[0]
    track.contentHint = 'detail'
    this.screen = screen
    track.onended = () => { if (this.source === 'screen') this.backToCamera() }
    this.setVideo(track, 'screen')
  }

  // ---- whiteboard ------------------------------------------------------------------------------------------
  // Learners get the board as pen strokes over a data channel on each connection, not as video. Video meant one
  // encoding per learner on the teacher's computer (with 15 learners writing took three to four CPU cores); strokes
  // cost nothing to send, stay sharp on any screen, and are small enough for low-data mode.
  // boardTrack is the board as video for the teacher's own recording only.
  showBoard(track) {
    this.boardTrack = track
    this.setVideo(null, 'board')
    for (const peer of this.peers.values()) this.boardSnapshot(peer)
  }

  // A stroke or a clear from the teacher's board: kept for learners who arrive later, sent in small batches.
  boardOp(op) {
    if (op[0] === 'c') this.boardOps = [op]
    else this.boardOps.push(op)
    this.boardOut.push(op)
    if (!this.boardTimer) this.boardTimer = setTimeout(() => {
      this.boardTimer = null
      const ops = this.boardOut.splice(0)
      if (this.source === 'board' && ops.length) this.sendBoard({ t: 'ops', ops })
    }, 40)
  }

  sendBoard(msg, peers = this.peers.values()) {
    const text = JSON.stringify(msg)
    for (const peer of peers) if (peer.dc?.readyState === 'open') { try { peer.dc.send(text) } catch { /* closing */ } }
  }

  // Everything on the board, in pieces a data channel accepts.
  boardSnapshot(peer) {
    if (this.source !== 'board') return
    this.sendBoard({ t: 'show' }, [peer])
    for (let i = 0; i < this.boardOps.length; i += 1500) this.sendBoard({ t: 'ops', ops: this.boardOps.slice(i, i + 1500) }, [peer])
  }

  onBoard(msg) {
    const b = this.board
    if (msg.t === 'show') this.board = { on: true, ops: [], version: b.version + 1 }
    else if (msg.t === 'hide') this.board = { ...b, on: false, version: b.version + 1 }
    else if (msg.t === 'ops') {
      const clear = msg.ops.map((o) => o[0]).lastIndexOf('c')
      if (clear >= 0) b.ops = msg.ops.slice(clear)
      else b.ops.push(...msg.ops)
      this.board = { ...b, version: b.version + 1 }
    }
    this.emit()
  }

  // What the teacher's recording shows.
  get recordTrack() { return this.source === 'board' ? this.boardTrack : this.videoTrack }

  backToCamera() {
    this.screen?.getTracks().forEach((t) => t.stop())
    this.screen = null
    this.setVideo(this.camOn ? this.camera.getVideoTracks()[0] : null, 'camera')
  }

  // ---- teacher: one connection per learner -------------------------------------------------------------------

  makePeer(person) {
    const pc = new RTCPeerConnection({ iceServers: this.ice })
    const dest = this.ctx.createMediaStreamDestination()
    this.micGain.connect(dest)
    const out = new MediaStream()
    const audioTx = pc.addTransceiver(dest.stream.getAudioTracks()[0], { direction: 'sendrecv', streams: [out] })
    const videoTx = pc.addTransceiver(person.audioOnly || !this.videoTrack ? 'video' : this.videoTrack, { direction: 'sendrecv', streams: [out], sendEncodings: [videoLimits(this.source, this.peers.size + 1, this.videoTrack?.getSettings?.().width)] })
    const peer = { id: person.userId, name: person.name, joinedAt: person.joinedAt, pc, dest, audioTx, videoTx, session: sessionId(), stream: null, state: 'connecting', restarts: 0, audioOnly: person.audioOnly, canSpeak: person.canSpeak, source: null }
    pc.ontrack = (e) => { addTrack(peer, e.track, this.emit); if (e.track.kind === 'audio') this.routeAudio() }
    peer.dc = pc.createDataChannel('board')
    peer.dc.onopen = () => this.boardSnapshot(peer)
    let dropped
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState
      peer.state = s === 'disconnected' ? 'reconnecting' : s
      clearTimeout(dropped)
      if (s === 'connected') { peer.restarts = 0; this.retries.delete(peer.id) }
      if (s === 'failed') { peer.failedAt = Date.now(); this.restart(peer) }
      if (s === 'disconnected') dropped = setTimeout(() => { if (pc.connectionState === 'disconnected') this.restart(peer) }, DROPPED_MS)
      this.emit()
    }
    this.peers.set(peer.id, peer)
    return peer
  }

  async offer(peer, iceRestart = false) {
    const { pc } = peer
    if (iceRestart) pc.restartIce()
    await pc.setLocalDescription(await pc.createOffer(iceRestart ? { iceRestart: true } : undefined))
    await gathered(pc)
    if (this.peers.get(peer.id) !== peer) return
    await this.post('/signal', { toId: peer.id, kind: 'offer', payload: JSON.stringify({ sdp: pc.localDescription, session: peer.session }) })
  }

  restart(peer) {
    if (this.peers.get(peer.id) !== peer || peer.restarts >= RESTARTS) { peer.state = 'failed'; peer.failedAt = Date.now(); this.emit(); return }
    peer.restarts += 1
    this.offer(peer, true).catch(() => {})
  }

  closePeer(peer) {
    peer.pc.close()
    try { this.micGain.disconnect(peer.dest) } catch { /* already gone */ }
    try { peer.source?.disconnect() } catch { /* already gone */ }
    this.peers.delete(peer.id)
  }

  // Make the connections match who is in the room. A new joinedAt means they reloaded: connect afresh.
  reconcile(people) {
    const others = people.filter((p) => p.userId !== this.myId)
    const here = new Set(others.map((p) => p.userId))
    for (const peer of [...this.peers.values()]) if (!here.has(peer.id)) this.closePeer(peer)
    let speakers = false
    for (const person of others) {
      let peer = this.peers.get(person.userId)
      if (peer && peer.joinedAt !== person.joinedAt) { this.closePeer(peer); peer = null }
      // Gave up after a network drop: once the learner is still checking in, start a fresh connection.
      // Each retry waits twice as long (up to a minute), so a learner whose network blocks video is not hammered.
      const tries = this.retries.get(person.userId) || 0
      if (peer && peer.state === 'failed' && Date.now() - (peer.failedAt || 0) > Math.min(60000, RETRY_MS * 2 ** tries)) {
        this.retries.set(person.userId, tries + 1)
        this.closePeer(peer)
        peer = null
      }
      if (!peer) {
        peer = this.makePeer(person)
        this.offer(peer).catch(() => { peer.state = 'failed'; this.emit() })
        continue
      }
      peer.name = person.name
      if (peer.audioOnly !== person.audioOnly) {
        peer.audioOnly = person.audioOnly
        peer.videoTx.sender.replaceTrack(person.audioOnly ? null : this.videoTrack).catch(() => {})
      }
      if (peer.canSpeak !== person.canSpeak) { peer.canSpeak = person.canSpeak; speakers = true }
    }
    if (speakers) this.routeAudio()
    this.tune()
  }

  // A learner allowed to speak is heard by everyone else (and the recording), never sent back to themselves.
  routeAudio() {
    if (!this.ctx) return
    for (const peer of this.peers.values()) {
      const track = peer.stream?.getAudioTracks()[0]
      if (track && (!peer.source || peer.sourceTrack !== track)) {
        try { peer.source?.disconnect() } catch { /* fine */ }
        peer.source = this.ctx.createMediaStreamSource(new MediaStream([track]))
        peer.sourceTrack = track
      }
      if (!peer.source) continue
      try { peer.source.disconnect() } catch { /* fine */ }
      if (!peer.canSpeak) continue
      peer.source.connect(this.recordDest)
      for (const other of this.peers.values()) if (other !== peer) peer.source.connect(other.dest)
    }
  }

  // ---- learner: the one connection, to the teacher -----------------------------------------------------------

  async answer(signal) {
    const { sdp, session } = JSON.parse(signal.payload)
    let peer = this.hostPeer
    if (!peer || peer.session !== session) {
      peer?.pc.close()
      const pc = new RTCPeerConnection({ iceServers: this.ice })
      peer = { id: signal.fromId, pc, session, stream: null, state: 'connecting' }
      pc.ontrack = (e) => addTrack(peer, e.track, this.emit)
      pc.ondatachannel = (e) => { e.channel.onmessage = (m) => { try { this.onBoard(JSON.parse(m.data)) } catch { /* not ours */ } } }
      if (this.board.on) this.board = { on: false, ops: [], version: this.board.version + 1 }
      pc.onconnectionstatechange = () => { peer.state = pc.connectionState === 'disconnected' ? 'reconnecting' : pc.connectionState; this.emit() }
      this.hostPeer = peer
    }
    const { pc } = peer
    await pc.setRemoteDescription(sdp)
    for (const t of pc.getTransceivers()) {
      t.direction = 'sendrecv'
      const kind = t.receiver.track.kind
      const track = kind === 'audio' ? this.mic?.getAudioTracks()[0] : this.camera?.getVideoTracks()[0]
      if (track && t.sender.track !== track) await t.sender.replaceTrack(track)
    }
    await pc.setLocalDescription(await pc.createAnswer())
    await gathered(pc)
    await this.post('/signal', { toId: signal.fromId, kind: 'answer', payload: JSON.stringify({ sdp: pc.localDescription, session }) })
    this.emit()
  }

  async handle(signal) {
    if (signal.kind === 'offer' && !this.host) return this.answer(signal)
    if (signal.kind === 'answer' && this.host) {
      const peer = this.peers.get(signal.fromId)
      const { sdp, session } = JSON.parse(signal.payload)
      if (peer && peer.session === session && peer.pc.signalingState === 'have-local-offer') await peer.pc.setRemoteDescription(sdp)
    }
    return undefined
  }

  // ---- the poll ----------------------------------------------------------------------------------------------

  async tick() {
    if (this.stopped) return
    let quick = false
    try {
      const { data } = await portalApi.get(this.url('/room'), { params: this.cursor })
      if (this.stopped) return
      if (data.over) { this.over = true; this.data = { ...(this.data || {}), class: data.class }; this.stop(); this.onChange?.(); return }
      this.data = data
      if (data.messages.length) {
        const seen = new Set(this.messages.map((m) => m.id))
        this.messages = [...this.messages, ...data.messages.filter((m) => !seen.has(m.id))].slice(-300)
        this.cursor.chat = Math.max(this.cursor.chat, ...data.messages.map((m) => m.id))
      }
      if (data.deletedIds.length) {
        const gone = new Set(data.deletedIds)
        this.messages = this.messages.filter((m) => !gone.has(m.id))
      }
      if (data.captions.length) {
        this.captions = [...this.captions, ...data.captions].slice(-40)
        this.cursor.caption = Math.max(this.cursor.caption, ...data.captions.map((c) => c.id))
      }
      for (const s of data.signals) {
        this.cursor.signal = s.id
        await this.handle(s).catch(() => {})
      }
      if (this.host) {
        // Learners in the waiting room are connected once the class starts.
        if (data.class.status === 'LIVE') this.reconcile(data.people)
        else for (const peer of [...this.peers.values()]) this.closePeer(peer)
        quick = [...this.peers.values()].some((p) => p.state !== 'connected')
      } else {
        if (!data.me.canSpeak && this.micOn) this.setMic(false)
        quick = !this.hostPeer || this.hostPeer.state !== 'connected'
      }
      this.emit()
    } catch (err) {
      const status = err?.response?.status
      if (status === 403) { this.removed = true; this.stop(); this.onChange?.(); return }
      // Swept out after a sleeping laptop or a lost connection: sit back down.
      if (status === 409) {
        const again = await this.post('/join', { displayName: this.displayName, audioOnly: this.audioOnly }).then(() => 0, (e) => e?.response?.status)
        if (again === 403) { this.removed = true; this.stop(); this.onChange?.(); return }
      }
    }
    if (!this.stopped) this.timer = setTimeout(() => this.tick(), quick ? 1000 : 2000)
  }

  leave(beacon = false) {
    if (beacon) {
      // The page is closing: a request that outlives it.
      fetch(`${API_URL}${this.url('/leave')}`, { method: 'POST', keepalive: true, headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {})
    } else {
      this.post('/leave').catch(() => {})
    }
    this.stop()
  }

  stop() {
    if (this.stopped) return
    this.stopped = true
    clearTimeout(this.timer)
    window.removeEventListener('pagehide', this.onLeave)
    this.peers.forEach((p) => p.pc.close())
    this.hostPeer?.pc.close()
    ;[this.mic, this.camera, this.screen].forEach((s) => s?.getTracks().forEach((t) => t.stop()))
    this.ctx?.close().catch(() => {})
  }
}
