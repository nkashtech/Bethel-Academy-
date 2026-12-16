import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Eraser, Trash2 } from 'lucide-react'

// ---- Whiteboard -------------------------------------------------------------------------------------------------
// The teacher draws here. Learners get each stroke as data (engine.js "whiteboard") and BoardView draws it again, so
// the same drawing code runs on both sides. A stroke piece is ['l', x1, y1, x2, y2, colour, width]; ['c'] clears.
const W = 1280
const H = 720
const INKS = ['#14304A', '#D4A853', '#DC2626', '#15803D', '#111827']
const r1 = (n) => Math.round(n * 10) / 10

function blank(ctx) {
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#D4A853'
  ctx.font = '600 20px Inter, sans-serif'
  ctx.fillText('BHGA · Edubridge', 24, H - 24)
}

function drawOp(ctx, op) {
  if (op[0] === 'c') { blank(ctx); return }
  const [, x1, y1, x2, y2, colour, width] = op
  ctx.strokeStyle = colour
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

// Learners: the teacher's board, redrawn from its strokes. Only new strokes are drawn on each update.
export function BoardView({ board, L }) {
  const canvas = useRef(null)
  const drawn = useRef({ ops: null, n: 0 })
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const d = drawn.current
    if (d.ops !== board.ops || board.ops.length < d.n) { blank(ctx); d.ops = board.ops; d.n = 0 }
    for (; d.n < board.ops.length; d.n++) drawOp(ctx, board.ops[d.n])
  }, [board.version]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex h-full w-full items-center justify-center p-2">
      <canvas ref={canvas} width={W} height={H} data-board-view={board.ops.length} className="aspect-video max-h-full max-w-full rounded-lg bg-white shadow-pop" aria-label={L('Whiteboard', 'Tableau blanc')} />
    </div>
  )
}

export const Whiteboard = forwardRef(function Whiteboard({ L, onOp }, ref) {
  const canvas = useRef(null)
  const [ink, setInk] = useState(INKS[0])
  const [size, setSize] = useState(4)
  const [erase, setErase] = useState(false)
  const last = useRef(null)
  // The board as video, for the teacher's own recording: a frame only when something changed.
  const stream = useRef(null)
  const dirty = useRef(true)

  const clear = () => {
    dirty.current = true
    blank(canvas.current.getContext('2d'))
    onOp?.(['c'])
  }
  useEffect(() => {
    clear()
    // A picture that never changes stops sending frames, and someone joining later would see nothing. Repaint a corner pixel each second.
    const id = setInterval(() => {
      const ctx = canvas.current?.getContext('2d')
      if (!ctx) return
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(W - 1, 0, 1, 1)
      dirty.current = true
    }, 1000)
    let timer
    const pump = () => {
      const t = stream.current
      if (t?.readyState === 'live' && dirty.current) {
        dirty.current = false
        t.requestFrame()
      }
      timer = setTimeout(pump, 1000 / 15)
    }
    pump()
    return () => { clearInterval(id); clearTimeout(timer) }
  }, [])
  useImperativeHandle(ref, () => ({
    track: () => {
      if (stream.current?.readyState !== 'live') {
        const t = canvas.current.captureStream(0).getVideoTracks()[0]
        // Browsers without requestFrame get a plain 15-a-second stream.
        stream.current = typeof t.requestFrame === 'function' ? t : (t.stop(), canvas.current.captureStream(15).getVideoTracks()[0])
      }
      dirty.current = true
      return stream.current
    },
  }), [])

  const at = (e) => {
    const r = canvas.current.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]
  }
  const down = (e) => { canvas.current.setPointerCapture(e.pointerId); last.current = at(e) }
  const move = (e) => {
    if (!last.current) return
    const p = at(e)
    const op = ['l', r1(last.current[0]), r1(last.current[1]), r1(p[0]), r1(p[1]), erase ? '#FFFFFF' : ink, erase ? size * 6 : size]
    drawOp(canvas.current.getContext('2d'), op)
    onOp?.(op)
    last.current = p
    dirty.current = true
  }
  const up = () => { last.current = null }

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-black/30 px-3 py-2 short:py-1">
        {INKS.map((c) => <button key={c} onClick={() => { setInk(c); setErase(false) }} aria-label={`Ink ${c}`} className={`h-7 w-7 rounded-full border-2 ${ink === c && !erase ? 'border-white' : 'border-transparent'}`} style={{ background: c }} />)}
        <label className="ml-2 flex items-center gap-2 text-[12px] text-white/70">{L('Size', 'Taille')}<input type="range" min={2} max={14} value={size} onChange={(e) => setSize(Number(e.target.value))} /></label>
        <button onClick={() => setErase(!erase)} className={`flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-semibold ${erase ? 'bg-white text-[#0F2438]' : 'bg-white/10 text-white'}`}><Eraser size={14} />{L('Eraser', 'Gomme')}</button>
        <button onClick={clear} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-white"><Trash2 size={14} />{L('Clear', 'Effacer')}</button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-2">
        <canvas ref={canvas} width={W} height={H} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className="aspect-video max-h-full max-w-full touch-none rounded-lg bg-white shadow-pop" style={{ cursor: 'crosshair' }} aria-label={L('Whiteboard', 'Tableau blanc')} />
      </div>
    </div>
  )
})

// ---- Live captions ----------------------------------------------------------------------------------------------
// The teacher's browser turns speech into text (Chrome and Edge). Final lines go to learners and the transcript.
export const captionsSupported = () => typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

export function startCaptions(lang, { onFinal, onInterim, onStop }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!SR) return null
  let on = true
  const r = new SR()
  r.lang = lang === 'fr' ? 'fr-FR' : 'en-ZA'
  r.continuous = true
  r.interimResults = true
  r.onresult = (e) => {
    let interim = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i]
      if (res.isFinal) { const t = res[0].transcript.trim(); if (t) onFinal(t) } else interim += res[0].transcript
    }
    onInterim?.(interim.trim())
  }
  r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { on = false; onStop?.() } }
  // Recognition stops by itself after a pause; keep it going until the teacher turns it off.
  r.onend = () => { if (on) { try { r.start() } catch { /* already started */ } } }
  r.start()
  return () => { on = false; r.stop() }
}

// ---- Recording --------------------------------------------------------------------------------------------------
// Records what learners see and hear, in the teacher's browser, and downloads it when stopped.
export function startRecording({ getTrack, audioTrack, title }) {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  const ctx = canvas.getContext('2d')
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  let current = null
  const draw = () => {
    const track = getTrack()
    if (track !== current) {
      current = track
      video.srcObject = track ? new MediaStream([track]) : null
      if (track) video.play().catch(() => {})
    }
    ctx.fillStyle = '#0F2438'
    ctx.fillRect(0, 0, 1280, 720)
    if (track && video.videoWidth) {
      const s = Math.min(1280 / video.videoWidth, 720 / video.videoHeight)
      const w = video.videoWidth * s
      const h = video.videoHeight * s
      ctx.drawImage(video, (1280 - w) / 2, (720 - h) / 2, w, h)
    } else {
      ctx.fillStyle = '#D4A853'
      ctx.font = '600 40px Georgia, serif'
      ctx.textAlign = 'center'
      ctx.fillText(title, 640, 360)
    }
  }
  const timer = setInterval(draw, 1000 / 15)
  const stream = new MediaStream([...canvas.captureStream(15).getVideoTracks(), ...(audioTrack ? [audioTrack] : [])])
  const type = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((t) => window.MediaRecorder?.isTypeSupported?.(t))
  const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 1200000 } : undefined)
  const chunks = []
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
  rec.onstop = () => {
    clearInterval(timer)
    const blob = new Blob(chunks, { type: rec.mimeType || 'video/webm' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `BHGA-${title.replace(/[^\w-]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.${(rec.mimeType || '').includes('mp4') ? 'mp4' : 'webm'}`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  }
  rec.start(5000)
  return () => rec.state !== 'inactive' && rec.stop()
}
