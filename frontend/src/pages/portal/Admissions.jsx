import { useSearchParams } from 'react-router-dom'
import AdmissionsInbox from '../../components/AdmissionsInbox'
import { admissions } from '../../services/api'
import { Bi, useLang } from '../../portal/lang'

// Applications, enquiries and consultation requests from the website, with each application's documents.
export default function Admissions() {
  const { L } = useLang()
  const [params] = useSearchParams()
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <Bi en="Admissions" fr="Admissions" className="font-serif text-4xl font-semibold text-royal-ink" />
        <p className="max-w-xl text-[12.5px] text-ink-muted">{L('Everything families send from the website. Documents open through links that expire after five minutes.', 'Tout ce que les familles envoient depuis le site. Les documents s’ouvrent par des liens valables cinq minutes.')}</p>
      </div>
      <AdmissionsInbox key={`${params.get('status') || ''}:${params.get('open') || ''}`} client={admissions} L={L} initialQuery={params.get('q') || ''} initialStatus={params.get('status') || ''} openId={Number(params.get('open')) || null} onChange={() => window.dispatchEvent(new Event('bhga:admissions'))} />
    </>
  )
}
