import { Suspense, lazy, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import { smoothTo } from './components/Effects'
import { RequireAuth } from './portal/auth'

// Each page after the home page is its own download.
function page(load) {
  return lazy(() => load().catch((err) => {
    // After a deploy the old file names are gone: reload once to pick up the new ones.
    if (sessionStorage.getItem('chunkRetry')) throw err
    sessionStorage.setItem('chunkRetry', '1')
    window.location.reload()
    return new Promise(() => {})
  }))
}

const About = page(() => import('./pages/About'))
const Academics = page(() => import('./pages/Academics'))
const ExamGuide = page(() => import('./pages/ExamGuide'))
const Fees = page(() => import('./pages/Fees'))
const Edubridge = page(() => import('./pages/Edubridge'))
const Admissions = page(() => import('./pages/Admissions'))
const Admin = page(() => import('./pages/Admin'))
const NotFound = page(() => import('./pages/NotFound'))
const LiveClasses = page(() => import('./pages/LiveClasses'))
const PortalLayout = page(() => import('./portal/PortalLayout'))
const PortalHome = page(() => import('./pages/portal/Home'))
const Timetable = page(() => import('./pages/portal/Timetable'))
const Classes = page(() => import('./pages/portal/Classes'))
const Attendance = page(() => import('./pages/portal/Attendance'))
const People = page(() => import('./pages/portal/People'))
const PortalAdmissions = page(() => import('./pages/portal/Admissions'))
const Settings = page(() => import('./pages/portal/Settings'))
const Messages = page(() => import('./pages/portal/Messages'))
const Join = page(() => import('./pages/portal/Join'))
const Library = page(() => import('./pages/portal/Library'))
const Homework = page(() => import('./pages/portal/Homework'))
const HomeworkDetail = page(() => import('./pages/portal/Homework').then((m) => ({ default: m.HomeworkDetail })))
const Marking = page(() => import('./pages/portal/Marking'))
const Gradebook = page(() => import('./pages/portal/Gradebook'))
const Quizzes = page(() => import('./pages/portal/Quizzes'))
const Quiz = page(() => import('./pages/portal/Quizzes').then((m) => ({ default: m.Quiz })))
const Progress = page(() => import('./pages/portal/Progress'))
const LearningStudio = page(() => import('./pages/portal/LearningStudio'))
const LessonStudio = page(() => import('./pages/portal/LessonStudio'))
const LiveRoom = page(() => import('./live/LiveRoom'))
const Transcript = page(() => import('./pages/portal/Transcript'))
const Login = page(() => import('./pages/portal/Auth').then((m) => ({ default: m.Login })))
const Register = page(() => import('./pages/portal/Auth').then((m) => ({ default: m.Register })))
const Forgot = page(() => import('./pages/portal/Auth').then((m) => ({ default: m.Forgot })))
const Reset = page(() => import('./pages/portal/Auth').then((m) => ({ default: m.Reset })))

const TITLES = {
  '/': 'Bethel House of God Academy',
  '/about': 'About Us',
  '/academics': 'Academics & Programs',
  '/exam-guide': 'Private Candidate & Exam Guide',
  '/fees': 'Tuition & Fees',
  '/edubridge': 'Edubridge E-Learning',
  '/admissions': 'Admissions & Contact',
  '/admin': 'Submissions',
  '/live': 'Live Classes',
  '/login': 'Sign in',
  '/register': 'Create an account',
  '/forgot-password': 'Forgot your password',
  '/reset-password': 'Choose a new password',
  '/join': 'Join a live class',
  '/portal': 'Edubridge',
}

function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    sessionStorage.removeItem('chunkRetry')
    // The intro only plays on the public website; the portal and the admissions inbox must always scroll.
    if (/^\/(admin|portal|login|register|forgot-password|reset-password|join)(\/|$)/.test(pathname)) document.documentElement.classList.remove('intro-on')
    const t = TITLES[pathname] || (pathname.startsWith('/portal') ? 'Edubridge' : pathname.startsWith('/join') ? 'Join a live class' : null)
    document.title = t && pathname !== '/' ? `${t} | BHGA` : 'Bethel House of God Academy | Real Christian Values, Real life Education'
    if (hash) {
      // The page may still be loading: try for a moment until the section exists.
      let tries = 0
      const go = () => {
        const el = document.getElementById(hash.slice(1))
        // Wait a frame after the section appears so the page above it has its full height.
        if (el) requestAnimationFrame(() => requestAnimationFrame(() => smoothTo(el)))
        else if (tries++ < 20) setTimeout(go, 50)
      }
      go()
    } else {
      window.__lenis?.scrollTo(0, { immediate: true, force: true })
      window.scrollTo(0, 0)
    }
  }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <>
      <ScrollManager />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<Lazy><About /></Lazy>} />
          <Route path="academics" element={<Lazy><Academics /></Lazy>} />
          <Route path="exam-guide" element={<Lazy><ExamGuide /></Lazy>} />
          <Route path="fees" element={<Lazy><Fees /></Lazy>} />
          <Route path="edubridge" element={<Lazy><Edubridge /></Lazy>} />
          <Route path="admissions" element={<Lazy><Admissions /></Lazy>} />
          <Route path="live" element={<Lazy><LiveClasses /></Lazy>} />
          <Route path="*" element={<Lazy><NotFound /></Lazy>} />
        </Route>
        <Route path="admin" element={<Lazy><Admin /></Lazy>} />
        <Route path="login" element={<Lazy><Login /></Lazy>} />
        <Route path="register" element={<Lazy><Register /></Lazy>} />
        <Route path="forgot-password" element={<Lazy><Forgot /></Lazy>} />
        <Route path="reset-password" element={<Lazy><Reset /></Lazy>} />
        <Route path="join" element={<Lazy><Join /></Lazy>} />
        <Route path="join/:code" element={<Lazy><Join /></Lazy>} />
        <Route path="portal/room/:id" element={<RequireAuth roles={['LEARNER', 'TEACHER', 'ADMIN']}><Lazy><LiveRoom /></Lazy></RequireAuth>} />
        <Route path="portal" element={<RequireAuth><Lazy><PortalLayout /></Lazy></RequireAuth>}>
          <Route index element={<Lazy><PortalHome /></Lazy>} />
          <Route path="timetable" element={<Lazy><Timetable /></Lazy>} />
          <Route path="settings" element={<Lazy><Settings /></Lazy>} />
          <Route path="messages" element={<Lazy><Messages /></Lazy>} />
          <Route path="recordings" element={<Lazy><Library kind="RECORDING" /></Lazy>} />
          <Route path="study-packs" element={<Lazy><Library kind="STUDY_PACK" /></Lazy>} />
          <Route path="past-papers" element={<Lazy><Library kind="PAST_PAPER" /></Lazy>} />
          <Route path="homework" element={<RequireAuth roles={['LEARNER', 'TEACHER', 'ADMIN']}><Lazy><Homework /></Lazy></RequireAuth>} />
          <Route path="homework/:id" element={<RequireAuth roles={['LEARNER', 'TEACHER', 'ADMIN']}><Lazy><HomeworkDetail /></Lazy></RequireAuth>} />
          <Route path="quizzes" element={<RequireAuth roles={['LEARNER', 'TEACHER', 'ADMIN']}><Lazy><Quizzes /></Lazy></RequireAuth>} />
          <Route path="quizzes/:id" element={<RequireAuth roles={['LEARNER', 'TEACHER', 'ADMIN']}><Lazy><Quiz /></Lazy></RequireAuth>} />
          <Route path="studio" element={<Lazy><LearningStudio /></Lazy>} />
          <Route path="studio/:id" element={<Lazy><LearningStudio /></Lazy>} />
          <Route path="lesson-studio" element={<RequireAuth roles={['TEACHER', 'ADMIN']}><Lazy><LessonStudio /></Lazy></RequireAuth>} />
          <Route path="lesson-studio/:id" element={<RequireAuth roles={['TEACHER', 'ADMIN']}><Lazy><LessonStudio /></Lazy></RequireAuth>} />
          <Route path="progress" element={<Lazy><Progress /></Lazy>} />
          <Route path="transcript/:id" element={<Lazy><Transcript /></Lazy>} />
          <Route path="marking" element={<RequireAuth roles={['TEACHER', 'ADMIN']}><Lazy><Marking /></Lazy></RequireAuth>} />
          <Route path="gradebook" element={<RequireAuth roles={['TEACHER', 'ADMIN']}><Lazy><Gradebook /></Lazy></RequireAuth>} />
          <Route path="classes" element={<RequireAuth roles={['TEACHER', 'ADMIN']}><Lazy><Classes /></Lazy></RequireAuth>} />
          <Route path="attendance" element={<RequireAuth roles={['TEACHER', 'ADMIN']}><Lazy><Attendance /></Lazy></RequireAuth>} />
          <Route path="attendance/:id" element={<RequireAuth roles={['TEACHER', 'ADMIN']}><Lazy><Attendance /></Lazy></RequireAuth>} />
          <Route path="people" element={<RequireAuth roles={['ADMIN']}><Lazy><People /></Lazy></RequireAuth>} />
          <Route path="admissions" element={<RequireAuth roles={['ADMIN']}><Lazy><PortalAdmissions /></Lazy></RequireAuth>} />
        </Route>
      </Routes>
    </>
  )
}

function Lazy({ children }) {
  return <Suspense fallback={<div className="grid min-h-[60vh] place-items-center" role="status" aria-label="Loading"><span className="h-10 w-10 animate-spin rounded-full border-4 border-gold/25 border-t-gold" /></div>}>{children}</Suspense>
}
