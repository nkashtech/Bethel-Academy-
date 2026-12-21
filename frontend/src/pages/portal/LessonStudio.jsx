import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import { ArrowDown, ArrowLeft, ArrowUp, Bot, Download, Eye, Loader2, Mic, Pencil, Plus, Printer, Send, Sparkles, Square, Trash2, Video, Wand2, X } from 'lucide-react'
import { Field } from '../../components/ui'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, useLang } from '../../portal/lang'
import { sastDay } from '../../portal/time'
import { Empty, Panel, phaseLabel } from '../../portal/ui'
import { FilePick, PhaseSelect, Segmented, SubjectInput, fileSize } from '../../portal/kit'
import LessonPlayer, { BlockBadge } from '../../portal/studio/LessonPlayer'

export default function LessonStudio() {
  const { id } = useParams()
  return id ? <Editor id={id} /> : <Lessons />
}

// Starting points a teacher can open and adapt.
const STARTERS = [
  { title: 'Quadratic functions & completing the square', subject: 'Mathematics', syllabusCode: '0580', phase: 'igcse', durationMin: 60, styleId: 'play-quest', hook: 'Beat the vertex clock',
    outcomes: ['Write a quadratic in the form (x + p)² + q', 'Find the turning point from completed-square form', 'Sketch the parabola and its line of symmetry'] },
  { title: 'Cellular respiration lab', subject: 'Biology', syllabusCode: '0610', phase: 'igcse', durationMin: 60, styleId: 'labs-polls', hook: 'Predict, then prove it',
    outcomes: ['Write the word equation for aerobic respiration', 'Compare aerobic and anaerobic respiration', 'Interpret results from a respirometer experiment'] },
  { title: 'Study habits that work', subject: 'Life Orientation', phase: 'lower-secondary', durationMin: 30, format: 'mentoring', styleId: 'case-roleplay',
    outcomes: ['Plan a realistic weekly study timetable', 'Use active recall instead of re-reading', 'Set one goal to review with your mentor next week'] },
]

function Lessons() {
  const { L, lang } = useLang()
  const navigate = useNavigate()
  const [list, setList] = useState(null)
  const [opts, setOpts] = useState(null)
  useEffect(() => {
    portalApi.get('/studio/lessons').then(({ data }) => setList(data.lessons)).catch((err) => { toast.error(portalError(err)); setList([]) })
    portalApi.get('/studio/options').then(({ data }) => setOpts(data)).catch(() => {})
  }, [])
  const start = (s) => navigate('/portal/lesson-studio/new', { state: s })
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Bi en="Lesson Studio" fr="Studio de création de leçons" className="font-serif text-4xl font-semibold text-royal-ink" />
          <p className="mt-2 max-w-3xl text-[15px] text-ink-soft">{L('Build an interactive lesson in four steps: outcomes, teaching style, materials, then the lesson itself with flash cards, a concept map, a worked example and practice. Publish it and learners in that phase find it in their Learning Studio.', 'Créez une leçon interactive en quatre étapes, puis publiez-la pour les élèves du cycle.')}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/portal/studio" className="btn-outline btn-sm"><Eye size={15} />{L('Learning Studio', "Studio d'apprentissage")}</Link>
          <button type="button" className="btn-gold btn-sm" onClick={() => start({})}><Plus size={15} />{L('New lesson', 'Nouvelle leçon')}</button>
        </div>
      </div>
      {opts && <p className={`mb-6 flex items-center gap-2 rounded-2xl p-3 text-[13px] ${opts.ai.enabled ? 'bg-[#F0FDF4] text-[#166534] dark:bg-[#052e16] dark:text-[#4ade80]' : 'bg-gold-cream text-ink-soft'}`}><Sparkles size={16} />{opts.ai.enabled ? L(`AI drafting is on: lessons are drafted by ${opts.ai.name}. Always check a draft before publishing.`, `La rédaction par IA (${opts.ai.name}) est activée. Vérifiez toujours un brouillon.`) : L('Drafts are built from templates using your outcomes. Fill in the parts in brackets and read the lesson through before publishing.', 'Les brouillons sont construits à partir de modèles et de vos objectifs. Complétez les parties entre crochets et relisez la leçon avant de publier.')}</p>}
      <Panel title={L('Start from an example', 'Partir d’un exemple')} className="mb-6">
        <div className="grid gap-3 md:grid-cols-3">
          {STARTERS.map((s) => <button key={s.title} type="button" onClick={() => start(s)} className="rounded-2xl border border-line bg-canvas p-4 text-left transition hover:border-gold"><p className="text-[11px] font-bold uppercase tracking-wider text-gold-deep">{s.subject} · {phaseLabel(s.phase)}</p><p className="mt-1 font-semibold text-royal-ink">{s.title}</p></button>)}
        </div>
      </Panel>
      <Panel title={L('Your lessons', 'Vos leçons')}>
        {list === null ? <p className="text-ink-muted">Loading…</p> : list.length ? (
          <ul className="space-y-3">
            {list.map((l) => (
              <li key={l.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-gold-deep">{l.subject} · <span className="normal-case tracking-normal text-ink-muted">{phaseLabel(l.phase)}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold normal-case tracking-normal ${l.published ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-line text-ink-soft'}`}>{l.published ? L('Published', 'Publiée') : L('Draft', 'Brouillon')}</span></p>
                  <p className="truncate font-semibold text-royal-ink">{l.title}</p>
                  <p className="text-[13px] text-ink-muted">{l.blocks.length} {L('blocks', 'blocs')} · {l.plannedMinutes}/{l.durationMin} min · {l.cards.length} {L('cards', 'cartes')} · {l.practice.length} {L('practice', 'exercices')} · {L('updated', 'modifiée le')} {sastDay(l.updatedAt, lang)}{!l.mine ? ` · ${l.teacher?.name}` : ''}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {l.published && <Link to={`/portal/studio/${l.id}`} className="btn-outline btn-sm"><Eye size={14} />{L('View', 'Voir')}</Link>}
                  <Link to={`/portal/lesson-studio/${l.id}`} className="btn-gold btn-sm"><Pencil size={14} />{L('Open', 'Ouvrir')}</Link>
                </div>
              </li>
            ))}
          </ul>
        ) : <Empty>{L('No lessons yet. Start a new one or open an example.', 'Aucune leçon. Commencez-en une.')}</Empty>}
      </Panel>
    </>
  )
}

// ---------------------------------------------------------------------------
// The editor
// ---------------------------------------------------------------------------
const blank = (s = {}) => ({
  title: '', subject: '', syllabusCode: '', phase: '', durationMin: 45, format: 'live', styleId: 'guided-mastery', tone: 'Warm & encouraging', hook: '', context: '',
  outcomes: [], blocks: [], cards: [], conceptMap: null, worked: null, practice: [], resourceIds: [], liveClassId: null, published: false, aiDrafted: false, ...s,
})
const TONES = ['Warm & encouraging', 'Playful & high-energy', 'Rigorous & analytical', 'Calm & reflective']
const MAP_KEYS = [['core', 'Big idea'], ['inputs', 'Starts from'], ['mechanisms', 'How it works'], ['evidence', 'How we know'], ['outcomes', 'Why it matters']]
const emptyMap = () => Object.fromEntries(MAP_KEYS.map(([k]) => [k, { title: '', desc: '' }]))
const newBlock = (type) => ({ type, title: type === 'play' ? 'Challenge' : type === 'check' ? 'Quick check' : 'Teaching', minutes: type === 'teach' ? 10 : 5, content: '', check: type === 'check' || type === 'play' ? { prompt: '', options: ['', '', ''], correct: 0, feedback: '' } : null })

function Editor({ id }) {
  const { user } = useAuth()
  const { L } = useLang()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const location = useLocation()
  const isNew = id === 'new'
  const [l, setL] = useState(null)
  const [saved, setSaved] = useState(null)
  const [step, setStep] = useState(1)
  const [opts, setOpts] = useState(null)
  const [busy, setBusy] = useState('')
  const [preview, setPreview] = useState(false)
  const [mine, setMine] = useState([])
  const [copilot, setCopilot] = useState(false)
  const [offer, setOffer] = useState(isNew)
  const [autoState, setAutoState] = useState('') // '', 'saving', 'saved', 'local'
  const ownNav = useRef(null) // the id this editor moved to itself after a first save: no need to load it again
  const saving = useRef(false)
  const touched = useRef(false) // only what the teacher changes is kept: opening an example to look at it saves nothing
  const draftId = useRef(Math.random().toString(36).slice(2)) // names this unsaved lesson's browser copy

  useEffect(() => {
    portalApi.get('/studio/options').then(({ data }) => setOpts(data)).catch(() => {})
    portalApi.get('/resources', { params: { mine: 1 } }).then(({ data }) => setMine(data.resources)).catch(() => {})
  }, [])
  useEffect(() => {
    if (ownNav.current === id) return
    if (!isNew) {
      portalApi.get(`/studio/lessons/${id}`).then(({ data }) => {
        const backup = readBackup(id)
        if (backup && data.lesson.mine && new Date(backup.at) > new Date(data.lesson.updatedAt) && keyOf(backup.lesson) !== keyOf(data.lesson)) {
          setL({ ...data.lesson, ...bodyOf(backup.lesson) })
          toast.success(L('We brought back changes you had not saved yet.', 'Nous avons restauré vos modifications non enregistrées.'), { id: 'lesson-restored', duration: 6000 })
          touched.current = true
        } else setL(data.lesson)
        setSaved(keyOf(data.lesson))
      }).catch((err) => { toast.error(portalError(err)); navigate('/portal/lesson-studio') })
      return
    }
    const s = location.state || {}
    const cid = Number(params.get('class'))
    const backup = readBackup('new')
    if (cid) {
      portalApi.get(`/classes/${cid}`).then(({ data: { class: c } }) => setL(blank({ title: c.title, subject: c.subject, syllabusCode: c.syllabusCode || '', phase: c.phase, durationMin: c.durationMin, liveClassId: c.id, context: c.description || '' }))).catch(() => setL(blank()))
    } else if (!Object.keys(s).length && backup && (backup.lesson.title || backup.lesson.blocks?.length)) {
      setL(blank(bodyOf(backup.lesson)))
      if (backup.draftId) draftId.current = backup.draftId
      touched.current = true
      setOffer(false)
      toast((t) => (
        <span className="text-[14px]">{L('We brought back the lesson you were building.', 'Nous avons restauré la leçon en cours.')}{' '}
          <button type="button" className="font-semibold text-royal-text underline" onClick={() => { clearBackup('new'); setL(blank()); setOffer(true); toast.dismiss(t.id) }}>{L('Start a blank lesson instead', 'Commencer une leçon vide')}</button></span>
      ), { id: 'lesson-restored', duration: 10000 })
    } else setL(blank(s))
    setSaved(keyOf(blank()))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = Boolean(l && saved !== null && keyOf(l) !== saved)
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // Autosave. Every change is kept in this browser at once, so a closed tab, a wrong click or a laptop that switches
  // off loses nothing. A draft lesson (with a title, subject and phase) is also saved to the school a few seconds after
  // the last change; a published lesson waits for "Save" so learners never see a half-made change.
  useEffect(() => {
    if (!l || !dirty || !touched.current || !(isNew || l.mine)) return undefined
    writeBackup(isNew ? 'new' : id, l, draftId.current)
    const ready = l.title?.trim() && l.subject?.trim() && l.phase && !l.published && busy !== 'build'
    setAutoState(ready ? '' : 'local')
    if (!ready) return undefined
    const t = setTimeout(() => autosave(), 4000)
    return () => clearTimeout(t)
  }, [l, dirty]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!l) return <p className="text-ink-muted">Loading…</p>
  const set = (patch) => { touched.current = true; setL((x) => ({ ...x, ...patch })) }
  const canEdit = isNew || l.mine
  const body = (extra = {}) => bodyOf(l, extra)
  const stored = (lesson, sentKey) => {
    setSaved(sentKey ?? keyOf(lesson))
    clearBackup(isNew ? 'new' : id)
    if (isNew) markSaved(draftId.current)
    if (isNew) { ownNav.current = String(lesson.id); navigate(`/portal/lesson-studio/${lesson.id}`, { replace: true }) }
  }
  const save = async (extra = {}) => {
    if (!l.title || !l.subject || !l.phase) { setStep(1); toast.error(L('Give the lesson a title, subject and phase first (step 1).', 'Titre, matière et cycle d’abord (étape 1).')); return null }
    if (saving.current) await new Promise((r) => setTimeout(r, 1500))
    setBusy('save'); saving.current = true
    try {
      const { data } = isNew ? await portalApi.post('/studio/lessons', body(extra)) : await portalApi.patch(`/studio/lessons/${l.id}`, body(extra))
      setL(data.lesson); stored(data.lesson); setAutoState('')
      return data.lesson
    } catch (err) { toast.error(portalError(err)); return null } finally { setBusy(''); saving.current = false }
  }
  // A quiet save: the teacher keeps typing, so only the server's own fields (its id, the teacher) are taken back.
  const autosave = async () => {
    if (saving.current) return
    saving.current = true; setAutoState('saving')
    const sent = bodyOf(l)
    try {
      const { data } = isNew ? await portalApi.post('/studio/lessons', sent) : await portalApi.patch(`/studio/lessons/${l.id}`, sent)
      setL((x) => ({ ...x, id: data.lesson.id, teacher: data.lesson.teacher, teacherId: data.lesson.teacherId, mine: true, updatedAt: data.lesson.updatedAt, createdAt: data.lesson.createdAt }))
      stored(data.lesson, JSON.stringify(sent)); setAutoState('saved')
    } catch { setAutoState('local') } finally { saving.current = false }
  }
  const publish = async (on) => {
    const x = await save({ published: on })
    if (x) toast.success(on ? L('Published. Learners in this phase can open it in their Learning Studio.', 'Publiée pour les élèves du cycle.') : L('Unpublished: learners no longer see it.', 'Dépubliée.'))
  }
  const remove = async () => {
    if (!window.confirm(L(`Delete "${l.title}"? This cannot be undone.`, `Supprimer « ${l.title} » ?`))) return
    try { await portalApi.delete(`/studio/lessons/${l.id}`); clearBackup(id); setSaved(keyOf(l)); navigate('/portal/lesson-studio') } catch (err) { toast.error(portalError(err)) }
  }

  const compose = async () => {
    if (!l.title) { setStep(1); toast.error(L('Give the lesson a title first.', 'Donnez d’abord un titre.')); return }
    if (l.blocks.length && !window.confirm(L('Replace the lesson blocks, cards, concept map, worked example and practice with a new draft?', 'Remplacer le contenu par un nouveau brouillon ?'))) return
    setBusy('compose')
    try {
      const { data } = await portalApi.post('/studio/compose', { ...body(), what: 'lesson' }, { timeout: 150000 })
      const d = data.draft
      set({ blocks: d.blocks, cards: d.cards, conceptMap: d.conceptMap, worked: d.worked, practice: d.practice, aiDrafted: data.source === 'ai' })
      toast.success(data.source === 'ai' ? L('Drafted by AI. Read it through and edit before publishing.', 'Brouillon IA prêt. Relisez avant de publier.') : L('Template draft ready: fill in the parts in brackets.', 'Brouillon prêt : complétez les parties entre parenthèses.'), { duration: 6000 })
    } catch (err) { toast.error(portalError(err)) } finally { setBusy('') }
  }
  // "Let the AI build it": outcomes (unless the teacher wrote some), then the whole lesson, saved as a draft to review.
  const buildForMe = async (f) => {
    const base = { ...l, ...f }
    touched.current = true // what the teacher typed in the offer is kept even if the AI fails
    setL(base); setOffer(false); setStep(4); setBusy('build')
    try {
      let outcomes = base.outcomes
      if (!outcomes.length) outcomes = (await portalApi.post('/studio/compose', { ...bodyOf(base), what: 'outcomes' }, { timeout: 120000 })).data.outcomes
      const { data } = await portalApi.post('/studio/compose', { ...bodyOf({ ...base, outcomes }), what: 'lesson' }, { timeout: 150000 })
      const d = data.draft
      const built = { ...base, outcomes, blocks: d.blocks, cards: d.cards, conceptMap: d.conceptMap, worked: d.worked, practice: d.practice, aiDrafted: data.source === 'ai' }
      setL(built)
      const { data: s } = isNew ? await portalApi.post('/studio/lessons', bodyOf(built)) : await portalApi.patch(`/studio/lessons/${l.id}`, bodyOf(built))
      setL(s.lesson); stored(s.lesson)
      toast.success(L('Your lesson is built and saved as a draft. Read it through and change anything before publishing.', 'Leçon construite et enregistrée en brouillon. Relisez-la avant de publier.'), { duration: 8000 })
    } catch (err) { toast.error(portalError(err)); setStep(1) } finally { setBusy('') }
  }
  const suggestOutcomes = async () => {
    if (!l.title) { toast.error(L('Write a title first.', 'Écrivez d’abord un titre.')); return }
    setBusy('outcomes')
    try { const { data } = await portalApi.post('/studio/compose', { ...body(), what: 'outcomes' }, { timeout: 90000 }); set({ outcomes: [...new Set([...l.outcomes, ...data.outcomes])].slice(0, 10) }) } catch (err) { toast.error(portalError(err)) } finally { setBusy('') }
  }
  const refine = async (i, mode) => {
    setBusy(`refine-${i}`)
    try { const { data } = await portalApi.post('/studio/compose', { ...body(), what: 'refine', block: l.blocks[i], mode }, { timeout: 90000 }); set({ blocks: l.blocks.map((b, j) => (j === i ? data.block : b)) }) } catch (err) { toast.error(portalError(err)) } finally { setBusy('') }
  }

  const attached = mine.filter((r) => l.resourceIds.includes(r.id)).concat((l.resources || []).filter((r) => !mine.some((m) => m.id === r.id) && l.resourceIds.includes(r.id)))
  const planned = l.blocks.reduce((n, b) => n + (Number(b.minutes) || 0), 0)
  const steps = [[1, L('Outcomes', 'Objectifs')], [2, L('Teaching style', 'Style')], [3, L('Materials', 'Supports')], [4, L('Build the lesson', 'Construire')]]

  return (
    <div className="print:block">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/portal/lesson-studio" className="inline-flex items-center gap-1 text-[14px] font-semibold text-royal-text hover:underline"><ArrowLeft size={15} />{L('Lesson Studio', 'Studio de leçons')}</Link>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && <SaveState dirty={dirty} state={autoState} published={l.published} />}
          <button type="button" className={preview ? 'btn-gold btn-sm' : 'btn-outline btn-sm'} onClick={() => setPreview(!preview)}><Eye size={14} />{preview ? L('Back to editing', 'Modifier') : L('Learner preview', 'Aperçu élève')}</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => exportMarkdown(l, attached)}><Download size={14} />Markdown</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => { setPreview(true); setTimeout(() => window.print(), 300) }}><Printer size={14} />{L('Print', 'Imprimer')}</button>
          <button type="button" className={copilot ? 'btn-gold btn-sm' : 'btn-outline btn-sm'} onClick={() => setCopilot(!copilot)}><Bot size={14} />{L('Co-pilot', 'Copilote')}</button>
          {canEdit && <>
            <button type="button" className="btn-outline btn-sm" disabled={busy === 'save'} onClick={async () => { if (await save()) toast.success(L('Saved', 'Enregistré')) }}>{busy === 'save' && <Loader2 size={14} className="animate-spin" />}{L('Save draft', 'Enregistrer')}</button>
            <button type="button" className="btn-gold btn-sm" disabled={busy === 'save'} onClick={() => publish(!l.published)}>{l.published ? L('Unpublish', 'Dépublier') : L('Publish to learners', 'Publier')}</button>
            {!isNew && <button type="button" className="grid h-9 w-9 place-items-center rounded-full text-[#DC2626] hover:bg-[#FEE2E2]" onClick={remove} title={L('Delete lesson', 'Supprimer')}><Trash2 size={15} /></button>}
          </>}
        </div>
      </div>

      {offer && opts?.ai.enabled && !l.blocks.length && canEdit && <BuildOffer initial={l} aiName={opts.ai.name} onBuild={buildForMe} onSkip={() => setOffer(false)} />}
      {preview ? <LessonPlayer lesson={{ ...l, resources: attached, style: opts?.styles.find((s) => s.id === l.styleId)?.name, teacher: l.teacher || { name: user.name } }} preview /> : (
        <div className={`grid items-start gap-6 ${copilot ? 'xl:grid-cols-[1fr_22rem]' : ''}`}>
          <div className="min-w-0 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold-deep">{l.published ? L('Published', 'Publiée') : L('Draft', 'Brouillon')}{l.aiDrafted ? ` · ${L('AI draft', 'brouillon IA')}` : ''}</p>
                <h1 className="font-serif text-4xl font-semibold text-royal-ink">{l.title || L('New lesson', 'Nouvelle leçon')}</h1>
              </div>
            </div>
            {!isNew && l.mine && opts?.ai.enabled && <TutorLog id={l.id} />}
            <nav className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label={L('Steps', 'Étapes')}>
              {steps.map(([n, label]) => <button key={n} type="button" onClick={() => setStep(n)} className={`rounded-2xl border p-3 text-left transition ${step === n ? 'border-gold bg-gold-cream shadow-glow' : 'border-line bg-surface hover:border-gold'}`}><span className="block text-[11px] font-bold uppercase tracking-wider text-gold-deep">{L('Step', 'Étape')} {n}</span><span className="font-semibold text-royal-ink">{label}</span></button>)}
            </nav>

            {step === 1 && (
              <Panel title={L('Course, audience & outcomes', 'Cours, public et objectifs')}>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <Field label={L('Lesson title', 'Titre')} required className="md:col-span-2"><input className="input" value={l.title} onChange={(e) => set({ title: e.target.value })} maxLength={160} placeholder="Quadratic functions & completing the square" /></Field>
                  <Field label={L('Subject', 'Matière')} required><SubjectInput value={l.subject} onChange={(subject) => set({ subject })} /></Field>
                  <Field label={L('Syllabus code', 'Code')}><input className="input" value={l.syllabusCode || ''} onChange={(e) => set({ syllabusCode: e.target.value })} maxLength={10} /></Field>
                  <Field label={L('Phase', 'Cycle')} required className="md:col-span-2"><PhaseSelect value={l.phase} onChange={(phase) => set({ phase })} /></Field>
                  <Field label={L('Length (minutes)', 'Durée (minutes)')}><input type="number" className="input" min={10} max={240} step={5} value={l.durationMin} onChange={(e) => set({ durationMin: e.target.value })} /></Field>
                  <Field label={L('Format', 'Format')}><select className="input" value={l.format} onChange={(e) => set({ format: e.target.value })}>{Object.entries(opts?.formats || { live: 'Live online class' }).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                  <div className="md:col-span-2 xl:col-span-4">
                    <div className="mb-1 flex items-center justify-between gap-2"><span className="label !mb-0">{L('Learning outcomes (one per line)', 'Objectifs (un par ligne)')}</span>
                      <button type="button" className="btn-outline btn-sm" onClick={suggestOutcomes} disabled={busy === 'outcomes'}>{busy === 'outcomes' ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}{L('Suggest outcomes', 'Suggérer')}</button></div>
                    <textarea className="input min-h-[120px]" value={l.outcomes.join('\n')} onChange={(e) => set({ outcomes: e.target.value.split('\n').slice(0, 10) })} onBlur={() => set({ outcomes: l.outcomes.map((o) => o.trim()).filter(Boolean) })} placeholder={L('Explain how…\nCalculate…\nCompare…', 'Expliquer…\nCalculer…')} />
                    <p className="mt-1 text-[12px] text-ink-muted">{L('Action verbs (explain, calculate, compare, design) give stronger drafts.', 'Les verbes d’action donnent de meilleurs brouillons.')}</p>
                  </div>
                  <Field label={L('Background, prior knowledge or common mistakes', 'Contexte, prérequis ou erreurs fréquentes')} className="md:col-span-2 xl:col-span-4"><textarea className="input min-h-[80px]" value={l.context || ''} onChange={(e) => set({ context: e.target.value })} maxLength={4000} /></Field>
                </div>
                <div className="mt-4 flex justify-end"><button type="button" className="btn-gold btn-sm" onClick={() => setStep(2)}>{L('Next: teaching style', 'Suivant : style')} →</button></div>
              </Panel>
            )}

            {step === 2 && (
              <Panel title={L('Teaching style & energy', 'Style et énergie')}>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {(opts?.styles || []).map((s) => (
                    <button key={s.id} type="button" onClick={() => set({ styleId: s.id })} className={`rounded-2xl border p-4 text-left transition ${l.styleId === s.id ? 'border-gold bg-gold-cream shadow-glow' : 'border-line bg-canvas hover:border-gold'}`}>
                      <p className="font-semibold text-royal-ink">{s.name}</p>
                      <p className="mt-1 text-[13px] text-ink-muted">{s.pattern.join(' → ')}</p>
                    </button>
                  ))}
                </div>
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <Field label={L('Classroom energy', 'Énergie de la classe')}><select className="input" value={l.tone || ''} onChange={(e) => set({ tone: e.target.value })}>{TONES.map((t) => <option key={t}>{t}</option>)}</select></Field>
                  <Field label={L('Challenge hook (optional)', 'Accroche (optionnel)')}><input className="input" value={l.hook || ''} onChange={(e) => set({ hook: e.target.value })} maxLength={160} placeholder="Beat the vertex clock" /></Field>
                </div>
                <div className="mt-4 flex justify-between"><button type="button" className="btn-outline btn-sm" onClick={() => setStep(1)}>← {L('Back', 'Retour')}</button><button type="button" className="btn-gold btn-sm" onClick={() => setStep(3)}>{L('Next: materials', 'Suivant : supports')} →</button></div>
              </Panel>
            )}

            {step === 3 && <Materials l={l} set={set} mine={mine} setMine={setMine} attached={attached} next={() => setStep(4)} back={() => setStep(2)} />}

            {step === 4 && (
              <>
                <Panel title={L('Build the lesson', 'Construire la leçon')} action={<button type="button" className="btn-gold btn-sm" onClick={compose} disabled={busy === 'compose' || busy === 'build'}>{busy === 'compose' ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />}{opts?.ai.enabled ? L('Draft with AI', 'Rédiger avec l’IA') : L('Draft from template', 'Brouillon depuis un modèle')}</button>}>
                  {(busy === 'compose' || busy === 'build') && opts?.ai.enabled && <p className="mb-3 flex items-center gap-2 rounded-2xl bg-royal-soft p-3 text-[13px] text-royal-text"><Loader2 size={15} className="shrink-0 animate-spin" />{L(`${opts.ai.name} is building the whole lesson: outcomes, blocks, flash cards, concept map, worked example and practice. This usually takes 20 to 60 seconds.`, `${opts.ai.name} construit toute la leçon : 20 à 60 secondes.`)}</p>}
                  <Pacing planned={planned} total={Number(l.durationMin) || 0} blocks={l.blocks} />
                  {l.blocks.length ? (
                    <ol className="mt-4 space-y-3">
                      {l.blocks.map((b, i) => <BlockEditor key={i} b={b} i={i} n={l.blocks.length} busy={busy === `refine-${i}`}
                        onChange={(nb) => set({ blocks: l.blocks.map((x, j) => (j === i ? nb : x)) })}
                        onMove={(d) => { const a = [...l.blocks]; [a[i], a[i + d]] = [a[i + d], a[i]]; set({ blocks: a }) }}
                        onDelete={() => set({ blocks: l.blocks.filter((_, j) => j !== i) })}
                        onRefine={(mode) => refine(i, mode)} />)}
                    </ol>
                  ) : <div className="mt-4"><Empty>{L('No blocks yet. Draft the lesson above, or add blocks yourself.', 'Aucun bloc. Rédigez un brouillon ou ajoutez des blocs.')}</Empty></div>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" className="btn-outline btn-sm" onClick={() => set({ blocks: [...l.blocks, newBlock('teach')] })}><Plus size={14} />{L('Teaching block', 'Bloc d’enseignement')}</button>
                    <button type="button" className="btn-outline btn-sm" onClick={() => set({ blocks: [...l.blocks, newBlock('play')] })}><Plus size={14} />{L('Play challenge', 'Défi ludique')}</button>
                    <button type="button" className="btn-outline btn-sm" onClick={() => set({ blocks: [...l.blocks, newBlock('check')] })}><Plus size={14} />{L('Concept check', 'Vérification')}</button>
                  </div>
                </Panel>
                <CardsEditor cards={l.cards} onChange={(cards) => set({ cards })} />
                <MapEditor map={l.conceptMap} onChange={(conceptMap) => set({ conceptMap })} />
                <WorkedEditor worked={l.worked} onChange={(worked) => set({ worked })} />
                <PracticeEditor items={l.practice} onChange={(practice) => set({ practice })} />
                <div className="flex flex-wrap justify-between gap-2">
                  <button type="button" className="btn-outline btn-sm" onClick={() => setStep(3)}>← {L('Back', 'Retour')}</button>
                  <div className="flex gap-2"><button type="button" className="btn-outline btn-sm" onClick={() => setPreview(true)}><Eye size={14} />{L('Learner preview', 'Aperçu élève')}</button>{canEdit && <button type="button" className="btn-gold btn-sm" onClick={() => publish(true)}>{L('Save & publish', 'Enregistrer et publier')}</button>}</div>
                </div>
              </>
            )}
          </div>
          {copilot && <Copilot lesson={body()} ai={opts?.ai.enabled} onClose={() => setCopilot(false)} />}
        </div>
      )}
    </div>
  )
}

// What learners asked the AI tutor about this lesson; worrying messages first.
function TutorLog({ id }) {
  const { L, lang } = useLang()
  const [rows, setRows] = useState(null)
  const [open, setOpen] = useState(false)
  useEffect(() => { portalApi.get(`/studio/lessons/${id}/tutor`).then(({ data }) => setRows(data.messages)).catch(() => setRows([])) }, [id])
  if (!rows?.length) return null
  const flagged = rows.filter((m) => m.flagged).length
  return (
    <div className={`rounded-2xl border p-4 ${flagged ? 'border-[#DC2626]/50 bg-[#FEF2F2] dark:bg-[#450a0a]' : 'border-line bg-surface'}`}>
      <button type="button" className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="flex items-center gap-2 font-semibold text-royal-ink"><Bot size={16} />{L(`Learners asked the AI tutor ${rows.length} question${rows.length === 1 ? '' : 's'}`, `${rows.length} question(s) au tuteur IA`)}{flagged ? <span className="rounded-full bg-[#DC2626] px-2 py-0.5 text-[11px] font-bold text-white">{flagged} {L('need your attention', 'à voir')}</span> : null}</span>
        <span className="text-[13px] font-semibold text-royal-text">{open ? L('Hide', 'Masquer') : L('Read them', 'Lire')}</span>
      </button>
      {open && (
        <ul className="mt-3 max-h-[28rem] space-y-3 overflow-y-auto">
          {rows.map((m) => (
            <li key={m.id} className={`rounded-xl border p-3 text-[14px] ${m.flagged ? 'border-[#DC2626] bg-surface' : 'border-line bg-canvas'}`}>
              <p className="text-[12px] text-ink-muted">{m.user.name}{m.user.grade ? ` · ${m.user.grade}` : ''} · {sastDay(m.createdAt, lang)}{m.flagged ? <b className="text-[#B91C1C]"> · {L('The tutor was worried by this message: please check on this learner.', 'Message inquiétant : prenez des nouvelles de l’élève.')}</b> : ''}</p>
              <p className="mt-1 font-semibold text-royal-ink">{m.question}</p>
              <p className="mt-1 whitespace-pre-line text-ink-soft">{m.answer}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// What the teacher has made, and its copy kept in this browser until the school has it.
const keyOf = (l) => JSON.stringify(bodyOf(l))
const backupKey = (id) => `bhga-lesson-backup:${id}`
// Unsaved new lessons that have since reached the school: a late copy of one of them is never brought back.
const SAVED_DRAFTS = 'bhga-lesson-drafts-saved'
const savedDrafts = () => { try { return JSON.parse(localStorage.getItem(SAVED_DRAFTS) || '[]') } catch { return [] } }
function markSaved(draftId) {
  try { localStorage.setItem(SAVED_DRAFTS, JSON.stringify([...savedDrafts().filter((d) => d !== draftId), draftId].slice(-30))) } catch { /* nothing to keep */ }
}
function readBackup(id) {
  try {
    const b = JSON.parse(localStorage.getItem(backupKey(id)) || 'null')
    if (!b?.lesson) return null
    if (id === 'new' && savedDrafts().includes(b.draftId)) { clearBackup(id); return null }
    return b
  } catch { return null }
}
function writeBackup(id, lesson, draftId) {
  try { localStorage.setItem(backupKey(id), JSON.stringify({ at: new Date().toISOString(), draftId, lesson: bodyOf(lesson) })) } catch { /* storage full or blocked: the server save still runs */ }
}
function clearBackup(id) {
  try { localStorage.removeItem(backupKey(id)) } catch { /* nothing to clear */ }
}

function SaveState({ dirty, state, published }) {
  const { L } = useLang()
  if (state === 'saving') return <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-ink-muted"><Loader2 size={13} className="animate-spin" />{L('Saving…', 'Enregistrement…')}</span>
  if (!dirty) return state === 'saved' ? <span className="text-[13px] font-semibold text-[#15803D] dark:text-[#4ade80]">{L('All changes saved', 'Tout est enregistré')}</span> : null
  return <span className="text-[13px] font-semibold text-gold-deep" title={L('Kept safely in this browser until you save', 'Conservé dans ce navigateur jusqu’à l’enregistrement')}>{published ? L('Unsaved changes (kept on this computer) · press Save to update learners', 'Modifications gardées sur cet ordinateur · enregistrez pour les élèves') : L('Unsaved changes · kept on this computer', 'Modifications gardées sur cet ordinateur')}</span>
}

const bodyOf = (l, extra = {}) => ({
  title: l.title, subject: l.subject, syllabusCode: l.syllabusCode || '', phase: l.phase, durationMin: Number(l.durationMin), format: l.format, styleId: l.styleId, tone: l.tone || '', hook: l.hook || '',
  context: l.context || '', outcomes: l.outcomes, blocks: l.blocks, cards: l.cards, conceptMap: l.conceptMap, worked: l.worked, practice: l.practice, resourceIds: l.resourceIds,
  liveClassId: l.liveClassId, aiDrafted: l.aiDrafted, ...extra,
})

// The offer shown when a new lesson opens: give the AI the basics and it builds the whole lesson.
function BuildOffer({ initial, aiName, onBuild, onSkip }) {
  const { L } = useLang()
  const [f, setF] = useState({ title: initial.title || '', subject: initial.subject || '', phase: initial.phase || '', durationMin: initial.durationMin || 45, context: initial.context || '' })
  const first = useRef(null)
  useEffect(() => {
    first.current?.focus()
    const esc = (e) => { if (e.key === 'Escape') onSkip() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onSkip])
  const submit = (e) => {
    e.preventDefault()
    if (!f.title.trim() || !f.subject.trim() || !f.phase) { toast.error(L('Give the lesson a topic, subject and phase.', 'Indiquez le sujet, la matière et le cycle.')); return }
    onBuild({ ...f, title: f.title.trim(), subject: f.subject.trim(), durationMin: Math.min(240, Math.max(10, Number(f.durationMin) || 45)) })
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4" role="dialog" aria-modal="true" aria-labelledby="build-offer-title">
      <div className="absolute inset-0 bg-royal-night/60" onClick={onSkip} />
      <form onSubmit={submit} className="relative w-full max-w-lg rounded-3xl bg-surface p-6 shadow-pop">
        <button type="button" onClick={onSkip} className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full hover:bg-royal-soft" aria-label={L('Close', 'Fermer')}><X size={18} /></button>
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gold-cream text-gold-deep"><Wand2 size={20} /></span>
        <h2 id="build-offer-title" className="mt-3 font-serif text-2xl font-semibold text-royal-ink">{L('Let the AI build this lesson for you?', 'Laisser l’IA construire cette leçon ?')}</h2>
        <p className="mt-1 text-[14px] text-ink-soft">{L(`Tell ${aiName} what the lesson is about. It writes the outcomes, lesson blocks, flash cards, concept map, worked example and practice questions, and saves them as a draft for you to check and change.`, `Dites à ${aiName} le sujet de la leçon : il rédige tout et l’enregistre en brouillon.`)}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label={L('What is the lesson about?', 'Sujet de la leçon')} required className="sm:col-span-2"><input ref={first} className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={160} placeholder={L('e.g. Photosynthesis', 'ex. La photosynthèse')} /></Field>
          <Field label={L('Subject', 'Matière')} required><SubjectInput id="build-offer-subjects" value={f.subject} onChange={(subject) => setF({ ...f, subject })} /></Field>
          <Field label={L('Length (minutes)', 'Durée (minutes)')}><input type="number" className="input" min={10} max={240} step={5} value={f.durationMin} onChange={(e) => setF({ ...f, durationMin: e.target.value })} /></Field>
          <Field label={L('Phase', 'Cycle')} required className="sm:col-span-2"><PhaseSelect value={f.phase} onChange={(phase) => setF({ ...f, phase })} /></Field>
          <Field label={L('Anything the AI should know (optional)', 'À savoir pour l’IA (optionnel)')} className="sm:col-span-2"><textarea className="input min-h-[70px]" value={f.context} onChange={(e) => setF({ ...f, context: e.target.value })} maxLength={4000} placeholder={L('What learners already know, common mistakes, a focus for this class…', 'Prérequis, erreurs fréquentes…')} /></Field>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-outline btn-sm" onClick={onSkip}>{L('I’ll build it myself', 'Je la construis moi-même')}</button>
          <button type="submit" className="btn-gold btn-sm"><Wand2 size={15} />{L('Build it for me', 'Construire pour moi')}</button>
        </div>
      </form>
    </div>
  )
}

function Pacing({ planned, total, blocks }) {
  const { L } = useLang()
  const over = planned > total
  const colors = { teach: 'bg-royal', play: 'bg-gold', check: 'bg-[#16A34A]', mentor: 'bg-[#7C3AED]' }
  return (
    <div>
      <p className={`mb-1.5 flex justify-between text-[13px] font-semibold ${over ? 'text-[#B91C1C]' : 'text-royal-ink'}`}><span>{L('Pacing', 'Rythme')}</span><span>{planned} / {total} min{over ? ` · ${L('too long', 'trop long')}` : planned < total ? ` · ${total - planned} ${L('min spare', 'min libres')}` : ''}</span></p>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-line">
        {blocks.map((b, i) => <div key={i} className={`${colors[b.type] || 'bg-royal'} border-r border-surface`} style={{ width: `${Math.min(100, ((Number(b.minutes) || 0) / Math.max(total, planned, 1)) * 100)}%` }} title={`${b.title} · ${b.minutes} min`} />)}
      </div>
    </div>
  )
}

function ChoiceEditor({ c, onChange, explainLabel }) {
  const { L } = useLang()
  const setOpt = (k, v) => onChange({ ...c, options: c.options.map((o, j) => (j === k ? v : o)) })
  return (
    <div className="space-y-2 rounded-xl border border-line bg-surface p-3">
      <input className="input" value={c.prompt} onChange={(e) => onChange({ ...c, prompt: e.target.value })} placeholder={L('Question', 'Question')} maxLength={600} />
      <div className="grid gap-2 sm:grid-cols-2">
        {c.options.map((o, k) => (
          <label key={k} className={`flex items-center gap-2 rounded-xl border p-2 ${c.correct === k ? 'border-[#16A34A] bg-[#F0FDF4] dark:bg-[#052e16]' : 'border-line'}`}>
            <input type="radio" className="h-4 w-4 accent-[#16A34A]" checked={c.correct === k} onChange={() => onChange({ ...c, correct: k })} title={L('Right answer', 'Bonne réponse')} />
            <input className="w-full bg-transparent text-[14px] outline-none" value={o} onChange={(e) => setOpt(k, e.target.value)} placeholder={`${L('Answer', 'Réponse')} ${String.fromCharCode(65 + k)}`} maxLength={300} />
            {c.options.length > 2 && <button type="button" onClick={() => onChange({ ...c, options: c.options.filter((_, j) => j !== k), correct: c.correct === k ? 0 : c.correct > k ? c.correct - 1 : c.correct })} aria-label={L('Remove answer', 'Retirer')}><X size={14} /></button>}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {c.options.length < 6 && <button type="button" className="text-[13px] font-semibold text-royal-text hover:underline" onClick={() => onChange({ ...c, options: [...c.options, ''] })}>+ {L('answer', 'réponse')}</button>}
        <input className="input !min-h-0 flex-1 !py-2" value={c.feedback ?? c.explain ?? ''} onChange={(e) => onChange({ ...c, feedback: e.target.value, explain: e.target.value })} placeholder={explainLabel || L('Explanation shown after answering', 'Explication affichée ensuite')} maxLength={600} />
      </div>
    </div>
  )
}

function BlockEditor({ b, i, n, busy, onChange, onMove, onDelete, onRefine }) {
  const { L } = useLang()
  return (
    <li className="space-y-3 rounded-2xl border border-line bg-canvas p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-ink-muted">{i + 1}.</span>
        <BlockBadge type={b.type} />
        <select className="input !min-h-0 !w-auto !py-1.5 text-[13px]" value={b.type} onChange={(e) => onChange({ ...b, type: e.target.value })} aria-label={L('Block type', 'Type')}><option value="teach">{L('Teaching', 'Enseignement')}</option><option value="play">{L('Play challenge', 'Défi')}</option><option value="check">{L('Concept check', 'Vérification')}</option><option value="mentor">{L('Coaching', 'Accompagnement')}</option></select>
        <label className="flex items-center gap-1 text-[13px] text-ink-muted"><input type="number" className="input !min-h-0 !w-20 !py-1.5" min={1} max={240} value={b.minutes} onChange={(e) => onChange({ ...b, minutes: e.target.value })} />min</label>
        <span className="ml-auto flex gap-1">
          <button type="button" className="grid h-8 w-8 place-items-center rounded-full hover:bg-royal-soft disabled:opacity-30" disabled={i === 0} onClick={() => onMove(-1)} aria-label={L('Move up', 'Monter')}><ArrowUp size={15} /></button>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-full hover:bg-royal-soft disabled:opacity-30" disabled={i === n - 1} onClick={() => onMove(1)} aria-label={L('Move down', 'Descendre')}><ArrowDown size={15} /></button>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-full text-[#DC2626] hover:bg-[#FEE2E2]" onClick={onDelete} aria-label={L('Delete block', 'Supprimer')}><Trash2 size={15} /></button>
        </span>
      </div>
      <input className="input font-semibold" value={b.title} onChange={(e) => onChange({ ...b, title: e.target.value })} maxLength={160} />
      <textarea className="input min-h-[90px]" value={b.content} onChange={(e) => onChange({ ...b, content: e.target.value })} maxLength={4000} placeholder={L('What you say and what learners do…', 'Ce que vous dites et ce que font les élèves…')} />
      {b.check ? (
        <div>
          <div className="mb-1 flex items-center justify-between"><span className="text-[12px] font-bold uppercase tracking-wider text-ink-muted">{L('Question for learners', 'Question pour les élèves')}</span><button type="button" className="text-[13px] font-semibold text-[#B91C1C] hover:underline" onClick={() => onChange({ ...b, check: null })}>{L('Remove question', 'Retirer la question')}</button></div>
          <ChoiceEditor c={b.check} onChange={(check) => onChange({ ...b, check })} />
        </div>
      ) : <button type="button" className="text-[13px] font-semibold text-royal-text hover:underline" onClick={() => onChange({ ...b, check: { prompt: '', options: ['', '', ''], correct: 0, feedback: '' } })}>+ {L('Add a question for learners', 'Ajouter une question')}</button>}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {busy && <Loader2 size={15} className="animate-spin text-gold-deep" />}
        {[['play', L('More playful', 'Plus ludique')], ['challenge', L('+ 5-min challenge', '+ défi 5 min')], ['simplify', L('Simplify', 'Simplifier')], ['mentor', L('Coaching cue', 'Question de coaching')]].map(([m, label]) => <button key={m} type="button" disabled={busy} className="rounded-full border border-line bg-surface px-3 py-1 text-[12.5px] font-semibold text-ink-soft hover:border-gold" onClick={() => onRefine(m)}><Wand2 size={12} className="mr-1 inline" />{label}</button>)}
      </div>
    </li>
  )
}

function CardsEditor({ cards, onChange }) {
  const { L } = useLang()
  return (
    <Panel title={L('Flash cards', 'Cartes mémoire')} action={<button type="button" className="btn-outline btn-sm" onClick={() => onChange([...cards, { front: '', back: '' }])}><Plus size={14} />{L('Card', 'Carte')}</button>}>
      {cards.length ? <div className="space-y-2">{cards.map((c, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
          <input className="input" value={c.front} onChange={(e) => onChange(cards.map((x, j) => (j === i ? { ...x, front: e.target.value } : x)))} placeholder={L('Front: term or question', 'Recto : terme ou question')} maxLength={200} />
          <input className="input" value={c.back} onChange={(e) => onChange(cards.map((x, j) => (j === i ? { ...x, back: e.target.value } : x)))} placeholder={L('Back: meaning or answer', 'Verso : définition ou réponse')} maxLength={800} />
          <button type="button" className="grid h-12 w-12 place-items-center rounded-full hover:bg-royal-soft" onClick={() => onChange(cards.filter((_, j) => j !== i))} aria-label={L('Remove card', 'Retirer')}><X size={16} /></button>
        </div>
      ))}</div> : <Empty>{L('No flash cards. Add key terms learners should remember.', 'Aucune carte.')}</Empty>}
    </Panel>
  )
}

function MapEditor({ map, onChange }) {
  const { L } = useLang()
  if (!map) return <Panel title={L('Concept map', 'Carte conceptuelle')} action={<button type="button" className="btn-outline btn-sm" onClick={() => onChange(emptyMap())}><Plus size={14} />{L('Add concept map', 'Ajouter')}</button>}><Empty>{L('Optional: show how the big idea connects to what it builds on, how it works, the evidence and why it matters.', 'Optionnel.')}</Empty></Panel>
  return (
    <Panel title={L('Concept map', 'Carte conceptuelle')} action={<button type="button" className="text-[13px] font-semibold text-[#B91C1C] hover:underline" onClick={() => onChange(null)}>{L('Remove', 'Retirer')}</button>}>
      <div className="grid gap-3 md:grid-cols-2">
        {MAP_KEYS.map(([k, label]) => (
          <div key={k} className={`rounded-2xl border border-line bg-canvas p-3 ${k === 'core' ? 'md:col-span-2' : ''}`}>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-gold-deep">{label}</p>
            <input className="input" value={map[k]?.title || ''} onChange={(e) => onChange({ ...map, [k]: { ...map[k], title: e.target.value } })} placeholder={L('Short title', 'Titre court')} maxLength={80} />
            <textarea className="input mt-2 min-h-[60px]" value={map[k]?.desc || ''} onChange={(e) => onChange({ ...map, [k]: { ...map[k], desc: e.target.value } })} maxLength={600} />
          </div>
        ))}
      </div>
    </Panel>
  )
}

function WorkedEditor({ worked, onChange }) {
  const { L } = useLang()
  if (!worked) return <Panel title={L('Worked example', 'Exemple résolu')} action={<button type="button" className="btn-outline btn-sm" onClick={() => onChange({ problem: '', steps: [{ title: '', detail: '' }], hint: '' })}><Plus size={14} />{L('Add worked example', 'Ajouter')}</button>}><Empty>{L('Optional: one problem solved step by step, with a hint.', 'Optionnel.')}</Empty></Panel>
  const steps = worked.steps || []
  return (
    <Panel title={L('Worked example', 'Exemple résolu')} action={<button type="button" className="text-[13px] font-semibold text-[#B91C1C] hover:underline" onClick={() => onChange(null)}>{L('Remove', 'Retirer')}</button>}>
      <textarea className="input min-h-[60px]" value={worked.problem || ''} onChange={(e) => onChange({ ...worked, problem: e.target.value })} placeholder={L('The problem', 'Le problème')} maxLength={800} />
      <ol className="mt-3 space-y-2">{steps.map((s, i) => (
        <li key={i} className="grid gap-2 sm:grid-cols-[auto_1fr_2fr_auto] sm:items-center">
          <span className="font-semibold text-ink-muted">{i + 1}.</span>
          <input className="input" value={s.title} onChange={(e) => onChange({ ...worked, steps: steps.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} placeholder={L('Step', 'Étape')} maxLength={120} />
          <input className="input" value={s.detail} onChange={(e) => onChange({ ...worked, steps: steps.map((x, j) => (j === i ? { ...x, detail: e.target.value } : x)) })} placeholder={L('Working', 'Calcul')} maxLength={800} />
          <button type="button" className="grid h-12 w-12 place-items-center rounded-full hover:bg-royal-soft" onClick={() => onChange({ ...worked, steps: steps.filter((_, j) => j !== i) })} aria-label={L('Remove step', 'Retirer')}><X size={16} /></button>
        </li>
      ))}</ol>
      <button type="button" className="mt-2 text-[13px] font-semibold text-royal-text hover:underline" onClick={() => onChange({ ...worked, steps: [...steps, { title: '', detail: '' }] })}>+ {L('step', 'étape')}</button>
      <input className="input mt-3" value={worked.hint || ''} onChange={(e) => onChange({ ...worked, hint: e.target.value })} placeholder={L('Hint (optional)', 'Indice (optionnel)')} maxLength={600} />
    </Panel>
  )
}

function PracticeEditor({ items, onChange }) {
  const { L } = useLang()
  return (
    <Panel title={L('Practice questions', 'Exercices')} action={<button type="button" className="btn-outline btn-sm" onClick={() => onChange([...items, { prompt: '', options: ['', '', ''], correct: 0, explain: '' }])}><Plus size={14} />{L('Question', 'Question')}</button>}>
      {items.length ? <ol className="space-y-3">{items.map((p, i) => (
        <li key={i} className="flex gap-2"><span className="pt-3 font-semibold text-ink-muted">{i + 1}.</span><div className="flex-1"><ChoiceEditor c={{ ...p, feedback: p.explain }} onChange={(c) => onChange(items.map((x, j) => (j === i ? { prompt: c.prompt, options: c.options, correct: c.correct, explain: c.feedback ?? c.explain } : x)))} /></div>
          <button type="button" className="grid h-10 w-10 place-items-center rounded-full text-[#DC2626] hover:bg-[#FEE2E2]" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={L('Remove question', 'Retirer')}><Trash2 size={15} /></button></li>
      ))}</ol> : <Empty>{L('No practice questions. Learners answer these on their own, with explanations.', 'Aucun exercice.')}</Empty>}
    </Panel>
  )
}

// Step 3: attach your recordings, study packs and past papers, upload a PDF, or record a voice note or video here.
function Materials({ l, set, mine, setMine, attached, next, back }) {
  const { L } = useLang()
  const [file, setFile] = useState(null)
  const toggle = (rid) => set({ resourceIds: l.resourceIds.includes(rid) ? l.resourceIds.filter((x) => x !== rid) : [...l.resourceIds, rid] })
  const ready = l.subject && l.phase
  const createResource = async (data) => {
    const { data: res } = await portalApi.post('/resources', { subject: l.subject, syllabusCode: l.syllabusCode, phase: l.phase, ...data })
    setMine((m) => [res.resource, ...m])
    set({ resourceIds: [...l.resourceIds, res.resource.id] })
    return res.resource
  }
  useEffect(() => {
    if (!file) return
    createResource({ kind: 'STUDY_PACK', title: `${l.title || 'Lesson'}: ${file.originalName}`.slice(0, 160), file })
      .then(() => toast.success(L('Uploaded and attached. It is also in your study packs.', 'Ajouté et joint.')))
      .catch((err) => toast.error(portalError(err))).finally(() => setFile(null))
  }, [file]) // eslint-disable-line react-hooks/exhaustive-deps
  const kindLabel = { RECORDING: L('Recording', 'Enregistrement'), STUDY_PACK: L('Study pack', "Pack d'étude"), PAST_PAPER: L('Past paper', 'Annale') }
  return (
    <Panel title={L('Materials & recordings', 'Supports et enregistrements')}>
      {!ready && <p className="mb-4 rounded-2xl bg-gold-cream p-3 text-[14px] text-ink-soft">{L('Choose the subject and phase in step 1 before adding new files.', 'Choisissez la matière et le cycle à l’étape 1.')}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={ready ? '' : 'pointer-events-none opacity-50'}>
          <p className="label">{L('Upload a worksheet, slides (PDF) or pictures', 'Téléverser une fiche ou des diapositives (PDF)')}</p>
          <FilePick folder="resources" value={null} onChange={setFile} />
          <Recorder lessonTitle={l.title} onAttach={(f, kind) => createResource({ kind: 'RECORDING', title: `${l.title || 'Lesson'}: ${kind === 'audio' ? 'voice note' : 'video'} ${new Date().toLocaleDateString('en-ZA')}`.slice(0, 160), file: f })} />
        </div>
        <div>
          <p className="label">{L('Attach from your resources', 'Joindre depuis vos ressources')} ({attached.length})</p>
          {mine.length ? (
            <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {mine.map((r) => (
                <li key={r.id}><label className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 ${l.resourceIds.includes(r.id) ? 'border-gold bg-gold-cream' : 'border-line bg-canvas'}`}>
                  <input type="checkbox" className="h-4 w-4 accent-[#D4A853]" checked={l.resourceIds.includes(r.id)} onChange={() => toggle(r.id)} />
                  <span className="min-w-0"><span className="block text-[11px] font-bold uppercase tracking-wider text-gold-deep">{kindLabel[r.kind]} · {r.subject}</span><span className="block truncate text-[14px] font-semibold text-royal-ink">{r.title}</span></span>
                </label></li>
              ))}
            </ul>
          ) : <Empty>{L('You have not added any resources yet.', 'Aucune ressource.')}</Empty>}
          <Link to="/portal/recordings" className="mt-2 inline-block text-[13px] font-semibold text-royal-text hover:underline">{L('Manage resources →', 'Gérer les ressources →')}</Link>
        </div>
      </div>
      <div className="mt-4 flex justify-between"><button type="button" className="btn-outline btn-sm" onClick={back}>← {L('Back', 'Retour')}</button><button type="button" className="btn-gold btn-sm" onClick={next}>{L('Next: build the lesson', 'Suivant : construire')} →</button></div>
    </Panel>
  )
}

// Records a voice note or a short video in the browser, then uploads it (or saves it to this computer).
function Recorder({ onAttach, lessonTitle }) {
  const { L } = useLang()
  const [kind, setKind] = useState(null)
  const [secs, setSecs] = useState(0)
  const [blob, setBlob] = useState(null)
  const [up, setUp] = useState(null)
  const rec = useRef(null)
  const live = useRef(null)
  const stream = useRef(null)
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])
  useEffect(() => () => { stream.current?.getTracks().forEach((t) => t.stop()); if (url) URL.revokeObjectURL(url) }, [url])
  useEffect(() => { if (!kind) return undefined; const t = setInterval(() => setSecs((s) => s + 1), 1000); return () => clearInterval(t) }, [kind])
  const start = async (k) => {
    try {
      const s = await navigator.mediaDevices.getUserMedia(k === 'video' ? { video: { width: 1280, height: 720 }, audio: true } : { audio: true })
      stream.current = s
      if (k === 'video' && live.current) { live.current.srcObject = s; live.current.play().catch(() => {}) }
      const chunks = []
      const r = new MediaRecorder(s)
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      r.onstop = () => { setBlob(new Blob(chunks, { type: r.mimeType || (k === 'video' ? 'video/webm' : 'audio/webm') })); s.getTracks().forEach((t) => t.stop()) }
      r.start(1000)
      rec.current = r
      setBlob(null); setSecs(0); setKind(k)
    } catch { toast.error(L('The browser blocked the camera or microphone. Allow it in the address bar.', 'Le navigateur bloque la caméra ou le micro.')) }
  }
  const stop = () => { rec.current?.stop(); setKind(null) }
  const attach = async () => {
    const type = blob.type.split(';')[0] || 'video/webm'
    const name = `${(lessonTitle || 'lesson').replace(/[^\w -]+/g, '').slice(0, 60)}.${type.includes('mp4') ? 'mp4' : 'webm'}`
    try {
      setUp(0)
      const { data } = await portalApi.post('/uploads/recording', { fileName: name, mimeType: type, sizeBytes: blob.size })
      await axios.put(data.uploadUrl, blob, { headers: { 'Content-Type': data.file.mimeType }, timeout: 0, onUploadProgress: (e) => e.total && setUp(Math.round((e.loaded * 100) / e.total)) })
      await onAttach(data.file, type.startsWith('audio') ? 'audio' : 'video')
      toast.success(L('Recording attached. It is also in your recordings library.', 'Enregistrement joint.'))
      setBlob(null)
    } catch (err) {
      toast.error(err?.response?.data?.error || L('The upload could not reach storage. Save it to this computer instead, and add it later.', 'Le téléversement a échoué. Enregistrez-le sur l’ordinateur.'))
    } finally { setUp(null) }
  }
  const mm = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`
  return (
    <div className="mt-4 rounded-2xl border border-line bg-canvas p-4">
      <p className="label">{L('Record here', 'Enregistrer ici')}</p>
      <video ref={live} muted playsInline className={`mb-3 aspect-video w-full rounded-xl bg-black ${kind === 'video' ? '' : 'hidden'}`} />
      {kind ? (
        <div className="flex items-center gap-3"><span className="flex items-center gap-1.5 rounded-full bg-[#DC2626] px-3 py-1 text-[12px] font-bold text-white"><span className="h-2 w-2 animate-pulse rounded-full bg-white" />REC {mm}</span><button type="button" className="btn-gold btn-sm" onClick={stop}><Square size={14} />{L('Stop', 'Arrêter')}</button></div>
      ) : blob ? (
        <div className="space-y-3">
          {blob.type.startsWith('audio') ? <audio src={url} controls className="w-full" /> : <video src={url} controls playsInline className="aspect-video w-full rounded-xl bg-black" />}
          <p className="text-[13px] text-ink-muted">{mm} · {fileSize(blob.size)}</p>
          {up !== null ? <div className="flex items-center gap-3"><Loader2 size={15} className="animate-spin" /><div className="h-2 flex-1 overflow-hidden rounded-full bg-line"><div className="h-full bg-gold" style={{ width: `${up}%` }} /></div><span className="text-[13px] font-semibold">{up}%</span></div> : (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-gold btn-sm" onClick={attach}><Send size={14} />{L('Upload & attach', 'Téléverser et joindre')}</button>
              <a className="btn-outline btn-sm" href={url} download={`${lessonTitle || 'lesson'}.webm`}><Download size={14} />{L('Save to computer', 'Enregistrer')}</a>
              <button type="button" className="btn-outline btn-sm" onClick={() => setBlob(null)}>{L('Discard', 'Supprimer')}</button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-outline btn-sm" onClick={() => start('audio')}><Mic size={14} />{L('Voice note', 'Note vocale')}</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => start('video')}><Video size={14} />{L('Video', 'Vidéo')}</button>
        </div>
      )}
    </div>
  )
}

function Copilot({ lesson, ai, onClose }) {
  const { L } = useLang()
  const [msgs, setMsgs] = useState([{ from: 'ai', text: L('Ask me about pacing, making the lesson more playful, questions to ask, or supporting learners who find it hard.', 'Posez-moi vos questions sur le rythme, le jeu, les questions à poser…') }])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [msgs])
  const ask = async (text) => {
    const question = (text || q).trim()
    if (!question) return
    setMsgs((m) => [...m, { from: 'me', text: question }]); setQ(''); setBusy(true)
    try { const { data } = await portalApi.post('/studio/copilot', { question, lesson }, { timeout: 90000 }); setMsgs((m) => [...m, { from: 'ai', text: data.answer }]) } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  return (
    <aside className="sticky top-24 flex max-h-[80vh] flex-col rounded-3xl border border-line bg-surface p-4 shadow-soft print:hidden">
      <div className="mb-3 flex items-center justify-between"><p className="flex items-center gap-2 font-serif text-xl font-semibold text-royal-ink"><Bot size={18} className="text-gold-deep" />{L('Co-pilot', 'Copilote')}</p><button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full hover:bg-royal-soft" aria-label={L('Close', 'Fermer')}><X size={16} /></button></div>
      {!ai && <p className="mb-2 rounded-xl bg-gold-cream p-2 text-[12px] text-ink-soft">{L('AI is off: answers are general teaching tips.', 'IA désactivée : conseils généraux.')}</p>}
      <div className="flex-1 space-y-2 overflow-y-auto">
        {msgs.map((m, i) => <p key={i} className={`whitespace-pre-line rounded-2xl p-3 text-[14px] ${m.from === 'me' ? 'ml-6 bg-royal text-white' : 'mr-6 bg-canvas text-ink-soft'}`}>{m.text}</p>)}
        {busy && <p className="mr-6 flex items-center gap-2 rounded-2xl bg-canvas p-3 text-[14px] text-ink-muted"><Loader2 size={14} className="animate-spin" />{L('Thinking…', 'Réflexion…')}</p>}
        <div ref={end} />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {[L('Make it more playful', 'Rendre plus ludique'), L('Check my pacing', 'Vérifier le rythme'), L('Questions to deepen thinking', 'Questions pour approfondir')].map((t) => <button key={t} type="button" className="rounded-full border border-line px-2.5 py-1 text-[12px] font-semibold text-ink-soft hover:border-gold" onClick={() => ask(t)} disabled={busy}>{t}</button>)}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask() }} className="mt-2 flex gap-2"><input className="input !min-h-0 flex-1 !py-2" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('Ask…', 'Demander…')} maxLength={1000} /><button className="btn-gold btn-sm" disabled={busy}><Send size={14} /></button></form>
    </aside>
  )
}

function exportMarkdown(l, resources) {
  const lines = [`# ${l.title}`, '', `${l.subject}${l.syllabusCode ? ` ${l.syllabusCode}` : ''} · ${phaseLabel(l.phase)} · ${l.durationMin} minutes`, '']
  if (l.outcomes.length) lines.push('## Learning outcomes', ...l.outcomes.map((o) => `- ${o}`), '')
  if (l.context) lines.push('## Background', l.context, '')
  if (l.blocks.length) {
    lines.push('## Lesson plan')
    l.blocks.forEach((b, i) => {
      lines.push('', `### ${i + 1}. ${b.title} (${b.minutes} min, ${b.type})`, b.content || '')
      if (b.check) lines.push('', `**Question:** ${b.check.prompt}`, ...b.check.options.map((o, k) => `- ${String.fromCharCode(65 + k)}. ${o}${k === b.check.correct ? ' ✓' : ''}`), b.check.feedback ? `\n_${b.check.feedback}_` : '')
    })
    lines.push('')
  }
  if (l.cards.length) lines.push('## Flash cards', ...l.cards.map((c) => `- **${c.front}**: ${c.back}`), '')
  if (l.conceptMap) lines.push('## Concept map', ...MAP_KEYS.filter(([k]) => l.conceptMap[k]?.title).map(([k, label]) => `- **${label}: ${l.conceptMap[k].title}**. ${l.conceptMap[k].desc}`), '')
  if (l.worked) lines.push('## Worked example', l.worked.problem || '', ...(l.worked.steps || []).map((s, i) => `${i + 1}. **${s.title}** ${s.detail}`), l.worked.hint ? `\nHint: ${l.worked.hint}` : '', '')
  if (l.practice.length) {
    lines.push('## Practice')
    l.practice.forEach((p, i) => lines.push('', `${i + 1}. ${p.prompt}`, ...p.options.map((o, k) => `   - ${String.fromCharCode(65 + k)}. ${o}${k === p.correct ? ' ✓' : ''}`), p.explain ? `   _${p.explain}_` : ''))
    lines.push('')
  }
  if (resources.length) lines.push('## Materials', ...resources.map((r) => `- ${r.title}${r.url ? ` (${r.url})` : ''}`), '')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }))
  a.download = `${(l.title || 'lesson').replace(/[^\w -]+/g, '').trim() || 'lesson'}.md`
  a.click()
  URL.revokeObjectURL(a.href)
}
