import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft } from 'lucide-react'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, useLang } from '../../portal/lang'
import { sastDay } from '../../portal/time'
import { Empty, Panel, Stat, phaseLabel } from '../../portal/ui'
import { Meter, Pill, percent } from '../../portal/kit'

// A learner's progress: attendance, homework, quiz and mock results by subject, and teachers' feedback.
// Learners see their own, parents each child's, staff any learner's (from the gradebook).
export default function Progress() {
  const { user } = useAuth()
  const { L, lang } = useLang()
  const [params, setParams] = useSearchParams()
  const [d, setD] = useState(null)
  const learnerId = params.get('learner')
  const staff = user.role === 'TEACHER' || user.role === 'ADMIN'
  useEffect(() => {
    if (staff && !learnerId) { setD({ none: true }); return }
    setD(null)
    portalApi.get('/progress', { params: learnerId ? { learnerId } : {} }).then(({ data }) => setD(data)).catch((err) => { toast.error(portalError(err)); setD({ none: true }) })
  }, [learnerId, staff])

  if (!d) return <p className="text-ink-muted">Loading…</p>
  if (d.none || !d.learner) {
    return (
      <>
        <Bi en="Progress" fr="Progrès" className="mb-6 font-serif text-4xl font-semibold text-royal-ink" />
        <Panel><Empty>{staff ? <>{L('Open a learner’s progress from the', 'Ouvrez les progrès d’un élève depuis le')} <Link to="/portal/gradebook" className="font-semibold text-royal-text underline">{L('gradebook', 'carnet de notes')}</Link>.</> : L('No learner is linked to your account yet.', 'Aucun élève n’est relié à votre compte.')}</Empty></Panel>
      </>
    )
  }
  const own = user.role === 'LEARNER'
  return (
    <>
      {staff && <Link to="/portal/gradebook" className="mb-4 inline-flex items-center gap-1 text-[14px] font-semibold text-royal-text hover:underline"><ArrowLeft size={15} />{L('Gradebook', 'Carnet de notes')}</Link>}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Bi en={own ? 'My progress' : `${d.learner.name}’s progress`} fr={own ? 'Mes progrès' : `Progrès de ${d.learner.name}`} className="font-serif text-4xl font-semibold text-royal-ink" />
          <p className="mt-2 text-[15px] text-ink-soft">{d.learner.grade || phaseLabel(d.learner.phase)} · {L('this term', 'ce trimestre')}</p>
        </div>
        {d.children?.length > 1 && (
          <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-surface p-1">
            {d.children.map((k) => <button key={k.id} role="tab" aria-selected={k.id === d.learner.id} onClick={() => setParams({ learner: k.id })} className={`rounded-full px-4 py-2 text-[13px] font-semibold ${k.id === d.learner.id ? 'bg-royal text-white' : 'text-ink-soft hover:bg-royal-soft'}`}>{k.name}</button>)}
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={L('Live attendance', 'Présence en direct')} value={percent(d.attendance.rate)} hint={d.attendance.classes ? L(`${d.attendance.classes} classes · ${d.attendance.late} late`, `${d.attendance.classes} cours · ${d.attendance.late} retards`) : L('No classes yet', 'Pas encore de cours')} />
        <Stat label={L('Homework average', 'Moyenne des devoirs')} value={percent(d.overall.homework)} hint={L(`${d.homework.handedIn} of ${d.homework.set} handed in`, `${d.homework.handedIn} sur ${d.homework.set} rendus`)} />
        <Stat label={L('Quizzes & mocks', 'Quiz et examens')} value={percent(d.overall.tests)} hint={L(`${d.quizzes.length} finished`, `${d.quizzes.length} terminés`)} />
        <Stat label={L('Term mark', 'Note du trimestre')} value={percent(d.overall.overall)} tone="gold" hint={d.overall.band ? L(`Working at ${d.overall.band}`, `Niveau ${d.overall.band}`) : L('40% homework · 60% tests', '40 % devoirs · 60 % tests')} />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-7">
          <Panel title={L('Subjects', 'Matières')} action={own && <Link to="/portal/quizzes" className="text-[13px] font-semibold text-gold-deep hover:underline">{L('Revise →', 'Réviser →')}</Link>}>
            {d.subjects.length ? (
              <ul className="space-y-3">
                {d.subjects.map((s) => (
                  <li key={s.subject} className="space-y-2 rounded-2xl border border-line bg-canvas p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]"><span className="font-semibold text-royal-ink">{s.subject}</span><span className="font-semibold text-gold-deep">{percent(s.overall)}{s.band ? ` · ${s.band}` : ''}</span></div>
                    <Meter value={s.overall} label={s.subject} />
                    <p className="text-[12px] text-ink-muted">{L('Homework', 'Devoirs')} {percent(s.homework)} · {L('Tests', 'Tests')} {percent(s.tests)} · {L('Attendance', 'Présence')} {percent(s.attendance)}{s.missing ? <span className="font-semibold text-[#B91C1C]"> · {s.missing} {L('missing', 'manquant(s)')}</span> : ''}</p>
                  </li>
                ))}
              </ul>
            ) : <Empty>{L('Subjects show here once there are classes, homework or quizzes.', 'Les matières apparaîtront ici.')}</Empty>}
          </Panel>
          <Panel title={L('Homework', 'Devoirs')} action={own && <Link to="/portal/homework" className="text-[13px] font-semibold text-gold-deep hover:underline">{L('Open homework →', 'Ouvrir →')}</Link>}>
            {d.homework.items.length ? (
              <ul className="divide-y divide-line">
                {d.homework.items.map((h) => (
                  <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[14px]">
                    <span className="min-w-0"><span className="block truncate font-semibold text-royal-ink">{h.title}</span><span className="text-[12px] text-ink-muted">{h.subject} · {L('due', 'pour le')} {sastDay(h.dueAt, lang)}</span></span>
                    <span className="flex items-center gap-2">{h.submission?.markedAt && <b className="text-royal-ink">{h.submission.score}/{h.maxMarks}</b>}<Pill state={h.state} /></span>
                  </li>
                ))}
              </ul>
            ) : <Empty>{L('No homework set yet.', 'Aucun devoir pour l’instant.')}</Empty>}
          </Panel>
        </div>
        <div className="space-y-6 xl:col-span-5">
          <Panel title={L('Teacher feedback', 'Retours des enseignants')}>
            {d.feedback.length ? (
              <ul className="space-y-3">
                {d.feedback.map((h) => (
                  <li key={h.id} className="rounded-2xl border border-line bg-canvas p-4 text-[14px]">
                    <p className="font-semibold text-royal-ink">{h.teacher?.name} · {h.subject}</p>
                    <p className="text-[12px] text-ink-muted">{h.title} · {h.submission.score}/{h.maxMarks}</p>
                    {h.submission.feedback && <p className="mt-1 text-ink-soft">“{h.submission.feedback}”</p>}
                  </li>
                ))}
              </ul>
            ) : <Empty>{L('Feedback shows here as homework is marked.', 'Les retours apparaîtront ici.')}</Empty>}
          </Panel>
          <Panel title={L('Quiz & mock results', 'Résultats des quiz')}>
            {d.quizzes.length ? (
              <ul className="space-y-3">{d.quizzes.map((q) => <li key={q.id} className="space-y-1"><div className="flex justify-between gap-3 text-[14px]"><span className="truncate text-royal-ink">{q.title}</span><b>{q.toMark ? <span className="font-semibold text-gold-deep">{L('Being marked', 'En correction')}</span> : `${q.score}/${q.total}`}</b></div><Meter value={q.percent} label={q.title} /><p className="text-[12px] text-ink-muted">{q.kind === 'MOCK' ? L('Mock exam', 'Examen blanc') : L('Practice', 'Entraînement')} · {q.subject} · {sastDay(q.finishedAt, lang)}</p></li>)}</ul>
            ) : <Empty>{L('No quizzes finished yet.', 'Aucun quiz terminé.')}</Empty>}
          </Panel>
          <div className="space-y-2 rounded-3xl border border-gold/50 bg-gold-cream p-6">
            <p className="text-[11px] font-bold uppercase tracking-widest text-gold-deep">{L('BHGA ethos · Character & diligence', 'Valeurs BHGA · Caractère et persévérance')}</p>
            <p className="font-serif text-xl font-semibold italic text-royal-ink">“Whatever you do, work at it with all your heart, as working for the Lord, not for human masters.”</p>
            <p className="text-[13px] text-ink-muted">Colossians 3:23</p>
          </div>
        </div>
      </div>
    </>
  )
}
