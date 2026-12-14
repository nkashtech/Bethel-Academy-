import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Copy, Loader2, Pencil, Plus, Timer, Trash2, X, XCircle } from 'lucide-react'
import { Field } from '../../components/ui'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, useLang } from '../../portal/lang'
import { fromSastInputs, sastDay, sastTime, toSastInputs } from '../../portal/time'
import { Empty, Panel, phaseLabel } from '../../portal/ui'
import { Meter, PhaseSelect, Pill, Segmented, SubjectInput, percent } from '../../portal/kit'

const when = (d, lang) => `${sastDay(d, lang)} · ${sastTime(d, lang)}`
const kindLabel = (k, L) => (k === 'MOCK' ? L('Mock exam', 'Examen blanc') : L('Practice quiz', "Quiz d'entraînement"))

export default function Quizzes() {
  const { user } = useAuth()
  return user.role === 'LEARNER' ? <LearnerQuizzes /> : <TeacherQuizzes />
}

// ---------------------------------------------------------------------------
// Learners
// ---------------------------------------------------------------------------
function LearnerQuizzes() {
  const { L, lang } = useLang()
  const [list, setList] = useState(null)
  useEffect(() => { portalApi.get('/quizzes').then(({ data }) => setList(data.quizzes)).catch((err) => { toast.error(portalError(err)); setList([]) }) }, [])
  const mocks = (list || []).filter((q) => q.kind === 'MOCK' && !q.attempt?.finishedAt && q.state !== 'closed').sort((x, y) => new Date(x.opensAt || 0) - new Date(y.opensAt || 0))
  const practice = (list || []).filter((q) => q.kind === 'PRACTICE')
  const done = (list || []).filter((q) => q.attempt?.finishedAt)
  const avg = done.length ? Math.round(done.reduce((n, q) => n + (q.attempt.score / q.attempt.total) * 100, 0) / done.length) : null
  return (
    <>
      <div className="mb-6">
        <Bi en="Mock exams & revision" fr="Examens blancs et révision" className="font-serif text-4xl font-semibold text-royal-ink" />
        <p className="mt-2 max-w-2xl text-[15px] text-ink-soft">{L('Sit timed mock exams when they open, and practise with quizzes as often as you like. You see the right answers and explanations when you finish.', 'Passez les examens blancs chronométrés et entraînez-vous avec les quiz. Les corrigés s’affichent à la fin.')}</p>
      </div>
      {list === null ? <p className="text-ink-muted">Loading…</p> : (
        <div className="grid items-start gap-6 xl:grid-cols-12">
          <div className="space-y-6 xl:col-span-7">
            <Panel title={L('Mock exams', 'Examens blancs')} className="!bg-royal !text-white [&_h2]:!text-white">
              {mocks.length ? (
                <ul className="space-y-3">
                  {mocks.map((q) => (
                    <li key={q.id} className={`rounded-2xl border p-4 ${q.state === 'open' ? 'border-gold/50 bg-royal-night/50' : 'border-white/10 bg-royal-night/30'}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-gold-bright">{q.subject}{q.syllabusCode ? ` ${q.syllabusCode}` : ''}</span>
                        <Pill state={q.state} />
                      </div>
                      <p className="mt-1 font-serif text-xl font-semibold">{q.title}</p>
                      <p className="text-[13px] text-white/70">{q.count} {L('questions', 'questions')} · {q.total} {L('marks', 'points')} · {q.durationMin} min{q.opensAt ? ` · ${L('opens', 'ouvre')} ${when(q.opensAt, lang)}` : ''}{q.closesAt ? ` · ${L('closes', 'ferme')} ${when(q.closesAt, lang)}` : ''}</p>
                      {q.state === 'open' && <Link to={`/portal/quizzes/${q.id}`} className="btn-gold btn-sm mt-3">{q.attempt ? L('Continue', 'Continuer') : L('Start mock exam', "Commencer l'examen")}</Link>}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-[14px] text-white/60">{L('No mock exams scheduled right now.', 'Aucun examen blanc prévu.')}</p>}
            </Panel>
            <Panel title={L('Practice quizzes', "Quiz d'entraînement")}>
              {practice.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {practice.map((q) => (
                    <Link key={q.id} to={`/portal/quizzes/${q.id}`} className="block rounded-2xl border border-line bg-canvas p-4 transition hover:border-gold">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-gold-deep">{q.subject}</p>
                      <p className="mt-0.5 font-semibold text-royal-ink">{q.title}</p>
                      <p className="mt-1 text-[13px] text-ink-muted">{q.count} {L('questions', 'questions')}{q.attempt?.finishedAt ? ` · ${L('last score', 'dernier score')} ${q.attempt.score}/${q.attempt.total}` : ''}</p>
                    </Link>
                  ))}
                </div>
              ) : <Empty>{L('Your teachers have not added practice quizzes yet.', 'Pas encore de quiz.')}</Empty>}
            </Panel>
          </div>
          <div className="space-y-6 xl:col-span-5">
            <Panel title={L('My results', 'Mes résultats')} action={<span className="font-serif text-2xl font-semibold text-gold-deep">{percent(avg)}</span>}>
              {done.length ? (
                <ul className="space-y-3">{done.map((q) => {
                  const p = Math.round((q.attempt.score / q.attempt.total) * 100)
                  return (
                    <li key={q.id}>
                      <Link to={`/portal/quizzes/${q.id}`} className="block space-y-1.5 rounded-2xl p-2 hover:bg-canvas">
                        <div className="flex justify-between gap-3 text-[14px]"><span className="truncate font-semibold text-royal-ink">{q.title}</span><span className="shrink-0 font-semibold">{q.attempt.score}/{q.attempt.total} · {p}%</span></div>
                        <Meter value={p} label={q.title} />
                        <p className="text-[12px] text-ink-muted">{kindLabel(q.kind, L)} · {q.subject} · {sastDay(q.attempt.finishedAt, lang)}</p>
                      </Link>
                    </li>
                  )
                })}</ul>
              ) : <Empty>{L('Your scores show here after your first quiz.', 'Vos scores apparaîtront ici.')}</Empty>}
            </Panel>
            <div className="rounded-3xl border border-gold/50 bg-gold-cream p-5">
              <p className="text-[11px] font-bold uppercase tracking-widest text-gold-deep">{L('Revise with', 'Réviser avec')}</p>
              <div className="mt-2 flex flex-wrap gap-2"><Link to="/portal/past-papers" className="btn-outline btn-sm">{L('Past papers', 'Annales')}</Link><Link to="/portal/recordings" className="btn-outline btn-sm">{L('Recordings', 'Enregistrements')}</Link><Link to="/portal/study-packs" className="btn-outline btn-sm">{L('Study packs', "Packs d'étude")}</Link></div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function useClock(endAt) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { if (!endAt) return undefined; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [endAt])
  if (!endAt) return null
  return Math.max(0, Math.round((endAt - now) / 1000))
}

// One quiz: the learner sits it here; staff see results and edit it.
export function Quiz() {
  const { user } = useAuth()
  return user.role === 'LEARNER' ? <SitQuiz /> : <QuizResults />
}

function SitQuiz() {
  const { id } = useParams()
  const { L, lang } = useLang()
  const navigate = useNavigate()
  const [q, setQ] = useState(null)
  const [answers, setAnswers] = useState([])
  const [at, setAt] = useState(0)
  const [busy, setBusy] = useState(false)
  const store = `bhgaQuiz:${id}`
  useEffect(() => { portalApi.get(`/quizzes/${id}`).then(({ data }) => setQ(data.quiz)).catch((err) => { toast.error(portalError(err)); navigate('/portal/quizzes') }) }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Answers so far survive a reload (a dropped connection during a mock exam).
  useEffect(() => { if (q?.attempt && !q.attempt.finishedAt) { try { setAnswers(JSON.parse(localStorage.getItem(store)) || []) } catch { /* none */ } } }, [q?.attempt?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (answers.length) localStorage.setItem(store, JSON.stringify(answers)) }, [answers, store])
  const running = q?.attempt && !q.attempt.finishedAt
  const endAt = running && q.kind === 'MOCK' ? new Date(q.attempt.startedAt).getTime() + q.durationMin * 60000 : null
  const left = useClock(endAt)

  const start = async () => {
    setBusy(true)
    try { const { data } = await portalApi.post(`/quizzes/${id}/start`); localStorage.removeItem(store); setAnswers([]); setAt(0); setQ(data.quiz) } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  const submit = async (auto = false) => {
    if (!auto && answers.filter((x) => Number.isInteger(x)).length < q.questions.length && !window.confirm(L('Some questions are not answered. Hand in anyway?', 'Certaines questions sont sans réponse. Rendre quand même ?'))) return
    setBusy(true)
    try {
      const { data } = await portalApi.post(`/quizzes/${id}/submit`, { answers })
      localStorage.removeItem(store)
      setQ(data.quiz)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      if (auto) toast(L('Time is up: your answers were handed in.', 'Temps écoulé : vos réponses ont été rendues.'))
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  useEffect(() => { if (left === 0 && running && !busy) submit(true) }, [left]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!q) return <p className="text-ink-muted">Loading…</p>
  const back = <Link to="/portal/quizzes" className="mb-4 inline-flex items-center gap-1 text-[14px] font-semibold text-royal-text hover:underline"><ArrowLeft size={15} />{L('Mock exams & revision', 'Examens blancs et révision')}</Link>
  const head = (
    <div className="mb-5">
      <p className="text-[12px] font-bold uppercase tracking-wider text-gold-deep">{kindLabel(q.kind, L)} · {q.subject}{q.syllabusCode ? ` ${q.syllabusCode}` : ''}</p>
      <h1 className="font-serif text-4xl font-semibold text-royal-ink">{q.title}</h1>
      <p className="text-[14px] text-ink-muted">{q.count} {L('questions', 'questions')} · {q.total} {L('marks', 'points')}{q.kind === 'MOCK' ? ` · ${q.durationMin} ${L('minutes', 'minutes')}` : ''} · {q.teacher?.name}</p>
    </div>
  )

  // Finished: score and every question with the right answer and the explanation.
  if (q.attempt?.finishedAt) {
    const p = Math.round((q.attempt.score / q.attempt.total) * 100)
    return (
      <>
        {back}{head}
        <div className="mb-6 flex flex-wrap items-center gap-6 rounded-3xl bg-royal p-6 text-white shadow-pop">
          <div><p className="text-[12px] font-bold uppercase tracking-wider text-gold-bright">{L('Your score', 'Votre score')}</p><p className="font-serif text-5xl font-semibold">{q.attempt.score}/{q.attempt.total}</p></div>
          <div className="min-w-[12rem] flex-1"><p className="mb-2 text-[14px] text-white/80">{p}% · {sastDay(q.attempt.finishedAt, lang)}</p><Meter value={p} label={L('Score', 'Score')} /></div>
          {q.kind === 'PRACTICE' && <button className="btn-gold" onClick={start} disabled={busy}>{L('Try again', 'Recommencer')}</button>}
        </div>
        <ol className="space-y-4">
          {q.questions.map((x, i) => {
            const mine = q.attempt.answers?.[i]
            const right = mine === x.correct
            return (
              <li key={i} className={`rounded-3xl border bg-surface p-5 ${right ? 'border-[#16A34A]/40' : 'border-[#DC2626]/40'}`}>
                <p className="flex items-start gap-2 font-semibold text-royal-ink">{right ? <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-[#16A34A]" /> : <XCircle size={19} className="mt-0.5 shrink-0 text-[#DC2626]" />}<span>{i + 1}. {x.prompt} <span className="font-normal text-ink-muted">[{x.marks}]</span></span></p>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {x.options.map((o, j) => <li key={j} className={`rounded-xl border px-3 py-2 text-[14px] ${j === x.correct ? 'border-[#16A34A] bg-[#F0FDF4] font-semibold text-[#166534] dark:bg-[#052e16] dark:text-[#4ade80]' : j === mine ? 'border-[#DC2626] bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#450a0a]' : 'border-line text-ink-soft'}`}>{String.fromCharCode(65 + j)}. {o}{j === mine && j !== x.correct ? ` · ${L('your answer', 'votre réponse')}` : ''}</li>)}
                </ul>
                {x.explain && <p className="mt-3 rounded-xl bg-canvas p-3 text-[14px] text-ink-soft"><b className="text-royal-ink">{L('Why', 'Pourquoi')}:</b> {x.explain}</p>}
              </li>
            )
          })}
        </ol>
      </>
    )
  }

  if (!running) {
    return (
      <>
        {back}{head}
        <Panel>
          {q.kind === 'MOCK' ? (
            <ul className="mb-5 space-y-2 text-[15px] text-ink-soft">
              <li>• {L(`You have ${q.durationMin} minutes from when you press Start. The clock keeps running if you leave the page.`, `Vous avez ${q.durationMin} minutes dès le début. Le chrono continue si vous quittez la page.`)}</li>
              <li>• {L('You can sit it once. When time is up, your answers are handed in for you.', 'Une seule tentative. À la fin du temps, vos réponses sont rendues automatiquement.')}</li>
              <li>• {L('Work alone, with no notes, as in the real exam.', 'Travaillez seul, sans notes, comme à l’examen.')}</li>
            </ul>
          ) : <p className="mb-5 text-[15px] text-ink-soft">{L('No time limit. See the answers and explanations when you finish, and try again as often as you like.', 'Sans limite de temps. Recommencez autant que vous voulez.')}</p>}
          {q.state === 'upcoming' ? <p className="font-semibold text-gold-deep">{L('Opens', 'Ouvre le')} {when(q.opensAt, lang)}</p>
            : q.state === 'closed' && q.kind === 'MOCK' ? <p className="font-semibold text-ink-muted">{L('This mock exam has closed.', 'Cet examen est fermé.')}</p>
              : <button className="btn-gold" onClick={start} disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{q.kind === 'MOCK' ? L('Start the clock', 'Démarrer le chrono') : L('Start', 'Commencer')}</button>}
        </Panel>
      </>
    )
  }

  const x = q.questions[at]
  const answered = answers.filter((a) => Number.isInteger(a)).length
  const mm = left !== null ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : null
  return (
    <>
      {head}
      <section className="rounded-[2rem] border border-gold/40 bg-royal p-5 text-white shadow-pop sm:p-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-[13px] font-semibold text-gold-bright">
          <span>{L('Question', 'Question')} {at + 1} {L('of', 'sur')} {q.questions.length} · [{x.marks} {x.marks === 1 ? L('mark', 'point') : L('marks', 'points')}]</span>
          {mm && <span className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 font-mono text-[15px] ${left < 120 ? 'border-[#DC2626] bg-[#DC2626] text-white' : 'border-white/15 bg-royal-night/80'}`}><Timer size={15} />{mm}</span>}
        </div>
        <p className="text-[17px] font-medium leading-relaxed">{x.prompt}</p>
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          {x.options.map((o, j) => (
            <button key={j} type="button" onClick={() => setAnswers((a) => { const n = [...a]; n[at] = j; return n })} className={`rounded-xl border px-4 py-3 text-left text-[15px] transition ${answers[at] === j ? 'border-gold bg-gold text-[#0F2438] font-semibold' : 'border-white/15 bg-royal-night/50 hover:border-gold'}`}>
              {String.fromCharCode(65 + j)}. {o}
            </button>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div className="flex gap-2">
            <button className="btn-outline-light btn-sm" disabled={at === 0} onClick={() => setAt(at - 1)}><ChevronLeft size={15} />{L('Previous', 'Précédent')}</button>
            <button className="btn-outline-light btn-sm" disabled={at === q.questions.length - 1} onClick={() => setAt(at + 1)}>{L('Next', 'Suivant')}<ChevronRight size={15} /></button>
          </div>
          <button className="btn-gold btn-sm" onClick={() => submit(false)} disabled={busy}>{busy && <Loader2 size={14} className="animate-spin" />}{L('Hand in', 'Rendre')} ({answered}/{q.questions.length})</button>
        </div>
      </section>
      <div className="mt-4 flex flex-wrap gap-2" aria-label={L('Questions', 'Questions')}>
        {q.questions.map((_, i) => <button key={i} type="button" onClick={() => setAt(i)} className={`grid h-9 w-9 place-items-center rounded-full text-[13px] font-semibold ${i === at ? 'bg-royal text-white' : Number.isInteger(answers[i]) ? 'bg-gold-soft text-gold-deep' : 'border border-line bg-surface text-ink-muted'}`}>{i + 1}</button>)}
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// Teachers
// ---------------------------------------------------------------------------
function TeacherQuizzes() {
  const { user } = useAuth()
  const { L, lang } = useLang()
  const navigate = useNavigate()
  const [list, setList] = useState(null)
  const [making, setMaking] = useState(null)
  const [all, setAll] = useState(false)
  const load = () => portalApi.get('/quizzes', { params: all ? { all: 1 } : {} }).then(({ data }) => setList(data.quizzes)).catch((err) => { toast.error(portalError(err)); setList([]) })
  useEffect(() => { load() }, [all]) // eslint-disable-line react-hooks/exhaustive-deps
  const remove = async (q) => {
    if (!window.confirm(L(`Delete "${q.title}" and every learner's result?`, `Supprimer « ${q.title} » et tous les résultats ?`))) return
    try { await portalApi.delete(`/quizzes/${q.id}`); load() } catch (err) { toast.error(portalError(err)) }
  }
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Bi en="Mock exams & quizzes" fr="Examens blancs et quiz" className="font-serif text-4xl font-semibold text-royal-ink" />
          <p className="mt-2 max-w-2xl text-[15px] text-ink-soft">{L('Mock exams are timed, sat once, and can open and close at set times. Practice quizzes can be taken as often as learners like. Both are marked for you and count in the gradebook.', 'Les examens blancs sont chronométrés et à une tentative ; les quiz peuvent être refaits. Les deux sont corrigés automatiquement.')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user.role === 'TEACHER' && <Segmented value={all ? 'all' : 'mine'} onChange={(v) => setAll(v === 'all')} options={[['mine', L('Mine', 'Les miens')], ['all', L('Whole school', 'Toute l’école')]]} />}
          {!making && <button className="btn-gold btn-sm" onClick={() => setMaking({})}><Plus size={15} />{L('New mock exam or quiz', 'Nouvel examen ou quiz')}</button>}
        </div>
      </div>
      {making && <QuizEditor initial={making} onCancel={() => setMaking(null)} onSaved={(q) => { setMaking(null); navigate(`/portal/quizzes/${q.id}`) }} />}
      {list === null ? <p className="text-ink-muted">Loading…</p> : list.length ? (
        <ul className="space-y-3">
          {list.map((q) => (
            <li key={q.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-gold-deep">{kindLabel(q.kind, L)} · {q.subject} <Pill state={q.state} /></p>
                <p className="truncate font-semibold text-royal-ink">{q.title}</p>
                <p className="text-[13px] text-ink-muted">{phaseLabel(q.phase)} · {q.count} {L('questions', 'questions')} · {q.total} {L('marks', 'points')}{q.kind === 'MOCK' ? ` · ${q.durationMin} min` : ''}{q.opensAt ? ` · ${when(q.opensAt, lang)}` : ''}{all ? ` · ${q.teacher?.name}` : ''}</p>
              </div>
              <span className="text-right text-[13px]"><b className="text-royal-ink">{q.attempts}</b> <span className="text-ink-muted">{L('done', 'faits')}</span><br /><span className="text-ink-muted">{L('average', 'moyenne')} {percent(q.average)}</span></span>
              <div className="flex shrink-0 gap-1">
                <Link to={`/portal/quizzes/${q.id}`} className="btn-gold btn-sm">{L('Results', 'Résultats')}</Link>
                {q.mine && <button className="grid h-9 w-9 place-items-center rounded-full text-[#DC2626] hover:bg-[#FEE2E2]" onClick={() => remove(q)} title={L('Delete', 'Supprimer')}><Trash2 size={15} /></button>}
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty>{L('No mock exams or quizzes yet.', 'Aucun examen ni quiz pour l’instant.')}</Empty>}
    </>
  )
}

const blankQuestion = () => ({ prompt: '', options: ['', '', '', ''], correct: 0, marks: 1, explain: '' })

function QuizEditor({ initial, onSaved, onCancel, locked }) {
  const { L } = useLang()
  const ins = (d) => (d ? toSastInputs(d) : { date: '', time: '' })
  const [f, setF] = useState(() => ({
    title: initial.title || '', subject: initial.subject || '', syllabusCode: initial.syllabusCode || '', phase: initial.phase || '', kind: initial.kind || 'PRACTICE',
    durationMin: initial.durationMin || 45, opens: ins(initial.opensAt), closes: ins(initial.closesAt),
    questions: initial.questions?.length ? initial.questions.map((q) => ({ ...q, options: [...q.options] })) : [blankQuestion()],
  }))
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const setQ = (i, patch) => setF({ ...f, questions: f.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) })
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const at = (x) => (x.date ? fromSastInputs(x.date, x.time || '00:00') : null)
    const body = {
      title: f.title, subject: f.subject, syllabusCode: f.syllabusCode, phase: f.phase, kind: f.kind, durationMin: Number(f.durationMin), opensAt: at(f.opens), closesAt: at(f.closes),
      ...(locked ? {} : { questions: f.questions.map((q) => ({ ...q, options: q.options.filter((o) => o.trim()), marks: Number(q.marks) })) }),
    }
    try {
      const { data } = initial.id ? await portalApi.patch(`/quizzes/${initial.id}`, body) : await portalApi.post('/quizzes', body)
      toast.success(L('Saved. Learners in this phase can see it.', 'Enregistré. Les élèves du cycle le voient.'))
      onSaved(data.quiz)
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  return (
    <Panel className="mb-6" title={initial.id ? L('Edit', 'Modifier') : L('New mock exam or quiz', 'Nouvel examen ou quiz')} action={<button className="btn-outline btn-sm" onClick={onCancel}><X size={14} />{L('Cancel', 'Annuler')}</button>}>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Field label={L('Title', 'Titre')} required className="md:col-span-2"><input className="input" value={f.title} onChange={set('title')} required maxLength={160} placeholder="Term 4 mock: Paper 2" /></Field>
          <Field label={L('Type', 'Type')} required><select className="input" value={f.kind} onChange={set('kind')}><option value="PRACTICE">{L('Practice quiz (any number of tries)', 'Quiz (tentatives illimitées)')}</option><option value="MOCK">{L('Mock exam (timed, one try)', 'Examen blanc (chronométré, une tentative)')}</option></select></Field>
          <Field label={L('Time allowed (minutes)', 'Durée (minutes)')} required hint={f.kind === 'PRACTICE' ? L('Not enforced for practice', 'Non appliqué aux quiz') : ''}><input type="number" className="input" min={1} max={240} value={f.durationMin} onChange={set('durationMin')} required /></Field>
          <Field label={L('Subject', 'Matière')} required><SubjectInput value={f.subject} onChange={(v) => setF({ ...f, subject: v })} required /></Field>
          <Field label={L('Syllabus code', 'Code')}><input className="input" value={f.syllabusCode} onChange={set('syllabusCode')} maxLength={10} /></Field>
          <Field label={L('Phase', 'Cycle')} required className="md:col-span-2"><PhaseSelect value={f.phase} onChange={(v) => setF({ ...f, phase: v })} /></Field>
          <Field label={L('Opens (SAST, optional)', 'Ouverture (SAST, optionnel)')} className="md:col-span-2"><div className="flex gap-2"><input type="date" className="input" value={f.opens.date} onChange={(e) => setF({ ...f, opens: { ...f.opens, date: e.target.value } })} /><input type="time" className="input !w-36" value={f.opens.time} onChange={(e) => setF({ ...f, opens: { ...f.opens, time: e.target.value } })} /></div></Field>
          <Field label={L('Closes (SAST, optional)', 'Fermeture (SAST, optionnel)')} className="md:col-span-2"><div className="flex gap-2"><input type="date" className="input" value={f.closes.date} onChange={(e) => setF({ ...f, closes: { ...f.closes, date: e.target.value } })} /><input type="time" className="input !w-36" value={f.closes.time} onChange={(e) => setF({ ...f, closes: { ...f.closes, time: e.target.value } })} /></div></Field>
        </div>
        {locked ? <p className="rounded-2xl bg-gold-cream p-4 text-[14px] text-ink-soft">{L('Learners have started this, so its questions are fixed. You can still change its title, times and window.', 'Des élèves ont commencé : les questions sont figées.')}</p> : (
          <ol className="space-y-4">
            {f.questions.map((q, i) => (
              <li key={i} className="space-y-3 rounded-2xl border border-line bg-canvas p-4">
                <div className="flex items-center justify-between gap-2"><span className="font-semibold text-royal-ink">{L('Question', 'Question')} {i + 1}</span>
                  <span className="flex items-center gap-2"><label className="flex items-center gap-1 text-[13px] text-ink-muted">{L('Marks', 'Points')}<input type="number" className="input !min-h-0 !w-20 !py-1.5" min={1} max={20} value={q.marks} onChange={(e) => setQ(i, { marks: e.target.value })} /></label>
                    {f.questions.length > 1 && <button type="button" className="grid h-9 w-9 place-items-center rounded-full text-[#DC2626] hover:bg-[#FEE2E2]" onClick={() => setF({ ...f, questions: f.questions.filter((_, j) => j !== i) })} aria-label={L('Remove question', 'Retirer')}><Trash2 size={15} /></button>}</span>
                </div>
                <textarea className="input min-h-[70px]" value={q.prompt} onChange={(e) => setQ(i, { prompt: e.target.value })} required maxLength={2000} placeholder={L('Write y = x² + 8x + 5 in the form (x + p)² + q…', 'Écrivez y = x² + 8x + 5 sous la forme…')} />
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((o, j) => (
                    <label key={j} className={`flex items-center gap-2 rounded-xl border p-2 ${q.correct === j ? 'border-[#16A34A] bg-[#F0FDF4] dark:bg-[#052e16]' : 'border-line bg-surface'}`}>
                      <input type="radio" name={`correct-${i}`} className="h-4 w-4 accent-[#16A34A]" checked={q.correct === j} onChange={() => setQ(i, { correct: j })} title={L('Right answer', 'Bonne réponse')} />
                      <span className="font-semibold text-ink-muted">{String.fromCharCode(65 + j)}</span>
                      <input className="w-full bg-transparent text-[14px] outline-none" value={o} onChange={(e) => setQ(i, { options: q.options.map((x, k) => (k === j ? e.target.value : x)) })} required={j < 2} maxLength={500} placeholder={j < 2 ? L('Answer', 'Réponse') : L('Answer (optional)', 'Réponse (optionnelle)')} />
                    </label>
                  ))}
                </div>
                <p className="text-[12px] text-ink-muted">{L('Tick the right answer.', 'Cochez la bonne réponse.')}</p>
                <input className="input" value={q.explain} onChange={(e) => setQ(i, { explain: e.target.value })} maxLength={2000} placeholder={L('Explanation learners see afterwards (optional)', 'Explication affichée ensuite (optionnel)')} />
              </li>
            ))}
          </ol>
        )}
        <div className="flex flex-wrap gap-2">
          {!locked && <button type="button" className="btn-outline" onClick={() => setF({ ...f, questions: [...f.questions, blankQuestion()] })}><Plus size={15} />{L('Add question', 'Ajouter une question')}</button>}
          <button className="btn-gold flex-1" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{L('Save and publish', 'Enregistrer et publier')}</button>
        </div>
      </form>
    </Panel>
  )
}

function QuizResults() {
  const { id } = useParams()
  const { L, lang } = useLang()
  const navigate = useNavigate()
  const [d, setD] = useState(null)
  const [editing, setEditing] = useState(false)
  const load = () => portalApi.get(`/quizzes/${id}/results`).then(({ data }) => setD(data)).catch((err) => { toast.error(portalError(err)); navigate('/portal/quizzes') })
  useEffect(() => { load() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const copyOf = useMemo(() => d && ({ ...d.quiz, id: undefined, title: `${d.quiz.title} (copy)`.slice(0, 160), opensAt: null, closesAt: null }), [d])
  const [copying, setCopying] = useState(false)
  if (!d) return <p className="text-ink-muted">Loading…</p>
  const q = d.quiz
  return (
    <>
      <Link to="/portal/quizzes" className="mb-4 inline-flex items-center gap-1 text-[14px] font-semibold text-royal-text hover:underline"><ArrowLeft size={15} />{L('All mock exams & quizzes', 'Tous les examens et quiz')}</Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-gold-deep">{kindLabel(q.kind, L)} · {q.subject} · {phaseLabel(q.phase)} <Pill state={q.state} /></p>
          <h1 className="font-serif text-4xl font-semibold text-royal-ink">{q.title}</h1>
          <p className="text-[14px] text-ink-muted">{q.count} {L('questions', 'questions')} · {q.total} {L('marks', 'points')}{q.kind === 'MOCK' ? ` · ${q.durationMin} min` : ''}{q.opensAt ? ` · ${L('opens', 'ouvre')} ${when(q.opensAt, lang)}` : ''}{q.closesAt ? ` · ${L('closes', 'ferme')} ${when(q.closesAt, lang)}` : ''}</p>
        </div>
        <div className="flex gap-2">
          {q.mine && !editing && <button className="btn-outline btn-sm" onClick={() => setEditing(true)}><Pencil size={14} />{L('Edit', 'Modifier')}</button>}
          {!copying && <button className="btn-outline btn-sm" onClick={() => setCopying(true)}><Copy size={14} />{L('Make a copy', 'Dupliquer')}</button>}
        </div>
      </div>
      {editing && <QuizEditor initial={q} locked={d.attempts.length > 0} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); load() }} />}
      {copying && <QuizEditor initial={copyOf} onCancel={() => setCopying(false)} onSaved={(n) => { setCopying(false); navigate(`/portal/quizzes/${n.id}`) }} />}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title={L('Results', 'Résultats')} action={<span className="text-[14px] text-ink-muted">{d.finished} {L('finished', 'terminés')} · {L('average', 'moyenne')} <b className="text-royal-ink">{percent(d.average)}</b></span>}>
          {d.attempts.length ? (
            <table className="w-full text-[14px]">
              <thead className="text-left text-[12px] uppercase tracking-wider text-ink-muted"><tr><th className="pb-2">{L('Learner', 'Élève')}</th><th className="pb-2">{L('Score', 'Score')}</th><th className="pb-2">{L('Finished', 'Terminé')}</th></tr></thead>
              <tbody>{d.attempts.map((a) => <tr key={a.id} className="border-t border-line"><td className="py-2 pr-2 font-semibold text-royal-ink">{a.learner.name}</td><td className="py-2 pr-2">{a.finishedAt ? `${a.score}/${a.total} · ${a.percent}%` : <span className="text-gold-deep">{L('In progress', 'En cours')}</span>}</td><td className="py-2 text-ink-muted">{a.finishedAt ? when(a.finishedAt, lang) : '—'}</td></tr>)}</tbody>
            </table>
          ) : <Empty>{L('Nobody has taken it yet.', 'Personne ne l’a encore fait.')}</Empty>}
        </Panel>
        <Panel title={L('Question by question', 'Question par question')}>
          <ol className="space-y-3">
            {q.questions.map((x, i) => {
              const right = d.perQuestion[i]?.right || 0
              const p = d.finished ? Math.round((right / d.finished) * 100) : null
              return (
                <li key={i} className="space-y-1.5">
                  <div className="flex justify-between gap-3 text-[14px]"><span className="text-royal-ink">{i + 1}. {x.prompt}</span><span className={`shrink-0 font-semibold ${p !== null && p < 50 ? 'text-[#B91C1C]' : 'text-ink-soft'}`}>{d.finished ? `${right}/${d.finished}` : '—'}</span></div>
                  <Meter value={p} label={x.prompt} />
                  <p className="text-[12px] text-ink-muted">{L('Right answer', 'Bonne réponse')}: {String.fromCharCode(65 + x.correct)}. {x.options[x.correct]}</p>
                </li>
              )
            })}
          </ol>
        </Panel>
      </div>
    </>
  )
}
