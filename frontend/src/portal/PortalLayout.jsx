import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, Palette, Sparkles, CalendarDays, CalendarRange, ClipboardCheck, FileCheck2, FileStack, GraduationCap, Home, Inbox, KeyRound, LineChart, LogOut, Menu, MessageSquare, Moon, NotebookPen, PlaySquare, Settings, Sheet, Sun, Timer, Users, Video, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { Crest } from '../components/ui'
import { useTheme } from '../components/theme'
import { admissions, portalApi } from '../services/api'
import { useAuth } from './auth'
import { LangSwitch, useLang } from './lang'

const PORTAL = { LEARNER: ['Learner portal', "Portail de l'élève"], TEACHER: ['Teacher portal', "Portail de l'enseignant"], PARENT: ['Parent portal', 'Portail des parents'], ADMIN: ['Admin & safeguarding', 'Administration'] }

function links(role, L) {
  const home = { to: '/portal', label: L('Dashboard', 'Tableau de bord'), icon: Home, end: true }
  const timetable = { to: '/portal/timetable', label: L('Timetable', 'Emploi du temps'), icon: CalendarDays }
  const settings = { to: '/portal/settings', label: L('Settings', 'Paramètres'), icon: Settings }
  const messages = { to: '/portal/messages', label: L('Messages', 'Messagerie'), icon: MessageSquare, badge: 'messages' }
  const homework = { to: '/portal/homework', label: L('Homework', 'Devoirs'), icon: NotebookPen }
  const quizzes = { to: '/portal/quizzes', label: L('Mock exams', 'Examens blancs'), icon: Timer }
  const progress = { to: '/portal/progress', label: L('My progress', 'Mes progrès'), icon: LineChart }
  const gradebook = { to: '/portal/gradebook', label: L('Gradebook', 'Carnet de notes'), icon: Sheet }
  const resources = { to: '/portal/recordings', label: L('Resources', 'Ressources'), icon: FileStack, also: ['/portal/study-packs', '/portal/past-papers'] }
  const attendance = { to: '/portal/attendance', label: L('Attendance', 'Présences'), icon: ClipboardCheck }
  if (role === 'LEARNER') {
    return [home, timetable, { to: '/join', label: L('Join with a code', 'Rejoindre avec un code'), icon: KeyRound }, homework,
      { to: '/portal/recordings', label: L('Recordings', 'Enregistrements'), icon: PlaySquare },
      { to: '/portal/study-packs', label: L('Study packs', "Packs d'étude"), icon: BookOpen },
      { to: '/portal/past-papers', label: L('Past papers', 'Annales'), icon: GraduationCap },
      quizzes, { to: '/portal/studio', label: L('Learning Studio', "Studio d'apprentissage"), icon: Sparkles }, progress, messages, settings]
  }
  if (role === 'PARENT') return [home, timetable, { ...progress, label: L('Progress', 'Progrès') }, messages, settings]
  if (role === 'TEACHER') {
    return [home, timetable, { to: '/portal/classes', label: L('Lesson planner', 'Planificateur'), icon: Video }, homework,
      { to: '/portal/marking', label: L('Marking queue', 'À corriger'), icon: FileCheck2, badge: 'marking' }, gradebook, quizzes, { to: '/portal/lesson-studio', label: L('Lesson Studio', 'Studio de leçons'), icon: Palette }, resources, attendance, messages, settings]
  }
  return [home, { to: '/portal/admissions', label: L('Admissions', 'Admissions'), icon: Inbox, badge: 'admissions' }, messages, { to: '/portal/timetable', label: L('Timetable', 'Emploi du temps'), icon: CalendarRange }, { to: '/portal/classes', label: L('Master timetable', 'Emploi du temps général'), icon: CalendarDays }, attendance, gradebook, resources, { to: '/portal/people', label: L('People', 'Personnes'), icon: Users }, settings]
}

export default function PortalLayout({ children }) {
  const { user, signOut, setUser } = useAuth()
  const { L } = useLang()
  const [theme, setTheme] = useTheme()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => setOpen(false), [pathname])
  // Unread messages, for the badge on Messages. Checked every 20 seconds and on every page change.
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    let stop = false
    const load = () => portalApi.get('/messages/unread').then(({ data }) => { if (!stop) setUnread(data.count) }).catch(() => {})
    load()
    const id = setInterval(() => { if (!document.hidden) load() }, 20000)
    window.addEventListener('bhga:unread', load)
    return () => { stop = true; clearInterval(id); window.removeEventListener('bhga:unread', load) }
  }, [pathname])
  // Admins: new applications, enquiries and consultation requests from the website.
  const [fresh, setFresh] = useState(0)
  useEffect(() => {
    if (user.role !== 'ADMIN') return undefined
    let stop = false
    const load = () => admissions.counts().then((c) => { if (!stop) setFresh(c.total) }).catch(() => {})
    load()
    window.addEventListener('bhga:admissions', load)
    return () => { stop = true; window.removeEventListener('bhga:admissions', load) }
  }, [pathname, user.role])
  // Teachers: hand-ins waiting to be marked.
  const [toMark, setToMark] = useState(0)
  useEffect(() => {
    if (user.role !== 'TEACHER') return undefined
    let stop = false
    portalApi.get('/marking', { params: { count: 1 } }).then(({ data }) => { if (!stop) setToMark(data.counts.pending) }).catch(() => {})
    return () => { stop = true }
  }, [pathname, user.role])
  const badges = { messages: unread, admissions: fresh, marking: toMark }
  const dark = theme === 'dark' || (theme === 'system' && document.documentElement.classList.contains('dark'))

  const saveLang = (language) => portalApi.patch('/auth/me', { language }).then(({ data }) => setUser(data.user)).catch(() => {})
  const out = () => { signOut(); toast.success(L('Signed out', 'Déconnecté')); navigate('/login') }
  const [en, fr] = PORTAL[user.role]

  const nav = (
    <nav className="space-y-1" aria-label="Portal">
      {links(user.role, L).map((l) => (
        <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium transition ${isActive || l.also?.some((p) => pathname.startsWith(p)) ? 'bg-gold text-[#0F2438]' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}>
          <l.icon size={18} /><span className="flex-1">{l.label}</span>
          {badges[l.badge] > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#DC2626] px-1.5 text-[11px] font-bold text-white" aria-label={l.badge === 'messages' ? `${badges[l.badge]} unread` : l.badge === 'marking' ? `${badges[l.badge]} to mark` : `${badges[l.badge]} new`}>{badges[l.badge]}</span>}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="flex min-h-screen bg-canvas">
      <a href="#portal-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">Skip to content</a>
      <aside className="grain sticky top-0 hidden print:!hidden h-screen w-64 shrink-0 flex-col overflow-hidden bg-royal-night p-5 text-white lg:flex">
        <div className="stripes absolute inset-0 [--stripe:0.05]" />
        <div className="relative z-[2] flex h-full flex-col">
          <Link to="/" className="flex items-center gap-3">
            <Crest className="h-12" />
            <span className="leading-tight"><span className="block font-serif text-lg font-bold">Edubridge</span><span className="block text-[12px] text-gold-bright">{L(en, fr)}</span></span>
          </Link>
          <div className="mt-6 flex-1 overflow-y-auto">{nav}</div>
          <p className="mt-6 rounded-2xl bg-white/5 p-3 text-[12px] leading-relaxed text-white/60">
            <span className="font-semibold text-gold-bright">{L('Safeguarding', 'Protection')}:</span> {L('Concerns about a learner’s safety? Email the school straight away.', 'Une inquiétude pour la sécurité d’un élève ? Écrivez à l’école immédiatement.')}
          </p>
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-royal-night/70" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-royal-night p-5 text-white shadow-pop">
            <div className="mb-6 flex items-center justify-between"><Crest className="h-11" /><button onClick={() => setOpen(false)} aria-label="Close menu" className="grid h-10 w-10 place-items-center rounded-full bg-white/10"><X size={18} /></button></div>
            {nav}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 print:hidden border-b border-line bg-canvas/85 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button className="relative grid h-10 w-10 place-items-center rounded-full border border-line lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={18} />{unread + fresh + toMark > 0 && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-[#DC2626]" />}</button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-royal-ink">{user.name}</p>
              <p className="truncate text-[12px] text-ink-muted">{L(en, fr)}</p>
            </div>
            <LangSwitch onChange={saveLang} />
            <button type="button" onClick={() => setTheme(dark ? 'light' : 'dark')} className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-royal-ink" aria-label={dark ? 'Light theme' : 'Dark theme'} title={dark ? 'Light theme' : 'Dark theme'}>
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button type="button" onClick={out} className="btn-outline btn-sm !px-3" title={L('Sign out', 'Se déconnecter')}><LogOut size={15} /><span className="hidden sm:inline">{L('Sign out', 'Se déconnecter')}</span></button>
          </div>
        </header>
        <main id="portal-main" className="flex-1 px-4 py-8 sm:px-6 lg:px-10">{children || <Outlet />}</main>
      </div>
    </div>
  )
}
