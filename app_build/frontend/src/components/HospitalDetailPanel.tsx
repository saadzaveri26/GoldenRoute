import { X, CheckCircle2, AlertTriangle, Radio } from 'lucide-react'
import { formatStatusLabel, formatTier } from '../data/caseConfig'
import type { RankedHospital } from '../types/goldenroute'

interface HospitalDetailPanelProps {
  item: RankedHospital
  isPrimary: boolean
  isBackup: boolean
  onClose: () => void
}

function formatAge(isoTimestamp: string): string {
  const diffMin = Math.max(
    0,
    Math.round((Date.now() - new Date(isoTimestamp).getTime()) / 60000),
  )
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  return `${Math.round(diffMin / 60)}h ago`
}

export function HospitalDetailPanel({
  item,
  isPrimary,
  isBackup,
  onClose,
}: HospitalDetailPanelProps) {
  const { hospital } = item
  const pct = Math.round(item.p_ready * 100)
  const lowPct = Math.round(item.p_low * 100)
  const highPct = Math.round(item.p_high * 100)

  return (
    <aside
      aria-label="Selected hospital readiness details"
      className="pointer-events-auto w-96 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-700 bg-slate-900 p-4 text-slate-100 shadow-xl"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            {isPrimary && (
              <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-300 border border-amber-500/40">
                Recommended Primary
              </span>
            )}
            {isBackup && (
              <span className="rounded bg-sky-500/20 px-2 py-0.5 text-xs font-semibold text-sky-300 border border-sky-500/40">
                Recommended Backup
              </span>
            )}
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-200 border border-slate-700">
              {formatStatusLabel(item.status_label)}
            </span>
          </div>
          <h2 className="mt-2 text-base font-semibold leading-snug text-white">
            {hospital.name}
          </h2>
          <p className="text-xs text-slate-300">
            {hospital.area} · {formatTier(hospital.tier)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close hospital details"
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 rounded-md border border-slate-800 bg-slate-950 p-2.5">
        <div>
          <div className="text-[11px] text-slate-400">Readiness</div>
          <div className="font-mono text-base font-semibold text-amber-300">{pct}%</div>
          <div className="font-mono text-[11px] text-slate-400">
            band {lowPct}–{highPct}%
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">ETA Range</div>
          <div className="font-mono text-base font-semibold text-slate-100">
            {Math.round(item.eta_low)}–{Math.round(item.eta_high)}m
          </div>
          <div className="font-mono text-[11px] text-slate-400">
            route: {item.route_source}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Expected Care</div>
          <div className="font-mono text-base font-semibold text-slate-100">
            {Math.round(item.expected_minutes)}m
          </div>
          <div className="font-mono text-[11px] text-slate-400">E[T]</div>
        </div>
      </div>

      <p className="mt-3 rounded border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs leading-relaxed text-slate-200">
        {item.explanation}
      </p>

      <div className="mt-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Requirements
        </h3>
        <ul className="mt-1.5 space-y-1">
          {item.requirements.map((req) => (
            <li
              key={req.name}
              className="flex items-center justify-between rounded bg-slate-950 px-2.5 py-1.5 text-xs"
            >
              <span className="flex items-center gap-1.5 text-slate-200">
                {req.observed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                )}
                {req.label}
              </span>
              <span className="font-mono text-slate-400">
                {Math.round(req.probability * 100)}%
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5 text-[11px] text-slate-400">
        <span className="flex items-center gap-1">
          <Radio className="h-3 w-3 text-slate-400" />
          Feed: <strong className="text-slate-200">{hospital.feed}</strong> ({formatAge(hospital.reported_at)})
        </span>
        <span>
          Loc: <strong className="text-slate-200">{hospital.source}</strong> · Cap:{' '}
          <strong className="text-amber-300">{hospital.capacity_source}</strong>
        </span>
      </div>
    </aside>
  )
}
