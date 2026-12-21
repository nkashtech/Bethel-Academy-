import { useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import { FileText, Loader2, Paperclip, X } from 'lucide-react'
import { subjects } from '../content/site'
import { portalApi, portalError } from '../services/api'
import { useLang } from './lang'
import { PHASES } from './ui'

// Small pieces the learning pages share: uploads, opening files, subject and phase pickers, tabs and score bars.

// Uploads a PDF or picture and returns the signed file record the API expects back. Up to 4 MB it passes through the
// API; bigger files (to 20 MB) go straight to storage, and the API then checks what arrived.
export const MAX_UPLOAD_MB = 20
const SMALL = 4 * 1048576
export async function uploadFile(file, folder, onProgress) {
  if (file.size <= SMALL) {
    const fd = new FormData()
    fd.append('file', file)
    const { data } = await portalApi.post('/uploads', fd, { params: { folder }, timeout: 60000, headers: { 'Content-Type': 'multipart/form-data' }, onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded * 100) / e.total)) })
    return data.file
  }
  const { data } = await portalApi.post('/uploads/presign', { fileName: file.name, mimeType: file.type, sizeBytes: file.size }, { params: { folder } })
  try {
    await axios.put(data.uploadUrl, file, { headers: { 'Content-Type': data.file.mimeType }, timeout: 0, onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded * 100) / e.total)) })
  } catch (err) {
    if (!err.response) throw new Error('Files over 4 MB go straight to the school’s storage, and it did not accept this one. Check your connection, or make the file smaller than 4 MB. If it keeps happening, tell the school office: the storage needs the upload rule from the README.')
    throw err
  }
  return (await portalApi.post('/uploads/confirm', { file: data.file })).data.file
}

// Opens a stored file in a new tab. The tab opens first so the browser doesn't block it as a pop-up.
export async function openFile(path, { download = false } = {}) {
  const w = window.open('', '_blank')
  try {
    const { data } = await portalApi.get(path, { params: download ? { download: 1 } : undefined })
    if (w) w.location.href = data.url
    else window.location.href = data.url
  } catch (err) {
    w?.close()
    toast.error(portalError(err))
  }
}

export const fileSize = (n) => (!n ? '' : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

// Picks a PDF or picture and uploads it at once. value: the uploaded record (or null).
export function FilePick({ folder, value, onChange, label, accept = 'application/pdf,image/jpeg,image/png,image/webp', dark }) {
  const { L } = useLang()
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const input = useRef(null)
  const pick = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > MAX_UPLOAD_MB * 1048576) { toast.error(L(`Files must be ${MAX_UPLOAD_MB} MB or smaller. This one is ${fileSize(f.size)}.`, `Les fichiers doivent faire ${MAX_UPLOAD_MB} Mo au plus.`)); return }
    setBusy(true); setProgress(0)
    try { onChange(await uploadFile(f, folder, setProgress)) } catch (err) { toast.error(err.response ? portalError(err) : err.message, { duration: 10000 }) } finally { setBusy(false) }
  }
  return (
    <div className={`flex flex-wrap items-center gap-2 rounded-2xl border border-dashed p-3 ${dark ? 'border-white/25' : 'border-line'}`}>
      <input ref={input} type="file" className="hidden" accept={accept} onChange={pick} />
      {value ? (
        <>
          <span className={`inline-flex min-w-0 items-center gap-2 text-[14px] font-medium ${dark ? 'text-white' : 'text-royal-ink'}`}><FileText size={16} className="shrink-0 text-gold-deep" /><span className="truncate">{value.originalName || value.fileName}</span></span>
          <button type="button" className={`ml-auto grid h-8 w-8 place-items-center rounded-full ${dark ? 'hover:bg-white/10' : 'hover:bg-royal-soft'}`} onClick={() => onChange(null)} aria-label={L('Remove file', 'Retirer')}><X size={15} /></button>
        </>
      ) : (
        <button type="button" className={dark ? 'btn-outline-light btn-sm' : 'btn-outline btn-sm'} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Paperclip size={15} />}{busy && progress ? `${progress}%` : label || L('Attach PDF or photo', 'Joindre un PDF ou une photo')}
        </button>
      )}
      {!value && <span className={`text-[12px] ${dark ? 'text-white/60' : 'text-ink-muted'}`}>{L(`PDF, JPG, PNG or WebP · up to ${MAX_UPLOAD_MB} MB`, `PDF, JPG, PNG ou WebP · ${MAX_UPLOAD_MB} Mo max.`)}</span>}
    </div>
  )
}

export function SubjectInput({ value, onChange, id = 'bhga-subject-list', ...rest }) {
  return (
    <>
      <input className="input" list={id} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
      <datalist id={id}>{[...subjects, 'Christian Studies'].map((s) => <option key={s} value={s} />)}</datalist>
    </>
  )
}

export function PhaseSelect({ value, onChange, required = true, allLabel }) {
  const { L } = useLang()
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)} required={required}>
      {allLabel ? <option value="">{allLabel}</option> : <option value="" disabled>{L('Choose…', 'Choisir…')}</option>}
      {PHASES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
    </select>
  )
}

// Links that look like tabs, for pages that share one screen (recordings, study packs, past papers).
export function TabLinks({ tabs }) {
  return (
    <nav className="mb-6 inline-flex flex-wrap gap-1 rounded-full border border-line bg-surface p-1">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} end className={({ isActive }) => `rounded-full px-4 py-2 text-[13px] font-semibold transition ${isActive ? 'bg-royal text-white dark:bg-gold dark:text-[#0F2438]' : 'text-ink-soft hover:bg-royal-soft'}`}>{t.label}</NavLink>
      ))}
    </nav>
  )
}

// Buttons that look like tabs, for filters on one page.
export function Segmented({ value, onChange, options, className = '' }) {
  return (
    <div role="tablist" className={`inline-flex flex-wrap gap-1 rounded-full border border-line bg-surface p-1 ${className}`}>
      {options.map(([v, label]) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} onClick={() => onChange(v)} className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${value === v ? 'bg-royal text-white dark:bg-gold dark:text-[#0F2438]' : 'text-ink-soft hover:bg-royal-soft'}`}>{label}</button>
      ))}
    </div>
  )
}

export function Meter({ value, label }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-line" role="meter" aria-label={label} aria-valuenow={value ?? 0} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-gradient-to-r from-royal to-royal-text transition-all duration-500 dark:from-gold-deep dark:to-gold" style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} />
    </div>
  )
}

const PILLS = {
  due: ['Due', 'À rendre', 'bg-gold-soft text-gold-deep'],
  overdue: ['Overdue', 'En retard', 'bg-[#FEE2E2] text-[#B91C1C]'],
  submitted: ['Handed in', 'Rendu', 'bg-royal-soft text-royal-text'],
  late: ['Handed in late', 'Rendu en retard', 'bg-royal-soft text-royal-text'],
  marked: ['Marked', 'Corrigé', 'bg-[#DCFCE7] text-[#166534]'],
  missing: ['Missing', 'Manquant', 'bg-[#FEE2E2] text-[#B91C1C]'],
  open: ['Open now', 'Ouvert', 'bg-[#DCFCE7] text-[#166534]'],
  upcoming: ['Opens soon', 'Bientôt', 'bg-gold-soft text-gold-deep'],
  closed: ['Closed', 'Fermé', 'bg-line text-ink-muted'],
}
export function Pill({ state }) {
  const { L } = useLang()
  const [en, fr, cls] = PILLS[state] || PILLS.due
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${cls}`}>{L(en, fr)}</span>
}

export const percent = (n) => (n === null || n === undefined ? '—' : `${n}%`)

// The form fields teachers fill for any piece of work, prefilled from a class when it came from the planner.
export function fromClass(c) {
  return c ? { title: c.title, subject: c.subject, syllabusCode: c.syllabusCode || '', phase: c.phase, liveClassId: c.id } : {}
}
