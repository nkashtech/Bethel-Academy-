import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, useLang } from '../../portal/lang'
import { sastDay } from '../../portal/time'
import { Empty, phaseLabel } from '../../portal/ui'
import { Meter, Segmented } from '../../portal/kit'
import { EXPLORERS, Explorer, LabBench } from '../../portal/studio/explorers'
import LessonPlayer from '../../portal/studio/LessonPlayer'

// Experience points: learners earn them once per activity; staff and parents look around without scoring.
function useProgress() {
  const { user } = useAuth()
  const { L } = useLang()
  const [p, setP] = useState(null)
  useEffect(() => { portalApi.get('/studio/progress').then(({ data }) => setP(data)).catch(() => setP({ xp: 0, level: 1, nextLevelAt: 50, completed: [] })) }, [])
  const award = async (key) => {
    if (user.role !== 'LEARNER' || p?.completed.includes(key)) return
    try {
      const { data } = await portalApi.post('/studio/progress', { key })
      if (data.awarded) toast.success(L(`+${data.awarded} XP`, `+${data.awarded} XP`), { icon: '✨' })
      if (p && data.level > p.level) toast.success(L(`Level ${data.level}! Keep going.`, `Niveau ${data.level} ! Continuez.`), { icon: '🏅' })
      setP(data)
    } catch (err) { toast.error(portalError(err)) }
  }
  return [p, award]
}

function XpBar({ p }) {
  const { L } = useLang()
  if (!p) return null
  const prev = [0, 50, 150, 300, 500, 800, 1200][p.level - 1] || 0
  const pct = p.nextLevelAt ? Math.round(((p.xp - prev) / (p.nextLevelAt - prev)) * 100) : 100
  return (
    <div className="flex min-w-[15rem] items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold font-serif text-xl font-bold text-[#0F2438]" title={L('Level', 'Niveau')}>{p.level}</span>
      <div className="flex-1">
        <p className="flex justify-between text-[13px] font-semibold text-royal-ink"><span>✨ {p.xp} XP</span><span className="text-ink-muted">{p.nextLevelAt ? L(`next level at ${p.nextLevelAt}`, `niveau suivant à ${p.nextLevelAt}`) : L('top level', 'niveau max')}</span></p>
        <div className="mt-1.5"><Meter value={pct} label={L('Progress to next level', 'Progression')} /></div>
      </div>
    </div>
  )
}

export default function LearningStudio() {
  const { id } = useParams()
  return id ? <OneLesson id={id} /> : <Studio />
}

function Studio() {
  const { user } = useAuth()
  const { L, lang } = useLang()
  const [params, setParams] = useSearchParams()
  const [p, award] = useProgress()
  const [lessons, setLessons] = useState(null)
  const [subject, setSubject] = useState('')
  const tab = params.get('tab') || 'lessons'
  const open = EXPLORERS.find((e) => e.id === params.get('explore'))
  useEffect(() => { portalApi.get('/studio/lessons').then(({ data }) => setLessons(data.lessons.filter((l) => l.published))).catch((err) => { toast.error(portalError(err)); setLessons([]) }) }, [])
  const done = new Set(p?.completed || [])
  const subjects = [...new Set(EXPLORERS.map((e) => e.subject))]
  const setTab = (t) => setParams(t === 'lessons' ? {} : { tab: t })

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Bi en="Learning Studio" fr="Studio d'apprentissage" className="font-serif text-4xl font-semibold text-royal-ink" />
          <p className="mt-2 max-w-2xl text-[15px] text-ink-soft">{L('Interactive lessons from your teachers, visual explorers you can play with, and a lab bench. Earn experience points as you learn.', 'Leçons interactives, explorateurs visuels et paillasse. Gagnez des points en apprenant.')}</p>
        </div>
        {user.role === 'LEARNER' && <XpBar p={p} />}
      </div>
      <Segmented className="mb-6" value={tab} onChange={setTab} options={[['lessons', L('From your teachers', 'De vos enseignants')], ['explore', L('Visual explorers', 'Explorateurs visuels')], ['lab', L('Lab bench', 'Paillasse')]]} />

      {tab === 'lessons' && (lessons === null ? <p className="text-ink-muted">Loading…</p> : lessons.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {lessons.map((l) => {
            const finished = done.has(`lesson:${l.id}:done`)
            return (
              <Link key={l.id} to={`/portal/studio/${l.id}`} className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-gold">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[12px]"><span className="rounded-full bg-gold-soft px-3 py-0.5 font-bold text-gold-deep">{l.subject}{l.syllabusCode ? ` ${l.syllabusCode}` : ''}</span>{finished && <span className="font-bold text-[#15803D]">✓ {L('Done', 'Terminé')}</span>}</div>
                  <h3 className="mt-3 font-serif text-2xl font-semibold leading-snug text-royal-ink">{l.title}</h3>
                  {l.outcomes[0] && <p className="mt-1 line-clamp-2 text-[14px] text-ink-soft">{l.outcomes[0]}</p>}
                </div>
                <p className="border-t border-line pt-3 text-[12px] text-ink-muted">{l.teacher?.name} · {l.blocks.length} {L('steps', 'étapes')} · {l.cards.length} {L('cards', 'cartes')} · {l.practice.length} {L('practice', 'exercices')}{user.role !== 'LEARNER' ? ` · ${phaseLabel(l.phase)}` : ''} · {sastDay(l.updatedAt, lang)}</p>
              </Link>
            )
          })}
        </div>
      ) : <Empty>{L('Your teachers have not published any studio lessons yet. Try the visual explorers meanwhile.', 'Pas encore de leçons publiées. Essayez les explorateurs visuels.')}</Empty>)}

      {tab === 'explore' && (
        open ? (
          <>
            <button type="button" onClick={() => setParams({ tab: 'explore' })} className="mb-4 inline-flex items-center gap-1 text-[14px] font-semibold text-royal-text hover:underline"><ArrowLeft size={15} />{L('All explorers', 'Tous les explorateurs')}</button>
            <Explorer key={open.id} e={open} onRight={() => award(`explore:${open.id}`)} />
          </>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <select className="input !w-auto !py-2" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label={L('Subject', 'Matière')}><option value="">{L('All subjects', 'Toutes les matières')}</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select>
              <p className="text-[13px] text-ink-muted">{EXPLORERS.filter((e) => done.has(`explore:${e.id}`)).length} / {EXPLORERS.length} {L('explored', 'explorés')}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {EXPLORERS.filter((e) => !subject || e.subject === subject).map((e) => (
                <button key={e.id} type="button" onClick={() => setParams({ tab: 'explore', explore: e.id })} className="rounded-3xl border border-line bg-surface p-5 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-gold">
                  <p className="flex items-center justify-between text-[12px] font-bold text-gold-deep"><span>{e.tool}</span>{done.has(`explore:${e.id}`) && <span className="text-[#15803D]">✓</span>}</p>
                  <p className="mt-2 font-serif text-xl font-semibold leading-snug text-royal-ink">{e.title}</p>
                  <p className="mt-1 text-[13px] text-ink-muted">{e.subject} · {e.grade}</p>
                </button>
              ))}
            </div>
          </>
        )
      )}

      {tab === 'lab' && <LabBench onTrial={() => award('lab:trial')} />}
      {user.role !== 'LEARNER' && <p className="mt-6 flex items-center gap-2 text-[13px] text-ink-muted"><Sparkles size={15} className="text-gold-deep" />{L('You are viewing as staff: experience points are only kept for learners.', 'Vue enseignant : les points ne sont gardés que pour les élèves.')}</p>}
    </>
  )
}

function OneLesson({ id }) {
  const { user } = useAuth()
  const { L } = useLang()
  const navigate = useNavigate()
  const [p, award] = useProgress()
  const [lesson, setLesson] = useState(null)
  useEffect(() => { portalApi.get(`/studio/lessons/${id}`).then(({ data }) => setLesson(data.lesson)).catch((err) => { toast.error(portalError(err)); navigate('/portal/studio') }) }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!lesson) return <p className="text-ink-muted">Loading…</p>
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link to="/portal/studio" className="inline-flex items-center gap-1 text-[14px] font-semibold text-royal-text hover:underline"><ArrowLeft size={15} />{L('Learning Studio', "Studio d'apprentissage")}</Link>
        {user.role === 'LEARNER' && <XpBar p={p} />}
        {lesson.mine && <Link to={`/portal/lesson-studio/${lesson.id}`} className="btn-outline btn-sm">{L('Edit in Lesson Studio', 'Modifier')}</Link>}
      </div>
      <LessonPlayer lesson={lesson} award={award} />
    </>
  )
}
