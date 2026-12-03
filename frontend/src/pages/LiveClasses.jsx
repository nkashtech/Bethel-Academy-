import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, GraduationCap, KeyRound, Presentation, ShieldCheck, Users } from 'lucide-react'
import api from '../services/api'
import { photos } from '../content/site'
import { PageHero, Reveal, SectionHead } from '../components/ui'
import { useLang } from '../portal/lang'
import { sastDay, slot } from '../portal/time'
import { StateBadge, phaseLabel } from '../portal/ui'

const PORTALS = [
  { icon: GraduationCap, en: 'Learner', fr: 'Élève', text: 'Join live classes, see your timetable and attendance.', textFr: 'Cours en direct, emploi du temps, présences.' },
  { icon: Users, en: 'Parent', fr: 'Parent', text: "Follow your children's classes and published registers.", textFr: 'Suivez les cours et présences de vos enfants.' },
  { icon: Presentation, en: 'Teacher', fr: 'Enseignant', text: 'Plan lessons, host the live room, publish registers.', textFr: 'Planifiez, animez, publiez les registres.' },
  { icon: ShieldCheck, en: 'Admin & Safeguarding', fr: 'Admin et protection', text: 'Master timetable, people and attendance oversight.', textFr: 'Emploi du temps général, personnes, présences.' },
]

// What is on now and this week, open to visitors. Codes are not shown here: learners join from their portal.
export default function LiveClasses() {
  const { L, lang } = useLang()
  const [classes, setClasses] = useState(null)
  useEffect(() => {
    const load = () => api.get('/live/public').then(({ data }) => setClasses(data.classes)).catch(() => setClasses([]))
    load()
    const id = setInterval(load, 60000)
    return () => clearInterval(id)
  }, [])
  const now = (classes || []).filter((c) => c.state === 'live' || c.state === 'waiting')
  const later = (classes || []).filter((c) => c.state === 'scheduled').slice(0, 12)

  return (
    <>
      <PageHero eyebrow="Edubridge live" title="Interactive Live Classes, Rooted in Faith & Excellence" subtitle="Daily live lessons from Grade R to IGCSE, taught by BHGA educators. Raise a hand, answer a poll, follow the captions, or join on low data." crumb="Live Classes" photo={photos.girlLaptop}>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/join" className="btn-gold"><KeyRound size={16} />Join with a class code</Link>
          <Link to="/login" className="btn-outline-light">Sign in to Edubridge</Link>
        </div>
      </PageHero>

      <section className="wrap py-20">
        <SectionHead eyebrow="On air" title={L('Live and upcoming classes', 'Cours en direct et à venir')}>All times are South African Standard Time (SAST, UTC+2).</SectionHead>
        {classes === null ? <p className="mt-8 text-ink-muted">Loading…</p> : (
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="font-serif text-2xl font-semibold text-royal-ink">{L('Happening now', 'En ce moment')}</h3>
              <ul className="mt-4 space-y-3">
                {!now.length && <li className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-ink-muted">{L('No class is live right now.', 'Aucun cours en direct.')}</li>}
                {now.map((c, i) => (
                  <Reveal as="li" key={c.id} delay={i * 60} className="rounded-3xl bg-royal p-5 text-white shadow-pop">
                    <div className="flex flex-wrap items-center gap-2"><StateBadge state={c.state} /><span className="text-[13px] text-white/70">{slot(c, lang)}</span></div>
                    <p className="mt-2 text-[12px] font-semibold uppercase tracking-wider text-gold-bright">{c.subject}{c.syllabusCode ? ` ${c.syllabusCode}` : ''} · {phaseLabel(c.phase)}</p>
                    <p className="font-serif text-2xl font-semibold">{c.title}</p>
                    <p className="text-[14px] text-white/70">{c.teacher?.name}</p>
                  </Reveal>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-serif text-2xl font-semibold text-royal-ink">{L('Coming up this week', 'Cette semaine')}</h3>
              <ul className="mt-4 divide-y divide-line rounded-3xl border border-line bg-surface">
                {!later.length && <li className="px-4 py-8 text-center text-ink-muted">{L('The timetable for this week is being prepared.', 'Emploi du temps en préparation.')}</li>}
                {later.map((c) => (
                  <li key={c.id} className="flex items-center gap-4 px-5 py-3.5">
                    <span className="w-28 shrink-0 text-[13px] text-ink-muted">{sastDay(c.startsAt, lang)}<br />{slot(c, lang).split(' SAST')[0]}</span>
                    <span className="min-w-0 flex-1"><span className="block text-[12px] font-semibold uppercase tracking-wider text-gold-deep">{c.subject}{c.syllabusCode ? ` ${c.syllabusCode}` : ''}</span><span className="block truncate font-semibold text-royal-ink">{c.title}</span><span className="block text-[12px] text-ink-muted">{phaseLabel(c.phase)} · {c.teacher?.name}</span></span>
                    <StateBadge state={c.state} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      <section className="bg-surface py-20">
        <div className="wrap">
          <SectionHead eyebrow="Edubridge portals" title="One platform, four portals" center />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PORTALS.map((p, i) => (
              <Reveal key={p.en} delay={i * 70}>
                <Link to="/login" className="spotlight group flex h-full flex-col rounded-[2rem] border border-line bg-canvas p-7 transition duration-500 ease-premium hover:-translate-y-1 hover:shadow-pop">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-royal text-gold"><p.icon size={26} /></span>
                  <h3 className="mt-5 font-serif text-2xl font-semibold text-royal-ink">{L(p.en, p.fr)}</h3>
                  <p className="mt-1 flex-1 text-ink-soft">{L(p.text, p.textFr)}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-gold-deep">{L('Sign in', 'Se connecter')}<ArrowRight size={15} /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
