import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { CheckCircle2, Circle, Copy } from 'lucide-react'
import { portalApi, portalError } from '../../services/api'
import AdminHome from './AdminHome'
import { useAuth } from '../../portal/auth'
import { useLang } from '../../portal/lang'
import { sastDay, sastLong, slot } from '../../portal/time'
import { ClassRow, Empty, JoinButton, Panel, Stat, StateBadge, phaseLabel } from '../../portal/ui'

function useDashboard() {
  const [data, setData] = useState(null)
  useEffect(() => {
    let stop = false
    const load = () => portalApi.get('/dashboard').then(({ data: d }) => { if (!stop) setData(d) }).catch((err) => toast.error(portalError(err)))
    load()
    // Keeps "In session" badges current while the page stays open.
    const id = setInterval(load, 30000)
    return () => { stop = true; clearInterval(id) }
  }, [])
  return data
}

const MARK = { PRESENT: ['Present', 'Présent', 'text-[#15803D]'], LATE: ['Late', 'En retard', 'text-gold-deep'], ABSENT: ['Absent', 'Absent', 'text-[#DC2626]'] }
export function Mark({ status }) {
  const { L } = useLang()
  const [en, fr, cls] = MARK[status] || MARK.ABSENT
  return <span className={`font-semibold ${cls}`}>{L(en, fr)}</span>
}

function Header({ title }) {
  const { lang } = useLang()
  return (
    <div className="mb-8">
      <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-gold-deep">{sastLong(new Date(), lang)}</p>
      <h1 className="mt-1 font-serif text-4xl font-semibold text-royal-ink sm:text-5xl">{title}</h1>
    </div>
  )
}

function LearnerHome({ user, d }) {
  const { L, lang } = useLang()
  const [homework, setHomework] = useState(null)
  useEffect(() => { portalApi.get('/assignments').then(({ data }) => setHomework(data.assignments.filter((a) => a.state === 'due' || a.state === 'overdue').sort((x, y) => new Date(x.dueAt) - new Date(y.dueAt)))).catch(() => setHomework([])) }, [])
  return (
    <>
      <Header title={`Shalom, ${user.name.split(' ')[0]}`} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={L('Attendance (60 days)', 'Présence (60 jours)')} value={d.attendance.rate === null ? '—' : `${d.attendance.rate}%`} hint={d.attendance.late ? L(`${d.attendance.late} late arrivals`, `${d.attendance.late} retards`) : L('Keep it up!', 'Continuez ainsi !')} />
        <Stat label={L('Classes today', 'Cours du jour')} value={d.today.filter((c) => c.state !== 'cancelled').length} hint={phaseLabel(user.phase)} />
        <Stat label={L('Next 7 days', '7 prochains jours')} value={d.upcoming.length} tone="gold" hint={L('live lessons scheduled', 'cours programmés')} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel title={L("Today's classes", 'Cours du jour')} action={<Link to="/join" className="btn-outline btn-sm">{L('Join with a code', 'Code de cours')}</Link>}>
          {d.today.length ? <ul className="space-y-3">{d.today.map((c) => <ClassRow key={c.id} c={c} action={<JoinButton c={c} />} />)}</ul> : <Empty>{L('No live classes today. Use the time for your study packs.', 'Pas de cours aujourd’hui. Profitez-en pour réviser.')}</Empty>}
        </Panel>
        <div className="space-y-6">
          <Panel title={L('Homework to do', 'Devoirs à faire')} action={<Link to="/portal/homework" className="btn-outline btn-sm">{L('All homework', 'Tous')}</Link>}>
            {homework === null ? <p className="text-ink-muted">Loading…</p> : homework.length ? (
              <ul className="space-y-2 text-[14px]">{homework.slice(0, 5).map((a) => <li key={a.id}><Link to={`/portal/homework?open=${a.id}`} className="flex justify-between gap-3 rounded-xl p-1 hover:bg-canvas"><span className="min-w-0"><b className="block truncate text-royal-ink">{a.title}</b><span className="text-ink-muted">{a.subject}</span></span><span className={`shrink-0 text-right ${a.state === 'overdue' ? 'font-semibold text-[#B91C1C]' : 'text-ink-muted'}`}>{a.state === 'overdue' ? L('Overdue', 'En retard') : sastDay(a.dueAt, lang)}</span></Link></li>)}</ul>
            ) : <Empty>{L('No homework due. Well done!', 'Aucun devoir à rendre. Bravo !')}</Empty>}
          </Panel>
          <Panel title={L('Coming up', 'À venir')}>
            {d.upcoming.length ? (
              <ul className="space-y-3 text-[14px]">
                {d.upcoming.map((c) => <li key={c.id} className="flex justify-between gap-3"><span className="min-w-0"><b className="block truncate text-royal-ink">{c.subject}</b><span className="block truncate text-ink-muted">{c.title}</span></span><span className="shrink-0 text-right text-ink-muted">{sastDay(c.startsAt, lang)}<br />{slot(c, lang).split(' SAST')[0]}</span></li>)}
              </ul>
            ) : <Empty>{L('Nothing scheduled yet.', 'Rien de programmé.')}</Empty>}
          </Panel>
          <Panel title={L('Recent attendance', 'Présences récentes')}>
            {d.attendance.recent.length ? (
              <ul className="space-y-2 text-[14px]">{d.attendance.recent.map((r) => <li key={r.class.id} className="flex justify-between gap-3"><span className="truncate">{r.class.subject} · {sastDay(r.class.startsAt, lang)}</span><Mark status={r.status} /></li>)}</ul>
            ) : <Empty>{L('Your attendance shows here after your first class.', 'Vos présences apparaîtront après votre premier cours.')}</Empty>}
          </Panel>
        </div>
      </div>
    </>
  )
}

function copyLink(c, L) {
  navigator.clipboard?.writeText(`${window.location.origin}/join/${c.code}`).then(() => toast.success(L('Join link copied', 'Lien copié')))
}

function StaffHome({ user, d }) {
  const { L, lang } = useLang()
  const admin = user.role === 'ADMIN'
  const n = d.next
  const checks = [
    L('Lesson objectives written in the planner', 'Objectifs saisis dans le planificateur'),
    L('Slides or worksheet open for screen share', 'Diapositives prêtes à partager'),
    L('Quiet room, headset on, camera framed', 'Pièce calme, casque, caméra cadrée'),
    L('Opening prayer or devotion ready', 'Prière ou méditation d’ouverture prête'),
  ]
  const [done, setDone] = useState([])
  return (
    <>
      <Header title={admin ? L('Administrative workspace', 'Espace administratif') : `${L('Welcome back', 'Bon retour')}, ${user.name}`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {admin ? (
          <>
            <Stat label={L('Active learners', 'Élèves actifs')} value={d.people?.LEARNER || 0} />
            <Stat label={L('Teaching staff', 'Enseignants')} value={d.people?.TEACHER || 0} />
            <Stat label={L('Live right now', 'En direct')} value={d.liveNow} tone="gold" />
          </>
        ) : (
          <>
            <Stat label={L('Classes today', 'Cours du jour')} value={d.today.length} />
            <Stat label={L('Registers to publish', 'Registres à publier')} value={d.toPublish.length} tone={d.toPublish.length ? 'gold' : 'royal'} />
            <Stat label={L('Classes held (30 days)', 'Cours donnés (30 j)')} value={d.classesHeld} />
          </>
        )}
        <Stat label={L('Attendance (30 days)', 'Présence (30 j)')} value={d.attendanceRate === null ? '—' : `${d.attendanceRate}%`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel title={admin ? L('All classes today', 'Tous les cours du jour') : L("Today's timetable", 'Emploi du temps du jour')} action={<Link to="/portal/classes" className="btn-outline btn-sm">{L('Schedule a class', 'Programmer')}</Link>}>
          {d.today.length ? (
            <ul className="space-y-3">{d.today.map((c) => <ClassRow key={c.id} c={c} showPhase action={<>
              {(c.teacherId === user.id || admin) && c.state !== 'ended' && c.state !== 'cancelled' && c.state !== 'missed' && <JoinButton c={c} host={c.teacherId === user.id} observe={c.teacherId !== user.id} />}
              {c.state === 'ended' && <Link to={`/portal/attendance/${c.id}`} className="btn-outline btn-sm">{L('Register', 'Registre')}</Link>}
            </>} />)}</ul>
          ) : <Empty>{L('No classes today.', 'Aucun cours aujourd’hui.')}</Empty>}
        </Panel>
        <div className="space-y-6">
          {n && (
            <Panel title={L('Next live session', 'Prochaine session')} className="!bg-royal !text-white [&_h2]:!text-white">
              <div className="flex items-center gap-2"><StateBadge state={n.state} /><span className="text-[13px] text-white/70">{sastDay(n.startsAt, lang)} · {slot(n, lang)}</span></div>
              <p className="mt-2 font-serif text-2xl font-semibold">{n.title}</p>
              <p className="text-[14px] text-white/70">{n.subject}{n.syllabusCode ? ` ${n.syllabusCode}` : ''} · {phaseLabel(n.phase)}{admin ? ` · ${n.teacher?.name}` : ''}</p>
              <p className="mt-3 text-[13px] text-white/70">{L('Class code', 'Code du cours')}: <b className="font-mono tracking-widest text-gold-bright">{n.code}</b> <button onClick={() => copyLink(n, L)} className="ml-1 inline-flex items-center gap-1 text-gold-bright underline-offset-2 hover:underline"><Copy size={13} />{L('copy link', 'copier le lien')}</button></p>
              {!admin && (
                <ul className="mt-4 space-y-2">
                  {checks.map((t, i) => (
                    <li key={t}><button type="button" onClick={() => setDone((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))} className="flex items-center gap-2 text-left text-[14px]">
                      {done.includes(i) ? <CheckCircle2 size={17} className="text-gold" /> : <Circle size={17} className="text-white/60" />}{t}
                    </button></li>
                  ))}
                </ul>
              )}
              {(n.teacherId === user.id || admin) && <div className="mt-5"><JoinButton c={n} host={n.teacherId === user.id} observe={n.teacherId !== user.id} /></div>}
            </Panel>
          )}
          <Panel title={L('Registers to publish', 'Registres à publier')}>
            {d.toPublish.length ? (
              <ul className="space-y-2 text-[14px]">{d.toPublish.map((c) => <li key={c.id} className="flex items-center justify-between gap-3"><span className="truncate">{c.subject} · {sastDay(c.startsAt, lang)}</span><Link to={`/portal/attendance/${c.id}`} className="font-semibold text-royal-text hover:underline">{L('Review', 'Vérifier')}</Link></li>)}</ul>
            ) : <Empty>{L('All registers are published.', 'Tous les registres sont publiés.')}</Empty>}
          </Panel>
        </div>
      </div>
    </>
  )
}

function ParentHome({ user, d }) {
  const { L, lang } = useLang()
  const [pick, setPick] = useState(0)
  const kid = d.children[pick]
  return (
    <>
      <Header title={`${L('Welcome', 'Bienvenue')}, ${user.name}`} />
      {!d.children.length ? (
        <Panel><Empty>{L(`No learner is linked to ${user.email} yet. When your child registers, they enter this email as their parent / guardian's email.`, `Aucun élève n’est relié à ${user.email}. Votre enfant doit indiquer cet e-mail lors de son inscription.`)}</Empty></Panel>
      ) : (
        <>
          {d.children.length > 1 && (
            <div role="tablist" aria-label={L('Your children', 'Vos enfants')} className="mb-6 inline-flex flex-wrap gap-1 rounded-full border border-line bg-surface p-1">
              {d.children.map((k, i) => <button key={k.id} role="tab" aria-selected={pick === i} onClick={() => setPick(i)} className={`rounded-full px-4 py-2 text-[13px] font-semibold ${pick === i ? 'bg-royal text-white' : 'text-ink-soft hover:bg-royal-soft'}`}>{k.name}</button>)}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label={L('Attendance (published)', 'Présence (publiée)')} value={kid.attendance.rate === null ? '—' : `${kid.attendance.rate}%`} hint={`${kid.name} · ${kid.grade || phaseLabel(kid.phase)}`} />
            <Stat label={L('Late arrivals', 'Retards')} value={kid.attendance.late} tone={kid.attendance.late ? 'gold' : 'royal'} />
            <Stat label={L('Classes this week', 'Cours cette semaine')} value={kid.upcoming.length} />
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <div className="xl:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-gold/50 bg-gold-cream p-5">
              <p className="text-[15px] text-royal-ink">{L(`See ${kid.name}’s homework, marks, quiz results and teacher feedback.`, `Voir les devoirs, notes et retours de ${kid.name}.`)}</p>
              <Link to={`/portal/progress?learner=${kid.id}`} className="btn-gold btn-sm">{L('Open progress', 'Voir les progrès')}</Link>
            </div>
            <Panel title={L('Upcoming live classes', 'Prochains cours en direct')}>
              {kid.upcoming.length ? <ul className="space-y-3">{kid.upcoming.map((c) => <ClassRow key={c.id} c={c} showDay action={c.teacher && <Link to={`/portal/messages?to=${c.teacher.id}`} className="btn-outline btn-sm">{L('Message teacher', 'Écrire')}</Link>} />)}</ul> : <Empty>{L('Nothing scheduled this week.', 'Rien cette semaine.')}</Empty>}
            </Panel>
            <Panel title={L('Attendance register', 'Registre de présence')}>
              {kid.attendance.rows.length ? (
                <table className="w-full text-[14px]">
                  <thead className="text-left text-[12px] uppercase tracking-wider text-ink-muted"><tr><th className="pb-2">{L('Class', 'Cours')}</th><th className="pb-2">{L('Date', 'Date')}</th><th className="pb-2">{L('Minutes', 'Minutes')}</th><th className="pb-2">{L('Mark', 'Statut')}</th></tr></thead>
                  <tbody>{kid.attendance.rows.map((r) => <tr key={r.class.id} className="border-t border-line"><td className="py-2 pr-2">{r.class.subject}<span className="block text-[12px] text-ink-muted">{r.class.teacher?.name}</span></td><td className="py-2 pr-2">{sastDay(r.class.startsAt, lang)}</td><td className="py-2 pr-2">{r.minutes}</td><td className="py-2"><Mark status={r.status} /></td></tr>)}</tbody>
                </table>
              ) : <Empty>{L('Registers appear here once the teacher publishes them.', 'Les registres apparaissent quand l’enseignant les publie.')}</Empty>}
            </Panel>
          </div>
        </>
      )}
    </>
  )
}

export default function Home() {
  const { user } = useAuth()
  const d = useDashboard()
  // The admin page starts its own (bigger) request straight away rather than waiting for this one first.
  if (user.role === 'ADMIN') return <AdminHome d={d} />
  if (!d) return <p className="text-ink-muted">Loading…</p>
  if (user.role === 'LEARNER') return <LearnerHome user={user} d={d} />
  if (user.role === 'PARENT') return <ParentHome user={user} d={d} />
  return <StaffHome user={user} d={d} />
}

