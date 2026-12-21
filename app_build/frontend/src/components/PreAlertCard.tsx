import { useEffect, useState } from 'react'
import {
  AlertOctagon,
  BellRing,
  CheckSquare,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react'
import { CASE_CONFIG, SEVERITY_META } from '../data/caseConfig'
import type { PreAlertPayload } from '../types/goldenroute'

interface PreAlertCardProps {
  preAlert: PreAlertPayload
  hospitalName: string
  onClose: () => void
}

function ReadinessRing({ count, total }: { count: number; total: number }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0
  const r = 20
  const circ = 2 * Math.PI * r
  const dashOffset = circ * (1 - pct / 100)

  return (
    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          className="text-slate-800"
        />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          className="text-emerald-400 transition-all duration-200"
        />
      </svg>
      <span className="absolute text-xs font-semibold tabular-nums text-slate-100">
        {count}/{total}
      </span>
    </div>
  )
}

export function PreAlertCard({ preAlert, hospitalName, onClose }: PreAlertCardProps) {
  const caseMeta = CASE_CONFIG[preAlert.case_type]
  const checklist = caseMeta.checklist
  const severityMeta = SEVERITY_META[preAlert.severity]

  const [acked, setAcked] = useState<Record<string, boolean>>({})
  const [secondsLeft, setSecondsLeft] = useState<number>(
    Math.max(60, Math.round(preAlert.eta * 60)),
  )

  useEffect(() => {
    setAcked({})
  }, [preAlert.case_type, preAlert.ambulance_id])

  useEffect(() => {
    setSecondsLeft(Math.max(60, Math.round(preAlert.eta * 60)))
  }, [preAlert.eta, preAlert.ambulance_id])

  useEffect(() => {
    const intervalMs = secondsLeft <= 300 ? 1000 : 2000
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - Math.round(intervalMs / 1000)))
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [secondsLeft])

  // Close drawer on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const ackCount = checklist.filter((item) => acked[item]).length
  const mins = Math.floor(secondsLeft / 60)
  const secs = secondsLeft % 60

  const toggleItem = (item: string) => {
    setAcked((prev) => ({ ...prev, [item]: !prev[item] }))
  }

  return (
    <aside
      aria-label="Hospital pre-alert drawer"
      aria-live="polite"
      className="animate-panel-enter pointer-events-auto flex w-full max-w-[380px] flex-col rounded-xl border border-amber-500/50 bg-slate-900/95 p-4 text-xs text-slate-100 shadow-2xl backdrop-blur-sm max-md:fixed max-md:inset-0 max-md:z-40 max-md:max-w-none max-md:rounded-none"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-amber-400" />
          <div>
            <h2 className="text-sm font-semibold text-white">Hospital Pre-Alert</h2>
            <p className="text-xs text-slate-300">Receiving: {hospitalName}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close pre-alert drawer (Escape)"
          title="Close (Escape)"
          className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Largest element: ETA countdown + severity & case chips */}
      <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/90 p-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Estimated arrival
          </div>
          <div className="mt-0.5 text-3xl font-bold tracking-tight tabular-nums text-emerald-400">
            {mins}:{secs.toString().padStart(2, '0')}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-300">
            <span className="font-mono text-slate-200">{preAlert.ambulance_id}</span>
            <span className="text-slate-600">·</span>
            <span className="font-medium text-white">{caseMeta.label}</span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${severityMeta.className}`}
          >
            <AlertOctagon className="h-3.5 w-3.5" />
            <span>{severityMeta.label}</span>
          </span>
          <ReadinessRing count={ackCount} total={checklist.length} />
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-200">
        <span className="text-slate-400">Vitals: </span>
        <span className="tabular-nums">{preAlert.vitals_summary}</span>
      </div>

      <div className="mt-3">
        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {caseMeta.label} readiness checklist
        </div>
        <ul className="space-y-1.5">
          {checklist.map((item) => {
            const isDone = Boolean(acked[item])
            return (
              <li key={item}>
                <button
                  type="button"
                  onClick={() => toggleItem(item)}
                  className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                    isDone
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-100'
                      : 'border-slate-800 bg-slate-950 text-slate-200 hover:border-slate-600'
                  }`}
                >
                  {isDone ? (
                    <CheckSquare className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span>{item}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="mt-4 flex items-center gap-1.5 border-t border-slate-800 pt-2.5 text-[11px] text-slate-300">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <span>DPDP-minimised: no name, phone or ID</span>
      </div>
    </aside>
  )
}
