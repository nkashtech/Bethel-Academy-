import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowRight, Loader2, Mic, MicOff, ShieldCheck, Volume2 } from 'lucide-react'
import { Crest, Field } from '../../components/ui'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, LangSwitch, useLang } from '../../portal/lang'
import { sastDay, slot } from '../../portal/time'
import { CONDUCT, ClassCode, Empty, JoinButton, StateBadge } from '../../portal/ui'
import PortalLayout from '../../portal/PortalLayout'

// A short tone so learners know their speakers or headphones work.
function testTone() {
  try {
    const ctx = new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 523.25
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.05)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 1)
    setTimeout(() => ctx.close(), 1200)
  } catch { /* no audio */ }
}

function MicCheck({ L }) {
  const [state, setState] = useState('idle')
  const [level, setLevel] = useState(0)
  const stop = useRef(() => {})
  useEffect(() => () => stop.current(), [])
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const ctx = new AudioContext()
      const an = ctx.createAnalyser()
      an.fftSize = 512
      ctx.createMediaStreamSource(stream).connect(an)
      const buf = new Uint8Array(an.fftSize)
      const id = setInterval(() => {
        an.getByteTimeDomainData(buf)
        let peak = 0
        for (const v of buf) peak = Math.max(peak, Math.abs(v - 128))
        setLevel(Math.min(1, peak / 60))
      }, 80)
      stop.current = () => { clearInterval(id); stream.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {}) }
      setState('on')
    } catch {
      setState('blocked')
    }
  }
  return (
    <div className="rounded-2xl border border-line p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-semibold text-royal-ink">{state === 'blocked' ? <MicOff size={18} className="text-[#DC2626]" /> : <Mic size={18} className="text-gold-deep" />}{L('Microphone', 'Microphone')}</span>
        {state !== 'on' && <button type="button" className="btn-outline btn-sm" onClick={start}>{L('Test my mic', 'Tester le micro')}</button>}
      </div>
      {state === 'on' && <div className="mt-3 h-2 overflow-hidden rounded-full bg-line" role="meter" aria-label={L('Microphone level', 'Niveau du micro')} aria-valuenow={Math.round(level * 100)}><div className="h-full rounded-full bg-gradient-to-r from-gold-deep to-gold-bright transition-[width] duration-75" style={{ width: `${level * 100}%` }} /></div>}
      {state === 'on' && <p className="mt-2 text-[13px] text-ink-muted">{L('Say something: the bar should move.', 'Parlez : la barre doit bouger.')}</p>}
      {state === 'blocked' && <p className="mt-2 text-[13px] text-[#DC2626]">{L('The browser blocked the microphone. Allow it in the address bar, or join to listen only.', 'Le navigateur bloque le micro. Autorisez-le ou rejoignez en écoute seule.')}</p>}
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
        <span className="flex items-center gap-2 font-semibold text-royal-ink"><Volume2 size={18} className="text-gold-deep" />{L('Speakers', 'Haut-parleurs')}</span>
        <button type="button" className="btn-outline btn-sm" onClick={testTone}>{L('Play test sound', 'Son de test')}</button>
      </div>
    </div>
  )
}

export default function Join() {
  const { code: initial } = useParams()
  const { user, ready, setUser } = useAuth()
  const { L, lang } = useLang()
  const navigate = useNavigate()
  const [code, setCode] = useState(initial || '')
  const [c, setC] = useState(null)
  const [busy, setBusy] = useState(false)
  const [prefs, setPrefs] = useState({ displayName: '', audioOnly: false, captions: false })
  const [agree, setAgree] = useState(false)

  useEffect(() => { if (user) setPrefs({ displayName: user.name, audioOnly: user.lowData, captions: user.captions }) }, [user])
  const look = async (value) => {
    setBusy(true)
    try {
      const { data } = await portalApi.get(`/classes/code/${encodeURIComponent(value.trim())}`)
      if (user.role === 'TEACHER' || user.role === 'ADMIN') { navigate(`/portal/room/${data.class.id}`); return }
      setC(data.class)
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  useEffect(() => { if (user && initial) look(initial) }, [user, initial]) // eslint-disable-line react-hooks/exhaustive-deps

  const enter = async (e) => {
    e.preventDefault()
    try {
      if (!user.conductAccepted) {
        const { data } = await portalApi.patch('/auth/me', { acceptConduct: true })
        setUser(data.user)
      }
      navigate(`/portal/room/${c.id}`, { state: { ...prefs, code: c.code, startsAt: c.startsAt, title: c.title } })
    } catch (err) { toast.error(portalError(err)) }
  }

  const body = (
      <div className={`grid gap-8 lg:grid-cols-[1.3fr_1fr] ${user ? '' : 'wrap py-10'}`}>
        <div>
          <Bi en="Join a live class" fr="Rejoindre un cours en direct" className="font-serif text-4xl font-semibold text-royal-ink sm:text-5xl" />
          {!ready ? null : !user ? (
            <div className="mt-6 rounded-3xl border border-line bg-surface p-6">
              <p className="text-ink-soft">{L('Sign in with your learner account to join, so your teacher can take attendance.', 'Connectez-vous avec votre compte élève pour que l’enseignant note votre présence.')}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link to={`/login?next=${encodeURIComponent(`/join${initial ? `/${initial}` : ''}`)}`} className="btn-gold">{L('Sign in', 'Se connecter')}<ArrowRight size={16} /></Link>
                <Link to="/register" className="btn-outline">{L('Create an account', 'Créer un compte')}</Link>
              </div>
            </div>
          ) : !c ? (
            <form onSubmit={(e) => { e.preventDefault(); look(code) }} className="mt-6 rounded-3xl border border-line bg-surface p-6">
              <Field label={L('Class code', 'Code du cours')} required hint={L('Six letters and numbers from your teacher or timetable, e.g. 7KQ2MB', 'Six caractères donnés par l’enseignant, ex. 7KQ2MB')}>
                <input className="input font-mono text-2xl uppercase tracking-[0.4em]" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} required autoFocus autoComplete="off" />
              </Field>
              <button className="btn-gold mt-4" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{L('Find my class', 'Trouver le cours')}</button>
            </form>
          ) : (
            <form onSubmit={enter} className="mt-6 space-y-5">
              <div className="rounded-3xl bg-royal p-6 text-white shadow-pop">
                <div className="flex flex-wrap items-center gap-2"><StateBadge state={c.state} /><span className="text-[13px] text-white/70">{sastDay(c.startsAt, lang)} · {slot(c, lang)}</span></div>
                <p className="mt-2 text-[12px] font-semibold uppercase tracking-wider text-gold-bright">{c.subject}{c.syllabusCode ? ` ${c.syllabusCode}` : ''}</p>
                <p className="font-serif text-3xl font-semibold">{c.title}</p>
                <p className="mt-1 text-white/70">{c.teacher?.name}</p>
                {c.state === 'scheduled' && <p className="mt-3 rounded-xl bg-white/10 p-3 text-[13px]">{L('The waiting room opens 15 minutes before the start. Check your microphone, then go in: you will wait on a countdown and enter by yourself when it opens.', 'La salle d’attente ouvre 15 minutes avant. Testez votre micro puis entrez : vous attendrez avec un compte à rebours.')}</p>}
                {(c.state === 'ended' || c.state === 'missed') && <p className="mt-3 rounded-xl bg-white/10 p-3 text-[13px]">{L('This class has finished.', 'Ce cours est terminé.')}</p>}
              </div>
              <div className="grid gap-4 rounded-3xl border border-line bg-surface p-6 sm:grid-cols-2">
                <Field label={L('Display name', 'Nom affiché')} required className="sm:col-span-2"><input className="input" value={prefs.displayName} maxLength={60} onChange={(e) => setPrefs({ ...prefs, displayName: e.target.value })} required /></Field>
                <label className="flex items-center gap-3 rounded-2xl border border-line p-3 text-[14px]"><input type="checkbox" className="h-4 w-4 accent-[#D4A853]" checked={prefs.captions} onChange={(e) => setPrefs({ ...prefs, captions: e.target.checked })} />{L('Show live captions', 'Afficher les sous-titres')}</label>
                <label className="flex items-center gap-3 rounded-2xl border border-line p-3 text-[14px]"><input type="checkbox" className="h-4 w-4 accent-[#D4A853]" checked={prefs.audioOnly} onChange={(e) => setPrefs({ ...prefs, audioOnly: e.target.checked })} />{L('Low-data mode (sound only)', 'Données réduites (son seul)')}</label>
                <div className="sm:col-span-2"><MicCheck L={L} /></div>
              </div>
              {!user.conductAccepted && (
                <div className="rounded-3xl border-2 border-gold bg-gold-cream p-6">
                  <p className="flex items-center gap-2 font-serif text-2xl font-semibold text-royal-ink"><ShieldCheck className="text-gold-deep" />{L('Code of conduct', 'Code de conduite')}</p>
                  <ul className="mt-3 space-y-2 text-[14px] text-ink-soft">{CONDUCT.map((x) => <li key={x[0]}><b className="text-royal-ink">{L(x[0], x[2])}.</b> {L(x[1], x[3])}</li>)}</ul>
                  <label className="mt-4 flex gap-3 text-[14px] font-semibold text-royal-ink"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#D4A853]" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />{L('I have read this with my parent or guardian and will follow it.', 'Je l’ai lu avec mon parent et je le respecterai.')}</label>
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <button className="btn-gold" disabled={!['live', 'waiting', 'scheduled'].includes(c.state)}>{c.state === 'live' ? L('Join class', 'Rejoindre') : L('Enter waiting room', "Entrer en salle d'attente")}<ArrowRight size={16} /></button>
                <button type="button" className="btn-outline" onClick={() => { setC(null); setCode(''); navigate('/join') }}>{L('Another code', 'Autre code')}</button>
              </div>
            </form>
          )}
        </div>
        <aside className="space-y-4">
          <div className="rounded-3xl bg-royal-night p-6 text-white">
            <p className="font-serif text-2xl font-semibold text-gold-bright">{L('Safe virtual conduct', 'Conduite virtuelle sûre')}</p>
            <ul className="mt-3 space-y-2 text-[14px] text-white/80">
              <li>• {L('Only your teacher sees and hears you. Classmates hear you only when the teacher lets you speak.', 'Seul l’enseignant vous voit et vous entend. Les camarades vous entendent quand l’enseignant vous donne la parole.')}</li>
              <li>• {L('Your camera stays off unless you turn it on.', 'Votre caméra reste éteinte sauf si vous l’allumez.')}</li>
              <li>• {L('Chat is moderated and kept by the school.', 'Le chat est modéré et conservé par l’école.')}</li>
            </ul>
          </div>
          <p className="rounded-3xl border border-line bg-surface p-6 font-serif text-xl italic leading-snug text-royal-ink">“Whatever you do, work at it with all your heart, as working for the Lord.” <span className="mt-2 block font-sans text-[13px] not-italic text-ink-muted">Colossians 3:23</span></p>
        </aside>
      </div>
  )

  // Signed in: inside the portal, with its menu, and the classes coming up with their codes.
  if (!ready) return <div className="min-h-screen bg-canvas" />
  if (user) return <PortalLayout>{body}{!c && <MyClasses L={L} />}</PortalLayout>
  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="wrap flex h-16 items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2"><Crest className="h-10" /><span className="font-serif text-lg font-semibold text-royal-ink">Edubridge</span></Link>
          <nav className="flex items-center gap-2">
            <Link to="/live" className="hidden text-[14px] font-semibold text-royal-text hover:underline sm:inline">{L('Live classes', 'Cours en direct')}</Link>
            <Link to="/login" className="btn-outline btn-sm">{L('Sign in', 'Se connecter')}</Link>
            <LangSwitch />
          </nav>
        </div>
      </header>
      {body}
    </div>
  )
}

// Today's and the coming week's classes, each with its code and a Join button, so nobody has to hunt for a code.
function MyClasses({ L }) {
  const { user } = useAuth()
  const { lang } = useLang()
  const [list, setList] = useState(null)
  useEffect(() => {
    const now = Date.now()
    portalApi.get('/classes', { params: { from: new Date(now - 3 * 3600000).toISOString(), to: new Date(now + 8 * 86400000).toISOString() } })
      .then(({ data }) => setList(data.classes.filter((x) => !['ended', 'missed', 'cancelled'].includes(x.state))))
      .catch(() => setList([]))
  }, [])
  if (user.role === 'PARENT') return null
  return (
    <section className="mt-8 rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
      <h2 className="font-serif text-2xl font-semibold text-royal-ink">{L('Your classes and their codes', 'Vos cours et leurs codes')}</h2>
      <p className="mb-4 text-[14px] text-ink-muted">{L('Press Join, or type the code above. The waiting room opens 15 minutes before each class.', 'Appuyez sur Rejoindre ou tapez le code. La salle d’attente ouvre 15 minutes avant.')}</p>
      {list === null ? <p className="text-ink-muted">Loading…</p> : list.length ? (
        <ul className="divide-y divide-line">
          {list.map((x) => (
            <li key={x.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold uppercase tracking-wider text-gold-deep">{x.subject}{x.syllabusCode ? ` ${x.syllabusCode}` : ''} <span className="ml-1 align-middle"><StateBadge state={x.state} /></span></p>
                <p className="truncate font-semibold text-royal-ink">{x.title}</p>
                <p className="text-[13px] text-ink-muted">{sastDay(x.startsAt, lang)} · {slot(x, lang)} · {x.teacher?.name}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2"><ClassCode c={x} /><JoinButton c={x} host={x.teacherId === user.id} /></div>
            </li>
          ))}
        </ul>
      ) : <Empty>{L('No classes in the next week.', 'Aucun cours la semaine prochaine.')}</Empty>}
    </section>
  )
}
