import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { GraduationCap, Loader2, Presentation, ShieldCheck, Users } from 'lucide-react'
import { Crest, Field } from '../../components/ui'
import { gradeOptions } from '../../content/site'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, LangSwitch, useLang } from '../../portal/lang'
import { CONDUCT, PHASES } from '../../portal/ui'

function Shell({ children, wide }) {
  return (
    <div className="grain relative grid min-h-screen place-items-center overflow-hidden bg-royal-night px-4 py-10">
      <div className="stripes absolute inset-0 [--stripe:0.07]" />
      <div className="absolute -top-40 left-1/2 h-96 w-[40rem] -translate-x-1/2 rounded-full bg-gold/20 blur-3xl" />
      <div className={`relative z-[2] w-full ${wide ? 'max-w-2xl' : 'max-w-md'} rounded-[2rem] bg-surface p-7 shadow-pop sm:p-9`}>
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" aria-label="Bethel House of God Academy, home"><Crest className="h-14" /></Link>
          <LangSwitch />
        </div>
        {children}
      </div>
    </div>
  )
}

const ROLES = [
  { id: 'LEARNER', icon: GraduationCap, en: 'Learner', fr: 'Élève' },
  { id: 'PARENT', icon: Users, en: 'Parent', fr: 'Parent' },
  { id: 'TEACHER', icon: Presentation, en: 'Teacher', fr: 'Enseignant' },
  { id: 'ADMIN', icon: ShieldCheck, en: 'Admin', fr: 'Admin' },
]

function RolePicker({ value, onChange, only }) {
  const { L } = useLang()
  return (
    <div role="radiogroup" aria-label={L('I am a', 'Je suis')} className={`grid gap-2 ${only ? 'grid-cols-2' : 'grid-cols-4'}`}>
      {ROLES.filter((r) => !only || only.includes(r.id)).map((r) => (
        <button
          key={r.id} type="button" role="radio" aria-checked={value === r.id} onClick={() => onChange(r.id)}
          className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-3 text-[12.5px] font-semibold transition ${value === r.id ? 'border-gold bg-gold-cream text-royal-ink' : 'border-line text-ink-soft hover:border-royal/30'}`}
        >
          <r.icon size={20} className={value === r.id ? 'text-gold-deep' : ''} />{L(r.en, r.fr)}
        </button>
      ))}
    </div>
  )
}

function useSubmit(fn) {
  const [busy, setBusy] = useState(false)
  const run = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { await fn() } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  return [busy, run]
}

export function Login() {
  const { L } = useLang()
  const { signedIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [role, setRole] = useState('LEARNER')
  const [form, setForm] = useState({ email: '', password: '' })
  const [busy, submit] = useSubmit(async () => {
    const { data } = await portalApi.post('/auth/login', { ...form, role })
    signedIn(data)
    navigate(params.get('next') || '/portal', { replace: true })
  })
  return (
    <Shell>
      <Bi en="Sign in to Edubridge" fr="Connexion à Edubridge" className="font-serif text-4xl font-semibold text-royal-ink" />
      <p className="mt-2 text-[14px] text-ink-muted">{L('Your academy workspace for live classes, timetables and progress.', 'Votre espace pour les cours en direct, l’emploi du temps et les progrès.')}</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <RolePicker value={role} onChange={setRole} />
        <Field label={L('Email', 'E-mail')} required><input className="input" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></Field>
        <Field label={L('Password', 'Mot de passe')} required><input className="input" type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></Field>
        <button className="btn-gold w-full" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{L('Sign in', 'Se connecter')}</button>
      </form>
      <div className="mt-5 flex flex-wrap justify-between gap-2 text-[13px]">
        <Link to="/forgot-password" className="text-royal-text hover:underline">{L('Forgot your password?', 'Mot de passe oublié ?')}</Link>
        <Link to="/register" className="font-semibold text-gold-deep hover:underline">{L('Create an account', 'Créer un compte')}</Link>
      </div>
    </Shell>
  )
}

export function Register() {
  const { L } = useLang()
  const { signedIn } = useAuth()
  const navigate = useNavigate()
  const { lang } = useLang()
  const [role, setRole] = useState('LEARNER')
  const [f, setF] = useState({ name: '', email: '', password: '', phase: '', grade: '', guardianEmail: '', acceptConduct: false, acceptPrivacy: false })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const [busy, submit] = useSubmit(async () => {
    const { data } = await portalApi.post('/auth/register', { ...f, role, language: lang })
    signedIn(data)
    toast.success(L('Welcome to Edubridge', 'Bienvenue sur Edubridge'))
    navigate('/portal', { replace: true })
  })
  return (
    <Shell wide>
      <Bi en="Create your portal account" fr="Créer votre compte" className="font-serif text-4xl font-semibold text-royal-ink" />
      <p className="mt-2 text-[14px] text-ink-muted">{L('For enrolled learners and their parents or guardians. Teachers are added by the school.', 'Pour les élèves inscrits et leurs parents. Les enseignants sont ajoutés par l’école.')}</p>
      <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><RolePicker value={role} onChange={setRole} only={['LEARNER', 'PARENT']} /></div>
        <Field label={L('Full name', 'Nom complet')} required><input className="input" value={f.name} onChange={set('name')} autoComplete="name" required /></Field>
        <Field label={L('Email', 'E-mail')} required><input className="input" type="email" value={f.email} onChange={set('email')} autoComplete="email" required /></Field>
        <Field label={L('Password', 'Mot de passe')} required hint={L('At least 8 characters', 'Au moins 8 caractères')}><input className="input" type="password" minLength={8} value={f.password} onChange={set('password')} autoComplete="new-password" required /></Field>
        {role === 'LEARNER' && (
          <>
            <Field label={L('Academic track', 'Parcours')} required>
              <select className="input" value={f.phase} onChange={set('phase')} required><option value="" disabled>{L('Choose…', 'Choisir…')}</option>{PHASES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
            </Field>
            <Field label={L('Grade', 'Classe')} required>
              <select className="input" value={f.grade} onChange={set('grade')} required><option value="" disabled>{L('Choose…', 'Choisir…')}</option>{gradeOptions.map((g) => <option key={g}>{g}</option>)}</select>
            </Field>
            <Field label={L("Parent / guardian's email", 'E-mail du parent')} required hint={L('Links your account to theirs, so they see attendance.', 'Relie votre compte au leur pour le suivi des présences.')}>
              <input className="input" type="email" value={f.guardianEmail} onChange={set('guardianEmail')} required />
            </Field>
          </>
        )}
        {role === 'PARENT' && <p className="self-end text-[13px] text-ink-muted sm:col-span-1">{L("Your children's accounts link to you when they register with this email as their guardian's.", 'Les comptes de vos enfants vous sont reliés lorsqu’ils indiquent cet e-mail.')}</p>}
        <div className="rounded-2xl bg-royal-mist p-4 text-[13px] sm:col-span-2">
          <p className="font-semibold text-royal-ink">{L('Code of conduct', 'Code de conduite')}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">{CONDUCT.map((c) => <li key={c[0]}><b>{L(c[0], c[2])}:</b> {L(c[1], c[3])}</li>)}</ul>
        </div>
        <label className="flex gap-3 text-[14px] text-ink-soft sm:col-span-2"><input type="checkbox" className="mt-1 h-4 w-4 accent-[#D4A853]" checked={f.acceptConduct} onChange={set('acceptConduct')} required />{L('I have read the code of conduct and will follow it in every class.', 'J’ai lu le code de conduite et je le respecterai.')}</label>
        <label className="flex gap-3 text-[14px] text-ink-soft sm:col-span-2"><input type="checkbox" className="mt-1 h-4 w-4 accent-[#D4A853]" checked={f.acceptPrivacy} onChange={set('acceptPrivacy')} required />{L('I agree that BHGA keeps my name, email and class attendance to run my learning, and shares attendance with my parent or guardian.', 'J’accepte que BHGA conserve mon nom, mon e-mail et mes présences, et les partage avec mon parent.')}</label>
        <button className="btn-gold sm:col-span-2" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{L('Create account', 'Créer le compte')}</button>
      </form>
      <p className="mt-5 text-center text-[13px] text-ink-muted">{L('Already registered?', 'Déjà inscrit ?')} <Link to="/login" className="font-semibold text-royal-text hover:underline">{L('Sign in', 'Se connecter')}</Link></p>
    </Shell>
  )
}

export function Forgot() {
  const { L } = useLang()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, submit] = useSubmit(async () => { await portalApi.post('/auth/forgot', { email }); setSent(true) })
  return (
    <Shell>
      <Bi en="Reset your password" fr="Réinitialiser le mot de passe" className="font-serif text-4xl font-semibold text-royal-ink" />
      {sent ? (
        <p className="mt-4 text-ink-soft" role="status">{L('If an account uses this email, a reset link is on its way. It works for 30 minutes.', 'Si un compte utilise cet e-mail, un lien arrive. Il est valable 30 minutes.')}</p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label={L('Email', 'E-mail')} required><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></Field>
          <button className="btn-gold w-full" disabled={busy}>{L('Email me a reset link', 'Recevoir un lien')}</button>
        </form>
      )}
      <Link to="/login" className="mt-5 inline-block text-[13px] text-royal-text hover:underline">{L('Back to sign in', 'Retour à la connexion')}</Link>
    </Shell>
  )
}

export function Reset() {
  const { L } = useLang()
  const { signedIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // ?welcome=1: an invitation from the school (first password), not a forgotten one.
  const welcome = params.get('welcome') === '1'
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, submit] = useSubmit(async () => {
    if (password !== again) { toast.error(L('The two passwords are different.', 'Les deux mots de passe diffèrent.')); return }
    const { data } = await portalApi.post('/auth/reset', { token: params.get('token'), password, welcome })
    signedIn(data)
    toast.success(welcome ? L(`Welcome, ${data.user.name}!`, `Bienvenue, ${data.user.name} !`) : L('Password changed', 'Mot de passe modifié'))
    navigate('/portal', { replace: true })
  })
  return (
    <Shell>
      {welcome
        ? <Bi en="Welcome to Edubridge" fr="Bienvenue sur Edubridge" className="font-serif text-4xl font-semibold text-royal-ink" />
        : <Bi en="Choose a new password" fr="Nouveau mot de passe" className="font-serif text-4xl font-semibold text-royal-ink" />}
      {welcome && <p className="mt-3 text-[14px] text-ink-soft">{L('Bethel House of God Academy has set up your account. Choose a password to sign in; you will use it with your email address from now on.', 'L’académie a créé votre compte. Choisissez un mot de passe pour vous connecter.')}</p>}
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label={welcome ? L('Choose a password', 'Choisissez un mot de passe') : L('New password', 'Nouveau mot de passe')} required hint={L('At least 8 characters', 'Au moins 8 caractères')}><input className="input" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" /></Field>
        <Field label={L('Type it again', 'Confirmez')} required><input className="input" type="password" minLength={8} value={again} onChange={(e) => setAgain(e.target.value)} required autoComplete="new-password" /></Field>
        <button className="btn-gold w-full" disabled={busy}>{welcome ? L('Save and open Edubridge', 'Enregistrer et entrer') : L('Save and sign in', 'Enregistrer')}</button>
      </form>
    </Shell>
  )
}
