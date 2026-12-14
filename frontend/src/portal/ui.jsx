import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Clock, KeyRound, Radio, User } from 'lucide-react'
import { pathways } from '../content/site'
import { useLang } from './lang'
import { sastDay, slot } from './time'

export const PHASES = pathways.map((p) => ({ id: p.id, label: `${p.phase} · ${p.short}` }))
export const phaseLabel = (id) => pathways.find((p) => p.id === id)?.phase || id || '—'

// The labels the Edubridge screens use for a class's state.
const STATES = {
  live: ['In session', 'En cours', 'bg-[#DC2626] text-white', true],
  waiting: ['Waiting room', "Salle d'attente", 'bg-gold text-[#0F2438]'],
  scheduled: ['Scheduled', 'Programmé', 'bg-royal-soft text-royal-text'],
  ended: ['Ended', 'Terminé', 'bg-line text-ink-soft'],
  missed: ['Not held', 'Non tenu', 'bg-line text-ink-muted'],
  cancelled: ['Cancelled', 'Annulé', 'bg-line text-ink-muted line-through'],
}

export function StateBadge({ state }) {
  const { L } = useLang()
  const [en, fr, cls, pulse] = STATES[state] || STATES.scheduled
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${cls}`}>
      {pulse && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />}{L(en, fr)}
    </span>
  )
}

export const canEnter = (c) => c.state === 'live' || c.state === 'waiting'

// One class in a list: subject and syllabus code, title, time in SAST, teacher, and what you can do with it.
export function ClassRow({ c, action, showDay, showPhase }) {
  const { lang } = useLang()
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center">
      <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${c.state === 'live' ? 'bg-[#DC2626] text-white' : 'bg-royal text-gold'}`}>
        <Radio size={20} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-semibold uppercase tracking-wider text-gold-deep">{c.subject}{c.syllabusCode ? ` ${c.syllabusCode}` : ''}</span>
          <StateBadge state={c.state} />
          {showPhase && <span className="text-[12px] text-ink-muted">{phaseLabel(c.phase)}</span>}
          {c.code && !['ended', 'missed', 'cancelled'].includes(c.state) && <ClassCode c={c} />}
        </div>
        <p className="mt-0.5 truncate font-semibold text-royal-ink">{c.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] text-ink-muted">
          <span className="inline-flex items-center gap-1"><Clock size={13} />{showDay && `${sastDay(c.startsAt, lang)} · `}{slot(c, lang)}</span>
          {c.teacher && <span className="inline-flex items-center gap-1"><User size={13} />{c.teacher.name}</span>}
        </p>
      </div>
      {action && <div className="flex shrink-0 flex-wrap gap-2">{action}</div>}
    </li>
  )
}

export function Stat({ label, value, hint, tone = 'royal' }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-soft">
      <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
      <p className={`mt-2 font-serif text-4xl font-semibold ${tone === 'gold' ? 'text-gold-deep' : 'text-royal-ink'}`}>{value ?? '—'}</p>
      {hint && <p className="mt-1 text-[13px] text-ink-muted">{hint}</p>}
    </div>
  )
}

export function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="font-serif text-2xl font-semibold text-royal-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Empty({ children }) {
  return <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-[14px] text-ink-muted">{children}</p>
}

// host: the class's own teacher. observe: an admin looking in on someone else's class.
// Learners get a Join button on every class still to come: before the waiting room opens it leads to the class page,
// which shows when it opens and lets them check their microphone.
export function JoinButton({ c, host, observe }) {
  const { L } = useLang()
  const to = `/portal/room/${c.id}`
  const over = ['ended', 'missed', 'cancelled'].includes(c.state)
  if (observe) return canEnter(c) ? <Link to={to} className="btn-outline btn-sm">{L('Observe', 'Observer')}</Link> : null
  if (over) return null
  if (host) return <Link to={to} className="btn-gold btn-sm">{c.state === 'live' ? L('Return to class', 'Revenir au cours') : L('Start class', 'Démarrer')}</Link>
  if (!c.code) return null
  const label = c.state === 'live' ? L('Join now', 'Rejoindre') : c.state === 'waiting' ? L('Enter waiting room', "Salle d'attente") : L('Join', 'Rejoindre')
  return <Link to={`/join/${c.code}`} className={canEnter(c) ? 'btn-gold btn-sm' : 'btn-outline btn-sm'}>{label}</Link>
}

// The six-character code learners type on the Join page. Click to copy the join link.
export function ClassCode({ c, dark }) {
  const { L } = useLang()
  if (!c.code) return null
  const copy = () => navigator.clipboard?.writeText(`${window.location.origin}/join/${c.code}`).then(() => toast.success(L(`Join link copied · code ${c.code}`, `Lien copié · code ${c.code}`)))
  return (
    <button type="button" onClick={copy} title={L('Copy the join link', 'Copier le lien')} className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-[12px] font-semibold tracking-[0.18em] transition ${dark ? 'bg-white/10 text-gold-bright hover:bg-white/20' : 'bg-royal-soft text-royal-text hover:bg-gold-soft'}`}>
      <KeyRound size={12} />{c.code}
    </button>
  )
}

// The points learners and parents accept before a first live class.
export const CONDUCT = [
  ['Christ-like speech', 'Speak kindly and respectfully, in chat and aloud. No mocking, bullying or bad language.', 'Parole bienveillante', 'Parlez avec respect, à l’oral comme dans le chat. Pas de moquerie ni de harcèlement.'],
  ['Child protection', 'Never share personal details, photos or links with others in class. Only the teacher sees your camera.', 'Protection de l’enfant', 'Ne partagez jamais d’informations personnelles, de photos ou de liens. Seul l’enseignant voit votre caméra.'],
  ['Data safety', 'Do not record, screenshot or share lessons or classmates. Lessons are recorded only by the school.', 'Sécurité des données', 'N’enregistrez pas et ne partagez pas les cours ni vos camarades. Seule l’école enregistre les cours.'],
  ['Honest work', 'Homework and quizzes are your own work.', 'Honnêteté', 'Les devoirs et quiz sont votre propre travail.'],
  ['Punctuality', 'Join on time, dressed for school, from a quiet place. Raise your hand to speak.', 'Ponctualité', 'Rejoignez à l’heure, en tenue correcte, depuis un endroit calme. Levez la main pour parler.'],
]
