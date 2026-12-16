import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AlertTriangle, ArrowRight, CalendarClock, ClipboardCheck, GraduationCap, Inbox, MailWarning, RefreshCw, UserRoundX } from 'lucide-react'
import { portalApi, portalError } from '../../services/api'
import { useLang } from '../../portal/lang'
import { sastDay, sastLong, slot } from '../../portal/time'
import { ClassRow, Empty, JoinButton, Panel, StateBadge, phaseLabel } from '../../portal/ui'

// The admin's dashboard: the whole school on one page, with what needs doing first.
const profile = (id) => `/portal/people?open=${id}`
const ago = (d, L) => {
  if (!d) return L('never', 'jamais')
  const days = Math.floor((Date.now() - new Date(d)) / 86400000)
  return days < 1 ? L('today', 'aujourd’hui') : days === 1 ? L('yesterday', 'hier') : L(`${days} days ago`, `il y a ${days} j`)
}

function Tile({ to, label, value, hint, tone }) {
  const body = (
    <div className={`h-full rounded-2xl border bg-surface p-5 shadow-soft transition ${to ? 'hover:-translate-y-0.5 hover:border-royal/40' : ''} ${tone === 'alert' ? 'border-[#F59E0B]/60' : 'border-line'}`}>
      <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
      <p className={`mt-2 font-serif text-4xl font-semibold ${tone === 'gold' ? 'text-gold-deep' : 'text-royal-ink'}`}>{value ?? '—'}</p>
      {hint && <p className="mt-1 text-[13px] text-ink-muted">{hint}</p>}
    </div>
  )
  return to ? <Link to={to} className="block">{body}</Link> : body
}

// One horizontal bar: a single measure, so one colour and the value written beside it in ordinary text.
function Bar({ label, value, max, text, marker, title }) {
  const w = max ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <div className="grid grid-cols-[9rem_1fr_4.5rem] items-center gap-3 py-1.5 text-[13px]" title={title}>
      <span className="truncate text-ink-soft">{label}</span>
      <span className="relative h-3 rounded-full bg-canvas">
        {value !== null && <span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-royal" style={{ width: `${w}%`, minWidth: value ? 4 : 0 }} />}
        {marker !== undefined && <span className="absolute -inset-y-1 w-px bg-ink-muted" style={{ left: `${marker}%` }} aria-hidden="true" />}
      </span>
      <span className="text-right font-semibold text-royal-ink">{text}</span>
    </div>
  )
}

function Attention({ icon: Icon, children, to, action }) {
  return (
    <li className="flex items-start gap-3 rounded-2xl bg-canvas px-4 py-3">
      <Icon size={18} className="mt-0.5 shrink-0 text-gold-deep" />
      <span className="flex-1 text-[14px] text-ink">{children}</span>
      {to && <Link to={to} className="shrink-0 text-[13px] font-semibold text-royal-text hover:underline">{action}</Link>}
    </li>
  )
}

export default function AdminHome({ d }) {
  const { L, lang } = useLang()
  const [o, setO] = useState(null)
  const load = () => portalApi.get('/overview').then(({ data }) => setO(data)).catch((err) => toast.error(portalError(err)))
  useEffect(() => { load() }, [])

  const header = (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-gold-deep">{sastLong(new Date(), lang)}</p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-royal-ink sm:text-5xl">{L('Administrative workspace', 'Espace administratif')}</h1>
      </div>
      <button onClick={load} className="btn-outline btn-sm"><RefreshCw size={14} />{L('Refresh', 'Actualiser')}</button>
    </div>
  )
  if (!o) return <>{header}<p className="text-ink-muted">Loading…</p></>

  const { people: p, attendance: att, admissions: adm, classes: cls, teachers } = o
  const fresh = adm.byStatus.NEW + adm.enquiriesNew + adm.consultationsNew
  const maxGrade = Math.max(1, ...adm.byGrade.map((g) => g.applications))
  const todo = [
    adm.byStatus.NEW > 0 && <Attention key="new" icon={Inbox} to="/portal/admissions?status=NEW" action={L('Open', 'Ouvrir')}>{L(`${adm.byStatus.NEW} new application${adm.byStatus.NEW === 1 ? '' : 's'} to answer`, `${adm.byStatus.NEW} candidature(s) à traiter`)}{adm.enquiriesNew + adm.consultationsNew ? L(`, plus ${adm.enquiriesNew} enquir${adm.enquiriesNew === 1 ? 'y' : 'ies'} and ${adm.consultationsNew} consultation request${adm.consultationsNew === 1 ? '' : 's'}`, ` et ${adm.enquiriesNew + adm.consultationsNew} demande(s)`) : ''}.</Attention>,
    adm.waitingToEnrol > 0 && <Attention key="enrol" icon={GraduationCap} to="/portal/admissions?status=waiting" action={L('Enrol', 'Inscrire')}>{L(`${adm.waitingToEnrol} application${adm.waitingToEnrol === 1 ? ' is' : 's are'} waiting to be enrolled (${adm.byStatus.NEW} new, ${adm.byStatus.CONTACTED} contacted).`, `${adm.waitingToEnrol} candidature(s) à inscrire (${adm.byStatus.NEW} nouvelles, ${adm.byStatus.CONTACTED} contactées).`)}</Attention>,
    cls.unpublished.length > 0 && <Attention key="reg" icon={ClipboardCheck} to="/portal/attendance" action={L('Registers', 'Registres')}>{L(`${cls.unpublished.length} class register${cls.unpublished.length === 1 ? ' is' : 's are'} not published yet, so parents cannot see that attendance.`, `${cls.unpublished.length} registre(s) non publiés.`)}</Attention>,
    att.atRisk.length > 0 && <Attention key="risk" icon={AlertTriangle} to={profile(att.atRisk[0].id)} action={L('First one', 'Voir')}>{L(`${att.atRisk.length} learner${att.atRisk.length === 1 ? ' has' : 's have'} attended under ${att.atRiskThreshold}% of classes in the last 30 days (list below).`, `${att.atRisk.length} élève(s) sous ${att.atRiskThreshold} % de présence.`)}</Attention>,
    p.expiredCount > 0 && <Attention key="exp" icon={MailWarning} to={profile(p.expired[0].id)} action={L('Resend', 'Renvoyer')}>{L(`${p.expiredCount} invitation${p.expiredCount === 1 ? '' : 's'} expired before being used: ${p.expired.slice(0, 3).map((x) => x.name).join(', ')}${p.expiredCount > 3 ? '…' : ''}.`, `${p.expiredCount} invitation(s) expirée(s).`)}</Attention>,
    p.learnersWithoutParent > 0 && <Attention key="noparent" icon={UserRoundX} to="/portal/people?role=LEARNER" action={L('Learners', 'Élèves')}>{L(`${p.learnersWithoutParent} learner${p.learnersWithoutParent === 1 ? ' has' : 's have'} no parent account linked, so no parent follows their attendance.`, `${p.learnersWithoutParent} élève(s) sans compte parent.`)}</Attention>,
    cls.week.missed > 0 && <Attention key="missed" icon={CalendarClock} to="/portal/classes" action={L('Timetable', 'Emploi du temps')}>{L(`${cls.week.missed} class${cls.week.missed === 1 ? ' was' : 'es were'} scheduled this week but never started.`, `${cls.week.missed} cours non tenus cette semaine.`)}</Attention>,
  ].filter(Boolean)

  return (
    <>
      {header}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <Tile to="/portal/people?role=LEARNER" label={L('Learners', 'Élèves')} value={p.LEARNER} hint={L(`${p.PARENT} parent accounts`, `${p.PARENT} comptes parents`)} />
        <Tile to="/portal/people?role=TEACHER" label={L('Teachers', 'Enseignants')} value={p.TEACHER} hint={L(`${p.ADMIN} admin${p.ADMIN === 1 ? '' : 's'}`, `${p.ADMIN} admin(s)`)} />
        <Tile to="/portal/attendance" label={L('Attendance, 30 days', 'Présence, 30 j')} value={att.rate === null ? '—' : `${att.rate}%`} hint={L(`over ${att.classes} classes held`, `sur ${att.classes} cours`)} tone={att.rate !== null && att.rate < att.atRiskThreshold ? 'alert' : undefined} />
        <Tile to="/portal/admissions?status=NEW" label={L('New from the website', 'Nouveau sur le site')} value={fresh} hint={L(`${adm.thisWeek} application${adm.thisWeek === 1 ? '' : 's'} this week`, `${adm.thisWeek} cette semaine`)} tone={fresh ? 'gold' : undefined} />
        <Tile to="/portal/people?join=waiting" label={L('Waiting to join', 'En attente')} value={p.invited + p.expiredCount} hint={L(`${p.expiredCount} invitation${p.expiredCount === 1 ? '' : 's'} expired`, `${p.expiredCount} expirée(s)`)} tone={p.expiredCount ? 'alert' : undefined} />
        <Tile to="/portal/people?join=week" label={L('Signed in this week', 'Connectés cette semaine')} value={p.signedInWeek} hint={L(`of ${p.LEARNER + p.PARENT + p.TEACHER + p.ADMIN} active accounts`, `sur ${p.LEARNER + p.PARENT + p.TEACHER + p.ADMIN} comptes`)} />
      </div>

      <Panel title={L('Needs attention', 'À traiter')} className="mt-6">
        {todo.length ? <ul className="space-y-2">{todo}</ul> : <Empty>{L('Nothing waiting. Everything is up to date.', 'Rien en attente.')}</Empty>}
      </Panel>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title={L('Admissions', 'Admissions')} action={<Link to="/portal/admissions?status=NEW" className="btn-outline btn-sm">{L('Open inbox', 'Ouvrir')}<ArrowRight size={14} /></Link>}>
          <Link to="/portal/admissions?status=waiting" className="mb-3 flex items-center justify-between rounded-2xl border border-gold/60 bg-gold-cream px-4 py-3 transition hover:border-gold">
            <span className="text-[13px] font-semibold uppercase tracking-wider text-ink-soft">{L('Waiting to enrol', 'À inscrire')}</span>
            <span className="font-serif text-3xl font-semibold text-royal-ink">{adm.waitingToEnrol}</span>
          </Link>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label={L('Applications by stage', 'Candidatures par étape')}>
            {[['NEW', L('New', 'Nouvelles')], ['CONTACTED', L('Contacted', 'Contactées')], ['ENROLLED', L('Enrolled', 'Inscrites')], ['CLOSED', L('Closed', 'Closes')]].map(([k, label]) => (
              <li key={k}>
                <Link to={`/portal/admissions?status=${k}`} className="block rounded-2xl bg-canvas px-3 py-3 text-center transition hover:ring-2 hover:ring-gold">
                  <p className="font-serif text-3xl font-semibold text-royal-ink">{adm.byStatus[k]}</p>
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
                </Link>
              </li>
            ))}
          </ol>
          <h3 className="mt-5 text-[12px] font-bold uppercase tracking-wider text-ink-muted">{L('Applications by grade', 'Par classe')}</h3>
          {adm.byGrade.length ? adm.byGrade.map((g) => (
            <Bar key={g.grade} label={g.grade} value={g.applications} max={maxGrade} text={`${g.applications}`} title={L(`${g.grade}: ${g.applications} applications, ${g.enrolled} enrolled, ${g.open} open`, `${g.grade} : ${g.applications}`)} />
          )) : <Empty>{L('No applications yet.', 'Aucune candidature.')}</Empty>}
          {adm.latest.length > 0 && (
            <>
              <h3 className="mt-5 text-[12px] font-bold uppercase tracking-wider text-ink-muted">{L('Latest', 'Dernières')}</h3>
              <ul className="mt-1 divide-y divide-line text-[14px]">
                {adm.latest.map((x) => (
                  <li key={x.id}>
                    <Link to={`/portal/admissions?open=${x.id}`} className="flex items-center justify-between gap-3 py-2 hover:bg-canvas">
                    <span className="min-w-0"><b className="text-royal-ink">{x.studentName}</b> <span className="text-ink-muted">· {x.targetGrade || phaseLabel(x.pathway)} · {x.parentName}</span></span>
                    <span className="shrink-0 text-[12px] text-ink-muted">{x.status.charAt(0) + x.status.slice(1).toLowerCase()} · {ago(x.createdAt, L)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel title={L('Attendance by phase, last 30 days', 'Présence par cycle, 30 j')}>
          {att.byPhase.length ? att.byPhase.map((ph) => (
            <Bar key={ph.phase || 'none'} label={phaseLabel(ph.phase)} value={ph.rate} max={100} marker={att.atRiskThreshold} text={ph.rate === null ? L('no classes', 'aucun') : `${ph.rate}%`} title={L(`${phaseLabel(ph.phase)}: ${ph.learners} learners, ${ph.classes} classes held`, `${ph.learners} élèves, ${ph.classes} cours`)} />
          )) : <Empty>{L('No learners yet.', 'Aucun élève.')}</Empty>}
          <p className="mt-2 text-[12px] text-ink-muted">{L(`The thin line marks ${att.atRiskThreshold}%: below it a learner is listed under "Learners missing classes".`, `La ligne marque ${att.atRiskThreshold} %.`)}</p>
          <h3 className="mt-5 text-[12px] font-bold uppercase tracking-wider text-ink-muted">{L('This week', 'Cette semaine')}</h3>
          <dl className="mt-2 grid grid-cols-3 gap-2 text-center sm:grid-cols-5">
            {[[cls.week.held, L('Held', 'Tenus')], [cls.week.live, L('Live now', 'En direct')], [cls.week.upcoming, L('To come', 'À venir')], [cls.week.missed, L('Not held', 'Non tenus')], [cls.week.cancelled, L('Cancelled', 'Annulés')]].map(([n, label]) => (
              <div key={label} className="rounded-2xl bg-canvas px-2 py-2"><dd className="font-serif text-2xl font-semibold text-royal-ink">{n}</dd><dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{label}</dt></div>
            ))}
          </dl>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title={L('Learners missing classes', 'Élèves souvent absents')}>
          {att.atRisk.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-[14px]">
                <thead className="text-[12px] uppercase tracking-wider text-ink-muted"><tr><th className="py-2">{L('Learner', 'Élève')}</th><th className="py-2">{L('Attended', 'Présent')}</th><th className="py-2">{L('Missed', 'Absent')}</th><th className="py-2">{L('Parent', 'Parent')}</th></tr></thead>
                <tbody>
                  {att.atRisk.map((l) => (
                    <tr key={l.id} className="border-t border-line">
                      <td className="py-2 pr-3"><Link to={profile(l.id)} className="font-semibold text-royal-ink hover:underline">{l.name}</Link><span className="block text-[12px] text-ink-muted">{l.grade} · {phaseLabel(l.phase)}</span></td>
                      <td className="py-2 pr-3 font-semibold text-[#B45309]">{l.rate}%</td>
                      <td className="py-2 pr-3">{L(`${l.missed} of ${l.classes}`, `${l.missed} sur ${l.classes}`)}</td>
                      <td className="py-2 text-[13px] text-ink-muted">{l.guardianEmail || L('none linked', 'aucun')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty>{L(`Every learner with 3 or more classes attended at least ${att.atRiskThreshold}%.`, 'Aucun élève en difficulté.')}</Empty>}
        </Panel>

        <Panel title={L('Teachers', 'Enseignants')} action={<Link to="/portal/people?role=TEACHER" className="btn-outline btn-sm">{L('All', 'Tous')}</Link>}>
          {teachers.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-[14px]">
                <thead className="text-[12px] uppercase tracking-wider text-ink-muted"><tr><th className="py-2">{L('Teacher', 'Enseignant')}</th><th className="py-2">{L('Taught, 30 d', 'Donnés, 30 j')}</th><th className="py-2">{L('Next 7 days', '7 prochains j')}</th><th className="py-2">{L('Registers open', 'Registres')}</th><th className="py-2">{L('Last sign-in', 'Connexion')}</th></tr></thead>
                <tbody>
                  {teachers.map((t) => (
                    <tr key={t.id} className="border-t border-line">
                      <td className="py-2 pr-3"><Link to={profile(t.id)} className="font-semibold text-royal-ink hover:underline">{t.name}</Link></td>
                      <td className="py-2 pr-3">{t.held30}</td>
                      <td className="py-2 pr-3">{t.upcoming7}</td>
                      <td className={`py-2 pr-3 ${t.unpublished ? 'font-semibold text-[#B45309]' : ''}`}>{t.unpublished}</td>
                      <td className="py-2 text-[13px] text-ink-muted">{t.join === 'joined' ? ago(t.lastLoginAt, L) : t.join === 'invited' ? L('invited', 'invité') : t.join === 'expired' ? L('invitation expired', 'expirée') : L('never', 'jamais')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty>{L('No teachers yet. Add them under People.', 'Aucun enseignant.')}</Empty>}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel title={L('All classes today', 'Tous les cours du jour')} action={<Link to="/portal/classes" className="btn-outline btn-sm">{L('Schedule a class', 'Programmer')}</Link>}>
          {!d ? <p className="text-ink-muted">{L('Loading…', 'Chargement…')}</p> : d.today.length ? (
            <ul className="space-y-3">{d.today.map((c) => <ClassRow key={c.id} c={c} showPhase action={<>
              {c.state !== 'ended' && c.state !== 'cancelled' && c.state !== 'missed' && <JoinButton c={c} observe />}
              {c.state === 'ended' && <Link to={`/portal/attendance/${c.id}`} className="btn-outline btn-sm">{L('Register', 'Registre')}</Link>}
            </>} />)}</ul>
          ) : <Empty>{L('No classes today.', 'Aucun cours aujourd’hui.')}</Empty>}
        </Panel>
        <div className="space-y-6">
          <Panel title={L('Coming up', 'À venir')}>
            {cls.upcoming.length ? (
              <ul className="space-y-2 text-[14px]">
                {cls.upcoming.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3">
                    <span className="min-w-0"><b className="text-royal-ink">{c.subject}</b> <span className="text-ink-muted">· {c.title}</span><span className="block text-[12px] text-ink-muted">{sastDay(c.startsAt, lang)} · {slot(c, lang)} · {c.teacher?.name} · {phaseLabel(c.phase)}</span></span>
                    <StateBadge state={c.state} />
                  </li>
                ))}
              </ul>
            ) : <Empty>{L('Nothing scheduled.', 'Rien de programmé.')}</Empty>}
          </Panel>
          <Panel title={L('Registers not published', 'Registres non publiés')}>
            {cls.unpublished.length ? (
              <ul className="space-y-2 text-[14px]">
                {cls.unpublished.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate">{c.subject} · {sastDay(c.startsAt, lang)}<span className="block text-[12px] text-ink-muted">{c.teacher?.name}</span></span>
                    <Link to={`/portal/attendance/${c.id}`} className="shrink-0 font-semibold text-royal-text hover:underline">{L('Review', 'Vérifier')}</Link>
                  </li>
                ))}
              </ul>
            ) : <Empty>{L('All registers are published.', 'Tous les registres sont publiés.')}</Empty>}
          </Panel>
        </div>
      </div>
    </>
  )
}
