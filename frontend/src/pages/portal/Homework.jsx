import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, CheckCircle2, FileText, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { Field } from '../../components/ui'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, useLang } from '../../portal/lang'
import { fromSastInputs, sastDay, sastTime, sastYmd, toSastInputs } from '../../portal/time'
import { Empty, Panel, phaseLabel } from '../../portal/ui'
import { FilePick, PhaseSelect, Pill, Segmented, SubjectInput, fromClass, openFile } from '../../portal/kit'
import MarkBox from '../../portal/MarkBox'

const due = (a, lang) => `${sastDay(a.dueAt, lang)} · ${sastTime(a.dueAt, lang)} SAST`

export default function Homework() {
  const { user } = useAuth()
  return user.role === 'LEARNER' ? <LearnerHomework /> : <TeacherHomework />
}

// ---------------------------------------------------------------------------
// Learners: what is due, hand it in, read the feedback.
// ---------------------------------------------------------------------------
function LearnerHomework() {
  const { L, lang } = useLang()
  const [params, setParams] = useSearchParams()
  const [list, setList] = useState(null)
  const [filter, setFilter] = useState('todo')
  const openId = Number(params.get('open')) || null
  const load = () => portalApi.get('/assignments').then(({ data }) => setList(data.assignments)).catch((err) => { toast.error(portalError(err)); setList([]) })
  useEffect(() => { load() }, [])

  const groups = {
    todo: (a) => a.state === 'due' || a.state === 'overdue',
    handed: (a) => a.state === 'submitted' || a.state === 'late',
    marked: (a) => a.state === 'marked',
    all: () => true,
  }
  const count = (k) => (list || []).filter(groups[k]).length
  // To do: soonest first. The rest: newest first.
  const shown = (list || []).filter(groups[filter]).sort((x, y) => (filter === 'todo' ? new Date(x.dueAt) - new Date(y.dueAt) : new Date(y.dueAt) - new Date(x.dueAt)))
  const current = (list || []).find((a) => a.id === openId) || shown[0]
  const latest = (list || []).filter((a) => a.state === 'marked').sort((x, y) => new Date(y.submission.markedAt) - new Date(x.submission.markedAt))[0]
  const select = (a) => { setParams({ open: a.id }); if (window.innerWidth < 1024) setTimeout(() => document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth' }), 50) }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Bi en="Homework & assignments" fr="Devoirs et travaux" className="font-serif text-4xl font-semibold text-royal-ink" />
          <p className="mt-2 max-w-2xl text-[15px] text-ink-soft">{L('See what is due, hand in your working or a photo of it, and read your teacher’s marks and feedback.', 'Voyez vos échéances, rendez votre travail ou une photo, et lisez les retours.')}</p>
        </div>
        <Segmented value={filter} onChange={setFilter} options={[['todo', `${L('To do', 'À faire')} (${count('todo')})`], ['handed', `${L('Handed in', 'Rendus')} (${count('handed')})`], ['marked', `${L('Marked', 'Corrigés')} (${count('marked')})`], ['all', `${L('All', 'Tous')} (${count('all')})`]]} />
      </div>
      {list === null ? <p className="text-ink-muted">Loading…</p> : (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {shown.length ? shown.map((a) => (
              <article key={a.id} className={`space-y-3 rounded-3xl border bg-surface p-5 shadow-soft ${current?.id === a.id ? 'border-gold shadow-glow' : 'border-line'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="flex items-center gap-2"><Pill state={a.state} /><span className="font-semibold text-gold-deep">{a.subject}{a.syllabusCode ? ` ${a.syllabusCode}` : ''}</span></span>
                  <span className="font-medium text-ink-muted">{L('Due', 'Pour le')} {due(a, lang)}</span>
                </div>
                <h2 className="font-serif text-2xl font-semibold text-royal-ink">{a.title}</h2>
                {a.instructions && <p className="line-clamp-2 text-[14px] text-ink-soft">{a.instructions}</p>}
                <div className="flex items-center justify-between gap-3 border-t border-line pt-3 text-[13px]">
                  <span className="font-semibold text-royal-ink">{a.state === 'marked' ? `${a.submission.score} / ${a.maxMarks}` : L(`Out of ${a.maxMarks} marks`, `Sur ${a.maxMarks} points`)} · <span className="font-normal text-ink-muted">{a.teacher?.name}</span></span>
                  <button className="btn-gold btn-sm" onClick={() => select(a)}>{a.state === 'due' || a.state === 'overdue' ? L('Open & hand in', 'Ouvrir et rendre') : L('View', 'Voir')}</button>
                </div>
              </article>
            )) : <Empty>{filter === 'todo' ? L('Nothing to do. Well done!', 'Rien à faire. Bravo !') : L('Nothing here yet.', 'Rien pour l’instant.')}</Empty>}
          </div>
          <div id="workspace" className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
            {current ? <Workspace key={current.id} a={current} onSaved={load} /> : <Panel><Empty>{L('Choose a piece of homework.', 'Choisissez un devoir.')}</Empty></Panel>}
            {latest && (
              <div className="space-y-1.5 rounded-3xl border border-gold/50 bg-gold-cream p-5 text-royal-ink">
                <div className="flex items-center justify-between text-[12px]"><span className="font-bold uppercase tracking-wider text-gold-deep">{L('Latest feedback', 'Dernier retour')}</span><span className="font-bold">{latest.submission.score} / {latest.maxMarks} ({Math.round((latest.submission.score / latest.maxMarks) * 100)}%)</span></div>
                <p className="font-serif text-xl font-semibold">{latest.title}</p>
                {latest.submission.feedback && <p className="text-[14px] leading-relaxed text-ink-soft">“{latest.submission.feedback}” — {latest.teacher?.name}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function Workspace({ a, onSaved }) {
  const { L, lang } = useLang()
  const s = a.submission
  const [body, setBody] = useState(s?.body || '')
  const [file, setFile] = useState(null)
  const [honest, setHonest] = useState(false)
  const [busy, setBusy] = useState(false)
  const [again, setAgain] = useState(!s)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await portalApi.post(`/assignments/${a.id}/submit`, { body, file })
      toast.success(L('Handed in. Your teacher can see it now.', 'Rendu. Votre enseignant peut le voir.'))
      setFile(null); setHonest(false); setAgain(false)
      onSaved()
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  return (
    <section className="space-y-5 rounded-3xl border border-gold/40 bg-surface p-5 shadow-soft sm:p-6">
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-bold uppercase tracking-widest text-gold-deep">{L('Submission workspace', 'Espace de remise')}</p>
        <h2 className="mt-1 font-serif text-2xl font-semibold text-royal-ink">{a.title}</h2>
        <p className="text-[13px] text-ink-muted">{a.subject}{a.syllabusCode ? ` ${a.syllabusCode}` : ''} · {L('Due', 'Pour le')} {due(a, lang)} · {L(`${a.maxMarks} marks`, `${a.maxMarks} points`)}</p>
      </div>
      {a.instructions && <p className="whitespace-pre-line text-[14px] leading-relaxed text-ink-soft">{a.instructions}</p>}
      {a.hasFile && <button className="btn-outline btn-sm" onClick={() => openFile(`/assignments/${a.id}/file`)}><FileText size={15} />{a.fileName || L('Open worksheet', 'Ouvrir la fiche')}</button>}

      {a.state === 'marked' ? (
        <div className="space-y-2 rounded-2xl border border-[#16A34A]/30 bg-[#F0FDF4] p-4 dark:bg-[#052e16]">
          <p className="flex items-center gap-2 font-semibold text-[#15803D] dark:text-[#4ade80]"><CheckCircle2 size={18} />{L('Marked', 'Corrigé')}: {s.score} / {a.maxMarks} ({Math.round((s.score / a.maxMarks) * 100)}%)</p>
          {s.feedback && <p className="text-[14px] text-ink-soft">“{s.feedback}” — {a.teacher?.name}</p>}
        </div>
      ) : s && !again ? (
        <div className="space-y-3 rounded-2xl border border-line bg-canvas p-4">
          <p className="font-semibold text-royal-ink">{a.state === 'late' ? L('Handed in late', 'Rendu en retard') : L('Handed in', 'Rendu')} · <span className="font-normal text-ink-muted">{sastDay(s.submittedAt, lang)} {sastTime(s.submittedAt, lang)}</span></p>
          {s.body && <p className="max-h-40 overflow-y-auto whitespace-pre-line text-[14px] text-ink-soft">{s.body}</p>}
          {s.hasFile && <button className="btn-outline btn-sm" onClick={() => openFile(`/submissions/${s.id}/file`)}><FileText size={14} />{s.fileName}</button>}
          <p className="text-[13px] text-ink-muted">{L('Waiting for your teacher to mark it. You can still change it until then.', 'En attente de correction. Vous pouvez encore le modifier.')}</p>
          <button className="btn-outline btn-sm" onClick={() => setAgain(true)}>{L('Change my answer', 'Modifier ma réponse')}</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {a.state === 'overdue' && <p className="rounded-2xl bg-[#FEF2F2] p-3 text-[13px] font-semibold text-[#B91C1C]">{L('This was due already. Hand it in now: your teacher will see it was late.', 'La date est passée. Rendez-le maintenant : il sera marqué en retard.')}</p>}
          <Field label={L('Your working or answer', 'Votre travail ou réponse')}><textarea className="input min-h-[140px]" value={body} onChange={(e) => setBody(e.target.value)} maxLength={20000} placeholder={L('Show your key steps and answers…', 'Montrez vos étapes et réponses…')} /></Field>
          <div><span className="label">{L('Attach a scan, photo or PDF (optional)', 'Joindre un scan, une photo ou un PDF (optionnel)')}</span><FilePick folder="submissions" value={file} onChange={setFile} /></div>
          <label className="flex cursor-pointer items-start gap-2.5 text-[14px] text-ink-soft"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#D4A853]" checked={honest} onChange={(e) => setHonest(e.target.checked)} required />{L('This is my own honest work, in line with the BHGA Code of Conduct.', 'Ce travail est le mien, conformément au Code de conduite BHGA.')}</label>
          <div className="flex flex-wrap gap-2">
            <button className="btn-gold flex-1" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{s ? L('Hand in again', 'Rendre à nouveau') : L('Hand in', 'Rendre')}</button>
            {s && <button type="button" className="btn-outline" onClick={() => setAgain(false)}>{L('Cancel', 'Annuler')}</button>}
          </div>
        </form>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Teachers: set homework, see who has handed it in.
// ---------------------------------------------------------------------------
const tomorrow5 = () => ({ date: sastYmd(Date.now() + 86400000), time: '17:00' })
const blank = (prefill) => ({ title: '', subject: '', syllabusCode: '', phase: '', instructions: '', maxMarks: 20, ...tomorrow5(), liveClassId: null, ...prefill })

function TeacherHomework() {
  const { user } = useAuth()
  const { L, lang } = useLang()
  const [params, setParams] = useSearchParams()
  const [list, setList] = useState(null)
  const [form, setForm] = useState(null)
  const [editing, setEditing] = useState(null)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [all, setAll] = useState(false)
  const load = () => portalApi.get('/assignments', { params: all ? { all: 1 } : {} }).then(({ data }) => setList(data.assignments)).catch((err) => { toast.error(portalError(err)); setList([]) })
  useEffect(() => { load() }, [all]) // eslint-disable-line react-hooks/exhaustive-deps
  // From the lesson planner: homework for that class.
  useEffect(() => {
    const cid = Number(params.get('class'))
    if (cid) portalApi.get(`/classes/${cid}`).then(({ data }) => { setForm(blank({ ...fromClass(data.class), title: `Homework: ${data.class.title}`.slice(0, 160) })); setParams({}) }).catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const startEdit = (a) => {
    const { date, time } = toSastInputs(a.dueAt)
    setEditing(a); setFile(a.hasFile ? { originalName: a.fileName, keep: true } : null)
    setForm({ title: a.title, subject: a.subject, syllabusCode: a.syllabusCode || '', phase: a.phase, instructions: a.instructions || '', maxMarks: a.maxMarks, date, time })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const close = () => { setForm(null); setEditing(null); setFile(null) }
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const body = { title: form.title, subject: form.subject, syllabusCode: form.syllabusCode, phase: form.phase, instructions: form.instructions, maxMarks: Number(form.maxMarks), dueAt: fromSastInputs(form.date, form.time), ...(file?.keep ? {} : { file: file || null }), ...(form.liveClassId ? { liveClassId: form.liveClassId } : {}) }
    try {
      if (editing) await portalApi.patch(`/assignments/${editing.id}`, body)
      else await portalApi.post('/assignments', body)
      toast.success(editing ? L('Saved', 'Enregistré') : L('Homework set. Learners in this phase see it now.', 'Devoir donné. Les élèves le voient maintenant.'))
      close(); load()
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  const remove = async (a) => {
    if (!window.confirm(L(`Delete "${a.title}" and every hand-in for it?`, `Supprimer « ${a.title} » et toutes les copies ?`))) return
    try { await portalApi.delete(`/assignments/${a.id}`); load() } catch (err) { toast.error(portalError(err)) }
  }
  const now = Date.now()
  const open = (list || []).filter((a) => new Date(a.dueAt) > now)
  const past = (list || []).filter((a) => new Date(a.dueAt) <= now)

  const Row = ({ a }) => (
    <li className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold uppercase tracking-wider text-gold-deep">{a.subject}{a.syllabusCode ? ` ${a.syllabusCode}` : ''} · <span className="normal-case tracking-normal text-ink-muted">{phaseLabel(a.phase)}</span></p>
        <p className="truncate font-semibold text-royal-ink">{a.title}</p>
        <p className="text-[13px] text-ink-muted">{L('Due', 'Pour le')} {due(a, lang)} · {a.maxMarks} {L('marks', 'points')}{all && ` · ${a.teacher?.name}`}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="text-right text-[13px]"><b className="text-royal-ink">{a.submitted}</b><span className="text-ink-muted">/{a.learners} {L('handed in', 'rendus')}</span><br /><span className={a.submitted - a.marked ? 'font-semibold text-gold-deep' : 'text-ink-muted'}>{a.submitted - a.marked} {L('to mark', 'à corriger')}</span></span>
        <Link to={`/portal/homework/${a.id}`} className="btn-gold btn-sm">{L('Open', 'Ouvrir')}</Link>
        {a.mine && <button className="grid h-9 w-9 place-items-center rounded-full hover:bg-royal-soft" onClick={() => startEdit(a)} title={L('Edit', 'Modifier')}><Pencil size={15} /></button>}
        {a.mine && <button className="grid h-9 w-9 place-items-center rounded-full text-[#DC2626] hover:bg-[#FEE2E2]" onClick={() => remove(a)} title={L('Delete', 'Supprimer')}><Trash2 size={15} /></button>}
      </div>
    </li>
  )

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <Bi en="Homework" fr="Devoirs" className="font-serif text-4xl font-semibold text-royal-ink" />
        <div className="flex flex-wrap items-center gap-2">
          {user.role === 'TEACHER' && <Segmented value={all ? 'all' : 'mine'} onChange={(v) => setAll(v === 'all')} options={[['mine', L('Mine', 'Les miens')], ['all', L('Whole school', 'Toute l’école')]]} />}
          <Link to="/portal/marking" className="btn-outline btn-sm">{L('Marking queue', 'À corriger')}</Link>
          {!form && <button className="btn-gold btn-sm" onClick={() => setForm(blank())}><Plus size={15} />{L('Set homework', 'Donner un devoir')}</button>}
        </div>
      </div>
      {form && (
        <Panel className="mb-6" title={editing ? L('Edit homework', 'Modifier le devoir') : L('Set homework', 'Donner un devoir')} action={<button className="btn-outline btn-sm" onClick={close}><X size={14} />{L('Cancel', 'Annuler')}</button>}>
          <form onSubmit={submit} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Field label={L('Title', 'Titre')} required className="md:col-span-2"><input className="input" value={form.title} onChange={set('title')} required maxLength={160} placeholder="Worksheet #09: Quadratics" /></Field>
            <Field label={L('Subject', 'Matière')} required><SubjectInput value={form.subject} onChange={(v) => setForm({ ...form, subject: v })} required /></Field>
            <Field label={L('Syllabus code', 'Code')}><input className="input" value={form.syllabusCode} onChange={set('syllabusCode')} maxLength={10} /></Field>
            <Field label={L('Phase', 'Cycle')} required className="md:col-span-2"><PhaseSelect value={form.phase} onChange={(v) => setForm({ ...form, phase: v })} /></Field>
            <Field label={L('Due date', 'Date limite')} required><input type="date" className="input" value={form.date} onChange={set('date')} required /></Field>
            <Field label={L('Due time (SAST)', 'Heure (SAST)')} required><input type="time" className="input" value={form.time} onChange={set('time')} required /></Field>
            <Field label={L('Total marks', 'Total des points')} required><input type="number" className="input" min={1} max={500} value={form.maxMarks} onChange={set('maxMarks')} required /></Field>
            <div className="md:col-span-2 xl:col-span-3"><span className="label">{L('Worksheet (optional)', 'Fiche (optionnel)')}</span><FilePick folder="homework" value={file} onChange={setFile} label={L('Attach worksheet', 'Joindre la fiche')} /></div>
            <Field label={L('Instructions', 'Consignes')} className="md:col-span-2 xl:col-span-4"><textarea className="input min-h-[110px]" value={form.instructions} onChange={set('instructions')} maxLength={8000} placeholder={L('Complete Q1–Q8. Show all working…', 'Faites Q1–Q8. Montrez vos calculs…')} /></Field>
            <button className="btn-gold md:col-span-2 xl:col-span-4" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{editing ? L('Save changes', 'Enregistrer') : L('Set homework', 'Donner le devoir')}</button>
          </form>
        </Panel>
      )}
      {list === null ? <p className="text-ink-muted">Loading…</p> : (
        <div className="space-y-6">
          <Panel title={L('Open', 'En cours')}>{open.length ? <ul className="space-y-3">{open.sort((x, y) => new Date(x.dueAt) - new Date(y.dueAt)).map((a) => <Row key={a.id} a={a} />)}</ul> : <Empty>{L('No homework open. Set some from here or from a class in the lesson planner.', 'Aucun devoir en cours.')}</Empty>}</Panel>
          <Panel title={L('Past due', 'Échus')}>{past.length ? <ul className="space-y-3">{past.map((a) => <Row key={a.id} a={a} />)}</ul> : <Empty>{L('Nothing yet.', 'Rien pour l’instant.')}</Empty>}</Panel>
        </div>
      )}
    </>
  )
}

// One assignment: every learner in the phase and their hand-in, marked right here.
export function HomeworkDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const { L, lang } = useLang()
  const navigate = useNavigate()
  const [d, setD] = useState(null)
  const [show, setShow] = useState('all')
  const load = () => portalApi.get(`/assignments/${id}`).then(({ data }) => setD(data)).catch((err) => { toast.error(portalError(err)); navigate('/portal/homework') })
  useEffect(() => { if (user.role !== 'LEARNER') load() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => (d?.rows || []).filter((r) => show === 'all' || (show === 'tomark' ? r.submission && !r.submission.markedAt : show === 'missing' ? !r.submission : r.state === 'marked')), [d, show])
  if (user.role === 'LEARNER') return <Navigate to={`/portal/homework?open=${id}`} replace />
  if (!d) return <p className="text-ink-muted">Loading…</p>
  const a = d.assignment
  const n = (f) => d.rows.filter(f).length
  return (
    <>
      <Link to="/portal/homework" className="mb-4 inline-flex items-center gap-1 text-[14px] font-semibold text-royal-text hover:underline"><ArrowLeft size={15} />{L('All homework', 'Tous les devoirs')}</Link>
      <div className="mb-6 rounded-3xl border border-line bg-surface p-6 shadow-soft">
        <p className="text-[12px] font-semibold uppercase tracking-wider text-gold-deep">{a.subject}{a.syllabusCode ? ` ${a.syllabusCode}` : ''} · {phaseLabel(a.phase)}</p>
        <h1 className="font-serif text-4xl font-semibold text-royal-ink">{a.title}</h1>
        <p className="mt-1 text-[14px] text-ink-muted">{L('Due', 'Pour le')} {due(a, lang)} · {a.maxMarks} {L('marks', 'points')} · {a.teacher?.name}</p>
        {a.instructions && <p className="mt-3 whitespace-pre-line text-[14px] text-ink-soft">{a.instructions}</p>}
        {a.hasFile && <button className="btn-outline btn-sm mt-3" onClick={() => openFile(`/assignments/${a.id}/file`)}><FileText size={15} />{a.fileName}</button>}
      </div>
      <Segmented className="mb-4" value={show} onChange={setShow} options={[['all', `${L('Everyone', 'Tous')} (${d.rows.length})`], ['tomark', `${L('To mark', 'À corriger')} (${n((r) => r.submission && !r.submission.markedAt)})`], ['marked', `${L('Marked', 'Corrigés')} (${n((r) => r.state === 'marked')})`], ['missing', `${L('Not handed in', 'Non rendus')} (${n((r) => !r.submission)})`]]} />
      {rows.length ? <div className="space-y-3">{rows.map((r) => <MarkBox key={r.learner.id} learner={r.learner} submission={r.submission} maxMarks={a.maxMarks} state={r.state} late={r.state === 'late'} onSaved={load} />)}</div> : <Empty>{L('Nobody here.', 'Personne.')}</Empty>}
    </>
  )
}
