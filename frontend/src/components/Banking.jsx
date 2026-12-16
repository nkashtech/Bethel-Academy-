import { useState } from 'react'
import toast from 'react-hot-toast'
import { Building2, Check, Copy } from 'lucide-react'
import { bankingDetails } from '../content/site'

export function CopyButton({ value, label = 'Copy', what }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('Could not copy automatically.')
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={what ? `${label} ${what}` : undefined}
      className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-royal-text transition hover:border-gold hover:text-royal-ink"
    >
      {copied ? <Check size={13} className="text-emerald-700" /> : <Copy size={13} />}
      {copied ? 'Copied' : label}
    </button>
  )
}

// The school's account, shown on the Fees and Admissions pages so families can pay without opening the form.
export function BankingCard({ className = '', children }) {
  const b = bankingDetails
  return (
    <div className={`rounded-[2rem] border border-line bg-surface p-6 shadow-soft sm:p-8 ${className}`}>
      <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold text-royal-ink sm:text-3xl">
        <Building2 size={24} className="text-gold-deep" /> Official Banking Details
      </h2>
      {children}
      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Account Holder</dt>
          <dd className="font-semibold text-royal-ink">{b.accountHolder}</dd>
        </div>
        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Bank &amp; Account Type</dt>
          <dd className="font-semibold text-royal-ink">{b.bankName} · {b.accountType}</dd>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-canvas p-3">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Account Number</dt>
            <dd className="font-mono font-bold text-royal-ink">{b.accountNumber}</dd>
          </div>
          <CopyButton value={b.accountNumber} what="account number" />
        </div>
        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Branch Code</dt>
          <dd className="font-mono font-bold text-royal-ink">{b.branchCode}</dd>
        </div>
        <div className="rounded-xl border border-gold/60 bg-gold-cream p-3 sm:col-span-2">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Payment Reference</dt>
          <dd className="font-semibold text-royal-ink">{b.paymentReferenceHint}</dd>
          <dd className="mt-1 text-xs text-ink-soft">Email your proof of payment to <a className="font-semibold text-royal-text underline" href={`mailto:${b.popEmail}`}>{b.popEmail}</a>, or upload it with the online application.</dd>
        </div>
      </dl>
    </div>
  )
}
