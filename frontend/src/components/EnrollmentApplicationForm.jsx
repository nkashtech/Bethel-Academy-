import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
} from 'lucide-react'
import { submit, errorText } from '../services/api'
import { CopyButton } from './Banking'
import {
  academicYears,
  applicationCurricula,
  applicationDocuments,
  bankingDetails,
  declarationText,
  disclaimer,
  genders,
  gradeOptions,
  gradeToPathway,
  pathways,
  paymentPolicy,
  relationships,
  school,
  startOptions,
} from '../content/site'
import { Field, Honeypot } from './ui'

const DRAFT_KEY = 'bhga_enrollment_draft_v1'
const MAX_BYTES = 4 * 1024 * 1024
const ACCEPTED_MIME = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'])
const ACCEPTED_EXT = /\.(pdf|jpe?g|png|webp)$/i
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^[+()\d\s-]{7,30}$/

const STEPS = [
  { id: 1, short: 'Student', title: 'Enrollment & Student Information' },
  { id: 2, short: 'History & Health', title: 'Previous Schooling & Medical Info' },
  { id: 3, short: 'Guardians', title: 'Parents / Guardians & Emergency Contact' },
  { id: 4, short: 'Fees & Banking', title: 'School Fees, Policy & Banking Details' },
  { id: 5, short: 'Documents', title: 'Required Documents Upload' },
  { id: 6, short: 'Declaration', title: 'Review, Declaration & Consent' },
]

const pad = (n) => String(n).padStart(2, '0')
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function defaultAcademicYear() {
  const y = new Date().getFullYear()
  const candidate = `${y} / ${y + 1}`
  return academicYears.includes(candidate) ? candidate : academicYears[0]
}

function todayFormatted() {
  return new Date().toLocaleDateString('en-ZA', { day: '2-digit', month: 'long', year: 'numeric' })
}

function formatBytes(bytes) {
  if (!bytes) return '0 KB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const INITIAL = {
  academicYear: defaultAcademicYear(),
  startDate: 'Immediate',
  targetGrade: '',
  // Section 1
  studentName: '',
  preferredName: '',
  studentDob: '',
  gender: '',
  nationality: '',
  studentIdNumber: '',
  homeLanguages: '',
  currentCurriculum: 'Cambridge',
  address: '',
  citySuburbPostal: '',
  // Section 2
  previousSchoolName: '',
  previousSchoolLocation: '',
  lastGradeCompleted: '',
  reasonForLeaving: '',
  // Section 3 (Guardian 1)
  parentName: '',
  guardian1Relationship: 'Mother',
  guardian1RelationshipOther: '',
  guardian1IdNumber: '',
  guardian1Occupation: '',
  phone: '',
  guardian1WorkPhone: '',
  email: '',
  guardian1Address: '',
  // Section 3 (Guardian 2)
  hasGuardian2: false,
  guardian2Name: '',
  guardian2Relationship: 'Father',
  guardian2RelationshipOther: '',
  guardian2IdNumber: '',
  guardian2Occupation: '',
  guardian2Phone: '',
  guardian2WorkPhone: '',
  guardian2Email: '',
  guardian2Address: '',
  // Section 4
  emergencyName: '',
  emergencyRelationship: '',
  emergencyPhone: '',
  emergencyAltPhone: '',
  // Section 5
  hasAllergies: false,
  allergiesDetails: '',
  hasChronicConditions: false,
  chronicConditionsDetails: '',
  hasSupportNeeds: false,
  supportNeedsDetails: '',
  doctorNamePhone: '',
  medicalAidDetails: '',
  // Section 6 & 8
  feePolicyAccepted: false,
  declarationAccepted: false,
  medicalConsentAccepted: false,
  guardian1Signature: '',
  guardian2Signature: '',
  comments: '',
  // Section 7
  documents: [],
  // Honeypot
  website: '',
}

function loadDraft() {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY)
    if (!raw) return INITIAL
    const parsed = JSON.parse(raw)
    return { ...INITIAL, ...parsed, documents: Array.isArray(parsed.documents) ? parsed.documents : [] }
  } catch {
    return INITIAL
  }
}

function DateOfBirthInput({ value, onChange, error }) {
  const [y0, m0, d0] = value ? value.split('-') : ['', '', '']
  const [parts, setParts] = useState({ d: d0 ? String(Number(d0)) : '', m: m0 ? String(Number(m0)) : '', y: y0 })

  useEffect(() => {
    if (!value) setParts({ d: '', m: '', y: '' })
  }, [value])

  const thisYear = new Date().getFullYear()
  const years = Array.from({ length: thisYear - 1995 - 2 }, (_, i) => String(thisYear - 3 - i))
  const daysIn = parts.y && parts.m ? new Date(Number(parts.y), Number(parts.m), 0).getDate() : 31

  const update = (k) => (e) => {
    const next = { ...parts, [k]: e.target.value }
    const max = next.y && next.m ? new Date(Number(next.y), Number(next.m), 0).getDate() : 31
    if (Number(next.d) > max) next.d = ''
    setParts(next)
    onChange(next.d && next.m && next.y ? `${next.y}-${pad(next.m)}-${pad(next.d)}` : '')
  }

  return (
    <div>
      <div className="grid grid-cols-[1fr_1.5fr_1.15fr] gap-2" role="group" aria-label="Student date of birth">
        <select className={`input !px-3 ${error ? 'border-red-500' : ''}`} aria-label="Day" value={parts.d} onChange={update('d')}>
          <option value="" disabled>Day</option>
          {Array.from({ length: daysIn }, (_, i) => <option key={i + 1} value={String(i + 1)}>{i + 1}</option>)}
        </select>
        <select className={`input !px-3 ${error ? 'border-red-500' : ''}`} aria-label="Month" value={parts.m} onChange={update('m')}>
          <option value="" disabled>Month</option>
          {MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
        </select>
        <select className={`input !px-3 ${error ? 'border-red-500' : ''}`} aria-label="Year" value={parts.y} onChange={update('y')}>
          <option value="" disabled>Year</option>
          {years.map((y) => <option key={y}>{y}</option>)}
        </select>
      </div>
      {error && <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
    </div>
  )
}

function ErrorMsg({ text }) {
  if (!text) return null
  return <span className="mt-1 block text-xs font-medium text-red-600 dark:text-red-400">{text}</span>
}

function YesNoToggle({ label, value, onChange }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-[14px] font-semibold text-royal-ink">{label}</span>
      <div className="inline-flex rounded-xl border border-line bg-canvas p-1" role="radiogroup" aria-label={label}>
        {[true, false].map((opt) => (
          <button
            key={String(opt)}
            type="button"
            role="radio"
            aria-checked={value === opt}
            onClick={() => onChange(opt)}
            className={`rounded-lg px-4 py-1.5 text-[13px] font-semibold transition ${
              value === opt
                ? opt
                  ? 'bg-royal text-white shadow-sm'
                  : 'bg-surface text-royal-ink shadow-sm ring-1 ring-line'
                : 'text-ink-muted hover:text-royal-ink'
            }`}
          >
            {opt ? 'Yes' : 'No'}
          </button>
        ))}
      </div>
    </div>
  )
}


function validateStep(step, v) {
  const e = {}
  const req = (k, msg) => {
    if (!String(v[k] || '').trim()) e[k] = msg
  }

  if (step === 1) {
    req('academicYear', 'Please choose an academic year.')
    req('startDate', 'Please select an intended start date.')
    req('targetGrade', 'Please select the target grade.')
    req('studentName', "Please enter the student's full legal name & surname.")
    if (!v.studentDob) e.studentDob = "Please select the student's full date of birth."
    req('gender', 'Please select gender.')
    req('nationality', 'Please enter nationality / citizenship.')
    req('studentIdNumber', 'Please enter ID or Birth Certificate number.')
    req('homeLanguages', 'Please enter home language(s).')
    req('currentCurriculum', 'Please choose the current curriculum.')
    req('address', 'Please enter the residential street address.')
    req('citySuburbPostal', 'Please enter city / suburb & postal code.')
  }

  if (step === 2) {
    const isGradeR = v.targetGrade === 'Grade R'
    if (!isGradeR) {
      req('previousSchoolName', 'Please enter the name of the previous school (or "Home Schooled").')
      req('lastGradeCompleted', 'Please enter the last grade or phase completed.')
    }
    if (v.hasAllergies) req('allergiesDetails', 'Please specify the allergies.')
    if (v.hasChronicConditions) req('chronicConditionsDetails', 'Please specify the chronic condition or daily medication.')
    if (v.hasSupportNeeds) req('supportNeedsDetails', 'Please provide details of support needs.')
  }

  if (step === 3) {
    req('parentName', 'Please enter Parent / Guardian 1 full name & surname.')
    req('guardian1Relationship', 'Please select relationship to student.')
    if (v.guardian1Relationship === 'Other') req('guardian1RelationshipOther', 'Please specify the relationship.')
    req('guardian1IdNumber', 'Please enter Guardian 1 ID / Passport number.')
    req('guardian1Occupation', 'Please enter occupation & employer.')
    if (!PHONE_RE.test(String(v.phone || '').trim())) e.phone = 'Please enter a valid mobile / WhatsApp number.'
    if (v.guardian1WorkPhone && !PHONE_RE.test(v.guardian1WorkPhone.trim())) e.guardian1WorkPhone = 'Please enter a valid work phone number.'
    if (!EMAIL_RE.test(String(v.email || '').trim())) e.email = 'Please enter a valid email address.'

    if (v.hasGuardian2) {
      req('guardian2Name', 'Please enter Parent / Guardian 2 full name & surname.')
      req('guardian2Relationship', 'Please select relationship.')
      if (v.guardian2Relationship === 'Other') req('guardian2RelationshipOther', 'Please specify the relationship.')
      req('guardian2IdNumber', 'Please enter Guardian 2 ID / Passport number.')
      if (!PHONE_RE.test(String(v.guardian2Phone || '').trim())) e.guardian2Phone = 'Please enter a valid mobile / WhatsApp number.'
      if (v.guardian2WorkPhone && !PHONE_RE.test(v.guardian2WorkPhone.trim())) e.guardian2WorkPhone = 'Please enter a valid work phone number.'
      if (v.guardian2Email && !EMAIL_RE.test(v.guardian2Email.trim())) e.guardian2Email = 'Please enter a valid email address.'
    }

    req('emergencyName', 'Please enter the emergency contact full name.')
    req('emergencyRelationship', 'Please enter the emergency contact relationship.')
    if (!PHONE_RE.test(String(v.emergencyPhone || '').trim())) e.emergencyPhone = 'Please enter a valid primary phone number.'
    if (v.emergencyAltPhone && !PHONE_RE.test(v.emergencyAltPhone.trim())) e.emergencyAltPhone = 'Please enter a valid alternative phone number.'
  }

  if (step === 4) {
    if (!v.targetGrade) e.targetGrade = 'Please select a target grade first.'
    if (!v.feePolicyAccepted) e.feePolicyAccepted = 'Please acknowledge the fee structure and 4-day onboarding payment policy to continue.'
  }

  if (step === 5) {
    for (const doc of applicationDocuments) {
      if (doc.required && !v.documents.some((d) => d.docType === doc.key)) {
        e[`doc_${doc.key}`] = `Please upload the compulsory document: ${doc.label}.`
      }
    }
  }

  if (step === 6) {
    if (!v.declarationAccepted) e.declarationAccepted = 'You must accept the BHGA Declaration & Code of Conduct.'
    if (!v.medicalConsentAccepted) e.medicalConsentAccepted = 'You must authorize emergency medical treatment.'
    req('guardian1Signature', 'Please type Parent / Guardian 1 full name as electronic signature.')
  }

  return e
}

export default function EnrollmentApplicationForm() {
  const [v, setV] = useState(loadDraft)
  const [step, setStep] = useState(1)
  const [maxStepVisited, setMaxStepVisited] = useState(1)
  const [errors, setErrors] = useState({})
  const [uploading, setUploading] = useState({}) // { [docKey]: progress% }
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const formTopRef = useRef(null)
  const sending = useRef(false)
  // Read out by screen readers: the step they are on, and the first problem when a step will not go on.
  const [announce, setAnnounce] = useState('')
  useEffect(() => { setAnnounce(`Step ${step} of ${STEPS.length}: ${STEPS[step - 1].title}`) }, [step])

  const pathwayId = gradeToPathway[v.targetGrade] || ''
  const selectedPathway = pathways.find((p) => p.id === pathwayId)
  const paymentRef = `${v.studentName.trim() || 'Student Full Name'} ${v.targetGrade || 'Grade'}`.trim()

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...v, website: '' }))
    } catch {
      // Ignore storage quota issues in private browsing
    }
  }, [v])

  const setField = (k) => (e) => {
    const val = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e
    setV((prev) => ({ ...prev, [k]: val }))
    setErrors((prev) => {
      if (!prev[k]) return prev
      const next = { ...prev }
      delete next[k]
      return next
    })
  }

  const scrollToTop = () => {
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const goNext = () => {
    const stepErrors = validateStep(step, v)
    if (Object.keys(stepErrors).length) {
      setErrors(stepErrors)
      toast.error(Object.values(stepErrors)[0])
      setAnnounce(Object.values(stepErrors)[0])
      return
    }
    setErrors({})
    const nextStep = Math.min(STEPS.length, step + 1)
    setStep(nextStep)
    setMaxStepVisited((m) => Math.max(m, nextStep))
    scrollToTop()
  }

  const goBack = () => {
    setErrors({})
    setStep((s) => Math.max(1, s - 1))
    scrollToTop()
  }

  const jumpTo = (target) => {
    if (target === step) return
    if (target < step || target <= maxStepVisited) {
      setErrors({})
      setStep(target)
      scrollToTop()
    }
  }

  const handleFileUpload = async (docSpec, fileList) => {
    const files = Array.from(fileList || [])
    if (!files.length) return

    const errKey = `doc_${docSpec.key}`
    const setDocError = (msg) => {
      setErrors((prev) => ({ ...prev, [errKey]: msg }))
      toast.error(msg)
    }

    const existingForType = v.documents.filter((d) => d.docType === docSpec.key)
    const remainingSlots = docSpec.maxFiles - existingForType.length
    if (remainingSlots <= 0) {
      setDocError(`Maximum of ${docSpec.maxFiles} file(s) already uploaded for this item. Remove one first to replace it.`)
      return
    }

    if (files.length > remainingSlots) {
      toast.error(`Only ${remainingSlots} more file(s) can be added for this item (max ${docSpec.maxFiles}).`)
    }

    const batch = files.slice(0, remainingSlots)
    for (const file of batch) {
      const typeOk = file.type ? ACCEPTED_MIME.has(file.type.toLowerCase()) : ACCEPTED_EXT.test(file.name)
      if (!typeOk) {
        setDocError(`"${file.name}" is not a supported format. Please upload a PDF, JPG, PNG, or WebP file.`)
        continue
      }
      if (file.size === 0) {
        setDocError(`"${file.name}" appears to be empty. Please choose a valid file.`)
        continue
      }
      if (file.size > MAX_BYTES) {
        setDocError(`"${file.name}" (${formatBytes(file.size)}) exceeds the 4 MB limit. Please upload a smaller file.`)
        continue
      }

      setUploading((u) => ({ ...u, [docSpec.key]: 10 }))
      try {
        const res = await submit.uploadDocument(docSpec.key, file, (pct) => {
          setUploading((u) => ({ ...u, [docSpec.key]: Math.max(15, pct) }))
        })
        setV((prev) => ({
          ...prev,
          documents: [...prev.documents, res.file],
        }))
        setErrors((prev) => {
          const next = { ...prev }
          delete next[errKey]
          return next
        })
        toast.success(`Uploaded ${file.name}`)
      } catch (err) {
        setDocError(errorText(err))
      } finally {
        setUploading((u) => {
          const next = { ...u }
          delete next[docSpec.key]
          return next
        })
      }
    }
  }

  const removeDoc = (storageKey) => {
    setV((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.storageKey !== storageKey),
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    // A second click while the first is sending does nothing.
    if (sending.current) return
    // Validate every step before submitting
    for (let s = 1; s <= STEPS.length; s++) {
      const stepErrors = validateStep(s, v)
      if (Object.keys(stepErrors).length) {
        setStep(s)
        setErrors(stepErrors)
        toast.error(Object.values(stepErrors)[0])
        setTimeout(() => setAnnounce(Object.values(stepErrors)[0]), 50)
        scrollToTop()
        return
      }
    }

    if (Object.keys(uploading).length > 0) {
      toast.error('Please wait for your document upload to finish.')
      return
    }

    sending.current = true
    setBusy(true)
    try {
      const payload = { ...v, pathway: pathwayId }
      const res = await submit.application(payload)
      sessionStorage.removeItem(DRAFT_KEY)
      setResult({
        referenceCode: res.referenceCode,
        studentName: v.studentName,
        targetGrade: v.targetGrade,
        academicYear: v.academicYear,
        email: v.email,
        parentName: v.parentName,
        uploadedTypes: new Set(v.documents.map((d) => d.docType)),
        uploadedCount: v.documents.length,
        hasPop: v.documents.some((d) => d.docType === 'proof_of_payment'),
      })
      scrollToTop()
    } catch (err) {
      toast.error(errorText(err))
      setAnnounce(errorText(err))
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  const startFresh = () => {
    sessionStorage.removeItem(DRAFT_KEY)
    setV(INITIAL)
    setStep(1)
    setMaxStepVisited(1)
    setErrors({})
    setResult(null)
    scrollToTop()
  }

  if (result) {
    const pendingDocs = applicationDocuments.filter((d) => !result.uploadedTypes.has(d.key))
    const finalPaymentRef = `${result.studentName} ${result.targetGrade}`
    return (
      <div ref={formTopRef} className="scroll-mt-28 py-4" role="status">
        <div className="mx-auto max-w-2xl text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gold-soft text-gold-deep">
            <CheckCircle2 size={36} />
          </span>
          <p className="eyebrow mt-5 justify-center">Application Submitted Successfully</p>
          <h3 className="mt-2 font-serif text-4xl font-semibold text-royal-ink">
            Thank you, {result.parentName}
          </h3>
          <p className="mt-3 text-ink-soft">
            Your online registration application for <strong className="text-royal-ink">{result.studentName}</strong> ({result.targetGrade}, {result.academicYear}) has been securely saved and a copy has been emailed to <strong className="text-royal-ink">{result.email}</strong>.
          </p>

          <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-gold bg-gold-cream px-5 py-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Application Reference</span>
            <span className="font-mono text-lg font-bold text-royal-ink">{result.referenceCode}</span>
            <CopyButton value={result.referenceCode} />
          </div>
        </div>

        <div className="mx-auto mt-8 grid max-w-3xl gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-line bg-canvas p-5">
            <h4 className="font-serif text-xl font-semibold text-royal-ink">Documents Received ({result.uploadedCount})</h4>
            {pendingDocs.length === 0 ? (
              <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">
                All 7 checklist categories were uploaded with your application.
              </p>
            ) : (
              <>
                <p className="mt-2 text-xs text-ink-muted">
                  Optional items still outstanding can be emailed to <a className="font-semibold text-royal-text underline" href={`mailto:${bankingDetails.popEmail}`}>{bankingDetails.popEmail}</a> quoting <strong>{result.referenceCode}</strong>:
                </p>
                <ul className="mt-3 space-y-1.5 text-xs text-ink-soft">
                  {pendingDocs.map((d) => (
                    <li key={d.key} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-deep" />
                      <span>{d.label}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="rounded-2xl border border-gold/60 bg-gold-cream p-5">
            <h4 className="font-serif text-xl font-semibold text-royal-ink">
              {result.hasPop ? 'Banking Reference' : 'Next Step: Registration Fee (R1,000)'}
            </h4>
            <dl className="mt-2 space-y-1 text-xs text-ink-soft">
              <div><dt className="inline font-semibold text-royal-ink">Account Holder:</dt> <dd className="inline">{bankingDetails.accountHolder}</dd></div>
              <div><dt className="inline font-semibold text-royal-ink">Bank:</dt> <dd className="inline">{bankingDetails.bankName} ({bankingDetails.accountType})</dd></div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span><strong className="text-royal-ink">Account No:</strong> {bankingDetails.accountNumber} · <strong>Branch:</strong> {bankingDetails.branchCode}</span>
                <CopyButton value={bankingDetails.accountNumber} />
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span><strong className="text-royal-ink">Reference:</strong> {finalPaymentRef}</span>
                <CopyButton value={finalPaymentRef} />
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-8 text-center">
          <button type="button" onClick={startFresh} className="btn-outline btn-sm">
            Submit another student application
          </button>
        </div>
      </div>
    )
  }

  return (
    <div ref={formTopRef} className="scroll-mt-28">
      {/* Progress indicator */}
      <div className="mb-8">
        <div className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold text-ink-muted">
          <span className="uppercase tracking-wider text-gold-deep">
            Step {step} of {STEPS.length} — {STEPS[step - 1].title}
          </span>
          <span>{Math.round((step / STEPS.length) * 100)}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-royal-soft">
          <div
            className="h-full rounded-full bg-gradient-to-r from-royal to-gold transition-all duration-300"
            style={{ width: `${(step / STEPS.length) * 100}%` }}
          />
        </div>

        <nav aria-label="Application steps" className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {STEPS.map((s) => {
            const active = s.id === step
            const completed = s.id < step
            const reachable = s.id <= maxStepVisited
            return (
              <button
                key={s.id}
                type="button"
                disabled={!reachable}
                aria-current={active ? 'step' : undefined}
                aria-label={`Step ${s.id} of ${STEPS.length}: ${s.title}${completed ? ' (done)' : ''}`}
                onClick={() => jumpTo(s.id)}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition ${
                  active
                    ? 'border-gold bg-gold-cream text-royal-ink shadow-sm'
                    : completed
                      ? 'border-royal/25 bg-royal-soft/60 text-royal-ink hover:border-royal'
                      : reachable
                        ? 'border-line bg-surface text-ink-soft hover:border-royal/40'
                        : 'cursor-not-allowed border-line/60 bg-canvas text-ink-muted opacity-65'
                }`}
              >
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                    active ? 'bg-gold text-[#0F2438]' : completed ? 'bg-royal text-white' : 'bg-line text-ink-soft'
                  }`}
                >
                  {completed ? <Check size={12} strokeWidth={3} /> : s.id}
                </span>
                <span className="truncate">{s.short}</span>
              </button>
            )
          })}
        </nav>
      </div>

      <p className="sr-only" aria-live="assertive" aria-atomic="true">{announce}</p>
      <form onSubmit={handleSubmit} noValidate className="relative space-y-8">
        <Honeypot value={v.website} onChange={setField('website')} />

        {/* STEP 1: ENROLLMENT HEADER + SECTION 1 (STUDENT INFORMATION) */}
        {step === 1 && (
          <div className="space-y-8">
            <fieldset className="rounded-2xl border border-line bg-canvas/60 p-5 sm:p-6">
              <legend className="px-2 font-serif text-xl font-semibold text-royal-ink">Enrollment Details</legend>
              <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Academic Year" required>
                  <select className="input" value={v.academicYear} onChange={setField('academicYear')}>
                    {academicYears.map((y) => <option key={y}>{y}</option>)}
                  </select>
                  <ErrorMsg text={errors.academicYear} />
                </Field>
                <div>
                  <span className="label">Application Date</span>
                  <div className="input flex items-center bg-royal-mist/60 text-ink-soft">{todayFormatted()}</div>
                </div>
                <Field label="Target Grade" required>
                  <select className={`input ${errors.targetGrade ? 'border-red-500' : ''}`} value={v.targetGrade} onChange={setField('targetGrade')}>
                    <option value="" disabled>Select Grade R – 10</option>
                    {gradeOptions.map((g) => <option key={g}>{g}</option>)}
                  </select>
                  <ErrorMsg text={errors.targetGrade} />
                </Field>
                <Field label="Intended Start Date" required>
                  <select className="input" value={v.startDate} onChange={setField('startDate')}>
                    {startOptions.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  <ErrorMsg text={errors.startDate} />
                </Field>
              </div>
              {selectedPathway && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/50 bg-gold-cream px-4 py-2.5 text-sm">
                  <span className="font-medium text-royal-ink">
                    Programme: <strong>{selectedPathway.phase}</strong> ({selectedPathway.grades})
                  </span>
                  <span className="font-bold text-gold-deep">
                    {selectedPathway.fee} / month · + {school.registrationFee} once-off reg. fee
                  </span>
                </div>
              )}
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="font-serif text-2xl font-semibold text-royal-ink">Section 1: Student Information</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full Legal Name & Surname" required>
                  <input className={`input ${errors.studentName ? 'border-red-500' : ''}`} maxLength={120} placeholder="As on birth certificate / ID" value={v.studentName} onChange={setField('studentName')} />
                  <ErrorMsg text={errors.studentName} />
                </Field>
                <Field label="Preferred Name" hint="Optional nickname used in class">
                  <input className="input" maxLength={80} value={v.preferredName} onChange={setField('preferredName')} />
                </Field>
                <div>
                  <span className="label">Date of Birth<span className="text-gold-deep"> *</span></span>
                  <DateOfBirthInput value={v.studentDob} onChange={setField('studentDob')} error={errors.studentDob} />
                </div>
                <div>
                  <span className="label">Gender<span className="text-gold-deep"> *</span></span>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Gender">
                    {genders.map((g) => (
                      <button
                        key={g}
                        type="button"
                        role="radio"
                        aria-checked={v.gender === g}
                        onClick={() => setField('gender')(g)}
                        className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                          v.gender === g ? 'border-gold bg-gold-cream text-royal-ink ring-2 ring-gold/30' : 'border-line bg-surface text-ink-soft hover:border-royal/40'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                  <ErrorMsg text={errors.gender} />
                </div>
                <Field label="Nationality / Citizenship" required>
                  <input className={`input ${errors.nationality ? 'border-red-500' : ''}`} maxLength={80} placeholder="e.g. South African" value={v.nationality} onChange={setField('nationality')} />
                  <ErrorMsg text={errors.nationality} />
                </Field>
                <Field label="ID / Birth Certificate Number" required>
                  <input className={`input ${errors.studentIdNumber ? 'border-red-500' : ''}`} maxLength={50} value={v.studentIdNumber} onChange={setField('studentIdNumber')} />
                  <ErrorMsg text={errors.studentIdNumber} />
                </Field>
                <Field label="Home Language(s)" required>
                  <input className={`input ${errors.homeLanguages ? 'border-red-500' : ''}`} maxLength={120} placeholder="e.g. English, Afrikaans, isiZulu" value={v.homeLanguages} onChange={setField('homeLanguages')} />
                  <ErrorMsg text={errors.homeLanguages} />
                </Field>
                <Field label="Current Curriculum" required>
                  <select className={`input ${errors.currentCurriculum ? 'border-red-500' : ''}`} value={v.currentCurriculum} onChange={setField('currentCurriculum')}>
                    {applicationCurricula.map((c) => <option key={c}>{c}</option>)}
                  </select>
                  <ErrorMsg text={errors.currentCurriculum} />
                </Field>
                <Field label="Physical / Residential Address" required>
                  <input className={`input ${errors.address ? 'border-red-500' : ''}`} maxLength={250} autoComplete="street-address" placeholder="House / complex number & street name" value={v.address} onChange={setField('address')} />
                  <ErrorMsg text={errors.address} />
                </Field>
                <Field label="City / Suburb & Postal Code" required>
                  <input className={`input ${errors.citySuburbPostal ? 'border-red-500' : ''}`} maxLength={160} placeholder="e.g. Midrand, Johannesburg, 1685" value={v.citySuburbPostal} onChange={setField('citySuburbPostal')} />
                  <ErrorMsg text={errors.citySuburbPostal} />
                </Field>
              </div>
            </fieldset>
          </div>
        )}

        {/* STEP 2: SECTION 2 (PREVIOUS SCHOOLING) + SECTION 5 (MEDICAL & HEALTH) */}
        {step === 2 && (
          <div className="space-y-8">
            <fieldset className="space-y-4">
              <legend className="font-serif text-2xl font-semibold text-royal-ink">Section 2: Previous Schooling</legend>
              {v.targetGrade === 'Grade R' && (
                <p className="text-sm text-ink-muted">
                  Previous schooling details are optional for Grade R first-time learners—fill them in if your child attended a crèche or pre-primary school.
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name of Previous School" required={v.targetGrade !== 'Grade R'}>
                  <input className={`input ${errors.previousSchoolName ? 'border-red-500' : ''}`} maxLength={160} placeholder='School name or "Home Education"' value={v.previousSchoolName} onChange={setField('previousSchoolName')} />
                  <ErrorMsg text={errors.previousSchoolName} />
                </Field>
                <Field label="City / Country of School">
                  <input className="input" maxLength={160} placeholder="e.g. Pretoria, South Africa" value={v.previousSchoolLocation} onChange={setField('previousSchoolLocation')} />
                </Field>
                <Field label="Last Grade / Phase Completed" required={v.targetGrade !== 'Grade R'}>
                  <input className={`input ${errors.lastGradeCompleted ? 'border-red-500' : ''}`} maxLength={80} placeholder="e.g. Grade 5 (2025)" value={v.lastGradeCompleted} onChange={setField('lastGradeCompleted')} />
                  <ErrorMsg text={errors.lastGradeCompleted} />
                </Field>
                <Field label="Reason for Leaving">
                  <input className="input" maxLength={400} placeholder="e.g. Transitioning to online Cambridge curriculum" value={v.reasonForLeaving} onChange={setField('reasonForLeaving')} />
                </Field>
              </div>
            </fieldset>

            <fieldset className="space-y-4 border-t border-line pt-6">
              <legend className="font-serif text-2xl font-semibold text-royal-ink">Section 5: Medical &amp; Health Information</legend>
              <p className="text-sm text-ink-soft">
                This information is kept strictly confidential and helps our teachers and support staff care for your child appropriately.
              </p>

              <div className="space-y-4">
                <div className="rounded-2xl border border-line bg-canvas/60 p-4">
                  <YesNoToggle label="Allergies (food, medication, environmental)" value={v.hasAllergies} onChange={(val) => { setField('hasAllergies')(val); if (!val) setField('allergiesDetails')('') }} />
                  {v.hasAllergies && (
                    <div className="mt-3">
                      <textarea aria-label="Allergy details" aria-invalid={Boolean(errors.allergiesDetails)} className={`input min-h-[80px] ${errors.allergiesDetails ? 'border-red-500' : ''}`} maxLength={1000} placeholder="Please specify allergies and any required precautions..." value={v.allergiesDetails} onChange={setField('allergiesDetails')} />
                      <ErrorMsg text={errors.allergiesDetails} />
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-line bg-canvas/60 p-4">
                  <YesNoToggle label="Chronic medical conditions / daily medication" value={v.hasChronicConditions} onChange={(val) => { setField('hasChronicConditions')(val); if (!val) setField('chronicConditionsDetails')('') }} />
                  {v.hasChronicConditions && (
                    <div className="mt-3">
                      <textarea aria-label="Chronic condition and medication details" aria-invalid={Boolean(errors.chronicConditionsDetails)} className={`input min-h-[80px] ${errors.chronicConditionsDetails ? 'border-red-500' : ''}`} maxLength={1000} placeholder="Please specify condition(s) and medication..." value={v.chronicConditionsDetails} onChange={setField('chronicConditionsDetails')} />
                      <ErrorMsg text={errors.chronicConditionsDetails} />
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-line bg-canvas/60 p-4">
                  <YesNoToggle label="Learning, behavioral, or physical support needs" value={v.hasSupportNeeds} onChange={(val) => { setField('hasSupportNeeds')(val); if (!val) setField('supportNeedsDetails')('') }} />
                  {v.hasSupportNeeds && (
                    <div className="mt-3">
                      <textarea aria-label="Support needs details" aria-invalid={Boolean(errors.supportNeedsDetails)} className={`input min-h-[80px] ${errors.supportNeedsDetails ? 'border-red-500' : ''}`} maxLength={1000} placeholder="Please provide details so we can support your child effectively..." value={v.supportNeedsDetails} onChange={setField('supportNeedsDetails')} />
                      <ErrorMsg text={errors.supportNeedsDetails} />
                    </div>
                  )}
                </div>
              </div>

              <div className="grid gap-4 pt-2 sm:grid-cols-2">
                <Field label="Family Doctor / Clinic Name & Phone">
                  <input className="input" maxLength={180} placeholder="e.g. Dr. Mokoena · +27 11 555 0100" value={v.doctorNamePhone} onChange={setField('doctorNamePhone')} />
                </Field>
                <Field label="Medical Aid / Insurance Provider & Policy #">
                  <input className="input" maxLength={180} placeholder="e.g. Discovery Health · #123456789" value={v.medicalAidDetails} onChange={setField('medicalAidDetails')} />
                </Field>
              </div>
            </fieldset>
          </div>
        )}

        {/* STEP 3: SECTION 3 (GUARDIANS 1 & 2) + SECTION 4 (EMERGENCY CONTACT) */}
        {step === 3 && (
          <div className="space-y-8">
            <fieldset className="space-y-4">
              <legend className="font-serif text-2xl font-semibold text-royal-ink">
                Section 3: Parent / Legal Guardian 1 <span className="font-sans text-sm font-normal text-gold-deep">(Primary Account Holder)</span>
              </legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full Name & Surname" required>
                  <input className={`input ${errors.parentName ? 'border-red-500' : ''}`} maxLength={120} autoComplete="name" value={v.parentName} onChange={setField('parentName')} />
                  <ErrorMsg text={errors.parentName} />
                </Field>
                <Field label="Relationship to Student" required>
                  <select className="input" value={v.guardian1Relationship} onChange={setField('guardian1Relationship')}>
                    {relationships.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </Field>
                {v.guardian1Relationship === 'Other' && (
                  <Field label="Specify Relationship" required className="sm:col-span-2">
                    <input className={`input ${errors.guardian1RelationshipOther ? 'border-red-500' : ''}`} maxLength={60} placeholder="e.g. Aunt, Grandfather" value={v.guardian1RelationshipOther} onChange={setField('guardian1RelationshipOther')} />
                    <ErrorMsg text={errors.guardian1RelationshipOther} />
                  </Field>
                )}
                <Field label="ID / Passport Number" required>
                  <input className={`input ${errors.guardian1IdNumber ? 'border-red-500' : ''}`} maxLength={50} value={v.guardian1IdNumber} onChange={setField('guardian1IdNumber')} />
                  <ErrorMsg text={errors.guardian1IdNumber} />
                </Field>
                <Field label="Occupation & Employer" required>
                  <input className={`input ${errors.guardian1Occupation ? 'border-red-500' : ''}`} maxLength={160} placeholder="e.g. Accountant — ABC Corp" value={v.guardian1Occupation} onChange={setField('guardian1Occupation')} />
                  <ErrorMsg text={errors.guardian1Occupation} />
                </Field>
                <Field label="Mobile / WhatsApp No." required>
                  <input className={`input ${errors.phone ? 'border-red-500' : ''}`} type="tel" maxLength={30} autoComplete="tel" placeholder="+27" value={v.phone} onChange={setField('phone')} />
                  <ErrorMsg text={errors.phone} />
                </Field>
                <Field label="Work Phone No.">
                  <input className={`input ${errors.guardian1WorkPhone ? 'border-red-500' : ''}`} type="tel" maxLength={30} placeholder="Optional" value={v.guardian1WorkPhone} onChange={setField('guardian1WorkPhone')} />
                  <ErrorMsg text={errors.guardian1WorkPhone} />
                </Field>
                <Field label="Email Address" required>
                  <input className={`input ${errors.email ? 'border-red-500' : ''}`} type="email" maxLength={160} autoComplete="email" value={v.email} onChange={setField('email')} />
                  <ErrorMsg text={errors.email} />
                </Field>
                <Field label="Residential Address (if different from student)">
                  <input className="input" maxLength={250} placeholder="Leave blank if same as student" value={v.guardian1Address} onChange={setField('guardian1Address')} />
                </Field>
              </div>
            </fieldset>

            {/* Optional Guardian 2 */}
            <div className="rounded-2xl border border-line bg-canvas/50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-serif text-xl font-semibold text-royal-ink">Parent / Legal Guardian 2 <span className="font-sans text-xs font-medium text-ink-muted">(Optional)</span></h3>
                  <p className="text-xs text-ink-muted">Add a second parent or legal guardian if applicable.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setField('hasGuardian2')(!v.hasGuardian2)}
                  className="btn-outline btn-sm"
                >
                  {v.hasGuardian2 ? <><UserMinus size={15} /> Remove Guardian 2</> : <><UserPlus size={15} /> Add Guardian 2</>}
                </button>
              </div>

              {v.hasGuardian2 && (
                <div className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
                  <Field label="Full Name & Surname" required>
                    <input className={`input ${errors.guardian2Name ? 'border-red-500' : ''}`} maxLength={120} value={v.guardian2Name} onChange={setField('guardian2Name')} />
                    <ErrorMsg text={errors.guardian2Name} />
                  </Field>
                  <Field label="Relationship to Student" required>
                    <select className="input" value={v.guardian2Relationship} onChange={setField('guardian2Relationship')}>
                      {relationships.map((r) => <option key={r}>{r}</option>)}
                    </select>
                  </Field>
                  {v.guardian2Relationship === 'Other' && (
                    <Field label="Specify Relationship" required className="sm:col-span-2">
                      <input className={`input ${errors.guardian2RelationshipOther ? 'border-red-500' : ''}`} maxLength={60} value={v.guardian2RelationshipOther} onChange={setField('guardian2RelationshipOther')} />
                      <ErrorMsg text={errors.guardian2RelationshipOther} />
                    </Field>
                  )}
                  <Field label="ID / Passport Number" required>
                    <input className={`input ${errors.guardian2IdNumber ? 'border-red-500' : ''}`} maxLength={50} value={v.guardian2IdNumber} onChange={setField('guardian2IdNumber')} />
                    <ErrorMsg text={errors.guardian2IdNumber} />
                  </Field>
                  <Field label="Occupation & Employer">
                    <input className="input" maxLength={160} value={v.guardian2Occupation} onChange={setField('guardian2Occupation')} />
                  </Field>
                  <Field label="Mobile / WhatsApp No." required>
                    <input className={`input ${errors.guardian2Phone ? 'border-red-500' : ''}`} type="tel" maxLength={30} placeholder="+27" value={v.guardian2Phone} onChange={setField('guardian2Phone')} />
                    <ErrorMsg text={errors.guardian2Phone} />
                  </Field>
                  <Field label="Work Phone No.">
                    <input className={`input ${errors.guardian2WorkPhone ? 'border-red-500' : ''}`} type="tel" maxLength={30} value={v.guardian2WorkPhone} onChange={setField('guardian2WorkPhone')} />
                    <ErrorMsg text={errors.guardian2WorkPhone} />
                  </Field>
                  <Field label="Email Address">
                    <input className={`input ${errors.guardian2Email ? 'border-red-500' : ''}`} type="email" maxLength={160} value={v.guardian2Email} onChange={setField('guardian2Email')} />
                    <ErrorMsg text={errors.guardian2Email} />
                  </Field>
                  <Field label="Residential Address (if different)">
                    <input className="input" maxLength={250} value={v.guardian2Address} onChange={setField('guardian2Address')} />
                  </Field>
                </div>
              )}
            </div>

            {/* Section 4: Emergency Contact */}
            <fieldset className="space-y-4 border-t border-line pt-6">
              <legend className="font-serif text-2xl font-semibold text-royal-ink">
                Section 4: Emergency Contact <span className="font-sans text-sm font-normal text-ink-muted">(Other than Parents / Guardians)</span>
              </legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full Name" required>
                  <input className={`input ${errors.emergencyName ? 'border-red-500' : ''}`} maxLength={120} value={v.emergencyName} onChange={setField('emergencyName')} />
                  <ErrorMsg text={errors.emergencyName} />
                </Field>
                <Field label="Relationship to Student" required>
                  <input className={`input ${errors.emergencyRelationship ? 'border-red-500' : ''}`} maxLength={80} placeholder="e.g. Grandmother, Uncle, Family Friend" value={v.emergencyRelationship} onChange={setField('emergencyRelationship')} />
                  <ErrorMsg text={errors.emergencyRelationship} />
                </Field>
                <Field label="Primary Phone Number" required>
                  <input className={`input ${errors.emergencyPhone ? 'border-red-500' : ''}`} type="tel" maxLength={30} placeholder="+27" value={v.emergencyPhone} onChange={setField('emergencyPhone')} />
                  <ErrorMsg text={errors.emergencyPhone} />
                </Field>
                <Field label="Alternative Phone Number">
                  <input className={`input ${errors.emergencyAltPhone ? 'border-red-500' : ''}`} type="tel" maxLength={30} placeholder="Optional" value={v.emergencyAltPhone} onChange={setField('emergencyAltPhone')} />
                  <ErrorMsg text={errors.emergencyAltPhone} />
                </Field>
              </div>
            </fieldset>
          </div>
        )}

        {/* STEP 4: SECTION 6 (SCHOOL FEE STRUCTURE, PAYMENT POLICY & BANKING DETAILS) */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-serif text-2xl font-semibold text-royal-ink">Section 6: School Fee Structure, Payment Policy &amp; Banking Details</h3>
              <p className="mt-1 text-sm text-ink-soft">
                Once-Off Registration Fee: <strong className="text-royal-ink">{school.registrationFee}</strong> (Non-refundable administrative onboarding fee payable upon enrollment per learner).
              </p>
            </div>

            {/* Fee tier table */}
            <div className="overflow-hidden rounded-2xl border border-line">
              <div className="hidden grid-cols-[auto_1.2fr_1.6fr_auto] gap-4 bg-royal-soft px-4 py-3 text-xs font-semibold uppercase tracking-wider text-royal-ink sm:grid">
                <span>Selected</span>
                <span>Grade / Level</span>
                <span>Programme Description</span>
                <span className="text-right">Monthly Tuition</span>
              </div>
              <div className="divide-y divide-line">
                {pathways.map((p) => {
                  const selected = p.id === pathwayId
                  return (
                    <div
                      key={p.id}
                      className={`grid gap-2 px-4 py-3.5 transition sm:grid-cols-[auto_1.2fr_1.6fr_auto] sm:items-center sm:gap-4 ${
                        selected ? 'bg-gold-cream' : 'bg-surface opacity-80'
                      }`}
                    >
                      <span
                        className={`grid h-5 w-5 place-items-center rounded border ${
                          selected ? 'border-royal bg-royal text-white' : 'border-line bg-canvas'
                        }`}
                      >
                        {selected && <Check size={13} strokeWidth={3} />}
                      </span>
                      <span className="font-semibold text-royal-ink">
                        {p.id === 'igcse' ? 'Grade 10 (IGCSE Year 1)' : p.grades}
                        {selected && <span className="ml-2 inline-block rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-[#0F2438]">{v.targetGrade}</span>}
                      </span>
                      <span className="text-sm text-ink-soft">
                        {p.id === 'igcse' ? 'Upper Secondary / IGCSE Foundation (Up to 8 Subjects)' : p.phase}
                      </span>
                      <span className="font-serif text-xl font-bold text-gold-deep sm:text-right">{p.fee} / month</span>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Payment Policy */}
            <div className="rounded-2xl border-2 border-amber-400/60 bg-amber-50/70 p-5 dark:border-amber-500/40 dark:bg-amber-950/25">
              <div className="flex items-start gap-3">
                <AlertTriangle size={22} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="space-y-2 text-sm leading-relaxed text-ink-soft">
                  <p className="font-semibold text-royal-ink">{paymentPolicy.title}</p>
                  <p>{paymentPolicy.body}</p>
                  <p className="text-xs text-ink-muted">
                    <strong className="text-royal-ink">Note on External Exams:</strong> {paymentPolicy.externalExamsNote}
                  </p>
                </div>
              </div>
            </div>

            {/* Official Banking Details */}
            <div className="rounded-2xl border border-line bg-canvas/70 p-5">
              <div className="flex items-center gap-2 font-serif text-xl font-semibold text-royal-ink">
                <Building2 size={20} className="text-gold-deep" />
                Official Banking Details
              </div>
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-surface p-3">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Account Holder</span>
                  <span className="font-semibold text-royal-ink">{bankingDetails.accountHolder}</span>
                </div>
                <div className="rounded-xl border border-line bg-surface p-3">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Bank &amp; Account Type</span>
                  <span className="font-semibold text-royal-ink">{bankingDetails.bankName} · {bankingDetails.accountType}</span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3">
                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Account Number</span>
                    <span className="font-mono font-bold text-royal-ink">{bankingDetails.accountNumber}</span>
                  </div>
                  <CopyButton value={bankingDetails.accountNumber} />
                </div>
                <div className="rounded-xl border border-line bg-surface p-3">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Branch Code</span>
                  <span className="font-mono font-bold text-royal-ink">{bankingDetails.branchCode}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/60 bg-gold-cream p-3 sm:col-span-2">
                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Your Payment Reference</span>
                    <span className="font-semibold text-royal-ink">{paymentRef}</span>
                    <span className="block text-xs text-ink-muted">Upload POP in the next step, or email to {bankingDetails.popEmail}</span>
                  </div>
                  <CopyButton value={paymentRef} label="Copy reference" />
                </div>
              </div>
            </div>

            <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition ${errors.feePolicyAccepted ? 'border-red-500 bg-red-50/40 dark:bg-red-950/20' : v.feePolicyAccepted ? 'border-gold bg-gold-cream' : 'border-line bg-surface'}`}>
              <input
                type="checkbox"
                checked={v.feePolicyAccepted}
                onChange={setField('feePolicyAccepted')}
                className="mt-1 h-4 w-4 shrink-0 accent-[#2B5B84]"
              />
              <span className="text-sm text-royal-ink">
                I confirm the selected tuition fee structure ({selectedPathway ? `${selectedPathway.fee}/month` : 'selected grade'} + {school.registrationFee} once-off registration fee) and acknowledge the <strong>strict 4-day grace period &amp; automatic onboarding lock policy</strong>.<span className="text-gold-deep"> *</span>
              </span>
            </label>
            <ErrorMsg text={errors.feePolicyAccepted} />
          </div>
        )}

        {/* STEP 5: SECTION 7 (REQUIRED DOCUMENTS UPLOAD) */}
        {step === 5 && (() => {
          const compulsorySpecs = applicationDocuments.filter((d) => d.required)
          const compulsoryDone = compulsorySpecs.filter((d) => v.documents.some((u) => u.docType === d.key)).length
          return (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="font-serif text-2xl font-semibold text-royal-ink">Section 7: Supporting Documents Upload</h3>
                <p className="mt-1 text-sm text-ink-soft">
                  Upload clear scans or smartphone photos in <strong>PDF, JPG, PNG, or WebP</strong> format (max <strong>4 MB</strong> per file). Documents marked <strong>Compulsory</strong> must be uploaded before submitting.
                </p>
              </div>
              <div className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                compulsoryDone === compulsorySpecs.length
                  ? 'border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-gold/60 bg-gold-cream text-royal-ink'
              }`}>
                Compulsory documents: {compulsoryDone} / {compulsorySpecs.length} · Total attached: {v.documents.length}
              </div>
            </div>

            <div className="space-y-3">
              {applicationDocuments.map((doc) => {
                const uploadedList = v.documents.filter((d) => d.docType === doc.key)
                const progress = uploading[doc.key]
                const isDone = uploadedList.length > 0
                const canAddMore = uploadedList.length < doc.maxFiles
                const errKey = `doc_${doc.key}`

                return (
                  <div
                    key={doc.key}
                    className={`rounded-2xl border-2 p-4 transition ${
                      errors[errKey]
                        ? 'border-red-500 bg-red-50/30 dark:bg-red-950/20'
                        : isDone
                          ? 'border-emerald-500/40 bg-emerald-50/30 dark:bg-emerald-950/15'
                          : 'border-line bg-surface'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                            isDone ? 'bg-emerald-600 text-white' : 'bg-royal-soft text-royal-text'
                          }`}
                        >
                          {isDone ? <Check size={14} strokeWidth={3} /> : <FileText size={13} />}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-royal-ink">{doc.label}</span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                doc.required
                                  ? 'bg-gold-soft text-gold-deep'
                                  : 'bg-royal-soft text-ink-muted'
                              }`}
                            >
                              {doc.required ? 'Compulsory' : 'Optional'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-ink-muted">{doc.hint}</p>
                        </div>
                      </div>

                      {canAddMore && (
                        <label
                          className={`btn-outline btn-sm shrink-0 cursor-pointer focus-within:ring-2 focus-within:ring-gold focus-within:ring-offset-2 focus-within:ring-offset-surface ${progress ? 'pointer-events-none opacity-60' : ''}`}
                        >
                          {progress ? (
                            <>
                              <Loader2 size={14} className="animate-spin" /> Uploading {progress}%
                            </>
                          ) : (
                            <>
                              {isDone ? <Plus size={14} /> : <Upload size={14} />}
                              {isDone ? `Add another (${uploadedList.length}/${doc.maxFiles})` : 'Upload file'}
                            </>
                          )}
                          <input
                            type="file"
                            aria-label={`${isDone ? 'Add another file for' : 'Upload'} ${doc.label}${doc.required ? ' (compulsory)' : ''}`}
                            className="sr-only"
                            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                            multiple={doc.maxFiles > 1}
                            onChange={(e) => {
                              handleFileUpload(doc, e.target.files)
                              e.target.value = ''
                            }}
                          />
                        </label>
                      )}
                    </div>

                    {uploadedList.length > 0 && (
                      <ul className="mt-3 space-y-2 border-t border-line/70 pt-3">
                        {uploadedList.map((f) => (
                          <li key={f.storageKey} className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2 text-xs ring-1 ring-line">
                            <span className="flex min-w-0 items-center gap-2 font-medium text-royal-ink">
                              <FileText size={14} className="shrink-0 text-gold-deep" />
                              <span className="truncate">{f.originalName}</span>
                              <span className="shrink-0 text-ink-muted">({formatBytes(f.sizeBytes)})</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => removeDoc(f.storageKey)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                              aria-label={`Remove ${f.originalName}`}
                            >
                              <Trash2 size={13} /> Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    <ErrorMsg text={errors[errKey]} />
                  </div>
                )
              })}
            </div>
          </div>
          )
        })()}

        {/* STEP 6: REVIEW + SECTION 8 (DECLARATION, CONSENT & SIGNATURES) */}
        {step === 6 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-serif text-2xl font-semibold text-royal-ink">Section 8: Review, Declaration &amp; Consent</h3>
              <p className="mt-1 text-sm text-ink-soft">Please check your details below before signing and submitting.</p>
            </div>

            {/* Compact review grid */}
            <div className="grid gap-4 rounded-2xl border border-line bg-canvas/60 p-5 text-sm sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-gold-deep">Student &amp; Enrollment</span>
                  <button type="button" onClick={() => jumpTo(1)} className="text-xs font-semibold text-royal-text underline">Edit</button>
                </div>
                <p className="mt-1 font-semibold text-royal-ink">{v.studentName}</p>
                <p className="text-ink-soft">{v.targetGrade} · {v.academicYear} · Start: {v.startDate}</p>
                <p className="text-xs text-ink-muted">DOB: {v.studentDob} · {v.gender} · {v.currentCurriculum}</p>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-gold-deep">Primary Guardian</span>
                  <button type="button" onClick={() => jumpTo(3)} className="text-xs font-semibold text-royal-text underline">Edit</button>
                </div>
                <p className="mt-1 font-semibold text-royal-ink">{v.parentName} ({v.guardian1Relationship === 'Other' ? v.guardian1RelationshipOther : v.guardian1Relationship})</p>
                <p className="text-ink-soft">{v.email} · {v.phone}</p>
                <p className="text-xs text-ink-muted">Emergency: {v.emergencyName} ({v.emergencyPhone})</p>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-gold-deep">Health &amp; Support</span>
                  <button type="button" onClick={() => jumpTo(2)} className="text-xs font-semibold text-royal-text underline">Edit</button>
                </div>
                <p className="mt-1 text-ink-soft">
                  Allergies: <strong>{v.hasAllergies ? 'Yes' : 'No'}</strong> · Chronic: <strong>{v.hasChronicConditions ? 'Yes' : 'No'}</strong> · Support: <strong>{v.hasSupportNeeds ? 'Yes' : 'No'}</strong>
                </p>
              </div>
              <div className="sm:col-span-2 border-t border-line/70 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-gold-deep">
                    Supporting Documents Attached ({v.documents.length})
                  </span>
                  <button type="button" onClick={() => jumpTo(5)} className="text-xs font-semibold text-royal-text underline">Edit attachments</button>
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  Tuition: {selectedPathway?.fee}/month + {school.registrationFee} once-off registration fee
                </p>
                {v.documents.length > 0 ? (
                  <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {v.documents.map((f) => {
                      const spec = applicationDocuments.find((d) => d.key === f.docType)
                      return (
                        <li key={f.storageKey} className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-1.5 text-xs">
                          <FileText size={13} className="shrink-0 text-gold-deep" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold text-royal-ink">{f.originalName}</span>
                            <span className="block truncate text-[11px] text-ink-muted">{spec?.label || f.docType} · {formatBytes(f.sizeBytes)}</span>
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">No documents uploaded yet.</p>
                )}
              </div>
            </div>

            <Field label="Additional Comments / Questions (Optional)">
              <textarea
                className="input min-h-[88px]"
                maxLength={2000}
                placeholder="Any subject preferences, IGCSE stream notes, or questions for admissions..."
                value={v.comments}
                onChange={setField('comments')}
              />
            </Field>

            {/* Official Declaration & Consent */}
            <div className="rounded-2xl border border-line bg-surface p-5">
              <h4 className="font-serif text-xl font-semibold text-royal-ink">Declaration &amp; Consent</h4>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{declarationText}</p>

              <div className="mt-4 space-y-3">
                <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 ${errors.declarationAccepted ? 'border-red-500 bg-red-50/30 dark:bg-red-950/20' : 'border-line bg-canvas/50'}`}>
                  <input type="checkbox" checked={v.declarationAccepted} onChange={setField('declarationAccepted')} className="mt-1 h-4 w-4 shrink-0 accent-[#2B5B84]" />
                  <span className="text-sm text-royal-ink">
                    I/We declare that all information provided in this application is true, accurate, and complete, and agree to abide by the rules, code of conduct, Christian values, and financial policies of BHGA (including the 4-day payment delay limit and automatic onboarding block).<span className="text-gold-deep"> *</span>
                  </span>
                </label>
                <ErrorMsg text={errors.declarationAccepted} />

                <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 ${errors.medicalConsentAccepted ? 'border-red-500 bg-red-50/30 dark:bg-red-950/20' : 'border-line bg-canvas/50'}`}>
                  <input type="checkbox" checked={v.medicalConsentAccepted} onChange={setField('medicalConsentAccepted')} className="mt-1 h-4 w-4 shrink-0 accent-[#2B5B84]" />
                  <span className="text-sm text-royal-ink">
                    In the event of a medical emergency where I/we cannot be reached immediately, I/we authorize the academy authorities to seek necessary emergency medical treatment for my/our child.<span className="text-gold-deep"> *</span>
                  </span>
                </label>
                <ErrorMsg text={errors.medicalConsentAccepted} />
              </div>

              <div className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
                <Field label="Parent / Guardian 1 Electronic Signature" required hint={`Type your full legal name · Signed date: ${todayFormatted()}`}>
                  <input
                    className={`input font-serif text-lg italic ${errors.guardian1Signature ? 'border-red-500' : ''}`}
                    maxLength={120}
                    placeholder={v.parentName || 'Full Name & Surname'}
                    value={v.guardian1Signature}
                    onChange={setField('guardian1Signature')}
                  />
                  <ErrorMsg text={errors.guardian1Signature} />
                </Field>
                <Field label="Parent / Guardian 2 Electronic Signature" hint="Optional second guardian signature">
                  <input
                    className="input font-serif text-lg italic"
                    maxLength={120}
                    placeholder={v.guardian2Name || 'Optional Full Name & Surname'}
                    value={v.guardian2Signature}
                    onChange={setField('guardian2Signature')}
                  />
                </Field>
              </div>
            </div>

            {/* Legal Disclaimer */}
            <div className="flex items-start gap-3 rounded-2xl border border-line bg-royal-mist/60 p-4 text-xs leading-relaxed text-ink-muted">
              <ShieldAlert size={18} className="mt-0.5 shrink-0 text-royal-text" />
              <div>
                <strong className="text-royal-ink">Legal Disclaimer:</strong> {disclaimer}
              </div>
            </div>
          </div>
        )}

        {/* Navigation footer */}
        <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {step > 1 && (
              <button type="button" onClick={goBack} className="btn-outline w-full sm:w-auto">
                <ArrowLeft size={16} /> Back
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {step < STEPS.length ? (
              <button type="button" onClick={goNext} className="btn-royal w-full sm:w-auto">
                Continue to {STEPS[step].short} <ArrowRight size={16} />
              </button>
            ) : (
              <button type="submit" disabled={busy || Object.keys(uploading).length > 0} className="btn-gold w-full sm:w-auto">
                {busy ? <Loader2 size={17} className="animate-spin" /> : <Send size={16} />}
                {busy ? 'Submitting Application…' : 'Submit Enrollment Application'}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
