import { useEffect, useState } from 'react'
import { BellRing, CheckSquare, ShieldCheck, Square, X } from 'lucide-react'
import type { CaseType, PreAlertPayload } from '../types/goldenroute'

const CASE_CHECKLISTS: Record<CaseType, string[]> = {
  stroke: ['CT scanner slot cleared', 'Neurologist alerted', 'Stroke / ICU bed ready'],
  cardiac: ['Cath lab prepped', 'Cardiologist on standby', 'CCU bed reserved'],
  trauma: ['Trauma team assembled', 'Operating theatre cleared', 'Blood bank units staged', 'Trauma / ICU bed ready'],
  obstetric: ['Obstetrician alerted', 'Operating theatre cleared', 'Blood bank units staged', 'NICU bed reserved'],
}

interface PreAlertCardProps {
  preAlert: PreAlertPayload
  hospitalName: string
  onClose: () => void
}

export function PreAlertCard({ preAlert, hospitalName, onClose }: PreAlertCardProps) {
  const checklist = CASE_CHECKLISTS[preAlert.case_type]
  const [acked, setAcked] = useState<Record<string, boolean>>({})
  const [secondsLeft, setSecondsLeft] = useState<number>(Math.max(60, Math.round(preAlert.eta * 60)))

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

  const ackCount = checklist.filter((item) => acked[item]).length
  const ackPct = Math.round((ackCount / checklist.length) * 100)
  const mins = Math.floor(secondsLeft / 60)
  const secs = secondsLeft % 60

  const toggleItem = (item: string) => {
    setAcked((prev) => ({ ...prev, [item]: !prev[item] }))
  }

  return (
    <section
      aria-label="Hospital pre-alert view"
      className="pointer-events-auto w-[25rem] max-w-[calc(100vw-2rem)] rounded-lg border border-amber-500/50 bg-slate-900 p-4 text-xs text-slate-100 shadow-xl"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-amber-400" />
          <div>
            <h2 className="text-sm font-semibold text-slate-50">
              Incoming Pre-Alert
            </h2>
            <p className="text-[11px] text-slate-400">
              Receiving: {hospitalName}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close pre-alert card"
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Minimal DPDP-aligned fields only */}
      <div className="mt-3 grid grid-cols-3 gap-2 rounded border border-slate-800 bg-slate-950 p-2.5">
        <div>
          <div className="text-[11px] text-slate-400">Unit</div>
          <div className="font-mono text-sm font-semibold text-slate-100">
            {preAlert.ambulance_id}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Case / Severity</div>
          <div className="font-semibold capitalize text-amber-300">
            {preAlert.case_type} · {preAlert.severity}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">ETA Countdown</div>
          <div className="font-mono text-sm font-semibold text-emerald-400">
            {mins}:{secs.toString().padStart(2, '0')}
          </div>
        </div>
      </div>

      <div className="mt-2 rounded border border-slate-800 bg-slate-950 px-2.5 py-2">
        <span className="text-[11px] text-slate-400">Vitals summary: </span>
        <span className="font-mono text-slate-200">{preAlert.vitals_summary}</span>
      </div>

      {/* Department acknowledgment readiness bar */}
      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[11px]">
          <span className="font-semibold uppercase tracking-wide text-slate-400">
            Department Readiness
          </span>
          <span className="font-mono text-amber-300">
            {ackCount}/{checklist.length} acknowledged ({ackPct}%)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded bg-slate-800">
          <div
            className="h-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${ackPct}%` }}
          />
        </div>
      </div>

      <ul className="mt-2.5 space-y-1">
        {checklist.map((item) => {
          const isDone = Boolean(acked[item])
          return (
            <li key={item}>
              <button
                type="button"
                onClick={() => toggleItem(item)}
                className={`flex w-full items-center gap-2 rounded border px-2.5 py-1.5 text-left ${
                  isDone
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-slate-800 bg-slate-950 text-slate-200 hover:border-slate-600'
                }`}
              >
                {isDone ? (
                  <CheckSquare className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <Square className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                )}
                <span>{item}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="mt-3 flex items-center gap-1.5 border-t border-slate-800 pt-2 text-[11px] text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <span>DPDP-minimized payload: no patient name, phone, or ID transmitted.</span>
      </div>
    </section>
  )
}
