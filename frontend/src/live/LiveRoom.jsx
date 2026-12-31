import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  BarChart3, Captions, CaptionsOff, Check, Circle, Hand, LogOut, MessageSquare, Mic, MicOff, MonitorUp, PenTool, Power,
  Send, Signal, Square, Trash2, Users, Video, VideoOff, Volume2, Wifi, WifiOff, X,
} from 'lucide-react'
import { Crest } from '../components/ui'
import { portalApi, portalError } from '../services/api'
import { useAuth } from '../portal/auth'
import { LangSwitch, useLang } from '../portal/lang'
import { sastTime } from '../portal/time'
import { StateBadge } from '../portal/ui'
import { Room } from './engine'
import { BoardView, Whiteboard, captionsSupported, startCaptions, startRecording } from './tools'

const hasVideo = (stream) => Boolean(stream?.getVideoTracks().some((t) => t.readyState === 'live' && !t.muted))
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

function StreamVideo({ stream, className = '', mirror }) {
  const ref = useRef(null)
  useEffect(() => { if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream || null }, [stream])
  return <video ref={ref} autoPlay playsInline muted className={`${className} ${mirror ? '-scale-x-100' : ''}`} />
}

// Sound plays from its own element, which browsers keep playing when there is no picture.
function StreamAudio({ stream, onBlocked, muted = false }) {
  const ref = useRef(null)
  const tracks = stream?.getAudioTracks().length || 0
  useEffect(() => {
    const el = ref.current
    if (!el || !stream) return
    if (el.srcObject !== stream) el.srcObject = stream
    el.play().catch(() => onBlocked?.())
  }, [stream, tracks]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ref.current) ref.current.muted = muted }, [muted])
  return <audio ref={ref} autoPlay data-live-audio />
}

function useClock() {
  const [, set] = useState(0)
  useEffect(() => { const id = setInterval(() => set((n) => n + 1), 1000); return () => clearInterval(id) }, [])
}
const elapsed = (from) => {
  if (!from) return '00:00'
  const s = Math.max(0, Math.floor((Date.now() - new Date(from)) / 1000))
  const hh = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  return `${hh ? `${hh}:` : ''}${mm}:${String(s % 60).padStart(2, '0')}`
}

function Btn({ on, danger, label, onClick, children, disabled, badge }) {
  return (
    <button
      type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} aria-pressed={on}
      className={`relative flex h-12 min-w-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-3 text-[10.5px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 short:h-9 short:min-w-9 short:px-2 ${danger ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]' : on ? 'bg-gold text-[#0F2438]' : 'bg-white/10 text-white hover:bg-white/20'}`}
    >
      {children}<span className="hidden sm:block short:hidden">{label}</span>
      {badge ? <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#DC2626] px-1 text-[10px] text-white">{badge}</span> : null}
    </button>
  )
}

// ---- side panel -------------------------------------------------------------------------------------------------

function Chat({ room, host, L }) {
  const [text, setText] = useState('')
  const [priv, setPriv] = useState(false)
  const list = useRef(null)
  const open = Boolean(room.data?.class.chatOpen)
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }) }, [room.messages.length])
  const send = async (e) => {
    e.preventDefault()
    if (!text.trim()) return
    try {
      await room.post('/chat', { body: text, private: priv })
      setText('')
    } catch (err) { toast.error(portalError(err)) }
  }
  return (
    <div className="flex h-full flex-col">
      {host && (
        <label className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2 text-[12.5px] text-white/70">
          {L('Learners can chat', 'Les élèves peuvent écrire')}
          <input type="checkbox" className="h-4 w-4 accent-[#D4A853]" checked={open} onChange={(e) => room.post('/chat-open', { open: e.target.checked }).catch((err) => toast.error(portalError(err)))} />
        </label>
      )}
      <ul ref={list} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-3" aria-live="polite">
        {!room.messages.length && <li className="text-[13px] text-white/60">{L('No messages yet. Be kind and stay on topic.', 'Pas encore de messages. Restez bienveillants.')}</li>}
        {room.messages.map((m) => (
          <li key={m.id} className={`group rounded-xl px-3 py-2 text-[13.5px] ${m.private ? 'bg-gold/15 ring-1 ring-gold/40' : 'bg-white/5'}`}>
            <div className="flex items-center gap-2 text-[11.5px]">
              <b className={m.userId === room.teacherId ? 'text-gold-bright' : 'text-white/90'}>{m.name}</b>
              {m.private && <span className="text-gold-bright">{L('question to teacher', 'question privée')}</span>}
              <span className="text-white/60">{sastTime(m.at)}</span>
              {host && <button onClick={() => portalApi.delete(room.url(`/chat/${m.id}`)).catch((err) => toast.error(portalError(err)))} className="ml-auto text-white/60 opacity-0 hover:text-[#F87171] group-hover:opacity-100 focus:opacity-100" aria-label={L('Delete message', 'Supprimer')}><Trash2 size={13} /></button>}
            </div>
            <p className="mt-0.5 whitespace-pre-wrap break-words text-white/85">{m.body}</p>
          </li>
        ))}
      </ul>
      <form onSubmit={send} className="border-t border-white/10 p-3">
        {!host && <label className="mb-2 flex items-center gap-2 text-[12px] text-white/70"><input type="checkbox" className="h-3.5 w-3.5 accent-[#D4A853]" checked={priv} onChange={(e) => setPriv(e.target.checked)} />{L('Ask the teacher privately', 'Question privée à l’enseignant')}</label>}
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="live-chat">{L('Message', 'Message')}</label>
          <input id="live-chat" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[14px] text-white placeholder:text-white/60 focus:border-gold focus:outline-none" placeholder={!host && !open ? L('The teacher paused the chat', 'Chat en pause') : L('Message the class', 'Écrire à la classe')} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} disabled={!host && !open} />
          <button className="grid h-10 w-10 place-items-center rounded-xl bg-gold text-[#0F2438] disabled:opacity-40" disabled={!host && !open} aria-label={L('Send', 'Envoyer')}><Send size={16} /></button>
        </div>
      </form>
    </div>
  )
}

function People({ room, host, L }) {
  const people = room.data?.people || []
  const hands = people.filter((p) => p.handRaisedAt).sort((a, b) => new Date(a.handRaisedAt) - new Date(b.handRaisedAt))
  const act = (p, body) => room.post(`/people/${p.userId}`, body).catch((err) => toast.error(portalError(err)))
  const state = (p) => room.peers.get(p.userId)?.state
  // One button that switches between the two. When only some can speak, both are offered.
  const learners = people.filter((p) => p.role === 'learner')
  const speaking = learners.filter((p) => p.canSpeak).length
  const [switching, setSwitching] = useState(false)
  const setAll = async (on) => {
    setSwitching(true)
    try {
      await room.setAllSpeaking(on)
      toast.success(on ? L('All learners can speak now. Each one turns on their own mic.', 'Tous les élèves peuvent parler. Chacun active son micro.') : L('All learners are muted.', 'Tous les micros sont coupés.'))
    } catch (err) { toast.error(portalError(err)) } finally { setSwitching(false) }
  }
  return (
    <div className="h-full overflow-y-auto px-4 py-3">
      {host && (
        <div className="mb-3 flex flex-wrap gap-2">
          <button className="rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-white/20" onClick={() => room.post('/hands/lower').catch((err) => toast.error(portalError(err)))}>{L('Lower all hands', 'Baisser les mains')}</button>
          {speaking > 0 && <button className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-white/20 disabled:opacity-40" disabled={switching} onClick={() => setAll(false)}><MicOff size={13} />{L('Mute all', 'Couper tous les micros')}</button>}
          {speaking < learners.length || !learners.length ? <button className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-white/20 disabled:opacity-40" disabled={switching || !learners.length} onClick={() => setAll(true)}><Mic size={13} />{L('Unmute all', 'Donner la parole à tous')}</button> : null}
        </div>
      )}
      <p className="text-[11px] font-bold uppercase tracking-wider text-gold-bright">{L('Raised hands', 'Mains levées')} ({hands.length})</p>
      <ol className="mb-4 mt-2 space-y-1.5">
        {!hands.length && <li className="text-[13px] text-white/60">{L('No hands up.', 'Aucune main levée.')}</li>}
        {hands.map((p, i) => (
          <li key={p.userId} className="flex items-center gap-2 rounded-xl bg-gold/15 px-3 py-2 text-[13.5px] text-white">
            <span className="font-mono text-gold-bright">{i + 1}</span><Hand size={14} className="text-gold-bright" /><span className="flex-1 truncate">{p.name}</span>
            {host && <button className="rounded-full bg-gold px-2.5 py-1 text-[11.5px] font-bold text-[#0F2438]" onClick={() => act(p, { canSpeak: true })}>{L('Let speak', 'Donner la parole')}</button>}
            {host && <button className="text-white/60 hover:text-white" onClick={() => act(p, { lowerHand: true })} aria-label={L('Lower hand', 'Baisser')}><X size={14} /></button>}
          </li>
        ))}
      </ol>
      <p className="text-[11px] font-bold uppercase tracking-wider text-gold-bright">{L('In class', 'En classe')} ({people.length})</p>
      <ul className="mt-2 space-y-1">
        {people.map((p) => (
          <li key={p.userId} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-[13.5px] text-white/85 hover:bg-white/5">
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${p.role === 'host' ? 'bg-gold text-[#0F2438]' : 'bg-white/15'}`}>{initials(p.name)}</span>
            <span className="min-w-0 flex-1 truncate">{p.name}{p.role === 'host' && <span className="ml-1 text-[11px] text-gold-bright">{L('teacher', 'enseignant')}</span>}{p.role === 'staff' && <span className="ml-1 text-[11px] text-white/60">{L('staff', 'personnel')}</span>}</span>
            {p.audioOnly && <span title={L('Low-data mode', 'Données réduites')}><WifiOff size={13} className="text-white/60" /></span>}
            {host && p.role !== 'host' && state(p) && state(p) !== 'connected' && <span className="text-[11px] text-white/60">{state(p) === 'failed' ? L('no route', 'échec') : '…'}</span>}
            {p.role !== 'host' && (p.canSpeak ? <Mic size={14} className="text-[#4ADE80]" /> : <MicOff size={14} className="text-white/60" />)}
            {host && p.role === 'learner' && (
              <>
                <button className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold hover:bg-white/20" onClick={() => act(p, { canSpeak: !p.canSpeak })}>{p.canSpeak ? L('Mute', 'Couper') : L('Allow', 'Autoriser')}</button>
                <button className="text-white/60 hover:text-[#F87171]" onClick={() => { if (window.confirm(L(`Remove ${p.name} from this class?`, `Retirer ${p.name} ?`))) act(p, { remove: true }) }} aria-label={L(`Remove ${p.name}`, `Retirer ${p.name}`)}><X size={14} /></button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Poll({ room, host, L }) {
  const poll = room.data?.poll
  const [q, setQ] = useState('')
  const [opts, setOpts] = useState(['', ''])
  const [correct, setCorrect] = useState(null)
  const create = async (e) => {
    e.preventDefault()
    try {
      await room.post('/polls', { question: q, options: opts, correct })
      setQ(''); setOpts(['', '']); setCorrect(null)
    } catch (err) { toast.error(portalError(err)) }
  }
  const vote = (i) => room.post(`/polls/${poll.id}/vote`, { choice: i }).catch((err) => toast.error(portalError(err)))
  return (
    <div className="h-full space-y-4 overflow-y-auto px-4 py-3">
      {poll && (
        <div className="rounded-2xl bg-white/5 p-4">
          <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-bold uppercase tracking-wider text-gold-bright">{poll.open ? L('Live poll', 'Sondage en cours') : L('Poll closed', 'Sondage fermé')}</span><span className="text-[12px] text-white/60">{poll.total} {L('answers', 'réponses')}</span></div>
          <p className="mt-1 font-semibold text-white">{poll.question}</p>
          <ul className="mt-3 space-y-2">
            {poll.options.map((o, i) => {
              const pct = poll.counts && poll.total ? Math.round((poll.counts[i] / poll.total) * 100) : 0
              const right = poll.correct === i
              return (
                <li key={i}>
                  <button type="button" disabled={host || !poll.open || poll.myVote !== null} onClick={() => vote(i)} className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left text-[13.5px] text-white transition ${poll.myVote === i ? 'border-gold' : 'border-white/15'} ${!host && poll.open && poll.myVote === null ? 'hover:border-gold' : ''}`}>
                    {poll.counts && <span className={`absolute inset-y-0 left-0 ${right ? 'bg-[#15803D]/50' : 'bg-gold/25'}`} style={{ width: `${pct}%` }} />}
                    <span className="relative flex items-center gap-2"><span className="font-mono text-gold-bright">{String.fromCharCode(65 + i)}</span><span className="flex-1">{o}</span>{right && <Check size={14} />}{poll.counts && <span className="shrink-0 text-[12px] text-white/70">{L(`${poll.counts[i]} ${poll.counts[i] === 1 ? 'vote' : 'votes'}`, `${poll.counts[i]} vote${poll.counts[i] === 1 ? '' : 's'}`)} · {pct}%</span>}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          {host && poll.open && <button className="mt-3 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-white/20" onClick={() => room.post(`/polls/${poll.id}/close`)}>{L('Close poll and show results', 'Fermer et afficher')}</button>}
          {!host && poll.open && poll.myVote === null && <p className="mt-2 text-[12px] text-white/60">{L('Tap an answer. You can answer once; results show after.', 'Choisissez une réponse (une seule fois).')}</p>}
        </div>
      )}
      {!poll && !host && <p className="text-[13px] text-white/60">{L('Your teacher has not started a poll yet.', 'Pas encore de sondage.')}</p>}
      {host && (
        <form onSubmit={create} className="space-y-2 rounded-2xl border border-white/10 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gold-bright">{L('New poll', 'Nouveau sondage')}</p>
          <label className="sr-only" htmlFor="poll-q">{L('Question', 'Question')}</label>
          <input id="poll-q" className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[14px] text-white placeholder:text-white/60 focus:border-gold focus:outline-none" placeholder={L('Question', 'Question')} value={q} onChange={(e) => setQ(e.target.value)} required maxLength={300} />
          {opts.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <button type="button" onClick={() => setCorrect(correct === i ? null : i)} className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${correct === i ? 'bg-[#15803D] text-white' : 'bg-white/10 text-white/60'}`} title={L('Mark as the right answer', 'Bonne réponse')}>{correct === i ? <Check size={13} /> : String.fromCharCode(65 + i)}</button>
              <input className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-[13.5px] text-white placeholder:text-white/60 focus:border-gold focus:outline-none" placeholder={`${L('Answer', 'Réponse')} ${String.fromCharCode(65 + i)}`} value={o} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} required={i < 2} maxLength={120} aria-label={`${L('Answer', 'Réponse')} ${String.fromCharCode(65 + i)}`} />
            </div>
          ))}
          <div className="flex gap-2">
            {opts.length < 6 && <button type="button" className="rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white" onClick={() => setOpts([...opts, ''])}>+ {L('Answer', 'Réponse')}</button>}
            <button className="ml-auto rounded-full bg-gold px-4 py-1.5 text-[12.5px] font-bold text-[#0F2438]">{L('Launch poll', 'Lancer')}</button>
          </div>
        </form>
      )}
    </div>
  )
}

// ---- the room ---------------------------------------------------------------------------------------------------

export default function LiveRoom() {
  const { id } = useParams()
  const { user } = useAuth()
  const { L, lang } = useLang()
  const navigate = useNavigate()
  const { state: prefsIn } = useLocation()
  const [joined, setJoined] = useState(null)
  const [error, setError] = useState(null)
  // Too early for the waiting room: a countdown screen that lets them in when it opens.
  const [early, setEarly] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [, setTick] = useState(0)
  const engine = useRef(null)
  useClock()

  useEffect(() => {
    let cancelled = false
    let room = null
    const prefs = { displayName: prefsIn?.displayName || user.name, audioOnly: prefsIn?.audioOnly ?? user.lowData, code: prefsIn?.code }
    ;(async () => {
      try {
        const { data } = await portalApi.post(`/classes/${id}/join`, prefs)
        if (cancelled) return
        room = new Room({ classId: id, role: data.role, myId: user.id, teacherId: data.class.teacherId, prefs, onChange: () => setTick((n) => n + 1) })
        room.displayName = prefs.displayName
        engine.current = room
        setJoined(data)
        await room.start()
        if (cancelled) { room.stop(); return }
        // Say straight away when the browser blocked the camera or microphone.
        if (room.host && !room.camera) toast.error(L('Your camera is blocked or not found. Allow it in the address bar, then press Camera.', 'Caméra bloquée ou introuvable. Autorisez-la puis touchez Caméra.'), { duration: 8000 })
        if (!room.mic) toast.error(room.host ? L('Your microphone is blocked or not found, so learners cannot hear you. Allow it in the address bar and reload.', 'Micro bloqué : les élèves ne vous entendent pas. Autorisez-le et rechargez.') : L('Your microphone is blocked, so you can listen but not speak. Allow it in the address bar to speak.', 'Micro bloqué : vous pouvez écouter mais pas parler.'), { duration: 8000 })
      } catch (err) {
        if (cancelled) return
        if (err?.response?.status === 428) { toast(L('Please accept the code of conduct first.', 'Acceptez d’abord le code de conduite.')); navigate('/join', { replace: true }); return }
        if (err?.response?.status === 409 && /waiting room opens/i.test(err?.response?.data?.error || '')) {
          const c = prefsIn?.startsAt ? prefsIn : await portalApi.get(`/classes/${id}`).then(({ data: d }) => d.class).catch(() => null)
          if (!cancelled && c?.startsAt) { setEarly({ startsAt: c.startsAt, title: c.title }); return }
        }
        setError({ removed: err?.response?.status === 403 && /removed/i.test(err?.response?.data?.error || ''), text: portalError(err) })
      }
    })()
    return () => { cancelled = true; room?.leave() }
  }, [id, attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  const room = engine.current
  if (early) return <EarlyWait early={early} L={L} lang={lang} onOpen={() => { setEarly(null); setAttempt((n) => n + 1) }} />
  const removed = <Notice title={L('You were removed from this class', 'Vous avez été retiré du cours')} text={L('Speak to your teacher or parent if you think this was a mistake.', 'Parlez-en à votre enseignant.')} />
  if (error) return error.removed ? removed : <Notice title={L('Could not join', 'Impossible de rejoindre')} text={error.text} />
  if (room?.removed) return removed
  if (room?.over) return <Ended room={room} host={joined.role !== 'learner'} L={L} />
  if (!joined || !room || !room.data) return <Notice title={L('Joining class…', 'Connexion au cours…')} text={L('Allow your microphone when the browser asks.', 'Autorisez le micro si le navigateur le demande.')} />
  return <Classroom room={room} host={joined.role === 'host'} me={user} captionsOn={prefsIn?.captions ?? user.captions} L={L} lang={lang} navigate={navigate} />
}

// Before the waiting room opens (15 minutes before the start): what time it opens, then straight in.
function EarlyWait({ early, L, lang, onOpen }) {
  useClock()
  const opensAt = new Date(early.startsAt).getTime() - 15 * 60000
  const left = Math.max(0, Math.ceil((opensAt - Date.now()) / 60000))
  useEffect(() => { if (Date.now() >= opensAt) onOpen() })
  return (
    <div className="grid min-h-screen place-items-center bg-royal-night p-6 text-center text-white">
      <div className="max-w-md">
        <Crest className="mx-auto h-20" />
        <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.25em] text-gold-bright">{L('Waiting room', "Salle d'attente")}</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold">{L('Ready when you are', 'Prêt quand vous l’êtes')}</h1>
        {early.title && <p className="mt-2 text-white/80">{early.title}</p>}
        <p className="mt-4 text-white/80" role="status">{L(`The waiting room opens at ${sastTime(opensAt, lang)} SAST, in ${left} minute${left === 1 ? '' : 's'}. Stay on this page and you will go in by yourself.`, `La salle d’attente ouvre à ${sastTime(opensAt, lang)} SAST, dans ${left} min. Restez sur cette page.`)}</p>
        <p className="mt-4 font-serif text-lg italic text-white/70">“Be still, and know that I am God.” <span className="font-sans text-[12px] not-italic text-white/60">Psalm 46:10</span></p>
        <Link to="/portal" className="btn-outline-light mt-6">{L('Back to dashboard', 'Retour au tableau de bord')}</Link>
      </div>
    </div>
  )
}

function Notice({ title, text }) {
  return (
    <div className="grid min-h-screen place-items-center bg-royal-night p-6 text-center text-white">
      <div className="max-w-md">
        <Crest className="mx-auto h-20" />
        <h1 className="mt-5 font-serif text-3xl font-semibold">{title}</h1>
        <p className="mt-2 text-white/70">{text}</p>
        <Link to="/portal" className="btn-gold mt-6">Edubridge</Link>
      </div>
    </div>
  )
}

function Ended({ room, host, L }) {
  const c = room.data?.class
  return (
    <div className="grid min-h-screen place-items-center bg-royal-night p-6 text-center text-white">
      <div className="max-w-md">
        <Crest className="mx-auto h-20" />
        <h1 className="mt-5 font-serif text-4xl font-semibold">{L('Class has ended', 'Le cours est terminé')}</h1>
        {c && <p className="mt-2 text-white/70">{c.subject}{c.syllabusCode ? ` ${c.syllabusCode}` : ''} · {c.title}</p>}
        <p className="mt-4 font-serif text-lg italic text-gold-bright">“The Lord bless you and keep you.” <span className="font-sans text-[12px] not-italic text-white/60">Numbers 6:24</span></p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {host && c && <Link to={`/portal/attendance/${c.id}`} className="btn-gold">{L('Review the register', 'Voir le registre')}</Link>}
          {c && <Link to={`/portal/transcript/${c.id}`} className="btn-outline-light">{L('Transcript', 'Transcription')}</Link>}
          <Link to="/portal" className="btn-outline-light">{L('Back to dashboard', 'Retour au tableau de bord')}</Link>
        </div>
      </div>
    </div>
  )
}

function Classroom({ room, host, me, captionsOn, L, lang, navigate }) {
  const data = room.data
  const c = data?.class
  const [tab, setTab] = useState(null)
  const [mode, setMode] = useState('camera')
  // As chosen on the join screen (or the account default).
  const [showCaptions, setShowCaptions] = useState(Boolean(captionsOn))
  const [captioning, setCaptioning] = useState(false)
  const [interim, setInterim] = useState('')
  const [recording, setRecording] = useState(false)
  const [silenced, setSilenced] = useState(false)
  const board = useRef(null)
  const stopCaptions = useRef(null)
  const stopRecording = useRef(null)
  const seenChat = useRef(0)
  const lastPoll = useRef(null)
  const wasSpeaker = useRef(false)

  const panelOpen = tab !== null
  const unread = tab === 'chat' ? 0 : room.messages.filter((m) => m.id > seenChat.current && m.userId !== me.id).length
  useEffect(() => { if (tab === 'chat') seenChat.current = room.messages.at(-1)?.id || 0 }, [tab, room.messages.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (window.innerWidth >= 1024) setTab('chat') }, [])

  // Learners: say so when a poll starts or the teacher lets them speak.
  useEffect(() => {
    const p = data?.poll
    if (!host && p?.open && p.id !== lastPoll.current) { lastPoll.current = p.id; toast(L('New poll from your teacher', 'Nouveau sondage'), { icon: '📊' }); setTab('poll') }
  }, [data?.poll?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const can = Boolean(data?.me?.canSpeak)
    if (!host && can && !wasSpeaker.current) toast.success(L('Your teacher invited you to speak. Turn on your mic.', 'Vous avez la parole. Activez votre micro.'))
    wasSpeaker.current = can
  }, [data?.me?.canSpeak]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { stopCaptions.current?.(); stopRecording.current?.() }, [])

  // Keyboard: M microphone, V camera, H hand, C chat.
  useEffect(() => {
    const on = (e) => {
      if (e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === 'm') room.setMic(!room.micOn)
      if (k === 'v') room.setCamera(!room.camOn)
      if (k === 'h' && !host) raise()
      if (k === 'c') setTab((t) => (t === 'chat' ? null : 'chat'))
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })

  const live = c?.status === 'LIVE'
  const raise = () => room.post('/me', { handRaised: !data?.me?.handRaised }).catch(() => {})
  const startClass = () => room.post('/start').then(() => toast.success(L('Class started. Learners are joining.', 'Cours démarré.'))).catch((err) => toast.error(portalError(err)))
  const endClass = async () => {
    if (!window.confirm(L('End the class for everyone?', 'Terminer le cours pour tous ?'))) return
    stopRecording.current?.()
    await room.post('/end').catch(() => {})
    room.stop()
    // The "Class has ended" screen, with Review the register.
    room.data = { ...room.data, class: { ...c, status: 'ENDED', state: 'ended' } }
    room.over = true
    room.onChange?.()
  }
  const leave = () => { room.leave(); navigate('/portal') }

  const pickMode = async (next) => {
    room.resumeSound()
    try {
      if (next === mode) next = 'camera'
      if (next === 'screen') await room.shareScreen()
      else if (next === 'board') room.showBoard(board.current.track())
      else room.backToCamera()
      setMode(next)
    } catch { /* closed the screen picker */ }
  }
  useEffect(() => { if (host && room.source === 'camera' && mode === 'screen') setMode('camera') }, [room.source]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggleCaptions = () => {
    if (captioning) { stopCaptions.current?.(); stopCaptions.current = null; setCaptioning(false); setInterim(''); return }
    stopCaptions.current = startCaptions(lang, {
      onFinal: (text) => { setInterim(''); room.post('/captions', { text }).catch(() => {}) },
      onInterim: setInterim,
      onStop: () => { setCaptioning(false); toast.error(L('Captions need microphone access.', 'Les sous-titres ont besoin du micro.')) },
    })
    setCaptioning(Boolean(stopCaptions.current))
  }
  const toggleRecording = () => {
    if (recording) { stopRecording.current?.(); stopRecording.current = null; setRecording(false); toast.success(L('Recording saved to this computer. After class, add it under Resources → Recordings so learners can replay it.', 'Enregistrement sauvegardé. Après le cours, ajoutez-le dans Ressources → Enregistrements.'), { duration: 8000 }); return }
    try {
      stopRecording.current = startRecording({ getTrack: () => room.recordTrack, audioTrack: room.recordDest?.stream.getAudioTracks()[0], title: c.title })
      setRecording(true)
    } catch { toast.error(L('This browser cannot record.', 'Ce navigateur ne peut pas enregistrer.')) }
  }
  const toggleLowData = () => {
    room.audioOnly = !room.audioOnly
    room.post('/me', { audioOnly: room.audioOnly }).catch(() => {})
    room.emit()
  }

  const captionLines = useMemo(() => room.captions.filter((x) => Date.now() - new Date(x.at) < 15000).slice(-2), [room.captions.length, Math.floor(Date.now() / 3000)]) // eslint-disable-line react-hooks/exhaustive-deps
  const preview = useMemo(() => (room.videoTrack && room.source !== 'board' ? new MediaStream([room.videoTrack]) : null), [room.videoTrack, room.source])
  const learnerPeers = [...room.peers.values()]
  const teacherStream = room.hostPeer?.stream
  const teacherName = data?.people.find((p) => p.role === 'host')?.name || c?.teacher?.name
  const hands = data?.people.filter((p) => p.handRaisedAt).length || 0

  return (
    <div className="flex h-[100dvh] flex-col bg-[#08111B] text-white" onClick={() => room.soundBlocked && room.resumeSound()}>
      {/* Top bar */}
      <header className="flex items-center gap-3 border-b border-white/10 px-3 py-2 sm:px-4">
        <Crest className="h-9 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11.5px] font-semibold uppercase tracking-wider text-gold-bright">{c?.subject}{c?.syllabusCode ? ` ${c.syllabusCode}` : ''}</p>
          <h1 className="truncate font-serif text-lg font-semibold leading-tight">{c?.title}</h1>
        </div>
        {c && <StateBadge state={c.state} />}
        {live && <span className="hidden font-mono text-[13px] text-white/70 sm:block">{elapsed(c.startedAt)}</span>}
        <span className="hidden text-[12px] text-white/60 md:block">{sastTime(new Date(), lang)} SAST</span>
        {room.relay && <span className="hidden text-white/60 md:block" title={L('Connected through a relay that works on any network', 'Relais actif')}><Signal size={15} /></span>}
        <LangSwitch dark className="hidden sm:flex" />
        {host
          ? <button onClick={endClass} className="flex items-center gap-1.5 rounded-full bg-[#DC2626] px-3 py-1.5 text-[12.5px] font-bold hover:bg-[#B91C1C]"><Power size={14} />{L('End class', 'Terminer')}</button>
          : <button onClick={leave} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12.5px] font-bold hover:bg-white/20"><LogOut size={14} />{L('Leave', 'Quitter')}</button>}
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Stage */}
        <main className="relative flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1 overflow-hidden bg-black">
            {host && <div className={mode === 'board' ? 'absolute inset-0' : 'hidden'}><Whiteboard ref={board} L={L} onOp={(op) => room.boardOp(op)} /></div>}
            {host && mode !== 'board' && (preview
              ? <StreamVideo stream={preview} mirror={mode === 'camera'} className="h-full w-full object-contain" />
              : <div className="grid h-full place-items-center text-center text-white/60"><div><VideoOff size={40} className="mx-auto" /><p className="mt-2">{L('Your camera is off. Learners hear you and see the board when you share it.', 'Caméra éteinte.')}</p></div></div>)}
            {!host && (
              !live ? (
                <div className="grid h-full place-items-center p-6 text-center">
                  <div className="max-w-md">
                    <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-gold-bright">{L('Waiting room', "Salle d'attente")}</p>
                    <p className="mt-2 font-serif text-4xl font-semibold">{L('Ready when you are', 'Prêt quand vous l’êtes')}</p>
                    <p className="mt-2 font-serif text-xl text-white/85">{L(`${teacherName} will start the class at ${sastTime(c.startsAt, lang)} SAST`, `${teacherName} commencera à ${sastTime(c.startsAt, lang)} SAST`)}</p>
                    <p className="mt-4 font-serif text-lg italic text-white/70">“Be still, and know that I am God.” <span className="font-sans text-[12px] not-italic text-white/60">Psalm 46:10</span></p>
                    <p className="mt-4 text-[13px] text-white/60">{L('Take a moment to pray, open your workbook and find a quiet spot.', 'Prenez un moment pour prier et préparer votre cahier.')}</p>
                  </div>
                </div>
              ) : !data?.hostPresent ? (
                <div className="grid h-full place-items-center text-white/60">{L('Your teacher is reconnecting…', 'Votre enseignant se reconnecte…')}</div>
              ) : room.board.on ? (
                <BoardView board={room.board} L={L} />
              ) : room.audioOnly ? (
                <div className="grid h-full place-items-center text-center"><div><Wifi size={42} className="mx-auto text-gold-bright" /><p className="mt-3 font-serif text-2xl">{L('Low-data mode: sound only', 'Données réduites : son seul')}</p><p className="mt-1 text-white/60">{teacherName}</p></div></div>
              ) : hasVideo(teacherStream) ? (
                <StreamVideo stream={teacherStream} className="h-full w-full object-contain" />
              ) : (
                <div className="grid h-full place-items-center text-center text-white/60"><div><span className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-gold font-serif text-3xl font-bold text-[#0F2438]">{initials(teacherName)}</span><p className="mt-3">{room.hostPeer?.state === 'connected' ? teacherName : L('Connecting to your teacher…', 'Connexion à l’enseignant…')}</p>{room.hostPeer?.state === 'failed' && <p className="mt-2 max-w-sm text-[13px] text-[#FCA5A5]">{L('Your network blocked the connection. Try another Wi-Fi or mobile data.', 'Votre réseau bloque la connexion. Essayez un autre réseau.')}</p>}</div></div>
              )
            )}
            {!host && teacherStream && <StreamAudio stream={teacherStream} onBlocked={() => setSilenced(true)} />}
            {/* A muted learner is silent here at once, even if their own device is slow to hear about it. */}
            {host && learnerPeers.map((p) => p.stream && <StreamAudio key={p.id} stream={p.stream} muted={!data.people.find((x) => x.userId === p.id)?.canSpeak} />)}

            {host && !live && (
              <div className="absolute inset-0 grid place-items-center bg-black/70 p-6 text-center">
                <div>
                  <p className="font-serif text-3xl font-semibold">{L('Ready when you are', 'Prêt quand vous l’êtes')}</p>
                  <p className="mt-2 text-white/70">{L(`${data?.people.filter((p) => p.role === 'learner').length || 0} learners waiting · code ${c?.code}`, `${data?.people.filter((p) => p.role === 'learner').length || 0} élèves en attente · code ${c?.code}`)}</p>
                  <button onClick={startClass} className="btn-gold mt-5">{L('Start class', 'Démarrer le cours')}</button>
                </div>
              </div>
            )}

            {(showCaptions || host) && (captionLines.length > 0 || interim) && (
              <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4" aria-live="polite">
                <p className="max-w-3xl rounded-xl bg-black/75 px-4 py-2 text-center text-[17px] leading-snug">{[...captionLines.map((x) => x.text), host ? interim : ''].filter(Boolean).slice(-2).join(' ')}</p>
              </div>
            )}
            {silenced && <button onClick={() => { document.querySelectorAll('audio[data-live-audio]').forEach((a) => a.play().catch(() => {})); setSilenced(false) }} className="absolute left-1/2 top-4 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-4 py-2 text-[13px] font-bold text-[#0F2438]"><Volume2 size={16} />{L('Turn on sound', 'Activer le son')}</button>}
            {host && room.soundBlocked && <button onClick={() => room.resumeSound()} className="absolute left-1/2 top-4 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-4 py-2 text-[13px] font-bold text-[#0F2438]"><Volume2 size={16} />{L('Click to send your sound', 'Cliquez pour activer le son')}</button>}
            {recording && <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-[#DC2626] px-2.5 py-1 text-[11px] font-bold"><Circle size={8} className="animate-pulse fill-white" />REC</span>}
          </div>

          {/* Learner strip (teacher only): who is connected, cameras, hands */}
          {host && live && (
            <div className="flex gap-2 overflow-x-auto border-t border-white/10 bg-black/40 p-2 short:p-1" aria-label={L('Learners', 'Élèves')}>
              {!learnerPeers.length && <p className="px-2 py-3 text-[13px] text-white/60 short:py-1">{L(`No learners yet. Share the code ${c.code}.`, `Aucun élève. Code : ${c.code}.`)}</p>}
              {learnerPeers.map((p) => {
                const person = data.people.find((x) => x.userId === p.id)
                return (
                  <div key={p.id} className={`relative h-24 w-36 shrink-0 short:h-14 short:w-24 overflow-hidden rounded-xl bg-white/5 ring-2 ${person?.canSpeak ? 'ring-[#4ADE80]' : person?.handRaisedAt ? 'ring-gold' : 'ring-transparent'}`}>
                    {hasVideo(p.stream) ? <StreamVideo stream={p.stream} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center"><span className="grid h-10 w-10 place-items-center rounded-full bg-white/15 text-[13px] font-bold">{initials(p.name)}</span></div>}
                    <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-2 py-0.5 text-[11px]">{p.name}{p.state !== 'connected' ? ` · ${p.state === 'failed' ? L('no route', 'échec') : '…'}` : ''}</span>
                    {person?.handRaisedAt && <Hand size={16} className="absolute right-1.5 top-1.5 text-gold" />}
                  </div>
                )
              })}
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 px-2 py-2.5 short:gap-1 short:py-1">
            <Btn label={room.micOn ? L('Mute', 'Couper') : L('Unmute', 'Micro')} on={room.micOn} onClick={() => { room.resumeSound(); room.setMic(!room.micOn) }} disabled={!room.mic || (!host && !data?.me?.canSpeak)}>{room.micOn ? <Mic size={18} /> : <MicOff size={18} />}</Btn>
            <Btn label={L('Camera', 'Caméra')} on={room.camOn} onClick={async () => { if (!(await room.setCamera(!room.camOn))) toast.error(L('No camera, or the browser blocked it.', 'Caméra indisponible.')) }}>{room.camOn ? <Video size={18} /> : <VideoOff size={18} />}</Btn>
            {host && <Btn label={L('Share screen', 'Partager')} on={mode === 'screen'} onClick={() => pickMode('screen')} disabled={!navigator.mediaDevices?.getDisplayMedia}><MonitorUp size={18} /></Btn>}
            {host && <Btn label={L('Whiteboard', 'Tableau')} on={mode === 'board'} onClick={() => pickMode('board')}><PenTool size={18} /></Btn>}
            {host && <Btn label={L('Captions', 'Sous-titres')} on={captioning} onClick={toggleCaptions} disabled={!captionsSupported()}>{captioning ? <Captions size={18} /> : <CaptionsOff size={18} />}</Btn>}
            {host && <Btn label={recording ? L('Stop rec.', 'Arrêter') : L('Record', 'Enregistrer')} on={recording} onClick={toggleRecording} disabled={!live}>{recording ? <Square size={16} /> : <Circle size={18} />}</Btn>}
            {!host && <Btn label={data?.me?.handRaised ? L('Lower hand', 'Baisser') : L('Raise hand', 'Lever la main')} on={data?.me?.handRaised} onClick={raise}><Hand size={18} /></Btn>}
            {!host && <Btn label={L('Captions', 'Sous-titres')} on={showCaptions} onClick={() => setShowCaptions(!showCaptions)}>{showCaptions ? <Captions size={18} /> : <CaptionsOff size={18} />}</Btn>}
            {!host && <Btn label={L('Low data', 'Données')} on={room.audioOnly} onClick={toggleLowData}>{room.audioOnly ? <WifiOff size={18} /> : <Wifi size={18} />}</Btn>}
            <span className="mx-1 hidden h-8 w-px bg-white/10 sm:block" />
            <Btn label={L('Chat', 'Chat')} on={tab === 'chat'} onClick={() => setTab(tab === 'chat' ? null : 'chat')} badge={unread}><MessageSquare size={18} /></Btn>
            <Btn label={L('People', 'Personnes')} on={tab === 'people'} onClick={() => setTab(tab === 'people' ? null : 'people')} badge={host ? hands : 0}><Users size={18} /></Btn>
            <Btn label={L('Poll', 'Sondage')} on={tab === 'poll'} onClick={() => setTab(tab === 'poll' ? null : 'poll')} badge={!host && data?.poll?.open && data.poll.myVote === null ? 1 : 0}><BarChart3 size={18} /></Btn>
          </div>
          {!host && !data?.me?.canSpeak && live && <p className="pb-2 text-center text-[11.5px] text-white/60 short:hidden">{L('Raise your hand to speak. Only your teacher sees your camera.', 'Levez la main pour parler. Seul l’enseignant voit votre caméra.')}</p>}
        </main>

        {/* Side panel */}
        {panelOpen && (
          <aside className="fixed inset-x-0 bottom-0 top-14 z-20 flex flex-col border-l border-white/10 bg-[#0F1C29] lg:static lg:w-80 xl:w-96">
            <div className="flex items-center border-b border-white/10">
              {[['chat', L('Chat', 'Chat')], ['people', L('People', 'Personnes')], ['poll', L('Poll', 'Sondage')]].map(([k, label]) => (
                <button key={k} onClick={() => setTab(k)} className={`flex-1 py-3 text-[13px] font-semibold ${tab === k ? 'border-b-2 border-gold text-white' : 'text-white/60 hover:text-white'}`}>{label}</button>
              ))}
              <button onClick={() => setTab(null)} className="px-3 text-white/60 hover:text-white" aria-label={L('Close panel', 'Fermer')}><X size={16} /></button>
            </div>
            <div className="min-h-0 flex-1">
              {tab === 'chat' && <Chat room={room} host={host} L={L} />}
              {tab === 'people' && <People room={room} host={host} L={L} />}
              {tab === 'poll' && <Poll room={room} host={host} L={L} />}
            </div>
            <p className="border-t border-white/10 px-4 py-2 text-[11px] leading-snug text-white/60">{L('Safeguarding: this class and its chat are supervised and kept by the school.', 'Protection : ce cours et son chat sont supervisés et conservés par l’école.')}</p>
          </aside>
        )}
      </div>
    </div>
  )
}
