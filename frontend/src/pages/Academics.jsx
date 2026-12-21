import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, FlaskConical, GraduationCap, Shapes } from 'lucide-react'
import { pathways } from '../content/site'
import { CtaBand, PageHero, Reveal } from '../components/ui'

const streamIcons = { Sciences: 'bg-royal text-white', Commercials: 'bg-gold text-royal-night', 'Humanities & IT': 'bg-royal-night text-white' }

// Where the pathway photos were: a coloured panel with the pathway's number, icon, grades and monthly fee.
const PANEL = [
  { Icon: Shapes, tone: 'bg-royal text-white', chip: 'bg-gold text-royal-night', ring: 'border-white/15' },
  { Icon: BookOpen, tone: 'bg-gradient-to-br from-gold-bright via-gold to-gold-deep text-royal-night', chip: 'bg-royal-night text-gold-bright', ring: 'border-royal-night/15' },
  { Icon: FlaskConical, tone: 'bg-royal-night text-white', chip: 'bg-gold text-royal-night', ring: 'border-white/15' },
]
function PathwayPanel({ p, i }) {
  const { Icon: PIcon, tone, chip, ring } = PANEL[i % PANEL.length]
  return (
    <Reveal from="clip" className={`relative overflow-hidden rounded-[2.5rem] p-8 shadow-pop sm:p-10 ${tone}`}>
      <div className="stripes absolute inset-0 [--stripe:0.14]" aria-hidden="true" />
      <div className={`absolute -right-16 -top-16 h-64 w-64 rounded-full border ${ring}`} aria-hidden="true" />
      <div className={`absolute -right-6 -top-6 h-40 w-40 rounded-full border border-dashed ${ring}`} aria-hidden="true" />
      <div className="relative flex items-start justify-between gap-4">
        <span className={`grid h-16 w-16 place-items-center rounded-2xl ${chip}`}><PIcon size={30} strokeWidth={1.7} /></span>
        <span className="font-serif text-7xl font-bold leading-none opacity-30">0{i + 1}</span>
      </div>
      <p className="relative mt-10 text-[12px] font-bold uppercase tracking-[0.18em] opacity-75">{p.stage || 'Pathway'}</p>
      <p className="relative mt-1 font-serif text-3xl font-semibold leading-tight sm:text-4xl">{p.grades}</p>
      <p className={`relative mt-6 inline-flex rounded-full px-4 py-1.5 text-[14px] font-bold ${chip}`}>{p.fee}/month</p>
    </Reveal>
  )
}

export default function Academics() {
  const igcse = pathways[3]
  return (
    <>
      <PageHero eyebrow="Academics & Curriculum" title="Academic Programs & Subject Streams (Grades R – 10)" subtitle="Cambridge-Aligned Instruction from Early Learning to IGCSE Foundation" crumb="Academics & Programs" icon={BookOpen}>
        <div className="mt-8 flex flex-wrap gap-2">
          {pathways.map((p) => (
            <a key={p.id} href={`#${p.id}`} className="rounded-full border border-white/25 px-4 py-2 text-[13px] font-semibold text-white/90 transition hover:border-gold hover:bg-gold hover:text-royal-night">{p.short}</a>
          ))}
        </div>
      </PageHero>

      <div className="py-12 sm:py-20">
        {pathways.slice(0, 3).map((p, i) => (
          <section key={p.id} id={p.id} className="wrap py-10">
            <Reveal from={i % 2 ? 'right' : 'left'} className={`grid items-center gap-10 ${i % 2 ? 'lg:grid-cols-[1.2fr_0.8fr] lg:[&>*:first-child]:order-2' : 'lg:grid-cols-[0.8fr_1.2fr]'}`}>
              <PathwayPanel p={p} i={i} />
              <div>
                <p className="eyebrow"><span className="h-px w-6 bg-current" />{p.stage || 'Pathway'} · {p.fee}/month</p>
                <h2 className="h-section mt-3">{p.phase}</h2>
                <p className="mt-1 font-serif text-2xl italic text-gold-deep">{p.grades}</p>
                <p className="lead mt-5">{p.intro}</p>
                {p.lists.map((l) => (
                  <div key={l.label} className="mt-7">
                    <h3 className="font-sans text-[13px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{l.label}</h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {l.items.map((s) => <span key={s} className="rounded-full border border-royal/15 bg-royal-soft px-4 py-2 text-[14px] font-medium text-royal-ink">{s}</span>)}
                    </div>
                  </div>
                ))}
                <div className="mt-7 rounded-2xl border-l-4 border-gold bg-gold-cream p-5">
                  <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-gold-deep">{p.format.label}</p>
                  <p className="mt-1 text-ink-soft">{p.format.text}</p>
                </div>
              </div>
            </Reveal>
          </section>
        ))}
      </div>

      {/* IGCSE */}
      <section id={igcse.id} className="relative overflow-hidden bg-royal-night py-24 text-white">
        <div className="stripes absolute right-0 top-0 h-full w-1/2 [--stripe:0.1] [mask-image:linear-gradient(to_left,black,transparent)]" />
        <div className="wrap relative">
          <Reveal className="max-w-3xl">
            <p className="eyebrow-light"><span className="h-px w-6 bg-current" />Grade 10 · IGCSE Year 1 · {igcse.fee}/month</p>
            <h2 className="mt-3 font-serif text-4xl font-semibold leading-[1.05] sm:text-6xl">IGCSE Phase (Grade 10)</h2>
            <p className="mt-5 text-lg text-white/75">{igcse.intro}</p>
          </Reveal>

          <div className="mt-14 grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
            <Reveal className="rounded-[2rem] bg-gold p-8 text-royal-night">
              <GraduationCap size={34} />
              <h3 className="mt-5 font-serif text-3xl font-semibold">Compulsory Core Subjects</h3>
              <ul className="mt-5 space-y-3">
                {igcse.lists[0].items.map((s) => <li key={s} className="rounded-2xl bg-white/50 px-5 py-4 text-lg font-semibold">{s}</li>)}
              </ul>
            </Reveal>
            <Reveal delay={100} className="rounded-[2rem] border border-white/10 bg-white/[0.06] p-8">
              <h3 className="font-serif text-3xl font-semibold">Elective Streams &amp; Available Subjects</h3>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {igcse.streams.map((s) => (
                  <div key={s.name} className="rounded-2xl bg-surface p-5 text-royal-ink">
                    <span className={`inline-block rounded-full px-3 py-1 text-[12px] font-bold ${streamIcons[s.name]}`}>{s.name}</span>
                    <ul className="mt-4 space-y-2 text-[15px] font-medium">
                      {s.items.map((x) => <li key={x} className="border-b border-line pb-2 last:border-0">{x}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>

          {/* The two-year IGCSE course: Year 1 with BHGA, board exams at the end of Grade 11. */}
          <Reveal className="mt-6 rounded-[2rem] border border-gold/40 bg-gradient-to-br from-royal to-royal-deep p-8 sm:p-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h3 className="font-serif text-3xl font-semibold">The 2-Year Cambridge IGCSE Course</h3>
              <Link to="/exam-guide#stages" className="btn-gold btn-sm">Board exam stages <ArrowRight size={16} /></Link>
            </div>
            <ol className="relative mt-8 grid gap-4 md:grid-cols-2">
              <div aria-hidden="true" className="absolute left-1/2 top-1/2 hidden h-0.5 w-10 -translate-x-1/2 bg-gold md:block" />
              <li className="rounded-2xl bg-white/[0.08] p-6 ring-1 ring-gold/60">
                <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-gold-bright">Year 1 · With BHGA</p>
                <p className="mt-1 font-serif text-4xl font-bold">Grade 10</p>
                <p className="mt-2 text-white/80">Core syllabus theory across the learner's selected subject package.</p>
              </li>
              <li className="rounded-2xl bg-white/[0.04] p-6 ring-1 ring-white/15">
                <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-gold-bright">Year 2 · Board exams</p>
                <p className="mt-1 font-serif text-4xl font-bold">Grade 11</p>
                <p className="mt-2 text-white/80">IGCSE board exams, written as a Private Candidate at an accredited Cambridge centre.</p>
              </li>
            </ol>
          </Reveal>
        </div>
      </section>

      <CtaBand />
    </>
  )
}
