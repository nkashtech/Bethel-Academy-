import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Download, ExternalLink, FileText, Loader2, Pencil, PlayCircle, Plus, Trash2, Upload, X } from 'lucide-react'
import { Field } from '../../components/ui'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, useLang } from '../../portal/lang'
import { sastDay } from '../../portal/time'
import { Empty, Panel, phaseLabel } from '../../portal/ui'
import { FilePick, PhaseSelect, SubjectInput, TabLinks, fileSize, fromClass, openFile } from '../../portal/kit'

const PAGES = {
  RECORDING: { en: 'Recordings library', fr: "Bibliothèque d'enregistrements", one: ['recording', 'enregistrement'] },
  STUDY_PACK: { en: 'Study packs & notes', fr: "Packs d'étude et notes", one: ['study pack', "pack d'étude"] },
  PAST_PAPER: { en: 'Past paper vault', fr: 'Annales', one: ['past paper', 'annale'] },
}

// YouTube links play inside the page; other links open in a new tab.
function youtubeId(url) {
  const m = String(url || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/|live\/|shorts\/)|youtu\.be\/)([\w-]{11})/)
  return m ? m[1] : null
}
const seconds = (at) => at.split(':').map(Number).reduce((s, n) => s * 60 + n, 0)

export default function Library({ kind }) {
  const { user } = useAuth()
  const { L } = useLang()
  const [params, setParams] = useSearchParams()
  const staff = user.role === 'TEACHER' || user.role === 'ADMIN'
  const [list, setList] = useState(null)
  const [q, setQ] = useState('')
  const [subject, setSubject] = useState('')
  const [phase, setPhase] = useState('')
  const [session, setSession] = useState('')
  const [paper, setPaper] = useState('')
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState(null) // null, 'new' or the resource being edited
  const [fromClassRow, setFromClassRow] = useState(null)
  const page = PAGES[kind]
  const classId = Number(params.get('class')) || null

  const load = () => portalApi.get('/resources', { params: { kind, ...(phase ? { phase } : {}) } }).then(({ data }) => setList(data.resources)).catch((err) => { toast.error(portalError(err)); setList([]) })
  useEffect(() => { setList(null); setSelected(null); setForm(null); setSubject(''); setSession(''); setPaper(''); load() }, [kind, phase]) // eslint-disable-line react-hooks/exhaustive-deps

  // Arriving from a class (the timetable or the lesson planner): show its recording, or let the teacher add it.
  useEffect(() => {
    if (!classId || !list) return
    const r = list.find((x) => x.liveClassId === classId)
    if (r) setSelected(r)
    else if (staff) portalApi.get(`/classes/${classId}`).then(({ data }) => { setFromClassRow(data.class); setForm('new') }).catch(() => {})
    else toast(L('The teacher has not added this class’s recording yet.', 'L’enseignant n’a pas encore ajouté cet enregistrement.'))
  }, [classId, list]) // eslint-disable-line react-hooks/exhaustive-deps

  // ?r=<id>: open that one (from a Lesson Studio lesson's materials).
  const pickId = Number(params.get('r')) || null
  useEffect(() => {
    if (!list?.length || selected || classId) return
    const wanted = pickId && list.find((x) => x.id === pickId)
    if (wanted || kind !== 'STUDY_PACK') setSelected(wanted || list[0])
  }, [list]) // eslint-disable-line react-hooks/exhaustive-deps

  const subjects = useMemo(() => [...new Set((list || []).map((r) => r.subject))].sort(), [list])
  const sessions = useMemo(() => [...new Set((list || []).map((r) => r.session).filter(Boolean))], [list])
  const papers = useMemo(() => [...new Set((list || []).map((r) => r.paper).filter(Boolean))].sort(), [list])
  const shown = (list || []).filter((r) => (!subject || r.subject === subject) && (!session || r.session === session) && (!paper || r.paper === paper)
    && (!q || `${r.title} ${r.subject} ${r.syllabusCode || ''} ${r.description || ''} ${(r.chapters || []).map((c) => c.title).join(' ')} ${r.teacher?.name || ''}`.toLowerCase().includes(q.toLowerCase())))

  const remove = async (r) => {
    if (!window.confirm(L(`Delete "${r.title}"? Learners will no longer see it.`, `Supprimer « ${r.title} » ?`))) return
    try { await portalApi.delete(`/resources/${r.id}`); toast.success(L('Deleted', 'Supprimé')); if (selected?.id === r.id) setSelected(null); load() } catch (err) { toast.error(portalError(err)) }
  }
  const saved = (r) => { setForm(null); setFromClassRow(null); if (classId) setParams({}); setSelected(r); load() }

  const tabs = [
    { to: '/portal/recordings', label: L('Recordings', 'Enregistrements') },
    { to: '/portal/study-packs', label: L('Study packs', "Packs d'étude") },
    { to: '/portal/past-papers', label: L('Past papers', 'Annales') },
  ]

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <Bi en={page.en} fr={page.fr} className="font-serif text-4xl font-semibold text-royal-ink" />
        {staff && !form && <button className="btn-gold btn-sm" onClick={() => setForm('new')}><Plus size={15} />{L(`Add a ${page.one[0]}`, `Ajouter un ${page.one[1]}`)}</button>}
      </div>
      <TabLinks tabs={tabs} />

      {form && <ResourceForm kind={kind} editing={form === 'new' ? null : form} prefill={fromClass(fromClassRow)} onDone={saved} onCancel={() => { setForm(null); setFromClassRow(null); if (classId) setParams({}) }} />}

      {selected && kind === 'RECORDING' && <Player r={selected} />}
      {selected && kind === 'PAST_PAPER' && <PaperInspector r={selected} />}

      <div className="mb-5 mt-6 grid gap-3 rounded-3xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="lg:col-span-2"><span className="label">{L('Search', 'Rechercher')}</span><input type="search" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={kind === 'RECORDING' ? L('Topic, chapter or teacher…', 'Thème, chapitre ou enseignant…') : L('Topic or keyword…', 'Thème ou mot-clé…')} /></label>
        <label><span className="label">{L('Subject', 'Matière')}</span><select className="input" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">{L('All subjects', 'Toutes')}</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select></label>
        {kind === 'PAST_PAPER' ? (
          <label><span className="label">{L('Exam session', 'Session')}</span><select className="input" value={session} onChange={(e) => setSession(e.target.value)}><option value="">{L('All sessions', 'Toutes')}</option>{sessions.map((s) => <option key={s}>{s}</option>)}</select></label>
        ) : staff ? (
          <label><span className="label">{L('Phase', 'Cycle')}</span><PhaseSelect value={phase} onChange={setPhase} required={false} allLabel={L('All phases', 'Tous les cycles')} /></label>
        ) : <div />}
        {kind === 'PAST_PAPER' && papers.length > 0 && (
          <label><span className="label">{L('Paper / variant', 'Épreuve')}</span><select className="input" value={paper} onChange={(e) => setPaper(e.target.value)}><option value="">{L('All papers', 'Toutes')}</option>{papers.map((s) => <option key={s}>{s}</option>)}</select></label>
        )}
      </div>

      {list === null ? <p className="text-ink-muted">Loading…</p> : shown.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => (
            <article key={r.id} className={`flex flex-col justify-between gap-4 rounded-3xl border bg-surface p-5 shadow-soft ${selected?.id === r.id ? 'border-gold shadow-glow' : 'border-line'}`}>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="rounded-full bg-gold-soft px-3 py-0.5 font-bold text-gold-deep">{r.subject}{r.syllabusCode ? ` ${r.syllabusCode}` : ''}</span>
                  <span className="font-medium text-ink-muted">{kind === 'PAST_PAPER' ? r.session : kind === 'RECORDING' ? `${(r.chapters || []).length} ${L('chapters', 'chapitres')}` : fileSize(r.sizeBytes)}</span>
                </div>
                <h3 className="mt-3 font-serif text-2xl font-semibold leading-snug text-royal-ink">{r.title}</h3>
                {kind === 'PAST_PAPER' && r.paper && <p className="text-[13px] font-semibold text-royal-text">{r.paper}</p>}
                {r.description && <p className="mt-1.5 line-clamp-3 text-[14px] text-ink-soft">{r.description}</p>}
                <p className="mt-3 text-[12px] text-ink-muted">{r.teacher?.name} · {staff ? `${phaseLabel(r.phase)} · ` : ''}{sastDay(r.liveClass?.startsAt || r.createdAt)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                {kind === 'RECORDING' && <button className="btn-gold btn-sm" onClick={() => { setSelected(r); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><PlayCircle size={15} />{L('Watch / listen', 'Regarder / écouter')}</button>}
                {kind === 'PAST_PAPER' && <button className="btn-gold btn-sm" onClick={() => { setSelected(r); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>{L('Paper & mark scheme', 'Sujet et corrigé')}</button>}
                {kind === 'STUDY_PACK' && <OpenButtons r={r} />}
                {kind === 'RECORDING' && <Link to="/portal/study-packs" className="text-[13px] font-semibold text-gold-deep hover:underline">{L('Study pack →', "Pack d'étude →")}</Link>}
                {kind === 'PAST_PAPER' && user.role === 'LEARNER' && <Link to="/portal/quizzes" className="text-[13px] font-semibold text-gold-deep hover:underline">{L('Practise →', "S'entraîner →")}</Link>}
                {r.mine && (
                  <span className="ml-auto flex gap-1">
                    <button className="grid h-9 w-9 place-items-center rounded-full hover:bg-royal-soft" onClick={() => { setForm(r); window.scrollTo({ top: 0, behavior: 'smooth' }) }} title={L('Edit', 'Modifier')}><Pencil size={15} /></button>
                    <button className="grid h-9 w-9 place-items-center rounded-full text-[#DC2626] hover:bg-[#FEE2E2]" onClick={() => remove(r)} title={L('Delete', 'Supprimer')}><Trash2 size={15} /></button>
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty>{list.length ? L('Nothing matches your search.', 'Aucun résultat.') : staff ? L(`No ${page.one[0]}s yet. Add the first one.`, `Aucun ${page.one[1]} pour l’instant.`) : L('Your teachers have not added any yet.', 'Vos enseignants n’en ont pas encore ajouté.')}</Empty>
      )}
    </>
  )
}

function OpenButtons({ r }) {
  const { L } = useLang()
  return (
    <>
      {r.hasFile && <button className="btn-gold btn-sm" onClick={() => openFile(`/resources/${r.id}/file`)}><FileText size={15} />{L('Open', 'Ouvrir')}</button>}
      {r.hasFile && <button className="btn-outline btn-sm" onClick={() => openFile(`/resources/${r.id}/file`, { download: true })}><Download size={15} />{L('Download', 'Télécharger')}</button>}
      {r.url && <a href={r.url} target="_blank" rel="noreferrer" className={r.hasFile ? 'btn-outline btn-sm' : 'btn-gold btn-sm'}><ExternalLink size={15} />{L('Open link', 'Ouvrir le lien')}</a>}
    </>
  )
}

// The recording with its chapter markers. Files in storage play here; YouTube plays here; other links open in a tab.
function Player({ r }) {
  const { L, lang } = useLang()
  const [src, setSrc] = useState(null)
  const [at, setAt] = useState(0)
  const media = useRef(null)
  const yt = youtubeId(r.url)
  useEffect(() => {
    setSrc(null); setAt(0)
    if (r.hasFile) portalApi.get(`/resources/${r.id}/file`).then(({ data }) => setSrc(data.url)).catch((err) => toast.error(portalError(err)))
  }, [r.id, r.hasFile])
  const jump = (c) => {
    const s = seconds(c.at)
    setAt(s)
    if (media.current) { media.current.currentTime = s; media.current.play().catch(() => {}) }
  }
  const audio = r.mimeType?.startsWith('audio/')
  return (
    <section className="grid gap-5 rounded-[2rem] border border-gold/40 bg-royal p-5 text-white shadow-pop sm:p-7 lg:grid-cols-12">
      <div className="space-y-3 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="rounded-full border border-gold/40 bg-gold/20 px-3 py-1 font-bold uppercase tracking-wider text-gold-bright">{L('Class replay', 'Rediffusion')} · {r.subject}{r.syllabusCode ? ` ${r.syllabusCode}` : ''}</span>
          {r.sizeBytes ? <span className="text-white/60">{fileSize(r.sizeBytes)} · {L('use Wi-Fi if you can', 'utilisez le Wi-Fi si possible')}</span> : null}
        </div>
        <div className="overflow-hidden rounded-2xl bg-royal-night">
          {r.hasFile ? (src ? (
            audio ? <audio ref={media} src={src} controls className="w-full p-4" preload="metadata" /> : <video ref={media} src={src} controls playsInline preload="metadata" className="aspect-video w-full bg-black" />
          ) : <div className="grid aspect-video place-items-center text-white/60"><Loader2 className="animate-spin" /></div>)
            : yt ? <iframe key={at} title={r.title} className="aspect-video w-full" src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0${at ? `&start=${at}&autoplay=1` : ''}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
            : <div className="grid aspect-video place-items-center p-6 text-center"><a href={r.url} target="_blank" rel="noreferrer" className="btn-gold"><ExternalLink size={16} />{L('Open the recording', 'Ouvrir l’enregistrement')}</a></div>}
        </div>
        <h2 className="font-serif text-3xl font-semibold">{r.title}</h2>
        <p className="text-[13px] text-white/70">{r.teacher?.name} · {L('Recorded', 'Enregistré le')} {sastDay(r.liveClass?.startsAt || r.createdAt, lang)}</p>
        {r.description && <p className="whitespace-pre-line text-[14px] text-white/80">{r.description}</p>}
      </div>
      <div className="rounded-2xl border border-white/10 bg-royal-night/60 p-5 lg:col-span-5">
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
          <h3 className="font-serif text-2xl font-semibold">{L('Chapters', 'Chapitres')}</h3>
          {r.chapters?.length > 0 && <span className="text-[12px] text-gold-bright">{L('Click to jump', 'Cliquer pour aller')}</span>}
        </div>
        {r.chapters?.length ? (
          <ol className="space-y-2">
            {r.chapters.map((c, i) => (
              <li key={`${c.at}-${i}`}>
                {r.hasFile || yt ? (
                  <button type="button" onClick={() => jump(c)} className="flex w-full justify-between gap-3 rounded-xl border border-white/10 bg-royal/70 p-3 text-left text-[13px] transition hover:border-gold">
                    <span className="font-semibold">{String(i + 1).padStart(2, '0')} · {c.title}</span><span className="font-mono text-gold-bright">{c.at}</span>
                  </button>
                ) : <p className="flex justify-between gap-3 rounded-xl border border-white/10 p-3 text-[13px]"><span>{String(i + 1).padStart(2, '0')} · {c.title}</span><span className="font-mono text-gold-bright">{c.at}</span></p>}
              </li>
            ))}
          </ol>
        ) : <p className="text-[14px] text-white/60">{L('This recording has no chapter markers.', 'Pas de chapitres pour cet enregistrement.')}</p>}
      </div>
    </section>
  )
}

function PaperInspector({ r }) {
  const { L } = useLang()
  const [show, setShow] = useState(true)
  return (
    <section className="grid gap-5 rounded-[2rem] border border-gold/40 bg-royal p-5 text-white shadow-pop sm:p-7 lg:grid-cols-12">
      <div className="space-y-3 lg:col-span-7">
        <span className="inline-flex rounded-full border border-gold/40 bg-gold/20 px-3 py-1 text-[12px] font-bold uppercase tracking-wider text-gold-bright">{L('Question paper', 'Sujet')}{r.syllabusCode ? ` · ${r.syllabusCode}` : ''}</span>
        <h2 className="font-serif text-3xl font-semibold">{r.title}</h2>
        <p className="text-[14px] text-white/80">{[r.subject, r.session, r.paper].filter(Boolean).join(' · ')}</p>
        {r.description && <p className="whitespace-pre-line text-[14px] text-white/80">{r.description}</p>}
        <div className="flex flex-wrap gap-2 pt-2">
          {r.hasFile && <button className="btn-gold btn-sm" onClick={() => openFile(`/resources/${r.id}/file`)}><FileText size={15} />{L('Open question paper', 'Ouvrir le sujet')}</button>}
          {r.url && <a className="btn-outline-light btn-sm" href={r.url} target="_blank" rel="noreferrer"><ExternalLink size={15} />{L('Open link', 'Ouvrir le lien')}</a>}
          {(r.markScheme || r.hasMarkScheme) && <button className="btn-outline-light btn-sm" onClick={() => setShow(!show)}>{show ? L('Hide mark scheme', 'Masquer le corrigé') : L('Show mark scheme', 'Voir le corrigé')}</button>}
          <Link to="/portal/quizzes" className="btn-outline-light btn-sm">{L('Timed mock drills →', 'Examens blancs →')}</Link>
        </div>
      </div>
      {show && (r.markScheme || r.hasMarkScheme) && (
        <div className="space-y-3 rounded-2xl border border-gold/30 bg-royal-night/75 p-5 text-[14px] lg:col-span-5">
          <p className="border-b border-white/10 pb-2 text-[12px] font-bold uppercase tracking-wider text-gold-bright">{L('Mark scheme notes', 'Notes du corrigé')}</p>
          {r.markScheme && <p className="whitespace-pre-line leading-relaxed text-white/85">{r.markScheme}</p>}
          {r.hasMarkScheme && <button className="btn-gold btn-sm" onClick={() => openFile(`/resources/${r.id}/file?which=ms`)}><FileText size={15} />{L('Open mark scheme', 'Ouvrir le corrigé')}</button>}
        </div>
      )}
    </section>
  )
}

// Sends a recording straight to storage, with progress. Needs the bucket's CORS rule (see README).
function MediaPick({ value, onChange }) {
  const { L } = useLang()
  const [progress, setProgress] = useState(null)
  const input = useRef(null)
  const pick = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      setProgress(0)
      const type = f.type || (f.name.endsWith('.webm') ? 'video/webm' : f.name.endsWith('.mp4') ? 'video/mp4' : '')
      const { data } = await portalApi.post('/uploads/recording', { fileName: f.name, mimeType: type, sizeBytes: f.size })
      await axios.put(data.uploadUrl, f, { headers: { 'Content-Type': data.file.mimeType }, timeout: 0, onUploadProgress: (ev) => ev.total && setProgress(Math.round((ev.loaded * 100) / ev.total)) })
      onChange(data.file)
    } catch (err) {
      toast.error(err?.response?.data?.error || (err?.response ? portalError(err) : L('The upload could not reach storage. Check your connection, or paste a link instead.', 'Le téléversement a échoué. Vérifiez la connexion ou collez un lien.')))
    } finally { setProgress(null) }
  }
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-line p-3">
      <input ref={input} type="file" className="hidden" accept="video/webm,video/mp4,audio/*" onChange={pick} />
      {value ? (
        <><span className="inline-flex min-w-0 items-center gap-2 text-[14px] font-medium text-royal-ink"><PlayCircle size={16} className="text-gold-deep" /><span className="truncate">{value.originalName || value.fileName}</span>{value.sizeBytes ? <span className="text-ink-muted">· {fileSize(value.sizeBytes)}</span> : null}</span>
          <button type="button" className="ml-auto grid h-8 w-8 place-items-center rounded-full hover:bg-royal-soft" onClick={() => onChange(null)} aria-label={L('Remove', 'Retirer')}><X size={15} /></button></>
      ) : progress !== null ? (
        <div className="flex w-full items-center gap-3"><Loader2 size={16} className="animate-spin text-gold-deep" /><div className="h-2 flex-1 overflow-hidden rounded-full bg-line"><div className="h-full bg-gold" style={{ width: `${progress}%` }} /></div><span className="text-[13px] font-semibold">{progress}%</span></div>
      ) : (
        <><button type="button" className="btn-outline btn-sm" onClick={() => input.current?.click()}><Upload size={15} />{L('Upload the recording', 'Téléverser l’enregistrement')}</button>
          <span className="text-[12px] text-ink-muted">{L('The .webm file the live room saved, or MP4 / MP3 · up to 2 GB', 'Le fichier .webm de la salle, ou MP4 / MP3 · 2 Go max.')}</span></>
      )}
    </div>
  )
}

const blankForm = (kind, prefill) => ({ kind, title: '', subject: '', syllabusCode: '', phase: '', description: '', url: '', chapters: [], session: '', paper: '', markScheme: '', liveClassId: null, ...prefill })

function ResourceForm({ kind, editing, prefill, onDone, onCancel }) {
  const { L } = useLang()
  const [f, setF] = useState(() => (editing ? { ...blankForm(kind), ...Object.fromEntries(Object.entries(editing).map(([k, v]) => [k, v ?? ''])), chapters: editing.chapters || [] } : blankForm(kind, prefill)))
  // Files: undefined keeps what is there; null removes it.
  const [file, setFile] = useState(editing?.hasFile ? { originalName: editing.fileName, keep: true } : null)
  const [msFile, setMsFile] = useState(editing?.hasMarkScheme ? { originalName: editing.msFileName, keep: true } : null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (!editing && prefill?.liveClassId) setF((x) => ({ ...x, ...prefill })) }, [prefill?.liveClassId]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const setChapter = (i, k, val) => setF({ ...f, chapters: f.chapters.map((c, j) => (j === i ? { ...c, [k]: val } : c)) })
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const body = {
      title: f.title, subject: f.subject, syllabusCode: f.syllabusCode, phase: f.phase, description: f.description, url: f.url,
      ...(kind === 'RECORDING' ? { chapters: f.chapters.filter((c) => c.at || c.title) } : {}),
      ...(kind === 'PAST_PAPER' ? { session: f.session, paper: f.paper, markScheme: f.markScheme } : {}),
      ...(file?.keep ? {} : { file: file || null }),
      ...(kind === 'PAST_PAPER' && !msFile?.keep ? { msFile: msFile || null } : {}),
      ...(f.liveClassId ? { liveClassId: f.liveClassId } : {}),
    }
    try {
      const { data } = editing ? await portalApi.patch(`/resources/${editing.id}`, body) : await portalApi.post('/resources', { ...body, kind })
      toast.success(editing ? L('Saved', 'Enregistré') : L('Added. Learners in this phase can see it now.', 'Ajouté. Les élèves du cycle le voient maintenant.'))
      onDone(data.resource)
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  const one = PAGES[kind].one
  return (
    <Panel className="mb-6" title={editing ? L(`Edit ${one[0]}`, `Modifier le ${one[1]}`) : L(`Add a ${one[0]}`, `Ajouter un ${one[1]}`)} action={<button className="btn-outline btn-sm" onClick={onCancel}><X size={14} />{L('Cancel', 'Annuler')}</button>}>
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Field label={L('Title', 'Titre')} required className="md:col-span-2"><input className="input" value={f.title} onChange={set('title')} required maxLength={160} placeholder={kind === 'PAST_PAPER' ? '0580/42 Oct/Nov 2025' : 'Quadratic functions & completing the square'} /></Field>
        <Field label={L('Subject', 'Matière')} required><SubjectInput value={f.subject} onChange={(val) => setF({ ...f, subject: val })} required /></Field>
        <Field label={L('Syllabus code', 'Code')} hint="0580, 0625…"><input className="input" value={f.syllabusCode} onChange={set('syllabusCode')} maxLength={10} /></Field>
        <Field label={L('Phase', 'Cycle')} required className="md:col-span-2"><PhaseSelect value={f.phase} onChange={(val) => setF({ ...f, phase: val })} /></Field>
        {kind === 'PAST_PAPER' && <>
          <Field label={L('Exam session', 'Session')} hint="Oct/Nov 2025"><input className="input" value={f.session} onChange={set('session')} maxLength={40} /></Field>
          <Field label={L('Paper / variant', 'Épreuve')} hint="Paper 4 (Extended)"><input className="input" value={f.paper} onChange={set('paper')} maxLength={60} /></Field>
        </>}
        <Field label={kind === 'RECORDING' ? L('Summary', 'Résumé') : L('Description', 'Description')} className="md:col-span-2 xl:col-span-4"><textarea className="input min-h-[80px]" value={f.description} onChange={set('description')} maxLength={4000} /></Field>
        <div className="md:col-span-2">
          <span className="label">{kind === 'RECORDING' ? L('Recording file', 'Fichier') : kind === 'PAST_PAPER' ? L('Question paper (PDF)', 'Sujet (PDF)') : L('File (PDF or pictures)', 'Fichier (PDF ou images)')}</span>
          {kind === 'RECORDING' ? <MediaPick value={file} onChange={setFile} /> : <FilePick folder="resources" value={file} onChange={setFile} />}
        </div>
        <Field label={L('…or a link', '…ou un lien')} className="md:col-span-2" hint={kind === 'RECORDING' ? L('An unlisted YouTube video plays inside the page; Google Drive and others open in a new tab.', 'Une vidéo YouTube non répertoriée se lit dans la page.') : L('Google Drive, OneDrive or a website', 'Google Drive, OneDrive ou un site')}>
          <input className="input" type="url" value={f.url} onChange={set('url')} placeholder="https://" maxLength={500} />
        </Field>
        {kind === 'PAST_PAPER' && <>
          <Field label={L('Mark scheme notes', 'Notes du corrigé')} className="md:col-span-2"><textarea className="input min-h-[110px]" value={f.markScheme} onChange={set('markScheme')} placeholder={L('Award M1 for… A1 only for exact values…', 'M1 pour… A1 uniquement pour…')} /></Field>
          <div className="md:col-span-2"><span className="label">{L('Mark scheme file (optional)', 'Corrigé (optionnel)')}</span><FilePick folder="resources" value={msFile} onChange={setMsFile} label={L('Attach mark scheme', 'Joindre le corrigé')} /></div>
        </>}
        {kind === 'RECORDING' && (
          <div className="md:col-span-2 xl:col-span-4">
            <span className="label">{L('Chapter markers', 'Chapitres')}</span>
            <div className="space-y-2">
              {f.chapters.map((c, i) => (
                <div key={i} className="flex gap-2">
                  <input className="input !w-28 font-mono" value={c.at} onChange={(e) => setChapter(i, 'at', e.target.value)} placeholder="14:20" aria-label={L('Time', 'Temps')} required />
                  <input className="input flex-1" value={c.title} onChange={(e) => setChapter(i, 'title', e.target.value)} placeholder={L('Chapter title', 'Titre du chapitre')} required maxLength={120} />
                  <button type="button" className="grid h-12 w-12 shrink-0 place-items-center rounded-full hover:bg-royal-soft" onClick={() => setF({ ...f, chapters: f.chapters.filter((_, j) => j !== i) })} aria-label={L('Remove chapter', 'Retirer')}><X size={16} /></button>
                </div>
              ))}
              <button type="button" className="btn-outline btn-sm" onClick={() => setF({ ...f, chapters: [...f.chapters, { at: f.chapters.length ? '' : '00:00', title: '' }] })}><Plus size={14} />{L('Add chapter', 'Ajouter un chapitre')}</button>
            </div>
          </div>
        )}
        <button className="btn-gold md:col-span-2 xl:col-span-4" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{editing ? L('Save changes', 'Enregistrer') : L('Publish to learners', 'Publier pour les élèves')}</button>
      </form>
    </Panel>
  )
}
